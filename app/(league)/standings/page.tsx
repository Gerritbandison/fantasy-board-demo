import type { Metadata } from "next";
import Link from "next/link";
import { StandingsTable, type StandingsRowData } from "@/components/league/StandingsTable";
import { PageHeader } from "@/components/league/ui";
import { TeamsTabs } from "@/components/league/TeamsTabs";
import { formatRecord, LEAGUE, STANDINGS, teamPath, USER_TEAM } from "@/lib/league";
import { allPlay, luck, LUCK_LABEL, pfRank } from "@/lib/stats";
import { recordBookLabel } from "@/lib/week-state";

const weeks = STANDINGS.flatMap((t) => t.weekly);
const coverage = recordBookLabel(weeks.map((w) => w.week));
const provisional = weeks.some((w) => w.provisional);
const scope = `${coverage}${provisional ? " · Provisional" : " · Final"}`;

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
      owner: t.owner,
      isUser: t.id === USER_TEAM.id,
      rank: t.rank,
      record: formatRecord(t),
      pointsFor: t.pointsFor,
      pointsAgainst: t.pointsAgainst,
      diff: t.pointsFor - t.pointsAgainst,
      pfRank: pfRank(t.id),
      allPlayRecord: formatRecord(ap),
      allPlayPct: ap.pct,
      luckLabel: lk.label,
      luckText: LUCK_LABEL[lk.label].text,
      luckDelta: lk.delta,
    };
  });
  const scorer = rows.reduce((a, b) => a.pointsFor >= b.pointsFor ? a : b);
  const bestDiff = rows.reduce((a, b) => a.diff >= b.diff ? a : b);
  const leaders = [
    { label: "First place", row: rows[0], value: rows[0].record },
    { label: "Most points", row: scorer, value: scorer.pointsFor.toFixed(2) },
    { label: "Best differential", row: bestDiff, value: `+${bestDiff.diff.toFixed(2)}` },
  ];

  return (
    <>
      <PageHeader
        eyebrow={`${LEAGUE.season} ${LEAGUE.roundLabel ? "regular season" : "season"} · ${scope}`}
        title="Standings"
        action={<TeamsTabs active="standings" />}
      >
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-slate-600">
          <span>{LEAGUE.statusLabel}</span>
          <Link href={LEAGUE.roundLabel ? "/playoffs" : "/scenarios"} className="font-bold text-turf hover:underline">
            {LEAGUE.roundLabel ? "Playoff bracket" : "Playoff scenarios"} →
          </Link>
        </div>
      </PageHeader>

      <section aria-label="League leaders" className="yard-lines grid divide-y divide-white/15 rounded-2xl bg-navy text-white shadow-sm md:grid-cols-3 md:divide-x md:divide-y-0">
        {leaders.map(({ label, row, value }) => (
          <Link key={label} href={teamPath(row.id)} className="group flex min-w-0 items-center justify-between gap-3 px-4 py-3 md:flex-col md:items-start md:gap-1 md:p-5">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold tracking-[0.12em] text-amber-300 uppercase">{label}</p>
              <p className="mt-1 font-display text-xl leading-tight font-bold wrap-anywhere group-hover:underline">{row.name}</p>
            </div>
            <span className="shrink-0 font-display text-2xl leading-none font-extrabold tabular-nums md:text-4xl">{value}</span>
          </Link>
        ))}
      </section>

      <StandingsTable rows={rows} caption={`Chicken standings. ${scope}.`} />

      <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2 sm:gap-6">
        <p>Teams rank by wins, then points for (PF). Differential is PF minus points against (PA). All-play compares each weekly score with every other team’s score.{" "}
          <Link href="/insights#power" className="font-semibold text-turf hover:underline">Power rankings →</Link>
        </p>
        <p>Luck compares standings with scoring rank. Two or more spots higher is <b className="text-gold-ink">lucky (+)</b>; two or more lower is <b className="text-sky-800">unlucky (−)</b>.{" "}
          <Link href="/luck" className="font-semibold text-turf hover:underline">Luck report →</Link>
        </p>
      </div>
    </>
  );
}
