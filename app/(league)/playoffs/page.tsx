import type { Metadata } from "next";
import Link from "next/link";
import { Flame, Medal, Trophy } from "lucide-react";
import { PageHeader, SectionHeading, TeamAvatar } from "@/components/league/ui";
import { LEAGUE, teamPath } from "@/lib/league";
import { buildBracket, chewyReport, FINALS, SEMIS } from "@/lib/playoff-bracket";
import { LeagueCup } from "./LeagueCup";
import { GameCard } from "./PlayoffGame";
import styles from "./bracket.module.css";

export const metadata: Metadata = {
  title: `${LEAGUE.season} playoff bracket`,
  description: `Follow the Chicken League semifinals, championship, third-place game and losers ladder. Week ${LEAGUE.week} scores, projections and key starters.`,
};

function Championship({ bracket }: { bracket: ReturnType<typeof buildBracket> }) {
  const { finalists, championship, thirdPlace, thirdPlaceTeams, finalWeek } = bracket;
  return (
    <div className={styles.final}>
      <LeagueCup />
      <h3 className="mt-1 text-center font-display text-[1.7rem] leading-none font-extrabold tracking-wide text-amber-300 uppercase">Championship</h3>
      <p className="mt-1.5 mb-4 text-center text-xs font-semibold text-slate-300">Week {FINALS} · NFL Week {finalWeek}</p>
      {championship ? (
        <div><GameCard game={championship} title={championship.winner ? `${championship.winner.abbrev} · Champion` : "Title game"} opening={false} /></div>
      ) : (
        <div className="divide-y divide-white/15 overflow-hidden rounded-xl border border-amber-300/50 bg-navy-2">
          {finalists.map((team, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              {team ? (
                <>
                  <TeamAvatar teamId={team.id} size="sm" />
                  <Link href={teamPath(team.id)} className="font-display text-lg leading-tight font-bold hover:underline">#{team.seed} {team.name}</Link>
                </>
              ) : (
                <>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-slate-400 font-display font-bold text-slate-300">?</span>
                  <span className="font-display text-lg font-semibold">Winner of Semifinal {i + 1}</span>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="mt-5">
        {thirdPlace ? (
          <GameCard game={thirdPlace} title="Third place" opening={false} />
        ) : (
          <>
            <h3 className="flex items-center justify-center gap-1.5 font-display text-sm font-bold tracking-widest uppercase">
              <Medal className="size-4 text-orange-300" aria-hidden /> Third place
            </h3>
            <p className="mt-1 text-center text-[13px] font-medium text-slate-300">
              {thirdPlaceTeams.some(Boolean) ? thirdPlaceTeams.map((t, i) => t?.name ?? `Loser of Semifinal ${i + 1}`).join(" vs. ") : `Semifinal losers · Week ${FINALS}`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Ladder({ games, opening }: { games: ReturnType<typeof buildBracket>["ladder"]; opening: boolean }) {
  return (
    <section aria-label={`Losers ladder week ${opening ? SEMIS : FINALS}`}>
      <SectionHeading title="Losers ladder" action={`Week ${opening ? SEMIS : FINALS}`} />
      {opening && <p className="mt-1.5 text-sm text-slate-600">Win and climb. Lose and slide. The bottom two are playing to dodge last place.</p>}
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {games.map((game) => (
          <GameCard key={game.sides[0].team.id} game={game} opening={opening}
            title={["Top rung", "Middle rung", "Toilet Bowl"][game.rung]} toilet={game.rung === 2} />
        ))}
      </div>
    </section>
  );
}

export default function PlayoffsPage() {
  const bracket = buildBracket();
  const roast = chewyReport(bracket.semis);
  return (
    <>
      <PageHeader
        eyebrow={`${LEAGUE.season} season · Week ${LEAGUE.week}`}
        title="Playoff bracket"
        action={
          <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-600">
            <span className="size-2 rounded-full bg-turf ring-4 ring-turf/10" />
            {LEAGUE.provisionalLabel ?? `Week ${LEAGUE.week} final`}
          </p>
        }
      />
      <section aria-label="Winners bracket" className="overflow-hidden rounded-3xl bg-navy yard-lines text-white shadow-md">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-4 sm:px-6">
          <h2 className="flex items-center gap-2 font-display text-[22px] leading-none font-bold tracking-wide uppercase">
            <Trophy className="size-5 text-amber-300" aria-hidden /> Winners bracket
          </h2>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-200">
            <span className="flex items-center gap-1.5"><i className="h-1.5 w-5 rounded-full bg-white" />Scored</span>
            <span className="flex items-center gap-1.5"><i className="h-1.5 w-5 rounded-full bg-white/40" />Weekly projection</span>
          </div>
        </header>
        <div className={styles.bracket}>
          {bracket.semis.map((game, i) => (
            <div className={styles.semi} key={i}>
              <GameCard title={`Semifinal ${i + 1}`} game={game} />
            </div>
          ))}
          <Championship bracket={bracket} />
        </div>
        <p className="px-5 pb-5 text-center text-[13px] font-medium text-slate-300">
          Week {SEMIS} semifinals span NFL Weeks {bracket.scoringPeriods.join("–")}. Both weeks count toward the final score.
        </p>
        {roast && (
          <div className="flex items-start gap-2.5 border-t border-white/10 bg-white/5 px-4 py-4 text-sm leading-snug text-slate-100 sm:items-center sm:px-6">
            <Flame aria-hidden className="size-5 shrink-0 text-amber-300" />
            <p><b className="mr-2 font-display text-base tracking-wide text-amber-300 uppercase">Group chat</b> {roast}</p>
          </div>
        )}
      </section>
      {bracket.nextLadder.length > 0 && <Ladder games={bracket.nextLadder} opening={false} />}
      <Ladder games={bracket.ladder} opening />
    </>
  );
}
