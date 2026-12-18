2# Oni Quest Advisor

Companion web app for the Oni Quest tabletop game. Built to run as an installable app
on any phone (Android/iOS/other) via the browser — a web app, not a
native/platform-specific one. Used on a phone screen during a game session.

## Stack

- SvelteKit (Svelte 5, runes — runes mode is force-enabled project-wide in
  `vite.config.ts`) + TypeScript (strict)
- Tailwind CSS 4 (`@tailwindcss/vite`, forms plugin); Prettier sorts Tailwind classes
  automatically against `src/routes/layout.css`
- Vitest for unit tests (node environment, no browser)
- The local modes run entirely client-side: game data ships as static JSON bundled with
  the app and session state persists via `localStorage`. Online games and tournaments are
  server-backed through `/api/**` (libsql on the Fly volume, SSE change notifications).
- Deploys to Fly.io: `@sveltejs/adapter-node` builds a standalone Node server
  (`build/index.js`), packaged by the root `Dockerfile` and configured via `fly.toml`.

## Domain model

Each entry below carries the invariants that cause a regression when forgotten. The
_descriptions_ live in `docs/` — go there for the full behaviour rather than growing this
section.

- **Season** → top-level grouping of missions. Old seasons stay selectable even when
  outdated.
- **Mission** → belongs to exactly one season: name, lore description, setup items, a map
  (`MapSpec`), Results, optional `important` callouts (rules notes shown alongside Results —
  **not** scored) and quest rules. Ceasefire missions additionally get the automatic
  red-boxed "Ceasefire broken" objective (`CEASEFIRE_OBJECTIVE`, added by
  `getScoreableResults`): −4 VP per breach, scoreable 3 times. **Their own Results carry no
  Round-1 objectives** — the ceasefire forbids VP in round 1, guarded by
  `data/missions.spec.ts`. Marker rulers (`showRuler`) are measured from the **nearest** map
  edge (`rulerAnchor`) — always the shortest path a player would actually measure (≤ 18", one
  of the 4 corner combinations); **never revert to measuring from top-left**.
  Spec: `docs/technical-spec/02-mission-data-format.md`, `03-map-rendering.md`.
- **Faction** → a player-selectable side with its own 20-card Scheme deck; cards can be shared
  across several decks. A `common` pool for cards in every deck exists (`COMMON_FACTION_ID`)
  but **no card uses it** — `shared.json` means "in 2+ decks" and its cards enumerate explicit
  faction ids instead.
- **Scheme** → secret objective card drawn from a faction's deck. Draw count depends on
  intelligence: **≤13 → 2, 14–15 → 3, ≥16 → 4**. Cards have `factionIds`, `copies` (physical
  copies — uniform or per-faction overrides, e.g. Virtuous Commander: 4 Helian / 2
  elsewhere), `maxIncrements`, and either a uniform `vpPerIncrement` or per-box
  `incrementVp`. **Rulebook wording "X VP (to a maximum of Y)" with multiple boxes ⇒
  `incrementVp`** (e.g. `[2, 1]`), never a flat `vpPerIncrement` that would overshoot the cap.
- **Faction roster** → six factions, each deck exactly **20 physical cards** drawn from 27
  unique ones: Helian League, Empire of Soga, Coalition of Thenion, Sand Kingdoms, Monster
  Factions, Adventurers' Guild (no exclusives — its whole deck is shared). One
  `schemes/<faction>.json` per faction's exclusives; **a card moves into `shared.json` as soon
  as a second deck gets it**. Spec: `docs/technical-spec/04-scheme-data-format.md`.
