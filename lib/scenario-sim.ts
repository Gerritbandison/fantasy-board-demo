/**
 * Week-14 playoff scenarios. Wins, then points for. A tie adds no win.
 * The season model samples each team's completed-week mean and sample standard deviation.
 * The ESPN model samples the week projection plus the playoff file's bias and standard deviation.
 * Picked winners are forced. The score is still sampled, so points for can break a tie.
 */

import { formatPct, phi, rngFrom } from "./playoff-sim.ts";

export type ScoringModel = "season" | "espn";

export interface ScenarioTeam {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  owner?: string;
  wins: number;
  losses: number;
  ties: number;
  pf: number;
  /** Final weekly scores before the scenario week. */
  scores: number[];
  espnProj: number;
  espnBias: number;
  espnSd: number;
}

export interface ScenarioGame {
  homeId: number;
  awayId: number;
  homeProj: number;
  awayProj: number;
}

export interface ScenarioSetup {
  season: number;
  throughWeek: number;
  scenarioWeek: number;
  playoffSpots: number;
  regularSeasonWeeks: number;
  tiebreak: string;
  statusLabel: string | null;
  teams: ScenarioTeam[];
  games: ScenarioGame[];
}

export interface FieldTeam {
  id: number;
  playoffOdds: number;
  /** Index 0 is the 1 seed. */
  seedOdds: number[];
  avgSeed: number;
  expectedWins: number;
  expectedLosses: number;
  avgPf: number;
}

export interface GameSplit {
  gameIndex: number;
  homeId: number;
  awayId: number;
  homeWins: number;
  awayWins: number;
  oddsIfHome: number[];
  oddsIfAway: number[];
  avgSeedIfHome: number[];
  avgSeedIfAway: number[];
  oddsIfWinner(teamId: number, winnerId: number): number;
}

export interface FieldSim {
  n: number;
  model: ScoringModel;
  teams: FieldTeam[];
  games: GameSplit[];
}

export type WinsFate = "safe" | "out" | "pf";

export interface TeamBrief {
  id: number;
  fate: "clinched" | "eliminated" | "alive";
  safe: number;
  out: number;
  pf: number;
  masks: number;
  /** Every mask where this team wins its game is in, before points for. */
  winClinchesOnWins: boolean;
  lossEliminatesOnWins: boolean;
}

export interface PfGap {
  teamId: number;
  behind: number;
  passSeason: number;
  passEspn: number;
}

export interface FeaturedFacts {
  leaderId: number;
  opponentId: number;
  gameIndex: number;
  rivalId: number;
  spoilerId: number;
  gaps: PfGap[];
  outIfRivalWins: boolean;
  inSomePathIfSpoilerWins: boolean;
  lossRecord: { wins: number; losses: number };
}

export interface FeaturedStory extends FeaturedFacts {
  seasonIfLoss: number;
  espnIfLoss: number;
  seasonIfWin: number;
  espnIfWin: number;
}

export interface RootItem {
  teamId: number;
  gameIndex: number;
  winnerId: number;
  loserId: number;
  swing: number;
  kind: "playoff" | "seed";
}

export interface RoastContext {
  brief: TeamBrief;
  field: FieldSim;
  featured: FeaturedStory;
  pfRank: number;
  picks?: (number | null)[] | null;
}

const PLAYOFF_SWING = 0.05;
const SEED_SWING = 0.25;

export function recordOf(team: { wins: number; losses: number; ties: number }) {
  return team.ties ? `${team.wins}-${team.losses}-${team.ties}` : `${team.wins}-${team.losses}`;
}

export function pointsOf(n: number) {
  return n.toFixed(2);
}

