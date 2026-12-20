import type { Metadata } from "next";
import Link from "next/link";
import { GameSummary } from "@/components/league/GameSummary";
import { LiveScoreIndicator, LiveWeekEyebrow } from "@/components/league/LiveScores";
import { SinceUpdate } from "@/components/league/ScoreStrips";
import { Card, MoreStats, PageHeader, ResultChip, SectionHeading, TeamAvatar } from "@/components/league/ui";
import { cn } from "@/lib/utils";
import { WEEK_ROASTS } from "@/lib/roasts";
import {
  CURRENT_WEEK_POSTED,
  GAMES,
  LEAGUE,
  MATCHUPS,
  team,
  teamPath,
  UPCOMING,
  UPCOMING_WEEK,
  winnerSide,
  type Matchup,
} from "@/lib/league";

function roastFor(m: Matchup) {
  return WEEK_ROASTS?.matchups.find(
    (row) =>
      (row.home.teamId === m.homeId && row.away.teamId === m.awayId) ||
      (row.home.teamId === m.awayId && row.away.teamId === m.homeId),
  );
}

export const metadata: Metadata = {
  title: "Scores",
  description: `All week ${LEAGUE.week} matchups in the Chicken league, with live scores, projections, roast cards, and last week's finals.`,
};

function GameList({ games, linked }: { games: Matchup[]; linked: boolean }) {
  return (
    <ul className="grid gap-5 lg:grid-cols-2">
      {games.map((m) => {
        const roast = linked ? roastFor(m) : undefined;
        return (
          <li key={m.slug}>
            <GameSummary game={m} upcoming={!linked}>
              {roast && (
                <details className="pb-3 text-sm leading-relaxed">
                  <summary className="font-semibold text-navy">{roast.headline}</summary>
                  <p className="mt-2 text-slate-600">{roast.roast}</p>
                </details>
              )}
            </GameSummary>
          </li>
        );
      })}
    </ul>
  );
}

export default function MatchupsPage() {
  const lastWeek = Math.max(...GAMES.filter((g) => g.week < LEAGUE.week).map((g) => g.week));
  const finals = GAMES.filter((g) => g.week === lastWeek);

  return (
    <>
      <PageHeader
        eyebrow={
          <LiveWeekEyebrow
            defaultEyebrow={LEAGUE.roundLabel ?? LEAGUE.statusLabel}
            preserveDefault={Boolean(LEAGUE.roundLabel)}
            week={LEAGUE.week}
          />
        }
        title="Scores"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <LiveScoreIndicator />
            <Link
              href="/share"
              className="py-2 text-sm font-semibold text-turf hover:underline"
            >
              Share scores →
            </Link>
          </div>
        }
      >
        {MATCHUPS.some((m) => m.twoWeek) && <p className="mt-2 text-sm text-slate-600">Two-week scores · Single-week projections</p>}
      </PageHeader>
      {CURRENT_WEEK_POSTED && MATCHUPS.length > 0 ? (
        <GameList games={MATCHUPS} linked />
      ) : (
        <Card title={`Week ${LEAGUE.week}`}>
          <p className="text-sm leading-snug text-slate-600">
            Waiting for the Week {LEAGUE.week} slate.
          </p>
        </Card>
      )}

      <SinceUpdate />

      {UPCOMING.length > 0 && (
        <>
          <SectionHeading title={`Week ${UPCOMING_WEEK} pairings`} action="Projected" />
          <GameList games={UPCOMING} linked={false} />
        </>
      )}

      {finals.length > 0 && (
        <MoreStats title={`Week ${lastWeek} finals`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {finals.map((g) => {
              const w = winnerSide(g);
              return (
                <Card key={`${g.home.teamId}-${g.away.teamId}`} as="li" bodyClassName="p-3.5 sm:p-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    <span>Week {lastWeek} final</span>
                    <span className="text-turf-dark tabular-nums">+{g.margin.toFixed(2)}</span>
                  </div>
                  <div className="grid gap-2">
                    {[g.away, g.home].map((s) => {
                      const won = s === w;
                      return (
                        <div key={s.teamId} className="flex items-center gap-2.5 text-sm">
                          <TeamAvatar teamId={s.teamId} size="xs" />
                          <Link
                            href={teamPath(s.teamId)}
                            className={cn("min-w-0 flex-1 wrap-anywhere hover:underline", won ? "font-semibold text-navy" : "text-slate-600")}
                          >
                            {team(s.teamId).name}
                          </Link>
                          {won && <ResultChip result="W" className="size-4 text-[10px]" />}
                          <span className={cn("font-display text-lg font-bold tabular-nums", won ? "text-navy" : "text-slate-500")}>
                            {s.score.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </ul>
        </MoreStats>
      )}
    </>
  );
}
