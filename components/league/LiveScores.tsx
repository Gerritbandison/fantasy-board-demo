"use client";

import Link from "next/link";
import { RefreshCw, Skull } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  findLiveMatchup,
  LIVE_SCORES_POLL_INTERVAL_MS,
  overlayLiveMatchup,
  overlayPlayers,
  type LiveScoresActiveResponse,
  type LiveScoresResponse,
  type MatchupOverlayTarget,
  type OverlayableMatchup,
} from "@/lib/live-scores";
import { formatPoints, keyStarter, scoreEmphasis } from "@/lib/score-display";
import { sumDefined } from "@/lib/roster-board";
import { cn } from "@/lib/utils";
import type { MatchupState } from "@/lib/week-state";
import { ScoreReadout, StateBadge } from "./bits";
import { ShareButton } from "./ShareButton";

export interface LiveScoresContextValue {
  liveData: LiveScoresActiveResponse | null;
  matchesBoardPeriod: boolean;
  latestResponse: LiveScoresResponse | null;
  isRefreshing: boolean;
  refresh: () => Promise<void>;
}

const LiveScoresContext = createContext<LiveScoresContextValue>({
  liveData: null,
  matchesBoardPeriod: false,
  latestResponse: null,
  isRefreshing: false,
  refresh: async () => {},
});

export function useLiveScores() {
  return useContext(LiveScoresContext);
}

type WeeklyLine = { playerId?: string; score?: number; projection?: number };

export function useLivePlayers<T extends WeeklyLine>(players: T[], teamId: number, week: number) {
  const { liveData, matchesBoardPeriod } = useLiveScores();
  return overlayPlayers(players, matchesBoardPeriod ? liveData : null, teamId, week);
}

export function LivePlayerValues({ players, teamId, week, variant }: {
  players: WeeklyLine[];
  teamId: number;
  week: number;
  variant: "left" | "right" | "bench" | "total";
}) {
  const lines = useLivePlayers(players, teamId, week);
  const score = sumDefined(lines.map((p) => p.score));
  const projection = sumDefined(lines.map((p) => p.projection));
  if (variant === "total") {
    return (
      <span className="font-display text-xl font-bold text-navy tabular-nums">
        {score != null ? formatPoints(score) : "—"}
        {projection != null && <span className="ml-1.5 font-sans text-xs font-semibold text-slate-500">proj {projection.toFixed(1)}</span>}
      </span>
    );
  }
  if (score == null && projection == null) return null;
  return (
    <div className={cn("shrink-0 tabular-nums", variant === "right" ? "text-left" : "text-right")}>
      <p className={cn("font-display leading-none font-bold", variant === "bench" ? "text-sm" : "text-base", (score ?? 0) > 0 ? "text-navy" : "text-slate-500")}>
        {score != null ? formatPoints(score) : "—"}
      </p>
      {projection != null && <p className="mt-0.5 text-[11px] text-slate-500">{projection.toFixed(1)}</p>}
    </div>
  );
}

export function useLiveMatchup<T extends OverlayableMatchup>(matchup: T, disabled = false): T {
  const { liveData, matchesBoardPeriod } = useLiveScores();
  return useMemo(() => {
    if (disabled || !matchesBoardPeriod || !liveData) return matchup;
    return overlayLiveMatchup(matchup, liveData);
  }, [disabled, liveData, matchesBoardPeriod, matchup]);
}

