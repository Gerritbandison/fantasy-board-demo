"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cx } from "@/lib/cx";

export interface StandingsRowData {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  rank: number;
  record: string;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  allPlayRecord: string;
  allPlayPct: number;
  luckDelta: number;
}

type SortKey = "rank" | "pf" | "pa" | "diff" | "allPlay" | "luck";

const SORTS: { key: SortKey; label: string; defaultDir: "asc" | "desc" }[] = [
  { key: "rank", label: "Standings", defaultDir: "asc" },
  { key: "pf", label: "Points for", defaultDir: "desc" },
  { key: "diff", label: "Point diff", defaultDir: "desc" },
  { key: "allPlay", label: "All-play", defaultDir: "desc" },
  { key: "pa", label: "Points against", defaultDir: "desc" },
  { key: "luck", label: "Luck", defaultDir: "desc" },
];

function signed(n: number) {
  return n > 0 ? `+${n}` : String(n);
}

export function StandingsTable({
  rows,
  caption,
}: {
  rows: StandingsRowData[];
  caption: string;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [dir, setDir] = useState<"asc" | "desc">("asc");

  function toggleSort(next: SortKey) {
    if (next === sortKey) {
      setDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(next);
      setDir(SORTS.find((s) => s.key === next)?.defaultDir ?? "desc");
    }
  }

  const sorted = useMemo(() => {
    const mult = dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "rank") cmp = a.rank - b.rank;
      else if (sortKey === "pf") cmp = a.pointsFor - b.pointsFor;
      else if (sortKey === "pa") cmp = a.pointsAgainst - b.pointsAgainst;
      else if (sortKey === "diff") cmp = a.diff - b.diff;
      else if (sortKey === "allPlay") cmp = a.allPlayPct - b.allPlayPct || a.pointsFor - b.pointsFor;
      else if (sortKey === "luck") cmp = a.luckDelta - b.luckDelta;
      return cmp * mult || a.rank - b.rank;
    });
  }, [dir, rows, sortKey]);

  const ariaSort = (key: SortKey) => (sortKey !== key ? "none" : dir === "asc" ? "ascending" : "descending");
  const arrow = (key: SortKey) => (sortKey !== key ? "" : dir === "asc" ? " ↑" : " ↓");

  return (
    <section className="rounded-xl bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-line p-4 text-sm font-semibold text-navy lg:hidden">
        <select className="min-h-10 bg-transparent" aria-label="Sort standings by" value={sortKey}
          onChange={(e) => toggleSort(e.target.value as SortKey)}>
          {SORTS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
        <button type="button" onClick={() => toggleSort(sortKey)} className="min-h-10 text-turf">
          {dir === "asc" ? "Ascending ↑" : "Descending ↓"}
        </button>
      </div>
      <ol className="divide-y divide-line lg:hidden" aria-label={caption}>
        {sorted.map((t) => {
          const metric = {
            rank: `${t.pointsFor.toFixed(1)} PF`,
            pf: `${t.pointsFor.toFixed(1)} PF`,
            pa: `${t.pointsAgainst.toFixed(1)} PA`,
            diff: `${signed(Number(t.diff.toFixed(1)))} differential`,
            allPlay: `${t.allPlayRecord} all-play`,
            luck: `${signed(t.luckDelta)} luck`,
          }[sortKey];
          return (
            <li key={t.id}>
              <Link href={`/teams/${t.id}`} className="flex items-center gap-3 px-4 py-4">
                <span className="w-5 shrink-0 text-center font-display text-lg font-bold text-slate-500">{t.rank}</span>
                <span className="flex-1">
                  <span className="block font-semibold leading-tight text-navy">{t.name}</span>
                  <span className="text-sm text-slate-600">{metric}</span>
                </span>
                <b className="shrink-0 font-display text-xl text-navy">{t.record}</b>
              </Link>
            </li>
          );
        })}
      </ol>

      <table className="hidden w-full table-fixed border-collapse text-left lg:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line bg-surface-subtle text-[11px] font-bold tracking-wider text-slate-600 uppercase">
            <th scope="col" aria-sort={ariaSort("rank")} className="w-12 py-3 pl-4 sm:pl-5">
              <button type="button" onClick={() => toggleSort("rank")} className="cursor-pointer uppercase hover:text-navy">
                #{arrow("rank")}
              </button>
            </th>
            <th scope="col" className="py-3">
              Team
            </th>
            <th scope="col" className="w-16 py-3 text-right">
              W-L
            </th>
            <th scope="col" aria-sort={ariaSort("pf")} className="w-28 py-3 text-right lg:w-36">
              <button type="button" onClick={() => toggleSort("pf")} className="cursor-pointer uppercase hover:text-navy">
                PF{arrow("pf")}
              </button>
            </th>
            <th scope="col" aria-sort={ariaSort("pa")} className="w-20 py-3 text-right">
              <button type="button" onClick={() => toggleSort("pa")} className="cursor-pointer uppercase hover:text-navy">
                PA{arrow("pa")}
              </button>
            </th>
            <th scope="col" aria-sort={ariaSort("diff")} className="hidden w-20 py-3 text-right md:table-cell">
              <button type="button" onClick={() => toggleSort("diff")} className="cursor-pointer uppercase hover:text-navy">
                Diff{arrow("diff")}
              </button>
            </th>
            <th scope="col" aria-sort={ariaSort("allPlay")} className="hidden w-22 py-3 text-right md:table-cell">
              <button type="button" onClick={() => toggleSort("allPlay")} className="cursor-pointer uppercase hover:text-navy">
                All-play{arrow("allPlay")}
              </button>
            </th>
            <th scope="col" aria-sort={ariaSort("luck")} className="w-24 py-3 pr-4 text-right sm:w-28 sm:pr-5">
              <button type="button" onClick={() => toggleSort("luck")} className="cursor-pointer uppercase hover:text-navy">
                Luck{arrow("luck")}
              </button>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map((t) => (
            <tr key={t.id} className="hover:bg-surface-subtle">
              <td className="py-4 pl-5 font-display text-lg font-bold text-slate-500">{t.rank}</td>
              <td className="py-3 pr-2 align-middle">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-bold tracking-wide text-white ring-1 ring-black/10 ring-inset"
                    style={{ background: t.color }}
                    aria-hidden
                  >
                    {t.abbrev}
                  </span>
                  <span className="min-w-0">
                    <Link href={`/teams/${t.id}`} className="block leading-tight font-semibold break-normal whitespace-normal text-navy hover:underline">
                      {t.name}
                    </Link>
                  </span>
                </span>
              </td>
              <td className="py-3 text-right align-middle font-display text-xl font-extrabold text-navy tabular-nums">{t.record}</td>
              <td className="py-3 text-right align-middle">
                {t.pointsFor.toFixed(1)}
              </td>
              <td className="py-3 text-right align-middle text-slate-600 tabular-nums">{t.pointsAgainst.toFixed(1)}</td>
              <td className={cx("hidden py-3 text-right align-middle font-semibold tabular-nums md:table-cell", t.diff >= 0 ? "text-turf" : "text-loss")}>
                {t.diff >= 0 ? "+" : "−"}
                {Math.abs(t.diff).toFixed(1)}
              </td>
              <td className="hidden py-3 text-right align-middle font-medium text-slate-600 tabular-nums md:table-cell">{t.allPlayRecord}</td>
              <td className="py-3 pr-4 text-right align-middle sm:pr-5">
                {signed(t.luckDelta)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
