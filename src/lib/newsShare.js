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

// The picture a story's preview image is drawn from (tools/news-og.swift): a track picture, a character's
// full portrait, or a photo (public/assets/news/photos/<file>, e.g. the trophy). null when it has none.
export function pictureSource(picture) {
  if (picture && picture.photo) return { kind: "photo", path: `assets/news/photos/${picture.photo}`, alt: picture.alt || "" };
  if (picture && picture.track) return { kind: "track", path: `assets/tracks/${slugify(picture.track)}.webp`, alt: picture.track };
  if (picture && picture.character) return { kind: "character", path: `assets/characters/${slugify(picture.character)}.webp`, alt: picture.character };
  return null;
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