export function LiveScoresProvider({
  boardSeason,
  boardPeriod,
  children,
}: {
  boardSeason: number;
  boardPeriod: number;
  children: React.ReactNode;
}) {
  const [liveData, setLiveData] = useState<LiveScoresActiveResponse | null>(null);
  const [latestResponse, setLatestResponse] = useState<LiveScoresResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const inFlightRef = useRef(false);
  const lastAttemptAtRef = useRef<number>(0);
  const mountedRef = useRef(true);

  const runPoll = useCallback(async (showSpinner: boolean) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    lastAttemptAtRef.current = Date.now();
    if (showSpinner && mountedRef.current) setIsRefreshing(true);

    try {
      const res = await fetch("/api/live-scores", {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = (await res.json()) as LiveScoresResponse;
      if (!mountedRef.current) return;
      setLatestResponse(data);
      if (data.live) {
        setLiveData(data);
      }
    } catch {
      // Network errors silently preserve static or last-known live scores.
    } finally {
      inFlightRef.current = false;
      if (showSpinner && mountedRef.current) setIsRefreshing(false);
    }
  }, []);

  const refresh = useCallback(() => runPoll(true), [runPoll]);

  useEffect(() => {
    mountedRef.current = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    let initialTimer: ReturnType<typeof setTimeout> | null = null;

    const startInterval = () => {
      if (timer != null) clearInterval(timer);
      timer = setInterval(() => {
        if (document.visibilityState === "visible") {
          void runPoll(false);
        }
      }, LIVE_SCORES_POLL_INTERVAL_MS);
    };

    const stopInterval = () => {
      if (timer != null) {
        clearInterval(timer);
        timer = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const elapsed = Date.now() - lastAttemptAtRef.current;
        if (lastAttemptAtRef.current === 0 || elapsed >= LIVE_SCORES_POLL_INTERVAL_MS) {
          void runPoll(false);
        }
        startInterval();
      } else {
        stopInterval();
      }
    };

    if (document.visibilityState === "visible") {
      initialTimer = setTimeout(() => {
        if (document.visibilityState === "visible") {
          void runPoll(false);
        }
      }, 0);
      startInterval();
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      mountedRef.current = false;
      if (initialTimer != null) clearTimeout(initialTimer);
      stopInterval();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [runPoll]);

  const matchesBoardPeriod = Boolean(
    liveData && liveData.season === boardSeason && liveData.matchupPeriodId === boardPeriod,
  );

  const value = useMemo<LiveScoresContextValue>(
    () => ({
      liveData,
      matchesBoardPeriod,
      latestResponse,
      isRefreshing,
      refresh,
    }),
    [isRefreshing, latestResponse, liveData, matchesBoardPeriod, refresh],
  );

  return <LiveScoresContext.Provider value={value}>{children}</LiveScoresContext.Provider>;
}

function formatFetchedTime(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Subtle live timestamp + manual refresh button when ESPN live polling is active for the current week. */
export function LiveScoreIndicator({
  onDark = false,
  className,
}: {
  onDark?: boolean;
  className?: string;
}) {
  const { liveData, matchesBoardPeriod, isRefreshing, refresh } = useLiveScores();
  if (!matchesBoardPeriod || !liveData) return null;

  const timeText = formatFetchedTime(liveData.fetchedAt);
  const anyLive = liveData.matchups.some((m) => m.status === "live");

  return (
    <span
      aria-live="polite"
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold tabular-nums",
        onDark
          ? "bg-white/10 text-white/90 ring-1 ring-white/15 ring-inset"
          : "bg-white text-slate-600 shadow-2xs ring-1 ring-line",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          anyLive
            ? onDark
              ? "bg-emerald-300"
              : "bg-turf"
            : onDark
              ? "bg-white/60"
              : "bg-slate-400",
        )}
      />
      <span className={cn("font-bold", anyLive && (onDark ? "text-emerald-300" : "text-turf-dark"))}>
        {anyLive ? "Live" : "Synced"}
      </span>
      {timeText && (
        <>
          <span aria-hidden className={onDark ? "text-white/40" : "text-slate-400"}>
            ·
          </span>
          <time dateTime={liveData.fetchedAt}>{timeText}</time>
        </>
      )}
      <button
        type="button"
        onClick={() => void refresh()}
        disabled={isRefreshing}
        aria-label="Refresh live scores"
        title="Refresh live scores (auto-updates every 60s)"
        className={cn(
          "ml-0.5 inline-flex size-5 items-center justify-center rounded transition-colors disabled:opacity-50",
          onDark ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-surface-subtle hover:text-navy",
        )}
      >
        <RefreshCw className={cn("size-3", isRefreshing && "animate-spin")} aria-hidden />
      </button>
    </span>
  );
}

/** Top-bar LIVE tag that reflects live ESPN status when active and falls back to committed state. */
export function TopBarLiveTag({ defaultLive }: { defaultLive: boolean }) {
  const { liveData, matchesBoardPeriod } = useLiveScores();
  const isLive =
    matchesBoardPeriod && liveData
      ? liveData.matchups.some((m) => m.status === "live")
      : defaultLive;
  if (!isLive) return null;
  return <span className="text-emerald-300">LIVE · </span>;
}

/** Eyebrow text on Scores page that updates Week N phase when live state transitions. */
export function LiveWeekEyebrow({
  defaultEyebrow,
  preserveDefault,
  week,
}: {
  defaultEyebrow: string;
  preserveDefault: boolean;
  week: number;
}) {
  const { liveData, matchesBoardPeriod } = useLiveScores();
  if (preserveDefault || !matchesBoardPeriod || !liveData) {
    return <>{defaultEyebrow}</>;
  }
  const states = liveData.matchups.map((m) => m.status);
  const phase =
    states.length === 0
      ? "not posted"
      : states.every((s) => s === "final")
        ? "final"
        : states.some((s) => s === "live" || s === "final")
          ? "in progress"
          : "scheduled";
  return <>{`Week ${week} ${phase}`}</>;
}

function AvatarCircle({
  abbrev,
  color,
  size = "md",
  className,
}: {
  abbrev: string;
  color: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold tracking-wide text-white ring-1 ring-black/10 ring-inset shadow-[inset_0_-1.5px_0_rgba(0,0,0,0.2)]",
        size === "xs" && "size-6 text-[10px]",
        size === "sm" && "size-8 text-[11px]",
        size === "md" && "size-10 text-xs",
        size === "lg" && "size-13 text-sm sm:size-14 sm:text-base",
        className,
      )}
      style={{ background: color }}
      aria-hidden
    >
      {abbrev}
    </span>
  );
}

