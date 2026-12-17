// Pick a character from a grid of faces (instead of a dropdown).
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import { CHARACTERS } from "../../lib/constants";
import { colors } from "../../theme";
import CharacterFace from "../CharacterFace";

export default function CharacterPicker({ open, value, onPick, onClose, title = "Pick a character" }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="character-picker-title">
      <DialogTitle id="character-picker-title" sx={{ pr: 6 }}>{title}</DialogTitle>
      <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}><CloseIcon /></IconButton>
      <DialogContent>
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(3, minmax(0,1fr))", sm: "repeat(5, minmax(0,1fr))" } }}>
          {CHARACTERS.map((c) => {
            const on = c === value;
            return (
              <ButtonBase key={c} onClick={() => onPick(c)} aria-pressed={on}
                sx={{
                  display: "flex", flexDirection: "column", gap: 0.5, py: 1, px: 0.5, borderRadius: 1,
                  border: `1px solid ${on ? colors.gold : "transparent"}`,
                  "&:hover": { bgcolor: colors.hover }, "&.Mui-focusVisible": { outline: `2px solid ${colors.gold}` },
                }}>
                <CharacterFace name={c} size={52} />
                <Box component="span" sx={{ fontSize: "0.8125rem", fontWeight: on ? 700 : 500, textAlign: "center", lineHeight: 1.2 }}>{c}</Box>
              </ButtonBase>
            );
          })}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
