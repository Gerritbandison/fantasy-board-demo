import assert from "node:assert/strict";
import { test } from "node:test";
import { gamesForWeek, matchupState, projectionActual, recordBookLabel, scoredGame, selectScoreboard, weekSummary, type WeekGame } from "./week-state.ts";
import { LEAGUE, MATCHUPS, recordBook, team } from "./league.ts";

test("matchup headers distinguish the bottom rung, consolation and winners bracket", () => {
  for (const m of MATCHUPS.filter((m) => m.period === 15)) {
    const topSeed = Math.min(team(m.homeId).seed, team(m.awayId).seed);
    const title = topSeed === 9 ? "Toilet Bowl" : topSeed > 4 ? "Consolation" : "Semifinals";
    assert.equal(m.roundLabel, `${title} · NFL Weeks 15–16`);
  }
});

const finalWeek8: WeekGame = {
  homeTeamId: 1,
  awayTeamId: 2,
  status: "final",
  winner: "HOME",
  homeCurrentPoints: 10,
  awayCurrentPoints: 5,
  homeProjected: 11,
  awayProjected: 9,
};

test("current week is schedule.weekN and does not fall back to week8", () => {
  const schedule = {
    week8: [finalWeek8],
    week9: [{ homeTeamId: 3, awayTeamId: 4, homeProjected: 100, awayProjected: 90 }],
  };
  const board = selectScoreboard(schedule, 9);
  assert.equal(board.currentWeek, 9);
  assert.equal(board.current?.[0].homeTeamId, 3);
  assert.equal(board.next, null);
  assert.equal(gamesForWeek(schedule, 9)?.[0].awayTeamId, 4);
});

test("a missing current-week key is empty even when week8 is still on the file", () => {
  const board = selectScoreboard({ week8: [finalWeek8] }, 9);
  assert.equal(board.current, null);
});

test("next week pairings prefer the schedule key over the extra list", () => {
  const schedule = {
    week8: [finalWeek8],
    week9: [{ homeTeamId: 7, awayTeamId: 6, homeProjected: 133, awayProjected: 116.7 }],
  };
  const board = selectScoreboard(schedule, 8, [{ week: 9, games: [{ homeTeamId: 1, awayTeamId: 2, homeProjected: 1, awayProjected: 2 }] }]);
  assert.equal(board.next?.[0].homeTeamId, 7);
  assert.equal(board.next?.[0].awayProjected, 116.7);
});

test("next week pairings come from the extra list when the schedule has no key", () => {
  const board = selectScoreboard({ week8: [finalWeek8] }, 8, [
    { week: 9, games: [{ homeTeamId: 7, awayTeamId: 6, homeProjected: 133, awayProjected: 116.7 }] },
  ]);
  assert.equal(board.nextWeek, 9);
  assert.equal(board.next?.[0].awayTeamId, 6);
  assert.equal(matchupState(board.next![0]), "projected");
});

test("an empty next-week schedule key does not borrow extra pairings", () => {
  const board = selectScoreboard({ week8: [finalWeek8], week9: [] }, 8, [
    { week: 9, games: [{ homeTeamId: 7, awayTeamId: 6, homeProjected: 133, awayProjected: 116.7 }] },
  ]);
  assert.deepEqual(board.next, []);
});

test("matchup state is projected, live, or final from the row", () => {
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, winner: "HOME" }), "final");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, winner: "away" }), "final");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, status: "final" }), "final");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, status: "in-progress", homeCurrentPoints: 0, awayCurrentPoints: 0 }), "live");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, status: "live" }), "live");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, homeCurrentPoints: 1, awayCurrentPoints: 0 }), "live");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, homeProjected: 10, awayProjected: 9 }), "projected");
  assert.equal(matchupState({ homeTeamId: 1, awayTeamId: 2, winner: "UNDECIDED", homeCurrentPoints: 0, awayCurrentPoints: 0 }), "projected");
});

test("record book label uses the weeks present on the finals", () => {
  assert.equal(recordBookLabel([1, 2, 3, 4, 5, 6, 7, 8]), "Weeks 1–8");
  assert.equal(recordBookLabel([1, 2, 3, 4, 5, 6, 7]), "Weeks 1–7");
  assert.equal(recordBookLabel([8]), "Week 8");
  assert.equal(recordBookLabel([]), "No finals yet");
});

test("projection gap is actual minus projected and skips a side that has no actual", () => {
  const rows = projectionActual([
    {
      homeTeamId: 7,
      awayTeamId: 8,
      homeProjected: 128.52,
      awayProjected: 121.66,
      homeCurrentPoints: 179.26,
      awayCurrentPoints: 89.36,
    },
    { homeTeamId: 1, awayTeamId: 2, homeProjected: 100, awayProjected: 90 },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].homeDelta, 50.74);
  assert.equal(rows[0].awayDelta, -32.3);
});

