import assert from "node:assert/strict";
import { test } from "node:test";
import { STANDINGS, team, type Game } from "./league.ts";
import { buildBracket, chewyReport, keyStarter, openingStory, type PlayoffGame } from "./playoff-bracket.ts";

const opening = [[1, 4], [2, 3], [5, 6], [7, 8], [9, 10]];
const id = (seed: number) => STANDINGS.find((t) => t.seed === seed)!.id;
const games: PlayoffGame[] = opening.map(([a, b]) => ({
  homeTeamId: id(a), awayTeamId: id(b), homeSeed: a, awaySeed: b,
  matchupPeriod: 15, scoringPeriods: [15, 16],
  homeCurrentPoints: 0, awayCurrentPoints: 31.3, homeProjected: 116.39, awayProjected: 116.99,
  status: "in-progress", winner: "UNDECIDED",
}));

test("seed order and weekly scores survive a shuffled slate, real zero and missing projections", () => {
  const bracket = buildBracket({ week15: [...games].reverse().map((g) => ({ ...g, homeProjected: null })) }, []);
  assert.deepEqual([...bracket.semis, ...bracket.ladder].map((g) => g.sides.map((s) => s.team.seed)), opening);
  assert.deepEqual(bracket.semis[0].sides.map((s) => s.points), [0, 31.3]);
  assert.equal(bracket.semis[0].sides[0].projected, undefined);
  assert.equal(bracket.semis[0].sides[0].team.name, "Bibi's Boys X KASE Capital");
  assert.equal(bracket.ladder[2].sides[0].team.name, "Maye i give you a blowj0b");
  assert.equal(bracket.ladder[1].sides[1].team.name, "Kabul FC");
  assert.deepEqual(bracket.finalists, [undefined, undefined]);
  assert.deepEqual(bracket.scoringPeriods, [15, 16]);
});

test("an undecided first leg, a missing game and a projection cannot fill a final slot", () => {
  const bracket = buildBracket({ week15: [{ ...games[0], status: "final" }] }, []);
  assert.deepEqual(bracket.finalists, [undefined, undefined]);
  assert.equal(bracket.semis[1].sides[0].points, undefined);
  assert.equal(bracket.semis[1].state, "projected");
  assert.equal(bracket.championship, undefined);
});

test("advance each official winner independently, including an ESPN tiebreak", () => {
  const bracket = buildBracket({ week15: [{ ...games[0], status: "final", winner: "AWAY", awayCurrentPoints: 0 }] }, []);
  assert.deepEqual(bracket.finalists.map((t) => t?.id), [id(4), undefined]);
  assert.deepEqual(bracket.thirdPlaceTeams.map((t) => t?.id), [id(1), undefined]);
});

test("completed semifinals populate the title game and third place with the correct side's scores", () => {
  const completed: Game[] = games.slice(0, 2).map((g) => ({
    week: 15, home: { teamId: g.homeTeamId, score: 200 }, away: { teamId: g.awayTeamId, score: 210 },
    winnerId: g.awayTeamId, margin: 10,
  }));
  const week16 = [
    { ...games[0], matchupPeriod: 16, homeTeamId: id(3), awayTeamId: id(4), status: "final", winner: "AWAY" },
    { ...games[1], matchupPeriod: 16, homeTeamId: id(1), awayTeamId: id(2) },
    { ...games[2], matchupPeriod: 16, homeTeamId: id(5), awayTeamId: id(8) },
  ];
  const bracket = buildBracket({ week15: games, week16 }, completed);
  assert.deepEqual(bracket.finalists.map((t) => t?.seed), [4, 3]);
  assert.equal(bracket.semis[0].sides[1].points, 210);
  assert.equal(bracket.championship?.winner?.seed, 4);
  assert.equal(bracket.championship?.sides[0].points, 31.3);
  assert.deepEqual(bracket.thirdPlace?.sides.map((s) => s.team.seed), [1, 2]);
  assert.deepEqual(bracket.nextLadder[0].sides.map((s) => s.team.seed), [5, 8]);
});

test("a second NFL week in matchup period 15 is not the championship", () => {
  const week16 = games.map((g) => ({ ...g, status: "final", winner: "HOME", homeCurrentPoints: 214 }));
  const bracket = buildBracket({ week15: games, week16 }, []);
  assert.deepEqual(bracket.finalists.map((t) => t?.seed), [1, 2]);
  assert.equal(bracket.championship, undefined);
  assert.equal(bracket.semis[0].sides[0].points, 214);
  assert.deepEqual(bracket.nextLadder.map((g) => g.sides.map((s) => s.team.seed)), [[5, 7], [6, 9], [8, 10]]);
});

test("a future leg cannot erase a live score or advance a weekly archive leader", () => {
  const week16 = games.map((g) => ({ ...g, status: "not-started", awayCurrentPoints: 0 }));
  const archived = { week: 15, home: { teamId: id(1), score: 80 }, away: { teamId: id(4), score: 90 }, winnerId: id(4), margin: 10 };
  const bracket = buildBracket({ week15: games, week16 }, [archived]);
  assert.equal(bracket.semis[1].state, "live");
  assert.equal(bracket.semis[1].sides[1].points, 31.3);
  assert.equal(bracket.finalists[0], undefined);
  assert.equal(buildBracket({ week15: games }, [archived]).finalists[0], undefined);
});

test("NFL-keyed refreshes keep rematches in the semis and advance upset winners up the ladder", () => {
  const week16 = games.map((g) => ({ ...g, matchupPeriod: undefined, status: "final", winner: "AWAY" }));
  const week17 = [[7, 9], [5, 10], [6, 8], [3, 4], [2, 1]].map(([a, b]) => ({
    homeTeamId: id(a), awayTeamId: id(b), homeCurrentPoints: 79, awayCurrentPoints: 88, winner: "AWAY",
  }));
  const bracket = buildBracket({ week15: games, week16, week17 }, []);
  assert.equal(bracket.championship?.winner?.seed, 4);
  assert.equal(bracket.thirdPlace?.winner?.seed, 1);
  assert.deepEqual(bracket.nextLadder.map((g) => g.sides.map((s) => s.team.seed)), [[6, 8], [5, 10], [7, 9]]);
  assert.equal(bracket.nextLadder[2].winner?.seed, 9);
  const partial = buildBracket({ week15: games, week17: [week17[0]] }, []);
  assert.equal(partial.nextLadder[0].rung, 2);
});

test("spotlights use actual starter production, otherwise the largest available projection", () => {
  const players = team(1).roster.starters.slice(0, 2).map((p, i) => ({ ...p, score: 0, projection: 20 - i }));
  assert.equal(keyStarter(players)?.player, players[0]);
  players[1].score = 7;
  assert.deepEqual(keyStarter(players), { player: players[1], value: 7, label: "pts" });
  assert.equal(keyStarter([]), undefined);
});

test("opening stories use regular-season numbers, not live margins or stale weekly copy", () => {
  const { semis, ladder } = buildBracket({ week15: games }, []);
  assert.match(openingStory(semis[0]), /7-7.*Chewy.*31\.68/);
  const roast = chewyReport(semis);
  assert.ok(roast);
  assert.match(roast, /2024.*2025.*1,870\.66/);
  assert.match(openingStory(semis[1]), /99\.84.*75\.88/);
  assert.match(openingStory(ladder[0]), /0\.64/);
  assert.match(openingStory(ladder[1]), /0-2/);
  assert.match(openingStory(ladder[2]), /2 titles/);
});
