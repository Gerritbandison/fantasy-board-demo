import raw from "../data/league-all-teams.json" with { type: "json" };
import rosterRaw from "../data/league-rosters.json" with { type: "json" };
import playoffRaw from "../data/playoff-model.json" with { type: "json" };
import { franchiseAbbrev, franchiseName, isRetiredSeasonName, publicSeasonName } from "./names.ts";
import { sameTeams, SEMIS, scoredGame, selectScoreboard, weekSummary, type ScoreboardSelection, type MatchupState, type WeekGame } from "./week-state.ts";

/*
 * The committed Flaim/ESPN pull is the single source of truth. For every franchise
 * except team 7, raw ESPN names and abbreviations are dropped while mapping, so
 * only `displayName` and the app abbreviation survive. Team 7 keeps ESPN's name
 * and uses ESPN's abbreviation when that abbreviation is not MAYE.
 */

interface RawPlayer {
  name: string;
  position: string;
  nflTeam: string | null;
  lineupSlot: string;
  injuryStatus: string | null;
  byeWeek?: number | null;
  /** Optional ESPN fields. Absent in the current pull; a later refresh can add them. */
  id?: string | number | null;
  playerId?: string | number | null;
  percentOwnedEspnWide?: number | null;
  opponent?: string | null;
  gameStatus?: string | null;
  projection?: number | null;
  score?: number | null;
  opponentRank?: number | null;
  percentStarted?: number | null;
  seasonRank?: number | null;
  seasonPoints?: number | null;
  seasonAverage?: number | null;
  lastPoints?: number | null;
}

interface RawWeek {
  week: number;
  opponentTeamId: number;
  homeAway: string;
  pointsFor: number;
  pointsAgainst: number;
  result: string;
  projected: number | null;
  /** Live score for a week ESPN has not finalized. */
  provisional?: boolean;
}

interface RawSeason {
  season: number;
  displayName: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number | null;
  pointsAgainst: number | null;
  regularSeasonSeed: number | null;
  finalRank: number | null;
  championshipWon: boolean | null;
  playoffOutcome: string | null;
}

interface RawTeam {
  teamId: number;
  displayName: string;
  displayAbbrev: string;
  /** Present on the pull. Team 7 renders this name; other franchises keep `displayName`. */
  espnName?: string | null;
  /** Present on the pull. Team 7 uses this when it is not MAYE. */
  espnAbbrev?: string | null;
  ownerLabelFromApp: string | null;
  isUserTeam: boolean;
  record: { wins: number; losses: number; ties: number; winPercentage: number };
  pointsFor: number;
  pointsAgainst: number;
  rank: number;
  playoffSeed: number;
  currentProjectedRank: number | null;
  draftDayProjectedRank: number | null;
  weekly: RawWeek[];
  roster: { starters: RawPlayer[]; bench: RawPlayer[]; ir: RawPlayer[] };
  recentTransactions: { date: string | null; week: number | null; type: string; added: string[]; dropped: string[]; faabBid: number | null }[];
  history: {
    seasons: RawSeason[];
    titles: number;
    titleYears: number[];
    finalsAppearances: number;
    finalsYears: number[];
    bestFinish: number | null;
    number1Seeds: number[];
    allTimeRegularSeason: { wins: number; losses: number; ties: number } | null;
  };
}

interface RawGame {
  week: number;
  homeTeamId: number;
  awayTeamId: number;
  homeScore: number;
  awayScore: number;
  homeProjected?: number | null;
  awayProjected?: number | null;
  winnerTeamId: number | null;
  margin: number;
}

interface RawChampion {
  season: number;
  championTeamId: number;
  championSeed: number | null;
  runnerUpTeamId: number | null;
  runnerUpSeed: number | null;
}

