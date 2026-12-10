// A racer's face wherever their name is shown: their profile picture when they have one (and you're signed
// in, since pictures are members-only), otherwise the character they race most (or their initials).
// With `zoom`, tapping the picture opens it big (used where tapping the face doesn't already open something).
import { useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import CharacterFace from "./CharacterFace";
import { useFaces } from "../context/FacesContext";
import { initials } from "../lib/constants";
import { colors } from "../theme";

// `who` is a player ({ id, userId, name }) or a cup night attendee ({ userId, name }).
export default function RacerFace({ who, character, size = 36, zoom = false }) {
  const { faceOf } = useFaces();
  const [open, setOpen] = useState(false);
  const src = faceOf(who);
  if (!src) return <CharacterFace name={character || (who && !who.id ? who.name : undefined)} size={size} />;
  const name = who && who.name;
  const face = (
    <Avatar
      src={src} alt="" title={zoom ? undefined : name}
      sx={{ width: size, height: size, flexShrink: 0, bgcolor: colors.raised, color: colors.ink, fontWeight: 700, fontSize: Math.round(size * 0.34) }}
    >
      {initials(name)}
    </Avatar>
  );
  if (!zoom) return face;
  const label = name ? `${name}'s profile picture` : "Profile picture";
  return (
    <>
      <ButtonBase onClick={() => setOpen(true)} aria-label={`Show ${name ? `${name}'s` : "the"} picture bigger`}
        sx={{ borderRadius: "50%", flexShrink: 0 }}>
        {face}
      </ButtonBase>
      <Dialog open={open} onClose={() => setOpen(false)} aria-label={label}
        PaperProps={{ sx: { bgcolor: "transparent", boxShadow: "none", backgroundImage: "none", m: 2, overflow: "visible" } }}>
        <Box sx={{ position: "relative", display: "grid", justifyItems: "center", gap: 1.5 }}>
          <Box component="img" src={src} alt={label} onClick={() => setOpen(false)}
            sx={{ width: "min(80vw, 60vh, 360px)", aspectRatio: "1", borderRadius: "50%", objectFit: "cover", display: "block", bgcolor: colors.raised }} />
          {name && <Typography sx={{ fontWeight: 800, fontSize: "1.25rem", color: colors.ink }}>{name}</Typography>}
          <IconButton onClick={() => setOpen(false)} aria-label="Close picture"
            sx={{ position: "absolute", top: -4, right: -4, bgcolor: "rgba(0,0,0,.6)", color: "#fff", "&:hover": { bgcolor: "rgba(0,0,0,.8)" } }}>
            <CloseIcon />
          </IconButton>
        </Box>
      </Dialog>
    </>
  );
}
