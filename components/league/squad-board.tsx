import Link from "next/link";
import { ByeChip, SlotChip, StatusChip } from "@/components/league/bits";
import { PlayerHeadshot } from "@/components/league/PlayerHeadshot";
import { Card, RankBadge, TeamAvatar } from "@/components/league/ui";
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

function Stat({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-xl px-3 py-2.5 ring-1 ring-inset", strong ? "bg-navy text-white ring-navy" : "bg-surface-subtle ring-line")}>
      <p className={cn("text-[11px] font-bold tracking-wide uppercase", strong ? "text-white/70" : "text-slate-500")}>{label}</p>
      <p className={cn("mt-0.5 font-display text-2xl leading-none font-bold tabular-nums", strong ? "text-white" : "text-navy")}>{value}</p>
    </div>
  );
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
            <StatusChip status={player.status} />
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
    <Card as="article" accent={squad.color} className="scroll-mt-28">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <RankBadge rank={squad.rank} className="mt-1 size-8 text-base" />
          <TeamAvatar teamId={squad.id} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={`/teams/${squad.id}`} className="font-display text-xl leading-tight font-extrabold tracking-tight text-navy uppercase hover:underline sm:text-2xl">
                {squad.name}
              </Link>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-2 font-display text-sm font-bold tracking-wide text-slate-600 uppercase">
              <span>{squad.record}</span>
              <TrendMark trend={squad.trend} />
            </p>
          </div>
        </div>
        <p className="text-[15px] leading-relaxed text-slate-700">{squad.roast}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Last 3" value={squadPoints(squad.last3Total)} />
          <Stat label="Last 5" value={squadPoints(squad.last5Total)} />
          <Stat label="Backups" value={squadPoints(squad.benchAverage)} />
          <Stat label="Form total" value={squadPoints(squad.score)} strong />
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Form total is the lineup&apos;s recent form plus the backup average. Last 3 and last 5 are that same lineup. An empty backup counts as zero.
        </p>
        {squad.injured.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {squad.injured.map((player) => (
              <li key={player.id} className="inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2 py-1 text-xs font-semibold text-navy ring-1 ring-line">
                {player.name}
                <StatusChip status={player.status} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <details className="group border-t border-line">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-navy [&::-webkit-details-marker]:hidden">
          <span>Full roster, {squad.players.length} players</span>
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase group-open:hidden">Show</span>
          <span className="hidden text-xs font-semibold tracking-wide text-slate-500 uppercase group-open:inline">Hide</span>
        </summary>
        <div className="flex flex-col gap-5 border-t border-line/80 pt-4">
          <section>
            <h3 className="font-display text-sm font-bold tracking-[0.08em] text-navy uppercase">Best recent lineup</h3>
            <p className="mt-1 mb-3 text-xs leading-relaxed text-slate-500">The nine the rank uses. It can differ from the current starting slots. Out and IR stay off it.</p>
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
    </Card>
  );
}

export function SquadBoard({ report }: { report: SquadReport }) {
  return (
    <>
      <Card title="By position" action="Weighted form">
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
      </Card>
      {report.squads.map((squad) => (
        <div key={squad.id} id={`squad-${squad.id}`}><SquadCard squad={squad} report={report} /></div>
      ))}
    </>
  );
}
