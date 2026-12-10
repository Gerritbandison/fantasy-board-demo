/**
 * Season luck from final weekly scores.
 * Expected wins are the weekly score rank: each week a team gets
 * (teams beaten + half the teams tied) / (teams faced).
 * Luck is actual wins minus that total. All-play is the same
 * comparisons kept as a win-loss-tie record.
 */

export const CLOSE_GAME_POINTS = 5;

export interface WeekScore {
  teamId: number;
  week: number;
  score: number;
  opponentId: number;
  opponentScore: number;
  result: "W" | "L" | "T";
}

export interface ScheduleResult {
  teamId: number;
  wins: number;
  losses: number;
  ties: number;
  games: number;
}

export interface ScheduleSummary {
  averageWins: number;
  delta: number;
  samples: number;
  best: ScheduleResult | null;
  worst: ScheduleResult | null;
}

export interface LuckTeam {
  teamId: number;
  rank: number;
  wins: number;
  losses: number;
  ties: number;
  allPlayWins: number;
  allPlayLosses: number;
  allPlayTies: number;
  expectedWins: number;
  luck: number;
  pointsAgainst: number;
  belowMedianWins: number;
  aboveMedianLosses: number;
  closeWins: number;
  closeLosses: number;
  closeTies: number;
  schedules: ScheduleResult[];
  schedule: ScheduleSummary;
}

export interface MatchupHighlight {
  week: number;
  winnerId: number;
  loserId: number;
  winnerScore: number;
  loserScore: number;
  margin: number;
}

export interface LuckBuild {
  teams: LuckTeam[];
  highlights: {
    heists: MatchupHighlight[];
    robbed: MatchupHighlight[];
    blowouts: MatchupHighlight[];
  };
}

export interface RoastFacts {
  seed: number;
  wins: number;
  losses: number;
  ties: number;
  expectedWins: number;
  luck: number;
  belowMedianWins: number;
  aboveMedianLosses: number;
  closeWins: number;
  closeLosses: number;
  closeTies: number;
  scheduleDelta: number;
  averageScheduleWins: number;
  scheduleSamples: number;
}

export function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function formatWl(wins: number, losses: number, ties: number) {
  return ties ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
}

/** Signed number with a typographic minus. Half rounds away from zero. */
export function formatSigned(n: number, digits = 2) {
  const shifted = Number(`${Math.abs(n)}e${digits}`);
  const rounded = Number(`${Math.round(shifted)}e-${digits}`);
  const body = rounded.toFixed(digits);
  if (n < 0 && rounded !== 0) return `−${body}`;
  if (n > 0 && rounded !== 0) return `+${body}`;
  return (0).toFixed(digits);
}

const pick = <T,>(options: T[], seed: number) => options[Math.abs(Math.trunc(seed)) % options.length];

/** Two sentences. The first is the record against expected wins. The second is the sharpest cut in those numbers. */
export function luckRoast(row: RoastFacts) {
  const open = `${formatWl(row.wins, row.losses, row.ties)} against ${row.expectedWins.toFixed(2)} expected wins.`;
  return `${open} ${closer(row)}`;
}

function closer(row: RoastFacts) {
  const seed = row.seed;
  if (row.luck > 0 && row.belowMedianWins >= 3 && row.belowMedianWins > row.aboveMedianLosses) {
    return pick(
      [
        `${row.belowMedianWins} of those wins scored under the weekly median. The record ran ahead of the scores.`,
        `${row.belowMedianWins} wins came in under the weekly median. The scores did not earn that record.`,
      ],
      seed,
    );
  }
  if (row.luck < 0 && row.aboveMedianLosses >= 3) {
    return pick(
      [
        `${row.aboveMedianLosses} losses came on an above-median score. The points showed up. The wins did not.`,
        `${row.aboveMedianLosses} losses scored above-median. The weeks were good. The record was not.`,
      ],
      seed,
    );
  }
  const closeGames = row.closeWins + row.closeLosses + row.closeTies;
  if (closeGames >= 3 && (row.closeWins === 0 || row.closeLosses === 0)) {
    const rec = formatWl(row.closeWins, row.closeLosses, row.closeTies);
    if (row.closeLosses === 0) {
      return pick(
        [
          `${rec} in games decided by under 5. The close ones went one way.`,
          `${rec} when the game finished under 5. Nothing tight went the other way.`,
        ],
        seed,
      );
    }
    return pick(
      [
        `${rec} in games decided by under 5. The close ones did not.`,
        `${rec} when the margin stayed under 5. The tight weeks were losses.`,
      ],
      seed,
    );
  }
  if (row.scheduleSamples > 0 && row.scheduleDelta >= 1.5) {
    return pick(
      [
        `Other schedules average ${row.averageScheduleWins.toFixed(2)} wins. This one was the soft side.`,
        `The same scores average ${row.averageScheduleWins.toFixed(2)} wins on other schedules. This slate was easier.`,
      ],
      seed,
    );
  }
  if (row.scheduleSamples > 0 && row.scheduleDelta <= -1.5) {
    return pick(
      [
        `Other schedules average ${row.averageScheduleWins.toFixed(2)} wins. This one was the hard side.`,
        `The same scores average ${row.averageScheduleWins.toFixed(2)} wins on other schedules. This slate was harder.`,
      ],
      seed,
    );
  }
  if (row.luck >= 0.75) {
    return pick(
      [
        `That is ${formatSigned(row.luck)} wins over the weekly ranks. The record is ahead of the scores.`,
        `${formatSigned(row.luck)} against the weekly ranks. The record outran the scores.`,
      ],
      seed,
    );
  }
  if (row.luck <= -0.75) {
    return pick(
      [
        `That is ${formatSigned(row.luck)} wins under the weekly ranks. The scores were better than the record.`,
        `${formatSigned(row.luck)} against the weekly ranks. The scores did not become wins.`,
      ],
      seed,
    );
  }
  return pick(
    [
      `Luck is ${formatSigned(row.luck)}. The record and the weekly ranks are in the same place.`,
      `${formatSigned(row.luck)}. The record and the weekly ranks are in the same place.`,
    ],
    seed,
  );
}

