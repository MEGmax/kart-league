// The newsletter's issues and rendering (src/lib/newsletters.js), and how the sender fills in and sends one
// (supabase/functions/_shared/cupNightEmail.js).
import { describe, expect, it, vi } from "vitest";
import { NEWSLETTERS, newsletterEmail, PUBLIC_SITE } from "../src/lib/newsletters.js";
import { NEWS } from "../src/lib/news.js";
import { emailConfig, renderEmail, smtpDeliver } from "../supabase/functions/_shared/cupNightEmail.js";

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
    const { html, text } = newsletterEmail(NEWSLETTERS[0], { site: "http://localhost:5173/kart-league/", web: true });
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

  it("sends through the SMTP transport, made once", async () => {
    const sendMail = vi.fn(async () => ({}));
    const createTransport = vi.fn(() => ({ sendMail }));
    const deliver = smtpDeliver(cfg, createTransport);
    const msg = { to: "b@x.dev", from: cfg.from, subject: "S", text: "t", html: "h", headers: { A: "1" }, attachments: [] };
    await deliver(msg, "k1");
    await deliver(msg, "k2");
    expect(createTransport).toHaveBeenCalledTimes(1);
    expect(createTransport).toHaveBeenCalledWith({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: "league@gmail.com", pass: "pw" } });
    expect(sendMail).toHaveBeenLastCalledWith(expect.objectContaining({ to: "b@x.dev", subject: "S", headers: { A: "1", "X-Entity-Ref-ID": "k2" } }));
  });
});
