import Link from "next/link";
import { ShareButton } from "@/components/league/ShareButton";
import { TeamAvatar } from "@/components/league/ui";
import { methodNote, teamOf, type ScenarioCell, type ScenarioRow, type ScenarioSetup, type ScenarioSheet } from "@/lib/scenario-sim";
import { cn } from "@/lib/utils";

export function ScenarioGrid({ setup, sheet }: { setup: ScenarioSetup; sheet: ScenarioSheet }) {
  const leader = teamOf(setup, sheet.leaderId);
  const opponent = teamOf(setup, sheet.opponentId);
  const rival = teamOf(setup, sheet.rivalId);
  const spoiler = teamOf(setup, sheet.spoilerId);
  const share = `${leader.name} is in ${sheet.playoffOddsLabel} of the time. A loss to ${opponent.name} leaves ${sheet.seasonIfLossLabel} on season scoring and ${sheet.espnIfLossLabel} on the ESPN projections.`;

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl bg-navy text-white shadow-[0_6px_20px_rgba(12,25,44,0.16)] ring-1 ring-navy-3 yard-lines">
        <div className="px-4 py-5 sm:px-6 sm:py-6">
          <p className="font-display text-[11px] font-bold tracking-[0.16em] text-gold uppercase">
            Week {setup.scenarioWeek} · two games
          </p>
          <h2 className="mt-2 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
            {leader.name} at {opponent.name}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
            {leader.name} is {leader.wins}-{leader.losses} with {leader.pf.toFixed(2)} points, 1st in scoring. {rival.name} plays {spoiler.name}.
          </p>
          <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Odds label="Playoff odds" value={sheet.playoffOddsLabel} note="Season scoring, games still open" />
            <Odds label="After a loss" value={sheet.seasonIfLossLabel} note="Season scoring" />
            <Odds label="After a loss" value={sheet.espnIfLossLabel} note="ESPN projections" />
          </dl>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85">
            {sheet.seasonIfWin >= 0.99 ? `If ${leader.name} wins, that clinches.` : `If ${leader.name} wins, the season model has it at ${sheet.playoffOddsLabel}.`}{" "}
            {sheet.seeding}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-[0.03em] text-navy uppercase">The four results</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
            {leader.name} across the rows. {spoiler.name} and {rival.name} across the columns. Rank is wins, then points for.
          </p>
        </div>
        <ShareButton title={`Week ${setup.scenarioWeek} playoff scenarios`} text={share} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {sheet.cells.map((cell) => (
          <Cell key={cell.title} cell={cell} />
        ))}
      </div>

      <p className="text-xs leading-relaxed text-slate-600">{methodNote(setup, sheet.runs)}</p>
    </div>
  );
}

function Odds({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-3 py-3 ring-1 ring-white/15">
      <dt className="text-[11px] font-bold tracking-[0.12em] text-gold uppercase">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-extrabold tabular-nums">{value}</dd>
      <dd className="mt-0.5 text-xs text-white/70">{note}</dd>
    </div>
  );
}

function Cell({ cell }: { cell: ScenarioCell }) {
  return (
    <article className="flex flex-col rounded-2xl bg-white shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 ring-line">
      <header className="border-b border-line/80 bg-surface-subtle/75 px-4 py-3">
        <h3 className="font-display text-base leading-snug font-bold text-navy">{cell.title}</h3>
      </header>
      <div className="space-y-3 px-4 py-4">
        <p className="text-sm leading-relaxed text-slate-700">{cell.roast}</p>
        <ul className="space-y-3">
          {cell.rows.map((row) => (
            <li key={row.id}>
              <TeamLine row={row} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function TeamLine({ row }: { row: ScenarioRow }) {
  return (
    <div className="min-w-0">
      <div className="flex items-start gap-2.5">
        <TeamAvatar teamId={row.id} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/teams/${row.id}`} className="font-semibold break-words text-navy hover:underline">
              {row.name}
            </Link>
            <span className="text-sm font-semibold text-slate-600 tabular-nums">{row.record}</span>
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-md px-1.5 text-[11px] font-bold tracking-wide uppercase ring-1 ring-inset",
                row.standing === "in" && "bg-turf-light text-turf-dark ring-turf-border",
                row.standing === "out" && "bg-loss-light text-loss ring-loss-border",
                row.standing === "live" && "bg-gold-light text-gold-ink ring-gold-border",
              )}
            >
              {row.standingLabel}
            </span>
            {row.seedLabel ? <span className="text-xs font-semibold text-slate-500">{row.seedLabel}</span> : null}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{row.detail}</p>
        </div>
      </div>
    </div>
  );
}
