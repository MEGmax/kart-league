// An admin entering or fixing one racer's race on Join. Tap a place and it saves, then moves down to the next
// racer who hasn't got that race in, so a whole race can be entered for everyone in a few taps. The race
// buttons switch races for the same racer; the face changes their character.
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { ord } from "../../lib/constants";
import { dbErr } from "../../lib/supabaseClient";
import { nextRacer, RACES, takenPlaces, usualChar } from "../../lib/raceEntry";
import { colors } from "../../theme";
import CharacterFace from "../CharacterFace";
import RacerFace from "../RacerFace";
import CharacterPicker from "./CharacterPicker";
import PlacePad from "./PlacePad";

export default function ResultDialog({ open, cup, races, players, pid, race, order, onSave, onMove, onClose }) {
  const [chars, setChars] = useState({}); // pid → character picked here
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState(false);
  if (!pid) return null;

  const player = players.find((p) => p.id === pid);
  const name = player ? player.name : "?";
  const nameOf = (id) => (players.find((p) => p.id === id) || {}).name || "?";
  const row = (who, n) => races.find((r) => r.cupId === cup.id && r.playerId === who && r.race === n);
  const existing = row(pid, race);
  const character = chars[pid] ?? (existing && existing.character) ?? usualChar(races, cup.id, pid);
  const track = cup.maps[race - 1] || `Track ${race}`;

  async function save(position, ch = character) {
    setBusy(position || true); setError("");
    try {
      await onSave(pid, race, position, ch);
      if (!position) { setNote(`Cleared ${name}'s race ${race}.`); return; }
      const next = nextRacer(order, pid, (who) => who === pid || !!row(who, race));
      if (next) {
        setNote(`${name}: ${position}${ord(position)} saved. Next, ${nameOf(next)}.`);
        onMove(next, race);
      } else {
        setNote("");
        onClose(`Race ${race} is in for everyone.`);
      }
    } catch (e) {
      setError(dbErr(e));
    } finally {
      setBusy(null);
    }
  }

  function pickCharacter(c) {
    setPicking(false);
    setChars((all) => ({ ...all, [pid]: c }));
    if (existing) save(existing.position, c);
  }

  function close() { setNote(""); setError(""); onClose(); }

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="result-dialog-title">
      <IconButton aria-label="Close" onClick={close} sx={{ position: "absolute", right: 8, top: 8 }}><CloseIcon /></IconButton>
      <DialogContent sx={{ display: "grid", gap: 2, pt: 2.5 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ pr: 5 }}>
          <RacerFace who={player} character={character} size={44} />
          <Box sx={{ minWidth: 0 }}>
            <Typography id="result-dialog-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", lineHeight: 1.2 }}>{name}</Typography>
            <Typography sx={{ color: colors.muted }} noWrap>Race {race}: {track}</Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" useFlexGap flexWrap="wrap">
          <ToggleButtonGroup size="small" exclusive value={race} onChange={(_, n) => { if (n) { setError(""); setNote(""); onMove(pid, n); } }} aria-label="Race">
            {RACES.map((n) => {
              const r = row(pid, n);
              return <ToggleButton key={n} value={n} sx={{ px: 1.5 }}>R{n}{r ? ` · ${r.position}${ord(r.position)}` : ""}</ToggleButton>;
            })}
          </ToggleButtonGroup>
          <ButtonBase onClick={() => setPicking(true)} aria-label={`${name}'s character: ${character || "none"}. Change`}
            sx={{ gap: 1, borderRadius: 99, pl: 0.5, pr: 1.25, py: 0.25, border: `1px solid ${colors.rule}`, "&:hover": { bgcolor: colors.hover }, "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}` } }}>
            <CharacterFace name={character} size={28} />
            <Box component="span" sx={{ fontWeight: 600, fontSize: "0.9375rem" }}>{character || "Character"}</Box>
          </ButtonBase>
        </Stack>

        <PlacePad value={existing ? existing.position : null} taken={takenPlaces(races, cup.id, race, pid)} nameOf={nameOf}
          onPick={(n) => save(n)} disabled={busy != null} pending={typeof busy === "number" ? busy : null} label={`${name}'s finish in race ${race}`} />

        {note && <Typography aria-live="polite" sx={{ color: colors.good, fontWeight: 600 }}>{note}</Typography>}
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, justifyContent: "space-between" }}>
        {existing ? <Button color="inherit" disabled={busy != null} onClick={() => save(null)}>Clear race {race}</Button> : <span />}
        <Button variant="outlined" color="inherit" onClick={close} sx={{ borderColor: colors.rule }}>Done</Button>
      </DialogActions>
      <CharacterPicker open={picking} value={character} onPick={pickCharacter} onClose={() => setPicking(false)} title={`${name}'s character`} />
    </Dialog>
  );
}
