// A story's picture: a track (16:9), a character's portrait centred on the raised surface, or a photo
// (public/assets/news/photos/, shown whole over a dimmed, blurred copy of itself so any shape fits 16:9).
import Box from "@mui/material/Box";
import { charSrc } from "../lib/constants";
import { colors } from "../theme";
import TrackImage from "./TrackImage";

const BASE = import.meta.env.BASE_URL;

export default function NewsPicture({ picture, sx }) {
  if (picture && picture.track) return <TrackImage track={picture.track} sx={sx} />;
  if (picture && picture.photo) {
    const src = `${BASE}assets/news/photos/${picture.photo}`;
    const img = { position: "absolute", inset: 0, width: "100%", height: "100%" };
    return (
      <Box sx={{ position: "relative", width: "100%", aspectRatio: "16 / 9", borderRadius: 1, overflow: "hidden", bgcolor: colors.raised, ...sx }}>
        <Box component="img" src={src} alt="" aria-hidden="true" loading="lazy" decoding="async"
          sx={{ ...img, objectFit: "cover", filter: "blur(18px) brightness(0.45)", transform: "scale(1.15)" }} />
        <Box component="img" src={src} alt={picture.alt || ""} loading="lazy" decoding="async" sx={{ ...img, objectFit: "contain" }} />
      </Box>
    );
  }
  const src = picture && picture.character ? charSrc(picture.character) : null;
  return (
    <Box sx={{ position: "relative", width: "100%", aspectRatio: "16 / 9", borderRadius: 1, overflow: "hidden", bgcolor: colors.raised, ...sx }}>
      {src && (
        <Box component="img" src={src} alt={picture.character} loading="lazy" decoding="async"
          sx={{ position: "absolute", left: "50%", top: "50%", height: "78%", aspectRatio: "1", transform: "translate(-50%, -50%)", borderRadius: "50%", objectFit: "cover" }} />
      )}
    </Box>
  );
}
