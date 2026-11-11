# Progress

Handoff notes for picking this project back up: where things stand, what is next, and the
things that bite. For architecture rules see `QWEN.md` and the per-layer `CLAUDE.md` files;
for behaviour see `docs/`. Released history lives in [`ARCHIVE.md`](./ARCHIVE.md).

## Where things stand

- Live at https://oni-quest-advisor.fly.dev/ — latest release **v0.12.3** (tagged on `main`,
  2026-11-10): the **campaign key art** takes the fixed background — `Background2.jpg`, the
  candlelit hall with the party on the bridge, replacing the snowy-mountain key art to promote the
  new campaign. One import line; the scrim and everything else untouched. **No database wipe** —
  the diff over the persisted paths is empty. v0.12.2 (2026-11-09) was the Special Rules panel.
  Day-to-day work happens on **`develop`**, pushed to
  `git@github.com:Maevy/Oni-Quest-Advisor.git`.
- `develop` is level with the tag. Count what is past it with
  `git rev-list --count v0.12.3..develop` rather than trusting a number here; this bullet went
  stale inside the session that wrote it four times, which is why it now carries neither a count
  nor a feature name — the diff is the only version of this claim that cannot rot. What shipped,
  with its decisions and traps, is in `ARCHIVE.md` — that file is the index into `git log`, not a
  replacement.
- Missions bundled (`src/lib/data/content/missions/`, all Season 2): Treasure Hunt, Clue
  Trail, Magic Stones, Quarter War, Snail Chase, Supply Run, Toxic Infestation, Open
  Hostilities, Awaiting Reinforcements.
- `docs/` was caught up against the code on 2026-09-11 and has been kept current since: 17
  spec documents plus two READMEs. Where the code and `MULTIPLAYER_PLAN.md` disagree, **`docs/`
  is the spec and the plan is design history** — the eight as-built divergences are listed in
  `docs/technical-spec/06-online-architecture.md`.

## Changing the persisted online shape means a database wipe

v0.9.0 is the precedent to follow. Both of its outstanding decisions were answered at release
time: the wipe was **database-wide** (the tournament tables went with it, by choice), and the
user confirmed it explicitly in the release turn. The procedure that worked: deploy the new
image first, then `flyctl machines start` (the machine auto-stops, and ssh needs a started VM),
`flyctl ssh console -C "rm -f /data/oni-quest.db /data/oni-quest.db-wal /data/oni-quest.db-shm"`
(one command per `-C`; chaining with `&&` mangles in transit), then `flyctl machines restart` —
the restart is not optional: the running process keeps serving the deleted inode from its open
handle, so health keeps reporting the old counts until it reopens the file. Afterwards
`/api/health` reads `games: {}` with a fresh 4 KB database.

The reason the wipe was needed, for the record: `combatArmy` and `leader` are required fields on
an online seat, the phase union changed, and there is no `hydrateOnlineGameState` — online state
is one server-side JSON document with no migration mechanism, so a row written before the change
would read `undefined !== null` as combat-ready with no army behind it. Any future change to the
persisted online shape needs the same conversation.

## What's next

