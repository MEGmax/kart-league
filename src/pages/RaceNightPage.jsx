import { useEffect, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import CircularProgress from "@mui/material/CircularProgress";
import Table from "@mui/material/Table";
import TableHead from "@mui/material/TableHead";
import TableBody from "@mui/material/TableBody";
import TableRow from "@mui/material/TableRow";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import { useLeagueData } from "../context/LeagueDataContext";
import { useAuth } from "../context/AuthContext";
import { useFlash } from "../context/FlashContext";
import { liveCups } from "../lib/standings";
import { CHARACTERS, RACE_POINTS, fmtDate, ord } from "../lib/constants";
import { sb, q, dbErr } from "../lib/supabaseClient";
import { prepImage, PHOTO_FORMAT_ERROR } from "../lib/photos";
import { getApiKey, readResultsPhoto, ReadError } from "../lib/readPhoto";
import PhotoPickButton from "../components/PhotoPickButton";
import { matchPhotoRows } from "../lib/night";
import { saveCupPhoto } from "../lib/cupPhotos";
import { cupLabel, formatEventWhen, nextEvent } from "../lib/events";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import { colors } from "../theme";
import { PageTitle, PlayerDot } from "../components/PageBits";
import CupIcon from "../components/CupIcon";
import CharacterFace from "../components/CharacterFace";
import PlaceBadge from "../components/PlaceBadge";
import TrackVote from "../components/TrackVote";
import TrackImage from "../components/TrackImage";
import RatingPreview from "../components/RatingPreview";

// One row per racer who has entered anything for this cup, best total first.
function liveRows(races, cupId) {
  const rs = races.filter((r) => r.cupId === cupId);
  const ids = [...new Set(rs.map((r) => r.playerId))];
  return ids
    .map((pid) => {
      const mine = rs.filter((r) => r.playerId === pid);
      return { pid, total: mine.reduce((a, r) => a + r.points, 0), races: mine };
    })
    .sort((a, b) => b.total - a.total);
}

function lastCharFor(races, pid) {
  if (!pid) return "";
  const rs = races.filter((r) => r.playerId === pid && r.character).sort((a, b) => b.enteredAt - a.enteredAt);
  return rs[0] ? rs[0].character : "";
}

// draft ({ pos, ch }, or null for the saved values) lives in LiveCup so the rating preview can see every race's
// pick. After a save it's kept, marked saved, until the reloaded results agree, so nothing flicks back meanwhile.
function RaceCard({ cup, n, forId, forOther, existing, defaultChar, draft, setDraft, preview }) {
  const flash = useFlash();
  const { reload } = useLeagueData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pos = draft ? draft.pos : existing ? existing.position : "";
  const ch = draft ? draft.ch : existing ? existing.character : defaultChar;
  const who = forOther ? forId : null;

  const savedPos = existing ? String(existing.position) : "";
  useEffect(() => {
    if (draft && draft.saved && String(draft.pos) === savedPos) setDraft(null);
  }, [draft, savedPos, setDraft]);

  function edit(patch) {
    setDraft({ pos, ch, ...patch });
  }

  async function run(call, msg, expect) {
    setBusy(true); setError("");
    try {
      await q(call);
      setDraft({ ...expect, saved: true });
      flash(msg);
      reload();
    } catch (e) {
      setError(dbErr(e));
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!pos) { setError(`Pick the finishing position for race ${n} first.`); return; }
    run(sb.rpc("enter_race", { p_cup: cup.id, p_race: n, p_position: Number(pos), p_character: ch || "", p_player: who }), `Race ${n} saved`, { pos, ch });
  }

  function clear() {
    run(sb.rpc("clear_race", { p_cup: cup.id, p_race: n, p_player: who }), `Race ${n} cleared`, { pos: "", ch });
  }

  return (
    <Box sx={{ display: "grid", gap: 1.5, alignContent: "start" }}>
      <TrackImage track={cup.maps[n - 1] || `Track ${n}`} label caption={`Race ${n}`} />
      <Box sx={{ display: "flex", justifyContent: "center" }}>
        <CharacterFace name={ch} size={64} />
      </Box>
      <TextField select size="small" label="Finish" value={pos} onChange={(e) => edit({ pos: e.target.value })}>
        <MenuItem value="">—</MenuItem>
        {RACE_POINTS.map((pts, i) => (
          <MenuItem key={i + 1} value={i + 1}>{i + 1}{ord(i + 1)} · {pts} pts</MenuItem>
        ))}
      </TextField>
      {preview}
      <TextField select size="small" label="Character" value={ch || ""} onChange={(e) => edit({ ch: e.target.value })}>
        <MenuItem value="">—</MenuItem>
        {CHARACTERS.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
      </TextField>
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap sx={{ flexWrap: "wrap" }}>
        <Button size="small" variant="contained" disabled={busy} onClick={save}>{existing ? "Update" : "Save"}</Button>
        {existing && (
          <>
            <Typography variant="body2" sx={{ color: colors.good }}>
              {existing.position}{ord(existing.position)} · {existing.points} pts
            </Typography>
            <Button size="small" disabled={busy} onClick={clear}>Clear</Button>
          </>
        )}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
    </Box>
  );
}

function LiveTotals({ cup, rows, playerById }) {
  const rs = rows.flatMap((r) => r.races);
  const clash = {};
  rs.forEach((r) => { const k = `${r.race}|${r.position}`; clash[k] = (clash[k] || 0) + 1; });
  const clashes = Object.keys(clash).filter((k) => clash[k] > 1);

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1.25} sx={{ mb: 0.5 }}>
        <Typography component="h3" sx={{ fontWeight: 700, fontSize: "1.125rem" }}>Live totals</Typography>
        <Typography sx={{ color: colors.muted }}>{rows.length} racer{rows.length === 1 ? "" : "s"} entered</Typography>
      </Stack>
      {!rows.length ? (
        <Typography variant="body2" sx={{ color: colors.muted }}>Nobody has entered a result yet.</Typography>
      ) : (
        <>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Racer</TableCell>
                  {[1, 2, 3, 4].map((n) => <TableCell key={n} align="center" title={cup.maps[n - 1] || ""}>R{n}</TableCell>)}
                  <TableCell align="right">Total</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const p = playerById(row.pid);
                  return (
                    <TableRow key={row.pid}>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <PlayerDot player={p} />
                          <span>{p ? p.name : "?"}</span>
                        </Stack>
                      </TableCell>
                      {[1, 2, 3, 4].map((n) => {
                        const x = row.races.find((r) => r.race === n);
                        if (!x) return <TableCell key={n} align="center" sx={{ color: colors.muted }}>–</TableCell>;
                        const bad = clash[`${n}|${x.position}`] > 1;
                        return (
                          <TableCell key={n} align="center" title={x.character || ""} sx={bad ? { bgcolor: "rgba(255,90,100,.18)" } : undefined}>
                            <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center">
                              {x.character && <CharacterFace name={x.character} size={20} />}
                              <PlaceBadge n={x.position} />
                            </Stack>
                          </TableCell>
                        );
                      })}
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{row.total}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {clashes.length > 0 && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {clashes.map((k) => { const [race, p] = k.split("|"); return `Race ${race}: ${clash[k]} racers entered ${p}${ord(Number(p))}`; }).join(" · ")}.
              {" "}Someone needs to fix theirs.
            </Alert>
          )}
        </>
      )}
    </Box>
  );
}

