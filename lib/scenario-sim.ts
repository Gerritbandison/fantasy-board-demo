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

export interface ScenarioRow {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  record: string;
  /** In, out, or still live on points for. */
  standing: "in" | "out" | "live";
  standingLabel: string;
  seedLabel: string | null;
  detail: string;
}

export interface ScenarioCell {
  leaderWins: boolean;
  spoilerWins: boolean;
  title: string;
  roast: string;
  rows: ScenarioRow[];
}

export interface ScenarioSheet {
  runs: number;
  playoffOdds: number;
  playoffOddsLabel: string;
  seasonIfLoss: number;
  espnIfLoss: number;
  seasonIfLossLabel: string;
  espnIfLossLabel: string;
  seasonIfWin: number;
  espnIfWin: number;
  cells: ScenarioCell[];
  seeding: string;
  leaderId: number;
  opponentId: number;
  rivalId: number;
  spoilerId: number;
}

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
  if (setup.games.length === 0) {
    const rank = standingsOrder(setup).findIndex((team) => team.id === teamId) + 1;
    if (rank <= 0) throw new Error(`Unknown team ${teamId}`);
    return rank <= setup.playoffSpots ? "safe" : "out";
  }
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

export function scenarioDescription(setup: ScenarioSetup) {
  if (setup.games.length === 0) {
    const spots = setup.playoffSpots === 4 ? "Four" : String(setup.playoffSpots);
    return `The ${setup.season} regular season is over. ${spots} teams make the playoffs. Most wins gets in. If wins are tied, the team that scored more points takes the spot. Week ${setup.scenarioWeek} is the first playoff round.`;
  }
  const facts = featuredFacts(setup);
  const spots = setup.playoffSpots === 4 ? "Four" : String(setup.playoffSpots);
  const base = `Week ${setup.scenarioWeek} is the last week of the ${setup.season} Chicken League regular season. ${spots} teams make the playoffs. Most wins gets in. If wins are tied, the team that scored more points takes the spot.`;
  if (!facts) return base;
  return `${base} Who is already in, who is sweating, and who is done.`;
}

function shiftedRecord(team: ScenarioTeam, won: boolean) {
  return recordOf({ ...team, wins: team.wins + (won ? 1 : 0), losses: team.losses + (won ? 0 : 1) });
}

function canFinishOn(team: ScenarioTeam, wins: number) {
  return team.wins <= wins && team.wins + 1 >= wins;
}

function closestPeer(setup: ScenarioSetup, teamId: number, wins: number, side: "ahead" | "behind") {
  const team = teamOf(setup, teamId);
  const peers = setup.teams.filter((row) => row.id !== teamId && canFinishOn(row, wins));
  const pool = side === "ahead" ? peers.filter((row) => row.pf < team.pf) : peers.filter((row) => row.pf > team.pf);
  pool.sort((a, b) => (side === "ahead" ? b.pf - a.pf : a.pf - b.pf) || a.id - b.id);
  const peer = pool[0];
  if (!peer) return null;
  return { name: peer.name, gap: Math.abs(team.pf - peer.pf) };
}

function likelySeed(row: FieldTeam, spots: number) {
  if (row.playoffOdds <= 0.005) return null;
  const ranked = row.seedOdds
    .slice(0, spots)
    .map((odds, index) => ({ seed: index + 1, odds }))
    .sort((a, b) => b.odds - a.odds || a.seed - b.seed);
  const top = ranked[0];
  const next = ranked[1];
  if (!top) return null;
  if (next && next.odds >= 0.2 && top.odds - next.odds < 0.08) {
    const [low, high] = [top.seed, next.seed].sort((a, b) => a - b);
    return `${ordinal(low)} or ${ordinal(high)} seed`;
  }
  return `${ordinal(top.seed)} seed`;
}

function standingOf(odds: number): { standing: ScenarioRow["standing"]; label: string } {
  if (odds >= 0.995) return { standing: "in", label: "In" };
  if (odds <= 0.005) return { standing: "out", label: "Out" };
  return { standing: "live", label: formatPct(odds) };
}

