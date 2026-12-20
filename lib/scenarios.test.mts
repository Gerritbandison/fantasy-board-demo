import assert from "node:assert/strict";
import { test } from "node:test";
import { LEAGUE, team } from "./league.ts";
import { plainScenarios, simulateField, standingsOrder, teamBriefs, winsFate, type ScenarioSetup } from "./scenario-sim.ts";
import { scenarioSetup } from "./scenarios.ts";

test("scenario inputs stop at the last completed regular season week", () => {
  const board = scenarioSetup();
  assert.equal(board.season, LEAGUE.season);
  assert.ok(board.throughWeek <= board.regularSeasonWeeks);
  for (const row of board.teams) {
    const source = team(row.id);
    assert.equal(row.name, source.name);
    const weeks = source.weekly.filter((w) => w.week <= board.throughWeek && !w.provisional);
    assert.deepEqual(row.scores, weeks.map((w) => w.pf));
    assert.ok(Math.abs(row.pf - row.scores.reduce((sum, n) => sum + n, 0)) < 0.02);
  }
  if (board.scenarioWeek > board.regularSeasonWeeks) assert.deepEqual(board.games, []);
});

test("settled fields separate qualifiers and eliminated teams in standings order", () => {
  const board = { ...scenarioSetup(), games: [] };
  const order = standingsOrder(board);
  const briefs = teamBriefs(board);
  const plain = plainScenarios(board);
  assert.deepEqual(plain.sweatingNames, []);
  assert.equal(plain.cards.length, board.playoffSpots);
  const cards = [...plain.cards, ...plain.done];
  assert.equal(cards.length, order.length);
  order.forEach((row, index) => {
    const qualified = index < board.playoffSpots;
    assert.equal(briefs.find((brief) => brief.id === row.id)?.fate, qualified ? "clinched" : "eliminated");
    assert.equal(cards[index].id, row.id);
    assert.equal(cards[index].group, qualified ? "in" : "done");
    assert.equal(cards[index].chance, qualified ? 1 : 0);
  });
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
