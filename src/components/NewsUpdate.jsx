// The news update on your profile: the newest week's stories you haven't opened yet (useNewsUpdate in
// src/lib/newsUpdate.js), the ones you're in marked. Opening one or "Mark as read" clears it; it's gone once
// all are read.
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { fmtDate } from "../lib/constants";
import { colors } from "../theme";
import NewsPicture from "./NewsPicture";
import FeatureTag from "./FeatureTag";
import { plural } from "./PageBits";

export default function NewsUpdate({ update }) {
  const { edition, unread, read } = update;
  if (!edition || !unread.length) return null;
  return (
    <Box component="section" aria-labelledby="news-update-title" sx={{ mt: 4, pt: 2, borderTop: `2px solid ${colors.rule}` }}>
      <Stack direction="row" spacing={1.25} alignItems="center" justifyContent="space-between">
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Typography id="news-update-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.375rem" }}>New in League news</Typography>
          <Box sx={{ bgcolor: colors.red, color: colors.bg, fontWeight: 800, fontSize: "0.875rem", borderRadius: 99, px: 1, minWidth: 24, textAlign: "center" }}>{unread.length}</Box>
        </Stack>
        <Button size="small" color="inherit" onClick={() => read(unread.map((s) => s.slug))}>Mark as read</Button>
      </Stack>
      <Typography sx={{ color: colors.muted, mt: 0.5, mb: 1.5 }}>
        {plural(unread.length, "story", "stories")} {edition.name ? `on the ${edition.name.toLowerCase()}` : `from the Week ${edition.week} interviews`}, {fmtDate(edition.date)}.
      </Typography>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderBottom: `1px solid ${colors.line}` }}>
        {unread.map((s) => (
          <Box component="li" key={s.slug} sx={{ borderTop: `1px solid ${colors.line}` }}>
            <Box component={RouterLink} to={`/news/${s.slug}`}
              sx={{
                display: "grid", gridTemplateColumns: { xs: "96px minmax(0,1fr)", sm: "160px minmax(0,1fr)" }, gap: 2, py: 1.5, color: "inherit", textDecoration: "none", borderRadius: 1,
                "&:hover .hl": { textDecoration: "underline" }, "&:focus-visible": { outline: `2px solid ${colors.gold}`, outlineOffset: 2 },
              }}>
              <NewsPicture picture={s.picture} slug={s.slug} sizes="(min-width: 600px) 160px, 96px" />
              <Box sx={{ minWidth: 0 }}>
                <FeatureTag feature={s.feature} />
                <Typography sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600 }}>
                  {s.kicker}{s.featuresYou && <Box component="span" sx={{ color: colors.ink, fontWeight: 700 }}> · You're in this one</Box>}
                </Typography>
                <Typography className="hl" component="h3" sx={{ fontWeight: 700, fontSize: "1.125rem", lineHeight: 1.3 }}>{s.headline}</Typography>
                <Typography sx={{ color: colors.muted, display: { xs: "none", sm: "block" }, mt: 0.25 }}>{s.dek}</Typography>
              </Box>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
