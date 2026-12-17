// After `vite build`: writes dist/news/<slug>/index.html for every League news story, so a shared story link
// previews with its own headline, dek and picture (see src/lib/newsShare.js). The site's address is the
// og:url in index.html; a story's picture is public/assets/news/og/<slug>.jpg (npm run news-og), or the
// site's own preview image until that's been made. Run by `npm run build`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NEWS } from "../src/lib/news.js";
import { FALLBACK_IMAGE, storyImagePath, storyPageHtml, storyPath } from "../src/lib/newsShare.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, "dist");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const site = (html.match(/<meta property="og:url" content="([^"]+)"/) || [])[1];
if (!site || !site.endsWith("/")) throw new Error("index.html needs an og:url ending in /");
if (!fs.existsSync(dist)) throw new Error("Run vite build first: there's no dist/");

let missing = 0;
for (const story of NEWS) {
  const own = fs.existsSync(path.join(root, "public", storyImagePath(story.slug)));
  if (!own) missing += 1;
  const image = own ? { path: storyImagePath(story.slug), width: 1200, height: 630, alt: story.headline } : FALLBACK_IMAGE;
  const dir = path.join(dist, storyPath(story.slug));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), storyPageHtml(story, { site, image }));
}
console.log(`news pages: ${NEWS.length} stories${missing ? `, ${missing} without a preview picture (run npm run news-og)` : ""}`);
