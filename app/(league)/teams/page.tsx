import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, TeamAvatar } from "@/components/league/ui";
import { formatRecord, LEAGUE, STANDINGS, teamPath } from "@/lib/league";

export const metadata: Metadata = {
  title: "Teams",
  description: "Chicken League franchises, owners and records in standings order.",
};

export default function TeamsPage() {
  return (
    <>
      <PageHeader eyebrow={`${LEAGUE.season} · ${STANDINGS.length} franchises`} title="Teams" />
      <ol className="divide-y divide-line rounded-xl bg-white px-4 sm:px-6">
        {STANDINGS.map((t) => (
          <li key={t.id}>
            <Link href={teamPath(t.id)} className="group flex items-center gap-3 py-4 sm:gap-5">
              <TeamAvatar teamId={t.id} />
              <span className="grid min-w-0 flex-1 items-center gap-1 sm:grid-cols-2">
                <span className="font-display text-xl leading-tight font-bold text-navy group-hover:underline">{t.name}</span>
                <span className="text-sm text-slate-600">{t.owner}</span>
              </span>
              <span className="shrink-0 font-display text-xl font-bold text-navy">{formatRecord(t)}</span>
              <span aria-hidden className="text-slate-400 group-hover:text-turf">→</span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
