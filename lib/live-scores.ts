import { franchiseAbbrev, franchiseName } from "./names.ts";
import type { MatchupState } from "./week-state.ts";

export const DEFAULT_ESPN_LEAGUE_ID = "12115010";
export const DEFAULT_ESPN_SEASON = 2026;
export const LIVE_SCORES_POLL_INTERVAL_MS = 60_000;
export const LIVE_SCORES_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=30";

export type LiveWinner = "HOME" | "AWAY" | "TIE" | "UNDECIDED";

export type PlayerScores = Record<string, { score?: number; projection?: number }>;

export interface LiveMatchupSide {
  teamId: number;
  /** Weekly stats by ESPN player ID, never cumulative matchup totals. */
  players?: PlayerScores;
  teamName?: string;
  teamAbbrev?: string;
  /** Current matchup points once the slate is underway or final; null while pregame. */
  totalPoints: number | null;
  /** Single-week live projection when ESPN provides one. */
  projectedPoints: number | null;
  /** Full matchup-period live projection on multi-week playoff matchups. */
  matchupProjectedPoints?: number | null;
}

export interface LiveMatchupScore {
  id?: number;
  matchupPeriodId: number;
  scoringPeriods: number[];
  homeTeamId: number;
  awayTeamId: number;
  home: LiveMatchupSide;
  away: LiveMatchupSide;
  status: MatchupState;
  winner: LiveWinner;
  playoffTierType?: string;
}

export interface LiveScoresActiveResponse {
  live: true;
  season: number;
  leagueId: string;
  scoringPeriodId: number;
  matchupPeriodId: number;
  fetchedAt: string;
  matchups: LiveMatchupScore[];
}

export interface LiveScoresFallbackResponse {
  live: false;
  reason: string;
  fetchedAt: string;
}

export type LiveScoresResponse = LiveScoresActiveResponse | LiveScoresFallbackResponse;

export interface TeamDirectoryEntry {
  name: string;
  abbrev: string;
}

