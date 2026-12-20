import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LegacyTeamHash, TeamSectionNav } from "@/components/league/TeamTabs";
import { TeamAvatar } from "@/components/league/ui";
import { formatRecord, getTeam, ordinal, STANDINGS } from "@/lib/league";

export function generateStaticParams() {
  return STANDINGS.map((t) => ({ id: String(t.id) }));
}

export async function generateMetadata({ params }: LayoutProps<"/teams/[id]">): Promise<Metadata> {
  const t = getTeam(Number((await params).id));
  if (!t) return {};
  return {
    title: t.name,
    description: `${t.name}: ${formatRecord(t)}, ${ordinal(t.rank)} in Chicken. Schedule, roster, moves, trades, head-to-head records, and franchise history.`,
  };
}

export default async function TeamLayout({ children, params }: LayoutProps<"/teams/[id]">) {
  const t = getTeam(Number((await params).id));
  if (!t) notFound();
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <LegacyTeamHash id={t.id} />

      <Link href="/teams" className="w-fit text-sm font-semibold text-turf hover:underline">← Teams</Link>
      <header className="flex items-center gap-4">
        <TeamAvatar teamId={t.id} size="lg" />
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-none font-extrabold text-navy sm:text-4xl">{t.name}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {[`#${t.seed}`, formatRecord(t), t.owner].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>
      <TeamSectionNav id={t.id} />
      {children}
    </div>
  );
}
