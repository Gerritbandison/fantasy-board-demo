import Link from "next/link";
import { MoreStats, PageHeader, RankBadge } from "@/components/league/ui";
import { teamPath } from "@/lib/league";
import { type SeasonLuckReport } from "@/lib/luck-report";

export function LuckReport({ report }: { report: SeasonLuckReport }) {
  return (
    <>
      <PageHeader eyebrow={`${report.season} · Through Week ${report.throughWeek}`} title="Luck report">
        <p className="mt-2 text-sm text-slate-600">Luckiest to unluckiest, ranked in the December 13 review. Records update after each final.</p>
      </PageHeader>
      <ol className="divide-y divide-line rounded-xl bg-white px-4 sm:px-6">
        {report.stories.map((row) => (
          <li key={row.teamId} className="flex items-start gap-3 py-5 sm:gap-5">
            <RankBadge rank={row.rank} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <Link href={teamPath(row.teamId)} className="font-display text-xl leading-tight font-bold text-navy hover:underline">{row.name}</Link>
                <span className="text-sm text-slate-600">{row.facts.join(" · ")}</span>
              </div>
              <details className="mt-2 max-w-3xl text-sm leading-relaxed">
                <summary className="text-slate-700 hover:text-turf">{row.line}</summary>
                {row.paragraphs.map((paragraph) => <p key={paragraph} className="mt-2 text-slate-600">{paragraph}</p>)}
              </details>
            </div>
          </li>
        ))}
      </ol>
      <MoreStats title="What counts toward luck">
        <p className="text-sm">The review weighs the draft, keepers, injuries and schedule. Expected wins are the sum of each week’s share of opponents beaten.</p>
        <ul className="grid max-w-3xl gap-2">
          {report.gaps.map((gap) => (
            <li key={gap} className="text-sm leading-relaxed text-slate-600">
              {gap}
            </li>
          ))}
        </ul>
      </MoreStats>
    </>
  );
}