const scheduled = {
  homeTeamId: 5, awayTeamId: 6, status: "not-started", winner: "UNDECIDED",
  homeCurrentPoints: 0, awayCurrentPoints: 0, homeProjected: 112.28, awayProjected: 108.65,
};

test("pregame zeroes are placeholders; a live zero or a negative score is real, missing is not", () => {
  const active = { ...scheduled, status: "in-progress", homeCurrentPoints: -1.4, homeScore: 0, awayScore: 0 };
  assert.equal(scoredGame(scheduled).home.points, undefined);
  assert.equal(scoredGame(active).home.points, -1.4);
  assert.equal(scoredGame(active).away.points, 0);
  assert.equal(scoredGame({ ...active, awayCurrentPoints: null }).away.points, undefined);
  assert.equal(matchupState({ ...active, status: undefined }), "live");
  assert.deepEqual(projectionActual([scheduled, { ...active, awayCurrentPoints: null }]), []);
  assert.equal(projectionActual([active])[0].awayDelta, -108.65);
});

test("summary distinguishes scheduled, mixed live, final and missing slates", () => {
  const summary = (games: WeekGame[]) => weekSummary(selectScoreboard({ week8: games }, 8));
  assert.deepEqual(summary([scheduled]), { statusLabel: "Week 8 scheduled", live: false, roundLabel: undefined });
  assert.equal(summary([scheduled, { ...finalWeek8, status: "in-progress", winner: "UNDECIDED" }]).live, true);
  assert.equal(summary([finalWeek8]).statusLabel, "Week 8 final");
  assert.equal(summary([]).statusLabel, "Week 8 not posted");
  assert.equal(LEAGUE.live, MATCHUPS.some((game) => game.state === "live"));
  assert.ok(LEAGUE.statusLabel.includes(`Week ${LEAGUE.week}`));
});

test("the second NFL leg updates the same series, never a second fixture or a two-week projection", () => {
  const first = { ...scheduled, status: "in-progress", homeCurrentPoints: 108.26, awayCurrentPoints: 96.2, matchupPeriod: 15, scoringPeriods: [15, 16] };
  const second = { ...first, homeCurrentPoints: 141.6, awayCurrentPoints: 135.4, matchupPeriod: undefined };
  const title = { ...scheduled, homeTeamId: 2, awayTeamId: 4, matchupPeriod: 16, scoringPeriods: [17] };
  const nflKeys = { week15: [first], week16: [second], week17: [title] };
  const board = selectScoreboard(nflKeys, 15);
  assert.equal(board.current?.[0].homeCurrentPoints, 141.6);
  assert.equal(board.next, null);
  assert.deepEqual(projectionActual(board.current!), []);
  assert.equal(weekSummary(selectScoreboard(nflKeys, 16)).roundLabel, "Semifinals · NFL Weeks 15–16");
  assert.equal(weekSummary(selectScoreboard(nflKeys, 17)).roundLabel, "Championship · NFL Week 17");
  assert.equal(weekSummary(selectScoreboard({ week15: [first], week16: [title] }, 16)).roundLabel, "Championship · NFL Week 17");
  const continuing = selectScoreboard({ week15: [first] }, 16);
  assert.equal(continuing.current?.[0].homeCurrentPoints, 108.26);
  assert.equal(weekSummary(continuing).roundLabel, "Semifinals · NFL Weeks 15–16");
  assert.equal(matchupState({ ...first, status: "final", winner: undefined }), "live");
  assert.equal(scoredGame({ ...first, homeCurrentPoints: null, homeTotalPoints: 0 }).home.points, undefined);
  assert.equal(scoredGame({ ...title, status: "final", winner: "HOME", homeCurrentPoints: null, homeTotalPoints: 122 }).home.points, 122);
  const archive = [{ week: 15, homeTeamId: 5, awayTeamId: 6, winnerTeamId: 5, homeScore: 108.26, awayScore: 96.2, margin: 12.06 }];
  assert.deepEqual(recordBook(archive, continuing, false), []);
  const settled = selectScoreboard({ week15: [first], week16: [{ ...second, winner: "HOME" }] }, 16);
  assert.deepEqual(recordBook(archive, settled, true).map((g) => g.home.score), [141.6]);
});

test("a partial archive fills each final once, with no invented scores or provisional results", () => {
  const archived = { week: 8, homeTeamId: 2, awayTeamId: 1, homeScore: 5, awayScore: 10, winnerTeamId: 1, margin: 5 };
  const decided = { ...scheduled, status: "final", winner: "AWAY", awayCurrentPoints: 102.4 };
  const missing = { ...decided, homeTeamId: 3, awayTeamId: 4, homeCurrentPoints: null };
  const board = selectScoreboard({ week8: [finalWeek8, decided, missing] }, 8);
  assert.deepEqual(recordBook([archived], board, false), []);
  const games = recordBook([archived], board, true);
  assert.deepEqual(games.map((game) => game.winnerId), [1, 6]);
  assert.equal(games[1].home.score, 0);
});
