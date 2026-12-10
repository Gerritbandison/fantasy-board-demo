import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProvisionalNote } from "@/components/league/ProvisionalNote";
import { ScenarioBoard } from "@/components/league/scenario-board";
import { PageHeader } from "@/components/league/ui";
import { decodePicks } from "@/lib/scenario-sim";
import { scenarioDescription, scenarioSetup } from "@/lib/scenarios";

const setup = scenarioSetup();
const description = scenarioDescription(setup);
const title = `Week ${setup.scenarioWeek} playoff scenarios`;

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    url: "https://fantasy-board-demo.vercel.app/scenarios",
    siteName: "Chicken League",
    type: "website",
  },
  twitter: { card: "summary_large_image", title, description },
};

export default function ScenariosPage({ searchParams }: { searchParams: Promise<{ p?: string | string[] }> }) {
  return (
    <>
      <PageHeader
        eyebrow={`${setup.season} season · Week ${setup.scenarioWeek}`}
        title="Playoff scenarios"
        action={
          <Link
            href="/playoffs"
            className="inline-flex h-9 items-center rounded-lg bg-white px-3.5 text-xs font-bold tracking-wide text-navy uppercase ring-1 ring-line transition-colors hover:bg-surface-subtle"
          >
            Simulator →
          </Link>
        }
      >
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          The top {setup.playoffSpots} make it. Rank is wins, then points for. Pick a winner in each Week {setup.scenarioWeek} game, or leave it projected. The table recomputes in the browser from the league file.
        </p>
        {setup.statusLabel ? (
          <div className="mt-3">
            <ProvisionalNote />
          </div>
        ) : null}
      </PageHeader>
      <Suspense
        fallback={
          <div className="rounded-2xl bg-white px-4 py-8 text-sm text-slate-600 ring-1 ring-line">Loading the Week {setup.scenarioWeek} bracket.</div>
        }
      >
        <ScenarioFromUrl searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ScenarioFromUrl({ searchParams }: { searchParams: Promise<{ p?: string | string[] }> }) {
  const query = await searchParams;
  const raw = Array.isArray(query.p) ? query.p[0] : (query.p ?? null);
  return <ScenarioBoard setup={setup} initialPicks={decodePicks(setup, raw)} />;
}