**Unreleased: the visual overhaul has begun, and its first step is a two-level menu.** The entry
screen is now `main-menu` — **Army Builder** (violet), an inert **Rulebook** (muted slate,
`disabled` + `aria-disabled`, reserving the slot until there is content) and **Start a Game** (sky)
— and the four ways to play moved one level down onto `game-mode`, renamed **1 Player Match
Tracker** / **2 Player Hot Seat Tracker** / **Dynamic 2 Player Online Game** / **Organize
Tournament**. The hero block (Chiohime · title · Rasetsu) stays on the main menu, which is now the
only screen with no top bar; the mode select gained a `ScreenHeader` titled _Select Game Mode_.
**The neon beam was dropped from the menus entirely** — `.neon-border` survives only on the hot-seat
Swap Player button, a Battle Flower's summon ring and the boot screen's loader ring (below). The
rule the back-stack now follows: a screen entered _from_ the mode select returns to it
(`returnToGameMode()` — season select, `online-create`, the tournament wizard's step 1), while the
army builder (a main-menu entry) and every terminal exit return to the front door
(`returnToMainMenu()` — `leaveOnline`, `leaveArmyBuilder`, `leaveTournamentLobby`). The server-side
notice banner moved to `MainMenu` with the terminal exits, since that is where a cancelled tournament
now lands. Verified with a 30-assertion Edge harness (`~/.qwen/tmp/oni-verify/main-menu.mjs`);
`npm run check` clean, 911 tests pass.

**Unreleased: a boot screen covers the entry menu's artwork arriving.** `BootScreen.svelte` darkens
the viewport (`bg-slate-950/95`, `z-[100]` — above the privacy banner's `z-50`) and centres Chiohime
inside a sky beam ring, then fades out and unmounts. It works because **SSR ships it**: the layout's
`booting` flag starts `true`, so the overlay is in the server response and paints before any client
script runs, and SvelteKit inlines the stylesheet beside it — no hand-written markup in `app.html`.
What it waits for is the first screen's art (`Background2.jpg` is **884 KB** on its own, plus the two
hero portraits) and `window.load`; hydration is implied, since `onMount` cannot run before it. The
timing rules live in `components/bootScreen.ts` — a **700 ms minimum hold** so a warm cache gets a
transition instead of a flicker, a **6 s hard cap** so one stalled request can never trap a player
behind a spinner, and a 500 ms fade bound inline to `BOOT_FADE_MS` so the CSS and the JS timer cannot
drift apart. Two details that matter: a **failed image resolves rather than rejects**, and
`waitForWindowLoad()` returns at once when `readyState` is already `complete`. The ring is
`.neon-boot`, a modifier on `.neon-border` (thicker, 1.4 s sweep) — and under `prefers-reduced-motion`
it is the app's **one** animation that does not simply stop, swapping the sweep for a 1.8 s opacity
breath, because a loader that stops moving reads as a hung app. Verified with a 27-assertion Edge
harness (`~/.qwen/tmp/oni-verify/boot-screen.mjs`) covering the SSR shell with JS disabled, beam
timing, ring geometry, the cap window, stacking and reduced motion; 918 tests pass.

v0.12.3 (2026-11-10) was a promotional swap: the fixed background is the new campaign's key art
(`assets/Background2.jpg`) instead of the snowy-mountain `OniQuestAdvisorBackgroundv3.jpg`. The
facts worth carrying forward are about the crop, not the code: a phone's `bg-cover bg-center` of a
landscape image shows only its central vertical slice — here that is the heroes themselves, so the
crop reads as a poster — and the two bare-text lines in the middle band ("Select Game Mode",
"Choose a Season to begin.") carry less contrast over the new art's bright centre because the scrim
falls to 15% there. Reviewed on a 390×844 viewport and consciously left as is; the theme spec
records both facts. The old art stays in `assets/` unreferenced, so the swap is a one-line revert.

v0.12.2 (2026-11-09) shipped the **Special Rules** panel: the producer's
`abilities_additional_info` — a rule belonging to no catalog, neither Skill nor Trait nor Stratagem
— migrated onto `ArmyUnitSpec.specialRules` and rendered below Stratagems behind its own divider. A
playtest observation prompted it (Bladebrethren Elite regaining the AP on a successful Reaction
attack) and it turned out **14 of the 63 characters** carry the field, several of them load-bearing
(the Goblin Warchief's Tribes, Djinnborn Marzban's element choice, Paladin of the Order's leader
succession). The rules worth carrying forward: the **paragraphs stay separate** — `normalize` folds
line breaks and three models carry two distinct rules, so `specialRules` is `ArmyTextSegment[][]`
and the content spec pins the split; the **heading is the app's own** because the producer titles 12
"Special" and leaves 2 null; and **adding the field invalidates nothing**, because
`catalogFingerprint()` hashes ids and mount pairings — the Guildhall catalog regenerating
byte-identically is the check that a re-import moved content and not formatting. `units3.json`
remains good evidence but bad input: 3 of 12 sections, though its `characterList` agrees with ours
on all 14 abilities exactly.

v0.12.1 (2026-11-03) was a hotfix for that export: the neutral **Imported Casting Amplifier**
refused every army carrying it (422 `unknown-item`), because the item our importer invented for it
had no `producerId` and the serializer resolves a granted item through exactly that field. Two
exports produced in Guildhall on request settled the content — upgrade rows 9 and 42 both inject the
_same_ item row 46 — and the rule worth carrying forward is why the fix **kept** the invented entry:
`catalogFingerprint()` hashes the item id list, so deleting a content entry invalidates every army
code in the wild, while adding a field to one is invisible to them. The effect-kind audit and the
eight-sample round-trip were both structurally unable to see this, so both guards now sit at the
source: the importer throws on a grant with no producer row, and `guildhallContent.spec.ts` audits
the real content against the real artifact.

v0.12.0 (2026-10-27) shipped the **Guildhall export** (spec 11): the Chiyo-Bot card's second
button, and `GET /api/guildhall-export?code=<code>`, write a `.json` Freecompany's own builder
imports by file drop — theirs cannot be deep-linked (six static routes, saved armies in browser
localStorage, `armyId` is `Date.now()`), so a file is the only door it has. `ARCHIVE.md` carries its
decisions and traps; the three that will bite a future change are that the serializer **consumes
`resolveArmyEntries` rows and must write every effect kind** — `unsupported-effect` is a tripwire
and the audit test derives its expectation from `ArmyUpgradeEffect`, because the round-trip against
their eight exports stayed green the whole time four kinds were being silently dropped — that the
~600 KB catalog artifact lives under **`lib/server`** so a client import is a build error, is
generated by `scripts/importUnits.mjs` and must be regenerated on every producer update, and that
**a granted rule's injected group nests differently per kind** (`trait_group` keeps its per-level
list, `skill_group` and `combat_art_group` strip theirs). The SSE fix riding with it is the one to
remember for any long-running server work: **a server-side counter is not evidence that a client is
gone** — read the request log for a reconnect first.

