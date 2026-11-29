// A story's picture: a track (16:9), or a character's portrait centred on the raised surface.
import Box from "@mui/material/Box";
import { charSrc } from "../lib/constants";
import { colors } from "../theme";
import TrackImage from "./TrackImage";

export default function NewsPicture({ picture, sx }) {
  if (picture && picture.track) return <TrackImage track={picture.track} sx={sx} />;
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
