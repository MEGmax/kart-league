// League news view counts (schema v17) in the real schema loaded into PGlite, and the count's wording.
import { beforeEach, describe, expect, it } from "vitest";
import { localDb, addUser, as } from "../scripts/lib/localdb.js";
import { viewsText } from "../src/lib/newsViews.js";

let db, ben, cy;
const browserA = "11111111-1111-4111-8111-111111111111";
const browserB = "22222222-2222-4222-8222-222222222222";

beforeEach(async () => {
  db = await localDb();
  ben = await addUser(db, { email: "ben@test.dev", name: "Ben" });
  cy = await addUser(db, { email: "cy@test.dev", name: "Cy" });
});

const view = async (who, story, viewer = null) => Number((await as(db, who, "select public.record_story_view($1, $2) as n", [story, viewer])).rows[0].n);
const counts = async (who) => Object.fromEntries((await as(db, who, "select story, views from public.story_views()")).rows.map((r) => [r.story, Number(r.views)]));

describe("news story views", () => {
  it("counts each reader once, signed in by account and signed out by browser", async () => {
    expect(await view(ben, "gerrard-goes-perfect")).toBe(1);
    expect(await view(ben, "gerrard-goes-perfect")).toBe(1);
    expect(await view(ben, "gerrard-goes-perfect", browserA)).toBe(1); // signed in, the account counts, not the browser
    expect(await view(null, "gerrard-goes-perfect", browserA)).toBe(2);
    expect(await view(null, "gerrard-goes-perfect", browserA)).toBe(2);
    expect(await view(null, "gerrard-goes-perfect", browserB)).toBe(3);
    expect(await view(cy, "another-story")).toBe(1);
    expect(await counts(null)).toEqual({ "gerrard-goes-perfect": 3, "another-story": 1 });
  });

  it("doesn't count a signed-out visitor with no browser id, and refuses bad story names", async () => {
    expect(await view(null, "s")).toBe(0);
    await expect(view(ben, "")).rejects.toThrow(/doesn't exist/);
    await expect(view(ben, "Not A Slug!")).rejects.toThrow(/doesn't exist/);
  });

  it("keeps who read what private", async () => {
    await view(ben, "s");
    await expect(as(db, null, "select * from public.news_story_views")).rejects.toThrow(/permission denied/);
    await expect(as(db, cy, "select * from public.news_story_views")).rejects.toThrow(/permission denied/);
    await expect(as(db, cy, "insert into public.news_story_views (story, viewer) values ('s', $1)", [browserA])).rejects.toThrow(/permission denied/);
  });
});

describe("viewsText", () => {
  it("words the count", () => {
    expect(viewsText(null)).toBe("");
    expect(viewsText(0)).toBe("0 views");
    expect(viewsText(1)).toBe("1 view");
    expect(viewsText(23)).toBe("23 views");
    expect(viewsText(1000)).toBe("1k views");
    expect(viewsText(1250)).toBe("1.2k views");
    expect(viewsText(12600)).toBe("13k views");
  });
});
