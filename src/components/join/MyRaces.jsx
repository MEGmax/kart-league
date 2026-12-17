// Your own results for a live cup: tap your race (the next one is picked for you), tap your place, done. The
// place saves straight away and the next race comes up. Your character carries over from race to race; change
// it with the face. The rating preview counts what you've entered against the other league racers.
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { dbErr } from "../../lib/supabaseClient";
import { ord } from "../../lib/constants";
import { nextRace, placesOf, pointsFor, RACES, takenPlaces } from "../../lib/raceEntry";
import { useFlash } from "../../context/FlashContext";
import { colors } from "../../theme";
import CharacterFace from "../CharacterFace";
import RatingPreview from "../RatingPreview";
import CharacterPicker from "./CharacterPicker";
import PlacePad from "./PlacePad";
import TrackRow from "./TrackRow";

export default function MyRaces({ cup, state, races, selfId, character, onCharacter, onSave, onChangeTrack }) {
  const flash = useFlash();
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(null); // the place being saved
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);

  const places = selfId ? placesOf(races, cup.id, selfId) : {};
  const race = sel || nextRace(places) || 4;
  const track = cup.maps[race - 1] || `Track ${race}`;
  const mine = places[race] || null;
  const all = RACES.every((n) => places[n]);
  const total = RACES.reduce((a, n) => a + (places[n] ? pointsFor(places[n]) : 0), 0);
  const nameOf = (id) => (state.players.find((p) => p.id === id) || {}).name || "?";

  async function save(position, ch = character) {
    setBusy(position || true); setError("");
    try {
      await onSave(race, position, ch);
      if (position) {
        flash(`Race ${race}: ${position}${ord(position)} saved`);
        const after = { ...places, [race]: position };
        setSel(nextRace(after) || race);
      } else {
        flash(`Race ${race} cleared`);
      }
    } catch (e) {
      setError(dbErr(e));
    } finally {
      setBusy(null);
    }
  }

  function pickCharacter(c) {
    setPicking(false);
    onCharacter(c);
    // Already in for this race: save it with the new character too.
    if (mine) save(mine, c);
  }

  return (
    <Box component="section" aria-labelledby="my-races-title" sx={{ display: "grid", gap: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} useFlexGap flexWrap="wrap">
        <Typography id="my-races-title" component="h3" sx={{ fontWeight: 700, fontSize: "1.25rem" }}>Your races</Typography>
        <ButtonBase onClick={() => setPicking(true)} aria-label={`Racing as ${character || "no character"}. Change character`}
          sx={{ gap: 1, borderRadius: 99, pl: 0.5, pr: 1.5, py: 0.5, border: `1px solid ${colors.rule}`, "&:hover": { bgcolor: colors.hover }, "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}` } }}>
          <CharacterFace name={character} size={32} />
          <Box component="span" sx={{ textAlign: "left", lineHeight: 1.2 }}>
            <Box component="span" sx={{ display: "block", fontSize: "0.75rem", color: colors.muted }}>Racing as</Box>
            <Box component="span" sx={{ fontWeight: 700 }}>{character || "Pick a character"}</Box>
          </Box>
        </ButtonBase>
      </Stack>

      <TrackRow cup={cup} selected={race} onSelect={(n) => { setSel(n); setError(""); }} placeOf={(n) => places[n]} onChangeTrack={onChangeTrack} />

      <Box>
        <Typography sx={{ fontWeight: 700, fontSize: "1.0625rem" }}>
          Race {race}: {track}
        </Typography>
        <Typography sx={{ color: colors.muted, fontSize: "0.9375rem", mb: 1.25 }}>
          {mine ? `You're in as ${mine}${ord(mine)}. Tap another place to change it.` : "Where did you finish? Tap your place; it saves straight away."}
        </Typography>
        <PlacePad value={mine} taken={takenPlaces(races, cup.id, race, selfId)} nameOf={nameOf} onPick={(n) => save(n)}
          disabled={busy != null} pending={typeof busy === "number" ? busy : null} label={`Your finish in race ${race}`} />
      </Box>

      {selfId && <RatingPreview state={state} cup={cup} playerId={selfId} places={places} />}

      <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
        {all && <Typography sx={{ fontWeight: 700, color: colors.good }}>All 4 races in · {total} pts</Typography>}
        {mine && <Button size="small" color="inherit" disabled={busy != null} onClick={() => save(null)}>Clear race {race}</Button>}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}

      <CharacterPicker open={picking} value={character} onPick={pickCharacter} onClose={() => setPicking(false)} title="Who are you racing as?" />
    </Box>
  );
}
