// A live cup's four tracks in a row. For a racer it's also the race picker: the race being entered is outlined
// and each tile shows the place already entered. Admins get "Change track" under each tile.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import { ord } from "../../lib/constants";
import { RACES } from "../../lib/raceEntry";
import { colors } from "../../theme";
import TrackImage from "../TrackImage";

export default function TrackRow({ cup, selected = null, onSelect = null, placeOf = () => null, onChangeTrack = null }) {
  return (
    <Box sx={{ display: "grid", gap: { xs: 1, sm: 1.5 }, gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
      {RACES.map((n) => {
        const track = cup.maps[n - 1] || `Track ${n}`;
        const place = placeOf(n);
        const on = selected === n;
        const tile = (
          <>
            <Box sx={{ borderRadius: 1, outline: on ? `3px solid ${colors.gold}` : "none", outlineOffset: 2 }}>
              <TrackImage track={track} />
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 0.5, mt: 0.75, px: 0.25, height: 22 }}>
              <Box component="span" sx={{ fontSize: "0.8125rem", fontWeight: 700, color: on ? colors.ink : colors.muted }}>R{n}</Box>
              {place ? (
                <Box component="span" sx={{ fontSize: "0.9375rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{place}<sup style={{ fontSize: "0.65em" }}>{ord(place)}</sup></Box>
              ) : onSelect ? (
                <Box component="span" sx={{ fontSize: "0.8125rem", color: colors.muted }}>–</Box>
              ) : null}
            </Box>
            <Box component="span" sx={{ display: { xs: "none", sm: "block" }, fontSize: "0.8125rem", fontWeight: 600, lineHeight: 1.25, px: 0.25, textAlign: "left",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{track}</Box>
          </>
        );
        return (
          <Box key={n} sx={{ minWidth: 0 }}>
            {onSelect ? (
              <ButtonBase onClick={() => onSelect(n)} aria-pressed={on} aria-label={`Race ${n}, ${track}${place ? `: you were ${place}${ord(place)}` : ""}`}
                sx={{ display: "block", width: "100%", borderRadius: 1, textAlign: "left", "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}`, outlineOffset: 2 } }}>
                {tile}
              </ButtonBase>
            ) : tile}
            {onChangeTrack && (
              <Button size="small" onClick={() => onChangeTrack(n)} aria-label={`Change race ${n}'s track`} sx={{ mt: 0.25, px: 0.5, minWidth: 0, color: colors.link, fontWeight: 600 }}>
                Change<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>&nbsp;track</Box>
              </Button>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
