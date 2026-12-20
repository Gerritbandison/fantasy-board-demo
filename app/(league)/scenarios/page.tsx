import { redirect } from "next/navigation";
import { LEAGUE } from "@/lib/league";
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
  if (LEAGUE.roundLabel) redirect("/playoffs");
  const board = plainScenarios(setup);
  return (
    <>
      <PageHeader
        eyebrow={`${setup.season} season · Week ${setup.scenarioWeek}`}
        title="Playoff scenarios"
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/squads"
              className="inline-flex h-9 items-center rounded-lg bg-navy px-3.5 text-xs font-bold tracking-wide text-white uppercase transition-colors hover:bg-navy-2"
            >
              Squads →
            </Link>
            <Link
              href="/playoffs"
              className="inline-flex h-9 items-center rounded-lg bg-white px-3.5 text-xs font-bold tracking-wide text-navy uppercase ring-1 ring-line transition-colors hover:bg-surface-subtle"
            >
              Playoff bracket →
            </Link>
          </div>
        }
      >
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          {setup.games.length === 0
            ? `The regular season is over. Four teams are in. Week ${setup.scenarioWeek} is the first playoff round. Most wins got in. If two teams finished with the same number of wins, the one that scored more points took the spot. `
            : "Last week of the regular season. Four teams make the playoffs. Most wins gets in. If two teams finish with the same number of wins, the one that scored more points takes the spot. "}
          <Link href="/squads" className="font-semibold whitespace-nowrap text-navy underline decoration-gold decoration-2 underline-offset-4">
            Who&apos;s got the best squad
          </Link>{" "}
          ranks five of these rosters on recent form.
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
