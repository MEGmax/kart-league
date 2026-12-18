// Pictures and GIFs in comments: the pure parts of src/lib/commentMedia.js and src/lib/giphy.js.
import { describe, expect, it } from "vitest";
import { attachmentWords, fitSize, isGifBytes, mediaPaths, shownSize } from "../src/lib/commentMedia.js";
import { fromGiphy, giphyOn, giphyRequest } from "../src/lib/giphy.js";
import { afterVote } from "../src/lib/newsComments.js";
import { commentsFor } from "../src/lib/seasonReview.js";

describe("comment pictures", () => {
  it("knows a GIF by its first bytes", () => {
    expect(isGifBytes(new TextEncoder().encode("GIF89a..."))).toBe(true);
    expect(isGifBytes(new TextEncoder().encode("GIF87a"))).toBe(true);
    expect(isGifBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe(false);
    expect(isGifBytes(new TextEncoder().encode("GIF"))).toBe(false);
  });

  it("scales photos down to 1600px, never up", () => {
    expect(fitSize(4032, 3024)).toEqual({ w: 1600, h: 1200 });
    expect(fitSize(3024, 4032)).toEqual({ w: 1200, h: 1600 });
    expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 });
  });

  it("draws one within a box, keeping its shape", () => {
    expect(shownSize({ w: 1600, h: 1200 }, 320, 320)).toEqual({ w: 320, h: 240 });
    expect(shownSize({ w: 200, h: 800 }, 320, 320)).toEqual({ w: 80, h: 320 });
    expect(shownSize({ w: 100, h: 50 }, 320, 320)).toEqual({ w: 100, h: 50 });
  });

  it("lists stored files and names what's attached", () => {
    const atts = [{ kind: "image", path: "u/a.jpg" }, { kind: "giphy", id: "x", url: "https://media.giphy.com/x.gif" }, { kind: "gif", path: "u/b.gif" }];
    expect(mediaPaths(atts)).toEqual(["u/a.jpg", "u/b.gif"]);
    expect(attachmentWords(atts)).toBe("a picture and 2 GIFs");
    expect(attachmentWords([{ kind: "image" }, { kind: "image" }])).toBe("2 pictures");
    expect(attachmentWords([])).toBe("");
  });
});

describe("GIPHY", () => {
  it("asks for trending until there's a search, at a PG-13 rating", () => {
    const t = new URL(giphyRequest({ key: "k" }));
    expect(t.pathname).toBe("/v1/gifs/trending");
    expect(t.searchParams.get("rating")).toBe("pg-13");
    const s = new URL(giphyRequest({ key: "k", query: "  blue shell ", offset: 24 }));
    expect(s.pathname).toBe("/v1/gifs/search");
    expect([s.searchParams.get("q"), s.searchParams.get("offset"), s.searchParams.get("api_key")]).toEqual(["blue shell", "24", "k"]);
    expect(giphyOn("")).toBe(false);
  });

  it("uses WebP copies, and a smaller one in the comment when the original is big", () => {
    const im = (name, w, h, bytes) => ({ url: `https://media1.giphy.com/media/x1/${name}.gif`, webp: `https://media1.giphy.com/media/x1/${name}.webp`, width: String(w), height: String(h), size: "9", webp_size: String(bytes) });
    const small = fromGiphy({ id: "x1", images: { original: im("giphy", 480, 270, 900000), fixed_width: im("200w", 200, 113, 1), fixed_height: im("200", 356, 200, 1) } });
    expect([small.thumb.url, small.attachment.url, small.attachment.w]).toEqual(["https://media1.giphy.com/media/x1/200w.webp", "https://media1.giphy.com/media/x1/giphy.webp", 480]);
    const big = fromGiphy({ id: "x1", images: { original: im("giphy", 480, 270, 5000000), fixed_width: im("200w", 200, 113, 1), fixed_height: im("200", 356, 200, 1) } });
    expect([big.attachment.url, big.attachment.w, big.attachment.h]).toEqual(["https://media1.giphy.com/media/x1/200.webp", 356, 200]);
  });

  it("keeps a result's GIPHY links only, with sizes as numbers", () => {
    const img = (url, w, h) => ({ url, width: String(w), height: String(h) });
    const g = fromGiphy({ id: "abc123", title: "Luigi death stare", images: {
      fixed_width: img("https://media1.giphy.com/media/abc123/200w.gif?cid=1&rid=200w.gif", 200, 150),
      original: img("https://media1.giphy.com/media/abc123/giphy.gif", 480, 360),
    } });
    expect(g).toEqual({
      id: "abc123", title: "Luigi death stare",
      thumb: { url: "https://media1.giphy.com/media/abc123/200w.gif?cid=1&rid=200w.gif", w: 200, h: 150 },
      attachment: { kind: "giphy", id: "abc123", url: "https://media1.giphy.com/media/abc123/giphy.gif", w: 480, h: 360, title: "Luigi death stare" },
    });
    expect(fromGiphy({ id: "abc", images: { fixed_width: img("https://evil.example/a.gif", 1, 1) } })).toBeNull();
    expect(fromGiphy({ id: "a b", images: {} })).toBeNull();
  });
});

describe("who voted", () => {
  const me = { userId: "me", name: "Matthew", playerId: "p1" };
  it("puts you at the top of the list when you vote, and takes you off when you take it back", () => {
    let c = { likes: 1, dislikes: 0, myVote: 0, voters: [{ userId: "cy", name: "Cy", value: 1, playerId: null }] };
    c = afterVote(c, -1, me);
    expect(c.voters.map((v) => [v.userId, v.value])).toEqual([["me", -1], ["cy", 1]]);
    c = afterVote(c, 1, me);
    expect([c.likes, c.dislikes, c.voters.map((v) => [v.userId, v.value])]).toEqual([2, 0, [["me", 1], ["cy", 1]]]);
    c = afterVote(c, 0, me);
    expect(c.voters.map((v) => v.userId)).toEqual(["cy"]);
  });
});

describe("the season review and picture comments", () => {
  it("counts a picture-only comment but quotes one with words", () => {
    const comments = [
      { story: "a", userId: "u", body: "", likes: 9, attachments: [{ kind: "giphy" }] },
      { story: "a", userId: "u", body: "nice", likes: 1, attachments: [] },
    ];
    const c = commentsFor("u", comments, [{ slug: "a", headline: "H" }]);
    expect([c.count, c.likes, c.top.text]).toEqual([2, 10, "nice"]);
    expect(commentsFor("u", comments.slice(0, 1), []).top).toBeNull();
  });
});
