import type { Metadata } from "next";
import { LuckReport } from "@/components/league/luck-report";
import { seasonLuckReport } from "@/lib/luck-report";

export const metadata: Metadata = {
  title: "Luck report",
  description:
    "Chicken league luck through the last final week: a judgment on the draft, keepers, injuries, bad starts, and the schedule.",
};

export default function LuckPage() {
  return <LuckReport report={seasonLuckReport()} />;
}