export function ordinal(n: number) {
  const suffix = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${suffix[(v - 20) % 10] || suffix[v] || suffix[0]}`;
}

export function teamOf(setup: ScenarioSetup, id: number) {
  const team = setup.teams.find((row) => row.id === id);
  if (!team) throw new Error(`Unknown team ${id}`);
  return team;
}

export function scoringDist(team: ScenarioTeam, model: ScoringModel) {
  if (model === "espn" || team.scores.length === 0) {
    return { mean: team.espnProj + team.espnBias, sd: Math.max(team.espnSd, 0) };
  }
  const n = team.scores.length;
  const mean = team.scores.reduce((sum, score) => sum + score, 0) / n;
  if (n < 2) return { mean, sd: Math.max(team.espnSd, 0) };
  const variance = team.scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / (n - 1);
  return { mean, sd: Math.sqrt(variance) };
}

function sideDist(setup: ScenarioSetup, game: ScenarioGame, side: "home" | "away", model: ScoringModel): [number, number] {
  const id = side === "home" ? game.homeId : game.awayId;
  const team = teamOf(setup, id);
  if (model === "season") {
    const dist = scoringDist(team, "season");
    return [dist.mean, dist.sd];
  }
  const proj = side === "home" ? game.homeProj : game.awayProj;
  return [proj + team.espnBias, Math.max(team.espnSd, 0)];
}

export function winProb(setup: ScenarioSetup, gameIndex: number, teamId: number, model: ScoringModel) {
  const game = setup.games[gameIndex];
  if (!game) throw new Error(`No game ${gameIndex}`);
  const [homeMean, homeSd] = sideDist(setup, game, "home", model);
  const [awayMean, awaySd] = sideDist(setup, game, "away", model);
  const sd = Math.sqrt(homeSd * homeSd + awaySd * awaySd);
  const home = sd === 0 ? (homeMean === awayMean ? 0.5 : homeMean > awayMean ? 1 : 0) : phi((homeMean - awayMean) / sd);
  if (teamId === game.homeId) return home;
  if (teamId === game.awayId) return 1 - home;
  throw new Error(`Team ${teamId} is not in game ${gameIndex}`);
}

/** Probability the other team outscores the leader by more than the current points-for gap. */
export function pfPassProbability(leader: ScenarioTeam, other: ScenarioTeam, model: ScoringModel) {
  const lead = scoringDist(leader, model);
  const chase = scoringDist(other, model);
  const gap = leader.pf - other.pf;
  const sd = Math.sqrt(lead.sd * lead.sd + chase.sd * chase.sd);
  const edge = gap - (chase.mean - lead.mean);
  if (sd === 0) return edge > 0 ? 0 : edge < 0 ? 1 : 0;
  return 1 - phi(edge / sd);
}

export function standingsOrder(setup: ScenarioSetup) {
  return [...setup.teams].sort((a, b) => b.wins - a.wins || b.pf - a.pf || a.id - b.id);
}

export function pfRank(setup: ScenarioSetup, teamId: number) {
  return [...setup.teams].sort((a, b) => b.pf - a.pf || a.id - b.id).findIndex((row) => row.id === teamId) + 1;
}

export function gameIndexOf(setup: ScenarioSetup, teamId: number) {
  return setup.games.findIndex((game) => game.homeId === teamId || game.awayId === teamId);
}

export function opponentId(setup: ScenarioSetup, teamId: number) {
  const game = setup.games[gameIndexOf(setup, teamId)];
  if (!game) throw new Error(`Team ${teamId} has no game`);
  return game.homeId === teamId ? game.awayId : game.homeId;
}

export function winnerMasks(setup: ScenarioSetup) {
  const count = setup.games.length;
  if (count > 12) throw new Error(`Too many games to enumerate (${count})`);
  const masks: number[][] = [];
  const total = 1 << count;
  for (let mask = 0; mask < total; mask++) {
    masks.push(setup.games.map((game, index) => (((mask >> index) & 1) === 0 ? game.homeId : game.awayId)));
  }
  return masks;
}

export function finalWins(setup: ScenarioSetup, winners: number[]) {
  const wins = new Map(setup.teams.map((team) => [team.id, team.wins]));
  setup.games.forEach((game, index) => {
    const winner = winners[index];
    if (winner == null) return;
    wins.set(winner, (wins.get(winner) ?? 0) + 1);
  });
  return wins;
}

export function winsFate(setup: ScenarioSetup, teamId: number, winners: number[]): WinsFate {
  const wins = finalWins(setup, winners);
  const mine = wins.get(teamId);
  if (mine == null) throw new Error(`Unknown team ${teamId}`);
  let more = 0;
  let equal = 0;
  for (const team of setup.teams) {
    const value = wins.get(team.id) ?? 0;
    if (value > mine) more += 1;
    else if (value === mine) equal += 1;
  }
  if (more >= setup.playoffSpots) return "out";
  if (more + equal <= setup.playoffSpots) return "safe";
  return "pf";
}

export function teamBriefs(setup: ScenarioSetup): TeamBrief[] {
  const masks = winnerMasks(setup);
  return setup.teams.map((team) => {
    let safe = 0;
    let out = 0;
    let pf = 0;
    let winSafe = 0;
    let winCount = 0;
    let lossOut = 0;
    let lossCount = 0;
    const gameIndex = gameIndexOf(setup, team.id);
    for (const winners of masks) {
      const fate = winsFate(setup, team.id, winners);
      if (fate === "safe") safe += 1;
      else if (fate === "out") out += 1;
      else pf += 1;
      if (gameIndex < 0) continue;
      if (winners[gameIndex] === team.id) {
        winCount += 1;
        if (fate === "safe") winSafe += 1;
      } else {
        lossCount += 1;
        if (fate === "out") lossOut += 1;
      }
    }
    const total = masks.length;
    const fate = out === total ? "eliminated" : safe === total ? "clinched" : "alive";
    return {
      id: team.id,
      fate,
      safe,
      out,
      pf,
      masks: total,
      winClinchesOnWins: winCount > 0 && winSafe === winCount,
      lossEliminatesOnWins: lossCount > 0 && lossOut === lossCount,
    };
  });
}

export function featuredFacts(setup: ScenarioSetup): FeaturedFacts | null {
  const briefs = new Map(teamBriefs(setup).map((row) => [row.id, row]));
  const alive = setup.teams.filter((team) => briefs.get(team.id)?.fate === "alive");
  if (!alive.length) return null;
  const leader = alive.reduce((best, team) => (team.pf > best.pf ? team : best));
  const gameIndex = gameIndexOf(setup, leader.id);
  if (gameIndex < 0) return null;
  const opponent = opponentId(setup, leader.id);
  const masks = winnerMasks(setup);
  let rivalId = 0;
  for (const candidate of setup.teams) {
    if (candidate.id === leader.id || candidate.id === opponent) continue;
    const candidateGame = gameIndexOf(setup, candidate.id);
    if (candidateGame < 0) continue;
    const whenTheyWin = masks.filter((winners) => winners[gameIndex] !== leader.id && winners[candidateGame] === candidate.id);
    const whenTheyLose = masks.filter((winners) => winners[gameIndex] !== leader.id && winners[candidateGame] !== candidate.id);
    if (!whenTheyWin.length || !whenTheyLose.length) continue;
    const alwaysOut = whenTheyWin.every((winners) => winsFate(setup, leader.id, winners) === "out");
    const hasPath = whenTheyLose.some((winners) => winsFate(setup, leader.id, winners) !== "out");
    if (!alwaysOut || !hasPath) continue;
    if (!rivalId) {
      rivalId = candidate.id;
      continue;
    }
    const current = teamOf(setup, rivalId);
    if (candidate.wins > current.wins || (candidate.wins === current.wins && candidate.pf > current.pf)) rivalId = candidate.id;
  }
  if (!rivalId) return null;
  const rivalGame = gameIndexOf(setup, rivalId);
  const spoilerId = opponentId(setup, rivalId);
  const whenSpoilerWins = masks.filter((winners) => winners[gameIndex] !== leader.id && winners[rivalGame] === spoilerId);
  const tied = new Set<number>();
  for (const winners of masks) {
    if (winners[gameIndex] === leader.id) continue;
    const wins = finalWins(setup, winners);
    const leaderWins = wins.get(leader.id);
    for (const team of setup.teams) {
      if (team.id !== leader.id && wins.get(team.id) === leaderWins) tied.add(team.id);
    }
  }
  const gaps = [...tied]
    .map((teamId) => {
      const team = teamOf(setup, teamId);
      return {
        teamId,
        behind: leader.pf - team.pf,
        passSeason: pfPassProbability(leader, team, "season"),
        passEspn: pfPassProbability(leader, team, "espn"),
      };
    })
    .sort((a, b) => a.behind - b.behind || a.teamId - b.teamId);
  return {
    leaderId: leader.id,
    opponentId: opponent,
    gameIndex,
    rivalId,
    spoilerId,
    gaps,
    outIfRivalWins: true,
    inSomePathIfSpoilerWins: whenSpoilerWins.some((winners) => winsFate(setup, leader.id, winners) !== "out"),
    lossRecord: { wins: leader.wins, losses: leader.losses + 1 },
  };
}

export function withFeaturedOdds(facts: FeaturedFacts, season: FieldSim, espn: FieldSim): FeaturedStory {
  const seasonGame = season.games[facts.gameIndex];
  const espnGame = espn.games[facts.gameIndex];
  return {
    ...facts,
    seasonIfLoss: seasonGame.oddsIfWinner(facts.leaderId, facts.opponentId),
    espnIfLoss: espnGame.oddsIfWinner(facts.leaderId, facts.opponentId),
    seasonIfWin: seasonGame.oddsIfWinner(facts.leaderId, facts.leaderId),
    espnIfWin: espnGame.oddsIfWinner(facts.leaderId, facts.leaderId),
  };
}

export function featuredCopy(setup: ScenarioSetup, story: FeaturedStory) {
  const leader = teamOf(setup, story.leaderId);
  const opponent = teamOf(setup, story.opponentId);
  const rival = teamOf(setup, story.rivalId);
  const spoiler = teamOf(setup, story.spoilerId);
  const gaps = story.gaps.map((row) => `${teamOf(setup, row.teamId).name} is ${pointsOf(row.behind)} behind`).join("; ");
  const title = `If ${opponent.name} beats ${leader.name}`;
  const path = story.outIfRivalWins
    ? `${leader.name} is in only if ${spoiler.name} beats ${rival.name}. If ${rival.name} wins, at least ${setup.playoffSpots} teams finish with more wins, so points for never gets a vote.`
    : `${leader.name} still has a wins path if ${rival.name} wins.`;
  const winLine =
    story.seasonIfWin >= 0.99 && story.espnIfWin >= 0.99
      ? `If ${leader.name} wins, that clinches.`
      : `If ${leader.name} wins, the odds are ${formatPct(story.seasonIfWin)} on season scoring and ${formatPct(story.espnIfWin)} on the ESPN projections.`;
  return {
    title,
    body: [
      `${leader.name} falls to ${story.lossRecord.wins}-${story.lossRecord.losses}.`,
      path,
      `At ${story.lossRecord.wins}-${story.lossRecord.losses}, ${gaps}. None of those gaps is a real tiebreak.`,
      `Odds after a loss are ${formatPct(story.seasonIfLoss, 1)} on season scoring and ${formatPct(story.espnIfLoss, 1)} on the ESPN projections. That tracks ${spoiler.name} beating ${rival.name}, because the tiebreak is already decided.`,
      winLine,
    ],
  };
}

export function scenarioDescription(setup: ScenarioSetup) {
  const facts = featuredFacts(setup);
  const base = `Week ${setup.scenarioWeek} is the last week of the ${setup.season} Chicken League regular season. Pick each winner. The top ${setup.playoffSpots} make the playoffs, ranked by wins then points for.`;
  if (!facts) return base;
  const leader = teamOf(setup, facts.leaderId);
  const opponent = teamOf(setup, facts.opponentId);
  const spoiler = teamOf(setup, facts.spoilerId);
  const rival = teamOf(setup, facts.rivalId);
  return `${base} ${leader.name} leads the league in points at ${pointsOf(leader.pf)} and plays ${opponent.name}. If ${opponent.name} wins, ${leader.name} needs ${spoiler.name} to beat ${rival.name}.`;
}

export function methodNote(setup: ScenarioSetup, runs: number) {
  return `Season scoring uses each team's Week 1–${setup.throughWeek} mean and sample standard deviation. The ESPN model uses the Week ${setup.scenarioWeek} projection plus the bias and standard deviation in the playoff file. ${runs.toLocaleString("en-US")} runs, seed 7. ${setup.tiebreak} Undecided games are sampled. A picked winner keeps that result, and the score is still sampled so points for can break a tie.`;
}

