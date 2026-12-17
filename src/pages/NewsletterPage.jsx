import { useMemo } from "react";
import { useParams, Link as RouterLink } from "react-router-dom";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import { useLeagueData } from "../context/LeagueDataContext";
import { NEWSLETTERS, newsletterBySlug, newsletterEmail } from "../lib/newsletters";
import { fmtDate } from "../lib/constants";
import { PageTitle } from "../components/PageBits";
import { colors } from "../theme";

// #/newsletter: every issue. #/newsletter/<slug>: one issue, shown exactly as the email looks (in a frame,
// since it's an email's own HTML), so a link to it can be forwarded anywhere.
export default function NewsletterPage() {
  const { slug } = useParams();
  const { state } = useLeagueData();
  const leagueName = state ? state.league.name : undefined;
  const issue = slug ? newsletterBySlug(slug) : null;
  const site = location.origin + location.pathname;
  const html = useMemo(() => (issue ? newsletterEmail(issue, { leagueName, site, web: true }).html : ""), [issue, leagueName, site]);

  if (slug && !issue) {
    return (
      <Container maxWidth="md">
        <PageTitle title="Newsletter" />
        <Typography>That issue doesn't exist. <Link component={RouterLink} to="/newsletter" sx={{ color: colors.link }}>See every issue</Link>.</Typography>
      </Container>
    );
  }

  if (issue) {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 1, md: 2 } }}>
        <Link component={RouterLink} to="/newsletter" sx={{ color: colors.link }}>The newsletter</Link>
        <Box component="iframe" title={issue.subject} srcDoc={html} sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-top-navigation-by-user-activation"
          onLoad={(e) => { const d = e.currentTarget.contentDocument; if (d) e.currentTarget.style.height = `${d.documentElement.scrollHeight}px`; }}
          sx={{ display: "block", width: "100%", minHeight: 600, border: 0, mt: 2, borderRadius: 2, bgcolor: "#EEF0F7" }} />
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <PageTitle title="Newsletter" sub="Sent to members by email after cup nights." />
      <Stack spacing={0}>
        {NEWSLETTERS.map((n) => (
          <Box key={n.slug} component={RouterLink} to={`/newsletter/${n.slug}`}
            sx={{ color: colors.ink, textDecoration: "none", py: 2, borderBottom: `1px solid ${colors.line}`, "&:hover": { bgcolor: colors.hover } }}>
            <Typography sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600 }}>{n.kicker} · {fmtDate(n.date)}</Typography>
            <Typography sx={{ fontWeight: 800, fontSize: "1.25rem", mt: 0.25 }}>{n.subject}</Typography>
            <Typography sx={{ color: colors.muted, mt: 0.25 }}>{n.preheader}</Typography>
          </Box>
        ))}
      </Stack>
    </Container>
  );
}
