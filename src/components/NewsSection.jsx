// League news on Home: the newest story with its picture, then the next few headlines.
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import { NEWS } from "../lib/news";
import { fmtDate } from "../lib/constants";
import { colors } from "../theme";
import NewsPicture from "./NewsPicture";
import FeatureTag from "./FeatureTag";

const linkReset = {
  color: "inherit", textDecoration: "none", outline: "none", borderRadius: 1,
  "&:hover .hl": { textDecoration: "underline" },
  "&:focus-visible": { boxShadow: `0 0 0 2px ${colors.gold}` },
};

export default function NewsSection({ limit = 4 }) {
  if (!NEWS.length) return null;
  const [lead, ...rest] = NEWS.slice(0, limit);
  return (
    <Box component="section" aria-labelledby="news-title" sx={{ mt: { xs: 5, md: 6 } }}>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 2, mb: 1.5 }}>
        <Typography id="news-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem" }}>League news</Typography>
        <Link component={RouterLink} to="/news" sx={{ color: colors.link }}>All news</Link>
      </Box>
      <Box sx={{ display: "grid", gap: { xs: 3, md: 4 }, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1fr)" }, alignItems: "start" }}>
        <Box component={RouterLink} to={`/news/${lead.slug}`} sx={{ ...linkReset, display: "block" }}>
          <NewsPicture picture={lead.picture} slug={lead.slug} sizes="(min-width: 900px) 560px, 100vw" />
          <FeatureTag feature={lead.feature} sx={{ mt: 1.5 }} />
          <Typography sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600, mt: lead.feature ? 0 : 1.5 }}>{lead.kicker}</Typography>
          <Typography className="hl" component="h3" sx={{ fontWeight: 800, fontSize: { xs: "1.375rem", md: "1.625rem" }, lineHeight: 1.2, mt: 0.25 }}>{lead.headline}</Typography>
          <Typography sx={{ color: colors.muted, mt: 0.75 }}>{lead.dek}</Typography>
        </Box>
        {rest.length > 0 && (
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderBottom: `1px solid ${colors.line}` }}>
            {rest.map((s) => (
              <Box component="li" key={s.slug} sx={{ borderTop: `1px solid ${colors.line}` }}>
                <Box component={RouterLink} to={`/news/${s.slug}`} sx={{ ...linkReset, display: "grid", gridTemplateColumns: "96px minmax(0,1fr)", gap: 1.5, py: 1.5, alignItems: "start" }}>
                  <NewsPicture picture={s.picture} slug={s.slug} sizes="96px" />
                  <Box sx={{ minWidth: 0 }}>
                    <FeatureTag feature={s.feature} />
                    <Typography sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600 }}>{s.kicker}</Typography>
                    <Typography className="hl" component="h3" sx={{ fontWeight: 700, fontSize: "1.0625rem", lineHeight: 1.3 }}>{s.headline}</Typography>
                    <Typography sx={{ color: colors.muted, fontSize: "0.875rem", mt: 0.25 }}>{fmtDate(s.date)}</Typography>
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
