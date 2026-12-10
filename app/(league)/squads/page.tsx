import type { Metadata } from "next";
import Link from "next/link";
import { SquadBoard } from "@/components/league/squad-board";
import { PageHeader } from "@/components/league/ui";
import { LEAGUE } from "@/lib/league";
import { squadReport } from "@/lib/squads";

const report = squadReport();
const title = "Who's got the best squad";
const description =
  "Bibi's Boys, Jahmyr I Go Again, Dimes McSorley, Chewy's Warriors, and Easy Peasy Lemon Squeezy, ranked on real lineup points per game going into Week 14. No odds.";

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

const namedOrder = [1, 2, 8, 3, 5];

export default function SquadsPage() {
  const named = namedOrder.flatMap((id) => {
    const squad = report.squads.find((row) => row.id === id);
    return squad ? [squad] : [];
  });

  return (
    <>
      <PageHeader
        eyebrow={`${LEAGUE.season} season · Week ${LEAGUE.week}`}
        title="Who's got the best squad"
        action={
          <Link
            href="/scenarios"
            className="inline-flex h-9 items-center rounded-lg bg-white px-3.5 text-xs font-bold tracking-wide text-navy uppercase ring-1 ring-line transition-colors hover:bg-surface-subtle"
          >
            Scenarios →
          </Link>
        }
      >
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          {named.map((squad) => `${squad.name} (${squad.record})`).join(", ")}. Ranked on points those rosters have already scored. No odds and no win percentages.
        </p>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-navy">{report.method}</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{report.lineupRule}</p>
        <p className="mt-2 text-xs font-medium text-slate-500">
          Season totals from the {shortDate(report.seasonAsOf)} roster pull. Weeks {report.recentWeeks[0]}–{report.recentWeeks[report.recentWeeks.length - 1]} from the {shortDate(report.recentAsOf)} matchup pull. Week {LEAGUE.week} had not started.
        </p>
      </PageHeader>
      <SquadBoard report={report} />
    </>
  );
}
