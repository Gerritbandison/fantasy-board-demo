# Chicken League

The board works from committed league snapshots without credentials. With server-side `ESPN_S2` and `ESPN_SWID` configured, `/api/live-scores` overlays team totals and weekly player scores and projections. The board polls once a minute while visible and keeps the snapshot or last good response on failure.

## Pages

- `/` opens `/matchups`. A matchup links to both teams, weekly starters, the series and the bracket. `/share` is the compact scoreboard.
- `/playoffs` tracks the title, third place and the losers ladder. `/scenarios` redirects there in the postseason.
- `/standings`, `/teams` and `/teams/[id]` cover standings, form and team profiles. Append `/roster`, `/trades`, `/h2h` or `/history` to a team URL. Legacy tab hashes still resolve.
- `/squads` compares the rosters represented in the player scoring sample. `/waivers` (formerly `/moves`) and `/trades` cover transactions.
- `/insights`, `/luck` and `/history` cover performance, the luck review and league records.
- `/api/league` and `/api/matchup/[slug]` serve the public, normalized board and matchup preview.

## Weekly refresh

Follow the [refresh checklist](docs/refresh-checklist.md). Keep team names behind `lib/names.ts`.
ESPN matchup period 15 spans NFL weeks 15–16. Period 16 is NFL week 17. Live scores use current points, never an unfinished `totalPoints`. Weekly projections are not two-week forecasts. Do not add successive snapshots together or advance a team on an unfinished leg.

Run `npm run validate:data`, `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run build` before submitting.

## Design system

- **Palette:** light field background (`field`), white cards, a navy app bar and scorecard (`navy`), turf green as the primary (`turf`), gold for leaders and champions (`gold`), and red for losses and injuries (`loss`). Each team has its own avatar color (`lib/league.ts`).
- **Type:** Barlow Condensed for scores, headings, and numbers. Barlow for text. Team names keep their written capitalization.
- **Primitives:** `components/league/ui.tsx` holds `Card`, `PageHeader`, `SectionHeading`, `TeamAvatar`, `Pill`, `Stat`, `MoreStats`, `ResultChip`, and `RangeBar`. `components/league/trail.tsx` holds `ScoreTrail` (against an opponent or the league average). All charts share one y-scale.

## Run locally

```bash
npm i && npm run dev     # http://localhost:43123
npm run build && npm start
```

## Deploy to Vercel

**Production URL:** [https://fantasy-board-demo.vercel.app](https://fantasy-board-demo.vercel.app)

No environment variables are needed. The Vercel project `fantasy-board-demo` is Git-linked: a push to `main` deploys production. Open a pull request for every change, including the weekly JSON refresh.

## Project structure

```
app/
  layout.tsx                 fonts, metadata, viewport (safe-area aware)
  (league)/layout.tsx        app chrome: navy top bar, bottom tab bar
  (league)/page.tsx          / redirects to /matchups
  (league)/matchups/         /matchups (Scores, roast cards) and /matchups/[slug]
  (league)/teams/            /teams directory; team 7's card links to /playoffs
  (league)/teams/[id]/       /teams/[id]
  (league)/standings/        /standings
  (league)/insights/         /insights
  (league)/history/          /history
  (league)/trades/           /trades
  (league)/playoffs/         /playoffs
  (league)/share/            /share
  api/league/                GET /api/league
  api/matchup/[slug]/        GET /api/matchup/:slug
components/league/           nav, UI primitives, score charts, roast cards, matchup page, team tabs, head-to-head, trades, share, TV mode
data/league-all-teams.json   teams, schedule, rosters (source of truth)
data/week-roasts.json        current-week roast cards
data/league-h2h-history.json all-time head-to-head data
data/league-trades.json      processed trades, 2020–2026 (offers are counts only)
lib/league.ts                data types, name-safe mapping, current-week scores
lib/roasts.ts                weekly roast loader for the scores page
lib/stats.ts                 derived league stats
lib/preview.ts               data-generated matchup previews
lib/h2h.ts                   head-to-head loader and formatting
lib/trades.ts                trade loader, verdicts, superlatives (accepted trades only)
lib/roast.ts                 data-driven roast captions
```
