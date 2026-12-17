import { useMemo } from "react";
import { useParams, useSearchParams, Link as RouterLink } from "react-router-dom";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import { useLeagueData } from "../context/LeagueDataContext";
import { useAuth } from "../context/AuthContext";
import { useSeasonReviews, reviewCopy } from "../lib/seasonReviewData";
import { NEWSLETTERS, newsletterBySlug, newsletterEmail } from "../lib/newsletters";
import { fmtDate } from "../lib/constants";
import { PageTitle } from "../components/PageBits";
import { colors } from "../theme";

// #/newsletter: every issue. #/newsletter/<slug>: one issue, shown exactly as the email looks (in a frame,
// since it's an email's own HTML), so a link to it can be forwarded anywhere. A personal issue (your season in
// review) shows one racer's copy, picked with ?racer=<slug> (yours by default); comments only when signed in.
export default function NewsletterPage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { state } = useLeagueData();
  const { user } = useAuth();
  const leagueName = state ? state.league.name : undefined;
  const issue = slug ? newsletterBySlug(slug) : null;
  const site = location.origin + location.pathname;
  const reviews = useSeasonReviews(issue && issue.personal ? issue.season : 1, !!(issue && issue.personal));
  const pick = useMemo(() => {
    if (!reviews || !reviews.length) return null;
    const want = params.get("racer");
    return reviews.find((x) => x.review.player.slug === want)
      || (user && reviews.find((x) => x.player.userId === user.id))
      || reviews[0];
  }, [reviews, params, user]);
  const html = useMemo(() => {
    if (!issue) return "";
    if (issue.personal) return pick ? reviewCopy(issue, pick.review, { leagueName, site, web: true, webName: pick.review.first }).html : "";
    return newsletterEmail(issue, { leagueName, site, web: true }).html;
  }, [issue, pick, leagueName, site]);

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
        {issue.personal && (
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 2, flexWrap: "wrap", rowGap: 1 }}>
            <TextField select size="small" label="Whose season" value={pick ? pick.review.player.slug : ""} disabled={!reviews}
              onChange={(e) => setParams({ racer: e.target.value }, { replace: true })} sx={{ minWidth: 200 }}>
              {(reviews || []).map((x) => <MenuItem key={x.player.id} value={x.review.player.slug}>{x.review.first}{x.review.first !== x.player.name ? ` (${x.player.name})` : ""}</MenuItem>)}
            </TextField>
            {!user && <Typography variant="body2" sx={{ color: colors.muted }}>Sign in to see the comments part.</Typography>}
          </Stack>
        )}
        {issue.personal && !html ? <Box sx={{ py: 6, textAlign: "center" }}><CircularProgress /></Box> : (
        <Box component="iframe" title={issue.subject} srcDoc={html} sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-top-navigation-by-user-activation"
          onLoad={(e) => { const d = e.currentTarget.contentDocument; if (d) e.currentTarget.style.height = `${d.documentElement.scrollHeight}px`; }}
          key={html.length}
          sx={{ display: "block", width: "100%", minHeight: 600, border: 0, mt: 2, borderRadius: 2, bgcolor: "#EEF0F7" }} />
        )}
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
