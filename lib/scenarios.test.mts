import assert from "node:assert/strict";
import { test } from "node:test";
import { hasOtherRawName } from "./names.ts";
import { PLAYOFF_MODEL } from "./playoff-data.ts";
import {
  decodePicks,
  encodePicks,
  featuredCopy,
  featuredFacts,
  pfPassProbability,
  rootForList,
  scenarioDescription,
  scenarioRoast,
  simulateField,
  standingsOrder,
  teamBriefs,
  winProb,
  winnerMasks,
  winsFate,
  type ScenarioSetup,
} from "./scenario-sim.ts";
import { scenarioSetup } from "./scenarios.ts";

const CHEWY = 3;
const EASY = 5;
const MAYE = 7;
const SANDUSKY = 10;
const BIBI = 1;
const JAHMYR = 2;
const DIMES = 8;
const ALL_HEART = 4;
const KABUL = 11;
const SMERT = 6;

function setup(): ScenarioSetup {
  return scenarioSetup();
}

test("the board uses the league file for records, points, names, and the Week 14 games", () => {
  const board = setup();
  assert.equal(board.season, 2026);
  assert.equal(board.throughWeek, 13);
  assert.equal(board.scenarioWeek, 14);
  assert.equal(board.playoffSpots, 4);
  assert.equal(board.regularSeasonWeeks, 14);
  assert.match(board.tiebreak, /points for/i);

  const expect: [number, string, number, number, number][] = [
    [1, "Bibi's Boys", 9, 4, 1622.58],
    [2, "Jahmyr I Go Again", 8, 5, 1670.88],
    [3, "Chewy's Warriors", 7, 6, 1730.3],
    [8, "Dimes McSorley", 8, 5, 1520.82],
    [5, "Easy Peasy Lemon Squeezy", 7, 6, 1618.66],
    [10, "Sandusky's Soldiers", 6, 7, 1564.4],
    [4, "All Heart", 6, 7, 1515.42],
    [11, "Kabul FC", 6, 7, 1471.42],
    [6, "Smert Fellas", 4, 9, 1516.82],
    [7, "Maye i give you a blowj0b", 4, 9, 1481.46],
  ];
  assert.equal(board.teams.length, expect.length);
  for (const [id, name, wins, losses, pf] of expect) {
    const team = board.teams.find((row) => row.id === id);
    assert.ok(team, `missing ${id}`);
    assert.equal(team.name, name);
    assert.equal(team.wins, wins);
    assert.equal(team.losses, losses);
    assert.ok(Math.abs(team.pf - pf) < 0.001, `${name} pf ${team.pf}`);
    assert.equal(team.scores.length, 13);
    const sum = team.scores.reduce((total, score) => total + score, 0);
    assert.ok(Math.abs(sum - pf) < 0.02, `${name} scores sum ${sum}`);
  }

  assert.equal(board.games.length, 5);
  const pair = (home: number, away: number) => board.games.some((game) => game.homeId === home && game.awayId === away);
  assert.ok(pair(SANDUSKY, CHEWY), "Chewy's at Sandusky's");
  assert.ok(pair(EASY, MAYE), "Easy Peasy vs Maye");
  assert.ok(pair(SMERT, BIBI), "Bibi's at Smert Fellas");
  assert.ok(pair(ALL_HEART, DIMES), "Dimes at All Heart");
  assert.ok(pair(JAHMYR, KABUL), "Kabul at Jahmyr");
  assert.equal(PLAYOFF_MODEL.playoffSpots, board.playoffSpots);
});

test("wins, then points for, and a tie adds no win", () => {
  const toy: ScenarioSetup = {
    season: 2026,
    throughWeek: 1,
    scenarioWeek: 2,
    playoffSpots: 1,
    regularSeasonWeeks: 2,
    tiebreak: "Wins, then total points for.",
    statusLabel: null,
    teams: [
      { id: 1, name: "High", abbrev: "H", color: "#000", wins: 1, losses: 0, ties: 0, pf: 10, scores: [10], espnProj: 10, espnBias: 0, espnSd: 0 },
      { id: 2, name: "Low", abbrev: "L", color: "#111", wins: 1, losses: 0, ties: 0, pf: 9, scores: [10], espnProj: 10, espnBias: 0, espnSd: 0 },
    ],
    games: [{ homeId: 1, awayId: 2, homeProj: 10, awayProj: 10 }],
  };
  assert.equal(winsFate(toy, 1, [1]), "safe");
  assert.equal(winsFate(toy, 2, [1]), "out");
  const tied = simulateField(toy, { model: "season", n: 20, seed: 1 });
  const high = tied.teams.find((row) => row.id === 1);
  const low = tied.teams.find((row) => row.id === 2);
  assert.equal(high?.expectedWins, 1);
  assert.equal(low?.expectedWins, 1);
  assert.equal(high?.playoffOdds, 1);
  assert.equal(low?.playoffOdds, 0);
  assert.ok((high?.avgPf ?? 0) > (low?.avgPf ?? 0));
});

