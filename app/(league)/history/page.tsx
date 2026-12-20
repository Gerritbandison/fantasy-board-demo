import type { Metadata } from "next";
import Link from "next/link";
import { BiggestWins } from "@/components/league/biggest-wins";
import { HighScores } from "@/components/league/high-scores";
import { HallOfFameAndShame } from "@/components/league/h2h";
import { Card, MoreStats, PageHeader, TeamAvatar } from "@/components/league/ui";
import { cn } from "@/lib/utils";
import { CHAMPIONS, formatRecord, ordinal, STANDINGS, team, teamPath } from "@/lib/league";
import { championSeedSummary, SEASONS_WITH_HISTORY, titleBoard } from "@/lib/stats";

export const metadata: Metadata = {
  title: "History",
  description:
    "Chicken league history: every champion and runner-up, the top 10 biggest regular-season wins, the top 20 single-week scores, the champion-seed pattern, the trophy case, each franchise's finishes, and the all-time Hall of Fame, Hall of Shame, and rivalry heatmap.",
};

export default function HistoryPage() {
  const seeds = championSeedSummary();
  const board = titleBoard();
  const first = SEASONS_WITH_HISTORY[0];
  const last = SEASONS_WITH_HISTORY[SEASONS_WITH_HISTORY.length - 1];
  const champIds = new Set(CHAMPIONS.map((c) => c.championId));

  return (
    <>
      <PageHeader eyebrow={`${first}–${last} · ${champIds.size} champions`} title="History" />
      <section id="timeline" className="rounded-xl bg-white px-4 sm:px-6">
        <div className="grid grid-cols-[3rem_1fr_1fr] gap-3 border-b border-line py-4 text-xs font-bold tracking-wider text-slate-500 uppercase sm:grid-cols-[6rem_1fr_1fr]">
          <span>Year</span><span>Champion</span><span>Runner-up</span>
        </div>
        <ol className="divide-y divide-line">
          {CHAMPIONS.map((c) => (
            <li key={c.season} className="grid grid-cols-[3rem_1fr_1fr] items-baseline gap-3 py-4 sm:grid-cols-[6rem_1fr_1fr]">
              <span className="font-display text-lg font-bold text-slate-500">{c.season}</span>
              <Link href={teamPath(c.championId)} className="font-display text-xl leading-tight font-bold text-navy hover:underline">
                {team(c.championId).name}
              </Link>
              {c.runnerUpId != null ? <Link className="text-sm text-slate-600 hover:underline" href={teamPath(c.runnerUpId)}>{team(c.runnerUpId).name}</Link> : "—"}
            </li>
          ))}
        </ol>
      </section>
      {seeds.total > 0 && <p className="text-sm text-slate-600">{seeds.modeCount} of {seeds.total} champions were the {ordinal(seeds.modeSeed)} seed.</p>}
      <MoreStats title="Trophy case">
        <div id="awards">
          <Card bodyClassName="p-0 sm:p-0">
            <ol className="divide-y divide-line">
              {board.map((r) => (
                <li key={r.team.id} className="flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface-subtle/50 sm:px-5">
                  <TeamAvatar teamId={r.team.id} />
                  <div className="min-w-0 flex-1">
                    <Link href={teamPath(r.team.id)} className="leading-tight font-semibold break-words text-navy hover:underline">
                      {r.team.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {[
                        r.allTime ? `${formatRecord(r.allTime)} regular season` : null,
                        r.bestFinish != null ? `best finish ${ordinal(r.bestFinish)}` : null,
                        r.number1Seeds.length ? `#1 seed ${r.number1Seeds.join(", ")}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("font-display text-3xl leading-none font-extrabold tabular-nums", r.titles ? "text-gold-ink" : "text-slate-400")}>
                      {r.titles}
                    </p>
                    <p className="mt-0.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">title{r.titles === 1 ? "" : "s"}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

        </div>
      </MoreStats>
      <MoreStats title="Finishes by season">
        <Card bodyClassName="p-3.5 sm:p-5">
          <div className="min-w-0">
            <table className="w-full table-fixed border-separate border-spacing-0.5 sm:border-spacing-1 text-center text-sm">
              <thead>
                <tr>
                  <th className="w-10 pb-1 text-left text-[11px] sm:w-1/3 font-bold tracking-wider text-slate-600 uppercase">Team</th>
                  {SEASONS_WITH_HISTORY.map((y) => (
                    <th key={y} className="pb-1 font-display text-xs font-bold text-slate-600 tabular-nums">
                      &apos;{String(y).slice(2)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STANDINGS.map((t) => (
                  <tr key={t.id}>
                    <th scope="row" className="pr-2 text-left">
                      <Link href={teamPath(t.id)} className="flex items-center gap-2 hover:underline" title={t.name} aria-label={t.name}>
                        <TeamAvatar teamId={t.id} size="xs" />
                        <span className="hidden wrap-anywhere text-xs font-semibold text-navy sm:inline">{t.name}</span>
                      </Link>
                    </th>
                    {SEASONS_WITH_HISTORY.map((y) => {
                      const s = t.history.seasons.find((x) => x.season === y);
                      const ru = t.history.finalsYears.includes(y) && !s?.champion;
                      return (
                        <td
                          key={y}
                          title={s ? `${y}: ${s.name}, ${formatRecord(s)}${s.finish != null ? `, finished ${ordinal(s.finish)}` : ""}` : undefined}
                          className={cn(
                            "h-8 rounded-md font-display text-sm font-bold tabular-nums ring-1 ring-inset",
                            s?.champion
                              ? "bg-gold-ink text-white ring-gold-ink"
                              : ru
                                ? "bg-slate-200 text-navy ring-slate-300"
                                : s?.finish != null && s.finish <= 4
                                  ? "bg-turf-light text-turf-dark ring-turf-border"
                                  : "bg-surface-subtle text-slate-600 ring-line/80",
                          )}
                        >
                          {s?.finish ?? "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="size-3 rounded bg-gold-ink" /> Champion
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="size-3 rounded bg-slate-200 ring-1 ring-slate-300 ring-inset" /> Runner-up
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="size-3 rounded bg-turf-light ring-1 ring-turf-border ring-inset" /> Top 4 finish
            </span>
            <span>Numbers indicate final standing.</span>
          </div>
        </Card>
      </MoreStats>
      <MoreStats title="Biggest wins"><BiggestWins /></MoreStats>
      <MoreStats title="High scores"><HighScores /></MoreStats>
      <MoreStats title="Rivalries & league records"><HallOfFameAndShame /></MoreStats>
    </>
  );
}
