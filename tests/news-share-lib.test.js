import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { NEWS } from "../src/lib/news";
import { FALLBACK_IMAGE, pictureSource, storyImagePath, storyPageHtml, storyPath } from "../src/lib/newsShare";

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
    expect(pictureSource({ track: "N64 DK's Jungle Parkway" })).toEqual({ kind: "track", path: "assets/tracks/n64-dk-s-jungle-parkway.webp", alt: "N64 DK's Jungle Parkway" });
    expect(pictureSource({ character: "Dry Bones" })).toEqual({ kind: "character", path: "assets/characters/dry-bones.webp", alt: "Dry Bones" });
    expect(pictureSource({ photo: "golden-mushroom.jpg", alt: "The Golden Mushroom" })).toEqual({ kind: "photo", path: "assets/news/photos/golden-mushroom.jpg", alt: "The Golden Mushroom" });
    expect(pictureSource(null)).toBeNull();
  });
});

describe("NEWS", () => {
  it("has a preview picture for every story (npm run news-og)", () => {
    const missing = NEWS.filter((s) => !fs.existsSync(new URL(`../public/${storyImagePath(s.slug)}`, import.meta.url)));
    expect(missing.map((s) => s.slug)).toEqual([]);
  });
});
