# lib/data/ — infrastructure

- Wraps every side-effecting/external concern: loading the static game data
  (missions, factions, schemes) and reading/writing `localStorage` for persisted
  per-mission progress.
- Static content lives under `content/{missions,factions,schemes}/*.json` and is
  loaded eagerly with `import.meta.glob`; the army builder catalogs
  (`content/units/*.json` + unit/upgrade artwork) use non-eager globs so they
  ship as separate chunks fetched on demand by `contentStore.loadArmy()` —
  keep them out of the initial JS. Progress is stored under the
  `oni-quest-advisor:` localStorage key prefix. Exposes small, typed functions
  (`loadMissions()`, `loadSchemes()`, `loadMissionProgress(id)`,
  `saveMissionProgress(progress)`, ...) — callers (stores) get plain data back and
  don't know _how_ it was fetched or persisted.
- No business/domain logic here. Deciding _which_ Scheme to draw or _validating_ a
  selection belongs in `lib/domain`, not here.
- Asset URLs that **leave the app** (the Discord card's thumbnails) must come from a
  glob with `query: '?no-inline'`: the prod SSR build inlines a globbed asset import
  as a base64 data URI — fine for a browser `<img>`, tens of KB of malformed URL for
  any third party — while static imports resolve to the client's hashed asset URLs.
  Dev SSR serves plain paths, so no local preview shows the difference; only a
  production build does. The glob keys carry the query suffix: strip it before
  normalizing file names.
- The static dataset is loaded here so the source can be swapped later (e.g. for a
  real backend) without touching domain, stores, or components.
- Server seams: `onlineApi.ts` (fetch wrapper for `/api/games/...`, no business
  logic beyond request/response mapping) and `onlineSession.ts` (the seat's
  game-id/seat/token triple in `localStorage` under the same key-prefix convention);
  `tournamentApi.ts` (`/api/tournaments/...`, including the unauthenticated peek the
  join screen uses) and `tournamentSession.ts` (code/role/token/seat) are the same
  pair for tournaments.
