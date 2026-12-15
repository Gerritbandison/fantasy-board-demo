import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, LEAGUE, TEAMS, team } from "./league.ts";
import { hasOtherRawName } from "./names.ts";
import {
  buildLuck,
  formatSigned,
  luckRoast,
  type RoastFacts,
  type WeekScore,
} from "./luck.ts";
import { seasonLuckReport } from "./luck-report.ts";

function line(
  week: number,
  teamId: number,
  score: number,
  opponentId: number,
  opponentScore: number,
  result: WeekScore["result"],
): WeekScore {
  return { week, teamId, score, opponentId, opponentScore, result };
}

/** Four teams, two weeks. Hand-checked expected wins and one self-schedule skip. */
function fixture(): WeekScore[] {
  return [
    line(1, 1, 100, 2, 50, "W"),
    line(1, 2, 50, 1, 100, "L"),
    line(1, 3, 80, 4, 40, "W"),
    line(1, 4, 40, 3, 80, "L"),
    line(2, 1, 10, 3, 90, "L"),
    line(2, 3, 90, 1, 10, "W"),
    line(2, 2, 70, 4, 60, "W"),
    line(2, 4, 60, 2, 70, "L"),
  ];
}

function roast(over: Partial<RoastFacts> = {}): RoastFacts {
  return {
    seed: 1,
    wins: 8,
    losses: 5,
    ties: 0,
    expectedWins: 5.11,
    luck: 2.89,
    belowMedianWins: 4,
    aboveMedianLosses: 0,
    closeWins: 0,
    closeLosses: 0,
    closeTies: 0,
    scheduleDelta: 3.78,
    averageScheduleWins: 4.22,
    scheduleSamples: 9,
    ...over,
  };
}

test("expected wins give half a win for a tied score and sum to half the league", () => {
  const lines = [line(1, 1, 10, 2, 10, "T"), line(1, 2, 10, 1, 10, "T"), line(1, 3, 0, 1, 10, "L")];
  const built = buildLuck(lines);
  const byId = new Map(built.teams.map((row) => [row.teamId, row]));
  assert.ok(Math.abs(byId.get(1)!.expectedWins - 0.75) < 1e-9);
  assert.ok(Math.abs(byId.get(2)!.expectedWins - 0.75) < 1e-9);
  assert.ok(Math.abs(byId.get(3)!.expectedWins - 0) < 1e-9);
  assert.equal(byId.get(1)!.allPlayWins, 1);
  assert.equal(byId.get(1)!.allPlayTies, 1);
  assert.equal(byId.get(3)!.allPlayLosses, 2);
  const expected = built.teams.reduce((sum, row) => sum + row.expectedWins, 0);
  assert.ok(Math.abs(expected - 1.5) < 1e-9);
});

test("luck is actual wins minus expected wins from the weekly score rank", () => {
  const built = buildLuck(fixture());
  const byId = new Map(built.teams.map((row) => [row.teamId, row]));
  const first = byId.get(1)!;
  assert.equal(first.wins, 1);
  assert.equal(first.losses, 1);
  assert.ok(Math.abs(first.expectedWins - 1) < 1e-9);
  assert.ok(Math.abs(first.luck - 0) < 1e-9);
  const third = byId.get(3)!;
  assert.equal(third.wins, 2);
  assert.ok(Math.abs(third.expectedWins - 5 / 3) < 1e-9);
  assert.ok(Math.abs(third.luck - (2 - 5 / 3)) < 1e-9);
  assert.equal(built.teams[0].teamId, 3);
  assert.equal(built.teams[0].rank, 1);
  assert.equal(built.teams.at(-1)!.teamId, 4);
});

test("all-play counts every other score each week", () => {
  const built = buildLuck(fixture());
  const third = built.teams.find((row) => row.teamId === 3)!;
  assert.equal(third.allPlayWins, 5);
  assert.equal(third.allPlayLosses, 1);
  assert.equal(third.allPlayTies, 0);
  assert.equal(third.allPlayWins + third.allPlayLosses + third.allPlayTies, 6);
});