function forcePair(setup: ScenarioSetup, facts: FeaturedFacts, leaderWins: boolean, spoilerWins: boolean) {
  const rivalGame = gameIndexOf(setup, facts.rivalId);
  return setup.games.map((game, index) => {
    if (index === facts.gameIndex) return leaderWins ? facts.leaderId : facts.opponentId;
    if (index === rivalGame) return spoilerWins ? facts.spoilerId : facts.rivalId;
    return null;
  });
}

function cellRow(setup: ScenarioSetup, teamId: number, won: boolean, field: FieldSim, detail: string): ScenarioRow {
  const team = teamOf(setup, teamId);
  const sim = field.teams[setup.teams.findIndex((row) => row.id === teamId)];
  const standing = standingOf(sim?.playoffOdds ?? 0);
  return {
    id: team.id,
    name: team.name,
    abbrev: team.abbrev,
    color: team.color,
    record: shiftedRecord(team, won),
    standing: standing.standing,
    standingLabel: standing.label,
    seedLabel: sim ? likelySeed(sim, setup.playoffSpots) : null,
    detail,
  };
}

function cellCopy(
  setup: ScenarioSetup,
  facts: FeaturedFacts,
  leaderWins: boolean,
  spoilerWins: boolean,
  field: FieldSim,
): { title: string; roast: string; details: Map<number, string> } {
  const leader = teamOf(setup, facts.leaderId);
  const rival = teamOf(setup, facts.rivalId);
  const spoiler = teamOf(setup, facts.spoilerId);
  const leaderRecord = shiftedRecord(leader, leaderWins);
  const rivalRecord = shiftedRecord(rival, !spoilerWins);
  const rivalGap = facts.gaps.find((row) => row.teamId === facts.rivalId);
  const behind = pointsOf(rivalGap?.behind ?? leader.pf - rival.pf);
  const leaderWinsCount = leader.wins + (leaderWins ? 1 : 0);
  const rivalWinsCount = rival.wins + (spoilerWins ? 0 : 1);
  const leaderPeer = closestPeer(setup, leader.id, leaderWinsCount, "ahead");
  const rivalChaser = closestPeer(setup, rival.id, rivalWinsCount, "behind");
  const rivalTrailer = closestPeer(setup, rival.id, rivalWinsCount, "ahead");
  const leaderOdds = field.teams[setup.teams.findIndex((row) => row.id === leader.id)]?.playoffOdds ?? 0;
  const details = new Map<number, string>();

  if (leaderWins && spoilerWins) {
    details.set(leader.id, `Clinched. ${leaderPeer ? `${pointsOf(leaderPeer.gap)} ahead of ${leaderPeer.name} if they tie on wins.` : "Leads the league in points for."}`);
    details.set(rival.id, `${behind} behind ${leader.name}. The tiebreak never starts.`);
    details.set(spoiler.id, `${recordOf(spoiler)} coming in. A win here does not make the playoffs.`);
    return {
      title: `${leader.name} wins, ${spoiler.name} wins`,
      roast: `${leader.name} is in. That clinches. ${rival.name} is ${rivalRecord} and out.`,
      details,
    };
  }
  if (leaderWins && !spoilerWins) {
    details.set(
      leader.id,
      `Clinched. Tied at ${leaderRecord}, ${leader.name} still leads the league in points for${leaderPeer ? `, ${pointsOf(leaderPeer.gap)} ahead of ${leaderPeer.name}` : ""}.`,
    );
    details.set(
      rival.id,
      `${behind} behind ${leader.name}.${rivalChaser ? ` ${pointsOf(rivalChaser.gap)} behind ${rivalChaser.name}.` : ""}${rivalTrailer ? ` ${pointsOf(rivalTrailer.gap)} ahead of ${rivalTrailer.name}.` : ""}`,
    );
    details.set(spoiler.id, `${recordOf(spoiler)} coming in. The loss is not the favor, and ${leader.name} did not need one.`);
    return {
      title: `${leader.name} wins, ${rival.name} wins`,
      roast: `${leader.name} is in. That clinches: tied at ${leaderRecord}, ${leader.name} still leads the league in points for. ${rival.name} is ${rivalRecord} and fighting on points for the last spot.`,
      details,
    };
  }
  if (!leaderWins && spoilerWins) {
    details.set(leader.id, `Every team that can finish ${leaderRecord} is behind on points for. ${rival.name} is ${behind} back.`);
    details.set(rival.id, `${behind} behind ${leader.name} at ${rivalRecord}. Out on the tiebreak.`);
    details.set(spoiler.id, `${recordOf(spoiler)} coming in. The win is the favor the points leader needed.`);
    return {
      title: `${leader.name} loses, ${spoiler.name} wins`,
      roast: `${leader.name} is in at ${leaderRecord} on the points tiebreak (${(leaderOdds * 100).toFixed(2)}% in the sims). ${rival.name} is ${rivalRecord} and ${behind} behind. Out. The top-scoring team got the favor from ${spoiler.name}, who are ${recordOf(spoiler)}.`,
      details,
    };
  }
  details.set(leader.id, `At least ${setup.playoffSpots} teams finish with more wins. Points for never gets a vote.`);
  details.set(
    rival.id,
    `${rivalChaser ? `${pointsOf(rivalChaser.gap)} behind ${rivalChaser.name}.` : "In on wins."}${rivalTrailer ? ` ${pointsOf(rivalTrailer.gap)} ahead of ${rivalTrailer.name}.` : ""}`,
  );
  details.set(spoiler.id, `${recordOf(spoiler)} coming in. The loss lets ${rival.name} in and sends ${leader.name} home.`);
  return {
    title: `${leader.name} loses, ${rival.name} wins`,
    roast: `${leader.name} is out. ${rival.name} is ${rivalRecord} and in.`,
    details,
  };
}

