import weekRaw from "../data/squad-week-points.json" with { type: "json" };
import { formatRecord, LEAGUE, TEAMS, type Player, type Team } from "./league.ts";
import { teamBriefs, type TeamBrief } from "./scenario-sim.ts";
import { scenarioSetup } from "./scenarios.ts";
import { canonicalSlot } from "./roster-board.ts";

/**
 * Who has the best squad among the Week 14 contenders, from recent form only.
 * Season totals stay on the player row and never enter the rank.
 * Nothing here is a projection, an odds figure, or a guess.
 */

export const CONTENDER_IDS = [1, 2, 3, 5, 8] as const;

export const SQUAD_METHOD =
  "Rank is the best healthy lineup's recent form, plus the recent form of the best backup quarterback, running back, receiver, and tight end, with a missing backup counting as zero.";

export const LINEUP_RULE =
  "A lineup is one quarterback, two running backs, two receivers, a tight end, a flex, a kicker, and a defense. Out and IR players stay off it. Questionable and doubtful players stay on and are flagged, and a flag does not change the total. Form counts the last three weeks twice and the last five weeks once, using only weeks the player was on that roster. A zero is a zero. Rising means the last three weeks beat the two weeks before them by at least 2 points a game.";

/** A last-3 average this far above or below the prior weeks is a trend. */
export const TREND_GAP = 2;

const RECENT_WEEKS = [9, 10, 11, 12, 13] as const;
const SLOT_ORDER = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "K", "D/ST"] as const;
const COMPARE_KEYS = ["QB", "RB1", "RB2", "WR1", "WR2", "TE", "FLEX", "K", "D/ST"] as const;
const BENCH_POSITIONS = ["QB", "RB", "WR", "TE"] as const;
const UNSTARTABLE = new Set(["Out", "IR", "PUP", "Suspension", "Suspended"]);

export type CompareKey = (typeof COMPARE_KEYS)[number];
export type RosterGroup = "starters" | "bench" | "ir";
export type Trend = "rising" | "steady" | "falling";

export interface SquadPlayer {
  id: string;
  name: string;
  position: string;
  nflTeam?: string;
  slot: string;
  status?: string;
  onBye?: boolean;
  seasonPoints?: number;
  seasonAverage?: number;
  group: RosterGroup;
  /** Points by week while this player was on this roster. Absent weeks were not rostered. */
  weeks: Record<string, number>;
}

export interface RecentSample {
  total: number;
  weeks: number;
  average: number;
}

export interface LineupSlot {
  slot: string;
  player: SquadPlayer | null;
  rate: number | null;
}

export interface BenchSpot {
  position: string;
  player: SquadPlayer | null;
  rate: number | null;
}

export interface SquadSide {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  record: string;
  /** Wins-math label. Null when the team is not in the scenario file. */
  race?: string;
  players: SquadPlayer[];
  /** Best healthy lineup by recent form. */
  lineup: LineupSlot[];
  /** Sum of last-3 averages for that lineup. A player with no such weeks adds zero. */
  last3Total: number;
  /** Sum of last-5 averages for that lineup. */
  last5Total: number;
  /** Sum of form rates for that lineup. */
  formTotal: number;
  bench: BenchSpot[];
  /** Mean of the four backup spots on recent form. A missing backup is zero. */
  benchAverage: number;
  benchCounted: number;
  score: number;
  rank: number;
  trend: Trend | null;
  injured: SquadPlayer[];
  lineupInjured: SquadPlayer[];
  roast: string;
}

export interface SlotCompare {
  key: CompareKey;
  label: string;
  cells: {
    teamId: number;
    name: string | null;
    position: string | null;
    nflTeam?: string;
    rate: number | null;
    last3: number | null;
    last5: number | null;
    trend: Trend | null;
    status?: string;
    leads: boolean;
  }[];
}

export interface SquadReport {
  method: string;
  lineupRule: string;
  recentWeeks: number[];
  last3Weeks: number[];
  last5Weeks: number[];
  priorWeeks: number[];
  seasonAsOf: string;
  recentAsOf: string;
  /** This pull has no per-player rest-of-season projections, so the page does not show any. */
  projectionNote: string;
  squads: SquadSide[];
  compare: SlotCompare[];
}

interface WeekFile {
  meta: { source: string; pulledAt: string; weeks: number[]; note: string };
  teams: Record<string, Record<string, Record<string, number>>>;
}

