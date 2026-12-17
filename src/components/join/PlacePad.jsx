// Twelve place buttons (1st–12th, with points) instead of a dropdown: one tap picks a finish. A place another
// league racer already entered for this race shows their name, so a clash is visible before it's made.
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { ord } from "../../lib/constants";
import { pointsFor } from "../../lib/raceEntry";
import { colors } from "../../theme";

const PLACES = Array.from({ length: 12 }, (_, i) => i + 1);

export default function PlacePad({ value, taken = {}, nameOf = () => "", onPick, disabled = false, pending = null, label = "Finish" }) {
  return (
    <Box role="group" aria-label={label}
      sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(4, minmax(0,1fr))", sm: "repeat(6, minmax(0,1fr))" } }}>
      {PLACES.map((n) => {
        const on = Number(value) === n;
        const who = taken[n] || [];
        const whoText = who.length > 1 ? `${who.length} racers` : who.length ? nameOf(who[0]) : "";
        const saving = pending === n;
        return (
          <ButtonBase key={n} disabled={disabled} onClick={() => onPick(n)} aria-pressed={on}
            aria-label={`${n}${ord(n)}, ${pointsFor(n)} points${whoText ? `, ${whoText} entered this place` : ""}`}
            sx={{
              minHeight: 60, borderRadius: 1, display: "flex", flexDirection: "column", justifyContent: "center", px: 0.5, py: 0.75,
              border: `1px solid ${on ? colors.gold : colors.rule}`, bgcolor: on ? colors.gold : "transparent",
              color: on ? colors.goldInk : colors.ink, opacity: saving ? 0.6 : 1, transition: "background-color 120ms, border-color 120ms",
              "&:hover": { bgcolor: on ? colors.gold : colors.hover },
              "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}`, outlineOffset: 2 },
              "&.Mui-disabled": { opacity: 0.45 },
            }}>
            <Box component="span" sx={{ fontWeight: 800, fontSize: "1.25rem", lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
              {n}<sup style={{ fontSize: "0.6em" }}>{ord(n)}</sup>
            </Box>
            <Box component="span" sx={{ fontSize: "0.75rem", fontWeight: 600, lineHeight: 1.2, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              color: on ? colors.goldInk : whoText ? colors.ink : colors.muted }}>
              {whoText || `${pointsFor(n)} pts`}
            </Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
