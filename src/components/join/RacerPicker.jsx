// Pick a league racer from a searchable list of faces (instead of a dropdown). Admins use it on Join to add
// someone to a live cup's results.
import { useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { colors } from "../../theme";
import RacerFace from "../RacerFace";

export default function RacerPicker({ open, players, characterOf = () => "", onPick, onClose, title = "Add a racer" }) {
  const [q, setQ] = useState("");
  const shown = players
    .filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="racer-picker-title" TransitionProps={{ onExited: () => setQ("") }}>
      <DialogTitle id="racer-picker-title" sx={{ pr: 6 }}>{title}</DialogTitle>
      <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}><CloseIcon /></IconButton>
      <DialogContent>
        <TextField size="small" fullWidth autoFocus placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 1.5 }} inputProps={{ "aria-label": "Search racers" }} />
        {!shown.length && <Typography sx={{ color: colors.muted }}>Nobody matches.</Typography>}
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {shown.map((p) => (
            <Box component="li" key={p.id} sx={{ borderTop: `1px solid ${colors.line}` }}>
              <ButtonBase onClick={() => onPick(p.id)}
                sx={{ width: "100%", justifyContent: "flex-start", gap: 1.5, py: 1.25, px: 0.5, borderRadius: 1, "&:hover": { bgcolor: colors.hover }, "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}` } }}>
                <RacerFace who={p} character={characterOf(p.id)} size={36} />
                <Box component="span" sx={{ fontWeight: 600 }}>{p.name}</Box>
              </ButtonBase>
            </Box>
          ))}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
