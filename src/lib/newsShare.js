// Sharing a League news story. The site is one page routed by the URL's #, and link-preview crawlers (group
// chats, social) neither run the app nor send the #, so a shared #/news/<slug> link would only ever preview
// as the site. Instead each story gets a small static page at news/<slug>/ (written into dist/ by
// scripts/news-pages.mjs after the build) carrying the story's headline, dek and picture as Open Graph tags,
// which sends people on to #/news/<slug>. The Share button shares that page. Pure, so the build script (plain
// Node) and the browser both use it; tested in tests/news-share-lib.test.js.

const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Paths under the site's base (https://…/kart-league/).
export const storyPath = (slug) => `news/${slug}/`;
export const storyImagePath = (slug) => `assets/news/og/${slug}.jpg`;
export const FALLBACK_IMAGE = { path: "brand/og-image.png", width: 1200, height: 630, alt: "National Kart League" };

// A story's own picture, drawn by tools/news-art.swift (npm run news-og) from its `picture`: { track, cast,
// photo, alt }. The site shows assets/news/thumbs/<slug>-<width>.jpg (16:9, THUMB_WIDTHS wide), and the
// story's link preview is storyImagePath(slug) (1200x630). A picture without a cast (an older story's lone
// track, character or photo) is shown as it is instead.
export const THUMB_WIDTHS = [320, 640, 1280];
export const storyThumbPath = (slug, width) => `assets/news/thumbs/${slug}-${width}.jpg`;
export const hasStoryArt = (picture) => !!(picture && Array.isArray(picture.cast) && picture.cast.length);

// Where the art comes from, as paths under public/: the track picture, the photo, and the cast by name (the
// script finds each character's full-size art).
export function pictureArt(picture) {
  if (!picture) return null;
  return {
    track: picture.track ? `assets/tracks/${slugify(picture.track)}.webp` : null,
    photo: picture.photo ? `assets/news/photos/${picture.photo}` : null,
    cast: picture.cast || (picture.character ? [picture.character] : []),
  };
}

const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

// The picture's alt text: "Mario and Dry Bones on Koopa Cape"; a photo leads with its own alt.
export function pictureAlt(picture) {
  if (!picture) return "";
  const cast = picture.cast || (picture.character ? [picture.character] : []);
  const who = cast.length ? `${list(cast)}${picture.track ? ` on ${picture.track}` : ""}` : picture.track || "";
  if (picture.photo) return [picture.alt || "", cast.length ? `with ${list(cast)}` : ""].filter(Boolean).join(", ");
  return who;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The static page for one story. site: the site's absolute URL with a trailing slash. image: { path, width,
// height, alt } under the site (the story's own preview picture, or FALLBACK_IMAGE).
export function storyPageHtml(story, { site, image }) {
  const url = site + storyPath(story.slug);
  const img = site + image.path;
  const app = `../../#/news/${encodeURIComponent(story.slug)}`;
  const title = esc(story.headline);
  const dek = esc(story.dek);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · National Kart League</title>
<meta name="description" content="${dek}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="National Kart League">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${dek}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="${image.width}">
<meta property="og:image:height" content="${image.height}">
<meta property="og:image:alt" content="${esc(image.alt)}">
<meta property="article:published_time" content="${esc(story.date)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${dek}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="theme-color" content="#070A1F">
<script>location.replace(${JSON.stringify(app)});</script>
</head>
<body style="background:#0D1238;color:#fff;font-family:system-ui,sans-serif;padding:24px">
<p><a href="${esc(app)}" style="color:#fff">${title}</a></p>
<p>${dek}</p>
</body>
</html>
`;
}
