import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { minimumGames, splitScoringLines } from "./games-played.ts";
import type { SimModel } from "./playoff-sim.ts";
import { buildRosterGrade as grade, unitLetter, type ByeFile, type GradePlayer, type RosterPlayer, type RosterReport } from "./ros-grade.ts";
import { rosterOutlookFor, withPlayContext } from "./ros.ts";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (name: string) => JSON.parse(readFileSync(join(dir, "../data", name), "utf8"));

function player(id: string, name: string, pos: string, slot: string): RosterPlayer {
  return { id, name, pos, slot, inj: null, own: 50, gp: 4 };
}

function lines(rows: Record<string, number[]>, startWeek = 4) {
  const points: Record<string, Record<string, number>> = {};
  for (const [id, vals] of Object.entries(rows)) {
    points[id] = {};
    vals.forEach((value, index) => {
      points[id][String(startWeek + index)] = value;
    });
  }
  return points;
}

// Keep historical scoring-line and absence tests independent of the live season feed.
function buildRosterGrade(
  rosters: Record<string, RosterPlayer[]>, points: Record<string, Record<string, number>>, model: SimModel, byes: ByeFile,
) {
  const weeks = Object.values(points).flatMap((row) => Object.keys(row).map(Number));
  return grade(rosters, {
    label: `Weeks ${Math.min(...weeks)}–${Math.max(...weeks)}`,
    forPlayer: (player) => splitScoringLines(points[player.id], player),
  }, model, byes);
}

function projectedPointsPerWeek(model: SimModel, teamId: number) {
  const firstOpen = model.currentWeek == null ? 9 : model.currentWeekFinal === false ? model.currentWeek : model.currentWeek + 1;
  const games = model.games.filter((game) => game.week >= firstOpen && (game.homeId === teamId || game.awayId === teamId));
  const avg = games.reduce((sum, game) => sum + (game.homeId === teamId ? game.homeProj : game.awayProj), 0) / games.length;
  return Math.round(avg * 10) / 10;
}

function toyModel(currentWeek = 9, currentWeekFinal = false): SimModel {
  return {
    focusId: 7,
    playoffSpots: 4,
    regularSeasonWeeks: 14,
    nonByeEspn: 100,
    currentWeek,
    currentWeekFinal,
    teams: [
      { id: 7, bias: 0, sd: 10, wins: 3, losses: 5, pf: 100 },
      { id: 1, bias: 0, sd: 10, wins: 4, losses: 4, pf: 90 },
      { id: 2, bias: 0, sd: 10, wins: 5, losses: 3, pf: 110 },
    ],
    games: [
      { week: 9, homeId: 7, awayId: 1, homeProj: 110, awayProj: 100 },
      { week: 10, homeId: 1, awayId: 7, homeProj: 90, awayProj: 120 },
      { week: 9, homeId: 2, awayId: 1, homeProj: 80, awayProj: 70 },
    ],
    rootFor: [],
  };
}

function gradeOrThrow(run: () => RosterReport) {
  try {
    return { report: run(), threw: false as const };
  } catch {
    return { report: null, threw: true as const };
  }
}

test("an empty starting slot omits that grade and does not invent a defense", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [player("qb", "Alpha", "QB", "QB"), player("rb", "Bravo", "RB", "RB")],
    "1": [player("qb2", "Echo", "QB", "QB"), player("dst", "Hotel D/ST", "D/ST", "D/ST")],
  };
  const points = lines({
    qb: [10, 10, 10, 10],
    rb: [8, 8, 8, 8],
    qb2: [5, 5, 5, 5],
    dst: [9],
  });
  const outcome = gradeOrThrow(() => buildRosterGrade(rosters, points, toyModel(), { byes: { "11": ["Hotel D/ST"] } }));
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);
  assert.equal(report.positions.some((row) => row.id === "DST"), false);
  assert.equal(JSON.stringify(report).includes("Hotel D/ST"), false);
  assert.ok(report.suggestions.includes("The D/ST slot is empty."));
  assert.equal(report.week11Byes.includes("Hotel D/ST"), false);
});