const weekFile = weekRaw as WeekFile;

export function squadPoints(value: number) {
  return value.toFixed(2);
}

export function canStart(player: { slot: string; status?: string | null }) {
  if (canonicalSlot(player.slot) === "IR") return false;
  if (player.status && UNSTARTABLE.has(player.status)) return false;
  return true;
}

export function recentSample(weeks: Record<string, number> | undefined, window: readonly number[]): RecentSample | null {
  if (!weeks) return null;
  const found = window.filter((week) => {
    const value = weeks[String(week)];
    return typeof value === "number" && Number.isFinite(value);
  });
  if (!found.length) return null;
  const total = found.reduce((sum, week) => sum + weeks[String(week)], 0);
  return { total, weeks: found.length, average: total / found.length };
}

export function formWindows(weeks: readonly number[]) {
  const ordered = [...weeks].sort((left, right) => left - right);
  const last5 = ordered.slice(-5);
  const last3 = last5.slice(-3);
  const prior = last5.slice(0, Math.max(0, last5.length - last3.length));
  return { last5, last3, prior };
}

/** Last three weeks count twice, last five count once. A missing last-three window leaves the last five alone. */
export function formRate(weeks: Record<string, number> | undefined, last3: readonly number[], last5: readonly number[]) {
  const three = recentSample(weeks, last3);
  const five = recentSample(weeks, last5);
  if (three && five) return (three.average * 2 + five.average) / 3;
  return five?.average ?? three?.average ?? null;
}

export function playerTrend(weeks: Record<string, number> | undefined, last3: readonly number[], prior: readonly number[]): Trend | null {
  const three = recentSample(weeks, last3);
  const before = recentSample(weeks, prior);
  if (!three || !before) return null;
  const gap = three.average - before.average;
  if (gap >= TREND_GAP) return "rising";
  if (gap <= -TREND_GAP) return "falling";
  return "steady";
}

export function trendWord(trend: Trend | null) {
  if (trend === "rising") return "rising";
  if (trend === "falling") return "falling";
  if (trend === "steady") return "steady";
  return null;
}

function positionGroup(position: string) {
  if (position === "QB" || position === "RB" || position === "WR" || position === "TE" || position === "K") return position;
  if (position === "D/ST" || position === "DST" || position === "DEF") return "DST";
  return null;
}

function combinations<T>(items: T[], count: number): T[][] {
  if (count === 0) return [[]];
  if (count > items.length) return [];
  const out: T[][] = [];
  const walk = (start: number, chosen: T[]) => {
    if (chosen.length === count) {
      out.push([...chosen]);
      return;
    }
    for (let index = start; index <= items.length - (count - chosen.length); index += 1) {
      chosen.push(items[index]);
      walk(index + 1, chosen);
      chosen.pop();
    }
  };
  walk(0, []);
  return out;
}

function skillFits(runningBacks: number, receivers: number, tightEnds: number) {
  if (runningBacks > 3 || receivers > 3 || tightEnds > 2) return false;
  if (runningBacks + receivers + tightEnds > 6) return false;
  const flex = Math.max(0, runningBacks - 2) + Math.max(0, receivers - 2) + Math.max(0, tightEnds - 1);
  return flex <= 1;
}

function byRate(rate: (player: SquadPlayer) => number) {
  return (left: SquadPlayer, right: SquadPlayer) => rate(right) - rate(left) || left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
}

function placeSkill(runningBacks: SquadPlayer[], receivers: SquadPlayer[], tightEnds: SquadPlayer[], rate: (player: SquadPlayer) => number) {
  const backs = [...runningBacks].sort(byRate(rate));
  const wide = [...receivers].sort(byRate(rate));
  const ends = [...tightEnds].sort(byRate(rate));
  const flex = [...backs.slice(2), ...wide.slice(2), ...ends.slice(1)].sort(byRate(rate));
  return [
    ...backs.slice(0, 2).map((player) => ({ slot: "RB", player })),
    ...wide.slice(0, 2).map((player) => ({ slot: "WR", player })),
    ...ends.slice(0, 1).map((player) => ({ slot: "TE", player })),
    ...flex.slice(0, 1).map((player) => ({ slot: "FLEX", player })),
  ];
}

