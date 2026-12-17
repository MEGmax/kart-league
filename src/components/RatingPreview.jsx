// Under the place pad on the Join page (MyRaces): the racer's rating now → where this cup would leave it,
// counting to the new number as they enter places. Display only: the numbers come from ratingPreview() and nothing is saved.
import { useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import { colors } from "../theme";
import { ratingPreview } from "../lib/ratingPreview";

const DEBOUNCE_MS = 150;
const COUNT_MS = 400;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// Counts from wherever the number is now to `target` with an ease-out; a new target cancels the count in
// progress and carries on from the number on screen.
function useCountTo(target) {
  const [shown, setShown] = useState(target);
  const at = useRef(target);
  useEffect(() => {
    if (target == null) return undefined;
    const from = at.current;
    if (from == null || from === target || reducedMotion()) { at.current = target; setShown(target); return undefined; }
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const k = Math.min(1, (now - t0) / COUNT_MS);
      const x = from + (target - from) * (1 - Math.pow(1 - k, 3));
      at.current = x;
      setShown(x);
      if (k < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

const minus = (n) => (n < 0 ? "−" : "") + Math.abs(n);

function raceList(races) {
  if (races.length === 1) return `race ${races[0]}`;
  const consecutive = races.every((n, i) => !i || n === races[i - 1] + 1);
  if (consecutive) return `races ${races[0]}–${races[races.length - 1]}`;
  return `races ${races.slice(0, -1).join(", ")} and ${races[races.length - 1]}`;
}

function nameList(names) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

const visuallyHidden = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

// places: { [race]: place } for this racer, as entered (saves still on their way included).
export default function RatingPreview({ state, cup, playerId, places }) {
  const key = JSON.stringify(places || {});
  const settled = useDebounced(key, DEBOUNCE_MS);
  const p = useMemo(() => ratingPreview(state, cup, playerId, JSON.parse(settled)), [state, cup, playerId, settled]);

  const now = p.current == null ? null : Math.round(p.current);
  const then = p.status === "ok" ? Math.round(p.projected) : now;
  // Back at the current rating while there's no projection, so the next one counts from there.
  const shown = Math.round(useCountTo(then) ?? 0);

  if (p.status === "off") return null;
  const name = (id) => (state.players.find((x) => x.id === id) || {}).name || "?";
  const waiting = p.waiting.length ? ` ${nameList(p.waiting.map(name))} ${p.waiting.length === 1 ? "isn't" : "aren't"} counted until they catch up.` : "";

  let note;
  if (p.status === "playoffs") note = "Playoff cups don't change ratings.";
  else if (p.status === "empty") note = "Pick your finish to see where this cup leaves your rating.";
  else if (p.status === "alone") note = `The preview starts once someone else has entered ${raceList(p.races)}.`;
  else note = (p.races.length === 4 ? `If the cup ended now, against ${nameList(p.against.map(name))}.` : `Counting ${raceList(p.races)}, against ${nameList(p.against.map(name))}.`) + waiting;

  const ok = p.status === "ok";
  const change = shown - now;
  const tone = change > 0 ? colors.good : change < 0 ? colors.bad : colors.muted;
  const finalChange = ok ? then - now : 0;
  const said = ok ? `Rating ${now} would go to ${then} (${finalChange > 0 ? "up" : finalChange < 0 ? "down" : "no change"}${finalChange ? ` ${Math.abs(finalChange)}` : ""}).` : `Rating ${now}.`;

  return (
    <Box sx={{ display: "grid", gap: 0.25, mt: -0.5 }}>
      <Box aria-hidden sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 0.75, fontVariantNumeric: "tabular-nums", lineHeight: 1.3 }}>
        <Box component="span" sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600 }}>Rating</Box>
        <Box component="span" sx={{ fontWeight: 700, fontSize: "1.0625rem" }}>{now}</Box>
        {ok && (
          <>
            <Box component="span" sx={{ color: colors.muted }}>→</Box>
            <Box component="span" sx={{ fontWeight: 700, fontSize: "1.0625rem", color: tone, transition: "color 120ms" }}>{shown}</Box>
            <Box component="span" sx={{ fontWeight: 700, fontSize: "0.875rem", color: tone, whiteSpace: "nowrap", transition: "color 120ms" }}>
              ({change > 0 ? "▲ +" : change < 0 ? "▼ " : ""}{minus(change)})
            </Box>
          </>
        )}
      </Box>
      <Box sx={{ color: colors.muted, fontSize: "0.875rem", lineHeight: 1.35 }}>{note}</Box>
      <Box component="span" aria-live="polite" sx={visuallyHidden}>{said}</Box>
    </Box>
  );
}
