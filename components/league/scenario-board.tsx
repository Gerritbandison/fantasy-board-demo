"use client";

import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ShareButton } from "@/components/league/ShareButton";
import { cx } from "@/lib/cx";
import { SIM_COUNT, formatPct } from "@/lib/playoff-sim";
import {
  appliedRecord,
  decodePicks,
  encodePicks,
  featuredCopy,
  featuredFacts,
  gameIndexOf,
  methodNote,
  needsText,
  ordinal,
  pfRank,
  rootForList,
  scenarioRoast,
  simulateField,
  teamBriefs,
  teamOf,
  winProb,
  withFeaturedOdds,
  type FeaturedStory,
  type FieldSim,
  type RootItem,
  type ScenarioSetup,
  type ScoringModel,
  type TeamBrief,
} from "@/lib/scenario-sim";

const JUMPS = [
  { href: "#story", label: "The game" },
  { href: "#games", label: "Pick winners" },
  { href: "#standings", label: "Standings" },
  { href: "#needs", label: "What they need" },
  { href: "#root", label: "Who to root for" },
];

function nameOf(setup: ScenarioSetup, id: number) {
  return teamOf(setup, id).name;
}

function subscribeToUrl(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function readPickParam() {
  return new URLSearchParams(window.location.search).get("p");
}

function noPickParam() {
  return null;
}

function writePicks(next: (number | null)[]) {
  const url = new URL(window.location.href);
  const encoded = encodePicks(next);
  if (encoded) url.searchParams.set("p", encoded);
  else url.searchParams.delete("p");
  window.history.replaceState(null, "", url);
}

export function ScenarioBoard({ setup, initialPicks }: { setup: ScenarioSetup; initialPicks: (number | null)[] | null }) {
  const [model, setModel] = useState<ScoringModel>("season");
  const urlPicks = useSyncExternalStore(subscribeToUrl, readPickParam, noPickParam);
  const decodedUrl = useMemo(() => decodePicks(setup, urlPicks), [setup, urlPicks]);
  const blank = useMemo(() => setup.games.map(() => null), [setup]);
  const [override, setOverride] = useState<(number | null)[] | null>(null);
  const picks = override ?? decodedUrl ?? initialPicks ?? blank;

  const season = useMemo(() => simulateField(setup, { model: "season", n: SIM_COUNT, seed: 7 }), [setup]);
  const espn = useMemo(() => simulateField(setup, { model: "espn", n: SIM_COUNT, seed: 7 }), [setup]);
  const facts = useMemo(() => featuredFacts(setup), [setup]);
  const story = useMemo(() => (facts ? withFeaturedOdds(facts, season, espn) : null), [facts, season, espn]);
  const briefs = useMemo(() => teamBriefs(setup), [setup]);
  const open = model === "season" ? season : espn;
  const locked = picks.some((id) => id != null);
  const standingsSim = useMemo(
    () => (locked ? simulateField(setup, { model, n: SIM_COUNT, seed: 7, forced: picks }) : open),
    [locked, model, open, picks, setup],
  );
  const roots = useMemo(() => rootForList(setup, open, briefs), [setup, open, briefs]);
  const roasts = useMemo(
    () =>
      story
        ? new Map(
            setup.teams.map((team) => [
              team.id,
              scenarioRoast(setup, team.id, {
                brief: briefs.find((row) => row.id === team.id)!,
                field: standingsSim,
                featured: story,
                pfRank: pfRank(setup, team.id),
                picks,
              }),
            ]),
          )
        : new Map<number, string>(),
    [briefs, picks, setup, standingsSim, story],
  );

  function choose(gameIndex: number, winner: number | null) {
    const next = picks.slice();
    next[gameIndex] = winner;
    setOverride(next);
    writePicks(next);
  }

  const sharePicks = setup.games.flatMap((game, index) => {
    const winner = picks[index];
    if (winner == null) return [];
    const loser = winner === game.homeId ? game.awayId : game.homeId;
    return [`${nameOf(setup, winner)} over ${nameOf(setup, loser)}`];
  });
  const shareText = sharePicks.length
    ? `Week ${setup.scenarioWeek} scenario: ${sharePicks.join("; ")}.`
    : `Week ${setup.scenarioWeek} playoff scenarios. Top ${setup.playoffSpots}, wins then points for.`;

  return (
    <>
      <nav aria-label="Scenario sections" className="flex flex-wrap items-center gap-1.5">
        {JUMPS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex h-8 items-center rounded-lg bg-white px-3 text-xs font-semibold text-navy ring-1 ring-line transition-colors hover:bg-surface-subtle"
          >
            {item.label}
          </a>
        ))}
      </nav>

      {story ? <Story setup={setup} story={story} /> : null}

      <Picker
        setup={setup}
        model={model}
        picks={picks}
        featuredIndex={story?.gameIndex ?? -1}
        onChoose={choose}
        onReset={() => {
          setOverride(blank);
          writePicks(blank);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ModelToggle model={model} onChange={setModel} />
        <ShareButton title={`Week ${setup.scenarioWeek} playoff scenarios`} text={shareText} />
      </div>

      <Standings setup={setup} field={standingsSim} roasts={roasts} locked={locked} />
      <Needs setup={setup} field={open} briefs={briefs} roots={roots} />
      <Roots setup={setup} roots={roots} briefs={briefs} field={open} />

      <p className="text-xs leading-relaxed text-slate-600">{methodNote(setup, SIM_COUNT)}</p>
    </>
  );
}

function Story({ setup, story }: { setup: ScenarioSetup; story: FeaturedStory }) {
  const copy = featuredCopy(setup, story);
  const leader = teamOf(setup, story.leaderId);
  return (
    <section id="story" className="scroll-mt-28 overflow-hidden rounded-2xl bg-navy text-white shadow-[0_6px_20px_rgba(12,25,44,0.16)] ring-1 ring-navy-3 yard-lines">
      <div className="p-4 sm:p-6">
        <p className="font-display text-xs font-bold tracking-[0.14em] text-gold uppercase">Week {setup.scenarioWeek} · the game</p>
        <h2 className="mt-2 font-display text-[1.7rem] leading-[1.05] font-extrabold tracking-tight text-balance sm:text-4xl">{copy.title}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/80">
          {leader.name} is {leader.wins}-{leader.losses} with {leader.pf.toFixed(2)} points, {ordinal(pfRank(setup, leader.id))} in scoring.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:max-w-md">
          <DarkStat label="Season model" value={formatPct(story.seasonIfLoss, 1)} sub="Playoff odds after the loss" />
          <DarkStat label="ESPN projections" value={formatPct(story.espnIfLoss, 1)} sub="Playoff odds after the loss" />
        </div>
        <div className="mt-4 grid gap-2">
          {copy.body.map((line) => (
            <p key={line} className="max-w-2xl text-sm leading-relaxed text-white/90">
              {line}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

function DarkStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-3 py-3 ring-1 ring-white/15">
      <p className="text-[11px] font-bold tracking-[0.08em] text-gold uppercase">{label}</p>
      <p className="mt-1 font-display text-3xl leading-none font-extrabold tabular-nums">{value}</p>
      <p className="mt-1 text-xs leading-snug text-white/70">{sub}</p>
    </div>
  );
}

function Picker({
  setup,
  model,
  picks,
  featuredIndex,
  onChoose,
  onReset,
}: {
  setup: ScenarioSetup;
  model: ScoringModel;
  picks: (number | null)[];
  featuredIndex: number;
  onChoose: (gameIndex: number, winner: number | null) => void;
  onReset: () => void;
}) {
  const any = picks.some((id) => id != null);
  return (
    <section id="games" className="scroll-mt-28" aria-labelledby="games-heading">
      <SectionTitle id="games-heading" title="Pick the winners" action={any ? "Reset" : "All projected"} onAction={any ? onReset : undefined} />
      <ol className="grid gap-3">
        {setup.games.map((game, index) => {
          const home = teamOf(setup, game.homeId);
          const away = teamOf(setup, game.awayId);
          const pick = picks[index] ?? null;
          const homeProb = winProb(setup, index, home.id, model);
          return (
            <li key={`${game.homeId}-${game.awayId}`} className={cx("rounded-2xl bg-white p-3 shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 sm:p-4", index === featuredIndex ? "ring-gold-border" : "ring-line")}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm leading-snug font-semibold text-balance text-navy">
                  {away.name} <span className="font-normal text-slate-500">at</span> {home.name}
                </p>
                {index === featuredIndex ? <span className="shrink-0 text-[11px] font-bold tracking-wide text-gold-ink uppercase">Featured</span> : null}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3" role="group" aria-label={`${away.name} at ${home.name}`}>
                <PickButton selected={pick === away.id} onClick={() => onChoose(index, pick === away.id ? null : away.id)} tone="team" className="order-1">
                  <PickLabel name={away.name} abbrev={away.abbrev} prob={1 - homeProb} />
                </PickButton>
                <PickButton selected={pick == null} onClick={() => onChoose(index, null)} tone="projected" className="order-3 sm:order-2">
                  <span className="block text-xs font-bold tracking-wide uppercase">Projected</span>
                  <span className="mt-0.5 block text-[11px] font-medium opacity-80">Sample the model</span>
                </PickButton>
                <PickButton selected={pick === home.id} onClick={() => onChoose(index, pick === home.id ? null : home.id)} tone="team" className="order-2 sm:order-3">
                  <PickLabel name={home.name} abbrev={home.abbrev} prob={homeProb} />
                </PickButton>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function PickLabel({ name, abbrev, prob }: { name: string; abbrev: string; prob: number }) {
  return (
    <span className="flex items-center justify-between gap-2 text-left">
      <span className="min-w-0">
        <span className="block text-sm leading-tight font-bold">{name}</span>
        <span className="mt-0.5 block text-[11px] font-semibold tracking-wide uppercase opacity-70">{abbrev}</span>
      </span>
      <span className="shrink-0 font-display text-lg font-extrabold tabular-nums">{formatPct(prob)}</span>
    </span>
  );
}

function PickButton({
  selected,
  onClick,
  tone,
  className,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  tone: "team" | "projected";
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "min-h-11 cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors",
        selected
          ? tone === "projected"
            ? "bg-navy text-white shadow-xs"
            : "bg-turf text-white shadow-xs"
          : "bg-surface-subtle text-navy ring-1 ring-line hover:bg-white",
        className,
      )}
    >
      {children}
    </button>
  );
}

function ModelToggle({ model, onChange }: { model: ScoringModel; onChange: (model: ScoringModel) => void }) {
  const options: { id: ScoringModel; label: string }[] = [
    { id: "season", label: "Season scoring" },
    { id: "espn", label: "ESPN projections" },
  ];
  return (
    <div className="inline-flex rounded-lg bg-surface-muted p-1 ring-1 ring-line" role="group" aria-label="Scoring model">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={model === option.id}
          onClick={() => onChange(option.id)}
          className={cx(
            "min-h-9 cursor-pointer rounded-md px-3 text-xs font-bold transition-colors",
            model === option.id ? "bg-navy text-white shadow-xs" : "text-slate-700 hover:text-navy",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Standings({ setup, field, roasts, locked }: { setup: ScenarioSetup; field: FieldSim; roasts: Map<number, string>; locked: boolean }) {
  const rows = field.teams
    .map((row, index) => ({ row, team: setup.teams[index] }))
    .sort((a, b) => a.row.avgSeed - b.row.avgSeed || a.team.id - b.team.id);
  const inn = rows.filter((item) => item.row.playoffOdds >= 0.995).map((item) => item.team.name);
  const out = rows.filter((item) => item.row.playoffOdds <= 0.005).map((item) => item.team.name);
  const bubble = rows.filter((item) => item.row.playoffOdds > 0.005 && item.row.playoffOdds < 0.995).map((item) => item.team.name);
  return (
    <section id="standings" className="scroll-mt-28" aria-labelledby="standings-heading">
      <SectionTitle id="standings-heading" title="Final standings" action={locked ? "This bracket" : "Week projected"} />
      <div className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 ring-line sm:p-5">
        <p className="text-sm leading-relaxed text-slate-600" aria-live="polite">
          {inn.length ? <span className="font-semibold text-turf-dark">In: {inn.join(", ")}. </span> : null}
          {bubble.length ? <span className="font-semibold text-gold-ink">Bubble: {bubble.join(", ")}. </span> : null}
          {out.length ? <span>Out: {out.join(", ")}.</span> : null}
        </p>
        <ol className="mt-3 divide-y divide-line">
          {rows.map((item, index) => {
            const record = recordFromField(setup, item.team.id, field);
            const odds = item.row.playoffOdds;
            const status = odds >= 0.995 ? "In" : odds <= 0.005 ? "Out" : formatPct(odds);
            const tone = odds >= 0.995 ? "in" : odds <= 0.005 ? "out" : "bubble";
            return (
              <li key={item.team.id}>
                {index === setup.playoffSpots ? (
                  <p className="py-2 text-center text-[10px] font-bold tracking-[0.14em] text-turf-dark uppercase">Projected cut</p>
                ) : null}
                <div className="py-3.5">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted font-display text-sm font-bold text-slate-700 tabular-nums ring-1 ring-line ring-inset">
                      {index + 1}
                    </span>
                    <span
                      className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-bold text-white ring-1 ring-black/10 ring-inset"
                      style={{ background: item.team.color }}
                      aria-hidden
                    >
                      {item.team.abbrev}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <a href={`/teams/${item.team.id}`} className="block text-sm font-semibold break-words text-navy hover:underline sm:text-[15px]">
                            {item.team.name}
                          </a>
                          {item.team.owner ? <p className="text-xs text-slate-500">{item.team.owner}</p> : null}
                        </div>
                        <span
                          className={cx(
                            "inline-flex h-6 shrink-0 items-center rounded-md px-2 text-xs font-bold ring-1 ring-inset",
                            tone === "in" && "bg-turf-light text-turf-dark ring-turf-border",
                            tone === "out" && "bg-loss-light text-loss ring-loss-border",
                            tone === "bubble" && "bg-gold-light text-gold-ink ring-gold-border",
                          )}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 tabular-nums">
                        {record.text}
                        {record.locked ? " locked" : ""} · {item.team.pf.toFixed(2)} PF · proj {item.row.avgPf.toFixed(0)}
                      </p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted" role="img" aria-label={`${item.team.name} playoff odds ${formatPct(odds)}`}>
                        <div className="h-full rounded-full bg-turf" style={{ width: `${Math.max(2, Math.round(odds * 100))}%`, opacity: odds <= 0.005 ? 0.25 : 1 }} />
                      </div>
                      {odds > 0.02 ? (
                        <dl className="mt-2 grid grid-cols-4 gap-1">
                          {item.row.seedOdds.slice(0, setup.playoffSpots).map((seedOdds, seed) => (
                            <div key={seed} className="rounded-md bg-surface-subtle px-1 py-1 text-center ring-1 ring-line/80">
                              <dt className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">{seed + 1} seed</dt>
                              <dd className="font-display text-sm font-bold text-navy tabular-nums">{formatPct(seedOdds)}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                      {roasts.get(item.team.id) ? <p className="mt-2 text-sm leading-relaxed text-slate-600">{roasts.get(item.team.id)}</p> : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function recordFromField(setup: ScenarioSetup, teamId: number, field: FieldSim) {
  const gameIndex = gameIndexOf(setup, teamId);
  if (gameIndex < 0) return { text: appliedRecord(setup, teamId, []).text, locked: false };
  const game = field.games[gameIndex];
  const decided = game.homeWins + game.awayWins === field.n && (game.homeWins === 0 || game.awayWins === 0);
  if (!decided) return appliedRecord(setup, teamId, []);
  const winner = game.homeWins > 0 ? game.homeId : game.awayId;
  return appliedRecord(
    setup,
    teamId,
    setup.games.map((_, index) => (index === gameIndex ? winner : null)),
  );
}

function Needs({ setup, field, briefs, roots }: { setup: ScenarioSetup; field: FieldSim; briefs: TeamBrief[]; roots: RootItem[] }) {
  const alive = setup.teams.filter((team) => {
    const brief = briefs.find((row) => row.id === team.id);
    const row = field.teams[setup.teams.findIndex((item) => item.id === team.id)];
    return brief?.fate === "clinched" || (row && row.playoffOdds >= 0.02);
  });
  const ordered = [...alive].sort((a, b) => b.wins - a.wins || b.pf - a.pf || a.id - b.id);
  return (
    <section id="needs" className="scroll-mt-28" aria-labelledby="needs-heading">
      <SectionTitle id="needs-heading" title="What they need" action="Teams still alive" />
      <ol className="grid gap-3">
        {ordered.map((team) => {
          const brief = briefs.find((row) => row.id === team.id)!;
          return (
            <li key={team.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 ring-line">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-bold text-white" style={{ background: team.color }} aria-hidden>
                  {team.abbrev}
                </span>
                <h3 className="min-w-0 text-sm font-semibold break-words text-navy">{team.name}</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{needsText(setup, team.id, field, brief, roots)}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Roots({ setup, roots, briefs, field }: { setup: ScenarioSetup; roots: RootItem[]; briefs: TeamBrief[]; field: FieldSim }) {
  const teams = [...new Set(roots.map((row) => row.teamId))];
  return (
    <section id="root" className="scroll-mt-28" aria-labelledby="root-heading">
      <SectionTitle id="root-heading" title="Who to root for" action={field.model === "season" ? "Season model" : "ESPN model"} />
      {teams.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-line">No result moves a team that is still alive.</p>
      ) : (
        <ol className="grid gap-3">
          {teams.map((teamId) => {
            const team = teamOf(setup, teamId);
            const items = roots.filter((row) => row.teamId === teamId);
            const brief = briefs.find((row) => row.id === teamId);
            return (
              <li key={teamId} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(12,25,44,0.05)] ring-1 ring-line">
                <h3 className="text-sm font-semibold break-words text-navy">
                  {team.name}
                  {brief?.fate === "clinched" ? <span className="ml-2 text-xs font-bold tracking-wide text-turf-dark uppercase">In</span> : null}
                </h3>
                <ul className="mt-2 grid gap-1.5">
                  {items.map((item) => (
                    <li key={`${teamId}-${item.gameIndex}-${item.winnerId}`} className="text-sm leading-snug text-slate-700">
                      <span className="font-semibold text-navy">{nameOf(setup, item.winnerId)}</span>
                      {" over "}
                      {nameOf(setup, item.loserId)}
                      <span className="text-slate-500"> · {item.kind === "seed" ? "for seeding" : formatPct(item.swing)} swing</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function SectionTitle({ id, title, action, onAction }: { id: string; title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2.5 font-display text-xl font-bold tracking-[0.03em] text-navy uppercase sm:text-[1.35rem]">
        <span className="h-5 w-1 shrink-0 rounded-full bg-turf" aria-hidden />
        {title}
      </h2>
      {onAction && action ? (
        <button type="button" onClick={onAction} className="cursor-pointer text-xs font-bold tracking-wide text-turf-dark uppercase hover:underline">
          {action}
        </button>
      ) : action ? (
        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{action}</span>
      ) : null}
    </div>
  );
}
