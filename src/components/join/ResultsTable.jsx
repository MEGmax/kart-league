// Everyone's results so far in a live cup, best total first, with clashes (two racers in one place) marked.
// Admins can tap any cell to enter or fix it (ResultDialog), and add a racer who hasn't entered anything.
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import { ord } from "../../lib/constants";
import { liveRows, mainChar, nextRace, placesOf, RACES, usualChar } from "../../lib/raceEntry";
import { useFlash } from "../../context/FlashContext";
import { colors } from "../../theme";
import CharacterFace from "../CharacterFace";
import PlaceBadge from "../PlaceBadge";
import RacerFace from "../RacerFace";
import RacerPicker from "./RacerPicker";
import ResultDialog from "./ResultDialog";

const cellButton = {
  width: "100%", minHeight: 44, borderRadius: 1, gap: 0.5, "&:hover": { bgcolor: colors.hover },
  "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}` },
};

export default function ResultsTable({ cup, state, races, isAdmin, selfId, onSave }) {
  const flash = useFlash();
  const [added, setAdded] = useState([]); // racers an admin added who have nothing in yet
  const [editing, setEditing] = useState(null); // { pid, race }
  const [adding, setAdding] = useState(false);

  const entered = liveRows(races, cup.id);
  const rows = entered.concat(added.filter((pid) => !entered.some((r) => r.pid === pid)).map((pid) => ({ pid, total: 0, races: [] })));
  const player = (id) => state.players.find((p) => p.id === id);
  const nameOf = (id) => (player(id) || {}).name || "?";
  // Entering a race for everyone goes down the list in name order, which doesn't jump about as totals change.
  const order = rows.map((r) => r.pid).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  const clash = {};
  rows.forEach((row) => row.races.forEach((x) => { const k = `${x.race}|${x.position}`; clash[k] = (clash[k] || 0) + 1; }));
  const clashes = Object.keys(clash).filter((k) => clash[k] > 1);

  function addRacer(pid) {
    setAdding(false);
    if (!rows.some((r) => r.pid === pid)) setAdded((a) => a.concat(pid));
    setEditing({ pid, race: nextRace(placesOf(races, cup.id, pid)) || 1 });
  }

  function closeEditor(msg) {
    setEditing(null);
    if (msg) flash(msg);
  }

  return (
    <Box component="section" aria-labelledby="results-title">
      <Stack direction="row" alignItems="baseline" spacing={1.25} sx={{ mb: 0.5 }} useFlexGap flexWrap="wrap">
        <Typography id="results-title" component="h3" sx={{ fontWeight: 700, fontSize: "1.25rem" }}>Results so far</Typography>
        <Typography sx={{ color: colors.muted }}>{entered.length} racer{entered.length === 1 ? "" : "s"} entered</Typography>
      </Stack>
      {isAdmin && <Typography sx={{ color: colors.muted, fontSize: "0.9375rem", mb: 1 }}>Tap a result to enter or fix it.</Typography>}

      {!rows.length ? (
        <Typography sx={{ color: colors.muted, my: 1.5 }}>Nobody has entered a result yet.</Typography>
      ) : (
        <TableContainer>
          <Table size="small" sx={{ "& td, & th": { px: { xs: 0.5, sm: 1 } } }}>
            <TableHead>
              <TableRow>
                <TableCell>Racer</TableCell>
                {RACES.map((n) => (
                  <TableCell key={n} align="center" title={cup.maps[n - 1] || ""}>
                    R{n}
                    <Box component="span" sx={{ display: { xs: "none", md: "block" }, fontWeight: 500, fontSize: "0.75rem", color: colors.muted, maxWidth: 130, mx: "auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {cup.maps[n - 1] || ""}
                    </Box>
                  </TableCell>
                ))}
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const p = player(row.pid);
                const who = (
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                    <RacerFace who={p} character={mainChar(row.races) || usualChar(races, cup.id, row.pid)} size={28} />
                    <Box component="span" sx={{ fontWeight: row.pid === selfId ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p ? p.name : "?"}</Box>
                  </Stack>
                );
                return (
                  <TableRow key={row.pid}>
                    <TableCell sx={{ maxWidth: { xs: 120, sm: 220 } }}>
                      {isAdmin ? (
                        <ButtonBase onClick={() => setEditing({ pid: row.pid, race: nextRace(placesOf(races, cup.id, row.pid)) || 1 })}
                          aria-label={`Enter results for ${nameOf(row.pid)}`} sx={{ ...cellButton, justifyContent: "flex-start", px: 0.5, maxWidth: "100%" }}>
                          {who}
                        </ButtonBase>
                      ) : who}
                    </TableCell>
                    {RACES.map((n) => {
                      const x = row.races.find((r) => r.race === n);
                      const bad = x && clash[`${n}|${x.position}`] > 1;
                      const inner = x ? (
                        <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center">
                          {x.character && <Box sx={{ display: { xs: "none", sm: "block" } }}><CharacterFace name={x.character} size={20} /></Box>}
                          <PlaceBadge n={x.position} />
                        </Stack>
                      ) : (
                        <Box component="span" sx={{ color: colors.muted }}>{isAdmin ? <AddRoundedIcon fontSize="small" sx={{ verticalAlign: "middle" }} /> : "–"}</Box>
                      );
                      return (
                        <TableCell key={n} align="center" title={x ? x.character || "" : ""} sx={bad ? { bgcolor: "rgba(255,90,100,.18)" } : undefined}>
                          {isAdmin ? (
                            <ButtonBase onClick={() => setEditing({ pid: row.pid, race: n })} sx={cellButton}
                              aria-label={`${nameOf(row.pid)}, race ${n}: ${x ? `${x.position}${ord(x.position)}. Change` : "enter"}`}>
                              {inner}
                            </ButtonBase>
                          ) : inner}
                        </TableCell>
                      );
                    })}
                    <TableCell align="right" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{row.total}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {clashes.length > 0 && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {clashes.map((k) => { const [race, p] = k.split("|"); return `Race ${race}: ${clash[k]} racers entered ${p}${ord(Number(p))}`; }).join(" · ")}.
          {" "}{isAdmin ? "Tap a result to fix it." : "Someone needs to fix theirs."}
        </Alert>
      )}

      {isAdmin && (
        <Button startIcon={<AddRoundedIcon />} variant="outlined" color="inherit" onClick={() => setAdding(true)} sx={{ mt: 1.5, borderColor: colors.rule }}>
          Add a racer
        </Button>
      )}

      {isAdmin && (
        <>
          <RacerPicker open={adding} players={state.players.filter((p) => !rows.some((r) => r.pid === p.id))}
            characterOf={(id) => usualChar(state.races, cup.id, id)} onPick={addRacer} onClose={() => setAdding(false)} />
          <ResultDialog open={!!editing} cup={cup} races={races} players={state.players} pid={editing && editing.pid} race={editing && editing.race}
            order={order} onSave={onSave} onMove={(pid, race) => setEditing({ pid, race })} onClose={closeEditor} />
        </>
      )}
    </Box>
  );
}
