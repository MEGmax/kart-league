// The league racing along the bottom of the home page hero, in 3D: a pack of karts, one per racer's main
// character, each in that character's colour. They weave, hop into drifts that charge blue, orange and
// pink sparks, boost out of them, do donuts and the odd barrel-roll jump, overtake and bump each other.
// The physics and the drawing are in src/lib/kart3d.js; this just runs it on a canvas. Purely decorative:
// hidden from screen readers, paused while off screen, and parked (a still frame) for anyone who prefers
// reduced motion.
import { useEffect, useMemo, useRef } from "react";
import Box from "@mui/material/Box";
import { CHARACTER_COLORS } from "../lib/constants";
import { createSim, DEFAULT_ROSTER, makeView, parkSim, render, step } from "../lib/kart3d";

const HEIGHT = 170; // canvas height in px; the karts drive along its bottom edge

// Characters with a fixed colour, once each, topped up with a default field so there's always a pack.
// Each driver is modelled in 3D (src/lib/kartHeads.js; anyone without a build wears a helmet).
function rosterFor(racers) {
  const seen = new Set(), out = [];
  for (const name of racers) {
    if (!name || seen.has(name) || !CHARACTER_COLORS[name]) continue;
    seen.add(name);
    out.push({ name, color: CHARACTER_COLORS[name] });
  }
  for (const d of DEFAULT_ROSTER) {
    if (out.length >= 6) break;
    if (!seen.has(d.name)) { seen.add(d.name); out.push(d); }
  }
  return out;
}

export default function KartRacer({ bottom = 0, racers = [] }) {
  const ref = useRef(null);
  const live = useRef(null); // { sim } of the running effect
  const key = racers.join("|");
  const roster = useMemo(() => rosterFor(racers), [key]);

  // A new roster joins from the next race on (the one on screen finishes as it is).
  useEffect(() => { if (live.current) live.current.sim.roster = roster; }, [roster]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sim = createSim(Math.random, roster), view = null, dpr = 1, raf = 0, last = 0, onScreen = true;
    live.current = { sim };

    const draw = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); render(ctx, sim, view); };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      step(sim, last ? (now - last) / 1000 : 0, view);
      last = now;
      draw();
    };
    const fresh = () => { sim = createSim(Math.random, live.current.sim.roster); live.current.sim = sim; };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
    const sync = () => {
      if (still.matches) { stop(); fresh(); parkSim(sim, view); draw(); }
      else if (onScreen && !raf) { if (sim.parked) fresh(); raf = requestAnimationFrame(frame); }
      else if (!onScreen) stop();
    };
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      view = makeView(width, height);
      if (still.matches) { parkSim(sim, view); draw(); }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    io.observe(canvas);
    still.addEventListener("change", sync);
    sync();
    return () => {
      stop(); ro.disconnect(); io.disconnect(); still.removeEventListener("change", sync);
      live.current = null;
    };
  }, []);

  return (
    <Box
      component="canvas"
      ref={ref}
      aria-hidden
      sx={{ position: "absolute", left: 0, bottom, width: "100%", height: HEIGHT, display: "block", pointerEvents: "none", zIndex: 1 }}
    />
  );
}
