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
  return (
    <>
      <PageHeader title={title} eyebrow={`${LEAGUE.season} · ${squads.length} rosters`}>
        <p className="mt-2 text-slate-600">
          {recentWeeks.length ? `Weeks ${recentWeeks.join(", ")} · Rosters as of ${shortDate(report.seasonAsOf)}.` : "Waiting for player scores."}
        </p>
      </PageHeader>
      <SquadBoard report={report} />
      <details className="rounded-xl bg-white px-4 py-3 text-sm leading-relaxed ring-1 ring-line">
        <summary className="font-bold text-navy">How the rankings work</summary>
        <p className="mt-2">{report.method} {report.lineupRule}</p>
      </details>
    </>
  );
}