export interface SummaryTeamSide {
  teamId: number;
  name: string;
  abbrev: string;
  color: string;
  seed: number;
  record: string;
  href: string;
  isFocus: boolean;
  points?: number;
  projected?: number;
}

export function LiveGameSummaryCard({
  title,
  matchupHref,
  homeId,
  awayId,
  week,
  period,
  initialState,
  firstSide,
  secondSide,
  children,
}: {
  title: string;
  matchupHref: string;
  homeId: number;
  awayId: number;
  week: number;
  period: number;
  initialState: MatchupState;
  firstSide: SummaryTeamSide;
  secondSide: SummaryTeamSide;
  children?: React.ReactNode;
}) {
  const base = useMemo(
    () => ({
      homeId,
      awayId,
      week,
      period,
      state: initialState,
      left: firstSide,
      right: secondSide,
    }),
    [awayId, firstSide, homeId, initialState, period, secondSide, week],
  );
  const live = useLiveMatchup(base);
  const sides = [live.left, live.right];

  return (
    <section className="relative min-w-0 overflow-hidden rounded-xl bg-white">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-4 sm:px-6">
        <h2 className="min-w-0 font-display text-[1.1rem] leading-tight font-bold tracking-[0.03em] text-navy uppercase">
          {title}
        </h2>
        <div className="text-xs font-semibold text-slate-600">
          <StateBadge state={live.state} />
        </div>
      </header>
      <div className="p-4 py-0 sm:p-6 sm:py-0">
        {sides.map((side, i) => {
          const other = sides[1 - i];
          const ahead =
            scoreEmphasis(
              live.state,
              side.points ?? null,
              side.projected ?? null,
              other.points ?? null,
              other.projected ?? null,
            ) === "ahead";
          return (
            <div key={side.teamId} className="flex items-center gap-3 py-4">
              <AvatarCircle abbrev={side.abbrev} color={side.color} size="sm" />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl leading-tight font-bold text-navy">
                  {side.isFocus ? (
                    side.name
                  ) : (
                    <Link href={side.href} className="hover:underline">
                      {side.name}
                    </Link>
                  )}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  #{side.seed} · {side.record}
                </p>
              </div>
              <div className={`shrink-0 font-display text-3xl font-bold ${ahead ? "text-turf" : "text-navy"}`}>
                {ahead && <span className="sr-only">{live.state === "final" ? "Winner" : "Leading"}</span>}
                <ScoreReadout side={side} state={live.state} bracketClassName="text-slate-500" />
              </div>
            </div>
          );
        })}
        {children}
        <Link href={matchupHref} className="block border-t border-line py-3 text-sm font-semibold text-turf hover:underline">
          Matchup &amp; lineups →
        </Link>
      </div>
    </section>
  );
}

