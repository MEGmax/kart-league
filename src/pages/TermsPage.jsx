// #/terms: the league's terms and conditions, including what the site keeps about you and who can see it.
// Linked from the footer and the sign-up form. Everything here describes what the site actually does (see
// supabase/schema.sql for who can read what, and delete_my_account for what deleting removes): keep it in
// step when that changes, and bump UPDATED.
import { Link as RouterLink } from "react-router-dom";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { CONTACT_EMAIL, COMMISSIONER } from "../lib/constants";
import { PageTitle } from "../components/PageBits";
import { colors } from "../theme";

export const UPDATED = "20 December 2026";

const A = ({ to, children }) => <Link component={RouterLink} to={to} sx={{ color: colors.link }}>{children}</Link>;
const Mail = () => <Link href={`mailto:${CONTACT_EMAIL}`} sx={{ color: colors.link, wordBreak: "break-all" }}>{CONTACT_EMAIL}</Link>;

function Section({ id, n, title, children }) {
  return (
    <Box component="section" aria-labelledby={id} sx={{ py: 2.5, borderTop: `1px solid ${colors.line}`, "& p + p, & p + ul, & ul + p": { mt: 1.25 } }}>
      <Typography id={id} component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1 }}>{n}. {title}</Typography>
      {children}
    </Box>
  );
}

const P = ({ children }) => <Typography component="p" sx={{ maxWidth: 700 }}>{children}</Typography>;
function List({ items }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5, display: "grid", gap: 0.5, maxWidth: 700 }}>
      {items.map((t, i) => <Typography component="li" key={i}>{t}</Typography>)}
    </Box>
  );
}

export default function TermsPage() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 4 } }}>
      <PageTitle title="Terms and conditions" sub={`Last updated ${UPDATED}. The short version: race fair, be decent to each other, and the commissioner has the final say.`} />

      <Section id="t-about" n={1} title="About these terms">
        <P>
          The National Kart League is a Mario Kart league run by friends, for fun, by Commissioner {COMMISSIONER.name}. These terms cover
          this website and your account on it. By creating an account, or by using the site, you agree to them. If you don't agree,
          please don't create an account.
        </P>
      </Section>

      <Section id="t-account" n={2} title="Your account">
        <List items={[
          "One account per person, under a display name the league will recognise you by.",
          "Keep your password to yourself. You're responsible for what's done with your account.",
          "Admins can link your account to your results, rename the player your results are under, and change your role.",
          "The commissioner can suspend or remove an account that breaks these terms or the rules.",
        ]} />
      </Section>

      <Section id="t-results" n={3} title="Results and fair play">
        <P>
          Racers enter their own places on race night on the honour system. Enter only what actually happened, and only for yourself
          unless you're an admin. Admins check results and can correct them. When there's a dispute, the results-screen photo settles
          it, and the commissioner's decision is final. The <A to="/rules">Rules</A> say how scoring, the rating and the playoffs work,
          and they can change between seasons.
        </P>
      </Section>

      <Section id="t-posts" n={4} title="Comments, pictures and what you post">
        <P>
          What you write and upload stays yours. By posting it, you let the league show it on the site to other members. Trash talk is
          part of the league. These aren't:
        </P>
        <List items={[
          "Harassment, threats or hate aimed at anyone.",
          "Anyone else's private information, or photos of people who haven't agreed to them.",
          "Sexual or graphic content. GIF search is limited to GIPHY's PG-13 rating, and the same goes for anything you upload.",
          "Anything that isn't yours to share, or that breaks the law.",
        ]} />
        <P>Admins can remove any comment or picture that breaks these rules. You can delete your own comments at any time.</P>
      </Section>

      <Section id="t-news" n={5} title="League news, interviews and recordings">
        <P>
          After a league night, racers may be interviewed, and the interview may be recorded. League news stories quote those
          interviews. Quotes are tidied for reading but never made up. Short audio clips of the quotes are published with each story,
          and anyone can play them. If you'd rather not be recorded, say so before the interview. To have a quote or clip taken
          down, write to <Mail />.
        </P>
      </Section>

      <Section id="t-email" n={6} title="Emails">
        <List items={[
          "Cup night emails (invites, changes and reminders) are off until you turn them on.",
          "The league newsletter, and an email when someone tags you in a comment, are on unless you turn them off.",
          "Each of these has a switch on your profile and an unsubscribe link in every email.",
          "Emails about your account itself, like confirming your address or resetting your password, are always sent.",
        ]} />
      </Section>

      <Section id="t-privacy" n={7} title="Your information">
        <P>What the site keeps about you:</P>
        <List items={[
          "Your email address and password. The password is stored scrambled (hashed), so nobody can read it, and your email is never shown to other racers.",
          "Your display name, profile picture, favourite character and colour.",
          "Your results, the cup nights you sign up for, your track votes, your comments, likes and tags.",
          "Which League news stories you've opened, so each reader is counted once. Only the totals are ever shown.",
        ]} />
        <P>Who can see it:</P>
        <List items={[
          "Anyone, signed in or not: standings, results and racers' names, the schedule, League news with its audio clips, and newsletter issues.",
          "Signed-in members only: profile pictures, results photos, comments, who's in for a cup night, and the list of members.",
        ]} />
        <P>
          The site doesn't show ads, doesn't use analytics or tracking, and never sells or shares your information. It relies on a
          few services to run. Supabase stores accounts and league data. GitHub Pages hosts the site. Gmail or Resend send the emails.
          GIPHY gets your search words when you look for a GIF. Google's Gemini reads results photos when an admin asks it to. Your
          browser keeps you signed in and remembers what you've already read. Photos are re-encoded before they're uploaded, which
          removes location and camera details.
        </P>
      </Section>

      <Section id="t-delete" n={8} title="Deleting your account">
        <P>
          You can delete your account from <A to="/account">your profile</A> at any time. That removes your account, your profile,
          your picture and your comments. A comment that has replies stays as "Comment deleted", so the replies still make sense.
          Your race results stay in the league's history under your player name, because the standings and everyone else's results
          depend on them. To have that name changed, write to <Mail />.
        </P>
      </Section>

      <Section id="t-site" n={9} title="The site itself">
        <P>
          The site is a hobby project, provided as it is. It may sometimes be down, slow or wrong. Results can be corrected after they
          are saved, and features come and go (see <A to="/whats-new">What's new</A>). The league isn't responsible for any loss from
          using it, as far as the law allows.
        </P>
      </Section>

      <Section id="t-nintendo" n={10} title="Nintendo">
        <P>
          The National Kart League is a fan league. It isn't affiliated with, endorsed by or sponsored by Nintendo. Mario Kart and its
          characters and courses are trademarks of Nintendo. Track pictures come from the Super Mario Wiki.
        </P>
      </Section>

      <Section id="t-changes" n={11} title="Changes to these terms">
        <P>
          These terms may change. The date at the top says when they last did, and important changes will be announced in the
          newsletter. Using the site after a change means you accept the new terms.
        </P>
      </Section>

      <Section id="t-contact" n={12} title="Questions">
        <P>
          Write to <Mail />, or see <A to="/contact">Contact</A>.
        </P>
      </Section>
    </Container>
  );
}
