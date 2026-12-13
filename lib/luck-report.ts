import { buildInjuryLuck, combineLuck, injuryGaps, injuryRoast, INJURY_ARCHIVE, type CombinedRow, type InjuryGap, type InjuryTeam, type TaggedScore } from "./injury-luck.ts";
import { GAMES, LEAGUE, TEAMS, team } from "./league.ts";
import { buildLuck, luckRoast, type LuckTeam, type MatchupHighlight, type WeekScore } from "./luck.ts";

/** Full draft slots and points-since-add are not in the files, and the league draft is not public. */
export const DRAFT_GAP = {
  available: false as const,
  reason:
    "The 2026 draft board is not in the league files. ESPN's draft view for this league is private without a login cookie, so picks, keepers, and injured early selections are not graded.",
};

export const WAIVER_GAP = {
  available: false as const,
  reason:
    "Points since a waiver or free-agent add are not in the league files. Season points on a current roster include weeks scored for another team, so they are not a pickup ranking.",
};

export interface SeasonLuckTeam extends LuckTeam {
  name: string;
  abbrev: string;
  roast: string;
  injuryLine: string;
  injury: InjuryTeam;
  combined: CombinedRow;
}

export interface SeasonLuckReport {
  season: number;
  throughWeek: number;
  currentWeek: number;
  inProgress: boolean;
  weeks: number[];
  teams: SeasonLuckTeam[];
  highlights: {
    heists: MatchupHighlight[];
    robbed: MatchupHighlight[];
    blowouts: MatchupHighlight[];
  };
  draft: typeof DRAFT_GAP;
  waivers: typeof WAIVER_GAP;
  injuryWeeks: number[];
  injuryGaps: InjuryGap[];
  combined: CombinedRow[];
  playedWhileTagged: TaggedScore[];
}

/** Final weeks only. A live week can sit on a roster before it is in the record book. */
export function seasonWeekLines(): WeekScore[] {
  const final = new Set(GAMES.map((game) => game.week));
  const lines: WeekScore[] = [];
  for (const entry of TEAMS) {
    for (const week of entry.weekly) {
      if (!final.has(week.week) || week.provisional) continue;
      lines.push({
        teamId: entry.id,
        week: week.week,
        score: week.pf,
        opponentId: week.opponentId,
        opponentScore: week.pa,
        result: week.result,
      });
    }
  }
  return lines;
}

function currentRates() {
  const rates: { playerId: string; seasonAverage: number }[] = [];
  const seen = new Set<string>();
  for (const entry of TEAMS) {
    for (const player of [...entry.roster.starters, ...entry.roster.bench, ...entry.roster.ir]) {
      if (!player.playerId || !player.seasonAverage || player.seasonAverage <= 0 || seen.has(player.playerId)) continue;
      seen.add(player.playerId);
      rates.push({ playerId: player.playerId, seasonAverage: player.seasonAverage });
    }
  }
  return rates;
}

export function seasonLuckReport(): SeasonLuckReport {
  const lines = seasonWeekLines();
  const built = buildLuck(lines);
  const weeks = [...new Set(lines.map((line) => line.week))].sort((a, b) => a - b);
  const throughWeek = weeks.at(-1) ?? 0;
  const inProgress = LEAGUE.provisionalLabel != null;
  const injuryWeeks = INJURY_ARCHIVE.weeks.map((week) => week.week).filter((week) => week <= throughWeek);
  const injury = buildInjuryLuck({
    weeks: INJURY_ARCHIVE.weeks.filter((week) => injuryWeeks.includes(week.week)),
    rates: INJURY_ARCHIVE.rates,
    fallback: currentRates(),
    teamIds: TEAMS.map((entry) => entry.id),
  });
  const injuryById = new Map(injury.teams.map((row) => [row.teamId, row]));
  const combined = combineLuck(
    built.teams.map((row) => ({
      teamId: row.teamId,
      scheduleDelta: row.schedule.delta,
      injuryPoints: injuryById.get(row.teamId)?.pointsLost ?? 0,
    })),
  );
  const combinedById = new Map(combined.map((row) => [row.teamId, row]));
  return {
    season: LEAGUE.season,
    throughWeek,
    currentWeek: LEAGUE.week,
    inProgress,
    weeks,
    teams: built.teams.map((row) => {
      const injuryRow = injuryById.get(row.teamId)!;
      return {
        ...row,
        name: team(row.teamId).name,
        abbrev: team(row.teamId).abbrev,
        roast: luckRoast({
          seed: row.teamId,
          wins: row.wins,
          losses: row.losses,
          ties: row.ties,
          expectedWins: row.expectedWins,
          luck: row.luck,
          belowMedianWins: row.belowMedianWins,
          aboveMedianLosses: row.aboveMedianLosses,
          closeWins: row.closeWins,
          closeLosses: row.closeLosses,
          closeTies: row.closeTies,
          scheduleDelta: row.schedule.delta,
          averageScheduleWins: row.schedule.averageWins,
          scheduleSamples: row.schedule.samples,
        }),
        injuryLine: injuryRoast(injuryRow, row.teamId),
        injury: injuryRow,
        combined: combinedById.get(row.teamId)!,
      };
    }),
    highlights: built.highlights,
    draft: DRAFT_GAP,
    waivers: WAIVER_GAP,
    injuryWeeks,
    injuryGaps: injuryGaps(injuryWeeks, throughWeek, LEAGUE.week, inProgress),
    combined,
    playedWhileTagged: injury.played,
  };
}