/** The two games that decide the points leader, and the four results. Other games stay sampled. */
export function scenarioSheet(setup: ScenarioSetup, opts?: { n?: number; seed?: number }): ScenarioSheet | null {
  const facts = featuredFacts(setup);
  if (!facts) return null;
  const n = opts?.n ?? 8000;
  const seed = opts?.seed ?? 7;
  const season = simulateField(setup, { model: "season", n, seed });
  const espn = simulateField(setup, { model: "espn", n, seed });
  const story = withFeaturedOdds(facts, season, espn);
  const leaderIndex = setup.teams.findIndex((row) => row.id === facts.leaderId);
  const corners: [boolean, boolean][] = [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ];
  const focus = new Set([facts.leaderId, facts.opponentId, facts.rivalId, facts.spoilerId]);
  const seedingGames = setup.games
    .filter((game) => !focus.has(game.homeId) && !focus.has(game.awayId))
    .map((game) => `${teamOf(setup, game.awayId).name} at ${teamOf(setup, game.homeId).name}`);
  const cells = corners.map(([leaderWins, spoilerWins]) => {
    const field = simulateField(setup, { model: "season", n, seed, forced: forcePair(setup, facts, leaderWins, spoilerWins) });
    const copy = cellCopy(setup, facts, leaderWins, spoilerWins, field);
    const rows = [facts.leaderId, facts.rivalId, facts.spoilerId].map((id) =>
      cellRow(setup, id, id === facts.leaderId ? leaderWins : id === facts.spoilerId ? spoilerWins : !spoilerWins, field, copy.details.get(id) ?? ""),
    );
    return { leaderWins, spoilerWins, title: copy.title, roast: copy.roast, rows };
  });
  return {
    runs: n,
    playoffOdds: season.teams[leaderIndex]?.playoffOdds ?? 0,
    playoffOddsLabel: formatPct(season.teams[leaderIndex]?.playoffOdds ?? 0),
    seasonIfLoss: story.seasonIfLoss,
    espnIfLoss: story.espnIfLoss,
    seasonIfLossLabel: formatPct(story.seasonIfLoss, 1),
    espnIfLossLabel: formatPct(story.espnIfLoss, 1),
    seasonIfWin: story.seasonIfWin,
    espnIfWin: story.espnIfWin,
    cells,
    seeding: seedingGames.length ? `The other games only move the seeds: ${seedingGames.join(", ")}.` : "The other games only move the seeds.",
    leaderId: facts.leaderId,
    opponentId: facts.opponentId,
    rivalId: facts.rivalId,
    spoilerId: facts.spoilerId,
  };
}

