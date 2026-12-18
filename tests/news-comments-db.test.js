// Comments on League news in the real schema (supabase/schema.sql loaded into PGlite), as each role.
import { beforeEach, describe, expect, it } from "vitest";
import { localDb, addUser, as } from "../scripts/lib/localdb.js";

let db, admin, ben, cy;

beforeEach(async () => {
  db = await localDb();
  admin = await addUser(db, { email: "ada@test.dev", name: "Ada", role: "admin" });
  ben = await addUser(db, { email: "ben@test.dev", name: "Ben" });
  cy = await addUser(db, { email: "cy@test.dev", name: "Cy" });
});

const post = async (who, story, body, parent = null) => (await as(db, who, "select public.post_comment($1, $2, $3) as id", [story, body, parent])).rows[0].id;
const vote = (who, id, v) => as(db, who, "select public.vote_comment($1, $2)", [id, v]);
const full = async (who, story) => (await as(db, who, "select id, parent_id, body, display_name, deleted, likes, dislikes, my_vote from public.story_comments($1)", [story])).rows;
const activity = async (who) => (await as(db, who, "select story, body, display_name, kind from public.my_comment_activity()")).rows;
const tag = (name, id) => `@[${name}](${id})`;
const del = (who, id) => as(db, who, "select public.delete_comment($1)", [id]);
const list = async (who, story) => (await as(db, who, "select body, display_name, mine, player_id from public.story_comments($1)", [story])).rows;

