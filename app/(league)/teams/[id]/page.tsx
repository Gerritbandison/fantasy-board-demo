import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight, ShieldAlert } from "lucide-react";
import { GameSummary } from "@/components/league/GameSummary";
import { ByeChip, SlotChip, StatusChip } from "@/components/league/bits";
import { RosterOutlook } from "@/components/league/RosterOutlook";
import { Card, MoreStats, RangeBar, ResultChip, Stat } from "@/components/league/ui";
import { ScoreTrail, TrailLegend } from "@/components/league/trail";
import { cn } from "@/lib/utils";
import {
  formatRecord,
  getTeam,
  isFlagged,
  LEAGUE,
  matchupFor,
  team,
  teamPath,
} from "@/lib/league";
import {
  allPlay,
  LEAGUE_AVG_BY_WEEK,
  luck,
  schedule,
  teamStats,
} from "@/lib/stats";

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const t = getTeam(Number((await params).id));
  if (!t) notFound();

  const s = teamStats(t);
  const ap = allPlay(t.id);
  const lk = luck(t.id);
  const sos = schedule(t.id);
  const m = matchupFor(t.id);
  const myProj = m && (m.left.teamId === t.id ? m.left : m.right).projected;
  const rosterPlayers = [...t.roster.starters, ...t.roster.bench, ...t.roster.ir];
  const flagged = rosterPlayers.filter(isFlagged);
  const onBye = rosterPlayers.filter((p) => p.onBye);

  return (
    <>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Points for" value={t.pointsFor.toFixed(1)} />
        <Stat label="Against" value={t.pointsAgainst.toFixed(1)} />
        <Stat label="Avg / week" value={s.avg.toFixed(1)} />
        <Stat label="All-play" value={formatRecord(ap)} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {m && <GameSummary game={m} focus={t.id} />}
        <Card title="Weekly scoring" action="vs league average">
          <TrailLegend focus={t} />
          <ScoreTrail focus={t} focusProj={myProj} />
        </Card>
      </div>
      <MoreStats title="Results by week">
        <Card bodyClassName="p-0 sm:p-0" className="overflow-hidden">
          <table className="w-full table-fixed text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-subtle text-left text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                <th className="w-12 py-2.5 pl-4 sm:pl-5">Wk</th>
                <th className="py-2.5">Opponent</th>
                <th className="w-28 py-2.5 pr-4 text-right sm:w-24 sm:pr-0">Score</th>
                <th className="hidden w-16 py-2.5 text-right sm:table-cell sm:pr-5">vs avg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {t.weekly.map((w) => {
                const diff = w.pf - (LEAGUE_AVG_BY_WEEK.get(w.week) ?? 0);
                return (
                  <tr key={w.week} className={cn("transition-colors hover:bg-surface-subtle/60", w.provisional && "bg-warn-light/35")}>
                    <td className="py-2.5 pl-4 font-display text-base font-bold text-slate-600 tabular-nums sm:pl-5">{w.week}</td>
                    <td className="py-2.5 pr-2">
                      <Link href={teamPath(w.opponentId)} className="flex min-w-0 items-center gap-2 hover:underline">
                        <ResultChip result={w.result} />
                        <span className="min-w-0 break-words text-navy">
                          <span className="text-slate-500">{w.home ? "vs" : "@"}</span> {team(w.opponentId).name}
                          {w.provisional ? (
                            <span className="ml-1.5 inline-flex rounded bg-warn-light px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-warn uppercase ring-1 ring-warn-border ring-inset">
                              Live
                            </span>
                          ) : null}
                        </span>
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4 text-right tabular-nums sm:pr-0">
                      <span className="font-semibold text-navy">{w.pf.toFixed(1)}</span>
                      <span className="text-slate-500">–{w.pa.toFixed(1)}</span>
                    </td>
                    <td className={cn("hidden py-2.5 text-right font-semibold tabular-nums sm:table-cell sm:pr-5", diff >= 0 ? "text-turf" : "text-loss")}>
                      {diff >= 0 ? "+" : "−"}
                      {Math.abs(diff).toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </MoreStats>
      <MoreStats title="Scoring range, luck & schedule">
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card title="Boom or bust" action={`±${s.stdDev.toFixed(1)} swing`}>
            <RangeBar low={s.low.pf} median={s.median} high={s.high.pf} color={t.color} />
            <div className="mt-3.5 grid grid-cols-3 gap-3">
              <Stat label="Worst" value={s.low.pf.toFixed(1)} sub={`Wk ${s.low.week} vs ${team(s.low.opponentId).abbrev}`} valueClassName="text-loss" />
              <Stat label="Median" value={s.median.toFixed(1)} />
              <Stat label="Best" value={s.high.pf.toFixed(1)} sub={`Wk ${s.high.week} vs ${team(s.high.opponentId).abbrev}`} valueClassName="text-turf" />
            </div>
          </Card>

          <Card title="Luck & schedule">
            <dl className="grid gap-2.5 text-sm">
              <Row label="Points-for rank vs standings" value={`#${lk.pfRank} vs #${lk.recordRank}`} />
              <Row
                label="Wins vs all-play expectation"
                value={`${lk.winsOverExpected >= 0 ? "+" : "−"}${Math.abs(lk.winsOverExpected).toFixed(1)}`}
                tone={lk.winsOverExpected >= 0.5 ? "gold" : lk.winsOverExpected <= -0.5 ? "sky" : undefined}
              />
              <Row label="Points against per game" value={sos.paPerGame.toFixed(1)} />
              <Row label="Opponents' season average" value={sos.oppAvg.toFixed(1)} />
              <Row label="Last 3 weeks average" value={s.last3.toFixed(1)} tone={s.last3 > s.avg ? "turf" : "loss"} />
            </dl>
          </Card>

        </div>
      </MoreStats>
      <MoreStats title="Roster outlook & availability">
        <RosterOutlook teamId={t.id} />
        {(flagged.length > 0 || onBye.length > 0) && (
          <Card title="Roster availability" action={`Week ${LEAGUE.week}`}>
            {flagged.length > 0 && (
              <div className="grid gap-1.5">
                <p className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-loss uppercase">
                  <ShieldAlert className="size-3.5" aria-hidden /> Injury designations
                </p>
                <ul className="mt-1 divide-y divide-line">
                  {flagged.map((p) => (
                    <li key={p.name} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0 text-sm">
                      <SlotChip slot={p.slot === "Bench" ? "Bench" : p.slot} />
                      <span className="min-w-0 flex-1 wrap-anywhere font-medium text-navy">{p.name}</span>
                      <StatusChip status={p.status} shownSlot={p.slot} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {onBye.length > 0 && (
              <div className={cn(flagged.length > 0 && "mt-3 border-t border-line pt-3")}>
                <p className="text-xs font-bold tracking-wider text-slate-600 uppercase">On bye this week</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {onBye.map((p) => (
                    <span key={p.name} className="inline-flex items-center gap-1.5 rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-medium text-navy ring-1 ring-line">
                      <span>{p.name}</span>
                      <ByeChip onBye />
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

      </MoreStats>
      <MoreStats title="Recent moves">
        <Card title="Last two weeks">
          {t.moves.length ? (
            <ul className="divide-y divide-line">
              {t.moves.map((mv, i) => (
                <li key={i} className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-slate-600 ring-1 ring-line">
                    <ArrowLeftRight className="size-3.5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1 text-sm leading-snug">
                    <p className="text-xs font-semibold text-slate-600">
                      {[mv.week != null ? `Week ${mv.week}` : null, mv.date ? formatDate(mv.date) : null, moveLabel(mv.type)]
                        .filter(Boolean)
                        .join(" · ")}
                      {mv.faabBid != null && <span className="ml-1 font-bold text-navy">· ${mv.faabBid} FAAB</span>}
                    </p>
                    <div className="mt-1 grid gap-0.5">
                      {mv.added.map((a) => (
                        <p key={a} className="font-medium text-navy">
                          <span className="font-bold text-turf">+ </span>
                          {a}
                        </p>
                      ))}
                      {mv.dropped.map((d) => (
                        <p key={d} className="text-slate-600">
                          <span className="font-bold text-loss">− </span>
                          {d}
                        </p>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">No completed moves in the last two weeks.</p>
          )}
        </Card>
      </MoreStats>
    </>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "gold" | "sky" | "turf" | "loss" }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0">
      <dt className="text-slate-600">{label}</dt>
      <dd
        className={cn(
          "font-display text-lg font-bold tabular-nums",
          tone === "gold" ? "text-gold-ink" : tone === "sky" ? "text-sky-800" : tone === "turf" ? "text-turf" : tone === "loss" ? "text-loss" : "text-navy",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function moveLabel(type: string) {
  if (type === "waiver") return "Waiver claim";
  if (type === "drop") return "Drop";
  if (type === "trade") return "Trade";
  return "Free agent";
}
