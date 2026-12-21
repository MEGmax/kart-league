// Draws each League news story's pictures with tools/news-art.swift (macOS): the 16:9 picture the site shows
// (public/assets/news/thumbs/<slug>-<320|640|1280>.jpg) and the 1200x630 link preview
// (public/assets/news/og/<slug>.jpg), from the story's picture: its track, its cast of characters (full-size
// art from data/character pngs/, mapped in tools/characters.py, plus CAST_ART below) and an optional photo.
// Only stories missing a picture, unless --all (or --only <slug>). Commit the pictures: the build
// (scripts/news-pages.mjs) runs on Linux and only points at them.
//
// Usage: npm run news-og [-- --all | --only <slug>]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { NEWS } from "../src/lib/news.js";
import { THUMB_WIDTHS, pictureArt, storyImagePath, storyThumbPath } from "../src/lib/newsShare.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pub = (p) => path.join(root, "public", p);
const all = process.argv.includes("--all");
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;

// Character art: the originals tools/characters.py makes the site's small pictures from, except where a
// standing pose suits a story picture better (the Koopa Troopa original sits in a kart).
const artDir = path.join(root, "data", "character pngs");
const ART = {};
for (const [, file, name] of fs.readFileSync(path.join(root, "tools", "characters.py"), "utf8").matchAll(/"([^"]+\.(?:png|webp))": "([^"]+)"/g)) ART[name] = file;
const CAST_ART = { "Koopa Troopa": "MP9_Koopa_Troopa_Artwork.png" }; // Super Mario Wiki, Mario Party 9 artwork
const artFor = (name) => {
  const file = CAST_ART[name] || ART[name];
  const p = file && path.join(artDir, file);
  if (!p || !fs.existsSync(p)) throw new Error(`no art for ${name} in data/character pngs/`);
  return p;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "news-art-"));
const bin = path.join(tmp, "news-art");
execFileSync("swiftc", ["-O", path.join(root, "tools", "news-art.swift"), "-o", bin], { stdio: "inherit" });

let made = 0;
for (const story of NEWS) {
  if (only && story.slug !== only) continue;
  const outs = [
    ...THUMB_WIDTHS.map((w) => ({ path: pub(storyThumbPath(story.slug, w)), w, h: Math.round((w * 9) / 16) })),
    { path: pub(storyImagePath(story.slug)), w: 1200, h: 630 },
  ];
  if (!all && !only && outs.every((o) => fs.existsSync(o.path))) continue;
  const art = pictureArt(story.picture);
  if (!art) { console.warn(`${story.slug}: no picture, skipped`); continue; }
  const spec = {
    track: art.track && pub(art.track), photo: art.photo && pub(art.photo),
    cast: art.cast.map(artFor), out: outs,
  };
  const specFile = path.join(tmp, `${story.slug}.json`);
  fs.writeFileSync(specFile, JSON.stringify(spec));
  execFileSync(bin, [specFile], { stdio: "inherit" });
  made += 1;
  console.log(`${story.slug}: ${art.cast.join(", ")}${story.picture.track ? ` on ${story.picture.track}` : ""}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${made} stor${made === 1 ? "y's pictures" : "ies' pictures"} drawn`);