function seedThreat(setup: ScenarioSetup, team: ScenarioTeam) {
  const threats = setup.teams
    .filter((row) => row.id !== team.id && row.pf > team.pf && row.wins + 1 >= team.wins)
    .sort((a, b) => b.pf - a.pf || a.id - b.id);
  const threat = threats[0];
  if (!threat) return null;
  return { name: threat.name, gap: threat.pf - team.pf };
}

function sharpCut(setup: ScenarioSetup, team: ScenarioTeam) {
  const worse = setup.teams.filter((row) => row.id !== team.id && row.wins <= team.wins - 3);
  const richer = worse.filter((row) => row.pf > team.pf).sort((a, b) => b.pf - a.pf);
  if (richer[0]) return `${richer[0].name} has more points at ${recordOf(richer[0])}.`;
  const close = worse
    .map((row) => ({ row, gap: team.pf - row.pf }))
    .filter((item) => item.gap >= 0 && item.gap < 25)
    .sort((a, b) => a.gap - b.gap);
  if (close[0]) return `${pointsOf(close[0].gap)} points ahead of ${close[0].row.name}, who are ${recordOf(close[0].row)}.`;
  return null;
}

export function scenarioRoast(setup: ScenarioSetup, teamId: number, ctx: RoastContext) {
  const team = teamOf(setup, teamId);
  const open = `${recordOf(team)} and ${pointsOf(team.pf)} points.`;
  const place = `${ordinal(ctx.pfRank)} in scoring.`;
  const featured = ctx.featured;
  const gameIndex = gameIndexOf(setup, teamId);
  const opponent = gameIndex >= 0 ? teamOf(setup, opponentId(setup, teamId)) : null;
  const row = ctx.field.teams[setup.teams.findIndex((item) => item.id === teamId)];
  const winner = ctx.picks && gameIndex >= 0 ? (ctx.picks[gameIndex] ?? null) : null;
  const won = winner === team.id;
  const lost = opponent != null && winner === opponent.id;
  const line =
    won || lost
      ? `${recordOf({ ...team, wins: team.wins + (won ? 1 : 0), losses: team.losses + (lost ? 1 : 0) })} and ${pointsOf(team.pf)} points.`
      : open;
  const liveOdds = row && Number.isFinite(row.playoffOdds) ? row.playoffOdds : 0;
  const sideOdds = (side: "win" | "loss") => {
    if (!opponent || !row || gameIndex < 0) return 0;
    if (won || lost) return liveOdds;
    const value =
      side === "win" ? ctx.field.games[gameIndex].oddsIfWinner(teamId, teamId) : ctx.field.games[gameIndex].oddsIfWinner(teamId, opponent.id);
    return Number.isFinite(value) ? value : 0;
  };

  if (team.id === featured.leaderId && opponent) {
    const spoiler = teamOf(setup, featured.spoilerId);
    const rival = teamOf(setup, featured.rivalId);
    const gap = featured.gaps.find((item) => item.teamId === featured.rivalId);
    const behind = `${rival.name} is ${pointsOf(gap?.behind ?? 0)} points back.`;
    if (won) return `${line} ${place} The win clinches.`;
    const spoilerGame = gameIndexOf(setup, featured.spoilerId);
    const spoilerPick = spoilerGame >= 0 ? (ctx.picks?.[spoilerGame] ?? null) : null;
    if (lost && spoilerPick === featured.spoilerId) {
      return `${line} ${place} The loss to ${opponent.name} needed a favor, and ${spoiler.name} (${recordOf(spoiler)}) already beat ${rival.name}. That path is in. ${behind} The top-scoring team got the favor from that record.`;
    }
    if (lost && spoilerPick === featured.rivalId) {
      return `${line} ${place} Out. ${rival.name} beat ${spoiler.name}, so at least 4 teams finish with more wins. Points never get a vote.`;
    }
    const lossWord = lost ? "The loss" : "A loss";
    return `${line} ${place} ${lossWord} to ${opponent.name} leaves one path: ${spoiler.name} (${recordOf(spoiler)}) beats ${rival.name}. ${behind} The top-scoring team needs a favor from that record.`;
  }
  if (team.id === featured.rivalId && opponent) {
    const leader = teamOf(setup, featured.leaderId);
    const gap = featured.gaps.find((item) => item.teamId === team.id);
    const behind = `${pointsOf(gap?.behind ?? 0)} behind ${leader.name}, ${place}`;
    if (lost) return `${line} ${behind} Out. ${leader.name} holds the tiebreak either way.`;
    const featuredPick = ctx.picks?.[featured.gameIndex] ?? null;
    const verb = won ? "The win" : "A win";
    const seasonBit =
      featuredPick === featured.opponentId
        ? `${verb} over ${opponent.name} is the season.`
        : featuredPick === featured.leaderId
          ? `${verb} over ${opponent.name} still loses the tiebreak to ${leader.name}.`
          : `${verb} over ${opponent.name} is the season if ${teamOf(setup, featured.opponentId).name} beats ${leader.name}.`;
    return `${line} ${behind} ${seasonBit} ${leader.name} holds the tiebreak either way.`;
  }
  if (team.id === featured.spoilerId) {
    const rival = teamOf(setup, featured.rivalId);
    const leader = teamOf(setup, featured.leaderId);
    const upset = gameIndex >= 0 && winProb(setup, gameIndex, team.id, "season") < 0.5;
    const ask = upset ? "upset" : "win";
    if (won) return `${team.name} is ${line} ${place} The playoffs are out of reach. The win is the ${ask} ${leader.name} needs.`;
    if (lost) return `${team.name} is ${line} ${place} The playoffs are out of reach. The loss lets ${rival.name} through.`;
    return `${team.name} is ${open} ${place} The playoffs are out of reach. ${rival.name} still has to play this team, and ${leader.name} needs the ${ask}.`;
  }
  if (ctx.brief.fate === "clinched" || (row && row.playoffOdds >= 0.995 && !lost)) {
    const mostWins = Math.max(...setup.teams.map((item) => item.wins));
    const threat = seedThreat(setup, team);
    if (lost && threat) return `${line} Clinched. The loss can hand the 1 seed to ${threat.name}, who lead by ${pointsOf(threat.gap)} points for.`;
    if (team.wins === mostWins && threat && !won) {
      return `${line} Clinched. ${threat.name} already leads by ${pointsOf(threat.gap)} points for, so a loss can hand over the 1 seed.`;
    }
    return `${line} Clinched. Week ${setup.scenarioWeek} only moves the seed.`;
  }
  const gap = featured.gaps.find((item) => item.teamId === team.id);
  if (gap && (ctx.brief.fate === "eliminated" || (row && liveOdds < 0.02) || lost)) {
    const leader = teamOf(setup, featured.leaderId);
    const attempt = lost ? `the loss to ${opponent?.name ?? "the opponent"}` : won ? `the win over ${opponent?.name ?? "the opponent"}` : `a win over ${opponent?.name ?? "the opponent"}`;
    return `${line} ${place} Out. ${pointsOf(gap.behind)} points behind ${leader.name} at the same win total, and ${attempt} does not close that.`;
  }
  if (ctx.brief.fate === "eliminated" || (row && liveOdds < 0.02 && sideOdds("win") < 0.02)) {
    return `${line} ${place} Out. ${team.wins + 1} wins is the ceiling.`;
  }
  if (won) {
    const bit = liveOdds >= 0.995 ? "The win clinches." : `The win leaves ${formatPct(liveOdds)}.`;
    const cut = sharpCut(setup, team);
    return `${line} ${place} ${bit}${cut ? ` ${cut}` : ""}`;
  }
  if (lost) {
    const bit = liveOdds <= 0.005 ? "The loss ends it." : `The loss leaves ${formatPct(liveOdds)}.`;
    const cut = sharpCut(setup, team);
    return `${line} ${place} ${bit}${cut ? ` ${cut}` : ""}`;
  }
  const ifWin = sideOdds("win");
  const ifLoss = sideOdds("loss");
  const winBit = ifWin >= 0.995 ? `A win over ${opponent?.name ?? "the opponent"} clinches.` : `A win over ${opponent?.name ?? "the opponent"} is ${formatPct(ifWin)}.`;
  const lossBit = ifLoss <= 0.005 ? "A loss ends it." : `A loss leaves ${formatPct(ifLoss)}.`;
  const cut = sharpCut(setup, team);
  return `${line} ${place} ${winBit} ${lossBit}${cut ? ` ${cut}` : ""}`;
}