interface RawFile {
  meta: {
    generatedAt: string;
    source: string;
    leagueId: string;
    season: number;
    currentWeek: number;
    weekInProgress?: { week: number; final: boolean; label: string; asOf?: string };
  };
  league: { name: string; size: number; previousSeasons: number[] };
  schedule: { weeks1to7?: RawGame[]; completed?: RawGame[] } & { [key: string]: unknown };
  champions: RawChampion[];
  teams: RawTeam[];
}

const file = raw as unknown as RawFile;

export interface Player {
  name: string;
  position: string;
  nflTeam?: string;
  slot: string;
  status?: string;
  /** True when the player's NFL bye is the current league week. */
  onBye?: boolean;
  /** ESPN athlete id from the roster file, when the name matches. */
  playerId?: string;
  /** ESPN-wide roster rate. Not a league-only rate. */
  percentRostered?: number;
  opponent?: string;
  gameStatus?: string;
  projection?: number;
  score?: number;
  opponentRank?: number;
  percentStarted?: number;
  seasonRank?: number;
  seasonPoints?: number;
  seasonAverage?: number;
  lastPoints?: number;
}

export interface TeamWeek {
  week: number;
  opponentId: number;
  home: boolean;
  pf: number;
  pa: number;
  result: "W" | "L" | "T";
  projected?: number;
  /** The score is live. The result is the current leader, not a final. */
  provisional?: boolean;
}

export interface Season {
  season: number;
  name: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor?: number;
  pointsAgainst?: number;
  seed?: number;
  finish?: number;
  champion: boolean;
  outcome?: string;
}

export interface Move {
  date?: string;
  week?: number;
  type: string;
  added: string[];
  dropped: string[];
  faabBid?: number;
}

export interface Team {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  /** App nickname for the owner; only present for a few teams. Owner names are not in the data. */
  owner?: string;
  isUser: boolean;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  rank: number;
  seed: number;
  projectedRank?: number;
  draftRank?: number;
  weekly: TeamWeek[];
  roster: { starters: Player[]; bench: Player[]; ir: Player[] };
  moves: Move[];
  history: {
    seasons: Season[];
    titles: number;
    titleYears: number[];
    finalsYears: number[];
    bestFinish?: number;
    number1Seeds: number[];
    allTime?: { wins: number; losses: number; ties: number };
  };
}

const COLORS: { [id: number]: string } = {
  1: "#2563eb",
  2: "#0f766e",
  3: "#c2410c",
  4: "#be185d",
  5: "#a16207",
  6: "#6d28d9",
  7: "#15803d",
  8: "#0e7490",
  10: "#4d7c0f",
  11: "#b91c1c",
};

const nn = <T>(v: T | null | undefined): T | undefined => (v == null ? undefined : v);
const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

const PLAYER_IDS = new Map<string, string>();
for (const rows of Object.values(rosterRaw as Record<string, { id?: string; name?: string; pos?: string }[]>)) {
  for (const row of rows) {
    if (row.id && row.name && row.pos) PLAYER_IDS.set(`${row.name}|${row.pos}`, String(row.id));
  }
}

function player(p: RawPlayer): Player {
  const rawId = p.playerId ?? p.id;
  return {
    name: p.name,
    position: p.position,
    nflTeam: nn(p.nflTeam),
    slot: p.lineupSlot,
    status: nn(p.injuryStatus),
    onBye: p.byeWeek === file.meta.currentWeek ? true : undefined,
    playerId: rawId != null && rawId !== "" ? String(rawId) : PLAYER_IDS.get(`${p.name}|${p.position}`),
    percentRostered: num(p.percentOwnedEspnWide),
    opponent: nn(p.opponent),
    gameStatus: nn(p.gameStatus),
    projection: num(p.projection),
    score: num(p.score),
    opponentRank: num(p.opponentRank),
    percentStarted: num(p.percentStarted),
    seasonRank: num(p.seasonRank),
    seasonPoints: num(p.seasonPoints),
    seasonAverage: num(p.seasonAverage),
    lastPoints: num(p.lastPoints),
  };
}

export { isRetiredSeasonName, publicSeasonName };

