import projected from "../data/projected-standings.json" with { type: "json" };
import { LEAGUE, team } from "./league.ts";
import { PLAYOFF_MODEL } from "./playoff-data.ts";
import { scenarioDescription, type ScenarioSetup } from "./scenario-sim.ts";

export { scenarioDescription };

/** The scenario board. Records and points come from the playoff file, which matches the league pull. */
export function scenarioSetup(): ScenarioSetup {
  const scenarioWeek = PLAYOFF_MODEL.currentWeek ?? PLAYOFF_MODEL.regularSeasonWeeks;
  const games = PLAYOFF_MODEL.games.filter((game) => game.week <= PLAYOFF_MODEL.regularSeasonWeeks && game.week === scenarioWeek && game.counted !== true);
  const teams = PLAYOFF_MODEL.teams.map((row) => {
    const leagueTeam = team(row.id);
    const played = leagueTeam.weekly.filter((week) => !week.provisional && week.week <= PLAYOFF_MODEL.regularSeasonWeeks && week.week < scenarioWeek);
    const pairing = games.find((game) => game.homeId === row.id || game.awayId === row.id);
    const espnProj = pairing == null ? 0 : pairing.homeId === row.id ? pairing.homeProj : pairing.awayProj;
    return {
      id: row.id,
      name: leagueTeam.name,
      abbrev: leagueTeam.abbrev,
      color: leagueTeam.color,
      owner: leagueTeam.owner,
      wins: row.wins,
      losses: row.losses,
      ties: leagueTeam.ties,
      pf: row.pf,
      scores: played.map((week) => week.pf),
      espnProj,
      espnBias: row.bias,
      espnSd: row.sd,
    };
  });
  const playedWeeks = PLAYOFF_MODEL.teams.flatMap((row) =>
    team(row.id)
      .weekly.filter((week) => !week.provisional && week.week <= PLAYOFF_MODEL.regularSeasonWeeks && week.week < scenarioWeek)
      .map((week) => week.week),
  );
  const throughWeek = playedWeeks.length ? Math.max(...playedWeeks) : scenarioWeek - 1;
  return {
    season: LEAGUE.season,
    throughWeek,
    scenarioWeek,
    playoffSpots: PLAYOFF_MODEL.playoffSpots,
    regularSeasonWeeks: PLAYOFF_MODEL.regularSeasonWeeks,
    tiebreak: projected.tiebreak,
    statusLabel: LEAGUE.provisionalLabel,
    teams,
    games: games.map((game) => ({
      homeId: game.homeId,
      awayId: game.awayId,
      homeProj: game.homeProj,
      awayProj: game.awayProj,
    })),
  };
}
