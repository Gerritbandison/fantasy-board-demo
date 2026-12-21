import Link from "next/link";
import { ByeChip, SlotChip, StatusChip } from "@/components/league/bits";
import { PlayerHeadshot } from "@/components/league/PlayerHeadshot";
import { MoreStats, RankBadge } from "@/components/league/ui";
import { formRate, playerTrend, recentSample, squadPoints, trendWord, type LineupSlot, type SquadPlayer, type SquadReport, type SquadSide, type Trend } from "@/lib/squads";
import { cn } from "@/lib/utils";

const GROUP_ORDER = ["starters", "bench", "ir"] as const;

function recentText(player: SquadPlayer, weeks: number[]) {
  const sample = recentSample(player.weeks, weeks);
  if (!sample) return "—";
  return `${squadPoints(sample.average)} (${sample.weeks}w)`;
}

function TrendMark({ trend }: { trend: Trend | null }) {
  const word = trendWord(trend);
  if (!word || !trend) return <span className="text-xs font-bold text-slate-400">No read</span>;
  const mark = trend === "rising" ? "↑" : trend === "falling" ? "↓" : "→";
  const tone = trend === "rising" ? "text-turf-dark" : trend === "falling" ? "text-loss" : "text-slate-600";
  return (
    <span className={cn("text-xs font-bold tracking-wide uppercase", tone)}>
      {mark} {word}
    </span>
  );
}

function pointsText(value: number | undefined) {
  return value == null ? "—" : squadPoints(value);
}

function PlayerLine({ player, slot, report }: { player: SquadPlayer; slot: string; report: SquadReport }) {
  const trend = playerTrend(player.weeks, report.last3Weeks, report.priorWeeks);
  return (
    <li className="rounded-xl bg-white p-3 ring-1 ring-line">
      <div className="flex items-start gap-2.5">
        <SlotChip slot={slot} />
        <PlayerHeadshot id={player.id} name={player.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 leading-tight">
            <span className="font-semibold break-words text-navy">{player.name}</span>
            <TrendMark trend={trend} />
            <StatusChip status={player.status} shownSlot={slot} />
            <ByeChip onBye={player.onBye} />
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-600">{[player.position, player.nflTeam].filter(Boolean).join(" · ")}</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400 tabular-nums">Season {pointsText(player.seasonPoints)}</p>
        </div>
      </div>
      <dl className="mt-2.5 grid grid-cols-3 gap-2 text-center">
        <div>
          <dt className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Last 3</dt>
          <dd className="font-display text-base font-bold text-navy tabular-nums">{recentText(player, report.last3Weeks)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Last 5</dt>
          <dd className="font-display text-base font-bold text-navy tabular-nums">{recentText(player, report.last5Weeks)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Form</dt>
          <dd className="font-display text-base font-bold text-navy tabular-nums">
            {pointsText(formRate(player.weeks, report.last3Weeks, report.last5Weeks) ?? undefined)}
          </dd>
        </div>
      </dl>
    </li>
  );
}

function LineupList({ slots, report }: { slots: LineupSlot[]; report: SquadReport }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-2">
      {slots.map((slot, index) =>
        slot.player ? (
          <PlayerLine key={`${slot.slot}-${slot.player.id}-${index}`} player={slot.player} slot={slot.slot} report={report} />
        ) : (
          <li key={`${slot.slot}-empty-${index}`} className="flex items-center gap-2.5 rounded-xl bg-surface-subtle p-3 ring-1 ring-line">
            <SlotChip slot={slot.slot} />
            <span className="text-sm font-medium text-slate-500">No one scored above zero</span>
          </li>
        ),
      )}
    </ol>
  );
}

function SquadCard({ squad, report }: { squad: SquadSide; report: SquadReport }) {
  const used = new Set(squad.lineup.flatMap((slot) => (slot.player ? [slot.player.id] : [])));
  const rest = squad.players
    .filter((player) => !used.has(player.id))
    .sort((left, right) => GROUP_ORDER.indexOf(left.group) - GROUP_ORDER.indexOf(right.group) || left.name.localeCompare(right.name));

  return (
    <details className="group/roster">
      <summary className="flex list-none items-center gap-3 py-4 sm:gap-5 [&::-webkit-details-marker]:hidden">
        <RankBadge rank={squad.rank} />
        <span className="min-w-0 flex-1">
          <span className="font-display text-xl leading-tight font-bold text-navy">{squad.name}</span>
          <span className="mt-1 block text-sm text-slate-600">{squad.record} · <TrendMark trend={squad.trend} /></span>
        </span>
        <b className="shrink-0 font-display text-2xl text-navy">{squadPoints(squad.score)}</b>
        <span className="text-slate-500 group-open/roster:rotate-180" aria-hidden>⌄</span>
      </summary>
      <div className="grid gap-4 pb-5">
        <p className="text-sm">{squad.roast} <Link className="font-semibold text-turf" href={`/teams/${squad.id}`}>Team page →</Link></p>
        <p className="text-sm text-slate-600">Lineup {squadPoints(squad.formTotal)} · Backups {squadPoints(squad.benchAverage)}</p>
        <section>
          <h3 className="font-display text-sm font-bold tracking-[0.08em] text-navy uppercase">Best recent lineup</h3>
          <p className="mt-1 mb-3 text-xs leading-relaxed text-slate-500">Excludes players marked Out or IR.</p>
          <LineupList slots={squad.lineup} report={report} />
        </section>
        <section>
          <h3 className="font-display text-sm font-bold tracking-[0.08em] text-navy uppercase">Everyone else</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {rest.map((player) => (
              <PlayerLine key={player.id} player={player} slot={player.slot} report={report} />
            ))}
          </ul>
        </section>
      </div>
    </details>
  );
}

export function SquadBoard({ report }: { report: SquadReport }) {
  return (
    <>
      <ol className="divide-y divide-line rounded-xl bg-white px-4 sm:px-6">
        {report.squads.map((squad) => (
          <li key={squad.id} id={`squad-${squad.id}`}><SquadCard squad={squad} report={report} /></li>
        ))}
      </ol>
      <MoreStats title="Compare by position">
        <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {report.compare.map(({ key, cells }) => {
            const sorted = [...cells].sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
            return (
              <details key={key} className="rounded-lg bg-surface-subtle p-3 ring-1 ring-line">
                <summary className="font-semibold text-navy">
                  <b className="mr-2 font-display text-lg text-turf">{key}</b>
                  {sorted[0]?.name ?? "Open slot"}
                </summary>
                {sorted.map((cell) => (
                  <a key={cell.teamId} href={`#squad-${cell.teamId}`} className="mt-2 flex justify-between gap-2 border-t border-line pt-2 text-sm hover:underline">
                    <span>{report.squads.find((row) => row.id === cell.teamId)?.abbrev} · {cell.name ?? "—"}</span>
                    <b className={cell.leads ? "text-turf" : "text-navy"}>{cell.rate?.toFixed(2) ?? "—"}</b>
                  </a>
                ))}
              </details>
            );
          })}
        </div>
      </MoreStats>
    </>
  );
}