export function rootForList(setup: ScenarioSetup, field: FieldSim, briefs: TeamBrief[]): RootItem[] {
  const briefOf = new Map(briefs.map((row) => [row.id, row]));
  const items: RootItem[] = [];
  setup.teams.forEach((team, teamIndex) => {
    const row = field.teams[teamIndex];
    const brief = briefOf.get(team.id);
    if (!row || !brief) return;
    if (row.playoffOdds < 0.02 && brief.fate !== "clinched") return;
    field.games.forEach((game) => {
      if (game.homeWins < 30 || game.awayWins < 30) return;
      const homeOdds = game.oddsIfHome[teamIndex];
      const awayOdds = game.oddsIfAway[teamIndex];
      const playoffSwing = homeOdds - awayOdds;
      let winnerId: number | null = null;
      let swing = 0;
      let kind: RootItem["kind"] = "playoff";
      if (Math.abs(playoffSwing) >= PLAYOFF_SWING) {
        winnerId = playoffSwing > 0 ? game.homeId : game.awayId;
        swing = Math.abs(playoffSwing);
      } else if (row.playoffOdds >= 0.995) {
        const seedSwing = game.avgSeedIfAway[teamIndex] - game.avgSeedIfHome[teamIndex];
        if (Math.abs(seedSwing) >= SEED_SWING) {
          winnerId = seedSwing > 0 ? game.homeId : game.awayId;
          swing = Math.abs(seedSwing);
          kind = "seed";
        }
      }
      if (winnerId == null) return;
      items.push({
        teamId: team.id,
        gameIndex: game.gameIndex,
        winnerId,
        loserId: winnerId === game.homeId ? game.awayId : game.homeId,
        swing,
        kind,
      });
    });
  });
  const order = new Map(standingsOrder(setup).map((team, index) => [team.id, index]));
  items.sort((a, b) => (order.get(a.teamId) ?? 0) - (order.get(b.teamId) ?? 0) || b.swing - a.swing);
  return items;
}

