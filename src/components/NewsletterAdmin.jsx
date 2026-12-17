import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import { sb, q, dbErr } from "../lib/supabaseClient";
import { useFlash } from "../context/FlashContext";
import { NEWSLETTERS, newsletterEmail } from "../lib/newsletters";
import { fmtDate } from "../lib/constants";
import { plural } from "./PageBits";
import { colors } from "../theme";

const missingFn = (e) => (e && e.code === "PGRST202") || /newsletter_|schema cache/i.test((e && e.message) || "");

// Admin › Newsletter: each issue in src/lib/newsletters.js, with a test send to yourself and the real send.
export default function NewsletterAdmin({ leagueName }) {
  const flash = useFlash();
  const [status, setStatus] = useState(null); // slug -> { sentAt, recipients, delivered, failed, waiting }
  const [audience, setAudience] = useState(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(null);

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

  async function send(issue, test) {
    setBusy(issue.slug + (test ? ":test" : "")); setError("");
    try {
      const { subject, html, text } = newsletterEmail(issue, { leagueName });
      const n = await q(sb.rpc("send_newsletter", { p_slug: issue.slug, p_subject: subject, p_html: html, p_text: text, p_test: test }));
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
    return <Alert severity="info">Re-run <b>supabase/schema.sql</b> (v18) in the Supabase SQL editor to send the newsletter.</Alert>;
  }

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Typography variant="body2" sx={{ color: colors.muted, mb: 1 }}>
        {audience == null ? "…" : `${plural(audience, "member")} get the newsletter.`} Emails go out through the same sender as cup night emails, so they're only logged until sending is set up (README › Cup night emails).
      </Typography>
      <Stack spacing={0}>
        {NEWSLETTERS.map((n) => {
          const st = status && status[n.slug];
          const sent = st && st.sentAt;
          return (
            <Box key={n.slug} sx={{ py: 1.5, borderBottom: `1px solid ${colors.line}`, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>{n.subject}</Typography>
                <Typography variant="body2" sx={{ color: colors.muted }}>
                  Written {fmtDate(n.date)} · {sent
                    ? `Sent ${fmtDate(String(st.sentAt).slice(0, 10))} to ${plural(st.recipients, "member")}: ${st.delivered} out${st.waiting ? `, ${st.waiting} waiting` : ""}${st.failed ? `, ${st.failed} not delivered` : ""}`
                    : "Not sent yet"}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Button size="small" component={RouterLink} to={`/newsletter/${n.slug}`}>Preview</Button>
                <Button size="small" variant="outlined" disabled={!!busy} onClick={() => send(n, true)}>
                  {busy === n.slug + ":test" ? "Sending…" : "Send me a test"}
                </Button>
                {!sent && <Button size="small" variant="contained" disabled={!!busy} onClick={() => setConfirm(n)}>Send to everyone</Button>}
              </Stack>
            </Box>
          );
        })}
      </Stack>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Send the newsletter?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            “{confirm && confirm.subject}” goes to {audience == null ? "every member" : plural(audience, "member")} who gets the newsletter. It can only be sent once, and it can't be changed after.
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