function bestSingleton(players: SquadPlayer[], group: string, rate: (player: SquadPlayer) => number) {
  const pool = players.filter((player) => positionGroup(player.position) === group && rate(player) > 0);
  pool.sort(byRate(rate));
  return pool[0] ?? null;
}

/**
 * Highest legal lineup for a rate. A player scoring zero or less is left on
 * the bench, because an empty slot is zero and a negative starter would lose points.
 */
export function bestLineup(players: SquadPlayer[], rateOf: (player: SquadPlayer) => number | null): LineupSlot[] {
  const rate = (player: SquadPlayer) => rateOf(player) ?? Number.NEGATIVE_INFINITY;
  const usable = players.filter((player) => canStart(player) && (rateOf(player) ?? 0) > 0);
  const backs = usable.filter((player) => positionGroup(player.position) === "RB");
  const receivers = usable.filter((player) => positionGroup(player.position) === "WR");
  const ends = usable.filter((player) => positionGroup(player.position) === "TE");

  let bestTotal = 0;
  let bestNames = "";
  let bestCount = -1;
  let bestSkill: { slot: string; player: SquadPlayer }[] = [];

  const backChoices = [0, 1, 2, 3].flatMap((count) => combinations(backs, count));
  const receiverChoices = [0, 1, 2, 3].flatMap((count) => combinations(receivers, count));
  const endChoices = [0, 1, 2].flatMap((count) => combinations(ends, count));

  for (const backSet of backChoices) {
    for (const receiverSet of receiverChoices) {
      for (const endSet of endChoices) {
        if (!skillFits(backSet.length, receiverSet.length, endSet.length)) continue;
        const chosen = [...backSet, ...receiverSet, ...endSet];
        const total = chosen.reduce((sum, player) => sum + rate(player), 0);
        const names = chosen
          .map((player) => player.name)
          .sort()
          .join("|");
        const better =
          total > bestTotal + 1e-9 ||
          (Math.abs(total - bestTotal) <= 1e-9 && (chosen.length > bestCount || (chosen.length === bestCount && names < bestNames)));
        if (!better) continue;
        bestTotal = total;
        bestNames = names;
        bestCount = chosen.length;
        bestSkill = placeSkill(backSet, receiverSet, endSet, rate);
      }
    }
  }

  const quarterback = bestSingleton(usable, "QB", rate);
  const kicker = bestSingleton(usable, "K", rate);
  const defense = bestSingleton(usable, "DST", rate);
  const placed = [
    ...bestSkill,
    ...(quarterback ? [{ slot: "QB", player: quarterback }] : []),
    ...(kicker ? [{ slot: "K", player: kicker }] : []),
    ...(defense ? [{ slot: "D/ST", player: defense }] : []),
  ];

  return SLOT_ORDER.map((slot) => {
    const index = placed.findIndex((pick) => pick.slot === slot);
    if (index < 0) return { slot, player: null, rate: null };
    const pick = placed.splice(index, 1)[0];
    return { slot, player: pick.player, rate: rate(pick.player) };
  });
}

export function lineupTotal(slots: LineupSlot[]) {
  return slots.reduce((sum, slot) => sum + (slot.rate ?? 0), 0);
}

function benchSpots(players: SquadPlayer[], lineup: LineupSlot[], rateOf: (player: SquadPlayer) => number | null): BenchSpot[] {
  const used = new Set(lineup.flatMap((slot) => (slot.player ? [slot.player.id] : [])));
  return BENCH_POSITIONS.map((position) => {
    const pool = players.filter(
      (player) => canStart(player) && !used.has(player.id) && positionGroup(player.position) === position && rateOf(player) != null,
    );
    pool.sort((left, right) => (rateOf(right) ?? 0) - (rateOf(left) ?? 0) || left.name.localeCompare(right.name));
    const player = pool[0] ?? null;
    return { position, player, rate: player ? rateOf(player) : null };
  });
}

function compareKey(slot: string, indexAmong: number): CompareKey | null {
  if (slot === "RB") return indexAmong === 0 ? "RB1" : "RB2";
  if (slot === "WR") return indexAmong === 0 ? "WR1" : "WR2";
  if (slot === "QB" || slot === "TE" || slot === "FLEX" || slot === "K" || slot === "D/ST") return slot;
  return null;
}

function slotMap(lineup: LineupSlot[]) {
  const seen: Record<string, number> = {};
  const out = new Map<CompareKey, LineupSlot>();
  for (const row of lineup) {
    const count = seen[row.slot] ?? 0;
    seen[row.slot] = count + 1;
    const key = compareKey(row.slot, count);
    if (key) out.set(key, row);
  }
  return out;
}

