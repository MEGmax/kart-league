// Vite plugin: `import RELEASES from "virtual:release-notes"` gives the site's release notes, made from
// `git log` when the site is built (or the dev server starts), by releaseNotes() in src/lib/releaseNotes.js.
// The deploy workflow checks out the whole history (fetch-depth: 0) so every commit is there. Without git
// (or outside a repo) the list is empty rather than failing the build.
import { execFileSync } from "node:child_process";
import { LOG_FORMAT, releaseNotes } from "../../src/lib/releaseNotes.js";

// virtual:release-notes is every entry (the What's new page); virtual:release-notes/ids only their ids, newest
// first, small enough for the layout's "new" count without loading the notes themselves.
const ID = "virtual:release-notes";
const IDS = "virtual:release-notes/ids";

export function readReleaseNotes(cwd = process.cwd()) {
  try {
    const log = execFileSync("git", ["log", "--no-merges", `--format=${LOG_FORMAT}`], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
    return releaseNotes(log);
  } catch {
    return [];
  }
}

export default function releaseNotesPlugin() {
  let root = process.cwd();
  return {
    name: "kl-release-notes",
    configResolved(config) { root = config.root; },
    resolveId(id) { return id === ID || id === IDS ? "\0" + id : null; },
    load(id) {
      if (id === "\0" + ID) return `export default ${JSON.stringify(readReleaseNotes(root))};`;
      if (id === "\0" + IDS) return `export default ${JSON.stringify(readReleaseNotes(root).map((e) => e.id))};`;
      return null;
    },
  };
}
