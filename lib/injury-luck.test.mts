import assert from "node:assert/strict";
import { test } from "node:test";
import { LEAGUE } from "./league.ts";
import { seasonLuckReport } from "./luck-report.ts";
import {
  buildInjuryLuck,
  combineLuck,
  formatInjuryPoints,
  injuryRoast,
  populationZ,
  type InjuryWeek,
} from "./injury-luck.ts";

function player(over: Partial<InjuryWeek["players"][number]> = {}): InjuryWeek["players"][number] {
  return {
    teamId: 1,
    playerId: "10",
    name: "Alpha",
    position: "WR",
    slot: "Bench",
    status: "Out",
    score: 0,
    byeWeek: null,
    projection: 0,
    ...over,
  };
}

function week(weekNumber: number, players: InjuryWeek["players"]): InjuryWeek {
  return { week: weekNumber, asOf: "2026-11-16T00:00:00-05:00", note: "test", players };
}

test("a zero on IR, Out, or Doubtful is priced at the season average and a bye is not", () => {
  const built = buildInjuryLuck({
    teamIds: [1, 2],
    rates: [
      { playerId: "10", name: "Alpha", seasonAverage: 12.5, seasonPoints: 100 },
      { playerId: "12", name: "Started", seasonAverage: 12.5, seasonPoints: 50 },
    ],
    weeks: [
      week(10, [
        player(),
        player({ playerId: "11", name: "Bye", byeWeek: 10, status: "IR" }),
        player({ playerId: "12", name: "Started", slot: "WR", status: "Doubtful" }),
        player({ playerId: "13", name: "Played", status: "Doubtful", score: 7.5 }),
        player({ playerId: "14", name: "Question", status: "Questionable" }),
        player({ teamId: 2, playerId: "20", name: "No rate", status: "IR" }),
      ]),
    ],
  });
  const first = built.teams.find((row) => row.teamId === 1)!;
  assert.equal(first.games, 2);
  assert.equal(first.starts, 1);
  assert.ok(Math.abs(first.pointsLost - 25) < 1e-9);
  assert.equal(first.unvaluedGames, 0);
  assert.equal(first.played[0]?.name, "Played");
  assert.equal(first.played[0]?.score, 7.5);
  const second = built.teams.find((row) => row.teamId === 2)!;
  assert.equal(second.games, 1);
  assert.equal(second.pointsLost, 0);
  assert.equal(second.unvaluedGames, 1);
  assert.equal(second.rank, 1);
  assert.equal(first.rank, 2);
});

test("a missing score is not treated as a missed game, and a fallback rate fills a gap", () => {
  const built = buildInjuryLuck({
    teamIds: [1],
    rates: [],
    fallback: [{ playerId: "10", seasonAverage: 8 }],
    weeks: [week(11, [player({ score: null }), player({ playerId: "10", name: "Alpha", score: 0 })])],
  });
  const row = built.teams[0]!;
  assert.equal(row.games, 1);
  assert.equal(row.pointsLost, 8);
  assert.equal(formatInjuryPoints(row.pointsLost), "8.0");
  assert.equal(formatInjuryPoints(2.25), "2.3");
});

test("combined luck adds the schedule z-score to the injury z-score", () => {
  assert.deepEqual(populationZ([1, -1]), [1, -1]);
  const rows = combineLuck([
    { teamId: 2, scheduleDelta: -1, injuryPoints: 10 },
    { teamId: 1, scheduleDelta: 1, injuryPoints: 0 },
  ]);
  assert.equal(rows[0]?.teamId, 1);
  assert.equal(rows[0]?.rank, 1);
  assert.ok(Math.abs(rows[0]!.combined - 2) < 1e-9);
  assert.ok(Math.abs(rows[1]!.combined - -2) < 1e-9);
  assert.ok(rows[0]!.injuryZ > 0);
  assert.ok(rows[1]!.injuryZ < 0);
});

test("the injury roast keeps the valued points and does not price a missing rate", () => {
  const built = buildInjuryLuck({
    teamIds: [1],
    rates: [{ playerId: "10", name: "Alpha", seasonAverage: 10, seasonPoints: 40 }],
    weeks: [week(10, [player(), player({ playerId: "11", name: "Blank", status: "IR" })])],
  });
  const line = injuryRoast(built.teams[0]!, 1);
  assert.match(line, /10\.0 points/);
  assert.match(line, /Alpha/);
  assert.match(line, /no per-game rate/);
  assert.doesNotMatch(line, /Blank lead/);
});

test("the season report prices archived weeks through 14 and leaves live games out", () => {
  const report = seasonLuckReport();
  assert.deepEqual(report.injuryWeeks.filter((week) => week <= 14), [10, 11, 13, 14]);
  assert.ok(!report.injuryWeeks.includes(LEAGUE.week));
  assert.equal(report.injuryGaps.some((gap) => gap.weeks === "1–7"), true);
  assert.equal(report.injuryGaps.some((gap) => gap.weeks === "8"), true);
  assert.equal(report.injuryGaps.some((gap) => gap.weeks === "9"), true);
  assert.equal(report.injuryGaps.some((gap) => gap.weeks === "12"), true);
  assert.equal(report.injuryGaps.some((gap) => gap.reason.includes("in progress")), true);
  assert.equal(report.combined.length, report.teams.length);
  assert.deepEqual(
    report.combined.map((row) => row.rank),
    report.combined.map((_, index) => index + 1),
  );
  assert.ok(report.combined[0]!.combined >= report.combined.at(-1)!.combined);
  for (const row of report.teams) {
    assert.equal(row.injury.teamId, row.teamId);
    assert.ok(row.injury.pointsLost >= 0);
    assert.ok(row.injury.starts <= row.injury.games);
    assert.equal(row.combined.teamId, row.teamId);
    if (row.injury.games > 0) assert.match(row.injuryLine, /\d/);
  }
  const maye = report.teams.find((row) => row.teamId === 7)!;
  const smert = report.teams.find((row) => row.teamId === 6)!;
  assert.ok(maye.injury.pointsLost > smert.injury.pointsLost);
  assert.ok(report.playedWhileTagged.every((row) => row.score > 0));
  assert.ok(report.playedWhileTagged.length > 0);
});