export function compareLineups(
  squads: { id: number; lineup: LineupSlot[] }[],
  last3: readonly number[],
  last5: readonly number[],
  prior: readonly number[],
): SlotCompare[] {
  return COMPARE_KEYS.map((key) => {
    const cells = squads.map((squad) => {
      const row = slotMap(squad.lineup).get(key);
      const player = row?.player ?? null;
      return {
        teamId: squad.id,
        name: player?.name ?? null,
        position: player?.position ?? null,
        nflTeam: player?.nflTeam,
        rate: row?.rate ?? null,
        last3: player ? (recentSample(player.weeks, last3)?.average ?? null) : null,
        last5: player ? (recentSample(player.weeks, last5)?.average ?? null) : null,
        trend: player ? playerTrend(player.weeks, last3, prior) : null,
        status: player?.status,
        leads: false,
      };
    });
    const best = cells.reduce((max, cell) => (cell.rate == null ? max : Math.max(max, cell.rate)), Number.NEGATIVE_INFINITY);
    if (Number.isFinite(best)) {
      for (const cell of cells) cell.leads = cell.rate != null && Math.abs(cell.rate - best) <= 1e-9;
    }
    return { key, label: key === "D/ST" ? "D/ST" : key, cells };
  });
}

function raceLabel(fate: TeamBrief["fate"] | undefined) {
  if (fate === "clinched") return "Already in";
  if (fate === "alive") return "Still in it";
  if (fate === "eliminated") return "Out";
  return undefined;
}

function injuredPlayers(players: SquadPlayer[]) {
  return players.filter((player) => player.status && player.status !== "Active");
}

function lineupWindow(slots: LineupSlot[], window: readonly number[]) {
  return slots.reduce((sum, slot) => sum + (slot.player ? (recentSample(slot.player.weeks, window)?.average ?? 0) : 0), 0);
}

function lineupTrend(slots: LineupSlot[], last3: readonly number[], prior: readonly number[]): Trend | null {
  const comparable = slots.flatMap((slot) => (slot.player ? [slot.player] : [])).filter((player) => playerTrend(player.weeks, last3, prior));
  if (!comparable.length) return null;
  const recent = comparable.reduce((sum, player) => sum + (recentSample(player.weeks, last3)?.average ?? 0), 0);
  const before = comparable.reduce((sum, player) => sum + (recentSample(player.weeks, prior)?.average ?? 0), 0);
  const gap = (recent - before) / comparable.length;
  if (gap >= TREND_GAP) return "rising";
  if (gap <= -TREND_GAP) return "falling";
  return "steady";
}

export function squadRoast(
  row: Omit<SquadSide, "roast" | "rank"> & { rank: number },
  field: { rank: number; benchAverage: number }[],
  last3: readonly number[],
  last5: readonly number[],
): string {
  const record = row.record;
  const form = squadPoints(row.formTotal);
  const recent = squadPoints(row.last3Total);
  const word = trendWord(row.trend);
  if (row.lineupInjured.length >= 2) {
    const names = row.lineupInjured
      .slice()
      .sort((left, right) => (formRate(right.weeks, last3, last5) ?? 0) - (formRate(left.weeks, last3, last5) ?? 0))
      .slice(0, 2)
      .map((player) => player.name);
    const named = names.length === 2 ? `${names[0]} and ${names[1]}` : names[0];
    return `${record}. The recent lineup is ${form}, with ${row.lineupInjured.length} of those starters hurt${named ? `, including ${named}` : ""}.`;
  }
  if (row.trend === "falling") {
    return `${record}. Recent lineup is ${form}. Last three weeks are ${recent}. That lineup is falling.`;
  }
  const thinnest =
    field.every((other) => other.benchAverage + 1e-9 >= row.benchAverage) && field.some((other) => other.benchAverage > row.benchAverage + 0.5);
  if (thinnest && row.rank !== 1) {
    return `${record}. Recent lineup is ${form}${word ? `, ${word}` : ""}. Backups average ${squadPoints(row.benchAverage)}, the thinnest bench here.`;
  }
  if (row.rank === 1) {
    return `${record}. Best squad on recent form: ${form}${word ? `, and the lineup is ${word}` : ""}.`;
  }
  if (row.rank === field.length) {
    return `${record}. Last of these five. Recent lineup ${form}${word ? `, ${word}` : ""}.`;
  }
  return `${record}. Recent lineup ${form}. Last three weeks ${recent}${word ? `, ${word}` : ""}.`;
}

