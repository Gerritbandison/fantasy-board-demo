import type { Metadata } from "next";
import { StateBadge } from "@/components/league/bits";
import { ShareButton } from "@/components/league/ShareButton";
import { PageHeader, TeamAvatar } from "@/components/league/ui";
import Link from "next/link";
import { scoreEmphasis } from "@/lib/score-display";
import { formatRecord, LEAGUE, MATCHUPS, matchupPath, team, type MatchupSide, type MatchupState } from "@/lib/league";

export const metadata: Metadata = {
  title: "Share card",
  description: `Chicken League · ${LEAGUE.statusLabel}`,
};

function sideText(state: MatchupState, side: MatchupSide) {
  const score = side.points?.toFixed(2) ?? "—";
  const projection = side.projected?.toFixed(2);
  if (state === "projected") return `proj. ${projection ?? "—"}`;
  return state === "live" && projection ? `${score} (proj. ${projection})` : score;
}

export default function SharePage() {
  const title = `Chicken League · ${LEAGUE.statusLabel}`;
  const lines = MATCHUPS.map((m) => [m.left, m.right].map((s) =>
    `${team(s.teamId).abbrev} ${sideText(m.state, s)}`).join("  /  ") + ` · ${m.state}`);
  const note = MATCHUPS.some((m) => m.twoWeek) ? "Two-week scores · Single-week projections" : "";
  const text = [title, LEAGUE.roundLabel, note, ...lines].filter(Boolean).join("\n");
  return (
    <>
      <PageHeader eyebrow="Group chat" title="Share scores" action={<Link className="font-semibold text-turf" href="/matchups">← Scores</Link>} />
      <article className="overflow-hidden rounded-xl bg-navy text-white">
        <header className="yard-lines border-b-2 border-gold px-4 py-5 sm:px-6">
          <p className="font-display font-bold tracking-widest text-amber-300 uppercase">Chicken League · {LEAGUE.season}</p>
          <h2 className="font-display text-3xl leading-tight font-extrabold sm:text-4xl">{LEAGUE.roundLabel ?? LEAGUE.statusLabel}</h2>
          {note && <p className="mt-1 text-sm text-white/80">{note}</p>}
        </header>
        <ul className="divide-y divide-white/15">
          {MATCHUPS.map((m) => (
            <li key={m.slug}>
              <Link href={matchupPath(m)} className="grid items-center gap-2 px-4 py-3 hover:bg-white/5 md:grid-cols-[1fr_auto_1fr] md:gap-5 sm:px-6">
                <div className="md:col-start-2 md:row-start-1"><StateBadge state={m.state} onDark /></div>
                {[m.left, m.right].map((s, i) => {
                  const t = team(s.teamId);
                  const other = i ? m.left : m.right;
                  const leader = scoreEmphasis(m.state, s.points ?? null, s.projected ?? null, other.points ?? null, other.projected ?? null) === "ahead";
                  return (
                    <div key={t.id} className="flex min-w-0 items-center gap-2 md:row-start-1">
                      <TeamAvatar teamId={t.id} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg leading-tight font-bold">{t.name}</p>
                        <span className="text-xs text-white/70">#{t.seed} · {formatRecord(t)}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`font-display text-2xl leading-none font-bold ${leader ? "text-emerald-300" : ""}`}>
                          {m.state === "projected" ? "—" : s.points?.toFixed(2) ?? "—"}
                        </p>
                        {m.state !== "final" && <span className="text-xs text-white/75">Proj. {s.projected?.toFixed(2) ?? "—"}</span>}
                      </div>
                    </div>
                  );
                })}
              </Link>
            </li>
          ))}
        </ul>
        {!MATCHUPS.length && <p className="p-4">{LEAGUE.statusLabel}</p>}
      </article>
      <ShareButton title={title} text={text} />
    </>
  );
}