test("a benched bye player keeps a real sample rank and is not required to be starting", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [
      player("qb", "Alpha", "QB", "QB"),
      player("rb", "Bravo", "RB", "RB"),
      player("bye", "Charlie", "RB", "Bench"),
      player("wr", "Delta", "WR", "Bench"),
    ],
    "1": [player("qb2", "Echo", "QB", "QB"), player("rb2", "Foxtrot", "RB", "RB"), player("wr2", "Golf", "WR", "WR")],
  };
  const points = lines({
    qb: [10, 10, 10, 10],
    rb: [8, 8, 8, 8],
    bye: [20, 20, 20, 20],
    wr: [6, 6, 6, 6],
    qb2: [5, 5, 5, 5],
    rb2: [30, 30, 30, 30],
    wr2: [12, 12, 12, 12],
  });
  const byes: ByeFile = { byes: { "9": ["Charlie"], "11": ["Ghost Player"] } };
  const outcome = gradeOrThrow(() => buildRosterGrade(rosters, points, toyModel(), byes));
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);

  const rb = report.positions.find((row) => row.id === "RB");
  assert.ok(rb);
  const bravo = rb.players.find((row) => row.name === "Bravo");
  const charlie = rb.players.find((row) => row.name === "Charlie");
  assert.ok(bravo);
  assert.ok(charlie);
  assert.equal(bravo.onByeBench, false);
  assert.equal(bravo.rank, 2);
  assert.equal(bravo.field, 2);
  assert.equal(bravo.ppg, 8);
  assert.equal(charlie.onByeBench, true);
  assert.equal(charlie.rank, 2);
  assert.equal(charlie.field, 3);
  assert.equal(charlie.ppg, 20);
  assert.equal(charlie.total, 80);
  assert.equal(rb.letter, "B");
  assert.match(rb.reason, /Charlie is on the bench and on bye in Week 9/);
  assert.match(rb.reason, /20\.0 points per game/);
  assert.match(rb.reason, /2nd of 3 starting running backs/);
  assert.equal(rb.reason.includes("Ghost Player"), false);

  const bench = report.positions.find((row) => row.id === "BN");
  assert.ok(bench);
  assert.equal(bench.players.some((row) => row.name === "Charlie"), false);
  const delta = bench.players.find((row) => row.name === "Delta");
  assert.ok(delta);
  assert.equal(delta.rank, 2);
  assert.equal(delta.field, 2);
  assert.equal(delta.ppg, 6);
  assert.equal(bench.letter, unitLetter([{ rank: 2, field: 2 }]));

  assert.ok(report.suggestions.includes("Charlie is on bye in Week 9 and is not starting."));
  assert.equal(report.suggestions.some((line) => line.includes("Ghost")), false);
  assert.deepEqual(report.week11Byes, []);
  const week9 = report.weeks.find((week) => week.week === 9);
  assert.ok(week9);
  assert.deepEqual(week9.byes, ["Charlie"]);
});

test("a dropped player is left out even when the bye file and scoring file still name them", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [player("qb", "Alpha", "QB", "QB")],
    "1": [player("qb2", "Echo", "QB", "QB")],
  };
  const points = lines({
    qb: [10, 10, 10, 10],
    qb2: [4, 4, 4, 4],
    ghost: [99, 99, 99, 99],
  });
  const outcome = gradeOrThrow(() =>
    buildRosterGrade(rosters, points, toyModel(), { byes: { "9": ["Ghost Player"], "11": ["Ghost Player"] } }),
  );
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);
  assert.equal(JSON.stringify(report).includes("Ghost Player"), false);
  assert.equal(report.weeks.every((week) => week.byes.length === 0), true);
});

test("a starter with no scoring line does not get a fabricated rank or letter", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [player("qb", "Alpha", "QB", "QB"), player("k", "Kicker", "K", "K")],
    "1": [player("qb2", "Echo", "QB", "QB"), player("k2", "Other K", "K", "K")],
  };
  const points = lines({
    qb: [10, 10, 10, 10],
    qb2: [4, 4, 4, 4],
    k2: [8, 8],
  });
  const outcome = gradeOrThrow(() => buildRosterGrade(rosters, points, toyModel(), { byes: {} }));
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);
  assert.equal(report.positions.some((row) => row.id === "K"), false);
  assert.equal(JSON.stringify(report).includes("Kicker"), false);
  assert.equal(report.suggestions.includes("No backup quarterback is on the roster."), true);
});

