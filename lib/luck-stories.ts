/**
 * Whole-season luck, luckiest first. The order is a judgment, not a formula.
 * Draft slots and keeper flags are the 2026 ESPN draft (Flaim, 2026-12-13).
 * Points are that draft's league scoring. Injury timelines for players who
 * left a roster come from NFL.com and ESPN reporting, not a complete weekly
 * league injury board.
 */
export interface LuckStory {
  teamId: number;
  /** 1 is the luckiest. */
  rank: number;
  /** One line for the ranking. */
  line: string;
  paragraphs: string[];
}

export const LUCK_STORIES: LuckStory[] = [
  {
    teamId: 2,
    rank: 1,
    line: "Three keepers all played, and Gibbs and Bijan stayed off IR.",
    paragraphs: [
      "The first three picks were keepers, and all three played: Jahmyr Gibbs has 352.9 points, Bijan Robinson 239.2, and Nico Collins 151.5. Kyren Williams and Matthew Stafford are still useful behind them, and none of that group is on injured reserve. The 8-5 record is a little kinder than the scores. The healthy stars are the fortunate part.",
    ],
  },
  {
    teamId: 10,
    rank: 2,
    line: "Cook, Jefferson, Taylor, and a round-7 Burrow all stayed productive.",
    paragraphs: [
      "James Cook, Justin Jefferson, and Jonathan Taylor were the keepers, and all three have stayed in the lineup, with Joe Burrow adding 281.6 points from round 7. Davante Adams was a round-5 pick, scored 102, and is on IR for another team, and Michael Wilson is out for the year with a neck injury after being dropped. The expensive part of the roster did not get hurt.",
    ],
  },
  {
    teamId: 5,
    rank: 3,
    line: "Allen, London, and Henry stayed healthy, and Javonte hit in round 4.",
    paragraphs: [
      "Josh Allen, Drake London, and Derrick Henry were kept and have all produced, and Javonte Williams has 232.3 points from the fourth round. Tee Higgins and Rhamondre Stevenson have been starters. Terry McLaurin is out for the season with a knee, and Courtland Sutton has 65 points. The keepers stayed available.",
    ],
  },
  {
    teamId: 1,
    rank: 4,
    line: "Chase, St. Brown, and Bowers mostly delivered. The record also got help.",
    paragraphs: [
      "Ja'Marr Chase and Amon-Ra St. Brown have been what a first and a third are supposed to be, and Luther Burden has been a fifth-round hit. Brock Bowers missed games and still has 149.8 points, at 18.7 a game when he played. The 9-4 record ran ahead of the scores, so some of the wins are the schedule. The draft itself mostly held up.",
    ],
  },
  {
    teamId: 8,
    rank: 5,
    line: "The schedule gifted wins. Saquon, a second-round keeper, has 96.7 points.",
    paragraphs: [
      "Same scores would have won fewer games on the other schedules, and several wins came in under the weekly median. Saquon Barkley, a second-round keeper, has 96.7 points. Bucky Irving, taken in the sixth, has 228.6, with George Kittle and Zay Flowers carrying weeks beside him. The record got help from the schedule, and Irving is the draft pick that paid off.",
    ],
  },
  {
    teamId: 4,
    rank: 6,
    line: "McCaffrey stayed healthy. Hurts is out with a blood clot, and Harrison was cut.",
    paragraphs: [
      "Christian McCaffrey has 271.1 points and has stayed on the field, which is the good half of the draft. Malik Nabers was traded in week 3, so that keeper was a choice. Jalen Hurts is out for the season with a blood clot after 80 points, and Marvin Harrison Jr. has 62.6 and is off the roster. Chris Olave has been fine beside that.",
    ],
  },
  {
    teamId: 6,
    rank: 7,
    line: "CeeDee is a gift. Hampton underwhelmed, and the record lagged the points.",
    paragraphs: [
      "CeeDee Lamb has 293.5 points, the good-luck half of this roster, while first-round keeper Omarion Hampton has 120.8 at about 10 a game and has kept playing. David Montgomery is the one on IR. George Pickens and Garrett Wilson were traded to Dimes and have scored there. The 4-9 record is worse than the points, and the schedule did not help.",
    ],
  },
  {
    teamId: 3,
    rank: 8,
    line: "Achane's September knee wrecked the 1.02. JSN, Walker, and McMillan carried the points.",
    paragraphs: [
      "De'Von Achane was the 1.02 keeper, went on IR with a knee in late September, has 24.6 points, and is out for the season. Jaxon Smith-Njigba has 295.2, Kenneth Walker III 215.4, and Tetairoa McMillan 186.2, which is why this team has scored the most points and is still 7-6. Lamar Jackson, a fifth-round pick, has 79.1 points, has been out with a thumb, and is no longer rostered. The top pick was a disaster, and almost everything after it was a hit.",
    ],
  },
  {
    teamId: 11,
    rank: 9,
    line: "Jeanty and McBride hit. Love and Dart got hurt.",
    paragraphs: [
      "There were no keepers, and the first two picks worked: Ashton Jeanty has 191.4 points and Trey McBride 218.4. Jeremiyah Love, the third-round pick, is on IR with an ankle and has 53.4, and Jaxson Dart is out for the season with a knee after 27.4. Rashee Rice has 103.8 from the fourth round. The early rookie investments got hurt, and the 6-7 record is a little better than the points.",
    ],
  },
  {
    teamId: 7,
    rank: 10,
    line: "Brown, Price, and Maye got hurt, and Puka's knee ended a keeper who had been producing.",
    paragraphs: [
      "The three keepers did not survive the season: Puka Nacua had 173.6 points in seven games, then had MCL surgery and is done for the year, with a three-game suspension served while he was already on IR. A.J. Brown has 23.8 points in four games after two IR stints, a high ankle and then a hamstring, plus a knee that cost two more games, and he was dropped on Nov 29 with nothing coming back. Jadarian Price missed weeks 4 through 7 with a chest injury, averaged 3.7 yards a carry, and tore his ACL, and Drake Maye threw three interceptions in the opener and has been out since a fractured fibula in week 10. Chase Brown was dealt for Josh Jacobs (54.5 points), Cam Skattebo, and DJ Moore, the schedule was the least friendly in the league, and Harold Fannin Jr. is the pick that actually returned a season.",
    ],
  },
];

export const LUCK_GAPS = [
  "The 2026 draft board, including which picks were keepers, comes from the ESPN league draft. Team 7 made 15 picks after trading its round-4 pick and its original round-6 pick.",
  "Season points are this league's scoring. Players still rostered use the latest roster pull. A.J. Brown, Jalen Hurts, Lamar Jackson, and Marvin Harrison Jr. had already been dropped, so their totals are the same scoring from the player lookup, not from a roster row.",
  "Injury timelines for players who were dropped or traded come from NFL.com and ESPN reports. The league files still have no roster snapshot that can prove a missed fantasy game in weeks 1–7, week 8 (tags without scores), week 9 (Thursday only), or week 12 (Wednesday, before kickoff). Week 14 is in progress and is left out of the record.",
  "A player a team drafted or kept still counts after a drop or a trade. A trade is treated as a choice. Questionable tags, byes, and suspensions are not injury luck.",
  "There is no week-by-week board of which opponents were short-handed, so that kind of luck is not scored. The order is a judgment across the draft, the injuries, the bad starts, the waiver and late-pick hits, and the schedule. It is not a formula.",
];