v0.11.0 (2026-10-26) shipped **Chiyo-Bot**: `/chiyo army code:<code>` in Discord answers with an
embed card describing the list and a button that opens that same list in the builder.
`ARCHIVE.md` carries its decisions and traps; the two that will bite a future change are that
**`getArmyCodeCatalog()` is the server's one sanctioned reason to load army content** — online
games still never decode a code, and army legality stays the client's word — and that a deep link
**must await `contentStore.loadArmy()` before importing**, because an empty catalog cannot
reproduce the fingerprint, so every shared code would read as `roster-mismatch` rather than
invalid. Spec: `docs/functional-spec/10-discord-bot.md`.

The bot's own live thread is the **cold-start follow-up failure — mitigated, not explained**. The
first command after a boot once deferred correctly and then failed to post its card, leaving that
player on "thinking…" while every command after it delivered. Delivery now returns its reason and
attempt count and retries a transient (transport error, 429, 5xx) once; a retry that _succeeds_ logs
`discord follow-up needed a retry`, which is the line to watch in
`flyctl logs -a oni-quest-advisor` — until it fires, "recovered" and "never happened" still look
alike in the aggregate. Behind that sit the two deferred paths: **link unfurling** (an SSR'd
`/army/[code]` with `og:` tags — cheap, and the same route an image renderer would want) and **the
image**, which needs either a browser-side canvas on a share route or a hand-rolled PNG encoder
plus a font asset to supply and license.

