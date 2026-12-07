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
    slug: "gerrard-five-of-six",
    date: "2026-12-06",
    season: 1,
    week: 5,
    kicker: "Week 5 · Regular season finale",
    headline: "Gerrard takes five of six cups, a second 60, and the top spot",
    dek: "A perfect cup, a bathroom door that wouldn't open, and a message about nunchucks.",
    byline: "Interviews by Alicia",
    picture: { track: "Rainbow Road" },
    racers: ["gsote", "Matty G", "Kieran4145"],
    body: [
      { p: "Gerrard (gsote) closed the regular season with the best night the NKL has seen. Driving Luigi, Gerrard won five of Week 5's six cups and 16 of its 24 races, and took 320 of a possible 360 points. Cup 19 was perfect: Grumble Volcano, GCN Peach Beach, Rainbow Road and DS Peach Gardens, all four won, for the league's second 60-point cup. Gerrard has both of them." },
      { p: "Gerrard finishes the regular season top of the standings on a 1627 rating, up 38 on the night, with 16 cup wins from 20 cups raced. Matthew is second on 1513." },
      { p: "It nearly went differently. After the first cup, Gerrard got stuck in the bathroom. Asked whether it was sabotage, Gerrard chose words carefully." },
      { quote: "Some say it was a freak accident. Others say there might be some meddling on the part of the commissioner. I'm not going to make any comment. I'm glad I got out of there, but I think there needs to be some investigation into that door.", by: "Gerrard" },
      { quote: "I'm not going to confirm or deny anything. I'm just saying it's a little fishy that I'm leading the league in Elo and I get trapped in the bathroom.", by: "Gerrard" },
      { p: "Then there were the nunchucks. Alicia put it to Gerrard that as soon as the nunchuck was taken away, Gerrard went from first to last. In the last cup of the night, Gerrard was the last of the four league racers in each of the first two races, then won the last two to finish second, three points behind Matthew. Gerrard had a correction, and a message." },
      { quote: "First of all, I didn't go from first to last. I went from first to second, if you look at the standings. Secondly, I do think nunchucks should be banned. I used the nunchucks today as a way to send a message: that Kieran is a fraud and a bum, and his nunchucks need to be taken away, because he's nothing without them.", by: "Gerrard" },
      { p: "Kieran didn't race in Week 5. With 5 of the season's 21 cups, Kieran finishes one cup short of the 6 needed to make the standings." },
    ],
  },
  {
    slug: "commissioner-bans-nunchucks",
    date: "2026-12-06",
    season: 1,
    week: 5,
    kicker: "Week 5 · Off the track",
    headline: "Commissioner Matthew bans nunchucks from next season",
    dek: "Also announced: instant replay. Also addressed: Blue Shell Gate, and Kieran's call for an impeachment.",
    byline: "Interviews by Alicia",
    picture: { track: "Luigi Circuit" },
    racers: ["Matty G", "gsote", "Kieran4145"],
    body: [
      { p: "Matthew (Matty G) opened with an announcement, made as the league's commissioner. Gerrard had just called nunchucks performance-enhancing. Matthew agreed." },
      { quote: "Gerrard basically said that nunchucks increase the performance of each karter. So they will be banned, effective next season. I just want to announce that and confirm his doubts, to make everything clear for everybody.", by: "Matthew" },
      { p: "Then it was back to being treated as a player, and the questions got harder. Matthew had called Luigi Circuit a race of pure skill, then finished it fourth, behind Gerrard, Lucas and Alicia: last of the four league racers." },
      { quote: "As a player in this league, I enjoy simple tracks, where not a lot of obstacles can block you. What I didn't enjoy was the amount of power-ups that were used on the body of my car. It was something I've never seen before.", by: "Matthew" },
      { p: "The fix, the commissioner says, is technology." },
      { quote: "We're going to look into the ratio of everything. We're going to connect the game card to the TV. We're going to have an instant replay, and every time that happens, we're going to make sure there's a fair deduction.", by: "Matthew" },
      { p: "Alicia noted that the question about skill had gone unanswered, and passed on what Gerrard said after the race: \"You're not playoff material. You're a first-round exit.\"" },
      { quote: "I'd like Gerrard to take a look at the standings. He's number one for now, but that's just with the current scoring system. I'm sure when Season 1 comes around we're going to see a different way of scoring, and he should watch his back. I'm not far behind him in second place, and it sounds like he's a little bit scared.", by: "Matthew" },
      { p: "Second place is right: Matthew ends the regular season second, on a 1513 rating, 114 behind Gerrard, and won the night's last cup 49 to Gerrard's 46. The person who sets the league's scoring system is the commissioner, Matthew." },
      { p: "Next, Blue Shell Gate: the allegation that, when Matthew is in first place, no blue shells come Matthew's way." },
      { quote: "I think that people are just scared of my place in the standings, and they're just looking for any excuse to invalidate my success. That's okay. They can say what they'd like, but there was nothing wrong with that race, in my opinion.", by: "Matthew" },
      { p: "Kieran spent the week calling for Matthew's impeachment as commissioner. Matthew had a reply." },
      { quote: "Kieran's got his own investigation that he should be looking at. He's only been scoring with things that are going to end up with an asterisk on his record. So it doesn't really matter what he has to say. He should deal with that himself first.", by: "Matthew" },
      { p: "The asterisk, presumably, is the nunchuck. Kieran didn't race in Week 5 and wasn't there to respond." },
    ],
  },
  {
    slug: "lucas-no-practice-round",
    date: "2026-12-06",
    season: 1,
    week: 5,
    kicker: "Week 5 · New racer",
    headline: "\"I don't need a practice round\": Lucas debuts with three race wins",
    dek: "Last in the first race, then a night that ends with the new racer third in the standings.",
    byline: "Interviews by Alicia",
    picture: { character: "Dry Bones" },
    racers: ["Grech9", "gsote"],
    body: [
      { p: "Every new NKL racer is offered a practice round. Lucas (Grech9) turned it down: \"I don't need a practice round.\" Lucas's first race in the league, Dry Dry Ruins, ended in 12th place, last of the twelve karts." },
      { quote: "I just had to give the other guys a chance. Got to let them catch up.", by: "Lucas" },
      { p: "It got better quickly. Driving Dry Bones, Lucas was third in the very next race and second in the last race of that cup, then won N64 Bowser's Castle to open the second cup and finished that cup second with 45, behind only Gerrard. Two more race wins followed, GCN Waluigi Stadium and Koopa Cape: three on debut, as many as Alicia had on the night and one more than Matthew." },
      { p: "With 206 points from six cups, Lucas raced exactly the six cups needed to qualify, and finishes the regular season third in the standings on a 1476 rating, inside the top three that go straight into the playoffs." },
      { quote: "It was not a wake-up call, because I like to be the underdog in these situations. I know I'm going to be first, and I know I'm going to come home with the Mushroom Cup once this is all said and done.", by: "Lucas" },
      { quote: "I was afraid of Gerrard at first. But once those nunchucks got taken away, it's all fair game.", by: "Lucas" },
    ],
  },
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
    headline: "Paige joins the NKL and promises \"map analysis\"",
    dek: "Back from a hiatus, a tough first night, and a warning for Gerrard and Kieran.",
    byline: "Interviews by Alicia",
    picture: { character: "Mario" },
    racers: ["unphyt", "gsote", "Kieran4145"],
    body: [
      { p: "Paige (unphyt) made an NKL debut in Week 3, driving Mario in all three cups. The scores were 33, 5 and 24. The opening 33 was good for third, ahead of Alicia, but the next two cups were harder against racers with two weeks of league nights already behind them." },
      { quote: "After my hiatus, I expected I'd come back into the light. But today taught me that practice really does make perfect. The nights I missed have clearly given you guys an edge, and I'm not blind to that.", by: "Paige" },
      { p: "Paige has a plan for Week 4." },
      { quote: "Next week I'll do some studying, I'll do some map analysis, and I'll be back stronger. Gerrard, Kieran: you guys gotta look out.", by: "Paige" },
    ],
  },
];

export function storyBySlug(slug) {
  return NEWS.find((s) => s.slug === slug) || null;
}