test("a schedule replay skips the week the other team played you", () => {
  const built = buildLuck(fixture());
  const first = built.teams.find((row) => row.teamId === 1)!;
  const onSecond = first.schedules.find((row) => row.teamId === 2)!;
  assert.deepEqual(
    { wins: onSecond.wins, losses: onSecond.losses, ties: onSecond.ties, games: onSecond.games },
    { wins: 0, losses: 1, ties: 0, games: 1 },
  );
  const onFourth = first.schedules.find((row) => row.teamId === 4)!;
  assert.equal(onFourth.wins, 1);
  assert.equal(onFourth.losses, 1);
  assert.equal(onFourth.games, 2);
  assert.ok(Math.abs(first.schedule.averageWins - 2 / 3) < 1e-9);
  assert.equal(first.schedule.best?.teamId, 3);
  assert.equal(first.schedule.worst?.teamId, 2);
});

test("median wins, median losses, and close games use a strict under-five margin", () => {
  const lines = [
    line(1, 1, 12, 2, 10, "W"),
    line(1, 2, 10, 1, 12, "L"),
    line(1, 3, 14, 4, 16, "L"),
    line(1, 4, 16, 3, 14, "W"),
    line(2, 1, 20, 2, 15, "W"),
    line(2, 2, 15, 1, 20, "L"),
    line(2, 3, 0, 4, 30, "L"),
    line(2, 4, 30, 3, 0, "W"),
  ];
  const built = buildLuck(lines);
  const winner = built.teams.find((row) => row.teamId === 1)!;
  const loser = built.teams.find((row) => row.teamId === 3)!;
  assert.equal(winner.belowMedianWins, 1);
  assert.equal(winner.closeWins, 1);
  assert.equal(loser.aboveMedianLosses, 1);
  assert.equal(loser.closeLosses, 1);
  const five = buildLuck([line(1, 1, 15, 2, 10, "W"), line(1, 2, 10, 1, 15, "L")]);
  assert.equal(five.teams.find((row) => row.teamId === 1)!.closeWins, 0);
});

test("heists, robbed weeks, and blowouts sort by the score that defines them", () => {
  const built = buildLuck(fixture());
  assert.equal(built.highlights.heists[0].winnerId, 2);
  assert.equal(built.highlights.heists[0].winnerScore, 70);
  assert.equal(built.highlights.robbed[0].loserId, 4);
  assert.equal(built.highlights.robbed[0].loserScore, 60);
  assert.equal(built.highlights.blowouts[0].margin, 80);
  assert.equal(built.highlights.blowouts[0].winnerId, 3);
});

test("a roast opens with the record and expected wins and keeps the count that earned the cut", () => {
  const lucky = luckRoast(roast());
  const other = luckRoast(roast({ seed: 2 }));
  assert.match(lucky, /^8-5 against 5\.11 expected wins\./);
  assert.match(lucky, /4/);
  assert.match(lucky, /under the weekly median/);
  assert.notEqual(lucky, other);
  assert.match(other, /under the weekly median/);

  const unlucky = luckRoast(
    roast({
      wins: 4,
      losses: 9,
      expectedWins: 6.11,
      luck: -2.11,
      belowMedianWins: 0,
      aboveMedianLosses: 4,
      scheduleDelta: -1.67,
      averageScheduleWins: 5.67,
    }),
  );
  assert.match(unlucky, /^4-9 against 6\.11 expected wins\./);
  assert.match(unlucky, /4 losses/);
  assert.match(unlucky, /above-median/);
  assert.doesNotMatch(unlucky, /under the weekly median/);

  const even = luckRoast(roast({ wins: 6, losses: 7, expectedWins: 5.94, luck: 0.06, belowMedianWins: 1, aboveMedianLosses: 1, scheduleDelta: 0.1, averageScheduleWins: 5.9 }));
  assert.match(even, /0\.06/);
  assert.match(even, /same place/);
  const cancelled = luckRoast(
    roast({ wins: 6, losses: 7, expectedWins: 5.94, luck: 0.06, belowMedianWins: 3, aboveMedianLosses: 3, scheduleDelta: 0.2, averageScheduleWins: 5.8 }),
  );
  assert.match(cancelled, /same place/);
  assert.doesNotMatch(cancelled, /ran ahead/);
  assert.equal(formatSigned(-2.105), "−2.11");
  assert.equal(formatSigned(0), "0.00");
});

