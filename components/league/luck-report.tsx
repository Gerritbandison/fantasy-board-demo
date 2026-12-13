import Link from "next/link";
import { Card, PageHeader, Pill, RankBadge, SectionHeading, TeamAvatar } from "@/components/league/ui";
import { team, teamPath } from "@/lib/league";
import { formatInjuryPoints, type TaggedScore } from "@/lib/injury-luck";
import { formatSigned, formatWl, type MatchupHighlight, type ScheduleResult } from "@/lib/luck";
import { type SeasonLuckReport, type SeasonLuckTeam } from "@/lib/luck-report";
import { assetLabel, COMPLETED, CURRENT, POINTS_THROUGH, possessive, TRADE_SEASON, type Trade } from "@/lib/trades";
import { cn } from "@/lib/utils";

const JUMPS = [
  { href: "#combined", label: "Combined" },
  { href: "#leaderboard", label: "Results" },
  { href: "#schedule", label: "Schedule" },
  { href: "#injuries", label: "Injuries" },
  { href: "#matchups", label: "Matchups" },
  { href: "#trades", label: "Trades" },
  { href: "#draft", label: "Draft" },
];

export function LuckReport({ report }: { report: SeasonLuckReport }) {
  const luckiest = report.teams[0];
  const unluckiest = report.teams.at(-1);
  const maxLuck = Math.max(...report.teams.map((row) => Math.abs(row.luck)), 0.01);
  const maxCombined = Math.max(...report.combined.map((row) => Math.abs(row.combined)), 0.01);
  const bySchedule = [...report.teams].sort((a, b) => b.schedule.delta - a.schedule.delta || a.teamId - b.teamId);
  const swaps = COMPLETED.filter((trade) => trade.season === TRADE_SEASON && trade.playersMoved === 0);

  return (
    <>
      <PageHeader eyebrow={`${report.season} season · through week ${report.throughWeek}`} title="Luck report">
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          Result luck is actual wins minus expected wins through week {report.throughWeek}. Expected wins are the weekly score rank against the other nine teams, with half a win for a tied score.
          {report.inProgress ? ` Week ${report.currentWeek} is in progress and is left out.` : ""}
        </p>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          Schedule luck is those wins minus the average wins the same scores would have on the other schedules. Injury luck, for weeks {report.injuryWeeks.join(", ")} only, is the season average of each rostered player tagged IR, Out, or Doubtful who scored 0. Combined luck adds the z-score of schedule luck to the z-score of injury luck, and fewer injury points is the lucky direction. The sum ranks the two factors. It is not a count of extra wins.
        </p>
        <nav aria-label="Luck report sections" className="mt-4 flex flex-wrap items-center gap-1.5">
          {JUMPS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex h-8 items-center rounded-lg bg-white px-3 text-xs font-semibold text-navy ring-1 ring-line transition-colors hover:bg-surface-subtle hover:ring-line-strong"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </PageHeader>

      {luckiest && unluckiest && (
        <section className="overflow-hidden rounded-2xl bg-navy text-white shadow-[0_6px_20px_rgba(12,25,44,0.16)] ring-1 ring-navy-3 yard-lines">
          <p className="px-5 pt-4 text-[11px] font-bold tracking-[0.14em] text-white/60 uppercase sm:px-6">Result luck · wins minus expected</p>
          <div className="grid lg:grid-cols-2">
            <Extreme row={luckiest} label="Luckiest" tone="hot" />
            <Extreme row={unluckiest} label="Unluckiest" tone="cold" />
          </div>
        </section>
      )}

      <SectionHeading id="combined" title="Combined luck" action="Schedule plus injury" />
      <Card>
        <ol className="divide-y divide-line">
          {report.combined.map((row) => {
            const teamRow = report.teams.find((entry) => entry.teamId === row.teamId);
            if (!teamRow) return null;
            return (
              <li key={row.teamId} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  <RankBadge rank={row.rank} highlight={row.rank === 1 ? "gold" : "plain"} className="mt-0.5" />
                  <TeamAvatar teamId={row.teamId} size="sm" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <Link href={teamPath(row.teamId)} className="min-w-0 truncate text-sm font-semibold text-navy hover:underline sm:text-[15px]">
                        {teamRow.name}
                      </Link>
                      <span
                        className={cn(
                          "shrink-0 font-display text-xl leading-none font-extrabold tabular-nums",
                          row.combined > 0 ? "text-gold-ink" : row.combined < 0 ? "text-sky-700" : "text-slate-500",
                        )}
                      >
                        {formatSigned(row.combined)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                      Schedule {formatSigned(row.scheduleDelta)} wins · Injury {formatInjuryPoints(row.injuryPoints)} pts
                    </p>
                    <LuckBar value={row.combined} max={maxCombined} label={`${teamRow.name} combined luck ${formatSigned(row.combined)}`} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-slate-600">
          Each number is a z-score against the ten teams. Gold is luckier than the league on the two factors together. Blue is unluckier. Injury points are the valued zeros only.
        </p>
      </Card>

      <SectionHeading id="leaderboard" title="Luck leaderboard" action="Wins minus expected" />
      <Card>
        <ol className="divide-y divide-line">
          {report.teams.map((row) => (
            <li key={row.teamId} className="py-3.5 first:pt-0 last:pb-0">
              <div className="flex items-start gap-3">
                <RankBadge rank={row.rank} highlight={row.rank === 1 ? "gold" : "plain"} className="mt-0.5" />
                <TeamAvatar teamId={row.teamId} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link href={teamPath(row.teamId)} className="min-w-0 truncate text-sm font-semibold text-navy hover:underline sm:text-[15px]">
                      {row.name}
                    </Link>
                    <span
                      className={cn(
                        "shrink-0 font-display text-xl leading-none font-extrabold tabular-nums",
                        row.luck > 0 ? "text-gold-ink" : row.luck < 0 ? "text-sky-700" : "text-slate-500",
                      )}
                    >
                      {formatSigned(row.luck)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    {formatWl(row.wins, row.losses, row.ties)} · all-play {formatWl(row.allPlayWins, row.allPlayLosses, row.allPlayTies)} · exp {row.expectedWins.toFixed(2)}
                  </p>
                  <LuckBar value={row.luck} max={maxLuck} label={`${row.name} luck ${formatSigned(row.luck)}`} />
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{row.roast}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-slate-600">
          Gold is a record ahead of the weekly ranks. Blue is a record behind them. The bar is centered on zero.
        </p>
      </Card>

      <SectionHeading id="schedule" title="Schedule luck" action="Softest result first" />
      <Card bodyClassName="px-0 py-0 sm:px-0 sm:py-0">
        <ol className="divide-y divide-line">
          {bySchedule.map((row) => (
            <li key={row.teamId} className="px-4 py-4 sm:px-5">
              <div className="flex items-center gap-2.5">
                <TeamAvatar teamId={row.teamId} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link href={teamPath(row.teamId)} className="block truncate text-sm font-semibold text-navy hover:underline">
                    {row.name}
                  </Link>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {row.pointsAgainst.toFixed(1)} PA · {formatSigned(row.schedule.delta)} wins vs other schedules
                  </p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Mini label="Wins under median" value={String(row.belowMedianWins)} />
                <Mini label="Losses over median" value={String(row.aboveMedianLosses)} />
                <Mini label="Close games" value={formatWl(row.closeWins, row.closeLosses, row.closeTies)} sub="Under 5" />
                <Mini label="Other schedules" value={row.schedule.averageWins.toFixed(2)} sub="Avg wins" />
              </dl>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{scheduleLine(row, report.weeks.length)}</p>
            </li>
          ))}
        </ol>
        <p className="border-t border-line px-4 py-3 text-xs leading-relaxed text-slate-600 sm:px-5">
          A win under the median beat somebody with a score below that week&apos;s middle score. A loss over the median did the opposite. Close games finished by under 5. Another schedule uses that team&apos;s opponents and skips a week they played you, so some records are shorter than {report.weeks.length} games.
        </p>
      </Card>

      <SectionHeading id="injuries" title="Injury luck" action="Fewest points lost" />
      <Card bodyClassName="px-0 py-0 sm:px-0 sm:py-0">
        <ol className="divide-y divide-line">
          {[...report.teams].sort((a, b) => a.injury.rank - b.injury.rank).map((row) => (
            <li key={row.teamId} className="px-4 py-4 sm:px-5">
              <div className="flex items-start gap-3">
                <RankBadge rank={row.injury.rank} highlight={row.injury.rank === 1 ? "gold" : "plain"} className="mt-0.5" />
                <TeamAvatar teamId={row.teamId} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link href={teamPath(row.teamId)} className="min-w-0 truncate text-sm font-semibold text-navy hover:underline">
                      {row.name}
                    </Link>
                    <span className="shrink-0 font-display text-xl leading-none font-extrabold text-navy tabular-nums">{formatInjuryPoints(row.injury.pointsLost)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    {row.injury.games} {row.injury.games === 1 ? "game" : "games"} · {row.injury.starts} {row.injury.starts === 1 ? "start" : "starts"}
                    {row.injury.unvaluedGames > 0 ? ` · ${row.injury.unvaluedGames} not priced` : ""}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{injuryPlayers(row)}</p>
                  {row.injuryLine && <p className="mt-1 text-sm leading-relaxed text-slate-600">{row.injuryLine}</p>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        {report.playedWhileTagged.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-xs leading-relaxed text-slate-600 sm:px-5">
            Scored while tagged, so not charged: {playedLine(report.playedWhileTagged)}. The snapshots do not say whether the injury happened in the game.
          </p>
        )}
        <div className="border-t border-line px-4 py-3 text-xs leading-relaxed text-slate-600 sm:px-5">
          <p>
            A start is an IR, Out, or Doubtful player left in a starting slot. A game is the same tag on any roster spot, including the bench and IR. Bye weeks are skipped. Questionable and suspended players are not counted. The per-game rate is the week 13 roster average, or the current roster average when that player was not on the week 13 snapshot.
          </p>
          <ul className="mt-2 grid gap-1">
            {report.injuryGaps.map((gap) => (
              <li key={gap.weeks}>
                <span className="font-semibold text-navy">{gap.weeks.includes("–") ? "Weeks" : "Week"} {gap.weeks}.</span> {gap.reason}
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <SectionHeading id="matchups" title="Matchup highlights" action={`Weeks 1–${report.throughWeek}`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <HighlightCard title="Heists" action="Lowest winning score" games={report.highlights.heists} emphasize="winner" />
        <HighlightCard title="Robbed" action="Highest losing score" games={report.highlights.robbed} emphasize="loser" />
        <HighlightCard title="Blowouts" action="Largest margin" games={report.highlights.blowouts} emphasize="margin" />
      </div>

      <SectionHeading id="trades" title="Trades" action={String(TRADE_SEASON)} />
      <Card>
        {CURRENT.length === 0 ? (
          <p className="text-sm text-slate-600">No completed player trade is on the {TRADE_SEASON} ledger.</p>
        ) : (
          <ol className="grid gap-3">
            {CURRENT.map((trade) => (
              <TradeRow key={trade.id} trade={trade} />
            ))}
          </ol>
        )}
        {swaps.length > 0 && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase">Draft-pick swaps</p>
            <ul className="mt-2 grid gap-2">
              {swaps.map((trade) => (
                <li key={trade.id} className="text-sm leading-relaxed text-slate-600">
                  <span className="font-semibold text-navy">{trade.weekLabel}.</span>{" "}
                  {trade.sides.map((side) => `${team(side.teamId).name} received ${side.got.map(assetLabel).join(" and ")}`).join(". ")}. No player points to grade.
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-slate-600">
          Who won is the points the received players scored for the new team after the deal. Inside 10 is even. {POINTS_THROUGH}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{report.waivers.reason}</p>
      </Card>

      <SectionHeading id="draft" title="Draft" action="Unavailable" />
      <Card>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">{report.draft.reason}</p>
      </Card>
    </>
  );
}

function Extreme({ row, label, tone }: { row: SeasonLuckTeam; label: string; tone: "hot" | "cold" }) {
  const hot = tone === "hot";
  return (
    <article className={cn("p-5 sm:p-6", hot ? "lg:border-r lg:border-white/10" : "border-t border-white/10 lg:border-t-0")}>
      <h2 className={cn("font-display text-xs font-bold tracking-[0.14em] uppercase", hot ? "text-gold" : "text-sky-300")}>{label}</h2>
      <div className="mt-3 flex items-start justify-between gap-3">
        <Link href={teamPath(row.teamId)} className="flex min-w-0 items-center gap-2.5 rounded-lg">
          <TeamAvatar teamId={row.teamId} size="lg" />
          <span className="min-w-0 font-display text-2xl leading-tight font-extrabold break-words">{row.name}</span>
        </Link>
        <p className={cn("shrink-0 font-display text-4xl leading-none font-extrabold tabular-nums sm:text-5xl", hot ? "text-gold" : "text-sky-300")}>
          {formatSigned(row.luck)}
        </p>
      </div>
      <p className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
        <span className="rounded-md bg-white/10 px-2 py-1 tabular-nums">{formatWl(row.wins, row.losses, row.ties)}</span>
        <span className="rounded-md bg-white/10 px-2 py-1 tabular-nums">Exp {row.expectedWins.toFixed(2)}</span>
        <span className="rounded-md bg-white/10 px-2 py-1 tabular-nums">All-play {formatWl(row.allPlayWins, row.allPlayLosses, row.allPlayTies)}</span>
      </p>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75">{row.roast}</p>
      {row.injuryLine && <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75">{row.injuryLine}</p>}
    </article>
  );
}

function LuckBar({ value, max, label }: { value: number; max: number; label: string }) {
  const width = max > 0 ? (Math.abs(value) / max) * 50 : 0;
  return (
    <span className="relative mt-2 block h-2.5 rounded-full bg-surface-muted ring-1 ring-line/70 ring-inset" role="img" aria-label={label}>
      <span className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
      {width > 0 && (
        <span
          className={cn("absolute inset-y-0 rounded-full", value > 0 ? "left-1/2 bg-gold" : "right-1/2 bg-sky-500")}
          style={{ width: `${width}%` }}
        />
      )}
    </span>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-subtle px-2.5 py-2 ring-1 ring-line/80">
      <dt className="text-[10px] leading-tight font-bold tracking-[0.08em] text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 font-display text-lg leading-tight font-bold text-navy tabular-nums">{value}</dd>
      {sub && <dd className="text-[11px] text-slate-500">{sub}</dd>}
    </div>
  );
}

function injuryPlayers(row: SeasonLuckTeam) {
  const priced = row.injury.players.filter((player) => player.points > 0).slice(0, 3);
  const unvalued = row.injury.players.filter((player) => player.unvaluedGames > 0).map((player) => player.name);
  const bits = priced.map(
    (player) => `${player.name} ${formatInjuryPoints(player.points)} (${player.statuses.join("/")}, ${player.weeks.map((week) => `W${week}`).join(" ")})`,
  );
  if (unvalued.length) bits.push(`No rate: ${unvalued.join(", ")}`);
  return bits.join(" · ") || "No tagged zero on the weeks with scores.";
}

function playedLine(rows: TaggedScore[]) {
  return rows
    .map((row) => `${team(row.teamId).name}, ${row.name}, week ${row.week}, ${row.score.toFixed(2)} while ${row.status}`)
    .join(". ");
}

function scheduleLine(row: SeasonLuckTeam, weeks: number) {
  const best = row.schedule.best;
  const worst = row.schedule.worst;
  if (!best) return "No other schedule to replay.";
  if (!worst || worst.teamId === best.teamId) {
    return `On ${possessive(team(best.teamId).name)} schedule: ${played(best, weeks)}.`;
  }
  return `Best ${played(best, weeks)} on ${possessive(team(best.teamId).name)} schedule. Worst ${played(worst, weeks)} on ${possessive(team(worst.teamId).name)} schedule.`;
}

function played(row: ScheduleResult, weeks: number) {
  const record = formatWl(row.wins, row.losses, row.ties);
  return row.games === weeks ? record : `${record} in ${row.games}`;
}

function HighlightCard({
  title,
  action,
  games,
  emphasize,
}: {
  title: string;
  action: string;
  games: MatchupHighlight[];
  emphasize: "winner" | "loser" | "margin";
}) {
  return (
    <Card title={title} action={action}>
      <ol className="divide-y divide-line">
        {games.slice(0, 4).map((game) => (
          <li key={`${game.week}-${game.winnerId}-${game.loserId}`} className="py-2.5 first:pt-0 last:pb-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Week {game.week}</p>
            <ScoreSide teamId={game.winnerId} score={game.winnerScore} strong={emphasize !== "loser"} />
            <ScoreSide teamId={game.loserId} score={game.loserScore} strong={emphasize === "loser"} />
            <p className="mt-1 text-xs text-slate-500 tabular-nums">Margin {game.margin.toFixed(2)}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function ScoreSide({ teamId, score, strong }: { teamId: number; score: number; strong: boolean }) {
  return (
    <p className="mt-1 flex items-center gap-2">
      <TeamAvatar teamId={teamId} size="xs" />
      <Link href={teamPath(teamId)} className={cn("min-w-0 flex-1 truncate text-sm hover:underline", strong ? "font-semibold text-navy" : "text-slate-600")}>
        {team(teamId).name}
      </Link>
      <span className={cn("font-display text-base font-bold tabular-nums", strong ? "text-navy" : "text-slate-500")}>{score.toFixed(2)}</span>
    </p>
  );
}

function TradeRow({ trade }: { trade: Trade }) {
  const call = tradeCall(trade);
  return (
    <li className="rounded-xl bg-surface-subtle p-3 ring-1 ring-line/90">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase">{trade.weekLabel}</p>
        <Pill tone={call.tone}>{call.text}</Pill>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {trade.sides.map((side) => (
          <div key={side.teamId} className="min-w-0">
            <Link href={teamPath(side.teamId)} className="text-sm font-semibold text-navy hover:underline">
              {team(side.teamId).name}
            </Link>
            <p className="text-sm leading-snug text-slate-600">{side.got.map(assetLabel).join(", ") || "No players listed"}</p>
            <p className="mt-0.5 font-display text-sm font-bold text-navy tabular-nums">{side.points == null ? "—" : `${side.points.toFixed(1)} pts`}</p>
          </div>
        ))}
      </div>
    </li>
  );
}

function tradeCall(trade: Trade): { text: string; tone: "turf" | "slate" } {
  if (trade.edge) return { text: `${team(trade.edge.teamId).abbrev} by ${trade.edge.points.toFixed(1)}`, tone: "turf" };
  if (trade.sides.every((side) => side.points != null)) return { text: "Even", tone: "slate" };
  return { text: "Not graded", tone: "slate" };
}