test("a missing rest-of-season model does not invent a team rate", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [player("qb", "Alpha", "QB", "QB")],
    "1": [player("qb2", "Echo", "QB", "QB")],
  };
  const points = lines({ qb: [10, 10, 10, 10], qb2: [4, 4, 4, 4] });
  const model = toyModel();
  model.games = [];
  const outcome = gradeOrThrow(() => buildRosterGrade(rosters, points, model, { byes: {} }));
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);
  assert.equal(report.letter, "—");
  assert.equal(report.rank, 0);
  assert.equal(report.field, 0);
  assert.equal(report.ppg, null);
  assert.equal(report.weeks.length, 0);
  assert.equal(report.summary, "");
});

test("missed games drop out of the average and can pass a player who played every week", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [{ ...player("a", "Ace", "WR", "WR"), missedGames: 2 }],
    "1": [{ ...player("c", "Cy", "WR", "WR"), missedGames: 0 }],
  };
  const points = lines({
    a: [0, 0, 18, 18],
    c: [12, 12, 12, 12],
  });
  const report = buildRosterGrade(rosters, points, toyModel(), { byes: {} });
  const ace = report.positions.find((row) => row.id === "WR")?.players.find((row) => row.name === "Ace");
  assert.ok(ace);
  assert.equal(ace.weeks, 2);
  assert.equal(ace.total, 36);
  assert.equal(ace.ppg, 18);
  assert.equal(ace.rank, 1);
  assert.equal(ace.field, 2);
});

test("a zero stays in the average when missed games cannot explain every zero", () => {
  const rosters: Record<string, RosterPlayer[]> = {
    "7": [{ ...player("d", "Diggs", "WR", "WR"), byeWeek: 7, missedGames: 0 }],
    "1": [player("e", "Other", "WR", "WR")],
  };
  const points = lines({
    d: [8.5, 0, 16.4, 0],
    e: [10, 10, 10, 10],
  });
  const report = buildRosterGrade(rosters, points, toyModel(), { byes: {} });
  const diggs = report.positions.find((row) => row.id === "WR")?.players.find((row) => row.name === "Diggs");
  assert.ok(diggs);
  assert.equal(diggs.weeks, 3);
  assert.ok(diggs.total != null && Math.abs(diggs.total - 24.9) < 1e-9);
  assert.ok(diggs.ppg != null && Math.abs(diggs.ppg - 8.3) < 1e-9);
  assert.equal(diggs.rank, 2);
});