export interface PlainCard {
  id: number;
  name: string;
  record: string;
  opponentName: string;
  chance: number;
  chanceLabel: string;
  group: "in" | "sweating" | "done";
  headline: string;
  checklist: string[];
  roast: string;
}

export interface PlainScenarios {
  runs: number;
  cards: PlainCard[];
  done: PlainCard[];
  inNames: string[];
  sweatingNames: string[];
  doneNames: string[];
}

function ownOdds(setup: ScenarioSetup, field: FieldSim, teamId: number) {
  const game = field.games[gameIndexOf(setup, teamId)];
  return {
    win: game.oddsIfWinner(teamId, teamId),
    loss: game.oddsIfWinner(teamId, opponentId(setup, teamId)),
  };
}

/** Other teams whose loss makes every remaining week-14 result safe, once our result is fixed. */
function lossesThatMakeSafe(setup: ScenarioSetup, teamId: number, weWon: boolean) {
  const gameIndex = gameIndexOf(setup, teamId);
  const ourWinner = weWon ? teamId : opponentId(setup, teamId);
  const names: string[] = [];
  setup.games.forEach((game, index) => {
    if (index === gameIndex) return;
    for (const loserId of [game.homeId, game.awayId]) {
      const winnerId = loserId === game.homeId ? game.awayId : game.homeId;
      const masks = winnerMasks(setup).filter((winners) => winners[gameIndex] === ourWinner && winners[index] === winnerId);
      if (masks.length > 0 && masks.every((winners) => winsFate(setup, teamId, winners) === "safe")) names.push(teamOf(setup, loserId).name);
    }
  });
  return [...new Set(names)];
}

function oddsWhen(setup: ScenarioSetup, teamId: number, winners: number[], losers: number[]) {
  const wanted = new Map<number, number>();
  for (const loserId of losers) wanted.set(loserId, opponentId(setup, loserId));
  for (const winnerId of winners) wanted.set(winnerId, winnerId);
  wanted.set(teamId, teamId);
  const forced = setup.games.map((game) => {
    const winner = wanted.get(game.homeId) ?? wanted.get(game.awayId);
    return winner ?? null;
  });
  const field = simulateField(setup, { model: "season", n: 4000, seed: 7, forced });
  return field.teams[setup.teams.findIndex((row) => row.id === teamId)]?.playoffOdds ?? 0;
}

/** Losses that lock a spot on points once this team has won, beyond the wins-only locks. */
function pointLocks(setup: ScenarioSetup, teamId: number, already: Set<string>) {
  const floor = teamOf(setup, teamId).wins;
  const names: string[] = [];
  for (const other of setup.teams) {
    if (other.id === teamId || other.id === opponentId(setup, teamId) || already.has(other.name)) continue;
    if (other.wins < floor) continue;
    if (oddsWhen(setup, teamId, [], [other.id]) >= 0.97) names.push(other.name);
  }
  return names;
}

function oddsIfTheseWin(setup: ScenarioSetup, teamId: number, names: string[]) {
  const winners = names.map((name) => setup.teams.find((row) => row.name === name)?.id).filter((id): id is number => id != null);
  return oddsWhen(setup, teamId, winners, []);
}

/** Winners who keep a loss from being a clean elimination. */
function lossRescuers(setup: ScenarioSetup, teamId: number) {
  const gameIndex = gameIndexOf(setup, teamId);
  const ourLoss = opponentId(setup, teamId);
  const found: { winner: string; loser: string }[] = [];
  setup.games.forEach((game, index) => {
    if (index === gameIndex) return;
    for (const winnerId of [game.homeId, game.awayId]) {
      const loserId = winnerId === game.homeId ? game.awayId : game.homeId;
      const masks = winnerMasks(setup).filter((winners) => winners[gameIndex] === ourLoss && winners[index] === winnerId);
      const alive = masks.length > 0 && masks.every((winners) => winsFate(setup, teamId, winners) !== "out");
      const other = winnerMasks(setup).filter((winners) => winners[gameIndex] === ourLoss && winners[index] === loserId);
      const otherDies = other.some((winners) => winsFate(setup, teamId, winners) === "out");
      if (alive && otherDies) found.push({ winner: teamOf(setup, winnerId).name, loser: teamOf(setup, loserId).name });
    }
  });
  return found;
}

