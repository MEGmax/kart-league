// Cup night emails, the league newsletter and "you were tagged" emails: what each one says, and the send loop. Plain JS with no imports beyond ./ics.js,
// so the send-emails Edge Function (Deno), the tests and `npm run email:preview` (Node) share it.
import { buildIcs, cupsLabel } from "./ics.js";

export const DEFAULT_SITE_URL = "https://megmax.github.io/kart-league/";
export const DEFAULT_FROM = "National Kart League <cup-nights@example.com>";

// Reads the function's environment (Deno.env / process.env) into one config object.
// Emails are only really sent with EMAIL_MODE=send and a way to send: SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS,
// e.g. a Gmail account with an app password) or a Resend API key. Anything else logs them.
export function emailConfig(env) {
  const get = (k) => (typeof env === "function" ? env(k) : env[k]) || "";
  const apiKey = get("RESEND_API_KEY");
  const smtp = get("SMTP_HOST") && get("SMTP_USER") && get("SMTP_PASS")
    ? { host: get("SMTP_HOST"), port: Number(get("SMTP_PORT")) || 465, user: get("SMTP_USER"), pass: get("SMTP_PASS") }
    : null;
  return {
    mode: get("EMAIL_MODE") === "send" && (smtp || apiKey) ? "send" : "log",
    transport: smtp ? "smtp" : "resend",
    smtp,
    apiKey,
    from: get("EMAIL_FROM") || DEFAULT_FROM,
    siteUrl: withSlash(get("SITE_URL") || DEFAULT_SITE_URL),
    functionsUrl: get("SUPABASE_URL") ? get("SUPABASE_URL").replace(/\/$/, "") + "/functions/v1" : "",
    leagueName: get("LEAGUE_NAME") || "National Kart League",
  };
}

function withSlash(u) {
  return u.endsWith("/") ? u : u + "/";
}

// "National Kart League <a@b.c>" -> { name, email }
export function parseAddress(s) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(s || "");
  return m ? { name: m[1].replace(/^"|"$/g, ""), email: m[2] } : { name: "", email: String(s || "").trim() };
}

export function eventLink(cfg, eventId) {
  return `${cfg.siteUrl}#/schedule/${eventId}`;
}

// list: "cup_nights" (the default), "newsletter" or "mentions": which emails the link turns off.
export function unsubscribeLink(cfg, token, list = "cup_nights") {
  return `${cfg.siteUrl}#/unsubscribe/${token}${list === "cup_nights" ? "" : `?list=${list}`}`;
}

// The link to one comment on the site.
export function commentLink(cfg, story, commentId) {
  return `${cfg.siteUrl}#/news/${encodeURIComponent(story)}?comment=${encodeURIComponent(commentId)}`;
}

// "Someone tagged you in a comment" (v21). row: a claim_emails() result with comment_id, story, story_title,
// comment_text (tags already shown as @Name), comment_author and comment_pictures.
export function renderMention(row, cfg) {
  const who = row.comment_author || "Someone";
  const name = row.display_name || "racer";
  const title = (row.story_title || "").trim();
  const where = title ? `on “${title}”` : "on a League news story";
  const text0 = (row.comment_text || "").trim();
  const said = text0.length > 600 ? `${text0.slice(0, 597).trimEnd()}…` : text0;
  const pics = row.comment_pictures || 0;
  const picsLine = pics ? (pics === 1 ? "(and a picture)" : `(and ${pics} pictures)`) : "";
  const link = commentLink(cfg, row.story, row.comment_id);
  const unsub = unsubscribeLink(cfg, row.unsubscribe_token, "mentions");
  const subject = `${who} tagged you in a comment`;

  const text = [
    `Hi ${name},`,
    "",
    `${who} tagged you in a comment ${where}:`,
    "",
    said ? said.split("\n").map((l) => `> ${l}`).join("\n") : null,
    said && picsLine ? picsLine : !said && pics ? (pics === 1 ? "(a picture)" : `(${pics} pictures)`) : null,
    "",
    `Reply on the site: ${link}`,
    "",
    "--",
    `You get these because "Email me when someone tags me" is on in your ${cfg.leagueName} account.`,
    `Unsubscribe: ${unsub}`,
  ].filter((l) => l !== null).join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;background:#0B0E1F;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#F4F6FF">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B0E1F;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#151A33;border:1px solid #2A3260;border-radius:14px;padding:24px">
<tr><td>
<p style="margin:0 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#9AA3C7">${esc(cfg.leagueName)} · League news</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#FFD23F">${esc(who)} tagged you</h1>
<p style="margin:0 0 16px">Hi ${esc(name)}, ${esc(who)} tagged you in a comment ${title ? `on <b>“${esc(title)}”</b>` : "on a League news story"}:</p>
${said ? `<p style="margin:0 0 8px;padding:12px 16px;border-left:4px solid #FFD23F;background:#1C2246;border-radius:6px;white-space:pre-line">${esc(said)}</p>` : ""}
${picsLine || (!said && pics) ? `<p style="margin:0 0 8px;color:#9AA3C7">${esc(said ? picsLine : pics === 1 ? "A picture" : `${pics} pictures`)}</p>` : ""}
<p style="margin:22px 0"><a href="${esc(link)}" style="display:inline-block;background:#FFD23F;color:#1A1300;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:999px">See the comment and reply</a></p>
<p style="margin:0;font-size:12px;color:#9AA3C7">You get these because "Email me when someone tags me" is on in your account. <a href="${esc(unsub)}" style="color:#2EC4FF">Unsubscribe</a></p>
</td></tr></table></td></tr></table>
</body></html>`;

  const headers = {};
  if (cfg.functionsUrl) {
    headers["List-Unsubscribe"] = `<${cfg.functionsUrl}/unsubscribe?token=${row.unsubscribe_token}&list=mentions>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  return { to: row.email, from: cfg.from, subject, text, html, headers, attachments: [] };
}