export const TEAMS: Team[] = file.teams.map((t) => ({
  id: t.teamId,
  name: franchiseName(t.teamId, t.displayName, t.espnName),
  abbrev: franchiseAbbrev(t.teamId, t.displayAbbrev, t.espnAbbrev),
  color: COLORS[t.teamId] ?? "#64748b",
  owner: nn(t.ownerLabelFromApp),
  isUser: t.isUserTeam,
  wins: t.record.wins,
  losses: t.record.losses,
  ties: t.record.ties,
  pointsFor: t.pointsFor,
  pointsAgainst: t.pointsAgainst,
  rank: t.rank,
  seed: t.playoffSeed,
  projectedRank: nn(t.currentProjectedRank),
  draftRank: nn(t.draftDayProjectedRank),
  weekly: t.weekly.map((w) => ({
    week: w.week,
    opponentId: w.opponentTeamId,
    home: w.homeAway === "home",
    pf: w.pointsFor,
    pa: w.pointsAgainst,
    result: w.result as TeamWeek["result"],
    projected: nn(w.projected),
    provisional: w.provisional ? true : undefined,
  })),
  roster: { starters: t.roster.starters.map(player), bench: t.roster.bench.map(player), ir: t.roster.ir.map(player) },
  moves: t.recentTransactions.map((m) => ({
    date: nn(m.date),
    week: nn(m.week),
    type: m.type,
    added: m.added,
    dropped: m.dropped,
    faabBid: m.faabBid ? m.faabBid : undefined,
  })),
  history: {
    seasons: t.history.seasons.map((s) => ({
      season: s.season,
      name: publicSeasonName(franchiseName(t.teamId, t.displayName, t.espnName), s.season, s.displayName),
      wins: s.wins,
      losses: s.losses,
      ties: s.ties,
      pointsFor: nn(s.pointsFor),
      pointsAgainst: nn(s.pointsAgainst),
      seed: nn(s.regularSeasonSeed),
      finish: nn(s.finalRank),
      champion: s.championshipWon === true,
      outcome: nn(s.playoffOutcome),
    })),
    titles: t.history.titles,
    titleYears: t.history.titleYears,
    finalsYears: t.history.finalsYears,
    bestFinish: nn(t.history.bestFinish),
    number1Seeds: t.history.number1Seeds,
    allTime: nn(t.history.allTimeRegularSeason),
  },
}));

const BY_ID = new Map(TEAMS.map((t) => [t.id, t]));

export function getTeam(id: number) {
  return BY_ID.get(id);
}

export function team(id: number): Team {
  const t = BY_ID.get(id);
  if (!t) throw new Error(`Unknown team ${id}`);
  return t;
}

export const USER_TEAM = TEAMS.find((t) => t.isUser) ?? team(7);

export const STANDINGS = [...TEAMS].sort((a, b) => a.rank - b.rank);

export interface GameSide {
  teamId: number;
  score: number;
  projected?: number;
}

export interface Game {
  week: number;
  home: GameSide;
  away: GameSide;
  winnerId?: number;
  margin: number;
}

interface ModelPairing {
  week: number;
  homeId: number;
  awayId: number;
  homeProj: number;
  awayProj: number;
  counted?: boolean;
}

const modelGames = (playoffRaw as { games: ModelPairing[] }).games;

/** Uncounted games after the scoreboard week. Used only when `schedule.week{N+1}` is not on the league file. */
function futurePairings(currentWeek: number) {
  const by = new Map<number, WeekGame[]>();
  for (const game of modelGames) {
    if (game.counted || game.week <= currentWeek) continue;
    const list = by.get(game.week) ?? [];
    list.push({
      homeTeamId: game.homeId,
      awayTeamId: game.awayId,
      homeProjected: game.homeProj,
      awayProjected: game.awayProj,
      week: game.week,
    });
    by.set(game.week, list);
  }
  return [...by.entries()].map(([week, games]) => ({ week, games }));
}

const scoreboard = selectScoreboard(file.schedule as { [key: string]: unknown }, file.meta.currentWeek, futurePairings(file.meta.currentWeek));

