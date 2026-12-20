import Link from "next/link";
import { Skull, Zap } from "lucide-react";
import { TeamAvatar } from "@/components/league/ui";
import { formatPoints, matchupFor, matchupPath, teamPath } from "@/lib/league";
import { keyStarter, openingStory, type Contest } from "@/lib/playoff-bracket";
import { cn } from "@/lib/utils";

function edge({ sides: [a, b], state, winner }: Contest) {
  if (winner) return `${winner.abbrev} wins`;
  if (state === "final") return "Awaiting decision";
  if (a.projected == null || b.projected == null) return null;
  const diff = a.projected - b.projected;
  if (!diff) return "Even projection";
  return `${diff > 0 ? a.team.abbrev : b.team.abbrev} by ${Math.abs(diff).toFixed(2)} proj.`;
}

export function ScoreRows({ game }: { game: Contest }) {
  const [a, b] = game.sides;
  const current = matchupFor(a.team.id);
  const showPlayers = current && [current.homeId, current.awayId].includes(b.team.id);
  const max = Math.max(1, ...game.sides.flatMap((s) => [s.points ?? 0, s.projected ?? 0]));
  const width = (n = 0) => `${Math.max(0, n) / max * 100}%`;
  return (
    <div className="divide-y divide-line px-3.5 sm:px-4">
      {game.sides.map(({ team, points, projected }, i) => {
        const other = game.sides[1 - i].points;
        const ahead = game.winner ? game.winner.id === team.id : points != null && other != null && points > other;
        const key = showPlayers && keyStarter(team.roster.starters);
        return (
          <div key={team.id} className="py-3">
            <div className="flex items-center justify-between gap-2">
              <Link href={teamPath(team.id)} className="group flex min-w-0 items-center gap-2.5 rounded-md">
                <TeamAvatar teamId={team.id} size="sm" />
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] leading-none font-bold tabular-nums">
                    <span className="rounded bg-navy px-1.5 py-0.5 text-white">#{team.seed}</span>
                    <span className="text-slate-600">{team.record}</span>
                  </div>
                  <p className="font-display text-[19px] leading-[1.05] font-bold break-words text-navy group-hover:underline">{team.name}</p>
                </div>
              </Link>
              <div className="shrink-0 text-right tabular-nums">
                <p className={cn("font-display text-[1.65rem] leading-none font-extrabold", ahead ? "text-turf" : "text-navy")}>
                  <span className="sr-only">Score: </span>{points?.toFixed(2) ?? "—"}
                </p>
                {projected != null && <p className="mt-1 text-xs leading-none font-medium text-slate-600">Proj. {projected.toFixed(2)}</p>}
              </div>
            </div>
            <div aria-hidden className="relative mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100" style={{ color: team.color }}>
              <div className="absolute inset-y-0 rounded-full bg-current opacity-25" style={{ width: width(projected) }} />
              <div className="absolute inset-y-0 rounded-full bg-current" style={{ width: width(points) }} />
            </div>
            {key && (
              <p className="mt-2 flex items-center gap-1 text-xs leading-tight text-slate-600">
                <Zap aria-hidden className="size-3 shrink-0 text-gold-ink" />
                <span><b className="font-semibold text-slate-700">{key.player.name}</b> · {formatPoints(key.value)} {key.label}</span>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GameCard({ title, game, opening = true, toilet = false }: {
  title: string;
  game: Contest;
  opening?: boolean;
  toilet?: boolean;
}) {
  const [a, b] = game.sides;
  const matchup = matchupFor(a.team.id);
  const active = matchup && [matchup.homeId, matchup.awayId].includes(b.team.id);
  const live = game.state === "live";
  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white text-navy shadow-sm ring-1 ring-black/5">
      <div className={cn("flex items-center justify-between gap-1 border-b px-3.5 py-2.5 sm:px-4", toilet ? "border-loss-border bg-loss-light text-loss" : "border-line bg-surface-subtle")}>
        <h3 className="flex items-center gap-1.5 font-display text-base leading-tight font-bold tracking-[0.06em] uppercase">
          {toilet && <Skull className="size-4" aria-hidden />}{title}
        </h3>
        <span className={cn("flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] leading-none font-bold tracking-wider uppercase", live ? "bg-turf-light text-turf-dark" : "bg-slate-200 text-slate-700")}>
          {live && <span className="size-1.5 rounded-full bg-turf" />}
          {game.state === "projected" ? "Upcoming" : game.state}
        </span>
      </div>
      <ScoreRows game={game} />
      {opening && <p className="mx-3.5 flex-1 border-t border-line py-3 text-[13px] leading-snug font-medium text-slate-700 sm:mx-4">{openingStory(game)}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 border-t border-line bg-surface-subtle px-3.5 text-xs font-bold sm:px-4">
        <span className="py-3 tabular-nums">{edge(game)}</span>
        {active && <Link className="py-3 text-turf hover:underline" href={matchupPath(matchup)} aria-label={`${title} matchup`}>Matchup →</Link>}
      </div>
    </article>
  );
}
