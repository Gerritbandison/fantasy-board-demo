import { showProjectionBracket } from "@/lib/score-display";
import { cn } from "@/lib/utils";
import { injuryBadge } from "@/lib/roster-board";
import { type MatchupSide, type MatchupState } from "@/lib/league";

const SLOT_STYLES: { [slot: string]: string } = {
  QB: "bg-rose-50 text-rose-800 ring-rose-200",
  RB: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  WR: "bg-sky-50 text-sky-800 ring-sky-200",
  TE: "bg-amber-50 text-amber-800 ring-amber-200",
  FLEX: "bg-violet-50 text-violet-800 ring-violet-200",
  K: "bg-slate-100 text-slate-700 ring-slate-200",
  "D/ST": "bg-slate-100 text-slate-700 ring-slate-200",
  Bench: "bg-surface-muted text-slate-600 ring-line",
  IR: "bg-loss-light text-loss ring-loss-border",
};

export function SlotChip({ slot, className }: { slot: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-11 shrink-0 items-center justify-center rounded-md px-1.5 font-display text-xs font-bold tracking-wide ring-1 ring-inset",
        SLOT_STYLES[slot] ?? SLOT_STYLES.Bench,
        className,
      )}
    >
      {slot === "Bench" ? "BN" : slot}
    </span>
  );
}

export function StateBadge({ state, onDark = false, className }: { state: MatchupState; onDark?: boolean; className?: string }) {
  const live = state === "live";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold",
      onDark ? live ? "text-emerald-300" : "text-white/80" : live ? "text-turf" : "text-slate-600", className)}>
      {live && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {live ? "Live" : state === "projected" ? "Pregame · projected" : "Final"}
    </span>
  );
}

export function ScoreReadout({
  side,
  state,
  className,
  bracketClassName,
}: {
  side: MatchupSide;
  state: MatchupState;
  className?: string;
  bracketClassName?: string;
}) {
  const value = state === "projected" ? side.projected : side.points;
  return (
    <span className={cn("inline-flex flex-col items-end gap-1 leading-none whitespace-nowrap tabular-nums", className)}>
      <span>{state === "projected" && <span className="sr-only">Projection: </span>}{value?.toFixed(2) ?? "—"}</span>
      {showProjectionBracket(state, side.projected ?? null) && (
        <span className={cn("font-sans text-xs font-semibold tracking-normal", bracketClassName)}>
          Proj. {side.projected?.toFixed(2)}
        </span>
      )}
    </span>
  );
}

export function StatusChip({ status, shownSlot }: { status?: string; shownSlot?: string }) {
  const short = injuryBadge(status, shownSlot);
  if (!short) return null;
  const warn = status === "Questionable";
  return (
    <span
      title={status}
      className={cn(
        "inline-flex h-4.5 shrink-0 items-center rounded px-1.5 text-[10px] leading-none font-bold tracking-wide uppercase ring-1 ring-inset",
        warn ? "bg-warn-light text-warn ring-warn-border" : "bg-loss-light text-loss ring-loss-border",
      )}
    >
      {short}
    </span>
  );
}

export function ByeChip({ onBye }: { onBye?: boolean }) {
  if (!onBye) return null;
  return (
    <span
      title="Bye this week"
      className="inline-flex h-4.5 shrink-0 items-center rounded bg-surface-muted px-1.5 text-[10px] leading-none font-bold tracking-wide text-slate-700 uppercase ring-1 ring-line ring-inset"
    >
      BYE
    </span>
  );
}
