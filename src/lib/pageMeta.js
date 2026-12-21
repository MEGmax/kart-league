// Each page's title and description, so tabs, bookmarks and history say where you are.
// (Link previews in chats use the static Open Graph tags in index.html: crawlers don't run the app. A League
// news story's shared link is its own static page, news/<slug>/: see src/lib/newsShare.js.)
import { useEffect } from "react";
import { storyBySlug } from "./news";
import { newsletterBySlug } from "./newsletters";

const PAGES = {
  "/standings": ["Home", "Live standings: ratings, cup wins and characters for every racer."],
  "/schedule": ["Schedule", "The season night by night: upcoming cup nights, who's in, and every cup's results."],
  "/join": ["Join", "Join the cup being raced and enter your finishing place after each race of tonight's cup."],
  "/news": ["League news", "Stories from the post-race interviews."],
  "/stats": ["Stats", "Every racer's season in numbers: cups, wins, top 3s, last places, best and worst head-to-head records."],
  "/playoffs": ["Playoffs", "The playoff picture: seeds, the bracket and who's on the bubble."],
  "/rules": ["Rules", "How the league works: scoring, qualifying, tiebreakers and playoffs."],
  "/whats-new": ["What's new", "Every update to the site, newest first: new features, changes and fixes."],
  "/terms": ["Terms and conditions", "The league's terms: accounts, fair play, comments, recordings, emails, and what the site keeps about you."],
  "/contact": ["Contact", "Email the league or Commissioner Matthew about results, disputes, joining or the site."],
  "/add": ["Add results", "Record a cup night's results."],
  "/upload": ["Upload results", "Upload a night's results photos and save the cups."],
  "/build": ["Cup builder", "Build the next cup and start racing."],
  "/admin": ["Admin", "League admin."],
  "/account": ["Your account", "Sign in, your profile and cup night emails."],
  "/unsubscribe": ["Email settings", "Cup night and newsletter email settings."],
  "/newsletter": ["Newsletter", "The league newsletter, sent to members after cup nights."],
};

function setMeta(name, content) {
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute("name", name); document.head.appendChild(el); }
  el.setAttribute("content", content);
}

export function usePageTitle(pathname, league) {
  useEffect(() => {
    const [, first, second] = pathname.split("/");
    const [title, description] = PAGES["/" + first] || [null, null];
    const who = first === "standings" && second ? decodeURIComponent(second) : null;
    const story = first === "news" && second ? storyBySlug(second) : null;
    const issue = first === "newsletter" && second ? newsletterBySlug(second) : null;
    if (issue) { document.title = [issue.subject, title, league].filter(Boolean).join(" · "); setMeta("description", issue.preheader); return; }
    document.title = [story ? story.headline : who, title, league].filter(Boolean).join(" · ");
    if (story) setMeta("description", story.dek);
    else if (description) setMeta("description", who ? `${who}'s season in the ${league}: every cup, tracks and head-to-heads.` : description);
  }, [pathname, league]);
}