// A newsletter issue arrives rendered (send_newsletter stores the site's rendering); only {{name}} and
// {{unsubscribe}} are filled in here, per person.
export function renderNewsletter(row, cfg) {
  const unsub = unsubscribeLink(cfg, row.unsubscribe_token, "newsletter");
  const name = row.display_name || "racer";
  const fill = (s, escape) => String(s || "")
    .split("{{name}}").join(escape ? esc(name) : name)
    .split("{{unsubscribe}}").join(escape ? esc(unsub) : unsub);
  const headers = {};
  if (cfg.functionsUrl) {
    headers["List-Unsubscribe"] = `<${cfg.functionsUrl}/unsubscribe?token=${row.unsubscribe_token}&list=newsletter>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  return { to: row.email, from: cfg.from, subject: row.subject, text: fill(row.body_text, false), html: fill(row.html, true), headers, attachments: [] };
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function formatWhen(iso, timeZone) {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long", month: "long", day: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(d);
  return { date, time, full: `${date} at ${time}` };
}

const COPY = {
  invite: { lead: "A new cup night is on the calendar.", button: "I'm in", subject: (w) => `Cup night: ${w.full}` },
  update: { lead: "A cup night changed. Here are the new details.", button: "See the cup night", subject: (w) => `Updated: cup night ${w.full}` },
  cancel: { lead: "This cup night is cancelled.", button: "See upcoming cup nights", subject: (w) => `Cancelled: cup night ${w.date}` },
  reminder: { lead: "You're in for cup night today.", button: "See who's in", subject: (w) => `Today: cup night at ${w.time}` },
};

// row: one claim_emails() result { id, kind, seq, email, display_name, unsubscribe_token, event_id, starts_at, cups, notes, timezone }
export function renderEmail(row, cfg, now = new Date()) {
  if (row.kind === "newsletter") return renderNewsletter(row, cfg);
  if (row.kind === "mention") return renderMention(row, cfg);
  const copy = COPY[row.kind];
  if (!copy) throw new Error(`Unknown email kind: ${row.kind}`);
  const when = formatWhen(row.starts_at, row.timezone || "America/Toronto");
  const link = row.kind === "cancel" ? `${cfg.siteUrl}#/schedule` : eventLink(cfg, row.event_id);
  const unsub = unsubscribeLink(cfg, row.unsubscribe_token);
  const cups = cupsLabel(row.cups);
  const notes = (row.notes || "").trim();
  const subject = copy.subject(when);

  const text = [
    `Hi ${row.display_name || "racer"},`,
    "",
    copy.lead,
    "",
    `When: ${when.full}`,
    `Cups: ${cups}`,
    notes ? `Notes: ${notes}` : null,
    "",
    `${copy.button}: ${link}`,
    "",
    "--",
    `You get these because "Email me about cup nights" is on in your ${cfg.leagueName} account.`,
    `Unsubscribe: ${unsub}`,
  ].filter((l) => l !== null).join("\n");

  const struck = row.kind === "cancel" ? "text-decoration:line-through;" : "";
  const html = `<!doctype html>
<html><body style="margin:0;background:#0B0E1F;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#F4F6FF">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B0E1F;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#151A33;border:1px solid #2A3260;border-radius:14px;padding:24px">
<tr><td>
<p style="margin:0 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#9AA3C7">${esc(cfg.leagueName)}</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#FFD23F">${esc(row.kind === "cancel" ? "Cup night cancelled" : row.kind === "reminder" ? "Cup night today" : "Cup night")}</h1>
<p style="margin:0 0 16px">Hi ${esc(row.display_name || "racer")}, ${esc(copy.lead.charAt(0).toLowerCase() + copy.lead.slice(1))}</p>
<p style="margin:0 0 6px;${struck}"><b>When:</b> ${esc(when.full)}</p>
<p style="margin:0 0 6px;${struck}"><b>Cups:</b> ${esc(cups)}</p>
${notes ? `<p style="margin:0 0 6px;white-space:pre-line"><b>Notes:</b> ${esc(notes)}</p>` : ""}
<p style="margin:22px 0"><a href="${esc(link)}" style="display:inline-block;background:#FFD23F;color:#1A1300;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:999px">${esc(copy.button)}</a></p>
<p style="margin:0;font-size:12px;color:#9AA3C7">You get these because "Email me about cup nights" is on in your account. <a href="${esc(unsub)}" style="color:#2EC4FF">Unsubscribe</a></p>
</td></tr></table></td></tr></table>
</body></html>`;

  const headers = {};
  if (cfg.functionsUrl) {
    // One-click unsubscribe from the mail app's own button (RFC 8058).
    headers["List-Unsubscribe"] = `<${cfg.functionsUrl}/unsubscribe?token=${row.unsubscribe_token}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  const attachments = [];
  if (row.kind !== "reminder") {
    const method = row.kind === "cancel" ? "CANCEL" : "REQUEST";
    const ics = buildIcs(
      { id: row.event_id, starts_at: row.starts_at, cups: row.cups, notes, sequence: row.seq },
      { method, url: eventLink(cfg, row.event_id), organizer: parseAddress(cfg.from), attendee: { name: row.display_name, email: row.email }, now },
    );
    attachments.push({ filename: "cup-night.ics", content: ics, contentType: `text/calendar; method=${method}; charset=UTF-8` });
  }

  return { to: row.email, from: cfg.from, subject, text, html, headers, attachments };
}

// ---- SMTP, with no dependencies (the Supabase dashboard can't bundle nodemailer) ----
// Implicit TLS on port 465 (Supabase Edge Functions can't use 587 or 25), AUTH LOGIN, one message per
// connection. `connect({ hostname, port })` opens the TLS socket: Deno.connectTls in the Edge Function, a fake
// in the tests. A socket is anything with read(Uint8Array) -> bytes read or null, write(Uint8Array) and close().

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64(s) {
  const bytes = typeof s === "string" ? enc.encode(s) : s;
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const wrap76 = (s) => s.replace(/.{1,76}/g, "$&\r\n").replace(/\r\n$/, "");

// A header value: plain if it's printable ASCII, else RFC 2047 UTF-8 base64.
function headerText(s) {
  const v = String(s).replace(/[\r\n]+/g, " ");
  return /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`;
}

function addressHeader(s) {
  const a = parseAddress(s);
  return a.name ? `${headerText(a.name).includes("=?") ? headerText(a.name) : `"${a.name.replace(/["\\]/g, "")}"`} <${a.email}>` : a.email;
}