test("Chewy's is out on wins only when he loses and Easy Peasy wins", () => {
  const board = setup();
  const chewyGame = board.games.findIndex((game) => game.homeId === CHEWY || game.awayId === CHEWY);
  const easyGame = board.games.findIndex((game) => game.homeId === EASY || game.awayId === EASY);
  for (const winners of winnerMasks(board)) {
    const chewyWon = winners[chewyGame] === CHEWY;
    const easyWon = winners[easyGame] === EASY;
    const fate = winsFate(board, CHEWY, winners);
    if (!chewyWon && easyWon) assert.equal(fate, "out");
    if (!chewyWon && !easyWon) assert.notEqual(fate, "out");
    if (chewyWon) assert.notEqual(fate, "out");
  }

  const briefs = teamBriefs(board);
  assert.equal(briefs.find((row) => row.id === BIBI)?.fate, "clinched");
  assert.equal(briefs.find((row) => row.id === CHEWY)?.fate, "alive");
  assert.equal(briefs.find((row) => row.id === CHEWY)?.winClinchesOnWins, false);
  assert.equal(briefs.find((row) => row.id === JAHMYR)?.winClinchesOnWins, true);
  assert.equal(briefs.find((row) => row.id === SMERT)?.fate, "eliminated");
  assert.equal(briefs.find((row) => row.id === MAYE)?.fate, "eliminated");

  const facts = featuredFacts(board);
  assert.ok(facts);
  assert.equal(facts.leaderId, CHEWY);
  assert.equal(facts.opponentId, SANDUSKY);
  assert.equal(facts.rivalId, EASY);
  assert.equal(facts.spoilerId, MAYE);
  assert.equal(facts.outIfRivalWins, true);
  assert.equal(facts.inSomePathIfSpoilerWins, true);
  assert.equal(facts.lossRecord.wins, 7);
  assert.equal(facts.lossRecord.losses, 7);

  const gap = (id: number) => facts.gaps.find((row) => row.teamId === id);
  assert.ok(Math.abs((gap(EASY)?.behind ?? 0) - 111.64) < 0.02);
  assert.ok(Math.abs((gap(SANDUSKY)?.behind ?? 0) - 165.9) < 0.02);
  assert.ok(Math.abs((gap(ALL_HEART)?.behind ?? 0) - 214.88) < 0.02);
  assert.ok(Math.abs((gap(KABUL)?.behind ?? 0) - 258.88) < 0.02);
  for (const row of facts.gaps) {
    assert.ok(row.passSeason < 0.01, `${row.teamId} season pass ${row.passSeason}`);
    assert.ok(row.passEspn < 0.01, `${row.teamId} espn pass ${row.passEspn}`);
  }
  const leader = board.teams.find((row) => row.id === CHEWY)!;
  const rival = board.teams.find((row) => row.id === EASY)!;
  assert.ok(pfPassProbability(leader, rival, "season") < 0.01);
});

