import Link from "next/link";
import { ShareButton } from "@/components/league/ShareButton";
import { TeamAvatar } from "@/components/league/ui";
import { type PlainCard, type PlainScenarios, type ScenarioSetup } from "@/lib/scenario-sim";
import { cn } from "@/lib/utils";

export function ScenarioBoard({ setup, board }: { setup: ScenarioSetup; board: PlainScenarios }) {
  const share = `Week ${setup.scenarioWeek}: ${joinNames(board.inNames)} ${board.inNames.length === 1 ? "is" : "are"} in. ${joinNames(board.sweatingNames)} ${board.sweatingNames.length === 1 ? "is" : "are"} sweating.`;

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl bg-navy text-white shadow-[0_6px_20px_rgba(12,25,44,0.16)] ring-1 ring-navy-3 yard-lines">
        <div className="px-4 py-5 sm:px-6">
          <p className="font-display text-[11px] font-bold tracking-[0.16em] text-gold uppercase">Week {setup.scenarioWeek} · last week</p>
          <h2 className="mt-2 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">Who&apos;s in, who&apos;s sweating, who&apos;s done</h2>
          <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Bucket label="In" names={board.inNames} tone="in" />
            <Bucket label="Sweating" names={board.sweatingNames} tone="sweating" />
            <Bucket label="Done" names={board.doneNames} tone="done" />
          </dl>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold tracking-[0.03em] text-navy uppercase">The teams still alive</h2>
        <ShareButton title={`Week ${setup.scenarioWeek} playoff scenarios`} text={share} />
      </div>

      <div className="space-y-3">
        {board.cards.map((card) => (
          <TeamCard key={card.id} card={card} />
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-[0.03em] text-navy uppercase">Who&apos;s done</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 ring-line">
          {board.done.map((card) => (
            <li key={card.id} className="px-4 py-3">
              <div className="flex items-start gap-2.5">
                <TeamAvatar teamId={card.id} size="sm" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <Link href={`/teams/${card.id}`} className="font-semibold break-words text-navy hover:underline">
                      {card.name}
                    </Link>
                    <span className="text-sm font-semibold text-slate-500 tabular-nums">{card.record}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{card.roast}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs leading-relaxed text-slate-500">
        Chances come from {board.runs.toLocaleString("en-US")} run-throughs of how these teams have scored this season.
      </p>
    </div>
  );
}

function Bucket({ label, names, tone }: { label: string; names: string[]; tone: "in" | "sweating" | "done" }) {
  return (
    <div className="rounded-xl bg-white/10 px-3 py-3 ring-1 ring-white/15">
      <dt
        className={cn(
          "text-[11px] font-bold tracking-[0.12em] uppercase",
          tone === "in" && "text-turf-light",
          tone === "sweating" && "text-gold",
          tone === "done" && "text-white/60",
        )}
      >
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-snug font-semibold break-words">{names.join(", ")}</dd>
    </div>
  );
}

function TeamCard({ card }: { card: PlainCard }) {
  const width = `${Math.max(0, Math.min(100, Math.round(card.chance * 100)))}%`;
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 ring-line">
      <div className="flex items-start gap-3 px-4 pt-4">
        <TeamAvatar teamId={card.id} size="md" />
        <div className="min-w-0 flex-1">
          <Link href={`/teams/${card.id}`} className="font-display text-lg leading-tight font-bold break-words text-navy hover:underline">
            {card.name}
          </Link>
          <p className="mt-0.5 text-sm text-slate-600">
            <span className="font-semibold tabular-nums">{card.record}</span>
            {card.opponentName ? (
              <>
                <span className="text-slate-400"> · </span>
                Playing {card.opponentName}
              </>
            ) : null}
          </p>
        </div>
        <p className="font-display text-3xl leading-none font-extrabold text-navy tabular-nums">{card.chanceLabel}</p>
      </div>
      <div className="px-4 pt-3">
        <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
          <div
            className={cn("h-full rounded-full", card.group === "in" ? "bg-turf" : "bg-gold")}
            style={{ width }}
          />
        </div>
      </div>
      <h3 className="px-4 pt-4 font-display text-[1.7rem] leading-[1.15] font-extrabold tracking-tight text-navy">{card.headline}</h3>
      <ul className="space-y-2 px-4 py-4">
        {card.checklist.map((line) => (
          <li key={line} className="flex gap-2.5 text-[15px] leading-snug text-slate-700">
            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", card.group === "in" ? "bg-turf" : "bg-gold")} aria-hidden />
            <span className="min-w-0 break-words">{line}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-line/80 bg-surface-subtle/70 px-4 py-3 text-sm leading-relaxed text-slate-600">{card.roast}</p>
    </article>
  );
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}