export interface ScorecardTeamMeta {
  id: number;
  name: string;
  abbrev: string;
  color: string;
  href: string;
  record: string;
  rankLabel: string;
}

export function LiveMatchupScorecard({
  roundLabel,
  homeId,
  awayId,
  week,
  period,
  initialState,
  leftSide,
  rightSide,
  leftTeam,
  rightTeam,
  story,
  seriesNote,
}: {
  roundLabel: string;
  homeId: number;
  awayId: number;
  week: number;
  period: number;
  initialState: MatchupState;
  leftSide: { teamId: number; points?: number; projected?: number };
  rightSide: { teamId: number; points?: number; projected?: number };
  leftTeam: ScorecardTeamMeta;
  rightTeam: ScorecardTeamMeta;
  story: string;
  seriesNote?: React.ReactNode;
}) {
  const base = useMemo(
    () => ({
      homeId,
      awayId,
      week,
      period,
      state: initialState,
      left: leftSide,
      right: rightSide,
    }),
    [awayId, homeId, initialState, leftSide, period, rightSide, week],
  );
  const matchup = useLiveMatchup(base);

  const live = matchup.state !== "projected";
  const lShow = live ? matchup.left.points : matchup.left.projected;
  const rShow = live ? matchup.right.points : matchup.right.projected;
  const comparable = lShow != null && rShow != null;
  const share = comparable && lShow >= 0 && rShow >= 0 && lShow + rShow > 0 ? (lShow / (lShow + rShow)) * 100 : null;
  const stateLabel = matchup.state === "final" ? "Final" : matchup.state === "live" ? "In progress" : "Projected";
  // Snapshot commentary can quote the old score or favorite after a poll.
  const caption = matchup === base ? story : comparable
    ? `${formatPoints(lShow)}–${formatPoints(rShow)} ${matchup.state === "live" ? "so far" : stateLabel.toLowerCase()}.`
    : null;

  return (
    <section className="overflow-hidden rounded-xl bg-navy text-white" aria-label={`${stateLabel} score`}>
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-white/80 sm:px-6">
        <span className="font-display tracking-[0.1em] uppercase">{roundLabel}</span>
        <StateBadge state={matchup.state} onDark />
      </div>

      <div className="divide-y divide-white/10 px-4 py-2 lg:hidden">
        <ScorecardMobileRow
          t={leftTeam}
          side={matchup.left}
          state={matchup.state}
          leading={comparable && lShow > rShow}
          tied={lShow === rShow}
          home={matchup.homeId === leftTeam.id}
        />
        <ScorecardMobileRow
          t={rightTeam}
          side={matchup.right}
          state={matchup.state}
          leading={comparable && rShow > lShow}
          tied={lShow === rShow}
          home={matchup.homeId === rightTeam.id}
        />
      </div>

      <div className="hidden grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 px-6 pt-5 pb-2 lg:grid">
        <ScorecardDesktopSide
          t={leftTeam}
          side={matchup.left}
          state={matchup.state}
          leading={comparable && lShow > rShow}
          tied={lShow === rShow}
          home={matchup.homeId === leftTeam.id}
        />
        <div className="flex flex-col items-center gap-1">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/10 font-display text-xs font-bold tracking-widest text-white/80 uppercase ring-1 ring-white/15">
            VS
          </span>
        </div>
        <ScorecardDesktopSide
          t={rightTeam}
          side={matchup.right}
          state={matchup.state}
          leading={comparable && rShow > lShow}
          tied={lShow === rShow}
          home={matchup.homeId === rightTeam.id}
          align="right"
        />
      </div>

      <div className="px-4 pt-3 pb-4 sm:px-6 sm:pb-5">
        {share != null && (
          <div
            className="flex h-2.5 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10 ring-inset"
            role="img"
            aria-label={
              live
                ? `Score so far: ${share.toFixed(0)}% to ${(100 - share).toFixed(0)}%`
                : `Projected share: ${share.toFixed(0)}% to ${(100 - share).toFixed(0)}%`
            }
          >
            <span style={{ width: `${share}%`, background: leftTeam.color }} />
            <span className="w-0.5 bg-navy" />
            <span className="flex-1" style={{ background: rightTeam.color }} />
          </div>
        )}
        {caption && <p className="mt-2.5 text-center text-sm text-white/90">{caption}</p>}
        {seriesNote}
      </div>
    </section>
  );
}

