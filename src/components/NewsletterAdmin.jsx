import { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import { sb, q, dbErr } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useFlash } from "../context/FlashContext";
import { NEWSLETTERS, newsletterEmail } from "../lib/newsletters";
import { useSeasonReviews, reviewCopy } from "../lib/seasonReviewData";
import { fmtDate } from "../lib/constants";
import { plural } from "./PageBits";
import { colors } from "../theme";

const missingFn = (e) => (e && e.code === "PGRST202") || /newsletter|schema cache/i.test((e && e.message) || "");

// Admin › Newsletter: each issue in src/lib/newsletters.js, with a test send to yourself and the real send.
// A personal issue (your season in review) is built per racer: pick whose copy to preview or test.
export default function NewsletterAdmin({ leagueName }) {
  const flash = useFlash();
  const { user } = useAuth();
  const [status, setStatus] = useState(null); // slug -> { sentAt, recipients, delivered, failed, waiting }
  const [audience, setAudience] = useState(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [racer, setRacer] = useState({}); // personal issue slug -> player id whose copy to preview/test

  const personal = NEWSLETTERS.find((n) => n.personal);
  const reviews = useSeasonReviews(personal ? personal.season : 1, !!personal);
  const mine = useMemo(() => (reviews && user ? reviews.find((x) => x.player.userId === user.id) : null), [reviews, user]);

  const load = useCallback(async () => {
    try {
      const [rows, n] = await Promise.all([q(sb.rpc("newsletter_status")), q(sb.rpc("newsletter_audience"))]);
      setStatus(Object.fromEntries((rows || []).map((r) => [r.slug, {
        sentAt: r.sent_at, recipients: r.recipients, delivered: r.delivered, failed: r.failed, waiting: r.waiting,
      }])));
      setAudience(n);
      setMissing(false);
    } catch (e) {
      if (missingFn(e)) setMissing(true); else setError(dbErr(e));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const pickedFor = (issue) => {
    const id = racer[issue.slug] || (mine && mine.player.id) || (reviews && reviews[0] && reviews[0].player.id);
    return reviews ? reviews.find((x) => x.player.id === id) || null : null;
  };
  // Everyone with an account linked to their player gets their own copy.
  const copiesFor = (issue) => (reviews || []).filter((x) => x.player.userId).map((x) => {
    const { subject, html, text } = reviewCopy(issue, x.review, { leagueName });
    return { user_id: x.player.userId, subject, html, text };
  });

  async function send(issue, test) {
    setBusy(issue.slug + (test ? ":test" : "")); setError("");
    try {
      let n;
      if (issue.personal) {
        const pick = pickedFor(issue);
        const copies = test
          ? (pick ? [{ user_id: user.id, ...reviewCopy(issue, pick.review, { leagueName }) }] : [])
          : copiesFor(issue);
        n = await q(sb.rpc("send_personal_newsletter", { p_slug: issue.slug, p_subject: issue.subject, p_copies: copies, p_test: test }));
      } else {
        const { subject, html, text } = newsletterEmail(issue, { leagueName });
        n = await q(sb.rpc("send_newsletter", { p_slug: issue.slug, p_subject: subject, p_html: html, p_text: text, p_test: test }));
      }
      flash(test ? "Test queued: it should reach your inbox within a couple of minutes." : `Newsletter queued for ${plural(n, "member")}.`);
      setConfirm(null);
      load();
    } catch (e) {
      setError(dbErr(e));
    } finally {
      setBusy("");
    }
  }

  if (missing) {
    return <Alert severity="info">Re-run <b>supabase/schema.sql</b> in the Supabase SQL editor to send the newsletter.</Alert>;
  }

  const withAccounts = reviews ? reviews.filter((x) => x.player.userId).length : 0;

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Typography variant="body2" sx={{ color: colors.muted, mb: 1 }}>
        {audience == null ? "…" : `${plural(audience, "member")} get the newsletter.`}
      </Typography>
      <Stack spacing={0}>
        {NEWSLETTERS.map((n) => {
          const st = status && status[n.slug];
          const sent = st && st.sentAt;
          const pick = n.personal ? pickedFor(n) : null;
          return (
            <Box key={n.slug} sx={{ py: 1.5, borderBottom: `1px solid ${colors.line}`, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>{n.subject}</Typography>
                <Typography variant="body2" sx={{ color: colors.muted }}>
                  {n.personal ? "A personal copy for each racer · " : ""}Written {fmtDate(n.date)} · {sent
                    ? `Sent ${fmtDate(String(st.sentAt).slice(0, 10))} to ${plural(st.recipients, "member")}: ${st.delivered} out${st.waiting ? `, ${st.waiting} waiting` : ""}${st.failed ? `, ${st.failed} not delivered` : ""}`
                    : "Not sent yet"}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
                {n.personal && (
                  <TextField select size="small" label="Copy for" value={pick ? pick.player.id : ""} disabled={!reviews}
                    onChange={(e) => setRacer((r) => ({ ...r, [n.slug]: e.target.value }))} sx={{ minWidth: 150 }}>
                    {(reviews || []).map((x) => <MenuItem key={x.player.id} value={x.player.id}>{x.review.first}{x.review.first !== x.player.name ? ` (${x.player.name})` : ""}</MenuItem>)}
                  </TextField>
                )}
                <Button size="small" component={RouterLink} to={`/newsletter/${n.slug}${pick ? `?racer=${encodeURIComponent(pick.review.player.slug)}` : ""}`}>Preview</Button>
                <Button size="small" variant="outlined" disabled={!!busy || (n.personal && !pick)} onClick={() => send(n, true)}>
                  {busy === n.slug + ":test" ? "Sending…" : "Send me a test"}
                </Button>
                {!sent && <Button size="small" variant="contained" disabled={!!busy || (n.personal && !withAccounts)} onClick={() => setConfirm(n)}>Send to everyone</Button>}
              </Stack>
            </Box>
          );
        })}
      </Stack>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Send the newsletter?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            {confirm && confirm.personal
              ? <>Each of the {plural(withAccounts, "racer")} with an account gets their own “{confirm.subject}”, if they have the newsletter on. Racers without an account linked to their player don't get one. It can only be sent once.</>
              : <>“{confirm && confirm.subject}” goes to {audience == null ? "every member" : plural(audience, "member")} who gets the newsletter. It can only be sent once, and it can't be changed after.</>}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} disabled={!!busy}>Not yet</Button>
          <Button variant="contained" disabled={!!busy} onClick={() => send(confirm, false)}>{busy ? "Sending…" : "Send it"}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
