// The gold tag on a feature story (a story with `feature` in src/lib/news.js): the champion's story and the
// season review, which stand apart from the week-by-week stories in every list and on the story itself.
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { colors } from "../theme";

export default function FeatureTag({ feature, sx }) {
  if (!feature) return null;
  const Icon = /champion/i.test(feature) ? EmojiEventsIcon : AutoAwesomeIcon;
  return (
    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: colors.gold, ...sx }}>
      <Icon sx={{ fontSize: "1.0625rem" }} aria-hidden="true" />
      <Typography sx={{ fontWeight: 700, fontSize: "0.875rem", color: "inherit" }}>{feature}</Typography>
    </Stack>
  );
}
