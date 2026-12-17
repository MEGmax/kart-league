// #/contact: how to reach the league (its email, CONTACT_EMAIL in constants.js), and who runs it.
import { Link as RouterLink } from "react-router-dom";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import { useLeagueData } from "../context/LeagueDataContext";
import { useFlash } from "../context/FlashContext";
import { CONTACT_EMAIL, COMMISSIONER } from "../lib/constants";
import { playerSlug } from "../lib/standings";
import { colors } from "../theme";
import { PageTitle } from "../components/PageBits";
import RacerFace from "../components/RacerFace";

const TOPICS = [
  "Joining the league, or a friend who wants in",
  "A result that looks wrong, or a dispute about a cup",
  "Questions about the rules, the rating or the playoffs",
  "Something not working on the site",
];

export default function ContactPage() {
  const { state } = useLeagueData();
  const flash = useFlash();
  const players = state ? state.players : [];
  const commish = players.find((p) => p.name === COMMISSIONER.player);

  async function copy() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      flash("Email address copied");
    } catch {
      window.prompt("Copy the league's email address:", CONTACT_EMAIL);
    }
  }

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 4 } }}>
      <PageTitle title="Contact" sub="Questions, results, disputes or problems with the site: get in touch." />

      <Box component="section" aria-labelledby="contact-email" sx={{ pb: 3, borderBottom: `1px solid ${colors.line}` }}>
        <Typography id="contact-email" sx={{ color: colors.muted, fontWeight: 600, fontSize: "0.875rem" }}>Email the league</Typography>
        <Link href={`mailto:${CONTACT_EMAIL}`} sx={{ display: "inline-block", mt: 0.5, color: colors.ink, fontWeight: 700, fontSize: { xs: "1.25rem", sm: "1.5rem" }, wordBreak: "break-all" }}>
          {CONTACT_EMAIL}
        </Link>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 2 }}>
          <Button variant="contained" href={`mailto:${CONTACT_EMAIL}`} startIcon={<MailOutlineRoundedIcon />}>Write an email</Button>
          <Button variant="outlined" color="inherit" onClick={copy} startIcon={<ContentCopyRoundedIcon />} sx={{ borderColor: colors.rule }}>Copy address</Button>
        </Stack>
      </Box>

      <Box component="section" aria-labelledby="contact-commissioner" sx={{ py: 3, borderBottom: `1px solid ${colors.line}` }}>
        <Typography id="contact-commissioner" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1.5 }}>The commissioner</Typography>
        <Stack direction="row" spacing={2} alignItems="center">
          <RacerFace who={commish || { name: COMMISSIONER.name }} character={COMMISSIONER.character} size={56} />
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: "1.125rem" }}>Commissioner {COMMISSIONER.name}</Typography>
            {commish && (
              <Link component={RouterLink} to={`/standings/${playerSlug(players, commish)}`} sx={{ color: colors.link }}>
                {commish.name}'s season
              </Link>
            )}
          </Box>
        </Stack>
        <Typography sx={{ mt: 2, maxWidth: 640 }}>
          The league is run by Commissioner {COMMISSIONER.name}, who builds the cups, looks after the rules and the site, and
          looks into disputes. Write to the league's email above for anything that needs the commissioner.
        </Typography>
      </Box>

      <Box component="section" aria-labelledby="contact-topics" sx={{ pt: 3 }}>
        <Typography id="contact-topics" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1 }}>Good reasons to write</Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5, display: "grid", gap: 0.75 }}>
          {TOPICS.map((t) => <li key={t}><Typography>{t}</Typography></li>)}
        </Box>
        <Typography sx={{ color: colors.muted, mt: 2 }}>
          For a result, say which night and cup, and attach the results-screen photo if you have it. The <Link component={RouterLink} to="/rules" sx={{ color: colors.link }}>rules</Link> say the photo settles it.
        </Typography>
      </Box>
    </Container>
  );
}