export interface NormalizeEspnOptions {
  season: number;
  leagueId: string;
  fetchedAt: string;
  teamDirectory?: ReadonlyMap<number, TeamDirectoryEntry>;
  /** Current board matchup period and live flag from static data, used only to disambiguate an all-0 live slate. */
  boardMatchupPeriod?: number;
  boardLive?: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function finiteNum(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function positiveInt(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : finiteNum(value);
  return typeof n === "number" && Number.isInteger(n) && n >= 1 ? n : null;
}

export function espnLeagueUrl(
  season: number = DEFAULT_ESPN_SEASON,
  leagueId: string = DEFAULT_ESPN_LEAGUE_ID,
  baseUrl = "https://lm-api-reads.fantasy.espn.com",
) {
  const origin = baseUrl.replace(/\/+$/, "");
  return `${origin}/apis/v3/games/ffl/seasons/${season}/segments/0/leagues/${encodeURIComponent(leagueId)}?view=mMatchupScore&view=mTeam&view=mScoreboard&view=mMatchup&view=mRoster`;
}

export function buildEspnCookieHeader(espnS2?: string | null, espnSwid?: string | null): string | null {
  const s2 = espnS2?.trim();
  const swid = espnSwid?.trim();
  if (!s2 || !swid) return null;
  return `espn_s2=${s2}; SWID=${swid}`;
}

function parseWinner(value: unknown): LiveWinner {
  const upper = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (upper === "HOME" || upper === "AWAY" || upper === "TIE") return upper;
  return "UNDECIDED";
}

function periodNumbers(pointsByPeriod: Record<string, unknown> | null): number[] {
  if (!pointsByPeriod) return [];
  return Object.keys(pointsByPeriod)
    .map((key) => Number(key))
    .filter((key) => Number.isInteger(key) && key >= 1)
    .sort((a, b) => a - b);
}

function sumPeriods(pointsByPeriod: Record<string, unknown> | null, filter?: (period: number) => boolean): number | null {
  const keys = periodNumbers(pointsByPeriod).filter((period) => (filter ? filter(period) : true));
  if (keys.length === 0 || !pointsByPeriod) return null;
  let total = 0;
  let count = 0;
  for (const key of keys) {
    const val = finiteNum(pointsByPeriod[String(key)]);
    if (val != null) {
      total += val;
      count += 1;
    }
  }
  return count > 0 ? round2(total) : null;
}

function weeklyPlayers(side: Record<string, unknown>, teamRoster: unknown, week: number, season: number) {
  const players: PlayerScores = {};
  const slots = new Map<string, number>();
  // Matchup stats take precedence, but mRoster can fill a missing field or bench entry.
  for (const raw of [teamRoster, side.rosterForCurrentScoringPeriod]) {
    const roster = asRecord(raw);
    if (!Array.isArray(roster?.entries)) continue;
    for (const item of roster.entries) {
      const entry = asRecord(item);
      const pool = asRecord(entry?.playerPoolEntry);
      const player = asRecord(pool?.player);
      const id = String(entry?.playerId ?? player?.id ?? pool?.id);
      if (!/^-?\d+$/.test(id)) continue; // D/ST IDs are negative.
      const slot = finiteNum(entry?.lineupSlotId);
      if (slot != null) slots.set(id, slot);
      if (!Array.isArray(player?.stats)) continue;
      for (const rawStat of player.stats) {
        const stat = asRecord(rawStat);
        if (stat?.scoringPeriodId !== week || (stat.seasonId != null && stat.seasonId !== season)) continue;
        const points = finiteNum(stat.appliedTotal);
        if (points == null) continue;
        if (stat.statSourceId === 0) (players[id] ??= {}).score = round2(points);
        if (stat.statSourceId === 1) (players[id] ??= {}).projection = round2(points);
      }
    }
  }
  const starters = [...slots].filter(([, slot]) => slot !== 20 && slot !== 21);
  const projections = starters.map(([id]) => players[id]?.projection);
  const projected = projections.length && projections.every((p) => p != null)
    ? round2(projections.reduce((sum, p) => sum + p, 0)) : null;
  return { players, projected, started: Object.values(players).some((p) => p.score) };
}

function extractSideScore(
  side: Record<string, unknown>,
  teamId: number,
  scoringPeriodId: number,
  state: MatchupState,
  weekly: ReturnType<typeof weeklyPlayers>,
  teamMeta?: TeamDirectoryEntry,
): LiveMatchupSide {
  const byPeriod = asRecord(side.pointsByScoringPeriod);
  const adjustment = finiteNum(side.adjustment) ?? 0;
  const liveRaw = finiteNum(side.totalPointsLive);
  const totalRaw = finiteNum(side.totalPoints);
  const allPeriodsSum = sumPeriods(byPeriod);
  const priorPeriodsSum = sumPeriods(byPeriod, (period) => period < scoringPeriodId) ?? 0;

  let totalPoints: number | null = null;
  if (state === "final") {
    const finalTotal =
      totalRaw ??
      liveRaw ??
      (allPeriodsSum != null ? round2(allPeriodsSum + adjustment) : null);
    totalPoints = finalTotal != null ? round2(finalTotal) : null;
  } else if (state === "live") {
    if (liveRaw != null) {
      // Between legs of a two-week playoff matchup, totalPointsLive may reset to 0 before kickoff while leg 1 is in pointsByScoringPeriod.
      if (liveRaw === 0 && priorPeriodsSum !== 0 && byPeriod?.[String(scoringPeriodId)] == null) {
        totalPoints = round2(priorPeriodsSum + adjustment);
      } else {
        totalPoints = round2(liveRaw);
      }
    } else if (allPeriodsSum != null) {
      totalPoints = round2(allPeriodsSum + adjustment);
    } else {
      totalPoints = 0;
    }
  }

  const rawLiveProj = finiteNum(side.totalProjectedPointsLive);
  let projectedPoints: number | null = null;
  let matchupProjectedPoints: number | null | undefined;
  if (rawLiveProj != null) {
    if (priorPeriodsSum !== 0 && rawLiveProj >= priorPeriodsSum) {
      projectedPoints = round2(rawLiveProj - priorPeriodsSum);
      matchupProjectedPoints = round2(rawLiveProj);
    } else {
      projectedPoints = round2(rawLiveProj);
    }
  } else {
    projectedPoints = weekly.projected;
  }

  return {
    teamId,
    ...(Object.keys(weekly.players).length ? { players: weekly.players } : {}),
    ...(teamMeta ? { teamName: teamMeta.name, teamAbbrev: teamMeta.abbrev } : {}),
    totalPoints,
    projectedPoints,
    ...(matchupProjectedPoints !== undefined ? { matchupProjectedPoints } : {}),
  };
}

export function normalizeEspnScoreboard(raw: unknown, options: NormalizeEspnOptions): LiveScoresResponse {
  const { season, leagueId, fetchedAt, teamDirectory, boardMatchupPeriod, boardLive } = options;
  const root = asRecord(raw);
  if (!root) {
    return { live: false, reason: "invalid_espn_payload", fetchedAt };
  }

  const statusObj = asRecord(root.status);
  const scoringPeriodId = positiveInt(root.scoringPeriodId) ?? positiveInt(statusObj?.latestScoringPeriod);
  const matchupPeriodId = positiveInt(statusObj?.currentMatchupPeriod) ?? scoringPeriodId;
  const schedule = Array.isArray(root.schedule) ? root.schedule : null;

  if (scoringPeriodId == null || matchupPeriodId == null || !schedule) {
    return { live: false, reason: "invalid_espn_payload", fetchedAt };
  }

  const teamsMap = new Map<number, TeamDirectoryEntry>();
  const rosters = new Map<number, unknown>();
  if (teamDirectory) {
    for (const [id, entry] of teamDirectory) teamsMap.set(id, entry);
  }
  if (Array.isArray(root.teams)) {
    for (const item of root.teams) {
      const t = asRecord(item);
      const id = positiveInt(t?.id);
      if (id == null) continue;
      rosters.set(id, t?.roster);
      const existing = teamsMap.get(id);
      const espnNameRaw =
        typeof t?.name === "string" && t.name.trim()
          ? t.name
          : [t?.location, t?.nickname].filter((part): part is string => typeof part === "string" && part.trim() !== "").join(" ");
      const espnAbbrevRaw = typeof t?.abbrev === "string" ? t.abbrev : null;
      teamsMap.set(id, {
        name: franchiseName(id, existing?.name ?? espnNameRaw, espnNameRaw || null),
        abbrev: franchiseAbbrev(id, existing?.abbrev ?? (espnAbbrevRaw ?? ""), espnAbbrevRaw),
      });
    }
  }

  const currentRows: {
    id?: number;
    home: Record<string, unknown>;
    away: Record<string, unknown>;
    homeTeamId: number;
    awayTeamId: number;
    homeWeekly: ReturnType<typeof weeklyPlayers>;
    awayWeekly: ReturnType<typeof weeklyPlayers>;
    winner: LiveWinner;
    playoffTierType?: string;
    scoringPeriods: number[];
  }[] = [];

  for (const item of schedule) {
    const row = asRecord(item);
    if (!row || positiveInt(row.matchupPeriodId) !== matchupPeriodId) continue;
    const home = asRecord(row.home);
    const away = asRecord(row.away);
    const homeTeamId = positiveInt(home?.teamId);
    const awayTeamId = positiveInt(away?.teamId);
    if (!home || !away || homeTeamId == null || awayTeamId == null) continue;

    const periods = new Set<number>([
      ...periodNumbers(asRecord(home.pointsByScoringPeriod)),
      ...periodNumbers(asRecord(away.pointsByScoringPeriod)),
    ]);
    periods.add(scoringPeriodId);

    currentRows.push({
      id: positiveInt(row.id) ?? undefined,
      home,
      away,
      homeTeamId,
      awayTeamId,
      homeWeekly: weeklyPlayers(home, rosters.get(homeTeamId), scoringPeriodId, season),
      awayWeekly: weeklyPlayers(away, rosters.get(awayTeamId), scoringPeriodId, season),
      winner: parseWinner(row.winner),
      playoffTierType: typeof row.playoffTierType === "string" ? row.playoffTierType : undefined,
      scoringPeriods: [...periods].sort((a, b) => a - b),
    });
  }

  if (currentRows.length === 0) {
    return { live: false, reason: "no_current_matchups", fetchedAt };
  }

  const slateStarted =
    (boardLive === true && boardMatchupPeriod === matchupPeriodId) ||
    currentRows.some((row) => {
      if (row.winner !== "UNDECIDED" || row.homeWeekly.started || row.awayWeekly.started) return true;
      for (const side of [row.home, row.away]) {
        const livePts = finiteNum(side.totalPointsLive);
        if (livePts != null && livePts !== 0) return true;
        const periodSum = sumPeriods(asRecord(side.pointsByScoringPeriod));
        if (periodSum != null && periodSum !== 0) return true;
      }
      return false;
    });

  const matchups: LiveMatchupScore[] = currentRows.map((row) => {
    const state: MatchupState =
      row.winner !== "UNDECIDED" ? "final" : slateStarted ? "live" : "projected";
    return {
      ...(row.id != null ? { id: row.id } : {}),
      matchupPeriodId,
      scoringPeriods: row.scoringPeriods,
      homeTeamId: row.homeTeamId,
      awayTeamId: row.awayTeamId,
      home: extractSideScore(row.home, row.homeTeamId, scoringPeriodId, state, row.homeWeekly, teamsMap.get(row.homeTeamId)),
      away: extractSideScore(row.away, row.awayTeamId, scoringPeriodId, state, row.awayWeekly, teamsMap.get(row.awayTeamId)),
      status: state,
      winner: row.winner,
      ...(row.playoffTierType ? { playoffTierType: row.playoffTierType } : {}),
    };
  });

  return {
    live: true,
    season,
    leagueId,
    scoringPeriodId,
    matchupPeriodId,
    fetchedAt,
    matchups,
  };
}

export interface FetchEspnLiveScoresOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  teamDirectory?: ReadonlyMap<number, TeamDirectoryEntry>;
  boardMatchupPeriod?: number;
  boardLive?: boolean;
  timeoutMs?: number;
}

export async function fetchEspnLiveScores(options: FetchEspnLiveScoresOptions = {}): Promise<LiveScoresResponse> {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const fetchedAt = (options.now ? options.now() : new Date()).toISOString();

  const leagueId = env.ESPN_LEAGUE_ID?.trim() || DEFAULT_ESPN_LEAGUE_ID;
  const season = positiveInt(env.ESPN_SEASON) ?? DEFAULT_ESPN_SEASON;
  const cookie = buildEspnCookieHeader(env.ESPN_S2, env.ESPN_SWID);

  if (!cookie) {
    return { live: false, reason: "missing_credentials", fetchedAt };
  }

  const baseUrl = env.ESPN_API_BASE_URL?.trim() || "https://lm-api-reads.fantasy.espn.com";
  const url = espnLeagueUrl(season, leagueId, baseUrl);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Cookie: cookie,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 8_000),
    });
  } catch {
    return { live: false, reason: "espn_network_error", fetchedAt };
  }

  if (!response.ok) {
    return { live: false, reason: `espn_http_${response.status}`, fetchedAt };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { live: false, reason: "espn_invalid_json", fetchedAt };
  }

  return normalizeEspnScoreboard(payload, {
    season,
    leagueId,
    fetchedAt,
    teamDirectory: options.teamDirectory,
    boardMatchupPeriod: options.boardMatchupPeriod,
    boardLive: options.boardLive,
  });
}

