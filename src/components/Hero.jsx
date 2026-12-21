import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { LOGO_SRC } from "../lib/constants";
import KartRacer from "./KartRacer";
import { colors, brandStripe, fontDisplay } from "../theme";

const longDate = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

// The season at a glance on the logo's navy. Everything here comes from seasonPlan() (standings.js), the
// same numbers the Playoffs page uses: the week and the cups raced. The league's racers (`racers`: their main
// characters, leader first) race 3D karts along the stripe, under the text so they never hide it.
export default function Hero({ league, plan, next, racers = [] }) {
  const { seasonWeeks: W, current, seasonDone, justFinished, playoffs = 0 } = plan;
  const played = plan.played + playoffs;
  const status = seasonDone ? "Regular season complete"
    : next ? `Next night ${longDate(next.startsAt)}`
    : justFinished ? `Week ${justFinished} complete`
    : null;

  return (
    <Box component="section" aria-label="This season" sx={{ position: "relative", overflow: "hidden", mt: -3, bgcolor: colors.navy }}>
      <Container maxWidth="lg" sx={{ position: "relative", zIndex: 2, pt: { xs: 3.5, md: 5 }, pb: { xs: 9.5, md: 6.5 }, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 3 }}>
        {/* A navy halo, invisible on the plain band, keeps the text readable over a passing kart. */}
        <Box sx={{ minWidth: 0, textShadow: `0 0 3px ${colors.navy}, 0 0 10px ${colors.navy}, 0 0 18px ${colors.navy}` }}>
          <Typography component="div" sx={{ fontFamily: fontDisplay, fontSize: "clamp(1.75rem, 7.6vw, 3rem)", lineHeight: 1.02 }}>
            {league.name}
          </Typography>
          <Typography sx={{ mt: 1.5, fontSize: "1.0625rem", fontWeight: 500 }}>
            <b>{league.season ? `${league.season} · ` : ""}{playoffs ? "Playoffs" : `Week ${current} of ${W}`}</b> · {played} cup{played === 1 ? "" : "s"} raced
          </Typography>
          {status && <Typography sx={{ fontSize: "1.0625rem", fontWeight: 500 }}>{status}</Typography>}
        </Box>
        <Box component="img" src={LOGO_SRC} alt="" sx={{ display: { xs: "none", md: "block" }, height: 150, width: "auto", flexShrink: 0 }} />
      </Container>
      <KartRacer bottom={5} racers={racers} />
      <Box aria-hidden sx={{ position: "relative", height: 5, background: brandStripe }} />
    </Box>
  );
}