export function needsText(setup: ScenarioSetup, teamId: number, field: FieldSim, brief: TeamBrief, roots: RootItem[]) {
  const team = teamOf(setup, teamId);
  const record = recordOf(team);
  const gameIndex = gameIndexOf(setup, teamId);
  if (gameIndex < 0) return `${record}. No game left.`;
  const opponent = teamOf(setup, opponentId(setup, teamId));
  const row = field.teams[setup.teams.findIndex((item) => item.id === teamId)];
  const ifWin = field.games[gameIndex].oddsIfWinner(teamId, teamId);
  const ifLoss = field.games[gameIndex].oddsIfWinner(teamId, opponent.id);
  if (brief.fate === "clinched" || row.playoffOdds >= 0.995) {
    const mostWins = Math.max(...setup.teams.map((item) => item.wins));
    const threat = seedThreat(setup, team);
    if (team.wins === mostWins && threat) {
      return `${record}. Clinched. ${threat.name} already leads by ${pointsOf(threat.gap)} points for, so a loss can hand over the 1 seed.`;
    }
    return `${record}. Clinched. Week ${setup.scenarioWeek} only moves the seed.`;
  }
  if (row.playoffOdds < 0.02 && ifWin < 0.02) {
    const gap = featuredFacts(setup)?.gaps.find((item) => item.teamId === teamId);
    if (gap) return `${record}. Eliminated. The tiebreak gap is ${pointsOf(gap.behind)} points.`;
    return `${record}. Eliminated. ${team.wins + 1} wins is the ceiling.`;
  }
  const winBit = ifWin >= 0.995 ? `A win over ${opponent.name} clinches.` : `A win over ${opponent.name} leaves ${formatPct(ifWin)}.`;
  const lossBit = ifLoss <= 0.005 ? "A loss ends it." : `A loss leaves ${formatPct(ifLoss)}.`;
  const help = roots.filter((item) => item.teamId === teamId && item.winnerId !== teamId && item.kind === "playoff");
  const helpBit = help.length
    ? ` Root for ${help.map((item) => `${teamOf(setup, item.winnerId).name} over ${teamOf(setup, item.loserId).name}`).join(", and ")}.`
    : "";
  return `${record}. ${winBit} ${lossBit}${helpBit}`;
}

