import assert from "node:assert/strict";
import { test } from "node:test";
import weekRaw from "../data/squad-week-points.json" with { type: "json" };
import { LEAGUE, TEAMS, team } from "./league.ts";
import { hasOtherRawName } from "./names.ts";
import {
  bestLineup,
  canStart,
  lineupTotal,
  formRate,
  playerTrend,
  rankSquads,
  recentSample,
  squadPoints,
  squadReport,
  type SquadPlayer,
  type SquadSource,
} from "./squads.ts";

function player(over: Partial<SquadPlayer> & Pick<SquadPlayer, "name" | "position">): SquadPlayer {
  return {
    id: over.id ?? over.name,
    name: over.name,
    position: over.position,
    slot: over.slot ?? over.position,
    group: over.group ?? "starters",
    weeks: over.weeks ?? {},
    nflTeam: over.nflTeam,
    status: over.status,
    onBye: over.onBye,
    seasonPoints: over.seasonPoints,
    seasonAverage: over.seasonAverage,
  };
}

function source(over: Partial<SquadSource> & Pick<SquadSource, "id" | "name" | "players">): SquadSource {
  return {
    id: over.id,
    name: over.name,
    abbrev: over.abbrev ?? "T",
    color: over.color ?? "#000",
    record: over.record ?? "1-0",
    players: over.players,
  };
}

test("recent average counts rostered weeks only, including real zeros", () => {
  const sample = recentSample({ "9": 10, "10": 0, "12": 5 }, [9, 10, 11, 12, 13]);
  assert.ok(sample);
  assert.equal(sample.weeks, 3);
  assert.equal(sample.total, 15);
  assert.equal(sample.average, 5);
  assert.equal(recentSample(undefined, [9, 10]), null);
  assert.equal(recentSample({}, [9]), null);
});

test("best lineup fills flex with the next skill player and leaves out Out, IR, and negative starters", () => {
  const players = [
    player({ name: "QB", position: "QB", seasonAverage: 20 }),
    player({ name: "RB1", position: "RB", seasonAverage: 18 }),
    player({ name: "RB2", position: "RB", seasonAverage: 15 }),
    player({ name: "RB3", position: "RB", seasonAverage: 14 }),
    player({ name: "Hurt", position: "RB", seasonAverage: 40, status: "Out" }),
    player({ name: "Shelf", position: "WR", seasonAverage: 30, slot: "IR" }),
    player({ name: "WR1", position: "WR", seasonAverage: 16 }),
    player({ name: "WR2", position: "WR", seasonAverage: 12 }),
    player({ name: "WR3", position: "WR", seasonAverage: 9 }),
    player({ name: "TE", position: "TE", seasonAverage: 10 }),
    player({ name: "K", position: "K", seasonAverage: 8 }),
    player({ name: "Good D", position: "D/ST", seasonAverage: 7 }),
    player({ name: "Bad D", position: "D/ST", seasonAverage: -3 }),
    player({ name: "Q", position: "QB", seasonAverage: 11, status: "Questionable" }),
  ];
  const lineup = bestLineup(players, (row) => row.seasonAverage ?? null);
  const names = lineup.flatMap((slot) => (slot.player ? [`${slot.slot}:${slot.player.name}`] : []));
  assert.deepEqual(names, ["QB:QB", "RB:RB1", "RB:RB2", "WR:WR1", "WR:WR2", "TE:TE", "FLEX:RB3", "K:K", "D/ST:Good D"]);
  assert.equal(lineupTotal(lineup), 120);
  assert.equal(canStart(player({ name: "Shelf", position: "WR", slot: "IR" })), false);
  assert.equal(canStart(player({ name: "Q", position: "QB", status: "Questionable" })), true);
});

test("a second tight end takes flex when that rate is higher than the extra back", () => {
  const players = [
    player({ name: "RB1", position: "RB", seasonAverage: 10 }),
    player({ name: "RB2", position: "RB", seasonAverage: 9 }),
    player({ name: "RB3", position: "RB", seasonAverage: 4 }),
    player({ name: "WR1", position: "WR", seasonAverage: 8 }),
    player({ name: "WR2", position: "WR", seasonAverage: 7 }),
    player({ name: "TE1", position: "TE", seasonAverage: 6 }),
    player({ name: "TE2", position: "TE", seasonAverage: 5 }),
  ];
  const flex = bestLineup(players, (row) => row.seasonAverage ?? null).find((slot) => slot.slot === "FLEX");
  assert.equal(flex?.player?.name, "TE2");
});

