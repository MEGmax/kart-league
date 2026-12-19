// After a deploy, a page that was already open still points at the previous build's files, which GitHub Pages
// no longer serves: the next lazily loaded page (any tab but Home) fails to load. When that happens the site
// reloads itself once, onto the new build. The reload adds ?fresh=<time> to the address so the browser fetches
// a new index.html instead of its cached copy (Pages caches it for 10 minutes); cleanFreshParam() takes it out
// again. A second failure within RETRY_MS doesn't reload again (no loops): the error screen shows instead.
// isChunkError() and reloadAllowed() are pure, tested in tests/stale-build-lib.test.js.

const KEY = "kl.staleReloadAt";
export const RETRY_MS = 30000;

// Set while the page is reloading onto the new build: anything that breaks in the moment before it goes
// (the lazy page Vite gave up on) shows "Updating the site…" instead of an error.
let reloading = false;
export const isReloading = () => reloading;

// The messages browsers give when a module or its CSS can't be fetched.
export function isChunkError(err) {
  const m = String((err && (err.message || err.reason)) || err || "");
  return !!err && /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (CSS )?chunk \S+ failed|ChunkLoadError/i.test(m)
    || (!!err && err.name === "ChunkLoadError");
}

// May we reload now, given when we last reloaded for this (ms since epoch, or null)?
export function reloadAllowed(lastAt, now) {
  return !lastAt || !(now - lastAt < RETRY_MS);
}

function lastReload() {
  try { return Number(sessionStorage.getItem(KEY)) || null; } catch { return null; }
}

// Reload onto the newest build, unless we just did. Returns whether it's reloading.
export function reloadForNewBuild() {
  const now = Date.now();
  if (!reloadAllowed(lastReload(), now)) return false;
  try { sessionStorage.setItem(KEY, String(now)); } catch { /* storage blocked: still reload once */ }
  reloading = true;
  const url = new URL(location.href);
  url.searchParams.set("fresh", String(now));
  location.replace(url.toString());
  return true;
}

// Take ?fresh= back out of the address after the reload (the route is in the hash, so nothing else changes).
export function cleanFreshParam() {
  const url = new URL(location.href);
  if (!url.searchParams.has("fresh")) return;
  url.searchParams.delete("fresh");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

// Vite fires vite:preloadError when a lazy page's files fail to load; reload instead of throwing.
export function watchForNewBuild() {
  cleanFreshParam();
  window.addEventListener("vite:preloadError", (e) => {
    if (reloadForNewBuild()) e.preventDefault();
  });
}