export const LEAGUE = {
  id: file.meta.leagueId,
  name: file.league.name,
  size: file.league.size,
  season: file.meta.season,
  week: file.meta.currentWeek,
  generatedAt: file.meta.generatedAt,
  source: file.meta.source,
  seasonsOnRecord: [...file.league.previousSeasons, file.meta.season].sort((a, b) => a - b),
  ...weekSummary(scoreboard),
  provisionalLabel: file.meta.weekInProgress?.final === false ? file.meta.weekInProgress.label : null,
};

/** Fill partial archives by pairing. Never count an unfinished slate as a final. */
export function recordBook(archive: RawGame[], board: ScoreboardSelection, final: boolean): Game[] {
  const games: Game[] = archive.filter((g) => {
    if (g.week > board.currentWeek || (g.week === board.currentWeek && !final)) return false;
    // An archived NFL leg is not a second result for the same matchup.
    return !board.current?.some((row) => g.week < board.currentWeek &&
      row.scoringPeriods?.includes(g.week) && row.scoringPeriods.includes(board.currentWeek) && sameTeams(row, g));
  }).map((g) => ({
    week: g.week,
    home: { teamId: g.homeTeamId, score: g.homeScore, projected: nn(g.homeProjected) },
    away: { teamId: g.awayTeamId, score: g.awayScore, projected: nn(g.awayProjected) },
    winnerId: nn(g.winnerTeamId),
    margin: g.margin,
  }));
  if (!final) return games;
  for (const row of board.current ?? []) {
    const { home, away } = scoredGame(row);
    const winner = row.winner?.toUpperCase();
    if (home.points == null || away.points == null || (winner !== "HOME" && winner !== "AWAY")) continue;
    if (games.some((g) => g.week === board.currentWeek && [g.home.teamId, g.away.teamId].includes(home.teamId))) continue;
    games.push({
      week: board.currentWeek,
      home: { teamId: home.teamId, score: home.points, projected: home.projected },
      away: { teamId: away.teamId, score: away.points, projected: away.projected },
      winnerId: winner === "HOME" ? home.teamId : away.teamId,
      margin: row.margin ?? Math.abs(home.points - away.points),
    });
  }
  return games;
}

export const GAMES = recordBook(file.schedule.completed ?? file.schedule.weeks1to7 ?? [], scoreboard, file.meta.weekInProgress?.final === true);

export const WEEKS_PLAYED = [...new Set(GAMES.map((g) => g.week))].sort((a, b) => a - b);

export function winnerSide(g: Game) {
  return g.winnerId === g.home.teamId ? g.home : g.away;
}

export function loserSide(g: Game) {
  return g.winnerId === g.home.teamId ? g.away : g.home;
}

export type { MatchupState };

export interface MatchupSide {
  teamId: number;
  projected?: number;
  /** Set once the week is underway, including a real 0. */
  points?: number;
}

export interface Matchup {
  slug: string;
  week: number;
  homeId: number;
  awayId: number;
  state: MatchupState;
  tier?: string;
  roundLabel?: string;
  period: number;
  twoWeek: boolean;
  /** Display order: the user's team first, otherwise away then home. */
  left: MatchupSide;
  right: MatchupSide;
}

function matchupRoundLabel(game: WeekGame, period: number) {
  const ladder = game.playoffTierType === "LOSERS_CONSOLATION_LADDER";
  if (period === SEMIS) {
    const bottom = [game.homeTeamId, game.awayTeamId].every((id) => team(id).seed >= LEAGUE.size - 1);
    const title = bottom ? "Toilet Bowl" : ladder ? "Consolation" : "Semifinals";
    return `${title} · NFL Weeks 15–16`;
  }
  if (ladder) return "Consolation · NFL Week 17";
  if (game.playoffTierType === "WINNERS_CONSOLATION_LADDER") return "Third place · NFL Week 17";
  return LEAGUE.roundLabel;
}

