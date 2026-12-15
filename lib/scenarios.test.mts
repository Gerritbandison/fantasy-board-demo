import assert from "node:assert/strict";
import { test } from "node:test";
import { hasOtherRawName } from "./names.ts";
import { PLAYOFF_MODEL } from "./playoff-data.ts";
import { formatPct } from "./playoff-sim.ts";
import {
  featuredFacts,
  pfPassProbability,
  plainScenarios,
  scenarioDescription,
  scenarioSheet,
  simulateField,
  standingsOrder,
  teamBriefs,
  teamOf,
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
  if (board.games.length === 0) {
    assert.equal(board.season, 2026);
    assert.equal(board.throughWeek, board.scenarioWeek - 1);
    assert.ok(board.scenarioWeek > board.regularSeasonWeeks);
    for (const row of board.teams) {
      assert.equal(row.scores.length, board.throughWeek);
      const sum = row.scores.reduce((total, score) => total + score, 0);
      assert.ok(Math.abs(sum - row.pf) < 0.02, `${row.name} scores sum ${sum}`);
    }
    const order = standingsOrder(board);
    const briefs = teamBriefs(board);
    order.forEach((row, index) => {
      assert.equal(briefs.find((brief) => brief.id === row.id)?.fate, index < board.playoffSpots ? "clinched" : "eliminated", row.name);
    });
    assert.deepEqual(
      order.slice(0, board.playoffSpots).map((row) => row.id),
      [BIBI, JAHMYR, DIMES, CHEWY],
    );
    return;
  }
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
  if (board.games.length === 0) {
    const briefs = teamBriefs(board);
    assert.equal(briefs.find((row) => row.id === BIBI)?.fate, "clinched");
    assert.equal(briefs.find((row) => row.id === CHEWY)?.fate, "clinched");
    assert.equal(briefs.find((row) => row.id === EASY)?.fate, "eliminated");
    assert.equal(briefs.find((row) => row.id === SMERT)?.fate, "eliminated");
    assert.equal(briefs.find((row) => row.id === MAYE)?.fate, "eliminated");
    assert.equal(featuredFacts(board), null);
    return;
  }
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

test("the two-game sheet is the four results, with Chewy's odds from the league file", () => {
  const board = setup();
  if (board.games.length === 0) {
    assert.equal(scenarioSheet(board, { n: 200, seed: 7 }), null);
    const description = scenarioDescription(board);
    assert.match(description, /regular season is over/i);
    assert.match(description, /scored more points/);
    assert.equal(hasOtherRawName(description), false);
    return;
  }
  const easyGame = board.games.findIndex((game) => game.homeId === EASY || game.awayId === EASY);
  const seasonMaye = winProb(board, easyGame, MAYE, "season");
  const espnMaye = winProb(board, easyGame, MAYE, "espn");
  assert.ok(seasonMaye > 0.34 && seasonMaye < 0.46, `season Maye ${seasonMaye}`);
  const mayeMean = teamOf(board, MAYE).espnProj + teamOf(board, MAYE).espnBias;
  const easyMean = teamOf(board, EASY).espnProj + teamOf(board, EASY).espnBias;
  const espnGap = easyMean - mayeMean;
  // Weekly noise is about 25 points, so a 15-point projection edge is not an 80% lock.
  // 80% needs about 0.84 combined standard deviations. Anything smaller only has to pick the right side.
  const noise = Math.hypot(teamOf(board, MAYE).espnSd, teamOf(board, EASY).espnSd);
  const z80 = 0.8416212335729143;
  if (espnGap > z80 * noise) assert.ok(espnMaye < 0.2, `espn Maye ${espnMaye} gap ${espnGap}`);
  else if (espnGap < -z80 * noise) assert.ok(espnMaye > 0.8, `espn Maye ${espnMaye} gap ${espnGap}`);
  else if (espnGap > 0) assert.ok(espnMaye < 0.5, `espn Maye ${espnMaye} gap ${espnGap}`);
  else if (espnGap < 0) assert.ok(espnMaye > 0.5, `espn Maye ${espnMaye} gap ${espnGap}`);
  else assert.ok(Math.abs(espnMaye - 0.5) < 1e-6, `espn Maye ${espnMaye} gap ${espnGap}`);

  const sheet = scenarioSheet(board, { n: 8000, seed: 7 });
  assert.ok(sheet);
  assert.equal(sheet.leaderId, CHEWY);
  assert.equal(sheet.opponentId, SANDUSKY);
  assert.equal(sheet.rivalId, EASY);
  assert.equal(sheet.spoilerId, MAYE);
  assert.equal(sheet.playoffOddsLabel, "79%");
  assert.ok(sheet.playoffOdds > 0.75 && sheet.playoffOdds < 0.85);
  assert.equal(sheet.seasonIfLossLabel, "39.8%");
  assert.equal(sheet.espnIfLossLabel, formatPct(sheet.espnIfLoss, 1));
  assert.ok(Math.abs(sheet.seasonIfLoss - seasonMaye) < 0.06);
  assert.ok(Math.abs(sheet.espnIfLoss - espnMaye) < 0.06);
  assert.ok(sheet.seasonIfWin > 0.99);
  assert.ok(sheet.espnIfWin > 0.99);
  assert.match(sheet.seeding, /only move the seeds/i);
  assert.match(sheet.seeding, /Bibi's Boys at Smert Fellas/);
  assert.match(sheet.seeding, /Dimes McSorley at All Heart/);
  assert.match(sheet.seeding, /Kabul FC at Jahmyr I Go Again/);

  assert.equal(sheet.cells.length, 4);
  const [bothSpoil, bothWin, lossSpoil, lossRival] = sheet.cells;
  assert.deepEqual(
    sheet.cells.map((cell) => [cell.leaderWins, cell.spoilerWins]),
    [
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ],
  );

  const row = (cell: (typeof sheet.cells)[number], id: number) => cell.rows.find((item) => item.id === id)!;
  assert.match(bothSpoil.roast, /clinches/i);
  assert.match(bothSpoil.roast, /7-7 and out/);
  assert.equal(row(bothSpoil, CHEWY).standing, "in");
  assert.equal(row(bothSpoil, CHEWY).record, "8-6");
  assert.equal(row(bothSpoil, EASY).standing, "out");
  assert.equal(row(bothSpoil, EASY).record, "7-7");
  assert.equal(row(bothSpoil, MAYE).standing, "out");
  assert.equal(row(bothSpoil, MAYE).record, "5-9");

  assert.match(bothWin.roast, /clinches/i);
  assert.match(bothWin.roast, /leads the league in points for/);
  assert.match(bothWin.roast, /fighting on points for the last spot/);
  assert.equal(row(bothWin, CHEWY).standing, "in");
  assert.equal(row(bothWin, CHEWY).record, "8-6");
  assert.equal(row(bothWin, EASY).standing, "live");
  assert.equal(row(bothWin, EASY).record, "8-6");
  assert.ok(row(bothWin, EASY).detail.includes("111.64"));
  assert.equal(row(bothWin, MAYE).standing, "out");
  assert.equal(row(bothWin, MAYE).record, "4-10");

  assert.match(lossSpoil.roast, /7-7 on the points tiebreak/);
  assert.match(lossSpoil.roast, /99\.98%/);
  assert.match(lossSpoil.roast, /111\.64 behind/);
  assert.match(lossSpoil.roast, /4-9/);
  assert.match(lossSpoil.roast, /favor/);
  assert.match(lossSpoil.roast, /Maye i give you a blowj0b/);
  assert.equal(row(lossSpoil, CHEWY).standing, "in");
  assert.equal(row(lossSpoil, CHEWY).record, "7-7");
  assert.equal(row(lossSpoil, CHEWY).seedLabel, "4th seed");
  assert.equal(row(lossSpoil, EASY).standing, "out");
  assert.equal(row(lossSpoil, MAYE).standing, "out");
  assert.equal(row(lossSpoil, MAYE).record, "5-9");

  assert.match(lossRival.roast, /is out/);
  assert.match(lossRival.roast, /8-6 and in/);
  assert.equal(row(lossRival, CHEWY).standing, "out");
  assert.equal(row(lossRival, CHEWY).record, "7-7");
  assert.equal(row(lossRival, EASY).standing, "in");
  assert.equal(row(lossRival, EASY).record, "8-6");
  assert.match(row(lossRival, EASY).seedLabel ?? "", /3rd or 4th seed/);
  assert.equal(row(lossRival, MAYE).standing, "out");
  assert.match(row(lossRival, CHEWY).detail, /at least 4 teams finish with more wins/i);

  const description = scenarioDescription(board);
  assert.match(description, /Week 14/);
  assert.match(description, /scored more points/);
  assert.match(description, /Who is already in, who is sweating, and who is done/);
  assert.doesNotMatch(description, /Those two games decide who is in/);
  assert.doesNotMatch(description, /Pick each winner/);
  const texts = [description, sheet.seeding, ...sheet.cells.flatMap((cell) => [cell.title, cell.roast, ...cell.rows.flatMap((item) => [item.detail, item.name])])];
  for (const text of texts) {
    assert.equal(hasOtherRawName(text), false, text);
    assert.doesNotMatch(text, /Gerrit/);
  }
  assert.ok(standingsOrder(board)[0].id === BIBI);

  const knocked = simulateField(board, {
    model: "season",
    n: 200,
    seed: 2,
    forced: board.games.map((game) => {
      if (game.homeId === CHEWY || game.awayId === CHEWY) return SANDUSKY;
      if (game.homeId === EASY || game.awayId === EASY) return EASY;
      return null;
    }),
  });
  assert.equal(knocked.teams.find((item) => item.id === CHEWY)?.playoffOdds, 0);
});

test("every team gets a plain card, ordered by how close the week still is", () => {
  const board = setup();
  if (board.games.length === 0) {
    const plain = plainScenarios(board, { n: 200, seed: 7 });
    const order = standingsOrder(board);
    assert.deepEqual(
      plain.cards.map((card) => card.id),
      order.slice(0, board.playoffSpots).map((row) => row.id),
    );
    assert.deepEqual(
      plain.done.map((card) => card.id),
      order.slice(board.playoffSpots).map((row) => row.id),
    );
    assert.deepEqual(plain.sweatingNames, []);
    for (const card of plain.cards) {
      assert.equal(card.group, "in");
      assert.equal(card.headline, "Already in");
      assert.equal(card.chance, 1);
    }
    for (const card of plain.done) {
      assert.equal(card.group, "done");
      assert.equal(card.headline, "Done");
      assert.equal(card.chance, 0);
    }
    const texts = [
      scenarioDescription(board),
      ...plain.cards.flatMap((item) => [item.headline, item.roast, item.name, ...item.checklist]),
      ...plain.done.flatMap((item) => [item.headline, item.roast, item.name, ...item.checklist]),
    ];
    for (const text of texts) {
      assert.equal(hasOtherRawName(text), false, text);
      assert.doesNotMatch(text, /Gerrit/);
    }
    return;
  }
  const plain = plainScenarios(board, { n: 8000, seed: 7 });
  assert.deepEqual(
    plain.cards.map((card) => card.id),
    [EASY, CHEWY, DIMES, JAHMYR, BIBI],
  );
  assert.deepEqual(plain.inNames, ["Bibi's Boys", "Jahmyr I Go Again"]);
  assert.deepEqual(plain.sweatingNames, ["Easy Peasy Lemon Squeezy", "Chewy's Warriors", "Dimes McSorley"]);
  assert.deepEqual(plain.doneNames, ["Sandusky's Soldiers", "All Heart", "Kabul FC", "Smert Fellas", "Maye i give you a blowj0b"]);

  const card = (id: number) => [...plain.cards, ...plain.done].find((item) => item.id === id)!;
  const bibi = card(BIBI);
  assert.equal(bibi.headline, "Already in");
  assert.equal(bibi.chanceLabel, "100%");
  assert.match(bibi.checklist.join(" "), /cannot knock them out/);
  assert.match(bibi.checklist.join(" "), /Jahmyr I Go Again/);

  const jahmyr = card(JAHMYR);
  assert.equal(jahmyr.headline, "All but in");
  assert.equal(jahmyr.chanceLabel, "99%");
  assert.match(jahmyr.checklist.join(" "), /Beat Kabul FC/);
  assert.match(jahmyr.roast, /second-most points/);

  const dimes = card(DIMES);
  assert.equal(dimes.headline, "In if they win");
  assert.equal(dimes.chanceLabel, "80%");
  assert.match(dimes.checklist.join(" "), /Beat All Heart\. That locks up a playoff spot/);
  assert.match(dimes.checklist.join(" "), /Chewy's Warriors or Easy Peasy Lemon Squeezy to lose/);

  const chewy = card(CHEWY);
  assert.equal(chewy.headline, "In if they win");
  assert.equal(chewy.chanceLabel, "79%");
  assert.equal(chewy.record, "7-6");
  assert.match(chewy.checklist.join(" "), /Beat Sandusky's Soldiers\. That locks up a playoff spot/);
  assert.match(chewy.checklist.join(" "), /Maye i give you a blowj0b to beat Easy Peasy Lemon Squeezy/);
  assert.match(chewy.checklist.join(" "), /win the points tiebreaker/);
  assert.match(chewy.checklist.join(" "), /they're out/);
  assert.match(chewy.roast, /4-9/);
  assert.match(chewy.roast, /favor/);
  assert.match(chewy.roast, /Maye i give you a blowj0b/);

  const easy = card(EASY);
  assert.equal(easy.headline, "Needs a win and some help");
  assert.equal(easy.chanceLabel, "42%");
  assert.match(easy.checklist.join(" "), /Beat Maye i give you a blowj0b\. A loss ends it/);
  assert.match(easy.checklist.join(" "), /Chewy's Warriors or Dimes McSorley to lose/);
  assert.match(easy.checklist.join(" "), /One of those is enough/);
  assert.match(easy.checklist.join(" "), /almost certainly out/);

  for (const id of [SANDUSKY, ALL_HEART, KABUL, SMERT, MAYE]) {
    const row = card(id);
    assert.equal(row.group, "done");
    assert.equal(row.chanceLabel, "0%");
    assert.equal(row.headline, "Done");
  }
  assert.match(card(MAYE).roast, /knock Easy Peasy Lemon Squeezy off the board/);
  assert.match(card(KABUL).roast, /fewest points/);

  const texts = [
    scenarioDescription(board),
    ...plain.cards.flatMap((item) => [item.headline, item.roast, item.name, ...item.checklist]),
    ...plain.done.flatMap((item) => [item.headline, item.roast, item.name, ...item.checklist]),
  ];
  for (const text of texts) {
    assert.equal(hasOtherRawName(text), false, text);
    assert.doesNotMatch(text, /Gerrit/);
    assert.doesNotMatch(text, /\bPF\b|tiebreak sim|ESPN|seed 7|standard deviation/i);
  }
});
