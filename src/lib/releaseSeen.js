// Which What's new entries this browser has seen: the newest entry's id when the page was last opened, in
// localStorage (kl.releasesSeen). The footer and the phone More menu show how many came after it; opening
// the page clears the count everywhere (the kl-releases-seen event).
import { useEffect, useState } from "react";
import IDS from "virtual:release-notes/ids";
import { unseen } from "./releaseNotes";

const KEY = "kl.releasesSeen";
const EVENT = "kl-releases-seen";

export function seenId() {
  try { return localStorage.getItem(KEY) || null; } catch { return null; }
}

export function markSeen(id) {
  if (!id) return;
  try { localStorage.setItem(KEY, id); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

// How many updates you haven't seen. 0 until you've opened What's new once, so a first visit isn't a wall of "new".
export function useWhatsNewCount() {
  const count = () => unseen(IDS.map((id) => ({ id })), seenId());
  const [n, setN] = useState(count);
  useEffect(() => {
    const on = () => setN(count());
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener("storage", on); };
  }, []);
  return n;
}