function plainRoast(setup: ScenarioSetup, team: ScenarioTeam, group: PlainCard["group"], headline: string) {
  const facts = featuredFacts(setup);
  const record = recordOf(team);
  const place = pfRank(setup, team.id);
  if (facts && team.id === facts.leaderId) {
    const spoiler = teamOf(setup, facts.spoilerId);
    return `${record}, and the most points in the league. They can still need a favor from ${spoiler.name}, who are ${recordOf(spoiler)}.`;
  }
  if (facts && team.id === facts.rivalId) return `${record}. The whole season is this week, and a win still might not be enough.`;
  if (facts && team.id === facts.spoilerId) {
    const rival = teamOf(setup, facts.rivalId);
    return `${team.name} is ${record}. Out. The only thing left is whether they knock ${rival.name} off the board.`;
  }
  if (group === "done" && gameIndexOf(setup, team.id) < 0) return `${record}. Out. The regular season is over.`;
  if (group === "done" && team.wins + 1 < 7) return `${record}. That season ended a while ago.`;
  if (group === "done" && place === setup.teams.length) return `${record}, fewest points in the league. This week cannot dig them out.`;
  if (group === "done") return `${record}. Beating ${teamOf(setup, opponentId(setup, team.id)).name} still does not get them in.`;
  if (headline === "Already in" && team.wins === Math.max(...setup.teams.map((row) => row.wins))) {
    return `${record}. Already in. The only thing left to lose is the top spot.`;
  }
  if (headline === "All but in") return `${record}, with the second-most points in the league. A loss is not the disaster it looks like.`;
  return `${record}. The points are thin for a team this high. Win and the sweating stops.`;
}

function plainChecklist(setup: ScenarioSetup, team: ScenarioTeam, headline: string, opponentName: string) {
  if (headline === "Done") return ["Nothing this week changes it."];
  if (headline === "Already in") {
    const richer = setup.teams
      .filter((row) => row.id !== team.id && row.pf > team.pf && row.wins + 1 >= team.wins)
      .sort((a, b) => b.pf - a.pf)[0];
    return richer
      ? [`The game against ${opponentName} cannot knock them out.`, `A loss, plus a ${richer.name} win, can hand ${richer.name} the top spot. They have scored more points.`]
      : [`The game against ${opponentName} cannot knock them out.`];
  }
  const lines = [`Beat ${opponentName}. That locks up a playoff spot.`];
  if (headline === "All but in") {
    lines.push("A loss still leaves them in almost every time. Only one team has scored more points.");
    return lines;
  }
  if (headline === "Needs a win and some help") {
    lines[0] = `Beat ${opponentName}. A loss ends it.`;
    const winsSafe = lossesThatMakeSafe(setup, team.id, true);
    const saves = [...winsSafe, ...pointLocks(setup, team.id, new Set(winsSafe))];
    if (saves.length >= 2) {
      lines.push(`They also need ${saves[0]} or ${saves[1]} to lose. One of those is enough.`);
      const both = oddsIfTheseWin(setup, team.id, saves.slice(0, 2));
      if (both < 0.15) lines.push("If both of those teams win, they're almost certainly out.");
    } else if (saves.length === 1) lines.push(`They also need ${saves[0]} to lose. That locks it.`);
    return lines;
  }
  const rescuers = lossRescuers(setup, team.id);
  if (rescuers.length) {
    const rescue = rescuers[0];
    const points = pfRank(setup, team.id) === 1 ? " Then they'd win the points tiebreaker." : "";
    lines.push(`If they lose, they need ${rescue.winner} to beat ${rescue.loser}.${points}`);
    lines.push(`If they lose and ${rescue.loser} wins, they're out.`);
    return lines;
  }
  const saves = lossesThatMakeSafe(setup, team.id, false);
  if (saves.length >= 2) lines.push(`If they lose, they need ${saves[0]} or ${saves[1]} to lose. If both of those teams win, the teams with more points take the spots.`);
  else if (saves.length === 1) lines.push(`If they lose, they need ${saves[0]} to lose. Otherwise the teams with more points take the spots.`);
  else lines.push("A loss leaves them fighting teams that have scored more points.");
  return lines;
}