function ScorecardMobileRow({
  t,
  side,
  state,
  leading,
  tied,
  home,
}: {
  t: ScorecardTeamMeta;
  side: { teamId: number; points?: number; projected?: number };
  state: MatchupState;
  leading: boolean;
  tied: boolean;
  home: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <AvatarCircle abbrev={t.abbrev} color={t.color} size="md" className="ring-2 ring-white/15" />
      <div className="min-w-0 flex-1">
        <Link href={t.href} className="block text-[15px] leading-tight font-semibold break-words text-white hover:underline">
          {t.name}
        </Link>
        <p className="mt-0.5 text-xs text-white/75">
          {t.record} · {t.rankLabel} · {home ? "Home" : "Away"}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "font-display text-4xl leading-none font-extrabold tabular-nums",
            leading && state !== "projected" ? "text-emerald-300" : tied || leading ? "text-white" : "text-white/75",
          )}
        >
          <ScoreReadout side={side} state={state} bracketClassName="text-white/70" />
        </p>
      </div>
    </div>
  );
}

function ScorecardDesktopSide({
  t,
  side,
  state,
  leading,
  tied,
  home,
  align = "left",
}: {
  t: ScorecardTeamMeta;
  side: { teamId: number; points?: number; projected?: number };
  state: MatchupState;
  leading: boolean;
  tied: boolean;
  home: boolean;
  align?: "left" | "right";
}) {
  return (
    <div className={cn("flex min-w-0 items-center justify-between gap-4", align === "right" && "flex-row-reverse")}>
      <div className={cn("flex min-w-0 items-center gap-3.5", align === "right" && "flex-row-reverse text-right")}>
        <AvatarCircle abbrev={t.abbrev} color={t.color} size="lg" className="ring-2 ring-white/20" />
        <div className="min-w-0">
          <Link
            href={t.href}
            className="block font-display text-xl leading-tight font-bold break-words text-white hover:underline lg:text-2xl"
          >
            {t.name}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-white/75">
            <span>
              {t.record} · {t.rankLabel} · {home ? "Home" : "Away"}
            </span>
          </p>
        </div>
      </div>
      <p
        className={cn(
          "shrink-0 font-display text-5xl leading-none font-extrabold tabular-nums lg:text-6xl",
          leading && state !== "projected" ? "text-emerald-300" : tied || leading ? "text-white" : "text-white/75",
        )}
      >
        <ScoreReadout side={side} state={state} bracketClassName="text-white/75" />
      </p>
    </div>
  );
}

export interface PlayoffCardSide {
  teamId: number;
  name: string;
  abbrev: string;
  color: string;
  seed: number;
  record: string;
  href: string;
  points?: number;
  projected?: number;
  starters: (WeeklyLine & { name: string })[];
}

function playoffEdge(
  a: PlayoffCardSide,
  b: PlayoffCardSide,
  state: MatchupState,
  winnerAbbrev?: string,
) {
  if (winnerAbbrev) return `${winnerAbbrev} wins`;
  if (state === "final") return "Awaiting decision";
  if (a.projected == null || b.projected == null) return null;
  const diff = a.projected - b.projected;
  if (!diff) return "Even projection";
  return `${diff > 0 ? a.abbrev : b.abbrev} by ${Math.abs(diff).toFixed(2)} proj.`;
}

