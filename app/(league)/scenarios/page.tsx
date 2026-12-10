import type { Metadata } from "next";
import Link from "next/link";
import { ScenarioBoard } from "@/components/league/scenario-grid";
import { ProvisionalNote } from "@/components/league/ProvisionalNote";
import { PageHeader } from "@/components/league/ui";
import { plainScenarios } from "@/lib/scenario-sim";
import { scenarioDescription, scenarioSetup } from "@/lib/scenarios";

const setup = scenarioSetup();
const description = scenarioDescription(setup);
const title = `Week ${setup.scenarioWeek} playoff scenarios`;
const board = plainScenarios(setup);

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

export default function ScenariosPage() {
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
          Last week of the regular season. Four teams make the playoffs. Most wins gets in. If two teams finish with the same number of wins, the one that scored more points takes the spot.
        </p>
        {setup.statusLabel ? (
          <div className="mt-3">
            <ProvisionalNote />
          </div>
        ) : null}
      </PageHeader>
      <ScenarioBoard setup={setup} board={board} />
    </>
  );
}
