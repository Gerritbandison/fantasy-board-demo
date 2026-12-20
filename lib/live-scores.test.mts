import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildEspnCookieHeader,
  DEFAULT_ESPN_LEAGUE_ID,
  DEFAULT_ESPN_SEASON,
  espnLeagueUrl,
  fetchEspnLiveScores,
  findLiveMatchup,
  normalizeEspnScoreboard,
  overlayLiveMatchup,
  type TeamDirectoryEntry,
} from "./live-scores.ts";

const FIXED_NOW = () => new Date("2026-12-20T23:30:00.000Z");

const DIRECTORY = new Map<number, TeamDirectoryEntry>([
  [1, { name: "Bibi's Boys", abbrev: "BIBI" }],
  [3, { name: "Chewy's Warriors", abbrev: "CHEW" }],
  [6, { name: "Smert Fellas", abbrev: "SMRT" }],
  [7, { name: "Maye i give you a blowj0b", abbrev: "GOD" }],
  [11, { name: "Kabul FC", abbrev: "KAB" }],
]);

test("espnLeagueUrl and buildEspnCookieHeader match ESPN v3 league endpoint requirements", () => {
  assert.equal(
    espnLeagueUrl(),
    `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${DEFAULT_ESPN_SEASON}/segments/0/leagues/${DEFAULT_ESPN_LEAGUE_ID}?view=mMatchupScore&view=mTeam&view=mScoreboard`,
  );
  assert.equal(
    espnLeagueUrl(2025, "99999"),
    "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2025/segments/0/leagues/99999?view=mMatchupScore&view=mTeam&view=mScoreboard",
  );
  assert.equal(buildEspnCookieHeader("s2-token", "{SWID-GUID}"), "espn_s2=s2-token; SWID={SWID-GUID}");
  assert.equal(buildEspnCookieHeader("  s2-token \n", " {SWID-GUID} "), "espn_s2=s2-token; SWID={SWID-GUID}");
  assert.equal(buildEspnCookieHeader("", "{SWID}"), null);
  assert.equal(buildEspnCookieHeader("s2", undefined), null);
});