function weeksOf(lines: WeekScore[]) {
  const map = new Map<number, WeekScore[]>();
  for (const line of lines) {
    const list = map.get(line.week) ?? [];
    if (list.some((row) => row.teamId === line.teamId)) continue;
    list.push(line);
    map.set(line.week, list);
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]);
}

function rate(row: ScheduleResult) {
  return row.games ? (row.wins + row.ties / 2) / row.games : -1;
}

function replay(weeks: [number, WeekScore[]][], teamId: number, ownerId: number): ScheduleResult {
  let wins = 0;
  let losses = 0;
  let ties = 0;
  let games = 0;
  for (const [, rows] of weeks) {
    const mine = rows.find((row) => row.teamId === teamId);
    const owner = rows.find((row) => row.teamId === ownerId);
    if (!mine || !owner || owner.opponentId === teamId) continue;
    games += 1;
    if (mine.score > owner.opponentScore) wins += 1;
    else if (mine.score < owner.opponentScore) losses += 1;
    else ties += 1;
  }
  return { teamId: ownerId, wins, losses, ties, games };
}

function highlights(lines: WeekScore[]): MatchupHighlight[] {
  const seen = new Set<string>();
  const games: MatchupHighlight[] = [];
  for (const row of lines) {
    const key = `${row.week}:${Math.min(row.teamId, row.opponentId)}-${Math.max(row.teamId, row.opponentId)}`;
    if (seen.has(key) || row.score === row.opponentScore) continue;
    seen.add(key);
    const won = row.score > row.opponentScore;
    games.push({
      week: row.week,
      winnerId: won ? row.teamId : row.opponentId,
      loserId: won ? row.opponentId : row.teamId,
      winnerScore: Math.max(row.score, row.opponentScore),
      loserScore: Math.min(row.score, row.opponentScore),
      margin: Math.abs(row.score - row.opponentScore),
    });
  }
  return games;
}

export function buildLuck(lines: WeekScore[]): LuckBuild {
  const weeks = weeksOf(lines);
  const ids = [...new Set(lines.map((line) => line.teamId))].sort((a, b) => a - b);
  const blank = () => ({
    wins: 0,
    losses: 0,
    ties: 0,
    allPlayWins: 0,
    allPlayLosses: 0,
    allPlayTies: 0,
    expectedWins: 0,
    pointsAgainst: 0,
    belowMedianWins: 0,
    aboveMedianLosses: 0,
    closeWins: 0,
    closeLosses: 0,
    closeTies: 0,
  });
  const acc = new Map(ids.map((id) => [id, blank()]));

  for (const [, rows] of weeks) {
    const mid = median(rows.map((row) => row.score));
    for (const row of rows) {
      const item = acc.get(row.teamId);
      if (!item) continue;
      if (row.result === "W") item.wins += 1;
      else if (row.result === "L") item.losses += 1;
      else item.ties += 1;
      item.pointsAgainst += row.opponentScore;
      if (row.result === "W" && row.score < mid) item.belowMedianWins += 1;
      if (row.result === "L" && row.score > mid) item.aboveMedianLosses += 1;
      if (Math.abs(row.score - row.opponentScore) < CLOSE_GAME_POINTS) {
        if (row.result === "W") item.closeWins += 1;
        else if (row.result === "L") item.closeLosses += 1;
        else item.closeTies += 1;
      }
      let beaten = 0;
      let tied = 0;
      let lost = 0;
      for (const other of rows) {
        if (other.teamId === row.teamId) continue;
        if (row.score > other.score) beaten += 1;
        else if (row.score < other.score) lost += 1;
        else tied += 1;
      }
      const games = beaten + lost + tied;
      item.allPlayWins += beaten;
      item.allPlayLosses += lost;
      item.allPlayTies += tied;
      if (games) item.expectedWins += (beaten + tied / 2) / games;
    }
  }

  const teams: LuckTeam[] = ids.map((teamId) => {
    const item = acc.get(teamId)!;
    const schedules = ids.filter((id) => id !== teamId).map((id) => replay(weeks, teamId, id));
    const played = schedules.filter((row) => row.games > 0);
    const averageWins = played.length ? played.reduce((sum, row) => sum + row.wins, 0) / played.length : 0;
    const ordered = [...played].sort((a, b) => rate(b) - rate(a) || b.wins - a.wins || a.teamId - b.teamId);
    return {
      teamId,
      rank: 0,
      ...item,
      luck: item.wins - item.expectedWins,
      schedules,
      schedule: {
        averageWins,
        delta: item.wins - averageWins,
        samples: played.length,
        best: ordered[0] ?? null,
        worst: ordered.length ? ordered[ordered.length - 1] : null,
      },
    };
  });

  teams.sort((a, b) => b.luck - a.luck || b.wins - a.wins || a.teamId - b.teamId);
  teams.forEach((row, index) => {
    row.rank = index + 1;
  });

  const games = highlights(lines);
  return {
    teams,
    highlights: {
      heists: [...games].sort((a, b) => a.winnerScore - b.winnerScore || a.margin - b.margin || a.week - b.week),
      robbed: [...games].sort((a, b) => b.loserScore - a.loserScore || b.margin - a.margin || a.week - b.week),
      blowouts: [...games].sort((a, b) => b.margin - a.margin || b.winnerScore - a.winnerScore || a.week - b.week),
    },
  };
}
