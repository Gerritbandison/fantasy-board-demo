import type { Metadata } from "next";
import { MovesFeed } from "@/components/league/MovesFeed";
import { Card, PageHeader } from "@/components/league/ui";
import { STANDINGS, TEAMS } from "@/lib/league";
import { transactionFeed } from "@/lib/transactions";

export const metadata: Metadata = {
  title: "Waivers & adds",
  description: "League-wide waivers, adds, and drops, newest first, filterable by team and transaction type.",
};

export default function MovesPage() {
  const feed = transactionFeed(TEAMS.flatMap((entry) => entry.moves.map((move) => ({ ...move, teamId: entry.id }))));
  const teams = STANDINGS.map((t) => ({ id: t.id, name: t.name, abbrev: t.abbrev, color: t.color }));

  return (
    <>
      <PageHeader eyebrow={`${feed.length} recent moves`} title="Waivers & adds" />
      {feed.length === 0 ? (
        <Card title="Nothing posted">
          <p className="text-sm text-slate-600">No waivers or adds are in the file yet.</p>
        </Card>
      ) : (
        <MovesFeed moves={feed} teams={teams} />
      )}
    </>
  );
}