test("a Chewy's loss tracks Maye's win probability, and a Chewy's win clinches", () => {
  const board = setup();
  const easyGame = board.games.findIndex((game) => game.homeId === EASY || game.awayId === EASY);
  const seasonMaye = winProb(board, easyGame, MAYE, "season");
  const espnMaye = winProb(board, easyGame, MAYE, "espn");
  assert.ok(seasonMaye > 0.34 && seasonMaye < 0.46, `season Maye ${seasonMaye}`);
  assert.ok(espnMaye > 0.4 && espnMaye < 0.52, `espn Maye ${espnMaye}`);

  const season = simulateField(board, { model: "season", n: 4000, seed: 7 });
  const espn = simulateField(board, { model: "espn", n: 4000, seed: 7 });
  const facts = featuredFacts(board);
  assert.ok(facts);
  const story = {
    ...facts,
    seasonIfLoss: season.games[facts.gameIndex].oddsIfWinner(CHEWY, SANDUSKY),
    espnIfLoss: espn.games[facts.gameIndex].oddsIfWinner(CHEWY, SANDUSKY),
    seasonIfWin: season.games[facts.gameIndex].oddsIfWinner(CHEWY, CHEWY),
    espnIfWin: espn.games[facts.gameIndex].oddsIfWinner(CHEWY, CHEWY),
  };
  assert.ok(Math.abs(story.seasonIfLoss - seasonMaye) < 0.06, `season loss ${story.seasonIfLoss} vs ${seasonMaye}`);
  assert.ok(Math.abs(story.espnIfLoss - espnMaye) < 0.06, `espn loss ${story.espnIfLoss} vs ${espnMaye}`);
  assert.ok(story.seasonIfWin > 0.99, `season win ${story.seasonIfWin}`);
  assert.ok(story.espnIfWin > 0.99, `espn win ${story.espnIfWin}`);

  const copy = featuredCopy(board, story);
  assert.match(copy.title, /Sandusky's Soldiers/);
  assert.match(copy.title, /Chewy's Warriors/);
  assert.match(copy.body.join(" "), /111\.64/);
  assert.match(copy.body.join(" "), /Maye i give you a blowj0b/);
  assert.match(copy.body.join(" "), /Easy Peasy Lemon Squeezy/);
  assert.match(copy.body.join(" "), /clinches/i);

  const bibi = season.teams.find((row) => row.id === BIBI)!;
  const maye = season.teams.find((row) => row.id === MAYE)!;
  const sandusky = season.teams.find((row) => row.id === SANDUSKY)!;
  assert.ok(bibi.playoffOdds > 0.995, `Bibi ${bibi.playoffOdds}`);
  assert.equal(bibi.seedOdds[0] > 0.5, true);
  assert.ok(maye.playoffOdds < 0.01, `Maye ${maye.playoffOdds}`);
  assert.ok(sandusky.playoffOdds < 0.02, `Sandusky ${sandusky.playoffOdds}`);
  for (const row of season.teams) {
    const sum = row.seedOdds.reduce((total, odds) => total + odds, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `${row.id} seeds ${sum}`);
    const made = row.seedOdds.slice(0, board.playoffSpots).reduce((total, odds) => total + odds, 0);
    assert.ok(Math.abs(made - row.playoffOdds) < 1e-9);
  }

  const again = simulateField(board, { model: "season", n: 400, seed: 3 });
  const same = simulateField(board, { model: "season", n: 400, seed: 3 });
  assert.equal(again.teams[0].playoffOdds, same.teams[0].playoffOdds);

  const forcedLoss = board.games.map((game) => {
    if (game.homeId === CHEWY || game.awayId === CHEWY) return SANDUSKY;
    if (game.homeId === EASY || game.awayId === EASY) return EASY;
    return game.homeId;
  });
  const knocked = simulateField(board, { model: "season", n: 300, seed: 2, forced: forcedLoss });
  assert.equal(knocked.teams.find((row) => row.id === CHEWY)?.playoffOdds, 0);
  assert.equal(knocked.teams.find((row) => row.id === CHEWY)?.expectedWins, 7);

  const forcedLife = board.games.map((game) => {
    if (game.homeId === CHEWY || game.awayId === CHEWY) return SANDUSKY;
    if (game.homeId === EASY || game.awayId === EASY) return MAYE;
    return game.homeId;
  });
  const alive = simulateField(board, { model: "season", n: 400, seed: 4, forced: forcedLife });
  assert.ok((alive.teams.find((row) => row.id === CHEWY)?.playoffOdds ?? 0) > 0.98);
});

test("roasts use the ESPN name, the tiebreak gap, and no other raw franchise strings", () => {
  const board = setup();
  const season = simulateField(board, { model: "season", n: 1500, seed: 9 });
  const espn = simulateField(board, { model: "espn", n: 1500, seed: 9 });
  const facts = featuredFacts(board);
  assert.ok(facts);
  const story = {
    ...facts,
    seasonIfLoss: season.games[facts.gameIndex].oddsIfWinner(CHEWY, SANDUSKY),
    espnIfLoss: espn.games[facts.gameIndex].oddsIfWinner(CHEWY, SANDUSKY),
    seasonIfWin: season.games[facts.gameIndex].oddsIfWinner(CHEWY, CHEWY),
    espnIfWin: espn.games[facts.gameIndex].oddsIfWinner(CHEWY, CHEWY),
  };
  const briefs = teamBriefs(board);
  const order = standingsOrder(board);
  const roasts = board.teams.map((team) =>
    scenarioRoast(board, team.id, {
      brief: briefs.find((row) => row.id === team.id)!,
      field: season,
      featured: story,
      pfRank: [...board.teams].sort((a, b) => b.pf - a.pf).findIndex((row) => row.id === team.id) + 1,
    }),
  );
  const leader = roasts[board.teams.findIndex((row) => row.id === CHEWY)];
  assert.match(leader, /1,730\.30|1730\.30/);
  assert.match(leader, /111\.64/);
  assert.match(leader, /4-9/);
  assert.match(leader, /Maye i give you a blowj0b/);
  assert.match(leader, /favor/);
  assert.doesNotMatch(leader, /Gerrit/);
  const maye = roasts[board.teams.findIndex((row) => row.id === MAYE)];
  assert.match(maye, /Maye i give you a blowj0b/);
  assert.match(maye, /4-9/);
  assert.doesNotMatch(maye, /Gerrit/);
  for (const text of [...roasts, featuredCopy(board, story).title, ...featuredCopy(board, story).body, scenarioDescription(board)]) {
    assert.equal(hasOtherRawName(text), false, text);
  }
  assert.match(scenarioDescription(board), /Week 14/);
  assert.match(scenarioDescription(board), /points for/i);
  assert.ok(order[0].id === BIBI);
  const roots = rootForList(board, season, briefs);
  assert.ok(roots.some((row) => row.teamId === CHEWY && row.winnerId === MAYE && row.loserId === EASY));
  assert.ok(roots.some((row) => row.teamId === EASY && row.winnerId === SANDUSKY));

  const sanduskyWins = board.games.map((game) => (game.homeId === CHEWY || game.awayId === CHEWY ? SANDUSKY : null));
  const lockedField = simulateField(board, { model: "season", n: 400, seed: 5, forced: sanduskyWins });
  const lockedLeader = scenarioRoast(board, CHEWY, {
    brief: briefs.find((row) => row.id === CHEWY)!,
    field: lockedField,
    featured: story,
    pfRank: 1,
    picks: sanduskyWins,
  });
  assert.match(lockedLeader, /7-7 and 1730\.30 points/);
  assert.match(lockedLeader, /The loss to Sandusky's Soldiers leaves one path/);
  assert.match(lockedLeader, /favor/);
  assert.doesNotMatch(lockedLeader, /A loss/);
  const lockedRival = scenarioRoast(board, EASY, {
    brief: briefs.find((row) => row.id === EASY)!,
    field: lockedField,
    featured: story,
    pfRank: 4,
    picks: sanduskyWins,
  });
  assert.match(lockedRival, /A win over Maye i give you a blowj0b is the season\./);
  assert.doesNotMatch(lockedRival, /if Sandusky/);

  const savedPicks = board.games.map((game) => {
    if (game.homeId === CHEWY || game.awayId === CHEWY) return SANDUSKY;
    if (game.homeId === EASY || game.awayId === EASY) return MAYE;
    return null;
  });
  const savedField = simulateField(board, { model: "season", n: 200, seed: 6, forced: savedPicks });
  const savedLeader = scenarioRoast(board, CHEWY, {
    brief: briefs.find((row) => row.id === CHEWY)!,
    field: savedField,
    featured: story,
    pfRank: 1,
    picks: savedPicks,
  });
  assert.match(savedLeader, /already beat Easy Peasy Lemon Squeezy/);
  assert.match(savedLeader, /That path is in/);
  assert.match(savedLeader, /favor/);
  assert.doesNotMatch(savedLeader, /leaves one path/);

  const buriedPicks = board.games.map((game) => {
    if (game.homeId === CHEWY || game.awayId === CHEWY) return SANDUSKY;
    if (game.homeId === EASY || game.awayId === EASY) return EASY;
    return null;
  });
  const buriedLeader = scenarioRoast(board, CHEWY, {
    brief: briefs.find((row) => row.id === CHEWY)!,
    field: savedField,
    featured: story,
    pfRank: 1,
    picks: buriedPicks,
  });
  assert.match(buriedLeader, /Out/);
  assert.match(buriedLeader, /at least 4 teams finish with more wins/);

  const encoded = encodePicks([SANDUSKY, null, MAYE, null, null]);
  assert.equal(encoded, "10.-.7.-.-");
  assert.deepEqual(decodePicks(board, encoded), [SANDUSKY, null, MAYE, null, null]);
  assert.equal(decodePicks(board, "1.2.3"), null);
  assert.equal(encodePicks([null, null, null, null, null]), null);
});
