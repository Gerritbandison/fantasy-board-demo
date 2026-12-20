import raw from "../data/league-all-teams.json" with { type: "json" };
import { GAMES, LEAGUE, STANDINGS, formatPoints, formatRecord, type Game, type Player, type Team } from "./league.ts";
import { playoffName } from "./names.ts";
import { matchupState, type WeekGame } from "./week-state.ts";

export const SEMIS = 15;
export const FINALS = SEMIS + 1;

export interface PlayoffGame extends WeekGame {
  matchupPeriod?: number;
  scoringPeriods?: number[];
  homeSeed?: number;
  awaySeed?: number;
  playoffTierType?: string;
}

function entrant(team: Team, seed: number) {
  const regular = team.weekly.filter((w) => w.week < SEMIS && !w.provisional);
  const count = (result: string) => regular.filter((w) => w.result === result).length;
  const source = raw.teams.find((t) => t.teamId === team.id);
  return {
    ...team,
    seed,
    name: playoffName(team.id, team.name, source?.espnName),
    record: formatRecord(regular.length === SEMIS - 1 ? { wins: count("W"), losses: count("L"), ties: count("T") } : team),
    regular,
    pf: regular.reduce((sum, w) => sum + w.pf, 0),
  };
}

type Entrant = ReturnType<typeof entrant>;

function contest(a: Entrant, b: Entrant, game?: PlayoffGame) {
  const side = (team: Entrant) => {
    const home = game?.homeTeamId === team.id;
    return {
      team,
      points: (home ? game?.homeCurrentPoints : game?.awayCurrentPoints) ?? undefined,
      projected: (home ? game?.homeProjected : game?.awayProjected) ?? undefined,
    };
  };
  const state = game ? matchupState(game) : "projected";
  // ESPN decides the entire matchup period, including tiebreaks. A lead or
  // the end of an individual NFL scoring week does not decide the series.
  const decision = game?.winner?.toUpperCase();
  const winnerId = decision === "HOME" ? game?.homeTeamId : decision === "AWAY" ? game?.awayTeamId : undefined;
  const winner = [a, b].find((t) => t.id === winnerId);
  return {
    sides: [side(a), side(b)],
    state,
    winner,
    loser: winner && (winner === a ? b : a),
  };
}

export type Contest = ReturnType<typeof contest>;

function samePair(game: PlayoffGame, a: number, b: number) {
  return (game.homeTeamId === a && game.awayTeamId === b) || (game.homeTeamId === b && game.awayTeamId === a);
}

const pair = (a: number, b: number) => [a, b].sort().join("-");

/** A pull can use either ESPN matchup periods or NFL weeks as schedule keys.
 * The same two teams cannot meet again in the next round of this format. */
function rounds(schedule: Record<string, unknown>, completed: Game[], openingPairs: Set<string>) {
  const first = new Map<string, PlayoffGame>();
  const last = new Map<string, PlayoffGame>();
  function store(week: number, row: PlayoffGame) {
    const key = pair(row.homeTeamId, row.awayTeamId);
    const period = row.matchupPeriod ?? (week === FINALS + 1 || !openingPairs.has(key) ? FINALS : SEMIS);
    const rows = period === SEMIS ? first : last;
    if (rows.has(key) && matchupState(row) === "projected") return;
    rows.set(key, { ...row, week });
  }
  for (const week of [SEMIS, FINALS, FINALS + 1]) {
    const slate = (schedule[`week${week}`] ?? []) as PlayoffGame[];
    for (const row of slate) store(week, row);
  }
  for (const week of [SEMIS, FINALS, FINALS + 1]) {
    for (const g of completed.filter((g) => g.week === week)) {
      const key = pair(g.home.teamId, g.away.teamId);
      const row = first.get(key) ?? last.get(key);
      // Don't overwrite the live two-week matchup with an archived first leg.
      if (week === SEMIS && row && (row.week === FINALS || (!last.size && row.winner === "UNDECIDED"))) continue;
      store(week, {
        ...row,
        homeTeamId: g.home.teamId, awayTeamId: g.away.teamId,
        homeCurrentPoints: g.home.score, awayCurrentPoints: g.away.score,
        homeProjected: g.home.projected ?? (row?.homeTeamId === g.home.teamId ? row.homeProjected : row?.awayProjected),
        awayProjected: g.away.projected ?? (row?.awayTeamId === g.away.teamId ? row.awayProjected : row?.homeProjected),
        winner: g.winnerId === g.home.teamId ? "HOME" : g.winnerId === g.away.teamId ? "AWAY" : row?.winner,
        status: "final",
      });
    }
  }
  return { first: [...first.values()], last: [...last.values()] };
}

