import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  formatPoints,
  formatRecord,
  isFlagged,
  LEAGUE,
  ordinal,
  team,
  teamPath,
  WEEKS_PLAYED,
  type Matchup,
  type Player,
  type Team,
} from "@/lib/league";
import { canonicalSlot, STARTER_SLOTS, sumDefined } from "@/lib/roster-board";
import { recordBookLabel } from "@/lib/week-state";
import { buildPreview } from "@/lib/preview";
import { allPlay, CLOSE_GAME_MARGIN, closeGameRecord, pfRank, powerRank, schedule, teamStats } from "@/lib/stats";
import { ByeChip, ScoreReadout, SlotChip, StateBadge, StatusChip } from "./bits";
import { MatchupSeries } from "./h2h";
import { PlayerHeadshot } from "./PlayerHeadshot";
import { PlayoffSeriesNote } from "./playoff-h2h";
import { Card, MoreStats, TeamAvatar } from "./ui";
import { ScoreTrail, TrailLegend } from "./trail";
import { TvModeButton } from "./TvModeButton";

export function MatchupBoard({ matchup }: { matchup: Matchup }) {
  const L = team(matchup.left.teamId);
  const R = team(matchup.right.teamId);
  const preview = buildPreview(matchup);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Link href="/matchups" className="py-2 text-sm font-bold text-turf hover:underline">← Scores</Link>
        <TvModeButton />
      </div>
      <h1 className="sr-only">{L.name} vs {R.name}</h1>
      <Scorecard matchup={matchup} L={L} R={R} story={preview.story[0]} />
      <Card title="Starting lineups" action="Weekly points · projection" bodyClassName="p-0 sm:p-0">
        <Lineups L={L} R={R} />
      </Card>
      <MoreStats title="Bench & IR">
        <div className="grid gap-5 md:grid-cols-2">
          {[L, R].map((t) => (
            <Card key={t.id} title={t.name}><BenchList players={[...t.roster.bench, ...t.roster.ir]} /></Card>
          ))}
        </div>
      </MoreStats>
      <MoreStats title="Matchup stats & history">
        {preview.stakes.map((line) => <p key={line} className="text-sm text-slate-600">{line}</p>)}
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <TaleOfTheTape L={L} R={R} matchup={matchup} />
          <div className="grid gap-5">
            <MatchupSeries leftId={L.id} rightId={R.id} />
            <Card title="Weekly scoring">
              <TrailLegend focus={L} compare={R} />
              <ScoreTrail focus={L} compare={R} focusProj={matchup.left.projected} compareProj={matchup.right.projected} />
            </Card>
          </div>
        </div>
      </MoreStats>
    </>
  );
}

