// The swear jar on the Stats page: how many curses were said in the season's post-night interviews, by night,
// and who said them, most first, each with their worst line (censored). From CURSES in src/lib/swearJar.js.
// A racer's row opens their season; "From the crowd" (nobody clear on the recording) isn't a link.
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import GroupsIcon from "@mui/icons-material/Groups";
import { CURSES, swearJar } from "../lib/swearJar";
import { weekLabel } from "../lib/standings";
import { colors } from "../theme";
import RacerFace from "./RacerFace";
import { plural } from "./PageBits";

const rowSx = {
  display: "grid", gridTemplateColumns: "26px minmax(0,1fr) auto", columnGap: 1.25, alignItems: "center", minHeight: 52,
  color: "inherit", textDecoration: "none", borderBottom: `1px solid ${colors.line}`,
};

function Row({ p, player, character, href, me }) {
  const inner = (
    <>
      <Box sx={{ fontWeight: 800, fontStyle: "italic", fontSize: "1.125rem", color: p.place === 1 ? colors.gold : colors.ink }}>{p.place}</Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
        {player ? (
          <RacerFace who={player} character={character} size={28} />
        ) : (
          <Box sx={{ width: 28, height: 28, borderRadius: "50%", bgcolor: colors.raised, display: "grid", placeItems: "center", flexShrink: 0 }}>
            <GroupsIcon sx={{ fontSize: 18, color: colors.muted }} />
          </Box>
        )}
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 700, lineHeight: 1.25 }}>
            {player ? player.name : "From the crowd"}
            {me && <Box component="span" sx={{ color: colors.muted, fontWeight: 500 }}> · you</Box>}
          </Typography>
          <Typography noWrap sx={{ color: colors.muted, fontSize: "0.875rem", lineHeight: 1.3 }}>“{p.worst.said}”</Typography>
        </Box>
      </Box>
      <Typography sx={{ fontWeight: 800, fontSize: "1.125rem", textAlign: "right" }}>{p.n}</Typography>
    </>
  );
  if (!href) return <Box sx={rowSx}>{inner}</Box>;
  return (
    <Box
      component={RouterLink} to={href} aria-current={me ? "true" : undefined}
      sx={{
        ...rowSx, bgcolor: me ? colors.raised : "transparent", px: me ? 0.75 : 0, mx: me ? -0.75 : 0,
        "&:hover": { bgcolor: me ? colors.raised : colors.hover },
        "&:focus-visible": { outline: `2px solid ${colors.gold}`, outlineOffset: -2 },
      }}
    >
      {inner}
    </Box>
  );
}

// season: the stored season shown; players: the league's players; mainOf(id): a racer's main character name;
// hrefOf(player): their season link; myId: the signed-in racer's player id.
export default function SwearJar({ season, seasonWeeks, players, mainOf, hrefOf, myId }) {
  const jar = swearJar(CURSES, season);
  if (!jar.total) return null;
  const byName = (name) => players.find((p) => p.name === name) || null;
  return (
    <Box component="section" aria-labelledby="board-swear-jar" sx={{ mt: 6, maxWidth: 760 }}>
      <Box sx={{ display: "flex", alignItems: "baseline", columnGap: 1, flexWrap: "wrap", pb: 0.75, borderBottom: `2px solid ${colors.rule}` }}>
        <Typography id="board-swear-jar" component="h2" sx={{ fontWeight: 700, fontSize: "1.375rem" }}>Swear jar</Typography>
        <Typography sx={{ color: colors.muted, fontSize: "0.875rem" }}>curses in the post-night interviews</Typography>
      </Box>
      <Box sx={{ py: 1.5, borderBottom: `1px solid ${colors.line}` }}>
        <Typography sx={{ fontWeight: 800, fontSize: "1.5rem", lineHeight: 1.2 }}>{plural(jar.total, "curse")}</Typography>
        <Typography sx={{ color: colors.muted, fontSize: "0.9375rem" }}>
          {jar.weeks.map((w) => `${weekLabel(w.week, seasonWeeks)}: ${w.n}`).join(" · ")}
        </Typography>
      </Box>
      <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {jar.people.map((p) => {
          const player = p.by ? byName(p.by) : null;
          return (
            <li key={p.by || "crowd"}>
              <Row p={p} player={player} character={player ? mainOf(player.id) : undefined}
                href={player ? hrefOf(player) : null} me={!!player && player.id === myId} />
            </li>
          );
        })}
      </Box>
    </Box>
  );
}