export function buildBracket(schedule: Record<string, unknown> = raw.schedule, completed: Game[] = GAMES) {
  const seeds = new Map<number, number>();
  for (const game of (schedule.week15 ?? []) as PlayoffGame[]) {
    if (game.homeSeed) seeds.set(game.homeTeamId, game.homeSeed);
    if (game.awaySeed) seeds.set(game.awayTeamId, game.awaySeed);
  }
  const field = STANDINGS.map((t) => entrant(t, seeds.get(t.id) ?? t.seed)).sort((a, b) => a.seed - b.seed);
  const pairs = [[1, 4], [2, 3], [5, 6], [7, 8], [9, 10]].map(([a, b]) => [field[a - 1], field[b - 1]]);
  const { first, last } = rounds(schedule, completed, new Set(pairs.map(([a, b]) => pair(a.id, b.id))));
  const opening = pairs.map(([a, b]) => contest(a, b, first.find((g) => samePair(g, a.id, b.id))));
  const semis = opening.slice(0, 2);
  const ladder = opening.slice(2).map((game, rung) => ({ ...game, rung }));
  const finalists = semis.map((g) => g.winner);
  const thirdPlaceTeams = semis.map((g) => g.loser);
  const placement = ([a, b]: (Entrant | undefined)[], tier: string) => {
    if (a && b) {
      const game = last.find((g) => samePair(g, a.id, b.id));
      return game && contest(a, b, game);
    }
    // A published final pairing is authoritative even if the archive is incomplete.
    const posted = last.find((g) => g.playoffTierType === tier);
    if (!posted) return;
    const teams = semis.map((semi) => semi.sides.find(({ team }) =>
      team.id === posted.homeTeamId || team.id === posted.awayTeamId,
    )?.team);
    if (teams[0] && teams[1]) return contest(teams[0], teams[1], posted);
  };
  // Winners climb and losers slide. A posted pairing also identifies its
  // rung by the two source games, even if only part of the archive is in.
  const paths = [
    [0, "winner", 1, "winner"],
    [0, "loser", 2, "winner"],
    [1, "loser", 2, "loser"],
  ] as const;
  const nextLadder = paths.flatMap(([left, leftResult, right, rightResult], rung) => {
    const sources = [ladder[left], ladder[right]];
    for (const game of last) {
      const [x, y] = sources.map((source) => source.sides.find(({ team }) =>
        team.id === game.homeTeamId || team.id === game.awayTeamId,
      )?.team);
      if (x && y) return [{ ...contest(x, y, game), rung }];
    }
    const a = ladder[left][leftResult], b = ladder[right][rightResult];
    return a && b ? [{ ...contest(a, b), rung }] : [];
  });
  const scoringPeriods = (schedule.week15 as PlayoffGame[] | undefined)?.[0]?.scoringPeriods ?? [15, 16];
  return {
    semis, ladder, nextLadder, finalists, thirdPlaceTeams, scoringPeriods,
    championship: placement(finalists, "WINNERS_BRACKET"),
    thirdPlace: placement(thirdPlaceTeams, "WINNERS_CONSOLATION_LADDER"),
    finalWeek: last[0]?.scoringPeriods?.[0] ?? scoringPeriods[scoringPeriods.length - 1] + 1,
  };
}

export function keyStarter(starters: Player[]) {
  for (const key of ["score", "projection"] as const) {
    const player = starters.reduce<Player | undefined>((best, p) =>
      (p[key] ?? 0) > (best?.[key] ?? 0) ? p : best, undefined);
    if (player) return { player, value: player[key]!, label: key === "score" ? "pts" : "proj" };
  }
}

export function chewyReport(semis: Contest[]) {
  const chewy = semis.flatMap((g) => g.sides).find((s) => s.team.id === 3)?.team;
  const years = [LEAGUE.season - 2, LEAGUE.season - 1];
  if (!chewy || !years.every((year) => chewy.history.seasons.some((s) => s.season === year && s.finish === 2))) return;
  const points = chewy.pf.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `Second in ${years[0]}. Second in ${years[1]}. ${points} points this year and ${chewy.name} still managed to unite the entire league behind one team. Whoever plays them.`;
}

export function openingStory({ sides }: Contest) {
  const [a, b] = sides.map((s) => s.team);
  const series = a.regular.filter((w) => w.opponentId === b.id);
  const last = series.at(-1);
  if (b.id === 3 && last?.result === "W" && b.pf > a.pf) {
    return `${b.record}. ${b.name} outscored ${a.abbrev} by ${formatPoints(b.pf - a.pf)} this season. Put them on the same field? Lost by ${formatPoints(last.pf - last.pa)}.`;
  }
  if (a.seed === 2 && last?.result === "L" && last.pa < 100) {
    return `${formatPoints(last.pa)}–${formatPoints(last.pf)} in Week ${last.week}. ${b.abbrev} beat ${a.abbrev} without even cracking 100.`;
  }
  if (a.seed === 9 && b.history.titles > 0) {
    return `${b.history.titles} ${b.history.titles === 1 ? "title" : "titles"}. Now ${b.abbrev} is the bottom seed in the Toilet Bowl.`;
  }
  if (series.length > 1 && series.every((w) => w.result === "L")) {
    return `0-${series.length} against ${b.abbrev}. Apparently ${a.abbrev} needed another shot.`;
  }
  if (last) {
    const margin = Math.abs(last.pf - last.pa);
    if (margin > 0 && margin < 1) return `${formatPoints(margin)} points separated them in Week ${last.week}. Hope nobody benched a kicker.`;
    return `${formatPoints(last.pf)}–${formatPoints(last.pa)}. That was ${a.abbrev} vs. ${b.abbrev} in Week ${last.week}.`;
  }
  return `${a.record} vs. ${b.record}. First meeting of the season.`;
}