The Guildhall export's open threads are **content, not code**. `data-import/units.json` is **stale**
(2026-08-31, against their 2026-09-10 edits), which is why the round-trip showed array-ordering
noise, why one Glyphscribe sample still cannot be explained, and why we carry two live rules errors —
Cryomancy's attack mode should be `RANGED`, and Art of Sorcery's Armor-Piercing markup was repaired
upstream. That affects the whole app's content, not just this export. The replacement offered so far,
`units3.json`, is **3 of 12 sections and cannot be imported**; the importer does not guard against an
empty list, so it would write nine valid-looking empty catalogs — a **full** fresh dump is the thing
to ask Freecompany for. **`expedition-leader` / `journeyman-adventurer`** remain a fairness call
rather than a technical one: their client has no handler for either, we bake in the rulebook-correct
grants, and the import test confirmed they render exactly once — so an army imported from us is
stronger than the same list built natively there. Worth reporting to Freecompany as a bug, since
their own card text promises grants their builder does not make. Three smaller ones: `structureVersion`
is exported but compared against nothing, the download route has no permanent test (the
end-to-end pass was a throwaway harness plus curl; a committed one needs a route-handler pattern this
repo does not have yet), and a model carrying **both** Casting Amplifiers resolves both to producer
item row 46, so the export writes two bare entries of QTY 1 where their builder probably writes one
of QTY 2 — one such export settles it (spec 11's Open questions).

The app's live thread is unchanged: the two buttons those dialogs still render inert — **Trade
Item** and **Assign / Remove Buff** (`enabled: false` in `FlowerInteraction.svelte`'s action
lists) — one of which the v0.9.0 announcement already promised the players.

v0.10.0 (2026-10-25) shipped **summoning** across all three modes and the **paste-an-army-code**
shortcut on the single-phone slots. `ARCHIVE.md` carries their decisions and traps; the two that
will bite a future change are that a summoned creature has **no `ArmyRosterRow`** — so a vitality
flow must resolve its bases through `basesWithin(view, entryId)` and not `view.rows.find(...)`, or
it silently no-ops — and that online carries a summon as an **action kind inside the existing
`vitality-committed` payload**, not a new event type, with the creature's bases riding in the
action because the server loads no catalogs. Behaviour specs:
`docs/functional-spec/06-two-player-hot-seat.md` (_Summoning_), `07-online-two-player.md`,
`docs/technical-spec/05-army-data-format.md` and `06-online-architecture.md`.

One asymmetry worth remembering: healing a fallen summoner does **not** return its creatures
(permanent by ruling), but **undoing** the blow that felled it does — an undo says the hit never
landed, so the cascade never happened either. Both fall out of the fold replaying forward, with
no removal record anywhere. Deliberately unmodelled: the rulebook's **Summoning Limit**.

Everything else that is open was deferred on purpose; the list follows.

Smaller open threads:

- **Healing can raise the fallen** — the heal row includes copies at 0 Life, so a heal revives
  them and the zero-Life States lift again with the hp change. Whether that is legal is an open
  ruling (2026-10-06), to be revisited; if not, `healableTargetsFor` gains a `current > 0` guard.
- **The initiative roll** (rulebook step 8) is unmodelled; its formula and prize are rulebook
  text we do not have. The exposure it exists for (the Leader's M and INT) is already in place.
- **`activePlayer` is not persisted** in hot-seat. `twoPlayerProgress.svelte.ts` keeps it as
  store-only `$state` and `loadForMission()` resets it to `player1`, so now that a reload
  resumes a run through the open-game prompt the hole is one accidental refresh wide: whoever
  holds the phone after the reload sees Player 1's hidden scheme. Persist it, or force a
  countdown on load.
- **The picked army is display-only.** `pickFormatFor()` in `+page.svelte` filters mission-flow
  slots to `'standard'`, so Roster saves cannot be picked there at all, and nothing validates
  an attached list against the mission (points, faction, required units). Both deliberate for
  now; revisit if the army should matter beyond reference.
- **Online's resume/leave flow is deliberately not aligned with the tournament's**
  prompt-and-abandon pattern: `resumeSession()` drops the device straight onto the screen with
  no prompt, and `leave()` is local-only, so the server-side game stays alive and the seat
  stays held. Deferred on purpose ("commit this, we will focus on updating online mode
  later") — it survived the redesign because the redesign was scoped to the front door, not
  because it was overlooked.
- **Visual sign-off still pending** on the radial "Deployment Zone" label fit (Quarter War,
  Toxic Infestation), 4-box rows at phone width, and whether the filled `bg-red-500` Return is
  notable enough.
- **`MULTIPLAYER_PLAN.md`** (project root, gitignored, local-only, never pushed) holds the
  online mode's planning basis and decisions log. Read it for the _why_, not for current
  behaviour. Note it is CRLF.

Cross-cutting gaps are recorded as **Open questions** at the end of each spec doc, which double
as the behavioural backlog — among them: no content guard for schemes or units (missions have
six), season ordering is glob order rather than semantic, no schema migration mechanism for the
online database, and no design tokens (the palette is the Tailwind scale and button recipes are
copy-pasted class strings, which is why disabled styling has drifted between screens).

## Verification on this machine

`npm run check`, `npm run lint`, `npm run test` after every change. The suite is the count; a number
written here goes stale the same session it is written (it has, twice), so run it instead.
Beyond that, the habit here has been **throwaway browser and API passes** — a real multi-context
Playwright run asserting the journey, deleted afterwards; v0.9.0 alone was verified by a dozen of
them, from 8 to 65 assertions. Five traps cost a run each and recur:

- **`npm install` is blocked**, so no new dependencies. This is why the QR encoder is in-app
  (`domain/qr.ts`) rather than a package.
- **Playwright's `hasText`/`text=` matching is case-insensitive substring**, so `'Game Leader'`
  also matched "waiting for _the game leader_", and a prep screen's own note mentioning "Scheme
  selection" matched the next screen's title.
- **`innerText` returns CSS-uppercased text**, so `waitForFunction` needles must be compared
  case-blind.
- **A fresh browser context shows the privacy banner**, which intercepts clicks until
  dismissed. Also: the first unit in the Helian catalog is `upgradesLocked`, so it renders no
  upgrade slot at all.
- **Keep throwaway scripts outside the project root.** Vite's dev server watches the tree, and a
  write under it logs `[vite] (ssr) page reload` and **full-page-reloads every connected browser**,
  which drops mid-journey devices back onto the startup prompt and reads as a flaky app. Since
  `7287c9f`, `vite.config.ts` ignores `**/data-import/**` and `**/.qwen/**` — the first because a
  producer export being written there while locked killed the server outright with `EBUSY`, the
  second because it was the usual source of stray reloads — but the rule still holds for every other
  path. The harnesses live in `~/.qwen/tmp/oni-verify/` regardless (importing Playwright by absolute
  path into this project's `node_modules`), and "press outside the popup" must click something
  inert — the header's title — or it lands on a table panel's Enter Game and walks the device into
  its match.

## Deployment & ops

- Fly app `oni-quest-advisor`, region `fra`. Redeploy with `fly deploy` from the project root.
- **The volume `oni_quest_data` exists since v0.5.0** (1 GB, mounted at `/data`,
  `DATA_DIR=/data`, created 2026-08-21), so future deploys only need `fly deploy`. A fresh app
  clone would first need
  `fly volumes create oni_quest_data -a oni-quest-advisor --size 1` — the `[mounts]` entry in
  `fly.toml` expects it and the deploy fails without it.
- **Exactly one machine.** The architecture (single SQLite file + in-process SSE registry +
  mutation queue) cannot run on two — their databases would diverge. The legacy second machine
  was destroyed during the v0.5.0 deploy; after any manual scaling, check `fly machines list`
  and keep it at one.
- `min_machines_running`: **1 in `fly.toml` (prod, since v0.11.0), 0 in `fly.test.toml`**
  (staging, back to on-demand 2026-10-26). Discord gives an interactions webhook only **3 s** and
  a cold wake costs more than that: measured, `curl /api/health` against a stopped machine took
  **4.71 s** end to end, the proxy's own `machine became reachable` line read 2.4 s, and the boot
  ran start → Node listening ~3 s → health passing ~4 s. Production is always-on because **it owns
  the Interactions Endpoint URL**; staging was pinned to 1 for the same reason only while the bot
  was developed against it, and went back to 0 the moment the URL moved to prod. **Pointing that
  URL back at staging requires setting it to 1 and redeploying first**, or the bot fails silently
  on every cold start with nothing logged. Cost ~$2.19/mo per always-on machine at
  shared-cpu-1x/256mb (cheapest-region figure; `fra` may differ).
- **`min_machines_running` is a floor on auto-stop, not a resurrection guarantee.** Proven
  2026-10-25: `flyctl machine stop`, then five `flyctl status` polls over 5.3 min with no traffic
  sent to the app — Fly never restarted it. A _running_ machine is kept running indefinitely
  (12 m 22 s of zero traffic observed, where the same idle had auto-stopped it in ~4.6 min), but a
  stopped one stays stopped until a request arrives. So **warm the machine after every deploy**:
  `curl -s -o nul -w "health %{http_code} in %{time_total}s\n" https://<app>.fly.dev/api/health`
  — ~4 s cold, under 1 s warm, and it doubles as the reachability check. Skip it and the first
  request after a deploy is cold, which for a Discord interaction means it is dropped unseen.
  Restore a stopped machine by hand with `flyctl machine start <id> -a <app>`.
- Bump the version in `package.json` for a release; `vite.config.ts` injects it as
  `__APP_VERSION__` into the site-wide footer.
- Don't stage local tooling state: `.idea/` and `.qwen/` are untracked and not gitignored.

### Known gotcha

A commit-time content gate (from a Claude Code plugin, not part of this repo's own config)
scans staged diffs for "task residue" patterns and can false-positive on innocuous substrings.
If a commit gets blocked over clearly-unrelated content, just reword that line.

## Where the history is

- [`ARCHIVE.md`](./ARCHIVE.md) — what shipped per release, the decisions and traps still worth
  knowing, and the `git log` range for each.
- **`git log` is the authoritative record.** Commit messages here are detailed by design, so
  the archive is an index into them rather than a replacement.
- `docs/` — the specs the app is built against.
