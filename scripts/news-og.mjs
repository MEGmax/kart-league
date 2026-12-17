// Makes each League news story's link-preview picture, public/assets/news/og/<slug>.jpg, from its track or
// character (tools/news-og.swift; macOS). Only stories without one, unless --all. Commit the pictures: the
// build (scripts/news-pages.mjs) runs on Linux and only points at them.
//
// Usage: npm run news-og [-- --all]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { NEWS } from "../src/lib/news.js";
import { pictureSource, storyImagePath } from "../src/lib/newsShare.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const all = process.argv.includes("--all");
let made = 0;
for (const story of NEWS) {
  const out = path.join(root, "public", storyImagePath(story.slug));
  if (!all && fs.existsSync(out)) continue;
  const src = pictureSource(story.picture);
  const file = src && path.join(root, "public", src.path);
  if (!file || !fs.existsSync(file)) { console.warn(`${story.slug}: no picture to draw from, skipped`); continue; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync("swift", [path.join(root, "tools", "news-og.swift"), src.kind, file, out], { stdio: "inherit" });
  made += 1;
  console.log(`${story.slug}: ${path.relative(root, out)}`);
}
console.log(`${made} preview picture${made === 1 ? "" : "s"} made`);