test("fetchEspnLiveScores falls back cleanly when credentials are missing or ESPN errors", async () => {
  let called = false;
  const noCreds = await fetchEspnLiveScores({
    env: {},
    now: FIXED_NOW,
    fetchImpl: async () => {
      called = true;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(called, false);
  assert.deepEqual(noCreds, {
    live: false,
    reason: "missing_credentials",
    fetchedAt: "2026-12-20T23:30:00.000Z",
  });

  const http401 = await fetchEspnLiveScores({
    env: { ESPN_S2: "expired", ESPN_SWID: "{123}" },
    now: FIXED_NOW,
    fetchImpl: async () => new Response("Unauthorized", { status: 401 }),
  });
  assert.deepEqual(http401, {
    live: false,
    reason: "espn_http_401",
    fetchedAt: "2026-12-20T23:30:00.000Z",
  });

  const htmlRedirect = await fetchEspnLiveScores({
    env: { ESPN_S2: "expired", ESPN_SWID: "{123}" },
    now: FIXED_NOW,
    fetchImpl: async () => new Response("<html>Sign in</html>", { status: 200 }),
  });
  assert.deepEqual(htmlRedirect, {
    live: false,
    reason: "espn_invalid_json",
    fetchedAt: "2026-12-20T23:30:00.000Z",
  });

  const netErr = await fetchEspnLiveScores({
    env: { ESPN_S2: "ok", ESPN_SWID: "{123}" },
    now: FIXED_NOW,
    fetchImpl: async () => {
      throw new Error("ECONNRESET");
    },
  });
  assert.deepEqual(netErr, {
    live: false,
    reason: "espn_network_error",
    fetchedAt: "2026-12-20T23:30:00.000Z",
  });
});

test("fetchEspnLiveScores sends Cookie header and normalizes live current-week scores", async () => {
  let seenUrl = "";
  let seenCookie = "";

  const res = await fetchEspnLiveScores({
    env: {
      ESPN_S2: "secret_s2",
      ESPN_SWID: "{ABCD-1234}",
    },
    now: FIXED_NOW,
    teamDirectory: DIRECTORY,
    fetchImpl: async (input, init) => {
      seenUrl = String(input);
      const headers = new Headers(init?.headers);
      seenCookie = headers.get("cookie") ?? "";
      return Response.json({
        id: 12115010,
        seasonId: 2026,
        scoringPeriodId: 15,
        status: { currentMatchupPeriod: 15, latestScoringPeriod: 15 },
        teams: [
          { id: 1, name: "Bibi's Boys", abbrev: "BIBI" },
          { id: 3, name: "Chewy's Warriors", abbrev: "CHEW" },
          { id: 6, name: "Smert Fellas", abbrev: "SMRT" },
          { id: 7, name: "Maye i give you a blowj0b", abbrev: "GOD" },
        ],
        schedule: [
          {
            id: 70,
            matchupPeriodId: 14,
            winner: "HOME",
            home: { teamId: 1, totalPoints: 116.3 },
            away: { teamId: 6, totalPoints: 97.2 },
          },
          {
            id: 71,
            matchupPeriodId: 15,
            playoffTierType: "WINNERS_BRACKET",
            winner: "UNDECIDED",
            home: {
              teamId: 1,
              totalPoints: 0,
              totalPointsLive: 94.18,
              totalProjectedPointsLive: 134.5,
              pointsByScoringPeriod: { "15": 94.18 },
            },
            away: {
              teamId: 3,
              totalPoints: 0,
              totalPointsLive: 118.42,
              totalProjectedPointsLive: 138.1,
              pointsByScoringPeriod: { "15": 118.42 },
            },
          },
          {
            id: 75,
            matchupPeriodId: 15,
            playoffTierType: "LOSERS_CONSOLATION_LADDER",
            winner: "UNDECIDED",
            home: {
              teamId: 7,
              totalPoints: 0,
              totalPointsLive: 0,
              totalProjectedPointsLive: 114.34,
              pointsByScoringPeriod: { "15": 0 },
            },
            away: {
              teamId: 6,
              totalPoints: 0,
              totalPointsLive: -1.5,
              totalProjectedPointsLive: 128.9,
              pointsByScoringPeriod: { "15": -1.5 },
            },
          },
        ],
      });
    },
  });

  assert.equal(
    seenUrl,
    "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/12115010?view=mMatchupScore&view=mTeam&view=mScoreboard",
  );
  assert.equal(seenCookie, "espn_s2=secret_s2; SWID={ABCD-1234}");
  assert.equal(res.live, true);
  assert.equal(res.scoringPeriodId, 15);
  assert.equal(res.matchupPeriodId, 15);
  assert.equal(res.matchups.length, 2);

  const semi = res.matchups[0];
  assert.equal(semi.status, "live");
  assert.equal(semi.home.totalPoints, 94.18);
  assert.equal(semi.away.totalPoints, 118.42);
  assert.equal(semi.home.projectedPoints, 134.5);
  assert.equal(semi.away.projectedPoints, 138.1);

  const ladder = res.matchups[1];
  assert.equal(ladder.status, "live");
  assert.equal(ladder.home.teamName, "Maye i give you a blowj0b");
  assert.equal(ladder.home.teamAbbrev, "GOD");
  assert.equal(ladder.home.totalPoints, 0);
  assert.equal(ladder.away.totalPoints, -1.5);
});

test("pregame zeroes stay projected while two-week leg 2 keeps cumulative score and single-week projection", () => {
  const pregame = normalizeEspnScoreboard(
    {
      scoringPeriodId: 10,
      status: { currentMatchupPeriod: 10 },
      schedule: [
        {
          id: 45,
          matchupPeriodId: 10,
          winner: "UNDECIDED",
          home: { teamId: 1, totalPoints: 0, totalPointsLive: 0, totalProjectedPointsLive: 123.65 },
          away: { teamId: 11, totalPoints: 0, totalPointsLive: 0, totalProjectedPointsLive: 111.02 },
        },
      ],
    },
    { season: 2026, leagueId: "12115010", fetchedAt: "2026-11-11T15:00:00.000Z", teamDirectory: DIRECTORY },
  );

  assert.equal(pregame.live, true);
  assert.equal(pregame.matchups[0].status, "projected");
  assert.equal(pregame.matchups[0].home.totalPoints, null);
  assert.equal(pregame.matchups[0].home.projectedPoints, 123.65);

  const leg2 = normalizeEspnScoreboard(
    {
      scoringPeriodId: 16,
      status: { currentMatchupPeriod: 15 },
      schedule: [
        {
          id: 71,
          matchupPeriodId: 15,
          winner: "UNDECIDED",
          home: {
            teamId: 1,
            totalPoints: 110.2,
            totalPointsLive: 145.8,
            totalProjectedPointsLive: 238.7,
            pointsByScoringPeriod: { "15": 110.2, "16": 35.6 },
          },
          away: {
            teamId: 3,
            totalPoints: 121.4,
            totalPointsLive: 160.1,
            totalProjectedPointsLive: 249.4,
            pointsByScoringPeriod: { "15": 121.4, "16": 38.7 },
          },
        },
      ],
    },
    { season: 2026, leagueId: "12115010", fetchedAt: "2026-12-27T20:00:00.000Z", teamDirectory: DIRECTORY },
  );

  assert.equal(leg2.live, true);
  assert.equal(leg2.scoringPeriodId, 16);
  assert.equal(leg2.matchupPeriodId, 15);
  assert.equal(leg2.matchups[0].status, "live");
  assert.equal(leg2.matchups[0].home.totalPoints, 145.8);
  assert.equal(leg2.matchups[0].home.projectedPoints, 128.5);
  assert.equal(leg2.matchups[0].home.matchupProjectedPoints, 238.7);
});

test("overlayLiveMatchup updates active matchup sides regardless of display order and ignores other periods", () => {
  const boardMatchup = {
    slug: "god-smrt",
    week: 15,
    period: 15,
    homeId: 6,
    awayId: 7,
    state: "live" as const,
    left: { teamId: 7, points: 103.46, projected: 114.34 },
    right: { teamId: 6, points: 114.5, projected: 132.86 },
  };

  const livePayload = normalizeEspnScoreboard(
    {
      scoringPeriodId: 15,
      status: { currentMatchupPeriod: 15 },
      schedule: [
        {
          id: 75,
          matchupPeriodId: 15,
          winner: "UNDECIDED",
          home: { teamId: 6, totalPoints: 0, totalPointsLive: 119.2, totalProjectedPointsLive: 129.8 },
          away: { teamId: 7, totalPoints: 0, totalPointsLive: 124.88, totalProjectedPointsLive: 131.4 },
        },
      ],
    },
    { season: 2026, leagueId: "12115010", fetchedAt: "2026-12-20T23:30:00.000Z" },
  );

  const overlaid = overlayLiveMatchup(boardMatchup, livePayload);
  assert.equal(overlaid.left.teamId, 7);
  assert.equal(overlaid.left.points, 124.88);
  assert.equal(overlaid.left.projected, 131.4);
  assert.equal(overlaid.right.teamId, 6);
  assert.equal(overlaid.right.points, 119.2);
  assert.equal(overlaid.right.projected, 129.8);

  const week14Matchup = { ...boardMatchup, week: 14, period: 14, state: "final" as const };
  assert.equal(findLiveMatchup(livePayload, week14Matchup), null);
  assert.deepEqual(overlayLiveMatchup(week14Matchup, livePayload), week14Matchup);

  const fallback = { live: false as const, reason: "missing_credentials", fetchedAt: "2026-12-20T23:30:00.000Z" };
  assert.deepEqual(overlayLiveMatchup(boardMatchup, fallback), boardMatchup);
});
