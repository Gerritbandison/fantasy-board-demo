import type { Metadata } from "next";
import { SquadBoard } from "@/components/league/squad-board";
import { PageHeader } from "@/components/league/ui";
import { LEAGUE } from "@/lib/league";
import { squadReport } from "@/lib/squads";

const report = squadReport();
const title = "Squad rankings";
const description = "Best available lineups and bench depth by recent scoring form.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    url: "https://fantasy-board-demo.vercel.app/squads",
    siteName: "Chicken League",
    type: "website",
  },
  twitter: { card: "summary_large_image", title, description },
};

function shortDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}

export default function SquadsPage() {
  const { recentWeeks, squads } = report;
  const top = Math.max(1, ...squads.map((squad) => squad.score));
  return (
    <>
      <PageHeader title={title} eyebrow={`${LEAGUE.season} · ${squads.length} sampled rosters`}>
        <p className="mt-2 text-slate-600">
          {recentWeeks.length ? `Weeks ${recentWeeks.join(", ")} · Rosters as of ${shortDate(report.seasonAsOf)}.` : "Waiting for player scores."}
          {" "}Best available lineup plus average backup points. Not a projection.
        </p>
      </PageHeader>
      <ol className="yard-lines divide-y divide-white/15 rounded-xl bg-navy text-white">
        {squads.map((row) => (
          <li key={row.id}>
            <a href={`#squad-${row.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 hover:bg-white/5 sm:px-6">
              <span className="font-display text-xl font-bold text-amber-300">#{row.rank}</span>
              <div className="grid items-center gap-2 sm:grid-cols-2">
                <span className="font-display text-xl leading-tight font-bold">{row.name}</span>
                <div className="h-1.5 rounded bg-white/15"><div className="h-full rounded bg-emerald-300" style={{ width: `${Math.max(0, row.score / top * 100)}%` }} /></div>
              </div>
              <b className="font-display text-2xl">{row.score.toFixed(2)}</b>
            </a>
          </li>
        ))}
      </ol>
      <details className="rounded-xl bg-white px-4 py-3 text-sm leading-relaxed ring-1 ring-line">
        <summary className="font-bold text-navy">How the rankings work</summary>
        <p className="mt-2">{report.method} {report.lineupRule}</p>
      </details>
      <SquadBoard report={report} />
    </>
  );
}