function finishedSeason(setup: ScenarioSetup): PlainScenarios {
  const order = standingsOrder(setup);
  const cards = order.map((team, index) => {
    const made = index < setup.playoffSpots;
    const record = recordOf(team);
    const seed = index + 1;
    return {
      id: team.id,
      name: team.name,
      record,
      opponentName: "",
      chance: made ? 1 : 0,
      chanceLabel: made ? "100%" : "0%",
      group: made ? ("in" as const) : ("done" as const),
      headline: made ? "Already in" : "Done",
      checklist: made
        ? [`The regular season is over. ${record} is the ${seed} seed.`]
        : ["The regular season is over. This team is out of the winners bracket."],
      roast: made ? `${record}. In. The regular season is over.` : `${record}. Out. The regular season is over.`,
    };
  });
  const alive = cards.filter((card) => card.group !== "done");
  const done = cards.filter((card) => card.group === "done");
  return {
    runs: 0,
    cards: alive,
    done,
    inNames: alive.map((card) => card.name),
    sweatingNames: [],
    doneNames: done.map((card) => card.name),
  };
}

/** One plain card per team, ordered so the uncertain teams come first. */
export function plainScenarios(setup: ScenarioSetup, opts?: { n?: number; seed?: number }): PlainScenarios {
  if (setup.games.length === 0) return finishedSeason(setup);
  const n = opts?.n ?? 8000;
  const seed = opts?.seed ?? 7;
  const field = simulateField(setup, { model: "season", n, seed });
  const cards = setup.teams.map((team) => {
    const odds = ownOdds(setup, field, team.id);
    const row = field.teams[setup.teams.findIndex((item) => item.id === team.id)];
    const chance = row?.playoffOdds ?? 0;
    const group: PlainCard["group"] = chance < 0.02 ? "done" : chance >= 0.97 || odds.loss >= 0.995 ? "in" : "sweating";
    const headline =
      group === "done"
        ? "Done"
        : odds.loss >= 0.995
          ? "Already in"
          : group === "in"
            ? "All but in"
            : odds.win >= 0.995
              ? "In if they win"
              : "Needs a win and some help";
    const opponentName = teamOf(setup, opponentId(setup, team.id)).name;
    return {
      id: team.id,
      name: team.name,
      record: recordOf(team),
      opponentName,
      chance,
      chanceLabel: formatPct(chance),
      group,
      headline,
      checklist: plainChecklist(setup, team, headline, opponentName),
      roast: plainRoast(setup, team, group, headline),
    };
  });
  const drama = (card: PlainCard) => Math.min(card.chance, 1 - card.chance);
  const alive = cards.filter((card) => card.group !== "done").sort((a, b) => drama(b) - drama(a) || a.chance - b.chance || a.id - b.id);
  const done = cards.filter((card) => card.group === "done").sort((a, b) => teamOf(setup, b.id).wins - teamOf(setup, a.id).wins || teamOf(setup, b.id).pf - teamOf(setup, a.id).pf);
  return {
    runs: n,
    cards: alive,
    done,
    inNames: alive
      .filter((card) => card.group === "in")
      .sort((a, b) => b.chance - a.chance || a.id - b.id)
      .map((card) => card.name),
    sweatingNames: alive.filter((card) => card.group === "sweating").map((card) => card.name),
    doneNames: done.map((card) => card.name),
  };
}

export function methodNote(setup: ScenarioSetup, runs: number) {
  return `Season scoring uses each team's Week 1–${setup.throughWeek} mean and sample standard deviation. The ESPN model uses the Week ${setup.scenarioWeek} projection plus the bias and standard deviation in the playoff file. ${runs.toLocaleString("en-US")} runs, seed 7. ${setup.tiebreak} The two featured games are fixed in each cell. The other games are sampled, so they can still move a seed.`;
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