export function LivePlayoffGameCard({
  title,
  toilet = false,
  target,
  initialState,
  initialWinnerId,
  sides: [initialA, initialB],
  storyText,
  matchupHref,
  championTitle = false,
}: {
  title: string;
  toilet?: boolean;
  target: MatchupOverlayTarget & { week: number };
  initialState: MatchupState;
  initialWinnerId?: number;
  sides: [PlayoffCardSide, PlayoffCardSide];
  storyText?: string;
  matchupHref?: string;
  championTitle?: boolean;
}) {
  const { liveData, matchesBoardPeriod } = useLiveScores();
  const found = matchesBoardPeriod ? findLiveMatchup(liveData, target) : null;

  const applySide = (side: PlayoffCardSide): PlayoffCardSide => {
    if (!found) return side;
    const liveSide = found.home.teamId === side.teamId ? found.home : found.away;
    return {
      ...side,
      starters: overlayPlayers(side.starters, liveData, side.teamId, target.week),
      points:
        found.status === "projected"
          ? undefined
          : liveSide.totalPoints != null
            ? liveSide.totalPoints
            : side.points,
      projected: liveSide.projectedPoints != null ? liveSide.projectedPoints : side.projected,
    };
  };

  const a = applySide(initialA);
  const b = applySide(initialB);
  const sides: [PlayoffCardSide, PlayoffCardSide] = [a, b];
  const state = found ? found.status : initialState;

  let winnerId = initialWinnerId;
  if (found) {
    winnerId =
      found.winner === "HOME"
        ? found.homeTeamId
        : found.winner === "AWAY"
          ? found.awayTeamId
          : undefined;
  }
  const winnerSide = sides.find((s) => s.teamId === winnerId);
  const displayTitle = championTitle && winnerSide ? `${winnerSide.abbrev} · Champion` : title;
  const live = state === "live";
  const max = Math.max(1, ...sides.flatMap((s) => [s.points ?? 0, s.projected ?? 0]));
  const width = (n = 0) => `${(Math.max(0, n) / max) * 100}%`;

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl bg-white text-navy">
      <div
        className={cn(
          "flex items-center justify-between gap-1 border-b px-3.5 py-2.5 sm:px-4",
          toilet ? "border-loss-border bg-loss-light text-loss" : "border-line bg-surface-subtle",
        )}
      >
        <h3 className="flex items-center gap-1.5 font-display text-base leading-tight font-bold tracking-[0.06em] uppercase">
          {toilet && <Skull className="size-4" aria-hidden />}
          {displayTitle}
        </h3>
        <span className={cn("flex items-center gap-1.5 text-xs font-semibold capitalize", live ? "text-turf" : "text-slate-600")}>
          {live && <span className="size-1.5 rounded-full bg-turf" />}
          {state === "projected" ? "Upcoming" : state}
        </span>
      </div>

      <div className="divide-y divide-line px-3.5 sm:px-4">
        {sides.map((side, i) => {
          const key = keyStarter(side.starters);
          const other = sides[1 - i].points;
          const ahead = winnerSide
            ? winnerSide.teamId === side.teamId
            : side.points != null && other != null && side.points > other;
          return (
            <div key={side.teamId} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <Link href={side.href} className="group flex min-w-0 items-center gap-2.5 rounded-md">
                  <AvatarCircle abbrev={side.abbrev} color={side.color} size="sm" />
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] leading-none font-bold tabular-nums">
                      <span className="text-navy">#{side.seed}</span>
                      <span className="text-slate-600">{side.record}</span>
                    </div>
                    <p className="font-display text-[19px] leading-[1.05] font-bold break-words text-navy group-hover:underline">
                      {side.name}
                    </p>
                  </div>
                </Link>
                <div className="shrink-0 text-right tabular-nums">
                  <p className={cn("font-display text-[1.65rem] leading-none font-extrabold", ahead ? "text-turf" : "text-navy")}>
                    <span className="sr-only">Score: </span>
                    {side.points?.toFixed(2) ?? "—"}
                  </p>
                  {side.projected != null && (
                    <p className="mt-1 text-xs leading-none font-medium text-slate-600">Proj. {side.projected.toFixed(2)}</p>
                  )}
                </div>
              </div>
              <div aria-hidden className="relative mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100" style={{ color: side.color }}>
                <div className="absolute inset-y-0 rounded-full bg-current opacity-25" style={{ width: width(side.projected) }} />
                <div className="absolute inset-y-0 rounded-full bg-current" style={{ width: width(side.points) }} />
              </div>
              {key && (
                <p className="mt-2 flex items-center gap-1 text-xs leading-tight text-slate-600">
                  <span>
                    <b className="font-semibold text-slate-700">{key.player.name}</b> · {formatPoints(key.value)} {key.label}
                  </span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      {storyText && (
        <p className="mx-3.5 flex-1 border-t border-line py-3 text-[13px] leading-snug font-medium text-slate-700 sm:mx-4">
          {storyText}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 px-3.5 text-xs font-bold sm:px-4">
        <span className="py-3 tabular-nums">{playoffEdge(a, b, state, winnerSide?.abbrev)}</span>
        {matchupHref && (
          <Link className="py-3 text-turf hover:underline" href={matchupHref} aria-label={`${displayTitle} matchup`}>
            Matchup →
          </Link>
        )}
      </div>
    </article>
  );
}

export interface ShareCardMatchupItem {
  slug: string;
  href: string;
  homeId: number;
  awayId: number;
  week: number;
  period: number;
  twoWeek: boolean;
  state: MatchupState;
  left: {
    teamId: number;
    name: string;
    abbrev: string;
    color: string;
    seed: number;
    record: string;
    points?: number;
    projected?: number;
  };
  right: {
    teamId: number;
    name: string;
    abbrev: string;
    color: string;
    seed: number;
    record: string;
    points?: number;
    projected?: number;
  };
}

function shareSideText(state: MatchupState, side: { points?: number; projected?: number }) {
  const score = side.points?.toFixed(2) ?? "—";
  const projection = side.projected?.toFixed(2);
  if (state === "projected") return `proj. ${projection ?? "—"}`;
  return state === "live" && projection ? `${score} (proj. ${projection})` : score;
}

export function LiveShareCard({
  season,
  statusLabel,
  roundLabel,
  matchups,
}: {
  season: number;
  statusLabel: string;
  roundLabel?: string;
  matchups: ShareCardMatchupItem[];
}) {
  const { liveData, matchesBoardPeriod } = useLiveScores();

  const resolved = useMemo(
    () =>
      matchesBoardPeriod && liveData
        ? matchups.map((m) => overlayLiveMatchup(m, liveData))
        : matchups,
    [liveData, matchesBoardPeriod, matchups],
  );

  const title = `Chicken League · ${statusLabel}`;
  const note = resolved.some((m) => m.twoWeek) ? "Two-week scores · Single-week projections" : "";
  const lines = resolved.map(
    (m) =>
      [m.left, m.right].map((s) => `${s.abbrev} ${shareSideText(m.state, s)}`).join("  /  ") +
      ` · ${m.state}`,
  );
  const text = [title, roundLabel, note, ...lines].filter(Boolean).join("\n");

  return (
    <>
      <article className="overflow-hidden rounded-xl bg-navy text-white">
        <header className="border-b-2 border-gold px-4 py-5 sm:px-6">
          <p className="font-display font-bold tracking-widest text-amber-300 uppercase">Chicken League · {season}</p>
          <h1 className="font-display text-3xl leading-tight font-extrabold sm:text-4xl">{roundLabel ?? statusLabel}</h1>
          {note && <p className="mt-1 text-sm text-white/80">{note}</p>}
        </header>
        <ul className="divide-y divide-white/15">
          {resolved.map((m) => (
            <li key={m.slug}>
              <Link
                href={m.href}
                className="grid items-center gap-2 px-4 py-3 hover:bg-white/5 sm:px-6 md:grid-cols-[1fr_auto_1fr] md:gap-5"
              >
                <div className="md:col-start-2 md:row-start-1">
                  <StateBadge state={m.state} onDark />
                </div>
                {[m.left, m.right].map((s, i) => {
                  const other = i ? m.left : m.right;
                  const leader =
                    scoreEmphasis(
                      m.state,
                      s.points ?? null,
                      s.projected ?? null,
                      other.points ?? null,
                      other.projected ?? null,
                    ) === "ahead";
                  return (
                    <div key={s.teamId} className="flex min-w-0 items-center gap-2 md:row-start-1">
                      <AvatarCircle abbrev={s.abbrev} color={s.color} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg leading-tight font-bold">{s.name}</p>
                        <span className="text-xs text-white/70">
                          #{s.seed} · {s.record}
                        </span>
                      </div>
                      <div className="shrink-0 text-right">
                        <ScoreReadout
                          side={s}
                          state={m.state}
                          className={`font-display text-2xl font-bold ${leader ? "text-emerald-300" : ""}`}
                          bracketClassName="text-white/75"
                        />
                      </div>
                    </div>
                  );
                })}
              </Link>
            </li>
          ))}
        </ul>
        {!resolved.length && <p className="p-4">{statusLabel}</p>}
      </article>
      <ShareButton title={title} text={text} />
    </>
  );
}