test("the checked-in roster grades use lineup slots, games played, and the playoff model", () => {
  const rosters = withPlayContext(read("league-rosters.json") as Record<string, RosterPlayer[]>);
  const points = read("player-points-w4-7.json") as Record<string, Record<string, number>>;
  const model = read("playoff-model.json") as SimModel;
  const byes = read("maye-byes.json") as ByeFile;
  const outcome = gradeOrThrow(() => buildRosterGrade(rosters, points, model, byes));
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);

  const focusId = String(model.focusId);
  const focus = rosters[focusId] ?? [];
  const names = new Set(focus.map((row) => row.name));
  const sampleWeeks = [
    ...new Set(Object.values(points).flatMap((row) => Object.keys(row).map(Number).filter((week) => Number.isFinite(week)))),
  ].sort((a, b) => a - b);
  const sampleLabel =
    sampleWeeks.length === 0 ? "the scoring file" : sampleWeeks.length === 1 ? `Week ${sampleWeeks[0]}` : `Weeks ${sampleWeeks[0]}\u2013${sampleWeeks[sampleWeeks.length - 1]}`;

  const playedFor = (row: RosterPlayer) => splitScoringLines(points[row.id], row);
  const all = Object.entries(rosters).flatMap(([teamId, rows]) =>
    rows.map((row) => {
      const sample = playedFor(row);
      return { ...row, teamId, weeks: sample.games, total: sample.total, ppg: sample.ppg };
    }),
  );
  const ahead = (left: { ppg: number; total: number; name: string }, right: { ppg: number; total: number; name: string }) =>
    left.ppg !== right.ppg ? left.ppg > right.ppg : left.total !== right.total ? left.total > right.total : left.name.localeCompare(right.name) < 0;

  for (const row of report.positions) {
    assert.ok(row.players, `${row.id} lists the players it graded`);
    assert.ok(row.players.length > 0, row.id);
    assert.match(row.reason, new RegExp(sampleLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    const rankedStarters = row.players.filter((playerRow) => !playerRow.onByeBench && playerRow.rank != null && playerRow.field != null);
    const ranked = rankedStarters.length
      ? rankedStarters
      : row.players.filter((playerRow) => playerRow.rank != null && playerRow.field != null);
    assert.equal(row.letter, unitLetter(ranked.map((playerRow) => ({ rank: playerRow.rank ?? 0, field: playerRow.field ?? 0 }))));
    for (const playerRow of row.players) {
      assert.ok(names.has(playerRow.name), playerRow.name);
      const rostered = focus.find((item) => item.id === playerRow.id);
      assert.ok(rostered);
      const sample = playedFor(rostered);
      assert.equal(playerRow.weeks, sample.games);
      if (!sample.games) {
        assert.equal(playerRow.ppg, null);
        assert.equal(playerRow.rank, null);
      } else {
        assert.ok(playerRow.ppg != null);
        assert.ok(Math.abs(playerRow.ppg - sample.ppg) < 1e-9);
        assert.ok(playerRow.total != null);
        assert.ok(Math.abs(playerRow.total - sample.total) < 1e-9);
        assert.match(row.reason, new RegExp(playerRow.ppg.toFixed(1).replace(".", "\\.")));
      }
      if (playerRow.rank != null && playerRow.field != null && playerRow.ppg != null && playerRow.total != null) {
        const boardSlot = playerRow.onByeBench || playerRow.slot === "Bench" || playerRow.slot === "IR" ? playerRow.pos : playerRow.slot;
        const min = minimumGames(boardSlot);
        const comparison = all
          .filter((item) => item.slot === boardSlot && item.weeks >= min)
          .sort((a, b) => b.ppg - a.ppg || b.total - a.total || a.name.localeCompare(b.name));
        const index = comparison.findIndex((item) => item.id === playerRow.id && item.teamId === focusId);
        if (index >= 0) {
          assert.equal(playerRow.rank, index + 1, playerRow.name);
          assert.equal(playerRow.field, comparison.length, playerRow.name);
        } else {
          const better = comparison.filter((item) => ahead(item, { ppg: playerRow.ppg ?? 0, total: playerRow.total ?? 0, name: playerRow.name })).length;
          assert.equal(playerRow.rank, better + 1, playerRow.name);
          assert.equal(playerRow.field, comparison.length + 1, playerRow.name);
        }
      }
    }
  }

  const minFor = (slot: string) => minimumGames(slot);
  const scored = focus.map((row) => {
    const sample = playedFor(row);
    return { ...row, weeks: sample.games, total: sample.total, ppg: sample.ppg };
  });
  for (const slot of ["QB", "RB", "WR", "TE", "FLEX", "D/ST", "K"]) {
    const starters = scored.filter((row) => row.slot === slot && row.weeks >= minFor(slot));
    const grade = report.positions.find((row) => (slot === "D/ST" ? row.id === "DST" : row.id === slot));
    if (!starters.length && !focus.some((row) => row.slot === slot && Object.keys(points[row.id] ?? {}).length > 0)) {
      const byeNow = new Set((byes.byes[String(model.currentWeek)] ?? []).filter((name) => names.has(name)));
      const byeCovered = focus.some((row) => byeNow.has(row.name) && row.slot !== slot && (row.pos === slot || (slot !== "FLEX" && row.pos === slot)));
      if (!byeCovered) assert.equal(grade, undefined, slot);
    }
    if (grade) {
      for (const starter of starters) {
        const listed: GradePlayer | undefined = grade.players.find((item) => item.id === starter.id);
        assert.ok(listed, `${starter.name} is in the ${slot} grade`);
        assert.equal(listed.onByeBench, false);
        assert.equal(listed.rank == null, false);
      }
    }
  }

  for (const name of report.week11Byes) assert.ok(names.has(name), name);
  for (const week of report.weeks) for (const name of week.byes) assert.ok(names.has(name), name);
  const fileWeek11 = (byes.byes["11"] ?? []).filter((name) => names.has(name));
  assert.deepEqual(report.week11Byes, fileWeek11);

  const firstOpen = model.currentWeek == null ? 9 : model.currentWeekFinal === false ? model.currentWeek : model.currentWeek + 1;
  const focusWeeks = model.games
    .filter((game) => game.week >= firstOpen && (game.homeId === model.focusId || game.awayId === model.focusId))
    .map((game) => game.week)
    .sort((a, b) => a - b);
  assert.deepEqual(
    report.weeks.map((week) => week.week),
    focusWeeks,
  );
  for (const week of report.weeks) {
    const game = model.games.find((row) => row.week === week.week && (row.homeId === model.focusId || row.awayId === model.focusId));
    assert.ok(game);
    const home = game.homeId === model.focusId;
    assert.equal(week.proj, home ? game.homeProj : game.awayProj);
    assert.equal(week.oppProj, home ? game.awayProj : game.homeProj);
    assert.ok(week.winProb > 0 && week.winProb < 1);
  }

  if (report.field > 0) {
    assert.ok(report.ppg != null);
    assert.match(report.summary, /Projection/);
    assert.match(report.summary, new RegExp(report.ppg.toFixed(1).replace(".", "\\.")));
  }
  for (const line of report.suggestions) {
    assert.equal(/\bNo\. \d+/.test(line), false, line);
    for (const name of names) {
      if (line.includes(name)) assert.ok(focus.some((row) => row.name === name));
    }
  }
  const kicker = focus.find((row) => row.slot === "K");
  if (kicker && Object.keys(points[kicker.id] ?? {}).length === 0 && !focus.some((row) => row.slot === "K" && row.id !== kicker.id && Object.keys(points[row.id] ?? {}).length > 0)) {
    assert.equal(report.positions.some((row) => row.id === "K"), false);
  }
  if (!focus.some((row) => row.slot === "D/ST")) {
    assert.equal(report.positions.some((row) => row.id === "DST"), false);
    assert.ok(report.suggestions.includes("The D/ST slot is empty."));
  }
  if (!focus.some((row) => row.pos === "QB" && row.slot !== "QB")) {
    assert.ok(report.suggestions.includes("No backup quarterback is on the roster."));
  }
});

test("moving a starter to the bench and dropping the defense still grades the remaining lineup", () => {
  const rosters = withPlayContext(structuredClone(read("league-rosters.json")) as Record<string, RosterPlayer[]>);
  const points = read("player-points-w4-7.json") as Record<string, Record<string, number>>;
  const model = read("playoff-model.json") as SimModel;
  const byes = structuredClone(read("maye-byes.json")) as ByeFile;
  const focus = rosters[String(model.focusId)];
  assert.ok(focus);
  const dropped = focus.filter((row) => row.slot === "D/ST" || row.pos === "D/ST");
  const droppedNames = dropped.map((row) => row.name);
  rosters[String(model.focusId)] = focus.filter((row) => !droppedNames.includes(row.name));
  const played = (row: RosterPlayer) => splitScoringLines(points[row.id], row).games > 0;
  const roster = rosters[String(model.focusId)];
  // A live week can leave every starter slot empty. Grade a starting back when one is set, otherwise a rostered back.
  const starter = roster.find((row) => row.slot === "RB" && row.pos === "RB" && played(row)) ?? roster.find((row) => row.pos === "RB" && played(row));
  assert.ok(starter);
  starter.slot = "Bench";
  const current = String(model.currentWeek);
  byes.byes[current] = [...(byes.byes[current] ?? []), starter.name];
  byes.byes["11"] = [...(byes.byes["11"] ?? []), ...droppedNames, "Ghost Player"];

  const outcome = gradeOrThrow(() => buildRosterGrade(rosters, points, model, byes));
  assert.equal(outcome.threw, false);
  const report = outcome.report;
  assert.ok(report);
  const blob = JSON.stringify(report);
  assert.equal(blob.includes("Ghost Player"), false);
  for (const name of droppedNames) assert.equal(blob.includes(name), false, name);
  assert.equal(report.positions.some((row) => row.id === "DST"), false);
  const rb = report.positions.find((row) => row.id === "RB");
  assert.ok(rb);
  const moved = rb.players.find((row) => row.id === starter.id);
  assert.ok(moved);
  assert.equal(moved.onByeBench, true);
  assert.ok(moved.ppg != null);
  const sample = splitScoringLines(points[starter.id], starter);
  assert.ok(sample.games > 0);
  assert.ok(Math.abs((moved.ppg ?? 0) - sample.ppg) < 1e-9);
  assert.match(rb.reason, new RegExp(`on bye in Week ${model.currentWeek}`));
  assert.ok(report.suggestions.some((line) => line.includes(starter.name) && line.includes(`Week ${model.currentWeek}`)));
});

test("every roster has season stats and the outlook ranks starters by full-season PPG", () => {
  const league = read("league-all-teams.json");
  const rosters = read("league-rosters.json") as Record<string, RosterPlayer[]>;
  const all = Object.values(rosters).flat();
  for (const team of league.teams) {
    const report = rosterOutlookFor(team.teamId)!;
    assert.equal(report.sampleLabel, `Weeks 1–${league.meta.currentWeek}`);
    const players = [...team.roster.starters, ...team.roster.bench, ...team.roster.ir];
    for (const player of players) {
      const row = rosters[team.teamId].find((r) => r.id === String(player.playerId))!;
      assert.ok([player.seasonPoints, player.seasonAverage, player.percentOwnedEspnWide, player.percentStarted, row.gp].every(Number.isFinite), player.name);
      assert.equal(row.own, player.percentOwnedEspnWide);
      if (!row.gp) continue;
      assert.ok(Math.abs(player.seasonPoints / row.gp - player.seasonAverage) < 0.01, player.name);
      if (row.slot === "IR") continue;
      const fact = report.positions.flatMap((p) => p.players).find((p) => p.id === row.id)!;
      assert.equal(fact.weeks, row.gp, player.name);
      assert.equal(fact.ppg, player.seasonAverage, player.name);
      assert.equal(fact.total, player.seasonPoints, player.name);
      if (row.slot !== "Bench" && row.gp >= minimumGames(row.slot)) {
        assert.equal(fact.field, all.filter((r) => r.slot === row.slot && (r.gp ?? 0) >= minimumGames(row.slot)).length);
      }
    }
  }
});

test("rosterOutlookFor grades all 10 teams with distinct ROS ranks and team-scoped schedules", () => {
  const model = read("playoff-model.json") as SimModel;
  const teamIds = model.teams.map((t) => t.id);
  assert.equal(teamIds.length, 10);

  const ranks = new Set<number>();
  for (const id of teamIds) {
    const report = rosterOutlookFor(id);
    assert.ok(report, `missing report for team ${id}`);
    const roster = (read("league-rosters.json") as Record<string, { slot: string }[]>)[String(id)] ?? [];
    const starterSlots = new Set(roster.filter((row) => row.slot !== "Bench" && row.slot !== "IR").map((row) => row.slot));
    const minimumPositions = starterSlots.size >= 5 ? 5 : 1;
    assert.ok(report.positions.length >= minimumPositions, `team ${id} positions ${report.positions.length}`);
    if (report.weeks.length === 0) {
      assert.equal(report.letter, "—");
      assert.equal(report.ppg, null);
      assert.equal(report.rank, 0);
      continue;
    }
    assert.ok(report.rank >= 1 && report.rank <= 10, `invalid rank ${report.rank} for team ${id}`);
    ranks.add(report.rank);
    assert.notEqual(report.letter, "—");
    assert.equal(report.ppg, projectedPointsPerWeek(model, id));

    for (const wk of report.weeks) {
      assert.notEqual(wk.opponentId, id);
      const game = model.games.find(
        (g) => g.week === wk.week && ((g.homeId === id && g.awayId === wk.opponentId) || (g.awayId === id && g.homeId === wk.opponentId)),
      );
      assert.ok(game, `team ${id} week ${wk.week} opponent ${wk.opponentId} not found in model`);
      assert.equal(wk.home, game.homeId === id);
      assert.equal(wk.proj, game.homeId === id ? game.homeProj : game.awayProj);
      assert.equal(wk.oppProj, game.homeId === id ? game.awayProj : game.homeProj);
      const focusCurrent = game.homeId === id ? game.homeCurrent : game.awayCurrent;
      const oppCurrent = game.homeId === id ? game.awayCurrent : game.homeCurrent;
      const collapsed =
        model.currentWeekFinal !== true &&
        wk.week === model.currentWeek &&
        focusCurrent != null &&
        oppCurrent != null &&
        wk.proj <= focusCurrent &&
        wk.oppProj <= oppCurrent;
      // A live week whose projection has already fallen to the points scored can be a lock. Every other week stays undecided.
      if (collapsed) assert.ok(wk.winProb >= 0 && wk.winProb <= 1, `team ${id} week ${wk.week} ${wk.winProb}`);
      else assert.ok(wk.winProb > 0 && wk.winProb < 1, `team ${id} week ${wk.week} ${wk.winProb}`);
    }
  }
  if (ranks.size > 0) assert.equal(ranks.size, 10);
});