function toMatchups(games: WeekGame[], week: number): Matchup[] {
  return games
    .map((g) => {
      const { home, away, state } = scoredGame(g);
      const period = g.matchupPeriod ?? g.scoringPeriods?.[0] ?? week;
      const [left, right] = home.teamId === USER_TEAM.id ? [home, away] : [away, home];
      return {
        slug: `${team(left.teamId).abbrev}-${team(right.teamId).abbrev}`.toLowerCase(),
        week,
        homeId: home.teamId,
        awayId: away.teamId,
        state,
        tier: g.playoffTierType,
        period,
        roundLabel: matchupRoundLabel(g, period),
        twoWeek: (g.scoringPeriods?.length ?? 0) > 1 || (g.matchupPeriod ?? week) === SEMIS,
        left,
        right,
      };
    })
    .sort((a, b) => Math.min(team(a.homeId).seed, team(a.awayId).seed) - Math.min(team(b.homeId).seed, team(b.awayId).seed));
}

/** True when `schedule.week{currentWeek}` is on the file. False shows the empty scoreboard, not an older week. */
export const CURRENT_WEEK_POSTED = Boolean(scoreboard.current?.length);

export const MATCHUPS: Matchup[] = toMatchups(scoreboard.current ?? [], LEAGUE.week);

/** Next week's pairings, once `schedule.week{N+1}` or the playoff model has them. */
export const UPCOMING_WEEK = scoreboard.nextWeek;
export const UPCOMING: Matchup[] = toMatchups(scoreboard.next ?? [], scoreboard.nextWeek);

/** Older URL ids kept working for shared links. */
const SLUG_ALIASES: { [slug: string]: number } = { "golden-goose": 7, "maye-dim": 7, bibis: 1 };

export function getMatchup(slug: string) {
  const aliased = SLUG_ALIASES[slug];
  return aliased ? matchupFor(aliased) : MATCHUPS.find((m) => m.slug === slug);
}

export function matchupFor(teamId: number) {
  return MATCHUPS.find((m) => m.homeId === teamId || m.awayId === teamId);
}

export function matchupPath(m: Matchup) {
  return `/matchups/${m.slug}`;
}

export function teamPath(id: number) {
  return `/teams/${id}`;
}

export interface Champion {
  season: number;
  championId: number;
  /** The franchise's display name that season. */
  championName: string;
  championSeed?: number;
  runnerUpId?: number;
  runnerUpName?: string;
  runnerUpSeed?: number;
}

function seasonName(teamId: number, season: number) {
  const t = getTeam(teamId);
  return t?.history.seasons.find((s) => s.season === season)?.name ?? t?.name ?? "";
}

export const CHAMPIONS: Champion[] = file.champions
  .map((c) => ({
    season: c.season,
    championId: c.championTeamId,
    championName: seasonName(c.championTeamId, c.season),
    championSeed: nn(c.championSeed),
    runnerUpId: nn(c.runnerUpTeamId),
    runnerUpName: c.runnerUpTeamId != null ? seasonName(c.runnerUpTeamId, c.season) : undefined,
    runnerUpSeed: nn(c.runnerUpSeed),
  }))
  .sort((a, b) => b.season - a.season);

export function formatRecord(t: { wins: number; losses: number; ties: number }) {
  return t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;
}

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function isFlagged(p: Player) {
  return p.status != null && p.status !== "Active";
}

export { formatPoints } from "./score-display.ts";

/** Everything the public API returns: display names only. */
export function publicLeague() {
  return {
    source: LEAGUE.source,
    generatedAt: LEAGUE.generatedAt,
    league: { id: LEAGUE.id, name: LEAGUE.name, season: LEAGUE.season, week: LEAGUE.week },
    teams: TEAMS,
    games: GAMES,
    matchups: MATCHUPS,
    /** @deprecated Use `matchups`. Kept so older clients still resolve. */
    week8: MATCHUPS,
    champions: CHAMPIONS,
  };
}
