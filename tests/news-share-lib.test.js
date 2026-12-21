import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { NEWS } from "../src/lib/news";
import { FALLBACK_IMAGE, THUMB_WIDTHS, hasStoryArt, pictureAlt, pictureArt, storyImagePath, storyPageHtml, storyPath, storyThumbPath } from "../src/lib/newsShare";

const site = "https://example.org/kart-league/";
const story = { slug: "a-story", date: "2026-12-20", headline: "Gerrard & \"the\" <favourite>", dek: "Two racers' number." };

describe("storyPageHtml", () => {
  const html = storyPageHtml(story, { site, image: { path: storyImagePath(story.slug), width: 1200, height: 630, alt: story.headline } });

  it("previews as the story: escaped headline and dek, absolute URL and picture", () => {
    expect(html).toContain('<meta property="og:title" content="Gerrard &amp; &quot;the&quot; &lt;favourite&gt;">');
    expect(html).toContain('<meta property="og:description" content="Two racers\' number.">');
    expect(html).toContain('<meta property="og:url" content="https://example.org/kart-league/news/a-story/">');
    expect(html).toContain('<meta property="og:image" content="https://example.org/kart-league/assets/news/og/a-story.jpg">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
  });

  it("sends people on to the story in the app, with no meta refresh for crawlers to follow", () => {
    expect(html).toContain('location.replace("../../#/news/a-story")');
    expect(html).not.toMatch(/http-equiv="refresh"/);
  });

  it("can use the site's own picture", () => {
    expect(storyPageHtml(story, { site, image: FALLBACK_IMAGE })).toContain(`content="${site}brand/og-image.png"`);
  });
});

describe("paths", () => {
  it("names the page and picture by slug", () => {
    expect(storyPath("x")).toBe("news/x/");
    expect(storyImagePath("x")).toBe("assets/news/og/x.jpg");
  });

  it("draws from the track or the character's full portrait", () => {
    expect(pictureArt({ track: "N64 DK's Jungle Parkway", cast: ["Mario", "Dry Bones"] })).toEqual({ track: "assets/tracks/n64-dk-s-jungle-parkway.webp", photo: null, cast: ["Mario", "Dry Bones"] });
    expect(pictureArt({ character: "Dry Bones" })).toEqual({ track: null, photo: null, cast: ["Dry Bones"] });
    expect(pictureArt({ track: "Rainbow Road", cast: ["Luigi"], photo: "golden-mushroom.jpg" }).photo).toBe("assets/news/photos/golden-mushroom.jpg");
    expect(pictureArt(null)).toBeNull();
  });

  it("describes the picture for screen readers", () => {
    expect(pictureAlt({ track: "Koopa Cape", cast: ["Mario", "Dry Bones"] })).toBe("Mario and Dry Bones on Koopa Cape");
    expect(pictureAlt({ track: "Luigi Circuit", cast: ["Luigi", "Yoshi", "Baby Peach"] })).toBe("Luigi, Yoshi and Baby Peach on Luigi Circuit");
    expect(pictureAlt({ track: "Rainbow Road", cast: ["Luigi"], photo: "t.jpg", alt: "The trophy" })).toBe("The trophy, with Luigi");
    expect(pictureAlt({ track: "DK Summit" })).toBe("DK Summit");
    expect(storyThumbPath("x", 640)).toBe("assets/news/thumbs/x-640.jpg");
  });
});

describe("NEWS", () => {
  it("has a preview picture for every story (npm run news-og)", () => {
    const missing = NEWS.filter((s) => !fs.existsSync(new URL(`../public/${storyImagePath(s.slug)}`, import.meta.url)));
    expect(missing.map((s) => s.slug)).toEqual([]);
  });

  it("has its picture in every size for every story with a cast (npm run news-og)", () => {
    const missing = NEWS.filter((s) => hasStoryArt(s.picture))
      .flatMap((s) => THUMB_WIDTHS.map((w) => storyThumbPath(s.slug, w)))
      .filter((p) => !fs.existsSync(new URL(`../public/${p}`, import.meta.url)));
    expect(missing).toEqual([]);
  });

  it("gives every new story a cast, so it gets a drawn picture", () => {
    expect(NEWS.filter((s) => !hasStoryArt(s.picture)).map((s) => s.slug)).toEqual([]);
  });
});
