import type { Metadata } from "next";
import Link from "next/link";
import { LiveScoreIndicator, LiveShareCard, type ShareCardMatchupItem } from "@/components/league/LiveScores";
import { formatRecord, LEAGUE, MATCHUPS, matchupPath, team, type MatchupSide } from "@/lib/league";

export const metadata: Metadata = {
  title: "Share card",
  description: `Chicken League · ${LEAGUE.statusLabel}`,
};

function toShareSide(side: MatchupSide) {
  const t = team(side.teamId);
  return {
    teamId: t.id,
    name: t.name,
    abbrev: t.abbrev,
    color: t.color,
    seed: t.seed,
    record: formatRecord(t),
    points: side.points,
    projected: side.projected,
  };
}

export default function SharePage() {
  const items: ShareCardMatchupItem[] = MATCHUPS.map((m) => ({
    slug: m.slug,
    href: matchupPath(m),
    homeId: m.homeId,
    awayId: m.awayId,
    week: m.week,
    period: m.period,
    twoWeek: m.twoWeek,
    state: m.state,
    left: toShareSide(m.left),
    right: toShareSide(m.right),
  }));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="w-fit text-sm font-semibold text-turf" href="/matchups">
          ← Scores
        </Link>
        <LiveScoreIndicator />
      </div>
      <LiveShareCard
        season={LEAGUE.season}
        statusLabel={LEAGUE.statusLabel}
        roundLabel={LEAGUE.roundLabel}
        matchups={items}
      />
    </>
  );
}
