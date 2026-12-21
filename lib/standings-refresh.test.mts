import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

interface Weekly {
  week: number;
  pointsFor: number;
  pointsAgainst: number;
  result: string;
  provisional?: boolean;
  opponentTeamId: number;
}

interface TeamRow {
  teamId: number;
  record: { wins: number; losses: number };
  pointsFor: number;
  pointsAgainst: number;
  rank: number;
  playoffSeed: number;
  weekly: Weekly[];
  seasonStats: { highScore: number; lowScore: number; gamesScored: number };

}

interface Standing {
  teamId: number;
  rank: number;
  playoffSeed: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
}

interface LeagueFile {
  meta: { currentWeek: number; weekInProgress: { week: number; final: boolean; label: string } };
  standings: Standing[];
  teams: TeamRow[];
}

interface ModelTeam {
  id: number;
  wins: number;
  losses: number;
  pf: number;
}

interface ProjectedRow {
  teamId: number;
  record: string;
  points_for: number;
  playoff_odds: number;
  avg_seed: number;
  projected_rank: number;
}

const league = JSON.parse(readFileSync(join(root, "data/league-all-teams.json"), "utf8")) as LeagueFile;
const model = JSON.parse(readFileSync(join(root, "data/playoff-model.json"), "utf8")) as { teams: ModelTeam[] };
const projected = JSON.parse(readFileSync(join(root, "data/projected-standings.json"), "utf8")) as { standings: ProjectedRow[] };

const round2 = (n: number) => Math.round(n * 100) / 100;

test("the standings, weekly totals and regular season model agree after a refresh", () => {
  const { currentWeek, weekInProgress } = league.meta;
  assert.equal(weekInProgress.week, currentWeek);
  assert.equal(typeof weekInProgress.final, "boolean");
  assert.ok(weekInProgress.label.length > 0);
  for (const team of league.teams) {
    assert.equal(new Set(team.weekly.map((w) => w.week)).size, team.weekly.length);
    for (const week of team.weekly) {
      assert.ok(week.week <= currentWeek);
      const opponent = league.teams.find((row) => row.teamId === week.opponentTeamId);
      const mirror = opponent?.weekly.find((w) => w.week === week.week);
      assert.equal(mirror?.opponentTeamId, team.teamId);
      assert.equal(mirror?.pointsAgainst, week.pointsFor);
      assert.equal(mirror?.pointsFor, week.pointsAgainst);
    }
    assert.equal(team.pointsFor, round2(team.weekly.reduce((sum, row) => sum + row.pointsFor, 0)));
    assert.equal(team.pointsAgainst, round2(team.weekly.reduce((sum, row) => sum + row.pointsAgainst, 0)));
    assert.equal(team.record.wins, team.weekly.filter((row) => row.result === "W").length);
    assert.equal(team.record.losses, team.weekly.filter((row) => row.result === "L").length);
    assert.equal(team.seasonStats.gamesScored, team.weekly.filter((row) => !row.provisional).length);
    assert.equal(team.seasonStats.highScore, Math.max(...team.weekly.map((row) => row.pointsFor)));
    assert.equal(team.playoffSeed, team.rank);

    const standing = league.standings.find((row) => row.teamId === team.teamId);
    assert.ok(standing);
    assert.equal(standing.pointsFor, team.pointsFor);
    assert.equal(standing.pointsAgainst, team.pointsAgainst);
    assert.equal(standing.wins, team.record.wins);
    assert.equal(standing.losses, team.record.losses);
    assert.equal(standing.rank, team.rank);
    assert.equal(standing.playoffSeed, team.rank);

    const modelTeam = model.teams.find((row) => row.id === team.teamId);
    assert.ok(modelTeam);
    assert.equal(modelTeam.pf, team.pointsFor);
    assert.equal(modelTeam.wins, team.record.wins);
    assert.equal(modelTeam.losses, team.record.losses);
  }

  const byRule = [...league.teams].sort((a, b) => b.record.wins - a.record.wins || b.pointsFor - a.pointsFor);
  byRule.forEach((team, index) => assert.equal(team.rank, index + 1, `team ${team.teamId}`));

});

test("projected standings use the final records and rank by average seed", () => {
  assert.ok(!("week8Treatment" in projected));
  assert.equal(projected.standings.length, league.teams.length);
  const odds = projected.standings.reduce((sum, row) => sum + row.playoff_odds, 0);
  assert.ok(Math.abs(odds - 4) < 0.02, `playoff odds sum ${odds}`);
  const bySeed = [...projected.standings].sort((a, b) => a.avg_seed - b.avg_seed || a.teamId - b.teamId);
  assert.deepEqual(
    bySeed.map((row) => row.projected_rank),
    bySeed.map((_, i) => i + 1),
  );

  const latestFinal = Math.max(...league.teams.flatMap((team) => team.weekly.filter((row) => !row.provisional).map((row) => row.week)));
  for (const row of projected.standings) {
    const team = league.teams.find((entry) => entry.teamId === row.teamId);
    assert.ok(team);
    const thru = team.weekly.filter((row) => row.week <= latestFinal && !row.provisional);
    const wins = thru.filter((row) => row.result === "W").length;
    const losses = thru.filter((row) => row.result === "L").length;
    assert.equal(row.record, `${wins}-${losses}`);
    assert.equal(row.points_for, round2(thru.reduce((sum, row) => sum + row.pointsFor, 0)));
  }
});