// The whole message as SMTP DATA: text and HTML as alternatives, plus any attachments (the .ics invite).
export function mimeMessage(msg, { now = new Date(), id = `${Date.now()}.${Math.random().toString(36).slice(2)}` } = {}) {
  const from = parseAddress(msg.from);
  const domain = (from.email.split("@")[1] || "localhost").replace(/[^a-z0-9.-]/gi, "");
  const alt = `alt-${id}`, mixed = `mix-${id}`;
  const part = (type, body) => [`Content-Type: ${type}; charset=UTF-8`, "Content-Transfer-Encoding: base64", "", wrap76(b64(body))].join("\r\n");
  const alternative = [
    `--${alt}`, part("text/plain", msg.text || ""),
    `--${alt}`, part("text/html", msg.html || ""),
    `--${alt}--`,
  ].join("\r\n");
  const head = [
    `From: ${addressHeader(msg.from)}`,
    `To: ${msg.to}`,
    `Subject: ${headerText(msg.subject || "")}`,
    `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${id}@${domain}>`,
    "MIME-Version: 1.0",
    ...Object.entries(msg.headers || {}).map(([k, v]) => `${k}: ${String(v).replace(/[\r\n]+/g, " ")}`),
  ];
  const atts = msg.attachments || [];
  if (!atts.length) return [...head, `Content-Type: multipart/alternative; boundary="${alt}"`, "", alternative].join("\r\n");
  return [
    ...head, `Content-Type: multipart/mixed; boundary="${mixed}"`, "",
    `--${mixed}`, `Content-Type: multipart/alternative; boundary="${alt}"`, "", alternative,
    ...atts.flatMap((a) => [
      `--${mixed}`,
      `Content-Type: ${a.contentType || "application/octet-stream"}; name="${a.filename}"`,
      `Content-Disposition: attachment; filename="${a.filename}"`,
      "Content-Transfer-Encoding: base64", "", wrap76(b64(a.content)),
    ]),
    `--${mixed}--`,
  ].join("\r\n");
}

