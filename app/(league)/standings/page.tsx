import type { Metadata } from "next";
import { StandingsTable, type StandingsRowData } from "@/components/league/StandingsTable";
import { PageHeader } from "@/components/league/ui";
import { formatRecord, LEAGUE, STANDINGS } from "@/lib/league";
import { allPlay, luck } from "@/lib/stats";
import { recordBookLabel } from "@/lib/week-state";

const weeks = STANDINGS.flatMap((t) => t.weekly);
const coverage = recordBookLabel(weeks.map((w) => w.week));
const scope = weeks.some((w) => w.provisional) ? `${coverage} · Provisional` : coverage;

export const metadata: Metadata = {
  title: "Standings",
  description: `${LEAGUE.season} Chicken league standings, ${scope}. Record, points for and against, all-play record and luck.`,
};

export default function StandingsPage() {
  const rows: StandingsRowData[] = STANDINGS.map((t) => {
    const lk = luck(t.id);
    const ap = allPlay(t.id);
    return {
      id: t.id,
      name: t.name,
      abbrev: t.abbrev,
      color: t.color,
      rank: t.rank,
      record: formatRecord(t),
      pointsFor: t.pointsFor,
      pointsAgainst: t.pointsAgainst,
      diff: t.pointsFor - t.pointsAgainst,
      allPlayRecord: formatRecord(ap),
      allPlayPct: ap.pct,
      luckDelta: lk.delta,
    };
  });
  return (
    <>
      <PageHeader eyebrow={`${LEAGUE.season} · ${scope}`} title="Standings" />
      <StandingsTable rows={rows} caption={`Chicken standings. ${scope}.`} />

      <p className="text-sm text-slate-600">Ranked by wins, then points for. Luck is the gap between points rank and standings rank.</p>
    </>
  );
}
