// Pick a track from pictures, grouped by the game's cups (instead of a dropdown). Admins use it on Join to
// change a race's track when a different one was raced.
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { BUILTIN_CUPS } from "../../lib/constants";
import { colors } from "../../theme";
import TrackImage from "../TrackImage";

export default function TrackPicker({ open, value, onPick, onClose, title = "Pick a track", busy = false }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" aria-labelledby="track-picker-title">
      <DialogTitle id="track-picker-title" sx={{ pr: 6 }}>{title}</DialogTitle>
      <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}><CloseIcon /></IconButton>
      <DialogContent>
        {BUILTIN_CUPS.map((cup) => (
          <Box key={cup.id} sx={{ mb: 2.5 }}>
            <Typography sx={{ fontWeight: 700, color: colors.muted, fontSize: "0.875rem", mb: 1 }}>{cup.name}</Typography>
            <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" } }}>
              {cup.maps.map((t) => {
                const on = t === value;
                return (
                  <ButtonBase key={t} disabled={busy} onClick={() => onPick(t)} aria-pressed={on}
                    sx={{
                      display: "grid", gridTemplateColumns: "minmax(0,1fr)", width: "100%", gap: 0.5, textAlign: "left", borderRadius: 1, p: 0.5,
                      outline: on ? `2px solid ${colors.gold}` : "none", "&:hover": { bgcolor: colors.hover },
                      "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}` }, "&.Mui-disabled": { opacity: 0.5 },
                    }}>
                    <TrackImage track={t} />
                    <Box component="span" sx={{ fontSize: "0.875rem", fontWeight: on ? 700 : 500, lineHeight: 1.25 }}>{t}</Box>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        ))}
      </DialogContent>
    </Dialog>
  );
}
