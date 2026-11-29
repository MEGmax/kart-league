// League news: short stories written from the post-night interviews (the transcripts are in data/, e.g.
// data/interviewW3_transcript). Newest first. Quotes are tidied from the speech-to-text transcript, not
// invented. The numbers in a story are as of the night it covers, like a printed paper, so they are written
// out here rather than computed.
//
// A story: slug (its #/news/<slug> link), date (the night it covers), season, week, kicker (a short label
// above the headline), headline, dek (the one-line summary), byline, picture (a track from TRACKS, or a
// character), racers (league player names, linked to their season at the end of the story) and body: a list
// of { p } paragraphs and { quote, by } pull quotes.

export const NEWS = [
  {
    slug: "gerrard-goes-perfect",
    date: "2026-11-22",
    season: 1,
    week: 3,
    kicker: "Week 3 · Perfect cup",
    headline: "Gerrard goes perfect: the NKL's first 60-point cup",
    dek: "Four races, four wins, and a few words for Matthew and Kieran afterwards.",
    byline: "Interviews by Alicia",
    picture: { track: "DK Summit" },
    racers: ["gsote", "Matty G", "Kieran4145"],
    body: [
      { p: "Nobody had ever taken all 60 points in a cup. Then Gerrard (gsote), driving Luigi, won Moo Moo Meadows, Koopa Cape, GCN DK Mountain and DK Summit back to back in the last cup of Week 3. The league's best cup before that was 55, which Gerrard and Kieran each managed on opening night." },
      { p: "It capped a big night: Gerrard won two of the three cups and took 149 of a possible 180 points. Matthew won the other cup with 57, the best score anyone but Gerrard has posted, and finished the night 7 points back on 142." },
      { quote: "I played the best Mario Kart of my life, and it feels even better that I managed to beat that bum, Matthew.", by: "Gerrard" },
      { p: "Kieran, who sat out Week 3, is due back next week. Asked about carrying the momentum into next week, Gerrard didn't seem troubled by the 55 Kieran put up in Week 1." },
      { quote: "I think it'll just work itself out. Kieran's okay, but I think he's a bit of a fraud. I'm not worried at all.", by: "Gerrard" },
    ],
  },
  {
    slug: "matthew-rigging-rumours",
    date: "2026-11-22",
    season: 1,
    week: 3,
    kicker: "Week 3 · Off the track",
    headline: "Commissioner Matthew on the cup-rigging rumours: \"I'd like to be treated as a player\"",
    dek: "The league's commissioner picks the cups and races them too. A statement is coming.",
    byline: "Interviews by Alicia",
    picture: { track: "Moo Moo Meadows" },
    racers: ["Matty G", "gsote", "Kieran4145"],
    body: [
      { p: "Called a bum on camera minutes earlier, Matthew (Matty G) took the high road on Gerrard and saved the fire for the absent Kieran." },
      { quote: "Kieran is a nunchuck noob. I think he does rely pretty heavily on that joystick, so I agree with Gerrard there.", by: "Matthew" },
      { quote: "Gerrard had a good performance tonight. He had a 60-point night. Sometimes you can't win. It's good to admire the great players of the game.", by: "Matthew" },
      { p: "Matthew had a career night too: the 57 in the opening cup is a personal best, up from 50 in Week 2. But the questions moved off the track. Matthew isn't only a racer: as the NKL's commissioner and site admin, Matthew builds the cups each night, then races them. Rumours have been going around the league that the cup choices are rigged. Moo Moo Meadows was raced twice in Week 3, in the first and last cups." },
      { quote: "Oh, I thought tonight was an interview about my play. We'll have a league announcement coming out soon from my team, and we'll address everything with the commissioners. For now, I'd like to be treated as a player, and only that.", by: "Matthew" },
      { p: "As far as anyone can tell, the commissioners Matthew will be taking this up with are Matthew. No date has been given for the announcement." },
    ],
  },
  {
    slug: "paige-joins-the-league",
    date: "2026-11-22",
    season: 1,
    week: 3,
    kicker: "Week 3 · New racer",
    headline: "Paige joins the NKL and promises \"math analysis\"",
    dek: "Back from a hiatus, a tough first night, and a warning for Gerrard and Kieran.",
    byline: "Interviews by Alicia",
    picture: { character: "Mario" },
    racers: ["unphyt", "gsote", "Kieran4145"],
    body: [
      { p: "Paige (unphyt) made an NKL debut in Week 3, driving Mario in all three cups. The scores were 33, 5 and 24. The opening 33 was good for third, ahead of Alicia, but the next two cups were harder against racers with two weeks of league nights already behind them." },
      { quote: "After my hiatus, I expected I'd come back into the light. But today taught me that practice really does make perfect. The nights I missed have clearly given you guys an edge, and I'm not blind to that.", by: "Paige" },
      { p: "Paige has a plan for Week 4." },
      { quote: "Next week I'll do some studying, I'll do some math analysis, and I'll be back stronger. Gerrard, Kieran: you guys gotta look out.", by: "Paige" },
    ],
  },
];

export function storyBySlug(slug) {
  return NEWS.find((s) => s.slug === slug) || null;
}
