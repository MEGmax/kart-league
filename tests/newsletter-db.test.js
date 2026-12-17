// The league newsletter in the real schema (supabase/schema.sql loaded into PGlite, v18): who it's queued
// for, test sends, sending once, what the sender gets, and unsubscribing from it alone.
import { beforeEach, describe, expect, it } from "vitest";
import { localDb, addUser, as } from "../scripts/lib/localdb.js";

let db, admin, ben, cy;

beforeEach(async () => {
  db = await localDb();
  admin = await addUser(db, { email: "ada@test.dev", name: "Ada", role: "admin" });
  ben = await addUser(db, { email: "ben@test.dev", name: "Ben", optIn: true });
  cy = await addUser(db, { email: "cy@test.dev", name: "Cy" });
});

const send = async (who, test = false, slug = "season-1-playoffs") =>
  (await as(db, who, "select public.send_newsletter($1, 'Playoff Sunday', '<p>Hi {{name}}</p><a href=\"{{unsubscribe}}\">x</a>', 'Hi {{name}}', $2) as n", [slug, test])).rows[0].n;
const claim = async () => (await as(db, "service", "select * from public.claim_emails(50)")).rows;
const queued = async () => (await db.query("select user_id, sequence, status from public.email_outbox where kind = 'newsletter' order by sequence, user_id")).rows;

