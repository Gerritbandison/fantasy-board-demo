import Link from "next/link";
import { formatRecord, matchupPath, team, teamPath, type Matchup } from "@/lib/league";
import { scoreEmphasis } from "@/lib/score-display";
import { LiveGameSummaryCard } from "./LiveScores";
import { ScoreReadout, StateBadge } from "./bits";
import { Card, TeamAvatar } from "./ui";

function gameTitle(game: Matchup) {
  if (game.tier === "WINNERS_BRACKET") return game.twoWeek ? "Semifinal" : "Championship";
  if (game.tier === "WINNERS_CONSOLATION_LADDER") return "Third place";
  if (game.tier && game.tier !== "NONE") return "Losers ladder";
  return `Week ${game.week}`;
}

export function GameSummary({
  game,
  focus,
  upcoming = false,
  children,
}: {
  game: Matchup;
  focus?: number;
  upcoming?: boolean;
  children?: React.ReactNode;
}) {
  const sides = focus === game.right.teamId ? [game.right, game.left] : [game.left, game.right];

  if (!upcoming) {
    const toSummarySide = (side: Matchup["left"]) => {
      const t = team(side.teamId);
      return {
        teamId: t.id,
        name: t.name,
        abbrev: t.abbrev,
        color: t.color,
        seed: t.seed,
        record: formatRecord(t),
        href: teamPath(t.id),
        isFocus: t.id === focus,
        points: side.points,
        projected: side.projected,
      };
    };

    return (
      <LiveGameSummaryCard
        title={gameTitle(game)}
        matchupHref={matchupPath(game)}
        homeId={game.homeId}
        awayId={game.awayId}
        week={game.week}
        period={game.period}
        initialState={game.state}
        firstSide={toSummarySide(sides[0])}
        secondSide={toSummarySide(sides[1])}
      >
        {children}
      </LiveGameSummaryCard>
    );
  }

  return (
    <Card title={gameTitle(game)} action={<StateBadge state={game.state} />} bodyClassName="py-0 sm:py-0">
      {sides.map((side, i) => {
        const t = team(side.teamId);
        const other = sides[1 - i];
        const ahead = scoreEmphasis(
          game.state, side.points ?? null, side.projected ?? null,
          other.points ?? null, other.projected ?? null,
        ) === "ahead";
        return (
          <div key={t.id} className="flex items-center gap-3 py-4">
            <TeamAvatar teamId={t.id} size="sm" />
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-xl leading-tight font-bold text-navy">
                {t.id === focus ? t.name : <Link href={teamPath(t.id)} className="hover:underline">{t.name}</Link>}
              </h3>
              <p className="mt-1 text-xs text-slate-600">#{t.seed} · {formatRecord(t)}</p>
            </div>
            <div className={`shrink-0 font-display text-3xl font-bold ${ahead ? "text-turf" : "text-navy"}`}>
              {ahead && <span className="sr-only">{game.state === "final" ? "Winner" : "Leading"}</span>}
              <ScoreReadout side={side} state={game.state} bracketClassName="text-slate-500" />
            </div>
          </div>
        );
      })}
      {children}
      {!upcoming && (
        <Link href={matchupPath(game)} className="block border-t border-line py-3 text-sm font-semibold text-turf hover:underline">
          Matchup &amp; lineups →
        </Link>
      )}
    </Card>
  );
}