describe("news comments", () => {
  it("lists a story's comments oldest first, with names and which are yours", async () => {
    await post(ben, "gerrard-goes-perfect", "  What a cup!\n");
    await post(cy, "gerrard-goes-perfect", "Fraud.");
    await post(cy, "another-story", "Elsewhere");
    await db.query("insert into public.players (id, name, user_id) values ('p-ben', 'Ben', $1)", [ben]);
    expect(await list(ben, "gerrard-goes-perfect")).toEqual([
      { body: "What a cup!", display_name: "Ben", mine: true, player_id: "p-ben" },
      { body: "Fraud.", display_name: "Cy", mine: false, player_id: null },
    ]);
  });

  it("refuses empty and over-long comments", async () => {
    await expect(post(ben, "s", "   \n ")).rejects.toThrow(/Write something/);
    await expect(post(ben, "s", "x".repeat(1001))).rejects.toThrow(/at most 1000/);
    await expect(post(ben, "", "hi")).rejects.toThrow(/doesn't exist/);
  });

  it("lets you delete your own, and admins delete anyone's", async () => {
    const mine = await post(ben, "s", "one");
    const theirs = await post(cy, "s", "two");
    await expect(del(ben, theirs)).rejects.toThrow(/your own/);
    await del(ben, mine);
    await del(admin, theirs);
    expect(await list(cy, "s")).toEqual([]);
  });

  it("is members only: visitors can't read or post, and nobody writes the table directly", async () => {
    await post(ben, "s", "hello");
    await expect(as(db, null, "select * from public.story_comments('s')")).rejects.toThrow(/permission denied/);
    await expect(as(db, null, "select public.post_comment('s', 'hi')")).rejects.toThrow(/permission denied/);
    await expect(as(db, null, "select * from public.news_comments")).rejects.toThrow(/permission denied/);
    await expect(as(db, ben, "insert into public.news_comments (story, user_id, body) values ('s', $1, 'sneaky')", [ben])).rejects.toThrow(/permission denied/);
    await expect(as(db, ben, "update public.news_comments set body = 'edited'")).rejects.toThrow(/permission denied/);
    expect((await as(db, cy, "select count(*)::int as n from public.news_comments")).rows[0].n).toBe(1);
  });

  it("goes when the account is deleted, keeping others' replies under a deleted comment", async () => {
    await post(ben, "s", "bye");
    const root = await post(ben, "s", "thread");
    await post(cy, "s", "reply", root);
    await as(db, ben, "select public.delete_my_account()");
    const rows = await full(cy, "s");
    expect(rows.map((r) => [r.body, r.display_name, r.deleted])).toEqual([["", null, true], ["reply", "Cy", false]]);
  });

  it("threads replies one level deep, and a reply to a reply joins the thread", async () => {
    const root = await post(ben, "s", "root");
    const r1 = await post(cy, "s", "reply", root);
    const r2 = await post(admin, "s", "reply to reply", r1);
    const rows = await full(ben, "s");
    expect(rows.map((r) => [r.body, r.parent_id])).toEqual([["root", null], ["reply", root], ["reply to reply", root]]);
    expect(r2).toBeTruthy();
    await expect(post(cy, "other", "wrong story", root)).rejects.toThrow(/different story/);
  });

  it("keeps a deleted comment that has replies, and drops it with its last reply", async () => {
    const root = await post(ben, "s", "root");
    const r1 = await post(cy, "s", "reply", root);
    await vote(cy, root, 1);
    await del(ben, root);
    let rows = await full(cy, "s");
    expect(rows.map((r) => [r.body, r.display_name, r.deleted, r.likes])).toEqual([["", null, true, 0], ["reply", "Cy", false, 0]]);
    await expect(del(ben, root)).rejects.toThrow(/your own/);
    await expect(vote(cy, root, 1)).rejects.toThrow(/deleted/);
    await del(cy, r1);
    expect(await full(cy, "s")).toEqual([]);
  });

  it("counts likes and dislikes, one vote each, and takes a vote back", async () => {
    const id = await post(ben, "s", "hot take");
    await vote(cy, id, 1);
    await vote(admin, id, 1);
    await vote(admin, id, -1); // changing your mind replaces your vote
    await vote(ben, id, 1);
    let [row] = await full(cy, "s");
    expect([row.likes, row.dislikes, row.my_vote]).toEqual([2, 1, 1]);
    await vote(cy, id, 0);
    [row] = await full(cy, "s");
    expect([row.likes, row.dislikes, row.my_vote]).toEqual([1, 1, 0]);
    await expect(vote(cy, id, 5)).rejects.toThrow(/like, dislike or none/);
    await expect(as(db, cy, "insert into public.news_comment_votes values ($1, $2, 1)", [id, cy])).rejects.toThrow(/permission denied/);
  });

  it("stores tags of real accounts, and tells people about tags and replies", async () => {
    const root = await post(ben, "s", `Nice one ${tag("Cy", cy)} and ${tag("Ghost", "00000000-0000-0000-0000-000000000000")}`);
    expect((await db.query("select mentions from public.news_comments where id = $1", [root])).rows[0].mentions).toEqual([cy]);
    await post(cy, "s", "thanks", root);
    await post(admin, "s", `${tag("Ben", ben)} agreed`, root);
    expect(await activity(cy)).toEqual([{ story: "s", body: "Nice one @Cy and @Ghost", display_name: "Ben", kind: "tag" }]);
    expect(await activity(ben)).toEqual([
      { story: "s", body: "@Ben agreed", display_name: "Ada", kind: "tag" },
      { story: "s", body: "thanks", display_name: "Cy", kind: "reply" },
    ]);
  });

  it("measures the 1000 characters as read, with tags shown as @Name", async () => {
    const t = tag("Cy", cy);
    await post(ben, "s", `${t} ${"x".repeat(995)}`);
    await expect(post(ben, "s", `${t} ${"x".repeat(997)}`)).rejects.toThrow(/at most 1000/);
  });
});

describe("pictures, GIFs and who voted (v20)", () => {
  const postWith = async (who, body, atts, parent = null) =>
    (await as(db, who, "select public.post_comment('s', $1, $2, $3) as id", [body, parent, JSON.stringify(atts)])).rows[0].id;
  const upload = (who, name) => as(db, who, "insert into storage.objects (bucket_id, name) values ('comment-media', $1)", [name]);
  const giphy = { kind: "giphy", id: "3o7abKhOpu0NwenH3O", url: "https://media2.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif?cid=abc&rid=giphy.gif&ct=g", w: 480, h: 270, title: "Mario Kart" };

  it("posts a comment with pictures you uploaded and GIFs, even with no text", async () => {
    await upload(ben, `${ben}/abc123.jpg`);
    await upload(ben, `${ben}/dance.gif`);
    await postWith(ben, "", [
      { kind: "image", path: `${ben}/abc123.jpg`, w: 1600, h: 1200, extra: "dropped" },
      { kind: "gif", path: `${ben}/dance.gif`, w: 320, h: 240 },
      giphy,
    ]);
    const [c] = (await as(db, cy, "select body, attachments from public.story_comments('s')")).rows;
    expect(c.body).toBe("");
    expect(c.attachments).toEqual([
      { kind: "image", path: `${ben}/abc123.jpg`, w: 1600, h: 1200 },
      { kind: "gif", path: `${ben}/dance.gif`, w: 320, h: 240 },
      giphy,
    ]);
  });

  it("refuses someone else's file, a file that wasn't uploaded, links off GIPHY and more than 4", async () => {
    await upload(cy, `${cy}/theirs.jpg`);
    await expect(postWith(ben, "hi", [{ kind: "image", path: `${cy}/theirs.jpg`, w: 1, h: 1 }])).rejects.toThrow(/didn't upload/);
    await expect(postWith(ben, "hi", [{ kind: "image", path: `${ben}/nothing.jpg`, w: 1, h: 1 }])).rejects.toThrow(/didn't upload/);
    await expect(postWith(ben, "hi", [{ ...giphy, url: "https://evil.example/giphy.gif" }])).rejects.toThrow(/GIF can't/);
    await expect(postWith(ben, "hi", [{ ...giphy, url: "javascript:alert(1)//media.giphy.com/" }])).rejects.toThrow(/GIF can't/);
    await expect(postWith(ben, "hi", [{ kind: "video", w: 1, h: 1 }])).rejects.toThrow(/can't be posted/);
    await expect(postWith(ben, "hi", [giphy, giphy, giphy, giphy, giphy])).rejects.toThrow(/at most 4/);
    await expect(postWith(ben, "  ", [])).rejects.toThrow(/Write something/);
  });

  it("keeps uploads in your own folder of the bucket; members read them, visitors don't", async () => {
    await expect(upload(ben, `${cy}/sneaky.jpg`)).rejects.toThrow(/row-level security/);
    await upload(ben, `${ben}/mine.jpg`);
    expect((await as(db, cy, "select name from storage.objects where bucket_id = 'comment-media'")).rows).toHaveLength(1);
    expect((await as(db, null, "select name from storage.objects where bucket_id = 'comment-media'")).rows).toHaveLength(0);
    expect((await as(db, cy, "delete from storage.objects where bucket_id = 'comment-media' returning name")).rows).toHaveLength(0);
    expect((await as(db, admin, "delete from storage.objects where bucket_id = 'comment-media' returning name")).rows).toHaveLength(1);
  });

  it("drops the pictures from a deleted comment kept for its replies, and says a picture reply is a picture", async () => {
    const top = await postWith(ben, "look", [giphy]);
    await upload(cy, `${cy}/reply.jpg`);
    await postWith(cy, "", [{ kind: "image", path: `${cy}/reply.jpg`, w: 10, h: 10 }], top);
    expect((await activity(ben))[0]).toMatchObject({ body: "(a picture)", kind: "reply" });
    await del(ben, top);
    const rows = (await as(db, cy, "select deleted, attachments from public.story_comments('s')")).rows;
    expect(rows[0]).toEqual({ deleted: true, attachments: [] });
  });

  it("lists who liked and disliked a comment, newest first", async () => {
    const id = await post(ben, "s", "hot take");
    await vote(cy, id, 1);
    await vote(admin, id, -1);
    const [c] = (await as(db, ben, "select voters from public.story_comments('s')")).rows;
    expect(c.voters.map((v) => [v.name, v.value])).toEqual([["Ada", -1], ["Cy", 1]]);
    await vote(admin, id, 0);
    const [d] = (await as(db, ben, "select voters from public.story_comments('s')")).rows;
    expect(d.voters.map((v) => [v.user_id === cy, v.value])).toEqual([[true, 1]]);
  });
});

describe("an email when you're tagged (v21)", () => {
  const postT = async (who, body, title = "Gerrard goes perfect", parent = null) =>
    (await as(db, who, "select public.post_comment('s', $1, $2, '[]'::jsonb, $3) as id", [body, parent, title])).rows[0].id;
  const claim = async () => (await as(db, "service", "select * from public.claim_emails(50)")).rows;
  const outbox = async () => (await db.query("select user_id, kind, status, last_error from public.email_outbox where kind = 'mention' order by id")).rows;

  it("emails each person tagged, once, with who wrote what on which story", async () => {
    const id = await postT(ben, `${tag("Ada", admin)} and ${tag("Cy", cy)} look at this ${tag("Ada", admin)}`);
    const rows = await claim();
    expect(rows.map((r) => r.email).sort()).toEqual(["ada@test.dev", "cy@test.dev"]);
    expect(rows[0]).toMatchObject({ kind: "mention", comment_id: id, story: "s", story_title: "Gerrard goes perfect",
      comment_text: "@Ada and @Cy look at this @Ada", comment_author: "Ben", comment_pictures: 0 });
    expect(rows[0].unsubscribe_token).toBeTruthy();
  });

  it("doesn't email you for tagging yourself, or anyone who turned it off", async () => {
    await db.query("update public.profiles set email_mentions = false where id = $1", [cy]);
    await postT(ben, `${tag("Ben", ben)} ${tag("Cy", cy)} ${tag("Ada", admin)}`);
    expect((await outbox()).map((r) => r.user_id)).toEqual([admin]);
  });

  it("skips it if the comment is deleted, or the person turns emails off, before it goes", async () => {
    const id = await postT(ben, `${tag("Ada", admin)} first`);
    await postT(cy, `${tag("Ada", admin)} second`);
    await del(ben, id); // the email goes with the comment
    await db.query("update public.profiles set email_mentions = false where id = $1", [admin]);
    expect(await claim()).toEqual([]);
    expect((await outbox()).map((r) => [r.status, r.last_error])).toEqual([["skipped", "opted out"]]);
  });

  it("turns off from the email's unsubscribe link", async () => {
    await postT(ben, tag("Cy", cy));
    const [row] = await claim();
    expect((await as(db, null, "select public.unsubscribe_email($1, 'mentions') as ok", [row.unsubscribe_token])).rows[0].ok).toBe(true);
    const p = (await db.query("select email_mentions, email_newsletter from public.profiles where id = $1", [cy])).rows[0];
    expect(p).toEqual({ email_mentions: false, email_newsletter: true });
  });

  it("sends at most 30 an hour from one person", async () => {
    for (let i = 0; i < 32; i++) await postT(ben, `${tag("Cy", cy)} ${i}`);
    expect((await outbox()).length).toBe(30);
  });

  it("lets you switch it on and off yourself", async () => {
    await as(db, cy, "update public.profiles set email_mentions = false where id = $1", [cy]);
    expect((await db.query("select email_mentions from public.profiles where id = $1", [cy])).rows[0].email_mentions).toBe(false);
  });
});