// Reads one SMTP reply (all its lines) from the socket.
function replyReader(sock) {
  let buf = "";
  const chunk = new Uint8Array(4096);
  return async function reply() {
    for (;;) {
      const lines = buf.split("\r\n");
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3}(?: |$)/.test(lines[i])) {
          const text = lines.slice(0, i + 1).join("\n");
          buf = lines.slice(i + 1).join("\r\n");
          return { code: Number(lines[i].slice(0, 3)), text };
        }
      }
      const n = await sock.read(chunk);
      if (n === null || n === 0) throw new Error(`SMTP connection closed${buf ? `: ${buf.slice(0, 200)}` : ""}`);
      buf += dec.decode(chunk.subarray(0, n), { stream: true });
    }
  };
}

export async function smtpSend(cfg, connect, msg, opts) {
  const sock = await connect({ hostname: cfg.smtp.host, port: cfg.smtp.port });
  const reply = replyReader(sock);
  const write = async (s) => {
    const bytes = enc.encode(s);
    let off = 0;
    while (off < bytes.length) off += await sock.write(bytes.subarray(off));
  };
  const step = async (cmd, ok, label = cmd) => {
    if (cmd != null) await write(cmd + "\r\n");
    const r = await reply();
    if (!ok.includes(r.code)) throw new Error(`SMTP ${label.split(" ")[0]} failed: ${r.text.slice(0, 300)}`);
    return r;
  };
  try {
    await step(null, [220], "greeting");
    await step("EHLO kart-league", [250]);
    await step("AUTH LOGIN", [334]);
    await step(b64(cfg.smtp.user), [334], "AUTH user");
    await step(b64(cfg.smtp.pass), [235], "AUTH password");
    await step(`MAIL FROM:<${parseAddress(msg.from).email}>`, [250]);
    await step(`RCPT TO:<${msg.to}>`, [250, 251]);
    await step("DATA", [354]);
    // Dot-stuffing: a line starting with "." gets a second one.
    const data = mimeMessage(msg, opts).replace(/(^|\r\n)\./g, "$1..");
    await step(`${data}\r\n.`, [250], "DATA body");
    await write("QUIT\r\n");
  } finally {
    try { sock.close(); } catch { /* already closed */ }
  }
}

// The provider call for processBatch. SMTP has no idempotency key; it goes in a header for tracing only.
export function smtpDeliver(cfg, connect) {
  return (msg, key) => smtpSend(cfg, connect, { ...msg, headers: { ...msg.headers, "X-Entity-Ref-ID": key } });
}

export function idempotencyKey(row) {
  return `cup-night-email-${row.id}`;
}

// Sends (or, in log mode, logs) each claimed row and reports back with complete(id, ok, error, logged).
// One bad email never stops the rest. deliver(message, idempotencyKey) is the provider call.
export async function processBatch(rows, { cfg, deliver, complete, log = console.log }) {
  const results = [];
  for (const row of rows) {
    try {
      const msg = renderEmail(row, cfg);
      if (cfg.mode === "send") {
        await deliver(msg, idempotencyKey(row));
        await complete(row.id, true, null, false);
      } else {
        log(`[email:log] #${row.id} ${row.kind} to ${msg.to}: ${msg.subject}${msg.attachments.length ? " (+ .ics)" : ""}`);
        await complete(row.id, true, null, true);
      }
      results.push({ id: row.id, ok: true });
    } catch (e) {
      const error = String((e && e.message) || e);
      results.push({ id: row.id, ok: false, error });
      try { await complete(row.id, false, error, false); } catch { /* the row is retried after 10 minutes */ }
    }
  }
  return results;
}

function toBase64(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

// Resend's send API. The idempotency key makes a retried request return the first result instead of sending again.
export function resendDeliver(cfg, fetchImpl = fetch) {
  return async function deliver(msg, key) {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({
        from: msg.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, headers: msg.headers,
        attachments: msg.attachments.map((a) => ({ filename: a.filename, content: toBase64(a.content), content_type: a.contentType })),
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  };
}