- **Army Builder** → separate top-level feature (own screens, in-memory only): pick one of 7
  factions and build a list under a format cap (**Standard 85 / Roster 125**). **Every copy of
  a unit is its own `ArmyEntry`** (own id, independently mountable/removable). Unit content is
  generated: `scripts/importUnits.mjs` reads the producer dump in `data-import/units.json` and
  writes `content/units/*.json` plus the centralized catalogs (classes, skills, traits, combat
  arts, spellcrafts, spells, stratagems, items, upgrades) — **re-run on every producer update
  and review the diff**. Invariants:
  - Units carry points, a copy `limit`, an 11-key statline (`STA`…`M`, **null** when a model
    has no value), and a **required `size`** on the ordered `ArmyUnitSize` ladder
    (`small`…`epic`). **Sizes are compared by rank**, because every size rule is a ceiling or
    a "two Sizes larger" test. The importer **throws** on an unknown label — content JSON is
    loaded behind a type assertion, so a bad value is invisible to `npm run check`.
  - `upgradesLocked` marks the rulebook exceptions (Tomoe, Kogetsu, Seigen, Tharos, Anari,
    Na'ra, Chiyohime, Chanra).
  - **`specialRules`** (the producer's `abilities_additional_info`) is a rule belonging to no
    catalog — neither Skill, Trait nor Stratagem; 14 of 63 models carry one. **One paragraph per
    block**, because `normalize` folds line breaks and three models carry two distinct rules, and
    rendered below Stratagems behind its own divider. Adding it (or any field) to a unit shifts no
    army-code index: `catalogFingerprint()` hashes ids and mount pairings only.
  - **Standard upgrades**: per-copy picks; slots = 1 + Resourceful level + Pouch count;
    faction access (four main factions own + neutral; oni/goblin/guild neutral-only). Effects
    include `costReduction` (Devotion: Paimon discounts every other upgrade army-wide by 1,
    min 1), spellcraft level-ups and `choice` upgrades; selections persist on the entry
    (`spellcraftChoices`, `upgradeChoices`). The two Kassen Buki carry a **conditional cost**
    (`costIfPrimaryWeapon`, curated in the importer): Yari-tsukai 1 instead of 2 on a
    Spear-primary model, Daikyuu-tsukai 2 instead of 3 on a Short Bow — read against the
    **base** unit's first weapon-category inventory slot, never the upgraded one (the upgrade
    replaces that weapon itself). Unassigned pool rows keep the catalog price.
  - **Roster format** (internal id `'roster'`, renamed from `'tournament'` — `decodeArmy`
    still reads the legacy `t` character and `savedArmyFormat()` folds an old save's string):
    units keep mounts but carry **no** upgrades; the faction's upgrade catalog becomes a
    separate equipment pool (`rosterPicks`). Switching Standard↔Roster with a non-empty list
    asks for confirmation and clears it. Saves carry a `format` field (absent = standard).
  - **Cutting a roster to a match list** (`domain/armyConstraint.ts`): three budgets — copies
    per unit, **mounted** copies per unit, assignable copies per upgrade id. The pool records
    no target and no selection, so which copy gets which upgrade is always the player's
    choice. Adds a `'roster'` block reason **after** `'limit'`, so the tighter of the two
    wins. Nothing gates the point cap (the free builder never did) — `acceptCut()` refuses an
    over-cap list instead.
  - NEUTRAL-tagged units are available to every faction **except the monster ones**
    (`NON_NEUTRAL_FACTION_IDS`); mounts are never recruitable standalone. A mounted model
    counts as the **mount's size** (`effectiveUnitSize`) — because mounting can invalidate a
    size-capped pick, `mountToggleConflicts` lists what the toggle would drop and the page
    confirms before `toggleMount` removes it. It also plays with the **mount's rules folded
    in** (`effectiveMountedUnit`, exposed as the row's `effectiveUnit`): one model, so the
    card and any rules lookup read the union of Skills, Traits and natural weapons (a shared
    level takes the higher, one inventory slot per item id). **Army math and the Guildhall
    export keep reading `upgradedUnit`, the rider alone** — their formats hold rider and mount
    apart, and the export writes two unlinked entries, so the merged inventory would hand
    their builder the mount's weapon twice.
  - **Army codes** (`domain/armyCode.ts`): base36 indexes into the sorted content catalogs
    behind a version char + **FNV-1a roster fingerprint**, so codes from a different roster
    are rejected loudly instead of decoding wrong units. `importArmy` replays every pick
    through the domain guards, so **an import can never be invalid**.
  - **Saved armies**: `{ id, name, factionId, code, createdAt, format?, rosterId? }` under
    `oni-quest-advisor:saved-armies` — the code carries the whole list, so a save is metadata
    plus code, and it shares the fingerprint check. A **roster sublist** is a Standard save with
    `rosterId` pointing at its roster ("List against Goblins"): cut from the Load Army dialog's
    Roster tab (✂), edited in place inside the parent's budgets, nested under their roster in the
    mission picker and offered in online prep. Deleting a roster **keeps** its sublists as
    standalone Standard saves (pointer dropped). Saved **standard** armies also feed the mission
    flow as a `pickedArmy` snapshot; hot-seat has one pick and one Army view **per seat**, and two
    seats may attach the same save — their vitality maps stay separate.
  - **The Guildhall export** (`domain/guildhallExport.ts`) serializes a code into Freecompany's
    builder format. It consumes `resolveArmyEntries` rows — an exported army and our Army view
    must be the same army — and **must write every `ArmyUpgradeEffect` kind**: `unsupported-effect`
    is a tripwire and the audit test derives its expectation from that union, because the
    round-trip against their exports stayed green while four kinds were silently dropped. Its
    ~600 KB catalog lives at `lib/server/guildhall/catalog.json` (generated by
    `scripts/importUnits.mjs`, minified, `.prettierignore`d) — under **`lib/server`** so a client
    import is a build error, since `lib/data` content reaches the phone through an eager glob.
    The importer also stamps the **producer's row ids** onto units, upgrades and items;
    `catalogFingerprint()` hashes no such field, so codes already in the wild still decode.

  Specs: `docs/functional-spec/08-army-builder.md`, `docs/technical-spec/05-army-data-format.md`.

- **Rulebook** → generated static content, **never hand-edited**:
  `scripts/dumpRulebookLines.mjs` (a pdf.js line dump of `data-import/rulebook.pdf`) →
  `scripts/importRulebook.mjs` → `data/content/rulebook/rulebook.json`, which the screen and its
  component share as a **lazy chunk** so the menu never pays for the book. Every repair of the PDF's
  damage (the book's small-caps arriving as `Front oF thE CArd`, diagram callout numbers glued onto
  prose, two-column pages whose columns interleaved) is a **reviewed table** that warns when it
  stops matching — and the fragment rule is **strip-or-drop**, because a prefix-drop once deleted a
  whole sample-card key (`Reaction).` was welded to the front of 13's paragraph). Four reference
  chapters (CLASSES, SKILLS, TRAITS, COMBAT ARTS) are generated **from the army catalogs** instead
  of the dump, which is also what gives the book live cross-references through `rulesLinkPopup`;
  chapters the dump destroyed outright (14's item tables, STATES, GLOSSARY) are transcribed from
  the page. Blocks are typed (`p`/`h`/`sub`/`list`/`terms`/`ladder`/`aside`/`table`/`figure`), a
  paragraph may carry `segments` alongside its flat `text`, and its overlays render at the **screen
  root** because the reading strip is translated.
  Spec: `docs/technical-spec/07-rulebook-content.md`.

- **Spellbook** → in-game reference overlay on the three trackers (solo, hot-seat, online —
  tournament matches included): an emerald right-edge tab, label rotated −90°, opens a right
  slide-in panel over a darkened backdrop listing **every spell grouped by school**
  (`spellbookSchools`: schools alphabetical, spells element-then-level-then-name, Elder first). Catalogs load **lazily on
  first press** (`contentStore.loadSpellbook()` — spells + the five rules catalogs, since online
  never loads army content otherwise). Outside press / Escape close; tab and panel ride at the
  **screen root**. Effect links open the unit card's rules-popup stack (`rulesLinkPopup`), and
  elements wear the shared chip recipe (`elementAccent.ts`, the spellcraft popup's too); stat
  costs print without a model value (`spellCostLabel`) — the book holds no unit.
  Spec: `docs/functional-spec/12-spellbook.md`.

- **Schemebook** → the Spellbook's lilac sibling (`bg-violet-300`, black label), stacked **above**
  it on the right edge with a 12 px gap: every scheme grouped by faction (`schemebookDecks`:
  factions alphabetical, cards title-sorted), each scheme panel framed in its faction's colour
  (`factionAccent.ts` — the five army RAL hues plus **Goblin mint for Monster Factions**, the
  combined deck with no army colour; a spec guards the shared five against the army configs).
  **Shared cards repeat under every deck that holds them.** Core content, so no lazy load; same
  slide/close contract as the Spellbook. Spec: `docs/functional-spec/13-schemebook.md`.

- **Hostile Book** → the amber sibling **below** the Spellbook tab (12 px gap, top edge 76 px
  below the vertical centre): the double-printed **hostile-behaviour cards** for models that
  appear as neutrals (three summon tokens plus six recruitable models first). Each card opens on its **Active** side; a flip
  icon top-right turns it to **Reactive** — both faces grid-stacked in one cell (the card keeps
  the taller side's height), 400 ms `rotateY`, hidden face `inert` + `aria-hidden`,
  reduced-motion instant. The icon top-left opens the model's **centred `UnitCard`** framed in
  the book's amber via `accentOverride` (a neutral is not a summon, so not the lilac).
  Directives carry live links through `hostileLinkPopup`: spellcraft links resolve to the
  spells **that model** casts, named-spell links to that one spell with costs against the
  model, item links to effect text, the rest through `rulesLinkPopup`; unresolvable words stay
  plain. Content is **hand-authored** (`data/content/hostiles/*.json`,
  no producer dump), guarded by a content spec that fails on any link that does not resolve or
  any rule the model does not carry. Lazy `loadHostileBook()` rides `loadArmy()` — the book
  needs units, items and stratagems, not the Spellbook's minimal pull.
  Spec: `docs/functional-spec/14-hostile-book.md`.

- **GameMode** → `'solo' | 'two-player'`, tracked in `navigationStore.gameMode`. The menu is two
  levels: `main-menu` (**Army Builder**, **Rulebook**, **Start a Game**) → `game-mode`
  (the four ways to play). The third of those, **"Dynamic 2 Player Online Game"**, opens the
  server-backed online flow — its own screens, not part of `GameMode`.
- **MissionProgress** (solo) → checked objective counts, the chosen Scheme, a `schemeDraft`
  (faction/intelligence) that **survives deleting the chosen Scheme but not a mission
  `Reset`**, `currentRound` (manual, clamped to `MIN_ROUND`..`MAX_ROUND` = 1–5), `pickedArmy`
  (a **snapshot** — `{ name, factionId, code, format? }`, shared with the online seats and
  tournament registrations; read the format through `pickedArmyFormat()`) and `vitality`
  (entry id → `{ hp, sta }`, **absent = full**). Life overheals to double its base, the extra
  hearts blue. Total VP is capped at `MAX_TOTAL_VP` = 10.
- **Battle Flower** → one army copy drawn as its icon in a circular orb ringed by two half-rings
  of boxes: STA (yellow) on the left, HP (red) on the right. The ring always carries the
  **base** stat's boxes — a lost point empties its box from the bottom end and an overhealed
  Life **repaints** its extra points blue from the top end (an over-Stamina violet), so the ring
  never grows (`vitalityRingStates`). The States a copy carries hang off the flower as a **band of orbs over its
  shoulders**, just outside the ring — four slots down the left, four down the right, own glyph
  in its own colour, a `+n` chip in the last right slot past eight, absent on a clean copy,
  display-only. One flower per copy; a mounted copy is one flower on the mount's
  stats. Hot-seat's Army view is one panel split into a sky and an orange half, one flower per
  row, and **two gestures with two jobs** (reworked 2026-10-11). A **tap opens the Self
  Interaction dialog** — the same shell as the cross-model panel but with **one model, inert, at
  the top** between two _Self Interaction_ labels, and six buttons below: Assign Damage, Assign
  Healing, Assign/Remove Status, Assign/Remove Buff (_inert_), Model Info and Activation
  Management. The model at the top is a picture, not a control — no box taps, no tap-for-card — so
  every self action is a button: Damage/Healing open the shared **amount pad** (a calculator grid
  1…9 + OK, tinted red/green) and land on the dialog's own model; Status opens the shared **boxed
  State picker** (fourteen orbs, tooltip, Accept) whose Accept writes the draft to that model;
  Model Info opens the `UnitCard` above the dialog; Activation Management opens a **−1 / +1 /
  Accept** box that commits the net Stamina change (`onStamina`, over-Stamina to double the base)
  and walks the bars. **A drag acts on another model**: lifting a strip flower past an 8px
  threshold fades the States bands, follows the finger with a measured clone at the screen root
  and rings the hovered flower with a crosshair; dropping on one opens the **Interaction panel**
  (origin left, target right, an _Interaction_ arrow between), dropping on nothing returns the
  clone and fades the bands back. The panel offers seven actions regardless of friend or foe —
  Assign Damage, Assign Healing, Assign/Remove Status, Assign/Remove Buff (_inert_), Deal Stagger,
  Deal Stun, Trade Item (_inert_) — the first three reusing the pad and the boxed State picker,
  Stagger and Stun a confirmation; on confirm the glyph flies origin→target, the commit lands in
  the target seat's vitality map and its boxes walk before the panel folds. **Stagger spends one
  activation, Stun every one** (`vitalityAfterStagger`/`vitalityAfterStun`) — Stamina only, no
  State of their own; the self dialog swaps those three for Model Info and Activation Management.
  Both dialogs render at the screen root because the strip's transform traps `fixed` overlays. A
  drag is never the strip's view-swipe and never a self dialog (the click it leaves is swallowed).
  Incapacitated is **not a pick**: zero Life forces it (with Crouched) onto a living model and
  straight **Dead** onto an Undead one, a heal of at least 1 drops it again, and a second hit on a
  fallen model kills it; Dead — a pick of its own, never sharing a copy with Incapacitated — stays
  reachable because any flower is a valid drop target and the self dialog acts on its own model.
  Neither rides the band: the fallen wear a **yellow wash with the Incapacitated glyph** on their
  icon, the Dead a **red wash with the skull**.
- **OpenGame** (solo and hot-seat) → `{ missionId, mode }`, the marker that a local run is
  live, and the reason the app can offer to resume. The stored `mode` decides which progress
  store and which tracker the resume lands in; **records written before hot-seat joined the
  lifecycle carry no mode and read as solo**. Abandoning deletes it **and** that run's saved
  progress, so a run either resumes whole or is gone. Online has no equivalent — its state
  lives on the server.
- **TwoPlayerMissionProgress** → a `PlayerProgress` per seat plus a shared `currentRound` and
  `activePlayer` — the seat holding the phone, **persisted on every swap** so a reload resumes
  on it rather than leaking Player 1's hidden scheme (saves written before the field read as
  `player1`). Each seat is the shared `SeatProgress` (checked objectives, scheme, schemeDraft,
  `schemeRevealed` — the same shape online's seats use) plus two local-only fields:
  `pickedArmy` and `vitality`. Loaded through `hydrateTwoPlayerProgress()`, never by spreading
  a stored record — a shallow spread would leave a field added later as `undefined`.
  Objectives and schemes are tracked **per active seat**: Results binds to `activePlayer`, and
  only the active player sees their scheme (the other sees "Hidden" or "No schemes"). "Reveal"
  is permanent. **Only Player 1 may move the round.** The violet **Swap Player** button runs a
  6-second countdown then flips `activePlayer`; it is hot-seat's only game-level action —
  **there is no Reset**, a fresh play is Return → Abandon → re-pick. Per-seat VP is capped
  independently.
- **OnlineGameState** (server-authoritative; `domain/online.ts`) → statuses
  `lobby`/`active`/`finished`/`closed` × phases `armies`/`prep`/`setup`/`playing`. A game is
  **born set up** — the creator picks mission and army on a frontend-only draft screen and
  **Open Lobby** is the first server call — and Start Game is gated on both seats' **Ready**.
  Invariants:
  - **The preparation steps are phases, not statuses**, because `cleanup.ts` buckets retention
    by status literal — a new status would match no bucket and **leak forever**.
  - A seat carries a registered `army` and a **`combatArmy`**; `createEmptySeat` sets the
    latter to the registration when that is already Standard and to `null` for a Roster, which
    is what makes a seat read _"Needs a match list"_.
  - `leavePrep` seeds each seat's Scheme **faction from its combat army** via
    `schemeFactionForArmy()` and its **intelligence from the Leader's INT**, as a transition
    rather than a client call, so no seat can draw from a deck its army does not belong to.
    There is no `/draft` — the app knows both numbers.
  - **`schemeFactionForArmy()` is the monster-faction bridge**: five of the seven army ids are
    also scheme ids, but Oni Clans and Goblin Wartribes have no deck of their own — they are
    the two halves of Monster Factions and share its deck. Note `PublicSeatState.factionId` is
    a **scheme** faction (6 ids) while `army.factionId` is an `ArmyFactionId` (7 ids); they
    overlap on five and resolve against different catalogs.
  - **`startGame` is a total function** — a caller that forgets readiness gets no error, it
    silently keeps a lobby. Test fixtures go through a `readyUp()` helper.
  - The **client declares** the Leader's M and INT, because the game flow loads no army catalogs
    and cannot compute effective stats from a code — the same "client's word" ruling army
    legality rests on. Only those two numbers are published, only from `setup` on; the
    identity never travels.
  - Revealing a scheme is **one-way, at any moment** in a running round, behind a
    confirmation; hidden schemes earn no scheme VP.
  - The visibility filter (`viewForSeat`/`toPublicSeat`, which takes a `SeatReveal` record so
    a caller cannot forget to decide either half) publishes `rosterCode` only once the game is
    out of the lobby **and** the registration is a Roster — **a Standard registration's code
    is withheld forever**, and the cut army's code never leaves the server. `ready` and
    `combatReady` _are_ public, because leader buttons are gated on them.
  - **There is no `hydrateOnlineGameState`.** Online state is one server-side JSON document
    with no migration mechanism, so a shape change means **wiping the database**, not merging.
  - **The flower board's vitality is the interaction log folded**, not a state field: every
    commit is a `vitality-committed` row in `game_events` (round server-stamped), both devices
    fold the log into their boards (`foldHistory`), and an undo is an appended
    `vitality-reverted` that the fold skips — **actor-only, and only while their action is still
    the last one**. Each seat **publishes its own combat list as board entries** once the round
    runs (`publishedRoster`, exposed as `combatRoster`), because the server cannot derive entry
    ids from a code: the composition opens at play, the code never travels. Online, **only your
    own flowers lift and open the Self Interaction dialog**; the opponent's are drop targets.

  Spec: `docs/functional-spec/07-online-two-player.md`,
  `docs/technical-spec/06-online-architecture.md`. `MULTIPLAYER_PLAN.md` (local-only) is
  design history.

- **Tournament** → an event run by a Tournament Organizer (TO).
  Configuration is a **local three-pane wizard** on a `TournamentDraft`
  (`domain/tournament.ts`, panes in `TOURNAMENT_SETUP_STEPS`): basics, Missions & Tables,
  Overview. **Nothing is persisted or sent while configuring**; Create Tournament first shows
  the retention notice (data kept 48 hours _after the tournament concludes_ so a report can be
  generated) and only then makes the first server call. The field is **4–32 stepping in
  pairs** — an even field needs no bye rule — and a playing TO **holds one of those seats**
  rather than adding to them, and must attach a Roster army to continue.
- **TournamentState** (`domain/tournamentEvent.ts`) → the server-authoritative event: status
  `lobby`/`active`/`concluded`/`closed`, the configuration, and one seat per pairing slot.
  Pure `create`/`join`/`leave`/`cancel` transitions with `can*` guards, plus
  `viewForTournamentToken` (organizer and seated players see army **names and factions**,
  never codes or tokens) and `peekTournament` (what the join screen may show before joining).
  Invariants:
  - Players arrive through `/tournament-join/[code]`; **Join takes the first free seat** — a
    full field refuses joins, there is no waitlist and no per-join approval. A seat session is
    stored under `oni-quest-advisor:tournament-session`.
  - A stored session makes the next app start **prompt** rather than drop the player in, and
    **Abandon is the only way out and always calls the server** — a participant frees their
    seat (`/leave`), the organizer cancels (`/cancel` → status `closed`, **seats kept** so
    every device still authenticates). There is no local-only exit, because that is what
    stranded seats. Players may not leave once the event is `active` (a seat in a pairing
    needs a forfeit rule first); the organizer may still cancel it.
  - `/start` needs **≥ 2 registered players with at most one seat empty** — the configured
    tables must all get a pairing, and one empty seat is exactly the BYE's case. An **occupant**
    is `{ kind: 'seat', seatIndex }` or `{ kind: 'bye' }`; the BYE is a first-class occupant
    the organizer assigns like anyone else.
  - **The assignment gate is not just "everybody assigned"**: with four tables and six
    players, 2/2/1/1 assigns everybody and still strands two of them without an opponent, so a
    table holding a single occupant blocks Start Round.
  - **A round walks `setup` → `game` → `scoring`** (`TOURNAMENT_ROUND_PHASES`) and the phase
    is server state. `/start-round` moves it to `game`, which **locks the tables** for
    everybody — a pairing cannot change under a match being played, and there is no way back.
    `scoring` is **nobody's click**: the round lands there when its last table reports, and from
    there the organizer's `/next-round` (or `/conclude` after the last mission) is the only way on.
  - **A table's match is an ordinary online game the tournament owns.** `round.tables` and
    `round.matches` are parallel arrays created together; the game id is **derived**
    (`tournamentGameId` = `CODE-R{round}T{table}A{attempt}`), never allocated, so two devices
    pressing Enter Game at once aim at one row — the second insert meets a primary-key conflict
    and joins the first game. `createTournamentGame` fills **both seats** from the registrations
    (no join, no invite code, mission from the round), and `/enter-game` re-mints the caller's
    seat token, which is the recovery path for a device that lost its session. A finished game
    reports its VP into the **cumulative** standing (`recordTableResult`, idempotent — a stale
    game auto-finished by retention and a leader's last click can both arrive); the table's
    occupant order _is_ the game's player1/player2 order. A closed game **replays** (the attempt
    bumps, giving the replay a fresh id) — there is no organizer score override. A BYE table is
    settled at round start with `BYE_VICTORY_POINTS` = 5, so it never holds a round open.
  - **The megaphone** (`state.messages`, newest first, capped, each with `readBy`) reaches a
    player inside the match it interrupts: per-table composers on the round board plus a
    broadcast in the organizer's header, and an inbox in a player's header on the board and on
    all six online screens. Messages belong to the round they were sent in; reading is per seat.
  - **A concluded event frees no seat.** Its exits (Leave / End Tournament) are local-only,
    because a freed seat would drop that player out of the archived standing the 48-hour report
    window exists to keep — which is also why `/leave` still refuses after the conclusion.
    `completedRounds` (pairing, results, cumulative totals) is the report's raw material.
  - **The report is a client-side PDF** (`domain/tournamentReport.ts`, on the shared writer in
    `domain/pdf.ts`): the organizer's conclusion screen fetches `GET /report` — organizer token
    only — which returns the archived rounds **plus every played match's interaction log** under
    its derived game id; the device folds the event-wide damage/healing rankings (model with its
    owner in brackets, self-recorded hits unattributed, undone out) and downloads. Nothing is
    persisted; a table nobody entered reports an empty log rather than failing.
  - The roadmap (`tournamentRoadmap`) is **derived, not stored**: three steps per configured
    mission plus a final conclusion.
  - **The QR symbol is encoded in-app** (`domain/qr.ts`: byte mode, EC level M, versions 1–13,
    mask 0, rendered as SVG) — no third-party generator, because the link is the credential to
    join. Versions 7–13 (version-info blocks, alignment tables, 16-bit byte counts from v10)
    arrived with the army share QR; the builder's **Share Army** dialog offers code, Chiyo
    command text and that QR.

  Spec: `docs/functional-spec/09-tournament.md`.

## Architecture

Layered structure. Dependencies only point downward — never sideways, never up.

```
src/
  routes/          → presentation: the page(s), just wire stores to components
                      (+ api/games/**, api/tournaments/**, api/discord/** and
                      api/guildhall-export endpoints)
  lib/
    components/    → presentation: reusable UI pieces (props in, callbacks out)
    stores/        → application/state layer (class-based singletons)
    server/        → server-only: SQLite persistence, SSE, auth, rate limiting
                      (online games and tournaments), the Discord interactions handler
                      and the generated Guildhall catalog artifact
    domain/         → domain: types + pure logic functions (shared client/server)
    data/            → infrastructure: content loading + localStorage/API wrappers
```

Rule of thumb: **routes → components/stores → domain/data**; for the online API:
**routes/api → server → domain**. `server` never imports stores/components.

- `domain` never imports from `stores`, `data`, or Svelte; no `window`/`document`,
  no `Math.random()`/`Date.now()` — randomness/time are injected (`Rng` parameter)
  so every function is pure and unit-testable.
- `data` never contains business logic. Static content is loaded eagerly via
  `import.meta.glob` from `src/lib/data/content/{missions,factions,schemes}/*.json`; unit
  content is generated by `scripts/importUnits.mjs`. The `localStorage` keys, all prefixed
  `oni-quest-advisor:` — `mission-progress:<id>` (solo), `2p-progress:<id>` (hot-seat),
  `open-game` (the single live-run marker, with its mode), `saved-armies`, `online-session`,
  `tournament-session`, `notice:<id>` (one-time acknowledgements). The remote seam is
  `onlineApi.ts` / `tournamentApi.ts` (fetch wrappers over `/api/games/...` and
  `/api/tournaments/...`, the latter including the unauthenticated peek the join screen
  uses).
- `stores` are classes in `.svelte.ts` files (`armyBuilderStore`, `contentStore`,
  `navigationStore`, `missionProgressStore`, `twoPlayerProgressStore`, `onlineGameStore`,
  `tournamentStore`, `tournamentEventStore`), exported as singletons from `stores/index.ts`.
  They orchestrate — decisions live in `domain`, side effects in `data` — and expose
  purposeful methods, not raw mutable state. `onlineGameStore` and `tournamentEventStore` are
  **server-driven**: they send intents to the API and refetch the visibility-filtered view
  (SSE notifications trigger refetches), and **never mutate game state locally**. Persisted
  progress is loaded by merging onto empty defaults (`domain.createEmptyProgress()` for solo,
  `domain.hydrateTwoPlayerProgress()` for hot-seat, which merges **each seat** separately) —
  keep that pattern when extending either progress type. `navigationStore` owns
  `builderReturn` — `borrowArmyBuilder(returnScreen)` hands
  the army builder to another flow (the online prep step cutting a roster) so both its exits
  go back there instead of the faction select, which is the builder's usual way back.
- `routes` (`+page.svelte`) switches screens on `navigationStore.screen` and wires store
  state/methods to component props/callbacks. It holds no business logic, no direct
  `fetch`/`localStorage` and no new type definitions. Two things are easy to get wrong: the
  `online-game` id renders **six** different views chosen by the fetched state rather than by
  a click, and the tournament screens follow the fetched event **status** through an effect —
  so a leader's or organizer's action moves every device without a reload. On mount the page
  resumes a stored online seat, then a stored tournament seat, and otherwise offers to resume
  an open local game. `api/**/+server.ts` are thin handlers over `lib/server`;
  `api/health/` is the unauthenticated ops probe; `join/[code]/` and
  `tournament-join/[code]/` are the invite-link entry points. Cross-cutting API concerns (body
  cap, rate limits, request logging) live in `src/hooks.server.ts`. `+layout.svelte` renders
  the fixed background, the fixed site-info chrome (`SiteInfo`: a round **i** button on the main
  menu opening the fan-project disclaimer and artwork credit as a popup, plus the
  `__APP_VERSION__` pill beside it — both main-menu chrome that fade with the menu; the version
  is injected by `vite.config.ts` from `package.json`; **bump the version there for releases**),
  the one-time `PrivacyNotice` and
  the `BootScreen` — whose `booting` flag must start **true**, because that is what puts the
  overlay in the server-rendered HTML and therefore in the first paint, before any client
  script runs.
  The full screen map is `docs/functional-spec/01-navigation-flow.md`.
- `components` are presentational: `$props()` in, callbacks up. Avoid importing stores
  directly — the page wires them. Domain _types_ are fine for prop typing, domain _logic_ is
  not. Rules that have caused regressions:
  - Seat colours (P1 sky / P2 orange) come from `playerAccent.ts` as **literal class strings**
    — never build them by interpolation, Tailwind only sees whole names.
  - **Full-height screens** (`ArmyBuilderView`, `MissionDetail`, `MissionDetailTwoPlayer`,
    `OnlineTracker`) are an `h-dvh overflow-hidden` root with a pinned header and per-panel
    `overflow-y-auto overscroll-contain` lists. Going back to `min-h-dvh` makes the document
    the one scroller shared by all panels and strands the player far below a short panel after
    scrolling a long one. Every other screen scrolls the document normally.
  - **Any transformed _or_ backdrop-filtered ancestor becomes the containing block for a
    `fixed` descendant**, so overlays render as siblings of `Panel` with the parent holding
    the open state — or better, at the screen root. This has shipped as a regression twice
    (the sliding strip's `translateX` trapped `RuleCalloutDialog` off-screen behind its own
    backdrop). See `docs/technical-spec/01-visual-theme.md`.
  - `ScreenHeader` is the shared top bar for every screen with somewhere to go back to; its
    actions container wraps so a four-up switcher fits a 320 px phone, and its red ← Return is
    `shrink-0 whitespace-nowrap` (squeezed by a wide switcher it used to wrap onto two lines
    and silently grow every header). On a live online screen Return **keeps the seat session**
    so the next launch resumes; only terminal exits — End game, a closed/finished lobby's
    Return to Main Menu, the reconnect-error button — drop it.
  - Svelte **eats whitespace at an inline `{#if}` boundary**: `every player{#if odd} and the
BYE{/if}` renders as "playerand the BYE".

Each layer folder has its own `CLAUDE.md` with the specific rules for that layer —
read it before adding files there.

## Conventions

- TypeScript strict, no `any`. Domain types in `lib/domain` are the single source of
  truth — don't redefine
  `Mission`/`SchemeCard`/`MissionProgress`/`TwoPlayerMissionProgress`/`SeatProgress`/
  `PlayerProgress` shapes elsewhere.
- Svelte 5 runes only (`$state`, `$derived`, `$props`) — no legacy
  `writable`/`export let` style.
- Mobile-first, touch-friendly layouts, large touch targets. Visual theme: dark,
  cold, blueish; outlined buttons; translucent "frosted glass" panels (see
  `docs/technical-spec/01-visual-theme.md`). In 2-player mode, Player 1 uses the
  standard sky-blue accent and Player 2 uses orange — the pair is defined once in
  `components/playerAccent.ts` (`SEAT_ACCENTS`, `PLAYER_SEATS`) and every component
  that shows a seat reads its recipe from there. The `.neon-border` utility in
  `layout.css` (reduced-motion aware, `prefers-reduced-motion` falls back to a static
  glow) marks **one** entry point at a time — no menu button carries it since the
  November 2026 menu restructure dropped the Solo beam; its live users are the hot-seat
  Swap Player button (`.neon-violet`, violet being the swap mechanic's hue) and a Battle
  Flower's summon ring.
- Prefer pure functions in `domain` over logic in components/stores/routes. Game
  rules (draw counts, clamping, VP math, unique draws) belong there, covered by a
  colocated `*.spec.ts`.
- Formatting is Prettier: tabs, single quotes, no trailing commas, print width 100.
  Run `npm run format` rather than hand-formatting.
- Repo files are committed with LF endings (Prettier enforces LF). `.gitattributes`
  (`* text=auto eol=lf`, `*.png`/`*.jpg` binary) pins LF checkouts on every machine,
  so `core.autocrlf=true` on Windows no longer produces phantom `git status` noise.

## Commands

- `npm run dev` — dev server (http://localhost:5173) · `npm run build` /
  `npm run preview`
- `npm run check` — svelte-kit sync + svelte-check (type check, strict)
- `npm run lint` — prettier --check + eslint · `npm run format` — prettier --write
- `npm run test` — vitest run (tests: `src/**/*.{test,spec}.ts` — `lib/domain`,
  `lib/server`, `lib/stores`, plus a mission-content spec in `lib/data`)

After code changes, verify with `npm run check`, `npm run lint`, and `npm run test`.
**`npm install` is blocked on this machine** — no new dependencies.

## Git & releases

- Day-to-day work happens on **`develop`** (remote: GitHub `Maevy/Oni-Quest-Advisor`).
  Releases fast-forward merge `develop` into `main`, tag **`vX.Y.Z`** (annotated),
  and push branch + tag. Commit messages here are detailed by design — they are the
  authoritative record of why a change was made.
- Current release: **v0.18.0** (2026-12-18 — **roster sublists**: a Standard match list saved
  attached to a Roster via an additive `SavedArmy.rosterId`, cut from the Load Army dialog's Roster
  tab, edited in place inside the parent's budgets, nested under their roster in the mission picker
  and offered in online prep, shared as a plain Standard list via a Share button beside Accept),
  tagged on `main` with **no database wipe** — client-only. v0.17.2 (2026-12-16) was the
  **Kassen Buki conditional costs** (a Spear-primary model pays 1 for Yari-tsukai, a Short
  Bow-primary 2 for Daikyuu-tsukai; `costIfPrimaryWeapon` is a curated spec field read against the
  **base** unit's first weapon-category inventory slot, never the upgraded one). v0.17.1 (2026-12-09) was the **app logo** (the maintainer's
  coloured wordmark as a 237 KB WebP decal, **main-menu only**, on the borderless `.logo-pool`
  radial fade with a sky-700 glow; derived by `scripts/processLogo.mjs --as-is --webp`; the
  legacy lockup is off season select / online create / online join, which name themselves in
  the top bar). v0.17.0 (2026-12-08)
  was the Stats view; v0.16.0 (2026-12-04) was the Hostile Book; v0.15.0 (2026-12-02) was the
  Spellbook and Schemebook; v0.14.2
  (2026-12-01) was Chiyo's waiting line (the handler answers with a random joke and the card
  edits that same message); v0.14.1 (2026-12-01) was the card hotfix (a box per model with its
  portrait, equal widths via a transparent spacer image, the Roster pool as one picture-less
  bottom box under Discord's ten-embed cap); v0.14.0 (2026-11-28) was the Share Army dialog and
  the first card redesign (the icon globs carry `?no-inline` against the SSR build's data-URI
  inlining); v0.13.1 (2026-11-23) was the phone-sleep hotfix train (active seat persists,
  unit-card upgrade pills, Reset Game Data, tolerant progress reads).
  v0.13.0 (2026-11-20) shipped the **Rulebook** and the visual overhaul;
  the rules it leaves behind: **the rulebook's content is generated** — every repair is a reviewed
  table in `scripts/importRulebook.mjs` and every miss warns, so hand-editing `rulebook.json` is
  lost at the next run — its fragment rule is **strip-or-drop**, four reference chapters come
  **from the app's own catalogs** so the book and the unit card cannot disagree, and a **mounted
  model is one model for rules but not for army math** (the Guildhall export writes two unlinked
  entries and would double-count the mount's weapon). v0.12.3 (2026-11-10) was the campaign key
  art; v0.12.2 the Special Rules panel.
  Production stays at `min_machines_running = 1` (since v0.11.0): Discord allows an
  interaction 3 s and a cold wake measured 4.71 s, and a dropped interaction is never logged.
- **The persisted online shape has no migration mechanism** — no `hydrateOnlineGameState`
  exists, so a field added to an online seat or game leaves older rows reading as corrupt (a
  missing combat army reads as combat-ready). v0.9.0 needed a database-wide wipe for exactly
  that, and a wipe takes the tournament tables with it. It is destructive on shared
  infrastructure: **confirm explicitly before every one**. The procedure that worked is in
  `PROGRESS.md`; `flyctl` on this machine needs the user's own interactive `flyctl auth login`
  first.
- **Online mode needs a Fly volume**: before the first deploy containing it, run
  `fly volumes create oni_quest_data -a oni-quest-advisor --size 1` (the `[mounts]`
  entry in `fly.toml` expects it; the deploy fails without it). It has existed since v0.5.0,
  so a deploy from this clone only needs `fly deploy`.
- Don't stage local tooling state: `.idea/` and `.qwen/` are untracked and not yet
  gitignored — exclude them when staging (or add them to `.gitignore`).
- The first push on a fresh machine may hang until GitHub sign-in (Git Credential
  Manager) is completed.

## Docs

- `QWEN.md` (this file) — stack, the domain invariants, layered architecture, conventions,
  commands and the release process. Loaded every session, so it stays rules-only.
- `PROGRESS.md` — live state: where things stand, what is next, the wipe rule,
  verification traps and ops facts.
- `ARCHIVE.md` — what shipped per release, with the decisions and traps still worth knowing
  and the `git log` range for full detail.
- `docs/functional-spec/` — behaviour: navigation flow, the mission panels, Results, Schemes,
  the score/round controls, hot-seat mode, the online player journey, the army builder, the
  tournament, Chiyo-Bot and the Guildhall export. Entity glossary and screen map in its README.
- `docs/technical-spec/` — visual theme, mission JSON format, map rendering, faction and
  Scheme JSON, army content and the import pipeline, the online architecture (state model,
  API, SSE, SQLite, lifecycle), and the rulebook content pipeline.
- `src/lib/*/CLAUDE.md` — the binding rules for adding files to a layer. Where a layer file
  and a spec disagree, **the layer file wins**: it is closer to the code and reviewed on every
  change.

Consult the specs before changing behaviour or visuals. Spec docs end with **Open questions**
sections that double as the behavioural backlog; keep them updated when decisions get made, and
record a known inconsistency there rather than leaving it undocumented. `docs/` was caught up
against the code in September 2026 and has been kept current since.