export function encodePicks(picks: (number | null)[]) {
  if (picks.every((id) => id == null)) return null;
  return picks.map((id) => (id == null ? "-" : String(id))).join(".");
}

export function decodePicks(setup: ScenarioSetup, raw: string | null) {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== setup.games.length) return null;
  const picks: (number | null)[] = [];
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    if (part === "-" || part === "") {
      picks.push(null);
      continue;
    }
    const id = Number(part);
    const game = setup.games[index];
    if (!game || (id !== game.homeId && id !== game.awayId)) return null;
    picks.push(id);
  }
  return picks;
}

export function appliedRecord(setup: ScenarioSetup, teamId: number, picks: (number | null)[]) {
  const team = teamOf(setup, teamId);
  const gameIndex = gameIndexOf(setup, teamId);
  const winner = gameIndex < 0 ? null : picks[gameIndex];
  if (winner == null) return { text: recordOf(team), locked: false };
  if (winner === teamId) return { text: recordOf({ ...team, wins: team.wins + 1 }), locked: true };
  return { text: recordOf({ ...team, losses: team.losses + 1 }), locked: true };
}

function gaussOf(rand: () => number) {
  return () => {
    const u = 1 - rand();
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

function samplePair(gauss: () => number, homeMean: number, homeSd: number, awayMean: number, awaySd: number, wantHome: boolean | undefined) {
  let home = 0;
  let away = 0;
  for (let attempt = 0; attempt < 60; attempt++) {
    home = homeMean + homeSd * gauss();
    away = awayMean + awaySd * gauss();
    if (wantHome === undefined || wantHome === home > away) break;
  }
  if (wantHome !== undefined && wantHome !== home > away) {
    if (wantHome) home = Math.max(home, away) + 0.01;
    else away = Math.max(home, away) + 0.01;
  }
  return [home, away] as const;
}

function applyScore(wins: Float64Array, losses: Float64Array, pf: Float64Array, homeIndex: number, awayIndex: number, home: number, away: number) {
  pf[homeIndex] += home;
  pf[awayIndex] += away;
  if (home > away) {
    wins[homeIndex] += 1;
    losses[awayIndex] += 1;
    return 1;
  }
  if (away > home) {
    wins[awayIndex] += 1;
    losses[homeIndex] += 1;
    return -1;
  }
  return 0;
}

function ranked(wins: Float64Array, pf: Float64Array) {
  const order = Array.from(wins, (_, index) => index);
  order.sort((a, b) => wins[b] - wins[a] || pf[b] - pf[a] || a - b);
  return order;
}

export function simulateField(
  setup: ScenarioSetup,
  opts: { model: ScoringModel; n: number; seed: number; forced?: (number | null)[] },
): FieldSim {
  const ids = setup.teams.map((team) => team.id);
  const index = new Map(ids.map((id, position) => [id, position]));
  const count = ids.length;
  const games = setup.games.length;
  const spots = setup.playoffSpots;
  const homeIndex: number[] = [];
  const awayIndex: number[] = [];
  const homeId: number[] = [];
  const awayId: number[] = [];
  const means: [number, number][] = [];
  const sds: [number, number][] = [];
  setup.games.forEach((game, gameIndex) => {
    const home = index.get(game.homeId);
    const away = index.get(game.awayId);
    if (home == null || away == null) throw new Error(`Game ${gameIndex} names an unknown team`);
    homeIndex.push(home);
    awayIndex.push(away);
    homeId.push(game.homeId);
    awayId.push(game.awayId);
    means.push([sideDist(setup, game, "home", opts.model)[0], sideDist(setup, game, "away", opts.model)[0]]);
    sds.push([sideDist(setup, game, "home", opts.model)[1], sideDist(setup, game, "away", opts.model)[1]]);
  });
  const baseWins = Float64Array.from(setup.teams.map((team) => team.wins));
  const baseLosses = Float64Array.from(setup.teams.map((team) => team.losses));
  const basePf = Float64Array.from(setup.teams.map((team) => team.pf));
  const made = new Uint32Array(count);
  const seedSum = new Float64Array(count);
  const pfSum = new Float64Array(count);
  const winSum = new Float64Array(count);
  const lossSum = new Float64Array(count);
  const seedCounts = Array.from({ length: count }, () => new Uint32Array(count));
  const homeN = new Uint32Array(games);
  const awayN = new Uint32Array(games);
  const madeHome = Array.from({ length: games }, () => new Uint32Array(count));
  const madeAway = Array.from({ length: games }, () => new Uint32Array(count));
  const seedHome = Array.from({ length: games }, () => new Float64Array(count));
  const seedAway = Array.from({ length: games }, () => new Float64Array(count));
  const wins = new Float64Array(count);
  const losses = new Float64Array(count);
  const pf = new Float64Array(count);
  const rand = rngFrom(opts.seed);
  const gauss = gaussOf(rand);

  for (let sim = 0; sim < opts.n; sim++) {
    wins.set(baseWins);
    losses.set(baseLosses);
    pf.set(basePf);
    const won = new Uint8Array(games);
    for (let gameIndex = 0; gameIndex < games; gameIndex++) {
      const forced = opts.forced?.[gameIndex];
      if (forced != null && forced !== homeId[gameIndex] && forced !== awayId[gameIndex]) {
        throw new Error(`Forced winner ${forced} is not in game ${gameIndex}`);
      }
      const wantHome = forced == null ? undefined : forced === homeId[gameIndex];
      const [homeScore, awayScore] = samplePair(gauss, means[gameIndex][0], sds[gameIndex][0], means[gameIndex][1], sds[gameIndex][1], wantHome);
      const outcome = applyScore(wins, losses, pf, homeIndex[gameIndex], awayIndex[gameIndex], homeScore, awayScore);
      won[gameIndex] = outcome > 0 ? 1 : outcome < 0 ? 2 : 0;
    }
    const order = ranked(wins, pf);
    for (let place = 0; place < count; place++) {
      const teamIndex = order[place];
      seedCounts[teamIndex][place] += 1;
      seedSum[teamIndex] += place + 1;
      if (place < spots) made[teamIndex] += 1;
    }
    for (let teamIndex = 0; teamIndex < count; teamIndex++) {
      pfSum[teamIndex] += pf[teamIndex];
      winSum[teamIndex] += wins[teamIndex];
      lossSum[teamIndex] += losses[teamIndex];
    }
    for (let gameIndex = 0; gameIndex < games; gameIndex++) {
      if (won[gameIndex] === 1) {
        homeN[gameIndex] += 1;
        for (let place = 0; place < count; place++) {
          const teamIndex = order[place];
          seedHome[gameIndex][teamIndex] += place + 1;
          if (place < spots) madeHome[gameIndex][teamIndex] += 1;
        }
      } else if (won[gameIndex] === 2) {
        awayN[gameIndex] += 1;
        for (let place = 0; place < count; place++) {
          const teamIndex = order[place];
          seedAway[gameIndex][teamIndex] += place + 1;
          if (place < spots) madeAway[gameIndex][teamIndex] += 1;
        }
      }
    }
  }

  const rate = (value: number, samples: number) => (samples ? value / samples : Number.NaN);
  return {
    n: opts.n,
    model: opts.model,
    teams: ids.map((id, teamIndex) => ({
      id,
      playoffOdds: made[teamIndex] / opts.n,
      seedOdds: Array.from(seedCounts[teamIndex], (value) => value / opts.n),
      avgSeed: seedSum[teamIndex] / opts.n,
      expectedWins: winSum[teamIndex] / opts.n,
      expectedLosses: lossSum[teamIndex] / opts.n,
      avgPf: pfSum[teamIndex] / opts.n,
    })),
    games: setup.games.map((game, gameIndex) => {
      const oddsIfHome = Array.from(madeHome[gameIndex], (value) => rate(value, homeN[gameIndex]));
      const oddsIfAway = Array.from(madeAway[gameIndex], (value) => rate(value, awayN[gameIndex]));
      const avgSeedIfHome = Array.from(seedHome[gameIndex], (value) => rate(value, homeN[gameIndex]));
      const avgSeedIfAway = Array.from(seedAway[gameIndex], (value) => rate(value, awayN[gameIndex]));
      return {
        gameIndex,
        homeId: game.homeId,
        awayId: game.awayId,
        homeWins: homeN[gameIndex],
        awayWins: awayN[gameIndex],
        oddsIfHome,
        oddsIfAway,
        avgSeedIfHome,
        avgSeedIfAway,
        oddsIfWinner(teamId: number, winnerId: number) {
          const teamIndex = ids.indexOf(teamId);
          if (teamIndex < 0) throw new Error(`Unknown team ${teamId}`);
          if (winnerId === game.homeId) return oddsIfHome[teamIndex];
          if (winnerId === game.awayId) return oddsIfAway[teamIndex];
          throw new Error(`Team ${winnerId} is not in game ${gameIndex}`);
        },
      };
    }),
  };
}
