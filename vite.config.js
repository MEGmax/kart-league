import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import releaseNotes from "./scripts/lib/releaseNotesPlugin.js";

// Served from https://MEGmax.github.io/kart-league/ until a custom domain is set up.
// Pages are split by route with React.lazy (see App.jsx). Don't hand-split libraries with manualChunks:
// putting MUI, React and their shared helpers in separate chunks made a circular chunk import that
// crashed the production build ("Cannot access 'J' before initialization").
export default defineConfig({
  base: "/kart-league/",
  // releaseNotes: the What's new page's entries, from git log at build time (src/lib/releaseNotes.js).
  plugins: [react(), releaseNotes()],
  // The database tests load the whole schema into PGlite in a beforeAll, which takes a few seconds and longer
  // on a busy machine or GitHub's runners (the deploy runs the tests first). Vitest's 10s default timed out.
  test: { hookTimeout: 60000, testTimeout: 30000 },
});
