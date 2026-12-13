import archive from "../data/injury-snapshots.json" with { type: "json" };

/** Tags that count as a missed game. Questionable and suspended do not. */
export const INJURY_TAGS = ["IR", "Out", "Doubtful"] as const;

const STARTER_SLOTS = new Set(["QB", "RB", "WR", "TE", "FLEX", "D/ST", "K"]);
const INJURY_TAG_SET = new Set<string>(INJURY_TAGS);

export interface InjuryPlayerWeek {
  teamId: number;
  playerId: string | null;
  name: string;
  position: string;
  slot: string;
  status: string;
  score: number | null;
  byeWeek: number | null;
  projection: number | null;
}

export interface InjuryWeek {
  week: number;
  asOf: string;
  note: string;
  players: InjuryPlayerWeek[];
}

export interface InjuryRate {
  playerId: string;
  name: string;
  seasonAverage: number;
  seasonPoints: number | null;
}

export interface InjuryArchive {
  season: number;
  description: string;
  weeks: InjuryWeek[];
  rates: InjuryRate[];
}

export const INJURY_ARCHIVE = archive as InjuryArchive;

export interface InjuryGap {
  weeks: string;
  reason: string;
}

/** Weeks the repo cannot price. Counted weeks are the Monday snapshots in the archive. */
export const HISTORICAL_GAPS: InjuryGap[] = [
  { weeks: "1–7", reason: "No roster snapshot from those weeks is in the repo." },
  { weeks: "8", reason: "The week 8 snapshot has injury tags and no player scores, so a missed game cannot be checked." },
  { weeks: "9", reason: "The only week 9 snapshot is Thursday night. Sunday tags and scores are not in it." },
  { weeks: "12", reason: "The only week 12 snapshot is Wednesday, before kickoff. Every score is still 0, so it is not a missed-game record." },
];

const EXPLAINED_WEEKS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 12]);

export interface FallbackRate {
  playerId: string;
  seasonAverage: number;
}

export interface TaggedScore {
  week: number;
  teamId: number;
  name: string;
  status: string;
  score: number;
}

export interface InjuryPlayerTotal {
  name: string;
  playerId: string | null;
  points: number;
  games: number;
  starts: number;
  statuses: string[];
  weeks: number[];
  unvaluedGames: number;
}

export interface InjuryTeam {
  teamId: number;
  /** 1 is the fewest valued points lost. */
  rank: number;
  pointsLost: number;
  games: number;
  starts: number;
  unvaluedGames: number;
  players: InjuryPlayerTotal[];
  played: TaggedScore[];
}

export interface CombinedRow {
  teamId: number;
  scheduleDelta: number;
  injuryPoints: number;
  scheduleZ: number;
  injuryZ: number;
  combined: number;
  rank: number;
}

export interface InjuryBuild {
  teams: InjuryTeam[];
  played: TaggedScore[];
}

const pick = <T,>(options: T[], seed: number) => options[Math.abs(Math.trunc(seed)) % options.length];

/** One decimal, half away from zero. */
export function formatInjuryPoints(n: number) {
  const shifted = Number(`${Math.abs(n)}e1`);
  const rounded = Number(`${Math.round(shifted)}e-1`);
  const body = rounded.toFixed(1);
  return n < 0 && rounded !== 0 ? `−${body}` : body;
}

export function populationZ(values: number[]) {
  if (!values.length) return [];
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  const deviation = Math.sqrt(variance);
  if (deviation === 0) return values.map(() => 0);
  return values.map((value) => (value - mean) / deviation);
}

/**
 * Combined score is the schedule-luck z-score plus the injury-luck z-score.
 * Injury luck uses minus the points lost, so fewer points lost is the lucky direction.
 * A higher score ranks luckier. It is not a win total.
 */
export function combineLuck(rows: { teamId: number; scheduleDelta: number; injuryPoints: number }[]): CombinedRow[] {
  const scheduleZ = populationZ(rows.map((row) => row.scheduleDelta));
  const injuryZ = populationZ(rows.map((row) => -row.injuryPoints));
  const built = rows.map((row, index) => ({
    teamId: row.teamId,
    scheduleDelta: row.scheduleDelta,
    injuryPoints: row.injuryPoints,
    scheduleZ: scheduleZ[index] ?? 0,
    injuryZ: injuryZ[index] ?? 0,
    combined: (scheduleZ[index] ?? 0) + (injuryZ[index] ?? 0),
    rank: 0,
  }));
  built.sort((a, b) => b.combined - a.combined || b.scheduleDelta - a.scheduleDelta || a.injuryPoints - b.injuryPoints || a.teamId - b.teamId);
  built.forEach((row, index) => {
    row.rank = index + 1;
  });
  return built;
}

function tagPhrase(statuses: string[]) {
  const order = ["Out", "IR", "Doubtful"].filter((status) => statuses.includes(status));
  if (order.length === 0) return "Out, IR, or Doubtful";
  if (order.length === 1) return order[0];
  if (order.length === 2) return `${order[0]} or ${order[1]}`;
  return "Out, IR, or Doubtful";
}

