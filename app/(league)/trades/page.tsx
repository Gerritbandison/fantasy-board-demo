import type { Metadata } from "next";
import { AllTimeTradeSuperlatives, TradeSeasons, TradeSuperlatives, ValuesCredit, VerdictKey } from "@/components/league/trades";
import { MoreStats, PageHeader } from "@/components/league/ui";
import {
  COMPLETED,
  CURRENT,
  POINTS_THROUGH,
  SEASONS_LABEL,
  TRADE_SEASON,
} from "@/lib/trades";

export const metadata: Metadata = {
  title: "Trades",
  description: `Chicken league trades, ${SEASONS_LABEL}: every player trade by season, ${TRADE_SEASON} judged on long-term value, earlier seasons on points, plus all-time trade superlatives.`,
};

export default function TradesPage() {
  return (
    <>
      <PageHeader eyebrow={SEASONS_LABEL} title="Trades">
        <p className="mt-2 text-sm text-slate-600">{CURRENT.length} player trades in {TRADE_SEASON} · {POINTS_THROUGH}</p>
      </PageHeader>
      <TradeSeasons trades={COMPLETED} />
      <MoreStats title={`${TRADE_SEASON} highlights`}><TradeSuperlatives /></MoreStats>
      <MoreStats title="All-time trade records"><AllTimeTradeSuperlatives /></MoreStats>
      <MoreStats title="How trades are graded">
        <VerdictKey />
        <ValuesCredit />
      </MoreStats>
    </>
  );
}
