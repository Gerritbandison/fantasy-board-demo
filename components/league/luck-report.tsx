import Link from "next/link";
import { Card, PageHeader, RankBadge, TeamAvatar } from "@/components/league/ui";
import { teamPath } from "@/lib/league";
import { type SeasonLuckReport, type SeasonStory } from "@/lib/luck-report";

export function LuckReport({ report }: { report: SeasonLuckReport }) {
  const luckiest = report.stories[0];
  const unluckiest = report.stories.at(-1);

  return (
    <>
      <PageHeader eyebrow={`${report.season} season · through week ${report.throughWeek}`} title="Luck report">
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          This is a judgment for the whole season, luckiest to unluckiest. It weighs keepers and high picks who busted or got hurt, missed time for anyone a team drafted or kept even after a drop or a trade, bad starts, late picks and waiver adds that hit, and the schedule.
          {report.inProgress ? ` Week ${report.currentWeek} is in progress and is left out of the record.` : ""}
        </p>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          The schedule is one input. A couple of scores under each team are there as support. The order is the write-up, and the note at the bottom says what is counted and what is missing.
        </p>
      </PageHeader>

      {luckiest && unluckiest && (
        <section className="overflow-hidden rounded-2xl bg-navy text-white shadow-[0_6px_20px_rgba(12,25,44,0.16)] ring-1 ring-navy-3 yard-lines">
          <p className="px-5 pt-4 text-[11px] font-bold tracking-[0.14em] text-white/60 uppercase sm:px-6">Whole season · judgment</p>
          <div className="grid lg:grid-cols-2">
            <Extreme row={luckiest} label="Luckiest" tone="hot" />
            <Extreme row={unluckiest} label="Unluckiest" tone="cold" />
          </div>
        </section>
      )}

      <ol className="grid gap-3">
        {report.stories.map((row) => (
          <li key={row.teamId}>
            <Card accent={row.rank === 1 ? "#e2b15a" : undefined} bodyClassName="py-4">
              <div className="flex items-start gap-3">
                <RankBadge rank={row.rank} highlight={row.rank === 1 ? "gold" : "plain"} className="mt-0.5" />
                <TeamAvatar teamId={row.teamId} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <Link href={teamPath(row.teamId)} className="min-w-0 text-sm font-semibold break-words text-navy hover:underline sm:text-[15px]">
                      {row.name}
                    </Link>
                    <p className="text-xs font-semibold text-slate-500">{row.facts.join(" · ")}</p>
                  </div>
                  <p className="mt-1 text-sm leading-snug font-medium text-navy">{row.line}</p>
                  {row.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <Card title="What's counted" action={`Through week ${report.throughWeek}`}>
        <ul className="grid max-w-3xl gap-2">
          {report.gaps.map((gap) => (
            <li key={gap} className="text-sm leading-relaxed text-slate-600">
              {gap}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function Extreme({ row, label, tone }: { row: SeasonStory; label: string; tone: "hot" | "cold" }) {
  const hot = tone === "hot";
  return (
    <article className={hot ? "p-5 sm:p-6 lg:border-r lg:border-white/10" : "border-t border-white/10 p-5 sm:p-6 lg:border-t-0"}>
      <h2 className={hot ? "font-display text-xs font-bold tracking-[0.14em] text-gold uppercase" : "font-display text-xs font-bold tracking-[0.14em] text-sky-300 uppercase"}>{label}</h2>
      <Link href={teamPath(row.teamId)} className="mt-3 flex min-w-0 items-center gap-2.5 rounded-lg">
        <TeamAvatar teamId={row.teamId} size="lg" />
        <span className="min-w-0 font-display text-2xl leading-tight font-extrabold break-words">{row.name}</span>
      </Link>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80">{row.line}</p>
    </article>
  );
}
