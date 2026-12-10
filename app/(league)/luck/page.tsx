import type { Metadata } from "next";
import { LuckReport } from "@/components/league/luck-report";
import { seasonLuckReport } from "@/lib/luck-report";

export const metadata: Metadata = {
  title: "Luck report",
  description:
    "Chicken league luck through the last final week: actual wins against expected wins from the weekly score rank, all-play, schedule, matchup heists, and 2026 trades.",
};

export default function LuckPage() {
  return <LuckReport report={seasonLuckReport()} />;
}