function Scorecard({ matchup, L, R, story }: { matchup: Matchup; L: Team; R: Team; story: string }) {
  const live = matchup.state !== "projected";
  const lShow = live ? matchup.left.points : matchup.left.projected;
  const rShow = live ? matchup.right.points : matchup.right.projected;
  const comparable = lShow != null && rShow != null;
  const share = comparable && lShow >= 0 && rShow >= 0 && lShow + rShow > 0 ? (lShow / (lShow + rShow)) * 100 : null;
  const stateLabel = matchup.state === "final" ? "Final" : matchup.state === "live" ? "In progress" : "Projected";

  return (
    <section
      className="overflow-hidden rounded-xl bg-navy text-white"
      aria-label={`${stateLabel} score`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-white/80 sm:px-6">
        <span className="font-display tracking-[0.1em] uppercase">{LEAGUE.roundLabel ?? `Week ${matchup.week}`}</span>
        <StateBadge state={matchup.state} onDark />
      </div>

      {/* Mobile stacked scoreboard for clean full-width team names */}
      <div className="divide-y divide-white/10 px-4 py-2 lg:hidden">
        <MobileScoreRow
          t={L}
          side={matchup.left}
          state={matchup.state}
          leading={comparable && lShow > rShow}
          tied={lShow === rShow}
          home={matchup.homeId === L.id}
        />
        <MobileScoreRow
          t={R}
          side={matchup.right}
          state={matchup.state}
          leading={comparable && rShow > lShow}
          tied={lShow === rShow}
          home={matchup.homeId === R.id}
        />
      </div>

      {/* Desktop head-to-head arena banner */}
      <div className="hidden grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 px-6 pt-5 pb-2 lg:grid">
        <DesktopScoreSide
          t={L}
          side={matchup.left}
          state={matchup.state}
          leading={comparable && lShow > rShow}
          tied={lShow === rShow}
          home={matchup.homeId === L.id}
        />
        <div className="flex flex-col items-center gap-1">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/10 font-display text-xs font-bold tracking-widest text-white/80 uppercase ring-1 ring-white/15">
            VS
          </span>
        </div>
        <DesktopScoreSide
          t={R}
          side={matchup.right}
          state={matchup.state}
          leading={comparable && rShow > lShow}
          tied={lShow === rShow}
          home={matchup.homeId === R.id}
          align="right"
        />
      </div>

      <div className="px-4 pt-3 pb-4 sm:px-6 sm:pb-5">
        {share != null && <div
          className="flex h-2.5 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10 ring-inset"
          role="img"
          aria-label={
            live
              ? `Score so far: ${share.toFixed(0)}% to ${(100 - share).toFixed(0)}%`
              : `Projected share: ${share.toFixed(0)}% to ${(100 - share).toFixed(0)}%`
          }
        >
          <span style={{ width: `${share}%`, background: L.color }} />
          <span className="w-0.5 bg-navy" />
          <span className="flex-1" style={{ background: R.color }} />
        </div>}
        <p className="mt-2.5 text-center text-sm text-white/90">{story}</p>
        <PlayoffSeriesNote leftId={L.id} rightId={R.id} onDark className="mt-2.5" />
      </div>
    </section>
  );
}

function MobileScoreRow({
  t,
  side,
  state,
  leading,
  tied,
  home,
}: {
  t: Team;
  side: Matchup["left"];
  state: Matchup["state"];
  leading: boolean;
  tied: boolean;
  home: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <TeamAvatar teamId={t.id} size="md" className="ring-2 ring-white/15" />
      <div className="min-w-0 flex-1">
        <Link href={teamPath(t.id)} className="block text-[15px] leading-tight font-semibold break-words text-white hover:underline">
          {t.name}
        </Link>
        <p className="mt-0.5 text-xs text-white/75">
          {formatRecord(t)} · {ordinal(t.rank)} · {home ? "Home" : "Away"}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={cn("font-display text-4xl leading-none font-extrabold tabular-nums", leading && state !== "projected" ? "text-emerald-300" : tied || leading ? "text-white" : "text-white/75")}>
          <ScoreReadout side={side} state={state} bracketClassName="text-white/70" />
        </p>
      </div>
    </div>
  );
}

function DesktopScoreSide({
  t,
  side,
  state,
  leading,
  tied,
  home,
  align = "left",
}: {
  t: Team;
  side: Matchup["left"];
  state: Matchup["state"];
  leading: boolean;
  tied: boolean;
  home: boolean;
  align?: "left" | "right";
}) {
  return (
    <div className={cn("flex min-w-0 items-center justify-between gap-4", align === "right" && "flex-row-reverse")}>
      <div className={cn("flex min-w-0 items-center gap-3.5", align === "right" && "flex-row-reverse text-right")}>
        <TeamAvatar teamId={t.id} size="lg" className="ring-2 ring-white/20" />
        <div className="min-w-0">
          <Link href={teamPath(t.id)} className="block font-display text-xl leading-tight font-bold break-words text-white hover:underline lg:text-2xl">
            {t.name}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-white/75">
            <span>
              {formatRecord(t)} · {ordinal(t.rank)} · {home ? "Home" : "Away"}
            </span>
          </p>
        </div>
      </div>
      <p className={cn("shrink-0 font-display text-5xl leading-none font-extrabold tabular-nums lg:text-6xl", leading && state !== "projected" ? "text-emerald-300" : tied || leading ? "text-white" : "text-white/75")}>
        <ScoreReadout side={side} state={state} bracketClassName="text-white/75" />
      </p>
    </div>
  );
}

function TaleOfTheTape({ L, R, matchup }: { L: Team; R: Team; matchup: Matchup }) {
  const ls = teamStats(L);
  const rs = teamStats(R);
  const la = allPlay(L.id);
  const ra = allPlay(R.id);
  const lc = closeGameRecord(L.id);
  const rc = closeGameRecord(R.id);
  type Row = { label: string; l: number | string; r: number | string; fmt?: (v: number) => string; better?: "high" | "low" };
  const rank = (v: number) => `#${v}`;
  const rows: Row[] = [
    ...(matchup.left.projected != null && matchup.right.projected != null
      ? [{ label: `Week ${matchup.week} projection`, l: matchup.left.projected, r: matchup.right.projected, better: "high" as const }]
      : []),
    { label: "Record", l: formatRecord(L), r: formatRecord(R) },
    { label: "Points for", l: L.pointsFor, r: R.pointsFor, better: "high" },
    { label: "Points-for rank", l: pfRank(L.id), r: pfRank(R.id), fmt: rank, better: "low" },
    { label: "Power rank", l: powerRank(L.id), r: powerRank(R.id), fmt: rank, better: "low" },
    { label: "All-play record", l: `${la.wins}-${la.losses}`, r: `${ra.wins}-${ra.losses}` },
    { label: "Avg per week", l: ls.avg, r: rs.avg, better: "high" },
    { label: "Last 3 weeks avg", l: ls.last3, r: rs.last3, better: "high" },
    { label: "Best week", l: ls.high.pf, r: rs.high.pf, better: "high" },
    { label: "Worst week", l: ls.low.pf, r: rs.low.pf, better: "high" },
    { label: "Weekly swing (±)", l: ls.stdDev, r: rs.stdDev },
    { label: "Points against", l: L.pointsAgainst, r: R.pointsAgainst },
    { label: "Opponents' avg", l: schedule(L.id).oppAvg, r: schedule(R.id).oppAvg },
    { label: `Games decided by <${CLOSE_GAME_MARGIN}`, l: `${lc.wins}-${lc.losses}`, r: `${rc.wins}-${rc.losses}` },
    { label: "Titles (2020–25)", l: L.history.titles, r: R.history.titles, fmt: String },
  ];
  const show = (r: Row, v: number | string) => (typeof v === "number" ? (r.fmt ? r.fmt(v) : v.toFixed(1)) : v);
  const winner = (r: Row) => {
    if (!r.better || typeof r.l !== "number" || typeof r.r !== "number" || r.l === r.r) return null;
    return (r.better === "high") === r.l > r.r ? "l" : "r";
  };

  return (
    <Card title="Tale of the tape" action={recordBookLabel(WEEKS_PLAYED)} bodyClassName="p-0 sm:p-0">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-subtle px-4 py-2.5 text-xs font-bold text-navy uppercase sm:px-5">
        <span className="flex items-center gap-2">
          <TeamAvatar teamId={L.id} size="xs" />
          <span>{L.abbrev}</span>
        </span>
        <span className="text-[11px] font-semibold tracking-wider text-slate-500">Metric</span>
        <span className="flex items-center gap-2">
          <span>{R.abbrev}</span>
          <TeamAvatar teamId={R.id} size="xs" />
        </span>
      </div>
      <dl className="divide-y divide-line px-4 sm:px-5">
        {rows.map((r) => {
          const w = winner(r);
          return (
            <div key={r.label} className="grid grid-cols-[5rem_minmax(0,1fr)_5rem] items-center gap-2 py-2.5">
              <dd
                className={cn(
                  "justify-self-start font-display text-lg leading-none font-bold tabular-nums",
                  w === "l" ? "rounded-md bg-turf-light px-1.5 py-0.5 text-turf-dark" : w === "r" ? "text-slate-500" : "text-navy",
                )}
              >
                {show(r, r.l)}
              </dd>
              <dt className="text-center text-xs font-semibold text-slate-600">{r.label}</dt>
              <dd
                className={cn(
                  "justify-self-end text-right font-display text-lg leading-none font-bold tabular-nums",
                  w === "r" ? "rounded-md bg-turf-light px-1.5 py-0.5 text-turf-dark" : w === "l" ? "text-slate-500" : "text-navy",
                )}
              >
                {show(r, r.r)}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="border-t border-line bg-surface-subtle/60 px-4 py-2.5 text-xs text-slate-600 sm:px-5">
        Highlighted badges mark the stronger side where higher or lower is clearly better. All-play: record if you played every team every week.
      </p>
    </Card>
  );
}

function Lineups({ L, R }: { L: Team; R: Team }) {
  const left = [...L.roster.starters];
  const right = [...R.roster.starters];
  const take = (players: Player[], slot: string) => {
    const index = players.findIndex((p) => canonicalSlot(p.slot) === slot);
    return index < 0 ? undefined : players.splice(index, 1)[0];
  };
  const lScoreTotal = sumDefined(L.roster.starters.map((p) => p?.score));
  const rScoreTotal = sumDefined(R.roster.starters.map((p) => p?.score));
  const lProjTotal = sumDefined(L.roster.starters.map((p) => p?.projection));
  const rProjTotal = sumDefined(R.roster.starters.map((p) => p?.projection));
  const showTotals = lScoreTotal != null || rScoreTotal != null || lProjTotal != null || rProjTotal != null;

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2 border-b border-line bg-surface-subtle px-4 py-2.5 text-xs font-bold tracking-wider text-slate-600 uppercase sm:px-5">
        <span className="flex min-w-0 items-center gap-2 wrap-anywhere text-navy">
          <TeamAvatar teamId={L.id} size="xs" />
          <span className="wrap-anywhere">{L.name}</span>
        </span>
        <span className="text-center">Slot</span>
        <span className="flex min-w-0 items-center justify-end gap-2 wrap-anywhere text-right text-navy">
          <span className="wrap-anywhere">{R.name}</span>
          <TeamAvatar teamId={R.id} size="xs" />
        </span>
      </div>
      <ol className="divide-y divide-line">
        {STARTER_SLOTS.map((slot, i) => {
          const mine = take(left, slot);
          const theirs = take(right, slot);
          return (
            <li
              key={i}
              className="grid min-h-15 grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2 px-4 py-2.5 transition-colors hover:bg-surface-subtle/50 sm:px-5"
            >
              <PlayerCell player={mine} />
              <SlotChip slot={slot} className="justify-self-center" />
              <PlayerCell player={theirs} align="right" />
            </li>
          );
        })}
      </ol>
      {showTotals && (
        <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)] items-center gap-2 border-t border-line bg-surface-subtle px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">{L.abbrev} total</span>
            <span className="font-display text-xl font-bold text-navy tabular-nums">
              {lScoreTotal != null ? formatPoints(lScoreTotal) : "—"}
              {lProjTotal != null && <span className="ml-1.5 font-sans text-xs font-semibold text-slate-500">proj {lProjTotal.toFixed(1)}</span>}
            </span>
          </div>
          <span className="text-center font-display text-xs font-bold tracking-wider text-slate-500 uppercase">Sum</span>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-display text-xl font-bold text-navy tabular-nums">
              {rScoreTotal != null ? formatPoints(rScoreTotal) : "—"}
              {rProjTotal != null && <span className="ml-1.5 font-sans text-xs font-semibold text-slate-500">proj {rProjTotal.toFixed(1)}</span>}
            </span>
            <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">{R.abbrev} total</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function PlayerCell({ player, align = "left" }: { player?: Player; align?: "left" | "right" }) {
  if (!player) return <span className={cn("text-sm text-slate-400", align === "right" && "text-right")}>Empty</span>;
  const hasNums = player.score != null || player.projection != null;
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center justify-between gap-2", align === "right" && "flex-row-reverse")}>
      <div className={cn("flex min-w-0 items-center gap-2.5", align === "right" && "flex-row-reverse text-right")}>
        <span className="hidden sm:block"><PlayerHeadshot id={player.playerId} name={player.name} size="sm" /></span>
        <div className="min-w-0">
          <p className="text-sm leading-tight font-semibold break-words text-navy sm:text-[15px]">{player.name}</p>
          {(player.nflTeam || isFlagged(player) || player.onBye) && (
            <p className={cn("mt-0.5 flex flex-wrap items-center gap-1 text-xs text-slate-600", align === "right" && "justify-end")}>
              {player.nflTeam && (
                <span>
                  {player.slot === "FLEX" ? `${player.position} · ` : ""}
                  {player.nflTeam}
                </span>
              )}
              <StatusChip status={player.status} />
              <ByeChip onBye={player.onBye} />
            </p>
          )}
        </div>
      </div>
      {hasNums && (
        <div className={cn("shrink-0 tabular-nums", align === "right" ? "text-left" : "text-right")}>
          <p className={cn("font-display text-base leading-none font-bold", (player.score ?? 0) > 0 ? "text-navy" : "text-slate-500")}>
            {player.score != null ? formatPoints(player.score) : "—"}
          </p>
          {player.projection != null && <p className="mt-0.5 text-[11px] font-medium text-slate-500">{player.projection.toFixed(1)}</p>}
        </div>
      )}
    </div>
  );
}

export function BenchList({ players }: { players: Player[] }) {
  if (players.length === 0) return <p className="py-3 text-center text-sm text-slate-600">Nobody on the bench.</p>;
  return (
    <ul className="divide-y divide-line">
      {players.map((p) => (
        <li key={p.name} className="flex min-h-12 items-center gap-2.5 py-2 first:pt-0 last:pb-0">
          <SlotChip slot={p.slot === "Bench" ? p.position : p.slot} className={p.slot === "Bench" ? "opacity-85" : undefined} />
          <PlayerHeadshot id={p.playerId} name={p.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-tight font-semibold break-words text-navy">{p.name}</p>
            {p.nflTeam && <p className="text-xs text-slate-600">{p.nflTeam}</p>}
          </div>
          <StatusChip status={p.status} />
          <ByeChip onBye={p.onBye} />
          {(p.score != null || p.projection != null) && (
            <div className="shrink-0 text-right tabular-nums">
              <p className={cn("font-display text-sm leading-none font-bold", (p.score ?? 0) > 0 ? "text-navy" : "text-slate-500")}>
                {p.score != null ? formatPoints(p.score) : "—"}
              </p>
              {p.projection != null && <p className="text-[11px] text-slate-500">{p.projection.toFixed(1)}</p>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
