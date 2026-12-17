// The newsletter's issues and rendering (src/lib/newsletters.js), and how the sender fills in and sends one
// (supabase/functions/_shared/cupNightEmail.js).
import { describe, expect, it } from "vitest";
import { NEWSLETTERS, newsletterEmail, PUBLIC_SITE } from "../src/lib/newsletters.js";
import { NEWS } from "../src/lib/news.js";
import { emailConfig, renderEmail, smtpDeliver, mimeMessage } from "../supabase/functions/_shared/cupNightEmail.js";

describe("newsletter issues", () => {
  it("have unique slugs, newest first, and only link stories that exist", () => {
    const slugs = NEWSLETTERS.map((n) => n.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const n of NEWSLETTERS) {
      expect(n.slug).toMatch(/^[a-z0-9-]{1,120}$/);
      expect(n.subject.length).toBeLessThanOrEqual(200);
      for (const b of n.blocks) for (const s of b.stories || []) expect(NEWS.some((x) => x.slug === s)).toBe(true);
    }
    expect([...NEWSLETTERS].sort((a, b) => b.date.localeCompare(a.date))).toEqual(NEWSLETTERS);
  });

  it("render as an email with the per-person placeholders and public links", () => {
    for (const n of NEWSLETTERS) {
      const { subject, html, text } = newsletterEmail(n, { leagueName: "National Kart League" });
      expect(subject).toBe(n.subject);
      expect(html).toContain("{{unsubscribe}}");
      expect(text).toContain("Unsubscribe: {{unsubscribe}}");
      expect(html).toContain(`${PUBLIC_SITE}#/newsletter/${n.slug}`);
      expect(html).not.toMatch(/localhost/);
      expect(html.length).toBeLessThan(300000);
    }
  });

  it("render for the site with no placeholders left", () => {
    const { html, text } = newsletterEmail(NEWSLETTERS.find((n) => !n.personal), { site: "http://localhost:5173/kart-league/", web: true });
    expect(html).not.toMatch(/\{\{/);
    expect(text).not.toMatch(/\{\{/);
    expect(html).toContain("Hi racer,");
    expect(html).toContain("http://localhost:5173/kart-league/#/account");
  });

  it("escapes what it shows", () => {
    const issue = { slug: "x", date: "2026-01-01", subject: "S", preheader: "<b>", kicker: "K", title: "A & B", blocks: [{ p: "<script>" }] };
    const { html } = newsletterEmail(issue);
    expect(html).toContain("A &amp; B");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });
});

describe("sending a newsletter", () => {
  const cfg = emailConfig({ EMAIL_MODE: "send", SMTP_HOST: "smtp.gmail.com", SMTP_USER: "league@gmail.com", SMTP_PASS: "pw", EMAIL_FROM: "NKL <league@gmail.com>", SUPABASE_URL: "https://x.supabase.co" });

  it("uses SMTP on port 465 when it's set, and stays in log mode without a way to send", () => {
    expect(cfg).toMatchObject({ mode: "send", transport: "smtp", smtp: { host: "smtp.gmail.com", port: 465, user: "league@gmail.com" } });
    expect(emailConfig({ EMAIL_MODE: "send" }).mode).toBe("log");
    expect(emailConfig({ EMAIL_MODE: "send", RESEND_API_KEY: "k" })).toMatchObject({ mode: "send", transport: "resend" });
  });

  it("fills in each person's name (escaped) and newsletter unsubscribe link", () => {
    const row = { kind: "newsletter", email: "b@x.dev", display_name: "Ben <3", unsubscribe_token: "tok", subject: "Hi", html: "<p>Hi {{name}}</p><a href=\"{{unsubscribe}}\">u</a>", body_text: "Hi {{name}}\n{{unsubscribe}}" };
    const msg = renderEmail(row, cfg);
    expect(msg.html).toBe(`<p>Hi Ben &lt;3</p><a href="${cfg.siteUrl}#/unsubscribe/tok?list=newsletter">u</a>`);
    expect(msg.text).toBe(`Hi Ben <3\n${cfg.siteUrl}#/unsubscribe/tok?list=newsletter`);
    expect(msg.headers["List-Unsubscribe"]).toBe("<https://x.supabase.co/functions/v1/unsubscribe?token=tok&list=newsletter>");
    expect(msg.attachments).toEqual([]);
  });

  // A fake SMTP server: answers each command the way Gmail does, and records what it was sent.
  function fakeServer(replies = {}) {
    const sent = [];
    const queue = ["220 smtp.gmail.com ESMTP ready\r\n"];
    let inData = false, dataBuf = "";
    const conns = [];
    const connect = async (opts) => {
      conns.push(opts);
      return {
        async read(buf) {
          await Promise.resolve();
          const next = queue.shift();
          if (next == null) return null;
          const bytes = new TextEncoder().encode(next);
          buf.set(bytes);
          return bytes.length;
        },
        async write(bytes) {
          const s = new TextDecoder().decode(bytes);
          if (inData) {
            dataBuf += s;
            if (dataBuf.endsWith("\r\n.\r\n")) { inData = false; sent.push({ data: dataBuf }); queue.push("250 2.0.0 OK queued\r\n"); }
            return bytes.length;
          }
          const cmd = s.replace(/\r\n$/, "");
          sent.push(cmd);
          const verb = cmd.split(" ")[0];
          if (replies[verb]) queue.push(replies[verb]);
          else if (verb === "EHLO") queue.push("250-smtp.gmail.com at your service\r\n250-AUTH LOGIN PLAIN\r\n250 SMTPUTF8\r\n");
          else if (verb === "AUTH") queue.push("334 VXNlcm5hbWU6\r\n");
          else if (sent.length === 3) queue.push("334 UGFzc3dvcmQ6\r\n");
          else if (sent.length === 4) queue.push(replies.password || "235 2.7.0 Accepted\r\n");
          else if (verb === "DATA") { inData = true; queue.push("354 Go ahead\r\n"); }
          else if (verb === "QUIT") queue.push("221 bye\r\n");
          else queue.push("250 OK\r\n");
          return bytes.length;
        },
        close() {},
      };
    };
    return { connect, sent, conns };
  }

  const msg = { to: "b@x.dev", from: cfg.from, subject: "Playoff Sunday: é", text: "Hi\n.dot line", html: "<p>Hi</p>", headers: { "List-Unsubscribe": "<u>" }, attachments: [] };

  it("signs in to Gmail with AUTH LOGIN on port 465 and sends the message", async () => {
    const srv = fakeServer();
    await smtpDeliver(cfg, srv.connect)(msg, "k1");
    expect(srv.conns).toEqual([{ hostname: "smtp.gmail.com", port: 465 }]);
    expect(srv.sent.slice(0, 8)).toEqual([
      "EHLO kart-league", "AUTH LOGIN", btoa("league@gmail.com"), btoa("pw"),
      "MAIL FROM:<league@gmail.com>", "RCPT TO:<b@x.dev>", "DATA", expect.objectContaining({ data: expect.any(String) }),
    ]);
    expect(srv.sent[8]).toBe("QUIT");
    const data = srv.sent[7].data;
    expect(data).toContain("Subject: =?UTF-8?B?");
    expect(data).toContain("List-Unsubscribe: <u>");
    expect(data).toContain("X-Entity-Ref-ID: k1");
    expect(data.endsWith("\r\n.\r\n")).toBe(true);
  });

  it("fails with Gmail's reason when the password is wrong, without sending", async () => {
    const srv = fakeServer({ password: "535-5.7.8 Username and Password not accepted.\r\n535 5.7.8 https://support.google.com/mail/?p=BadCredentials\r\n" });
    await expect(smtpDeliver(cfg, srv.connect)(msg, "k")).rejects.toThrow(/SMTP AUTH failed: 535-5.7.8 Username and Password not accepted/);
    expect(srv.sent).not.toContain("DATA");
  });

  it("builds a MIME message with text and HTML, and attachments when there are any", () => {
    const plain = mimeMessage(msg, { id: "t", now: new Date("2026-12-17T12:00:00Z") });
    expect(plain).toContain('Content-Type: multipart/alternative; boundary="alt-t"');
    expect(plain).toContain("Date: Thu, 17 Dec 2026 12:00:00 +0000");
    expect(plain).toContain('From: "NKL" <league@gmail.com>');
    const withIcs = mimeMessage({ ...msg, attachments: [{ filename: "cup-night.ics", content: "BEGIN:VCALENDAR", contentType: "text/calendar; method=REQUEST; charset=UTF-8" }] }, { id: "t" });
    expect(withIcs).toContain('Content-Type: multipart/mixed; boundary="mix-t"');
    expect(withIcs).toContain('Content-Disposition: attachment; filename="cup-night.ics"');
    expect(withIcs).toContain(btoa("BEGIN:VCALENDAR"));
    expect(withIcs.split("\r\n").every((l) => l.length <= 998)).toBe(true);
  });
});