test("rank adds the three real pieces and does not reward an injury tag", () => {
  const healthy = [
    player({ name: "QB", position: "QB", seasonAverage: 20, weeks: { "9": 18, "10": 22 } }),
    player({ name: "RB", position: "RB", seasonAverage: 10, weeks: { "9": 8 } }),
    player({ name: "Backup", position: "RB", seasonAverage: 6, weeks: { "9": 1 } }),
  ];
  const hurt = healthy.map((row) => (row.name === "QB" ? { ...row, status: "Questionable" } : row));
  const weeks = [9, 10, 11, 12, 13];
  const [ranked] = rankSquads(
    [
      source({ id: 1, name: "Alpha", record: "9-4", players: healthy }),
      source({ id: 2, name: "Beta", record: "8-5", players: hurt }),
    ],
    weeks,
  );
  const other = rankSquads(
    [source({ id: 2, name: "Beta", record: "8-5", players: hurt })],
    weeks,
  )[0];
  const first = rankSquads(
    [source({ id: 1, name: "Alpha", record: "9-4", players: healthy })],
    weeks,
  )[0];
  assert.equal(first.score, other.score);
  assert.equal(first.score, first.formTotal + first.benchAverage);
  assert.equal(ranked.name, "Alpha");
  assert.match(first.roast, /9-4/);
  assert.match(first.roast, new RegExp(squadPoints(first.formTotal).replace(".", "\\.")));
  assert.doesNotMatch(first.roast, /season/i);
  assert.equal(other.lineupInjured.length, 1);
  assert.doesNotMatch(first.roast, /%|odds/);
});

test("form double-counts the last three weeks, and a one-week sample can start", () => {
  const weeks = { "9": 10, "10": 10, "11": 14, "12": 16, "13": 18 };
  assert.equal(formRate(weeks, [11, 12, 13], [9, 10, 11, 12, 13]), (16 * 2 + 13.6) / 3);
  assert.equal(playerTrend(weeks, [11, 12, 13], [9, 10]), "rising");
  assert.equal(playerTrend({ "9": 10, "10": 10, "11": 10, "12": 11, "13": 10 }, [11, 12, 13], [9, 10]), "steady");
  assert.equal(playerTrend({ "9": 20, "10": 20, "11": 8, "12": 8, "13": 8 }, [11, 12, 13], [9, 10]), "falling");
  assert.equal(playerTrend({ "13": 40 }, [11, 12, 13], [9, 10]), null);

  const players = [
    player({ name: "Steady", position: "QB", seasonAverage: 99, weeks: { "9": 8, "10": 10, "11": 12, "12": 10 } }),
    player({ name: "One week", position: "QB", seasonAverage: 1, weeks: { "13": 40 } }),
    player({ name: "RB1", position: "RB", seasonAverage: 99, weeks: { "9": 10, "10": 10, "11": 10, "12": 10 } }),
    player({ name: "RB2", position: "RB", seasonAverage: 99, weeks: { "9": 8, "10": 8, "11": 8, "12": 8 } }),
    player({ name: "RB3", position: "RB", seasonAverage: 99, weeks: { "9": 6, "10": 6, "11": 6, "12": 6 } }),
    player({ name: "RB4", position: "RB", seasonAverage: 99, weeks: { "9": 4, "10": 4, "11": 4, "12": 4 } }),
  ];
  const [row] = rankSquads([source({ id: 1, name: "Solo", record: "4-0", players })], [9, 10, 11, 12, 13]);
  assert.equal(row.lineup.find((slot) => slot.slot === "QB")?.player?.name, "One week");
  assert.equal(row.bench.find((spot) => spot.position === "QB")?.player?.name, "Steady");
  assert.equal(row.bench.find((spot) => spot.position === "RB")?.player?.name, "RB4");
  assert.equal(row.benchAverage, (formRate(players[0].weeks, [11, 12, 13], [9, 10, 11, 12, 13])! + 4) / 4);
  assert.equal(row.score, row.formTotal + row.benchAverage);
});

