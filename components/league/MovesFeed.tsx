"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cx } from "@/lib/cx";
import type { TransactionRow } from "@/lib/transactions";

export interface MoveTeam {
  id: number;
  name: string;
  abbrev: string;
  color: string;
}

type TypeFilter = "all" | "waiver" | "add" | "drop";

function formatDate(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function moveBadge(type: string) {
  if (type === "waiver") return { label: "Waiver", cls: "bg-gold-light text-gold-ink ring-gold-border" };
  if (type === "add") return { label: "Add", cls: "bg-turf-light text-turf-dark ring-turf-border" };
  return { label: "Drop", cls: "bg-surface-muted text-slate-700 ring-line" };
}

export function MovesFeed({ moves, teams }: { moves: TransactionRow[]; teams: MoveTeam[] }) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [teamFilter, setTeamFilter] = useState<number | "all">("all");
  const byId = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const filtered = useMemo(
    () =>
      moves.filter((m) => {
        if (typeFilter !== "all" && m.type !== typeFilter) return false;
        if (teamFilter !== "all" && m.teamId !== teamFilter) return false;
        return true;
      }),
    [moves, teamFilter, typeFilter],
  );

  const counts = useMemo(
    () => ({
      all: moves.filter((m) => teamFilter === "all" || m.teamId === teamFilter).length,
      waiver: moves.filter((m) => m.type === "waiver" && (teamFilter === "all" || m.teamId === teamFilter)).length,
      add: moves.filter((m) => m.type === "add" && (teamFilter === "all" || m.teamId === teamFilter)).length,
      drop: moves.filter((m) => m.type === "drop" && (teamFilter === "all" || m.teamId === teamFilter)).length,
    }),
    [moves, teamFilter],
  );

  const hasFilters = typeFilter !== "all" || teamFilter !== "all";

  return (
    <section className="relative overflow-hidden rounded-xl bg-white">
      <header className="flex flex-wrap items-center gap-3 border-b border-line p-4 text-sm font-semibold text-navy sm:p-5">
        <select aria-label="Transaction type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          className="h-10 min-w-0 max-w-full rounded-md border border-line bg-white px-2">
          <option value="all">All moves ({counts.all})</option>
          <option value="waiver">Waivers ({counts.waiver})</option>
          <option value="add">Adds ({counts.add})</option>
          <option value="drop">Drops ({counts.drop})</option>
        </select>
        <select aria-label="Team" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
          className="h-10 min-w-0 max-w-full rounded-md border border-line bg-white px-2">
          <option value="all">All teams</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        {hasFilters && <button className="h-10 px-2 text-turf" onClick={() => { setTypeFilter("all"); setTeamFilter("all"); }}>Reset</button>}
      </header>
      {filtered.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-slate-600 sm:px-5">
          No matching moves for this filter.
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {filtered.map((move, index) => {
            const badge = moveBadge(move.type);
            const t = byId.get(move.teamId);
            return (
              <li
                key={`${move.teamId}-${move.date ?? "nodate"}-${move.type}-${index}`}
                className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-surface-subtle/60 sm:grid sm:grid-cols-[2fr_3fr] sm:items-center sm:gap-4 sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-bold tracking-wide text-white ring-1 ring-black/10 ring-inset"
                    style={{ background: t?.color ?? "#64748b" }}
                    aria-hidden
                  >
                    {t?.abbrev ?? "?"}
                  </span>
                  <div className="min-w-0">
                    <Link href={`/teams/${move.teamId}`} className="block leading-tight font-semibold break-words text-navy hover:underline">
                      {t?.name ?? `Team ${move.teamId}`}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <span className={cx("inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-bold uppercase ring-1 ring-inset", badge.cls)}>
                        {badge.label}
                      </span>
                      {move.faabBid != null && (
                        <span className="rounded bg-navy px-1.5 py-0.5 font-display text-xs font-bold text-white tabular-nums">
                          ${move.faabBid} FAAB
                        </span>
                      )}
                      <span>{[move.week != null ? `Week ${move.week}` : null, move.date ? formatDate(move.date) : null].filter(Boolean).join(" · ")}</span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-1 sm:grid-cols-2">
                  {move.added.map((name) => (
                    <span
                      key={`add-${name}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-turf"
                    >
                      <span className="font-bold text-turf-dark">+</span>
                      <span>{name}</span>
                    </span>
                  ))}
                  {move.dropped.map((name) => (
                    <span
                      key={`drop-${name}`}
                      className="inline-flex items-center gap-1 text-sm text-slate-600"
                    >
                      <span className="font-bold text-loss">−</span>
                      <span>{name}</span>
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
