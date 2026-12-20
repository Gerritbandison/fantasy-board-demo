import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, LEAGUE, TEAMS } from "./league.ts";
import { allPlay, H2H, luck } from "./stats.ts";

test("all-play uses every week on the record, including the current week", () => {
  for (const entry of TEAMS) {
    const row = allPlay(entry.id);
    const games = entry.weekly.reduce((n, week) => n + TEAMS.filter((other) =>
      other !== entry && other.weekly.some((w) => w.week === week.week)).length, 0);
    assert.equal(row.wins + row.losses + row.ties, games, `team ${entry.id}`);
    const rate = games ? (row.wins + row.ties / 2) / games : 0;
    assert.ok(Math.abs(row.expectedWins - rate * entry.weekly.length) < 1e-9);
    assert.ok(Math.abs(luck(entry.id).winsOverExpected - (entry.wins - row.expectedWins)) < 1e-9);
  }
});

test("a current week joins the record book once it is final", () => {
  const played = new Set(GAMES.map((game) => game.week));
  for (const entry of TEAMS) {
    for (const week of entry.weekly.filter((w) => !w.provisional)) assert.ok(played.has(week.week), `week ${week.week} missing from the record book`);
  }
  const currentInBook = GAMES.some((game) => game.week === LEAGUE.week);
  if (LEAGUE.provisionalLabel == null) {
    assert.equal(currentInBook, true);
  } else {
    assert.ok(LEAGUE.provisionalLabel.length > 0);
    assert.equal(currentInBook, false);
  }
});

test("both sides of the matrix show the same latest meeting, regardless of score order", () => {
  for (const g of GAMES) {
    const home = H2H.get(`${g.home.teamId}-${g.away.teamId}`)!;
    const away = H2H.get(`${g.away.teamId}-${g.home.teamId}`)!;
    assert.ok(home.week >= g.week);
    assert.equal(home.week, away.week);
    assert.equal(home.score, away.oppScore);
    if (home.week === g.week) assert.equal(home.score, g.home.score);
  }
});
