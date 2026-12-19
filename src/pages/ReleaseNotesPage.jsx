// #/whats-new: the site's release notes, newest first, grouped by day. Made from the git history when the
// site is built (src/lib/releaseNotes.js, scripts/lib/releaseNotesPlugin.js), so every update to the site
// adds itself here. Entries since your last visit are marked New.
import { useEffect, useState } from "react";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import RELEASES from "virtual:release-notes";
import { byDay, dayLabel, unseen } from "../lib/releaseNotes";
import { markSeen, seenId } from "../lib/releaseSeen";
import { PageTitle, plural } from "../components/PageBits";
import { colors } from "../theme";

const FIRST_DAYS = 10; // days shown before "Show older updates"

function Entry({ e, isNew }) {
  const label = e.area || (e.fix ? "Fix" : null);
  return (
    <Box component="li" sx={{ py: 1.75, borderTop: `1px solid ${colors.line}`, "&:first-of-type": { borderTop: 0 } }}>
      {(label || isNew) && (
        <Typography component="div" sx={{ color: colors.muted, fontWeight: 600, fontSize: "0.875rem", display: "flex", alignItems: "center", gap: 1 }}>
          {label}
          {isNew && (
            <Box component="span" sx={{ color: colors.ink, bgcolor: colors.raised, borderRadius: 99, px: 1, py: 0.125, fontSize: "0.875rem", fontWeight: 700 }}>
              New
            </Box>
          )}
        </Typography>
      )}
      <Typography sx={{ fontWeight: 600, fontSize: "1.0625rem", lineHeight: 1.35, mt: label || isNew ? 0.25 : 0 }}>{e.title}</Typography>
      {e.notes.length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5, display: "grid", gap: 0.5 }}>
          {e.notes.map((n) => <Typography component="li" key={n} sx={{ color: colors.muted }}>{n}</Typography>)}
        </Box>
      )}
    </Box>
  );
}

export default function ReleaseNotesPage() {
  // How many were new when the page opened; then this visit counts as seen.
  const [fresh] = useState(() => unseen(RELEASES, seenId()));
  const [all, setAll] = useState(false);
  useEffect(() => { if (RELEASES.length) markSeen(RELEASES[0].id); }, []);

  const days = byDay(RELEASES);
  const shown = all ? days : days.slice(0, FIRST_DAYS);
  const newIds = new Set(RELEASES.slice(0, fresh).map((e) => e.id));
  const since = days.length ? dayLabel(days[days.length - 1].day) : null;

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 4 } }}>
      <PageTitle
        title="What's new"
        sub={RELEASES.length
          ? `Every update to the site, newest first: ${plural(RELEASES.length, "update")} since ${since}. This page updates itself whenever the site does.`
          : "Every update to the site, newest first."}
      />
      {fresh > 0 && (
        <Typography sx={{ mb: 2, fontWeight: 600 }}>{plural(fresh, "update")} since you last looked.</Typography>
      )}
      {!RELEASES.length && <Typography sx={{ color: colors.muted }}>Nothing to show yet.</Typography>}

      {shown.map((d) => (
        <Box component="section" key={d.day} aria-labelledby={`day-${d.day}`} sx={{ pt: 2.5, pb: 1, borderTop: `1px solid ${colors.rule}` }}>
          <Typography id={`day-${d.day}`} component="h2" sx={{ fontWeight: 700, fontSize: "1.125rem" }}>{dayLabel(d.day)}</Typography>
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, mt: 0.5 }}>
            {d.items.map((e) => <Entry key={e.id} e={e} isNew={newIds.has(e.id)} />)}
          </Box>
        </Box>
      ))}

      {!all && days.length > FIRST_DAYS && (
        <Box sx={{ pt: 2, borderTop: `1px solid ${colors.rule}` }}>
          <Button variant="outlined" color="inherit" onClick={() => setAll(true)} sx={{ borderColor: colors.rule }}>
            Show older updates ({plural(days.length - FIRST_DAYS, "more day", "more days")})
          </Button>
        </Box>
      )}
    </Container>
  );
}
