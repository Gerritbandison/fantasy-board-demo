import leagueRaw from "../data/league-all-teams.json" with { type: "json" };
import mayeByesRaw from "../data/maye-byes.json" with { type: "json" };
import rostersRaw from "../data/league-rosters.json" with { type: "json" };
import tradesRaw from "../data/league-trades.json" with { type: "json" };
import { absencesByPlayerName, applyPlayContext, type LeagueByePlayer } from "./games-played.ts";
import { PLAYOFF_MODEL } from "./playoff-data.ts";
import { buildRosterGrade, type ByeFile, type RosterPlayer, type RosterReport, type ScoringSample } from "./ros-grade.ts";

interface RawByePlayer {
  name: string;
  byeWeek?: number | null;
  playerId?: number | string | null;
  nflTeam?: string | null;
  score?: number | null;
  seasonPoints?: number | null;
  seasonAverage?: number | null;
}

interface TradeFile {
  trades?: Parameters<typeof absencesByPlayerName>[0];
}

interface RawTeamEntry {
  teamId: number;
  roster: { starters: RawByePlayer[]; bench: RawByePlayer[]; ir: RawByePlayer[] };
}

const typedRosters = rostersRaw as Record<string, RosterPlayer[]>;
const mayeByes = mayeByesRaw as ByeFile;
const leagueTeams = (leagueRaw as { teams: RawTeamEntry[] }).teams;

function leagueByePlayers(): LeagueByePlayer[] {
  const rows: LeagueByePlayer[] = [];
  for (const teamRow of leagueTeams) {
    for (const player of [...teamRow.roster.starters, ...teamRow.roster.bench, ...teamRow.roster.ir]) {
      const playerId = player.playerId == null ? "" : String(player.playerId);
      if (!playerId) continue;
      rows.push({
        playerId,
        nflTeam: player.nflTeam ?? null,
        byeWeek: typeof player.byeWeek === "number" ? player.byeWeek : null,
        score: typeof player.score === "number" ? player.score : null,
      });
    }
  }
  return rows;
}

/** Play context for historical weekly scoring lines only. */
export function withPlayContext(rosters: Record<string, RosterPlayer[]>): Record<string, RosterPlayer[]> {
  return applyPlayContext(rosters, {
    leaguePlayers: leagueByePlayers(),
    absences: absencesByPlayerName((tradesRaw as TradeFile).trades ?? []),
    currentWeek: PLAYOFF_MODEL.currentWeek ?? 0,
    currentWeekFinal: PLAYOFF_MODEL.currentWeekFinal === true,
  });
}

const seasonPlayers = new Map(leagueTeams.flatMap(({ roster }) =>
  [...roster.starters, ...roster.bench, ...roster.ir].map((p) => [String(p.playerId), p] as const),
));
const through = leagueRaw.meta.currentWeek;
const season: ScoringSample = {
  label: through === 1 ? "Week 1" : `Weeks 1–${through}`,
  forPlayer({ id, gp }) {
    const player = seasonPlayers.get(id);
    if (!gp || gp < 1 || player?.seasonPoints == null) return;
    return { total: player.seasonPoints, games: gp, ppg: player.seasonAverage ?? player.seasonPoints / gp };
  },
};

function byesForTeam(teamRow: RawTeamEntry): ByeFile {
  const byes: Record<string, string[]> = {};
  const add = (week: string, name: string) => {
    if (Number(week) < through) return;
    const list = (byes[week] ??= []);
    if (!list.includes(name)) list.push(name);
  };

  for (const player of [...teamRow.roster.starters, ...teamRow.roster.bench, ...teamRow.roster.ir]) {
    if (typeof player.byeWeek === "number" && Number.isFinite(player.byeWeek)) {
      add(String(player.byeWeek), player.name);
    }
  }

  if (teamRow.teamId === PLAYOFF_MODEL.focusId) {
    for (const [week, names] of Object.entries(mayeByes.byes)) {
      for (const name of names) add(week, name);
    }
  }

  return { byes };
}

const REPORTS_BY_TEAM = new Map<number, RosterReport>(
  leagueTeams.map((teamRow) => [
    teamRow.teamId,
    buildRosterGrade(typedRosters, season, PLAYOFF_MODEL, byesForTeam(teamRow), String(teamRow.teamId)),
  ]),
);

export function rosterOutlookFor(teamId: number): RosterReport | undefined {
  return REPORTS_BY_TEAM.get(teamId);
}

export const MAYE_ROS = REPORTS_BY_TEAM.get(PLAYOFF_MODEL.focusId)!;