describe("the newsletter", () => {
  it("only admins can send it", async () => {
    await expect(send(ben)).rejects.toThrow(/Only admins/);
    await expect(send(null)).rejects.toThrow(/permission denied/);
    await expect(as(db, ben, "select public.newsletter_audience() as n")).resolves.toMatchObject({ rows: [{ n: null }] });
  });

  it("goes to every confirmed member with it on (on by default), once", async () => {
    await db.query("update public.profiles set email_newsletter = false where id = $1", [cy]);
    await db.query("insert into auth.users (email, email_confirmed_at) values ('unconfirmed@test.dev', null)");
    expect((await as(db, admin, "select public.newsletter_audience() as n")).rows[0].n).toBe(2);
    expect(await send(admin)).toBe(2);
    expect((await queued()).map((r) => r.user_id).sort()).toEqual([admin, ben].sort());
    await expect(send(admin)).rejects.toThrow(/already been sent/);
    const [st] = (await as(db, admin, "select * from public.newsletter_status()")).rows;
    expect(st).toMatchObject({ slug: "season-1-playoffs", recipients: 2, delivered: 0, waiting: 2 });
  });

  it("sends test copies to the admin alone, as often as they like, before and after the real send", async () => {
    expect(await send(admin, true)).toBe(1);
    expect(await send(admin, true)).toBe(1);
    expect(await queued()).toEqual([
      { user_id: admin, sequence: 1, status: "pending" },
      { user_id: admin, sequence: 2, status: "pending" },
    ]);
    expect(await send(admin)).toBe(3);
    expect(await send(admin, true)).toBe(1);
  });

  it("hands the sender the issue with each person's name and unsubscribe token, and skips people who turned it off", async () => {
    await send(admin);
    await db.query("update public.profiles set email_newsletter = false where id = $1", [cy]);
    const rows = await claim();
    expect(rows.map((r) => [r.kind, r.email, r.subject, r.body_text, r.event_id]).sort()).toEqual([
      ["newsletter", "ada@test.dev", "Playoff Sunday", "Hi {{name}}", null],
      ["newsletter", "ben@test.dev", "Playoff Sunday", "Hi {{name}}", null],
    ]);
    expect(rows.every((r) => r.unsubscribe_token && r.html.includes("{{unsubscribe}}"))).toBe(true);
    const skipped = (await db.query("select last_error from public.email_outbox where user_id = $1", [cy])).rows;
    expect(skipped).toEqual([{ last_error: "opted out" }]);
  });

  it("can't be changed once sent, and refuses bad input", async () => {
    await send(admin);
    await as(db, admin, "select public.send_newsletter('season-1-playoffs', 'Changed', '<p>new</p>', 'new', true)");
    expect((await db.query("select subject from public.newsletters")).rows).toEqual([{ subject: "Playoff Sunday" }]);
    await expect(send(admin, false, "Not A Slug")).rejects.toThrow(/doesn't exist/);
    await expect(as(db, admin, "select public.send_newsletter('x', '', '', '')")).rejects.toThrow(/empty/);
  });

  it("is kept away from everyone but the sender", async () => {
    await send(admin);
    for (const who of [null, ben, admin]) {
      await expect(as(db, who, "select * from public.newsletters")).rejects.toThrow(/permission denied/);
    }
  });

  it("unsubscribes from the newsletter alone, and cup night links still unsubscribe from cup nights", async () => {
    await send(admin);
    const [row] = (await claim()).filter((r) => r.email === "ben@test.dev");
    await as(db, null, "select public.unsubscribe_email($1, 'newsletter')", [row.unsubscribe_token]);
    let p = (await db.query("select email_newsletter, email_cup_nights from public.profiles where id = $1", [ben])).rows[0];
    expect(p).toEqual({ email_newsletter: false, email_cup_nights: true });
    await as(db, null, "select public.unsubscribe_email($1)", [row.unsubscribe_token]);
    p = (await db.query("select email_newsletter, email_cup_nights from public.profiles where id = $1", [ben])).rows[0];
    expect(p).toEqual({ email_newsletter: false, email_cup_nights: false });
  });

  it("lets members turn it off and on themselves", async () => {
    await as(db, ben, "update public.profiles set email_newsletter = false where id = $1", [ben]);
    expect((await db.query("select email_newsletter from public.profiles where id = $1", [ben])).rows[0].email_newsletter).toBe(false);
  });
});

describe("a personal newsletter (v19)", () => {
  const copy = (uid, who) => ({ user_id: uid, subject: `${who}, your Season 1 in review`, html: `<p>${who}'s season</p><a href="{{unsubscribe}}">u</a>`, text: `${who}'s season` });
  const sendP = async (who, copies, test = false) =>
    (await as(db, who, "select public.send_personal_newsletter('season-1-review', 'Your Season 1 in review', $1, $2) as n", [JSON.stringify(copies), test])).rows[0].n;

  it("queues each member their own copy, once, and the sender gets each one", async () => {
    await db.query("update public.profiles set email_newsletter = false where id = $1", [cy]);
    expect(await sendP(admin, [copy(admin, "Ada"), copy(ben, "Ben"), copy(cy, "Cy")])).toBe(2);
    await expect(sendP(admin, [copy(ben, "Ben")])).rejects.toThrow(/already been sent/);
    const rows = await claim();
    expect(rows.map((r) => [r.email, r.subject, r.body_text]).sort()).toEqual([
      ["ada@test.dev", "Ada, your Season 1 in review", "Ada's season"],
      ["ben@test.dev", "Ben, your Season 1 in review", "Ben's season"],
    ]);
  });

  it("sends a test of anyone's copy to the admin alone", async () => {
    expect(await sendP(admin, [copy(ben, "Ben")], true)).toBe(1);
    const [row] = await claim();
    expect([row.email, row.subject]).toEqual(["ada@test.dev", "Ben, your Season 1 in review"]);
    expect((await db.query("select sent_at from public.newsletters")).rows[0].sent_at).toBeNull();
  });

  it("is admins only, and refuses empty copies", async () => {
    await expect(sendP(ben, [copy(ben, "Ben")])).rejects.toThrow(/Only admins/);
    await expect(sendP(admin, [])).rejects.toThrow(/nobody/);
    await expect(sendP(admin, [{ user_id: ben, subject: "", html: "" }])).rejects.toThrow(/empty/);
  });

  it("leaves an ordinary issue's emails using the issue's own text", async () => {
    await send(admin);
    const rows = await claim();
    expect(rows.every((r) => r.subject === "Playoff Sunday" && r.body_text === "Hi {{name}}")).toBe(true);
  });
});