test("a bye, IR or a suspension cannot fill a lineup or backup slot", () => {
  const unavailable = [
    { ...player({ name: "Bye", position: "QB", weeks: { "1": 40 } }), onBye: true },
    player({ name: "IR", group: "ir", position: "QB", slot: "Bench", weeks: { "1": 30 } }),
    player({ name: "Suspended", position: "QB", status: "Suspended", weeks: { "1": 20 } }),
  ];
  const [squad] = rankSquads([source({ id: 1, name: "Alpha", players: unavailable })], [1]);
  assert.equal(squad.score, 0);
  assert.equal(squad.benchCounted, 0);
});

test("the form window reaches the scoreboard without counting pre-kickoff zeros", () => {
  const report = squadReport();
  assert.equal(report.recentWeeks.at(-1), LEAGUE.week);
  for (const squad of report.squads) {
    for (const p of squad.players) {
      const score = team(squad.id).roster.starters.find((row) => row.playerId === p.id)?.score;
      if (score) assert.equal(p.weeks[LEAGUE.week], score);
    }
  }
});

test("the live report ranks the current sample on roster facts only", () => {
  const report = squadReport();
  const sampled = TEAMS.filter((t) => Object.hasOwn(weekRaw.teams, t.id));
  assert.deepEqual(
    report.squads.map((squad) => squad.name).sort(),
    sampled.map((t) => t.name).sort(),
  );
  assert.deepEqual(
    report.squads.map((squad) => squad.rank),
    sampled.map((_, i) => i + 1),
  );
  for (let index = 1; index < report.squads.length; index += 1) {
    assert.ok(report.squads[index].score <= report.squads[index - 1].score);
  }
  assert.deepEqual(report.recentWeeks, [...weekRaw.meta.weeks].sort((a, b) => a - b).slice(-5));
  assert.match(report.method, /recent form/);
  assert.match(report.method, /missing backup counting as zero/);
  assert.doesNotMatch(`${report.method} ${report.lineupRule}`, /season|odds|percent|probability/i);

  for (const { id } of sampled) {
    const franchise = team(id);
    const squad = report.squads.find((row) => row.id === id);
    assert.ok(squad);
    const wanted = [...franchise.roster.starters, ...franchise.roster.bench, ...franchise.roster.ir];
    assert.equal(squad.players.length, wanted.length);
    for (const row of wanted) assert.ok(squad.players.some((player) => player.name === row.name && player.position === row.position));
    for (const slot of squad.lineup) {
      if (!slot.player) continue;
      assert.equal(canStart(slot.player), true);
      assert.notEqual(slot.player.status, "Out");
      assert.notEqual(slot.player.slot, "IR");
      assert.equal(slot.rate, formRate(slot.player.weeks, report.last3Weeks, report.last5Weeks));
    }
    assert.equal(squad.score, squad.formTotal + squad.benchAverage);
    assert.match(squad.roast, new RegExp(squad.record.replace("-", "\\-")));
    assert.match(squad.roast, new RegExp(squadPoints(squad.formTotal).replace(".", "\\.")));
    assert.doesNotMatch(squad.roast, /season/i);
    assert.ok(squad.trend === null || squad.trend === "rising" || squad.trend === "steady" || squad.trend === "falling");
  }

  const samples: Record<string, Record<string, Record<string, number>>> = weekRaw.teams;
  for (const squad of report.squads) {
    for (const row of squad.players) {
      const expected = { ...samples[squad.id][row.id] };
      const pending = weekRaw.meta.pending as { week: number; nflTeams: string[] } | undefined;
      if (pending?.nflTeams.includes(row.nflTeam ?? "") && expected[pending.week] === 0) {
        delete expected[pending.week];
      }
      assert.deepEqual(row.weeks, expected);
    }
  }

  const packed = JSON.stringify(report);
  assert.equal(hasOtherRawName(packed), false);
  assert.doesNotMatch(packed, /playoffOdds|winProb|title odds/i);

  const qb = report.compare.find((row) => row.key === "QB");
  assert.equal(qb?.cells.length, sampled.length);
  const leader = qb?.cells.filter((cell) => cell.leads) ?? [];
  const best = Math.max(...(qb?.cells.map((cell) => cell.rate ?? Number.NEGATIVE_INFINITY) ?? []));
  assert.equal(leader.length > 0, Number.isFinite(best));
  assert.ok(leader.every((cell) => cell.rate === best));
});
