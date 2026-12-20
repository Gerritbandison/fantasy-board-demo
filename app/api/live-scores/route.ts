import { connection } from "next/server";
import { LEAGUE, MATCHUPS, TEAMS } from "@/lib/league";
import {
  fetchEspnLiveScores,
  LIVE_SCORES_CACHE_CONTROL,
  LIVE_SCORES_POLL_INTERVAL_MS,
  type LiveScoresResponse,
  type TeamDirectoryEntry,
} from "@/lib/live-scores";

const TEAM_DIRECTORY: ReadonlyMap<number, TeamDirectoryEntry> = new Map(
  TEAMS.map((t) => [t.id, { name: t.name, abbrev: t.abbrev }]),
);

const BOARD_MATCHUP_PERIOD = MATCHUPS[0]?.period ?? LEAGUE.week;

interface CachedEntry {
  key: string;
  expiresAt: number;
  body: LiveScoresResponse;
}

let cachedEntry: CachedEntry | null = null;
let inflightKey: string | null = null;
let inflightPromise: Promise<LiveScoresResponse> | null = null;

function cacheKeyFromEnv(): string | null {
  const s2 = process.env.ESPN_S2?.trim();
  const swid = process.env.ESPN_SWID?.trim();
  if (!s2 || !swid) return null;
  const leagueId = process.env.ESPN_LEAGUE_ID?.trim() || "";
  const season = process.env.ESPN_SEASON?.trim() || "";
  const baseUrl = process.env.ESPN_API_BASE_URL?.trim() || "";
  return `${season}|${leagueId}|${baseUrl}|${swid}|${s2.length}:${s2.slice(-8)}`;
}

/**
 * GET /api/live-scores — normalized current-week ESPN Fantasy Football scores.
 * Falls back cleanly with HTTP 200 `{ live: false, reason, fetchedAt }` when credentials
 * are absent or ESPN returns an error so the UI stays on committed `data/` scores.
 */
export async function GET() {
  await connection();

  const key = cacheKeyFromEnv();
  const now = Date.now();

  if (key && cachedEntry && cachedEntry.key === key && now < cachedEntry.expiresAt) {
    return Response.json(cachedEntry.body, {
      status: 200,
      headers: { "Cache-Control": LIVE_SCORES_CACHE_CONTROL },
    });
  }

  let body: LiveScoresResponse;
  if (key && inflightKey === key && inflightPromise) {
    body = await inflightPromise;
  } else {
    const task = fetchEspnLiveScores({
      teamDirectory: TEAM_DIRECTORY,
      boardMatchupPeriod: BOARD_MATCHUP_PERIOD,
      boardLive: LEAGUE.live,
    });
    if (key) {
      inflightKey = key;
      inflightPromise = task;
    }
    try {
      body = await task;
      if (key) {
        cachedEntry = {
          key,
          expiresAt: Date.now() + LIVE_SCORES_POLL_INTERVAL_MS,
          body,
        };
      }
    } finally {
      if (inflightPromise === task) {
        inflightKey = null;
        inflightPromise = null;
      }
    }
  }

  return Response.json(body, {
    status: 200,
    headers: { "Cache-Control": LIVE_SCORES_CACHE_CONTROL },
  });
}
