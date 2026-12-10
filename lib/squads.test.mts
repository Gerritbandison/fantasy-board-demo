import assert from "node:assert/strict";
import { test } from "node:test";
import weekRaw from "../data/squad-week-points.json" with { type: "json" };
import { team } from "./league.ts";
import { hasOtherRawName } from "./names.ts";
import {
  CONTENDER_IDS,
  bestLineup,
  canStart,
  lineupTotal,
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
  assert.equal(first.score, first.seasonTotal + first.recentTotal + first.benchAverage);
  assert.equal(ranked.name, "Alpha");
  assert.match(first.roast, /9-4/);
  assert.match(first.roast, new RegExp(squadPoints(first.seasonTotal).replace(".", "\\.")));
  assert.equal(other.lineupInjured.length, 1);
  assert.doesNotMatch(first.roast, /%|odds/);
});

test("a missing backup counts as zero, and a one-week sample stays out of the recent lineup", () => {
  const players = [
    player({ name: "Steady", position: "QB", seasonAverage: 10, weeks: { "9": 8, "10": 10, "11": 12, "12": 10 } }),
    player({ name: "One week", position: "QB", seasonAverage: 30, weeks: { "13": 40 } }),
    player({ name: "RB1", position: "RB", seasonAverage: 12, weeks: { "9": 10, "10": 10, "11": 10, "12": 10 } }),
    player({ name: "RB2", position: "RB", seasonAverage: 9, weeks: { "9": 8, "10": 8, "11": 8, "12": 8 } }),
    player({ name: "RB3", position: "RB", seasonAverage: 6, weeks: { "9": 6, "10": 6, "11": 6, "12": 6 } }),
    player({ name: "RB4", position: "RB", seasonAverage: 4, weeks: { "9": 4, "10": 4, "11": 4, "12": 4 } }),
  ];
  const [row] = rankSquads([source({ id: 1, name: "Solo", record: "4-0", players })], [9, 10, 11, 12, 13]);
  assert.equal(row.bench.find((spot) => spot.position === "RB")?.player?.name, "RB4");
  assert.equal(row.benchAverage, 3.5);
  assert.equal(row.recentLineup.find((slot) => slot.slot === "QB")?.player?.name, "Steady");
  assert.equal(row.seasonLineup.find((slot) => slot.slot === "QB")?.player?.name, "One week");
});

test("the live report ranks the five contenders on roster facts only", () => {
  const report = squadReport();
  assert.deepEqual(
    [...report.squads.map((squad) => squad.name)].sort(),
    ["Bibi's Boys", "Chewy's Warriors", "Dimes McSorley", "Easy Peasy Lemon Squeezy", "Jahmyr I Go Again"],
  );
  assert.deepEqual(
    report.squads.map((squad) => squad.rank),
    [1, 2, 3, 4, 5],
  );
  for (let index = 1; index < report.squads.length; index += 1) {
    assert.ok(report.squads[index].score <= report.squads[index - 1].score);
  }
  assert.equal(report.recentWeeks.join(","), "9,10,11,12,13");
  assert.match(report.method, /missing backup counting as zero/);
  assert.doesNotMatch(`${report.method} ${report.lineupRule}`, /odds|percent|probability/i);

  for (const id of CONTENDER_IDS) {
    const franchise = team(id);
    const squad = report.squads.find((row) => row.id === id);
    assert.ok(squad);
    const wanted = [...franchise.roster.starters, ...franchise.roster.bench, ...franchise.roster.ir];
    assert.equal(squad.players.length, wanted.length);
    for (const row of wanted) assert.ok(squad.players.some((player) => player.name === row.name && player.position === row.position));
    for (const slot of squad.seasonLineup) {
      if (!slot.player) continue;
      assert.equal(canStart(slot.player), true);
      assert.notEqual(slot.player.status, "Out");
      assert.notEqual(slot.player.slot, "IR");
    }
    assert.equal(squad.score, squad.seasonTotal + squad.recentTotal + squad.benchAverage);
    assert.match(squad.roast, new RegExp(squad.record.replace("-", "\\-")));
    assert.match(squad.roast, new RegExp(squadPoints(squad.seasonTotal).replace(".", "\\.")));
  }

  const chase = report.squads.find((squad) => squad.id === 1)?.players.find((row) => row.name === "Ja'Marr Chase");
  const gibbs = report.squads.find((squad) => squad.id === 2)?.players.find((row) => row.name === "Jahmyr Gibbs");
  assert.equal(squadPoints(recentSample(chase?.weeks, report.recentWeeks)?.average ?? 0), "21.08");
  assert.equal(squadPoints(recentSample(gibbs?.weeks, report.recentWeeks)?.average ?? 0), "31.42");

  const packed = JSON.stringify(report);
  assert.equal(hasOtherRawName(packed), false);
  assert.doesNotMatch(packed, /playoffOdds|winProb|title odds/i);
  assert.equal(weekRaw.meta.weeks.join(","), "9,10,11,12,13");
  for (const key of Object.keys(weekRaw.teams)) assert.ok(CONTENDER_IDS.includes(Number(key) as (typeof CONTENDER_IDS)[number]));

  const qb = report.compare.find((row) => row.key === "QB");
  assert.equal(qb?.cells.length, 5);
  const leader = qb?.cells.filter((cell) => cell.leads) ?? [];
  assert.ok(leader.length >= 1);
  const best = Math.max(...(qb?.cells.map((cell) => cell.rate ?? Number.NEGATIVE_INFINITY) ?? []));
  assert.ok(leader.every((cell) => cell.rate === best));
});
