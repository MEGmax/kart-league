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

const post = async (who, story, body) => (await as(db, who, "select public.post_comment($1, $2) as id", [story, body])).rows[0].id;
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

  it("goes when the account is deleted", async () => {
    await post(ben, "s", "bye");
    await as(db, ben, "select public.delete_my_account()");
    expect(await list(cy, "s")).toEqual([]);
  });
});