export interface MatchupOverlayTarget {
  homeId: number;
  awayId: number;
  period?: number;
  week?: number;
}

/** Match an active-week board pairing against normalized live ESPN matchups without touching other weeks. */
export function findLiveMatchup(
  live: LiveScoresResponse | null | undefined,
  target: MatchupOverlayTarget,
): LiveMatchupScore | null {
  if (!live || !live.live) return null;

  return (
    live.matchups.find((row) => {
      const samePairing =
        (row.homeTeamId === target.homeId && row.awayTeamId === target.awayId) ||
        (row.homeTeamId === target.awayId && row.awayTeamId === target.homeId);
      if (!samePairing) return false;

      if (target.period != null) {
        return row.matchupPeriodId === target.period;
      }
      if (target.week != null) {
        return (
          live.scoringPeriodId === target.week ||
          row.matchupPeriodId === target.week ||
          row.scoringPeriods.includes(target.week)
        );
      }
      return true;
    }) ?? null
  );
}

/** Matchup totals can span two legs; player lines must match the exact NFL week. */
export function overlayPlayers<T extends { playerId?: string; score?: number; projection?: number }>(
  saved: T[], live: LiveScoresResponse | null, teamId: number, week: number,
): T[] {
  if (!live?.live || live.scoringPeriodId !== week) return saved;
  const matchup = live.matchups.find((m) => m.homeTeamId === teamId || m.awayTeamId === teamId);
  const players = (matchup?.homeTeamId === teamId ? matchup.home : matchup?.away)?.players;
  if (!players) return saved;
  return saved.map((p) => {
    const stats = p.playerId && players[p.playerId];
    return stats ? { ...p, ...stats } : p;
  });
}

export interface OverlayableSide {
  teamId: number;
  points?: number;
  projected?: number;
}

export interface OverlayableMatchup<TSide extends OverlayableSide = OverlayableSide> {
  homeId: number;
  awayId: number;
  week: number;
  period: number;
  state: MatchupState;
  left: TSide;
  right: TSide;
}

export function overlayLiveMatchup<T extends OverlayableMatchup>(
  matchup: T,
  live: LiveScoresResponse | null | undefined,
): T {
  const found = findLiveMatchup(live, matchup);
  if (!found) return matchup;

  const updateSide = <S extends OverlayableSide>(side: S): S => {
    const liveSide = found.home.teamId === side.teamId ? found.home : found.away;
    const nextPoints =
      found.status === "projected"
        ? undefined
        : liveSide.totalPoints != null
          ? liveSide.totalPoints
          : side.points;
    const nextProjected = liveSide.projectedPoints != null ? liveSide.projectedPoints : side.projected;
    return {
      ...side,
      points: nextPoints,
      projected: nextProjected,
    };
  };

  return {
    ...matchup,
    state: found.status,
    left: updateSide(matchup.left),
    right: updateSide(matchup.right),
  };
}
