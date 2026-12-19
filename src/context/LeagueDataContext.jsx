import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { sb, q } from "../lib/supabaseClient";
import { normalize } from "../lib/standings";
import { mapEvents } from "../lib/events";

const LeagueDataContext = createContext(null);

// The columns the public pages need. Signed-out visitors may read only these (see "what signed-out
// visitors can see" in schema.sql), so never select("*") on these tables.
const COLS = {
  players: "id,name,color,aliases,registered_at",
  cups: "id,cup,date,week,max,results,notes,has_photo,added_at,status,maps,template_id",
  races: "cup_id,race,player_id,position,points,character,entered_at",
  templates: "id,name,maps,created_at",
  events: "id,starts_at,cups,notes,status,sequence,created_at,updated_at",
};

function mapCup(c) {
  return {
    id: c.id, cup: c.cup, date: c.date, week: c.week, season: Number(c.season) || 1, max: c.max, results: c.results || [],
    notes: c.notes || "", hasPhoto: !!c.has_photo || !!c.photo_path, photoPath: c.photo_path || null,
    addedAt: Number(c.added_at) || 0, status: c.status || "complete", maps: c.maps || [],
  };
}

export function LeagueDataProvider({ children }) {
  const [state, setState] = useState(null);
  const [events, setEvents] = useState(null);
  const [loadError, setLoadError] = useState("");
  // Goes up after every reload, so pages holding private data (claims, submissions) know to refetch.
  const [version, setVersion] = useState(0);
  const reloadTimer = useRef(null);

  async function loadPublic() {
    const { data: auth } = await sb.auth.getSession();
    const [league, players, links, cups, races, templates, eventRows, attendees] = await Promise.all([
      q(sb.from("league").select("settings").eq("id", 1).maybeSingle()),
      q(sb.from("players").select(COLS.players)),
      // Which account each player is: signed-in members only.
      auth && auth.session ? q(sb.from("players").select("id,user_id")).catch(() => []) : Promise.resolve([]),
      // photo_path arrives with the v6 schema and season with v10; before they're run, fall back to the columns there are.
      q(sb.from("cups").select(COLS.cups + ",photo_path,season"))
        .catch(() => q(sb.from("cups").select(COLS.cups + ",photo_path")))
        .catch(() => q(sb.from("cups").select(COLS.cups))),
      // These two tables arrive with the race-by-race update; an older database just has none yet.
      q(sb.from("race_results").select(COLS.races)).catch(() => []),
      q(sb.from("cup_templates").select(COLS.templates)).catch(() => []),
      // Cup nights arrive with the v4 schema; until it's run there are simply none.
      q(sb.from("events").select(COLS.events)).catch(() => []),
      q(sb.rpc("event_attendees")).catch(() => []),
    ]);
    const userIds = new Map(links.map((l) => [l.id, l.user_id]));
    const withIds = players.map((p) => ({ ...p, user_id: userIds.get(p.id) || null }));
    setState(normalize({ league: league ? league.settings : {}, players: withIds, cups: cups.map(mapCup), races, templates }));
    setEvents(mapEvents(eventRows, attendees));
    setLoadError("");
    setVersion((v) => v + 1);
  }

  function reloadSoon() {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(() => { loadPublic().catch(() => {}); }, 250);
  }

  useEffect(() => {
    let stopped = false;
    let retryTimer = null;

    // The first load retries on its own (2s, 5s, 15s, then every 30s) when the network or the database is down,
    // so a racer who opens the site on bad venue Wi-Fi doesn't have to know to reload.
    function firstLoad(attempt = 0) {
      loadPublic().catch((e) => {
        if (stopped) return;
        setLoadError((e && e.message) || "Couldn't load league data.");
        retryTimer = setTimeout(() => firstLoad(attempt + 1), [2000, 5000, 15000][attempt] || 30000);
      });
    }
    firstLoad();

    // Live updates. When the connection drops (a phone locked mid–cup night, Wi-Fi gone), supabase-js rejoins on
    // its own, but changes made meanwhile aren't replayed: reload everything once it's back. A channel left dead
    // (errored or closed) is replaced when the page comes back into view.
    // Each subscription gets its own channel name: supabase-js hands back an existing channel with the same name
    // until the old one has finished closing, and that one can't be subscribed again.
    let channel = null;
    let wasDown = false;
    let n = 0;
    function subscribe() {
      try {
        channel = sb.channel(`league-live-${Date.now().toString(36)}-${n++}`)
          .on("postgres_changes", { event: "*", schema: "public" }, reloadSoon)
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              if (wasDown) reloadSoon();
              wasDown = false;
            } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
              wasDown = true;
            }
          });
      } catch {
        channel = null; // live updates are a convenience; the page still works without them
      }
    }
    function resubscribeIfDead() {
      if (channel && (channel.state === "joined" || channel.state === "joining")) return;
      if (channel) sb.removeChannel(channel);
      wasDown = true;
      subscribe();
    }
    subscribe();

    // Back in view after a while away, or back online: catch up, and revive live updates if they died.
    let hiddenAt = document.hidden ? Date.now() : null;
    function onVisibility() {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = null;
      resubscribeIfDead();
      if (away > 30000) reloadSoon();
    }
    function onOnline() {
      resubscribeIfDead();
      reloadSoon();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);

    // Signing in or out changes what this browser may read (account links, photos).
    const { data: sub } = sb.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") reloadSoon();
    });
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      if (channel) sb.removeChannel(channel);
      if (sub && sub.subscription) sub.subscription.unsubscribe();
      clearTimeout(reloadTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pull to refresh: reload everything now and resolve when it's in (pages with private data refetch on `version`).
  const refresh = () => loadPublic().catch((e) => { setLoadError((e && e.message) || "Couldn't load league data."); throw e; });

  const value = useMemo(() => ({ state, events, loadError, version, reload: reloadSoon, refresh }), [state, events, loadError, version]);

  return <LeagueDataContext.Provider value={value}>{children}</LeagueDataContext.Provider>;
}

export function useLeagueData() {
  const ctx = useContext(LeagueDataContext);
  if (!ctx) throw new Error("useLeagueData must be used within LeagueDataProvider");
  return ctx;
}
