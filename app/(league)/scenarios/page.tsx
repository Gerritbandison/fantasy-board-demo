import type { Metadata } from "next";
import Link from "next/link";
import { ScenarioGrid } from "@/components/league/scenario-grid";
import { ProvisionalNote } from "@/components/league/ProvisionalNote";
import { PageHeader } from "@/components/league/ui";
import { scenarioSheet } from "@/lib/scenario-sim";
import { scenarioDescription, scenarioSetup } from "@/lib/scenarios";

const setup = scenarioSetup();
const description = scenarioDescription(setup);
const title = `Week ${setup.scenarioWeek} playoff scenarios`;
const sheet = scenarioSheet(setup);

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
          The top {setup.playoffSpots} make it. Rank is wins, then points for. Two Week {setup.scenarioWeek} games decide the last spots. The other games only move seeds.
        </p>
        {setup.statusLabel ? (
          <div className="mt-3">
            <ProvisionalNote />
          </div>
        ) : null}
      </PageHeader>
      {sheet ? <ScenarioGrid setup={setup} sheet={sheet} /> : null}
    </>
  );
}