test("the season report uses final weeks only and public team names", () => {
  const report = seasonLuckReport();
  const finalWeeks = [...new Set(GAMES.map((game) => game.week))].sort((a, b) => a - b);
  assert.deepEqual(report.weeks, finalWeeks);
  if (LEAGUE.provisionalLabel) assert.ok(!report.weeks.includes(LEAGUE.week));
  assert.equal(report.throughWeek, finalWeeks.at(-1));
  assert.equal(report.teams.length, TEAMS.length);

  const expected = report.teams.reduce((sum, row) => sum + row.expectedWins, 0);
  assert.ok(Math.abs(expected - (report.weeks.length * TEAMS.length) / 2) < 1e-6);
  const luck = report.teams.reduce((sum, row) => sum + row.luck, 0);
  const headToHeadTies = report.teams.reduce((sum, row) => sum + row.ties, 0);
  if (headToHeadTies === 0) assert.ok(Math.abs(luck) < 1e-6);

  for (const row of report.teams) {
    const source = team(row.teamId);
    const played = source.weekly.filter((week) => finalWeeks.includes(week.week) && !week.provisional);
    assert.equal(row.wins, played.filter((week) => week.result === "W").length);
    assert.equal(row.name, source.name);
    assert.equal(hasOtherRawName(row.name), false);
    assert.equal(hasOtherRawName(row.roast), false);
    assert.match(row.roast, new RegExp(`${row.wins}-${row.losses}`));
    assert.match(row.roast, new RegExp(row.expectedWins.toFixed(2)));
  }

  const maye = report.teams.find((row) => row.teamId === 7);
  assert.equal(maye?.name, "Maye i give you a blowj0b");
  assert.equal(report.teams[0].luck >= report.teams.at(-1)!.luck, true);
  assert.equal(report.draft.available, true);
  assert.equal(report.waivers.available, false);

  assert.equal(report.stories.length, TEAMS.length);
  assert.deepEqual(
    report.stories.map((row) => row.rank),
    report.stories.map((_, index) => index + 1),
  );
  assert.deepEqual(
    [...report.stories.map((row) => row.teamId)].sort((a, b) => a - b),
    TEAMS.map((entry) => entry.id).sort((a, b) => a - b),
  );
  const story = report.stories.find((row) => row.teamId === 7);
  assert.equal(story?.rank, 10);
  assert.match(story?.paragraphs.join(" ") ?? "", /A\.J\. Brown/);
  assert.match(story?.paragraphs.join(" ") ?? "", /Jadarian Price/);
  assert.match(story?.paragraphs.join(" ") ?? "", /Drake Maye/);
  assert.match(story?.paragraphs.join(" ") ?? "", /dropped on Nov 29/);
  const mayePlayed = team(7).weekly.filter((week) => finalWeeks.includes(week.week) && !week.provisional);
  const mayeRecord = `${mayePlayed.filter((week) => week.result === "W").length}-${mayePlayed.filter((week) => week.result === "L").length}`;
  assert.equal(story?.facts[0], mayeRecord);
  for (const row of report.stories) {
    assert.equal(hasOtherRawName(row.name), false);
    assert.equal(row.paragraphs.join(" ").includes("z-score"), false);
    const prose = row.paragraphs.join(" ").replaceAll("A.J. ", "AJ ").replaceAll("St. ", "St ").replaceAll("Jr. ", "Jr ");
    const sentences = prose.split(/(?<=[A-Za-z0-9])\.(?=\s+[A-Z])/);
    assert.ok(sentences.length >= 2 && sentences.length <= 4, `${row.name} has ${sentences.length} sentences`);
  }
});