export interface SquadSource {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  record: string;
  race?: string;
  players: SquadPlayer[];
}

export function rankSquads(sources: SquadSource[], weeks: readonly number[]): SquadSide[] {
  const { last5, last3, prior } = formWindows(weeks);
  const rateOf = (player: SquadPlayer) => formRate(player.weeks, last3, last5);
  const built = sources.map((source) => {
    const lineup = bestLineup(source.players, rateOf);
    const bench = benchSpots(source.players, lineup, rateOf);
    const counted = bench.filter((spot) => spot.rate != null);
    const benchAverage = bench.length ? bench.reduce((sum, spot) => sum + (spot.rate ?? 0), 0) / bench.length : 0;
    const formTotal = lineupTotal(lineup);
    const lineupIds = new Set(lineup.flatMap((slot) => (slot.player ? [slot.player.id] : [])));
    const lineupInjured = source.players.filter((player) => lineupIds.has(player.id) && player.status && player.status !== "Active");
    return {
      ...source,
      lineup,
      last3Total: lineupWindow(lineup, last3),
      last5Total: lineupWindow(lineup, last5),
      formTotal,
      bench,
      benchAverage,
      benchCounted: counted.length,
      score: formTotal + benchAverage,
      rank: 0,
      trend: lineupTrend(lineup, last3, prior),
      injured: injuredPlayers(source.players),
      lineupInjured,
    };
  });
  built.sort(
    (left, right) => right.score - left.score || right.last3Total - left.last3Total || right.last5Total - left.last5Total || left.name.localeCompare(right.name),
  );
  const ranked = built.map((row, index) => ({ ...row, rank: index + 1 }));
  return ranked.map((row) => ({ ...row, roast: squadRoast(row, ranked, last3, last5) }));
}

function playerWeeks(teamId: number, playerId: string | undefined) {
  if (!playerId) return {};
  return weekFile.teams[String(teamId)]?.[playerId] ?? {};
}

function toSquadPlayer(teamId: number, player: Player, group: RosterGroup): SquadPlayer {
  return {
    id: player.playerId ?? `${player.name}|${player.position}`,
    name: player.name,
    position: player.position,
    nflTeam: player.nflTeam,
    slot: canonicalSlot(player.slot),
    status: player.status,
    onBye: player.onBye,
    seasonPoints: player.seasonPoints,
    seasonAverage: player.seasonAverage,
    group,
    weeks: playerWeeks(teamId, player.playerId),
  };
}

function fromTeam(team: Team, race?: string): SquadSource {
  const groups: RosterGroup[] = ["starters", "bench", "ir"];
  return {
    id: team.id,
    name: team.name,
    abbrev: team.abbrev,
    color: team.color,
    record: formatRecord(team),
    race,
    players: groups.flatMap((group) => team.roster[group].map((player) => toSquadPlayer(team.id, player, group))),
  };
}

let cached: SquadReport | null = null;

export function squadReport(): SquadReport {
  if (cached) return cached;
  const briefs = new Map(teamBriefs(scenarioSetup()).map((row) => [row.id, row.fate]));
  const sources = CONTENDER_IDS.map((id) => {
    const team = TEAMS.find((row) => row.id === id);
    if (!team) throw new Error(`Contender team ${id} is not in the league file`);
    return fromTeam(team, raceLabel(briefs.get(id)));
  });
  const weeks = weekFile.meta.weeks.length ? weekFile.meta.weeks : [...RECENT_WEEKS];
  const { last5, last3, prior } = formWindows(weeks);
  const squads = rankSquads(sources, weeks);
  cached = {
    method: SQUAD_METHOD,
    lineupRule: LINEUP_RULE,
    recentWeeks: weeks,
    last3Weeks: last3,
    last5Weeks: last5,
    priorWeeks: prior,
    seasonAsOf: LEAGUE.generatedAt,
    recentAsOf: weekFile.meta.pulledAt,
    projectionNote: "This pull has no per-player projections for weeks 15–17.",
    squads,
    compare: compareLineups(squads, last3, last5, prior),
  };
  return cached;
}
