/** How a scoreboard game is allowed to look. Derived from the schedule row, never guessed. */
export type MatchupState = "projected" | "live" | "final";
export const SEMIS = 15;
export const FINALS = SEMIS + 1;

export interface WeekGame {
  homeTeamId: number;
  awayTeamId: number;
  homeProjected?: number | null;
  awayProjected?: number | null;
  homeCurrentPoints?: number | null;
  awayCurrentPoints?: number | null;
  winner?: string | null;
  status?: string | null;
  week?: number;
  margin?: number | null;
  matchupPeriod?: number;
  scoringPeriods?: number[];
  playoffTierType?: string;
  homeScore?: number | null;
  awayScore?: number | null;
  homeTotalPoints?: number | null;
  awayTotalPoints?: number | null;
}

export interface WeekPairings {
  week: number;
  games: WeekGame[];
}

export interface ScoreboardSelection {
  currentWeek: number;
  /** Null when `schedule.week{N}` is missing. An empty array means the key is there and has no games. */
  current: WeekGame[] | null;
  nextWeek: number;
  /** Null when neither the schedule nor the extra pairings list has next week. */
  next: WeekGame[] | null;
}

export interface ProjectionActual {
  homeId: number;
  awayId: number;
  homeProjected: number;
  awayProjected: number;
  homeActual: number;
  awayActual: number;
  homeDelta: number;
  awayDelta: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** `schedule.week{N}` only. A missing key is null, including when an older `week8` array is still on the file. */
export function gamesForWeek(schedule: { [key: string]: unknown }, week: number): WeekGame[] | null {
  const found = schedule[`week${week}`];
  if (!Array.isArray(found)) return null;
  return found as WeekGame[];
}

/**
 * Current week from `meta.currentWeek`. Next week uses that week's schedule key when it
 * exists, otherwise pairings passed in from another data file (the playoff model).
 */
export function selectScoreboard(
  schedule: { [key: string]: unknown },
  currentWeek: number,
  extras: WeekPairings[] = [],
): ScoreboardSelection {
  const nextWeek = currentWeek + 1;
  const scheduledNext = gamesForWeek(schedule, nextWeek);
  const extra = extras.find((row) => row.week === nextWeek)?.games;
  let current = gamesForWeek(schedule, currentWeek);
  let next = scheduledNext ?? (extra?.length ? extra : null);
  // Some refreshes use NFL weeks as keys, others use ESPN matchup periods.
  // The second leg is an updated cumulative score, not another game.
  if (currentWeek === SEMIS || currentWeek === FINALS) {
    const opening = gamesForWeek(schedule, SEMIS);
    const second = gamesForWeek(schedule, FINALS);
    if (currentWeek === FINALS && !second && opening?.some((g) =>
      g.scoringPeriods?.includes(currentWeek) && matchupState(g) === "live")) {
      current = opening;
    }
    if (opening && second) {
      const continuation = (game: WeekGame) => game.matchupPeriod === SEMIS ||
        (game.matchupPeriod == null && opening.some((first) => sameTeams(first, game)));
      const updates = second.filter(continuation);
      if (updates.length) {
        current = opening.map((first) => {
          const update = updates.find((g) => sameTeams(first, g));
          return update && matchupState(update) !== "projected"
            ? { ...update, matchupPeriod: SEMIS, scoringPeriods: first.scoringPeriods ?? [SEMIS, FINALS], playoffTierType: update.playoffTierType ?? first.playoffTierType }
            : first;
        });
        if (currentWeek === SEMIS) next = null;
      }
    }
  }
  return { currentWeek, current, nextWeek, next };
}

export function sameTeams(a: WeekGame, b: WeekGame) {
  return (a.homeTeamId === b.homeTeamId && a.awayTeamId === b.awayTeamId)
    || (a.homeTeamId === b.awayTeamId && a.awayTeamId === b.homeTeamId);
}

export function weekSummary({ current, currentWeek }: ScoreboardSelection) {
  const states = current?.map(matchupState) ?? [];
  const live = states.includes("live");
  const phase = !states.length ? "not posted" : states.every((s) => s === "final") ? "final"
    : live || states.includes("final") ? "in progress" : "scheduled";
  const period = current?.[0]?.matchupPeriod ?? current?.[0]?.scoringPeriods?.[0] ?? currentWeek;
  const roundLabel = period === SEMIS ? "Semifinals · NFL Weeks 15–16"
    : period === FINALS || period === FINALS + 1 ? "Championship · NFL Week 17" : undefined;
  return { statusLabel: `Week ${currentWeek} ${phase}`, live, roundLabel };
}

/** Projected until the row says the week started. A decided winner or status "final" is final. */
export function matchupState(game: WeekGame): MatchupState {
  const winner = (game.winner ?? "").toUpperCase();
  if (winner === "HOME" || winner === "AWAY") return "final";
  const status = (game.status ?? "").toLowerCase();
  if (status === "final") return (game.scoringPeriods?.length ?? 0) > 1 || game.matchupPeriod === SEMIS ? "live" : "final";
  if (status === "in-progress" || status === "live") return "live";
  if (game.homeCurrentPoints || game.awayCurrentPoints) return "live";
  return "projected";
}

/** ESPN totalPoints can be zero throughout a live game. Never use it as a live fallback. */
export function scoredGame(game: WeekGame) {
  const state = matchupState(game);
  const side = (key: "home" | "away") => ({
    teamId: game[`${key}TeamId`],
    projected: game[`${key}Projected`] ?? undefined,
    points: state === "projected" ? undefined : game[`${key}CurrentPoints`] ??
      (state === "final" ? game[`${key}Score`] ?? game[`${key}TotalPoints`] ?? undefined : undefined),
  });
  return { state, home: side("home"), away: side("away") };
}

/** Label for the record book from the weeks that are actually in the finals, not currentWeek - 1. */
export function recordBookLabel(weeks: number[]) {
  if (weeks.length === 0) return "No finals yet";
  const min = Math.min(...weeks);
  const max = Math.max(...weeks);
  return min === max ? `Week ${min}` : `Weeks ${min}–${max}`;
}

/** Actual minus projected, only for games that already have both numbers. */
export function projectionActual(games: WeekGame[]): ProjectionActual[] {
  return games.flatMap((game) => {
    if (matchupState(game) === "projected" || (game.scoringPeriods?.length ?? 0) > 1) return [];
    const homeProjected = game.homeProjected;
    const awayProjected = game.awayProjected;
    const homeActual = game.homeCurrentPoints;
    const awayActual = game.awayCurrentPoints;
    if (homeProjected == null || awayProjected == null || homeActual == null || awayActual == null) return [];
    return [
      {
        homeId: game.homeTeamId,
        awayId: game.awayTeamId,
        homeProjected,
        awayProjected,
        homeActual,
        awayActual,
        homeDelta: round2(homeActual - homeProjected),
        awayDelta: round2(awayActual - awayProjected),
      },
    ];
  });
}