// The character a racer used most in this cup (latest race wins ties), as finish_cup records it.
function mainChar(races) {
  const n = {}, last = {};
  races.forEach((x) => { if (x.character) { n[x.character] = (n[x.character] || 0) + 1; last[x.character] = Math.max(last[x.character] || 0, x.race); } });
  return Object.keys(n).sort((a, b) => n[b] - n[a] || last[b] - last[a])[0] || "";
}

function FinishPanel({ cup, rows, playerById, players, onCancel }) {
  const navigate = useNavigate();
  const flash = useFlash();
  const { reload } = useLeagueData();
  const [photo, setPhoto] = useState(null); // base64 JPEG
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState(null); // { byPid: {pid: points}, extra: [rows] }
  const [keep, setKeep] = useState({}); // extra row idx -> save as unclaimed
  const existingUnclaimed = (cup.results || []).filter((r) => !r.p).length;

  async function readPhoto(b64) {
    setReading(true); setError("");
    try {
      const racers = rows.map((r) => ({ key: r.pid, assign: r.pid, character: mainChar(r.races) }));
      const out = await readResultsPhoto(b64, { players, lineup: racers.map((r) => r.character).filter(Boolean) });
      const { matches, extra } = matchPhotoRows(racers, out.rows, players);
      const byPid = {};
      Object.keys(matches).forEach((k) => { byPid[k] = matches[k].points; });
      setRead({ byPid, extra });
      const all = rows.every((r) => r.pid in byPid);
      const k = {};
      extra.forEach((h) => { k[h.idx] = all && !existingUnclaimed && h.points != null; });
      setKeep(k);
    } catch (e) {
      setError(e instanceof ReadError ? e.message : "Reading the photo failed. Compare it by eye instead.");
    } finally {
      setReading(false);
    }
  }

  async function onFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    let b64;
    try {
      b64 = await prepImage(file);
    } catch {
      setError(PHOTO_FORMAT_ERROR);
      return;
    }
    setPhoto(b64); setError(""); setRead(null); setKeep({});
    if (getApiKey()) readPhoto(b64);
  }

  const checks = rows.map((r) => {
    const missing = [1, 2, 3, 4].filter((n) => !r.races.some((x) => x.race === n));
    return { ...r, missing };
  });
  const issues = checks.filter((r) => r.missing.length).length;
  const unclaimed = read ? read.extra.filter((h) => keep[h.idx] && h.points != null).map((h) => ({ pts: h.points, character: h.character || "" })) : [];

  async function finalize() {
    setSaving(true); setError("");
    try {
      await q(sb.rpc("finish_cup", { p_cup: cup.id, p_photo: null, p_unclaimed: unclaimed }));
      // The photo goes up after the results are final, re-encoded without EXIF (GPS).
      let photoFailed = false;
      if (photo) await saveCupPhoto(cup.id, photo).catch(() => { photoFailed = true; });
      flash(photoFailed ? `${cup.cup} is final, but its photo didn't upload. Add it with Edit results on the Schedule page.` : `${cup.cup} is final. Standings updated.`);
      reload();
      navigate("/schedule");
    } catch (e) {
      setError(dbErr(e));
      setSaving(false);
    }
  }

  return (
    <Box sx={{ pt: 2.5, borderTop: `2px solid ${colors.rule}`, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2 }}>
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: "1.125rem" }}>Finish {cup.cup}</Typography>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "flex-start" }}>
        {photo && (
          <Box component="img" src={`data:image/jpeg;base64,${photo}`} alt="Results screen photo"
            sx={{ width: { xs: "100%", sm: 240 }, borderRadius: 1 }} />
        )}
        <Box sx={{ display: "grid", gap: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
            <Button component="label" size="small" variant={photo ? "outlined" : "contained"} disabled={reading}>
              {photo ? "Use a different photo" : "Add the end-of-cup results photo"}
              <input type="file" accept="image/*" hidden onChange={onFile} />
            </Button>
            {photo && getApiKey() && !reading && <Button size="small" onClick={() => readPhoto(photo)}>Read with Gemini{read ? " again" : ""}</Button>}
            {reading && <><CircularProgress size={18} /><Typography variant="body2">Gemini is reading the results screen…</Typography></>}
          </Stack>
          <Typography variant="body2" sx={{ color: colors.muted }}>
            Optional. It's kept as the record for this cup.{" "}
            {getApiKey() ? "Gemini checks its totals against the entries below, matching racers by character." : "Compare its totals with the table below by eye, or add a Gemini key on your Account page to have Gemini check them."}
          </Typography>
        </Box>
      </Stack>

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Racer</TableCell>
              <TableCell align="center">Races</TableCell>
              <TableCell align="right">Entered</TableCell>
              {read && <TableCell align="right">Photo</TableCell>}
              <TableCell>Check</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {checks.map((r) => {
              const p = playerById(r.pid);
              const ph = read ? read.byPid[r.pid] : undefined;
              const off = ph != null && ph !== r.total;
              return (
                <TableRow key={r.pid}>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center"><PlayerDot player={p} /><span>{p ? p.name : "?"}</span></Stack>
                  </TableCell>
                  <TableCell align="center">{r.races.length}/4</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{r.total}</TableCell>
                  {read && <TableCell align="right" sx={{ color: off ? colors.bad : colors.muted }}>{ph == null ? "–" : ph}</TableCell>}
                  <TableCell>
                    {r.missing.length
                      ? <Typography variant="body2" sx={{ color: colors.bad }}>Missing race {r.missing.join(", ")}</Typography>
                      : off ? <Typography variant="body2" sx={{ color: colors.bad }}>Photo shows {ph}</Typography>
                      : read && ph == null ? <Typography variant="body2" sx={{ color: colors.muted }}>Not found on the photo</Typography>
                      : <Typography variant="body2" sx={{ color: colors.good }}>All 4 races in{read ? ", matches the photo" : ""}</Typography>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {read && read.extra.length > 0 && (
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>Highlighted on the photo, but nobody entered them</Typography>
          {existingUnclaimed > 0 && <Typography variant="caption" sx={{ color: colors.muted }}>This cup already keeps {existingUnclaimed} unclaimed result{existingUnclaimed === 1 ? "" : "s"}; don't add the same one twice.</Typography>}
          {read.extra.map((h) => (
            <FormControlLabel key={h.idx} sx={{ display: "flex" }}
              control={<Checkbox size="small" checked={!!keep[h.idx]} disabled={h.points == null} onChange={(e) => setKeep({ ...keep, [h.idx]: e.target.checked })} />}
              label={<Stack direction="row" spacing={1} alignItems="center"><CharacterFace name={h.character} size={22} /><span>{h.character || "Unknown"} · <b>{h.points == null ? "?" : h.points} pts</b>{h.name ? ` · “${h.name}”` : ""} · save as unclaimed</span></Stack>}
            />
          ))}
        </Box>
      )}

      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap sx={{ flexWrap: "wrap" }}>
        <Button variant="contained" disabled={saving || reading} onClick={finalize}>
          {saving ? "Finishing…" : issues ? "Finalize anyway" : "Finalize cup"}
        </Button>
        <Button size="small" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Typography variant="body2" sx={{ color: colors.muted }}>
          {issues ? `${issues} racer${issues === 1 ? "" : "s"} with missing races. ` : ""}
          {unclaimed.length ? `${unclaimed.length} unclaimed result${unclaimed.length === 1 ? "" : "s"} will be added. ` : ""}
          Finalizing puts these totals in the standings; an admin can reopen it later.
        </Typography>
      </Stack>
    </Box>
  );
}

function LiveCup({ cup, state }) {
  const { user, profile, isAdmin } = useAuth();
  const flash = useFlash();
  const { reload } = useLeagueData();
  const [entryFor, setEntryFor] = useState("me");
  const [finishing, setFinishing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({}); // `${playerId}|${race}` → RaceCard draft
  const [activeRace, setActiveRace] = useState(null); // the race whose Finish picker shows the rating preview

  const playerById = (id) => state.players.find((p) => p.id === id);
  const mine = user ? state.players.find((p) => p.userId === user.id) : null;
  const forOther = isAdmin && entryFor !== "me";
  const forId = forOther ? entryFor : mine ? mine.id : null;
  const rs = state.races.filter((r) => r.cupId === cup.id);
  const rows = liveRows(state.races, cup.id);

  const prevInCup = forId ? rs.filter((r) => r.playerId === forId && r.character).sort((a, b) => b.race - a.race)[0] : null;
  const defaultChar = (prevInCup && prevInCup.character) || lastCharFor(state.races, forId)
    || (!forOther && profile && profile.favoriteCharacter) || "";

  // This racer's place in each race as the Finish pickers show it, unsaved picks included.
  const existingFor = (n) => (forId ? rs.find((r) => r.playerId === forId && r.race === n) : null);
  const places = {};
  [1, 2, 3, 4].forEach((n) => {
    const d = drafts[`${forId}|${n}`], ex = existingFor(n);
    places[n] = d ? d.pos : ex ? ex.position : "";
  });
  // Until a picker is touched, the preview sits under the first race without a place (or race 4).
  const previewRace = activeRace || [1, 2, 3, 4].find((n) => places[n] === "") || 4;
  const draftSetter = (n) => (d) => {
    setDrafts((all) => ({ ...all, [`${forId}|${n}`]: d }));
    if (d && !d.saved) setActiveRace(n);
  };

  async function del() {
    setBusy(true); setError("");
    try {
      await q(sb.from("cups").delete().eq("id", cup.id));
      flash("Cup deleted");
      reload();
    } catch (e) {
      setError(dbErr(e));
      setBusy(false);
    }
  }

  return (
    <Box component="article" aria-label={`${cup.cup}, live`} sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 3 }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <CupIcon cup={cup.cup} size={48} />
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1.5rem" }}>{cup.cup}</Typography>
            <Chip label="Live" size="small" variant="outlined" sx={{ color: colors.good, borderColor: colors.good }} />
          </Stack>
          <Typography sx={{ color: colors.muted }}>Week {cup.week} · {fmtDate(cup.date)}</Typography>
        </Box>
      </Stack>

      {!user && (
        <Alert severity="info" action={<Button component={RouterLink} to="/account" color="inherit" size="small">Sign in</Button>}>
          Raced tonight? Sign in to enter your finishing position after each race.
        </Alert>
      )}

      {user && isAdmin && (
        <TextField select size="small" label="Entering results for" value={entryFor} onChange={(e) => { setEntryFor(e.target.value); setActiveRace(null); }} sx={{ maxWidth: 320 }}>
          <MenuItem value="me">Me{mine ? ` (${mine.name})` : ""}</MenuItem>
          {state.players.filter((p) => !mine || p.id !== mine.id).map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
        </TextField>
      )}

      {user ? (
        <Box sx={{ display: "grid", columnGap: 2, rowGap: 4, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" } }}>
          {[1, 2, 3, 4].map((n) => (
            <RaceCard
              key={`${forId}|${n}`}
              cup={cup}
              n={n}
              forId={forId}
              forOther={forOther}
              existing={existingFor(n)}
              defaultChar={defaultChar}
              draft={drafts[`${forId}|${n}`] || null}
              setDraft={draftSetter(n)}
              preview={n === previewRace && forId ? <RatingPreview state={state} cup={cup} playerId={forId} places={places} /> : null}
            />
          ))}
        </Box>
      ) : (
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" } }}>
          {[1, 2, 3, 4].map((n) => <TrackImage key={n} track={cup.maps[n - 1] || `Track ${n}`} label caption={`Race ${n}`} />)}
        </Box>
      )}

      <LiveTotals cup={cup} rows={rows} playerById={playerById} />

      {isAdmin && (finishing ? (
        <FinishPanel cup={cup} rows={rows} playerById={playerById} players={state.players} onCancel={() => setFinishing(false)} />
      ) : (
        <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap sx={{ flexWrap: "wrap" }}>
          <Button variant="contained" disabled={!rows.length} onClick={() => setFinishing(true)}>Finish cup…</Button>
          <Typography variant="body2" sx={{ color: colors.muted, flex: 1, minWidth: 200 }}>
            Check the totals against the results photo, then lock them into the standings.
          </Typography>
          {!confirmDel && <Button size="small" color="error" onClick={() => setConfirmDel(true)}>Delete this cup</Button>}
        </Stack>
      ))}

      {confirmDel && (
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap sx={{ flexWrap: "wrap" }}>
          <Typography variant="body2"><b>Delete {cup.cup}?</b> Every race result entered for it is deleted too.</Typography>
          <Button size="small" variant="contained" color="error" disabled={busy} onClick={del}>{busy ? "Deleting…" : "Delete cup"}</Button>
          <Button size="small" onClick={() => setConfirmDel(false)}>Keep it</Button>
        </Stack>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Box>
  );
}

export default function RaceNightPage() {
  const { state, events, loadError } = useLeagueData();
  const { isAdmin } = useAuth();

  if (!state) {
    return (
      <Container maxWidth="lg" sx={{ py: 8, textAlign: "center" }}>
        {loadError ? <Alert severity="error">{loadError}</Alert> : <CircularProgress />}
      </Container>
    );
  }

  const live = liveCups(state);
  const next = events ? nextEvent(events) : null;

  return (
    <Container maxWidth="lg" sx={{ pt: 1 }}>
      <PageTitle
        title="Join"
        action={isAdmin && live.length > 0 && <Button component={RouterLink} to="/build" size="small" variant="outlined">+ Build another cup</Button>}
      />
      {isAdmin && (
        <Box sx={{ pb: 2.5, mb: 4, borderBottom: `1px solid ${colors.line}`, display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography sx={{ fontWeight: 700 }}>Done racing?</Typography>
            <Typography sx={{ color: colors.muted }}>
              Upload every cup's end-of-cup photo at once. The points, players and tracks are read from them, and the standings update live.
            </Typography>
          </Box>
          <PhotoPickButton variant="contained" />
        </Box>
      )}

      {!live.length ? (
        <Box sx={{ display: "grid", justifyItems: "start", gap: 1.5, maxWidth: 640 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1.5rem", lineHeight: 1.25 }}>No cup is being raced right now.</Typography>
          <Typography sx={{ color: colors.muted }}>
            On a cup night an admin starts each cup in the cup builder. It then shows up here, and everyone enters their
            finishing place after each race.
          </Typography>
          {next ? (
            <Typography sx={{ fontSize: "1.0625rem" }}>
              Next cup night: <b>{formatEventWhen(next.startsAt).date}</b>, {formatEventWhen(next.startsAt).time} · {cupLabel(next.cups)}
            </Typography>
          ) : (
            <Typography sx={{ color: colors.muted }}>No cup night is scheduled yet.</Typography>
          )}
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 0.5 }}>
            {isAdmin && <Button component={RouterLink} to="/build" variant="contained">Build a cup</Button>}
            {next
              ? <Button component={RouterLink} to={`/schedule/${next.id}`} variant={isAdmin ? "outlined" : "contained"} color={isAdmin ? "inherit" : "primary"}>See the next cup night</Button>
              : <Button component={RouterLink} to="/schedule" variant="outlined" color="inherit">Schedule</Button>}
          </Stack>
        </Box>
      ) : (
        <Stack spacing={6}>
          {live.map((c) => <LiveCup key={c.id} cup={c} state={state} />)}
        </Stack>
      )}

      {next && <TrackVote event={next} />}
    </Container>
  );
}