/** One or two sentences. The points are the valued zeros only. */
export function injuryRoast(row: InjuryTeam, seed: number) {
  if (row.games === 0) return "";
  const tags = tagPhrase(row.players.flatMap((player) => player.statuses));
  const extra =
    row.unvaluedGames > 0
      ? ` ${row.unvaluedGames} more tagged ${row.unvaluedGames === 1 ? "game has" : "games have"} no per-game rate and ${row.unvaluedGames === 1 ? "stays" : "stay"} out of that total.`
      : "";
  if (row.pointsLost <= 0) {
    return `${row.unvaluedGames} tagged ${row.unvaluedGames === 1 ? "game has" : "games have"} no per-game rate, so ${row.unvaluedGames === 1 ? "it is" : "they are"} not priced.`;
  }
  const points = formatInjuryPoints(row.pointsLost);
  const lead = row.players
    .filter((player) => player.points > 0)
    .slice(0, 2)
    .map((player) => player.name);
  const who = lead.length ? lead.join(" and ") : "Those players";
  const verb = lead.length === 1 ? "leads" : "lead";
  return pick(
    [
      `${points} points from players tagged ${tags} who scored zero. ${who} ${verb} it.${extra}`,
      `${who} ${verb} ${points} points that the ${tags} tag turned into a zero.${extra}`,
    ],
    seed,
  );
}

export function injuryGaps(countedWeeks: number[], throughWeek: number, currentWeek: number, inProgress: boolean): InjuryGap[] {
  const gaps = [...HISTORICAL_GAPS];
  for (let week = 1; week <= throughWeek; week += 1) {
    if (countedWeeks.includes(week) || EXPLAINED_WEEKS.has(week)) continue;
    gaps.push({ weeks: String(week), reason: `Week ${week} is final and has no injury snapshot in the repo.` });
  }
  if (inProgress && !countedWeeks.includes(currentWeek)) {
    gaps.push({ weeks: String(currentWeek), reason: "This week is in progress and is left out." });
  }
  return gaps;
}

function rateMap(rates: InjuryRate[], fallback: FallbackRate[] | undefined) {
  const map = new Map<string, number>();
  for (const rate of rates) {
    if (rate.seasonAverage > 0) map.set(rate.playerId, rate.seasonAverage);
  }
  for (const rate of fallback ?? []) {
    if (!map.has(rate.playerId) && rate.seasonAverage > 0) map.set(rate.playerId, rate.seasonAverage);
  }
  return map;
}

/**
 * A missed game is a rostered IR, Out, or Doubtful player with a real zero, not on bye.
 * Points are that player's season average. A positive score is listed and not charged.
 * A missing score is skipped. Questionable does not count. A starter slot is a lost start.
 */
interface MissedWeek {
  week: number;
  player: InjuryPlayerWeek;
  points: number | null;
  start: boolean;
}

export function buildInjuryLuck(input: {
  weeks: InjuryWeek[];
  rates: InjuryRate[];
  fallback?: FallbackRate[];
  teamIds: number[];
}): InjuryBuild {
  const rates = rateMap(input.rates, input.fallback);
  const played: TaggedScore[] = [];
  const missed: MissedWeek[] = [];
  const seen = new Set<string>();

  for (const week of input.weeks) {
    for (const player of week.players) {
      if (!INJURY_TAG_SET.has(player.status)) continue;
      if (player.byeWeek === week.week) continue;
      const identity = player.playerId ?? player.name;
      const key = `${week.week}:${player.teamId}:${identity}`;
      if (seen.has(key)) continue;
      if (typeof player.score === "number" && player.score > 0) {
        seen.add(key);
        played.push({ week: week.week, teamId: player.teamId, name: player.name, status: player.status, score: player.score });
        continue;
      }
      if (typeof player.score !== "number") continue;
      seen.add(key);
      const average = player.playerId ? rates.get(player.playerId) : undefined;
      missed.push({
        week: week.week,
        player,
        points: average != null && average > 0 ? average : null,
        start: STARTER_SLOTS.has(player.slot),
      });
    }
  }

  const teams: InjuryTeam[] = input.teamIds.map((teamId) => {
    const rows = missed.filter((row) => row.player.teamId === teamId);
    const byName = new Map<string, InjuryPlayerTotal>();
    for (const row of rows) {
      const current = byName.get(row.player.name) ?? {
        name: row.player.name,
        playerId: row.player.playerId,
        points: 0,
        games: 0,
        starts: 0,
        statuses: [],
        weeks: [],
        unvaluedGames: 0,
      };
      current.games += 1;
      if (row.start) current.starts += 1;
      if (!current.statuses.includes(row.player.status)) current.statuses.push(row.player.status);
      current.weeks.push(row.week);
      if (row.points == null) current.unvaluedGames += 1;
      else current.points += row.points;
      byName.set(row.player.name, current);
    }
    const players = [...byName.values()].sort((a, b) => b.points - a.points || b.games - a.games || a.name.localeCompare(b.name));
    return {
      teamId,
      rank: 0,
      pointsLost: players.reduce((sum, player) => sum + player.points, 0),
      games: rows.length,
      starts: rows.filter((row) => row.start).length,
      unvaluedGames: rows.filter((row) => row.points == null).length,
      players,
      played: played.filter((row) => row.teamId === teamId).sort((a, b) => a.week - b.week || a.name.localeCompare(b.name)),
    };
  });

  teams.sort((a, b) => a.pointsLost - b.pointsLost || a.unvaluedGames - b.unvaluedGames || a.teamId - b.teamId);
  teams.forEach((row, index) => {
    row.rank = index + 1;
  });
  return { teams, played };
}
