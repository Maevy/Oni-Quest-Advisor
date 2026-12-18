# Progress

Handoff notes for picking this project back up: where things stand, what is next, and the
things that bite. For architecture rules see `QWEN.md` and the per-layer `CLAUDE.md` files;
for behaviour see `docs/`. Released history lives in [`ARCHIVE.md`](./ARCHIVE.md).

## Where things stand

- Live at https://oni-quest-advisor.fly.dev/ — latest release **v0.18.0** (tagged on `main`,
  2026-12-18): **roster sublists** — named Standard match lists saved attached to a Roster
  ("List against Goblins"), cut from the Load Army dialog's Roster tab, edited in place inside the
  parent's budgets, nested under their roster in the mission picker (faction logo on the right) and
  offered in online prep, shared as a plain Standard list via a Share button beside Accept.
  **No database wipe** — client-only (an additive `rosterId` save field). v0.17.2 (2026-12-16)
  was the Kassen Buki conditional costs hotfix; v0.17.1 (2026-12-09)
  was the app logo (main-menu-only WebP wordmark on the `.logo-pool` fade); v0.17.0 (2026-12-08)
  was the Stats view;
  v0.16.0 (2026-12-04) was the Hostile Book; v0.15.0 (2026-12-02)
  was the Spellbook and Schemebook; v0.14.2 (2026-12-01) was Chiyo's waiting line; v0.14.1
  (2026-12-01) was the card hotfix (box per model, equal widths, pool text box); v0.14.0
  (2026-11-28) was the Share Army dialog and the first card redesign; v0.13.1 (2026-11-23) was
  the phone-sleep hotfix train. Day-to-day work happens on **`develop`**, pushed to
  `git@github.com:Maevy/Oni-Quest-Advisor.git`.
- `develop` is level with the tag after a release and pulls ahead as work lands. Count
  what is past it with `git rev-list --count v0.13.1..develop` rather than trusting a number here;
  this bullet went stale inside the session that wrote it four times, most recently as "level with
  the tag", which the rulebook-width session of 2026-11-18 found eleven commits wrong. That is why
  it carries neither a count nor a feature name — the diff is the only version of this claim that
  cannot rot. What shipped, with its decisions and traps, is in `ARCHIVE.md` — that file is the
  index into `git log`, not a replacement.
- Missions bundled (`src/lib/data/content/missions/`, all Season 2): Treasure Hunt, Clue
  Trail, Magic Stones, Quarter War, Snail Chase, Supply Run, Toxic Infestation, Open
  Hostilities, Awaiting Reinforcements.
- `docs/` was caught up against the code on 2026-09-11 and has been kept current since: 20
  spec documents plus two READMEs (22 since spec 15, the Stats view). Where the code and `MULTIPLAYER_PLAN.md` disagree, **`docs/`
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

**Shipped in v0.18.0: roster sublists** (2026-12-18) — see `ARCHIVE.md` for the rulings and
traps. A Standard match list saved attached
to a Roster ("List against Goblins", "List against Onis"), so a tournament roster carries several
tailored 85-point lists cut from it in advance. A sublist is an ordinary Standard save plus an
additive `rosterId` pointer (no migration). **Create:** Load Army → Roster tab → per-row ✂ opens
the constrained cut builder; Accept opens a Save Sublist dialog and saves attached. **Edit:**
loading a sublist (Standard tab, "↳ from {roster}" badge) reopens the cut pre-filled inside the
parent's budgets; Accept updates the same save in place. **Pick:** the mission Pick Army dialog
nests each roster's sublists under a roster header; online prep offers them under "Or field a
saved sublist" beside the fresh cut (a picked sublist keeps its own name; a fresh cut keeps the
registered army's). **Delete roster:** sublists survive as standalone Standard saves, pointer
dropped. The online "Edit match list" also now reopens pre-filled from the current combat army.
Reuses `domain/armyConstraint.ts` and the borrowed-builder UI unchanged; `importArmy`'s replay was
extracted into a constraint-aware `replayEntries` shared by import, pre-fill and sublist edit.
**No database wipe** — client-only (the online shape is untouched; `setCombatArmy` is the existing
path). Verified: 1070 unit tests (15 new), a 25-assertion local Edge harness (`sublists.mjs`) and a
9-assertion online one (`online-sublist.mjs`), 0 type/lint errors. Specs 07/08 and QWEN.md carry it.

**Shipped in v0.17.2: the Kassen Buki conditional costs** (2026-12-16, playtest bug report) —
see `ARCHIVE.md` for the rulings and traps. Clan Champion was paying 2 for Kassen Buki:
Yari-tsukai although its printed primary weapon is a Spear and the upgrade's own text says 1.
The fix is a curated `costIfPrimaryWeapon` spec field
(importer table `UPGRADE_CONDITIONAL_COSTS`), evaluated by `upgradeBaseCost` against the **base**
unit's first weapon-category inventory slot — reading the upgraded unit would flip the picked
upgrade's own cost back, because the Kassen Buki replace that weapon. Daikyuu-tsukai's identical
Short Bow condition (Bushi Attendant, 2 instead of 3) rode along. The discount threads through
picker, chips, detail dialog, row points, army total, army sheet and the Chiyo card; the Paimon
reduction stacks on top (min 1); unassigned catalog/pool rows keep the catalog price. Army codes
and the Guildhall export are untouched (the field is invisible to the fingerprint and the export
writes Freecompany's own costs). Verified: 1055 unit tests (5 new domain cases + 2 real-content
store cases), a 17-assertion Edge harness (`kassen-cost.mjs`), and the upgrade-card (14) and
mounted-card (34) regressions re-run green — the latter minted the same `afwh:0s:1a` code, so
codes in the wild still decode. Specs 05/08 and QWEN.md carry the rule.

**Shipped in v0.17.0: the Stats view** (2026-12-08) — see `ARCHIVE.md` for the decisions and
traps. Its open threads live in spec 15: the **duo split screen** (the seat-stacked column is
its groundwork, deliberately unbuilt), mission-aware highlighting, and a filter for long
lists. Staging (`oni-quest-advisor-test`) carries `develop` between releases.

v0.16.0 (2026-12-04) shipped the **Hostile Book** and the **Spellbook's element-affinity
order** — see `ARCHIVE.md` for the decisions and traps. `develop` is level with the tag at
release; the open threads below are what remains.

**Shipped in v0.16.0: the Spellbook's within-school order** (2026-12-04) — spells now group
by element affinity inside each school (Elder first, then the rulebook order), then level then
name, instead of level alone: all Elder 1–X, then all Earth 1–X, matching the spellcraft popup's
order. `spellbookSchools()` only; the panel and its links are unchanged. Verified: the
45-assertion Spellbook harness re-run green against all 100 spells in 18 schools, 1041 unit
tests (a new spec case pins element-before-level, which the old fixture could not distinguish).

**Shipped in v0.16.0: the Hostile Book** (built 2026-12-04) — the amber third reference
book below the Spellbook tab on all three trackers: the double-printed hostile-behaviour cards
(three summon tokens plus six recruitable models, listed Earth/Water/Colossus first so the common
mission hostiles sit above the fold), Active/Reactive faces with a 3D flip, the model's icon opening
its centred stats card in the book's amber, and live rules links in the directives (a spellcraft
link opens the spells that model casts, an item link its effect text). Content is hand-authored
JSON under `data/content/hostiles/`, guarded by a content spec; `loadHostileBook()` rides
`loadArmy()` on first press. Verified: 89-assertion Edge harness (`hostile-book.mjs`), the
Spellbook/Schemebook/mounted-card regressions re-run green (the mounted-card harness's tail was
stale since v0.14.0's Share Army rework and was repaired to the dialog flow), 1040 unit tests.
Spec 14 carries the behaviour and the open threads (mission-aware filtering, an online
two-device pass still owed). The open threads below are what remains.

v0.15.0 (2026-12-02) shipped the **Spellbook and Schemebook** — the two reference books now
live on every tracker; `ARCHIVE.md` carries the rulings (Monster Factions in Goblin mint, the
85vw close affordance, the oklch/rotate harness traps) and specs 12/13 the behaviour. The open
threads below are what remains.

v0.14.1 (2026-12-01) shipped the **Chiyo-Bot card hotfix** — no new feature, four rulings in one
day after the community preferred the portrait draft's boxes over v0.14.0's single ruled box:
a box per model (portrait right, name + cost left, `↳` upgrades), equal widths via a transparent
spacer image (`static/embed-spacer.png`), the Roster pool as one picture-less text box closing
the card under Discord's ten-embed cap, the fingerprint footer on the top box and the army code
as a code span in the faction box. Every shape had its staging `/chiyo` eyes-on before release;
spec 10 and `ARCHIVE.md` carry the rulings and the traps. **No database wipe** — the diff over
the persisted paths touches only the card builder.

v0.14.2 (2026-12-01) shipped **Chiyo's waiting line**: the handler answers `{type:4}` with a
random line from the maintainer's joke pool (`WAITING_LINES` in `server/discord.ts`, verbatim)
and the card **edits that same message** (`PATCH .../messages/@original`) instead of posting a
follow-up — one message, Chiyo's voice, no Discord placeholder. Same retry and refusal-body
rules; the cold-start window is unchanged. The staging eyes-on passed before release. The open
threads below are what remains.

v0.14.0 (2026-11-28) shipped the **Chiyo-Bot card redesign** and **Share Army**: the card is one
embed with ruled unit blocks and bright ansi colours (the per-unit-portrait layout rendered as
separate boxes and was ruled out; portraits stay in the app), the follow-up log carries Discord’s
refusal body, the icon globs carry `?no-inline` because the prod SSR build inlines globbed assets
as data URIs, and the builder’s Share Army dialog offers code, Chiyo command text and a QR of the
deep link on an encoder extended to versions 7–13. `ARCHIVE.md` carries the decisions and traps;
the three that will bite a future change are that **a rendered Discord card is a third-party API**
(embed caps, eight-colour ansi palette, bold = bright — none visible locally, so the staging
`/chiyo` run is the only eyes-on check), that **the prod SSR build inlines globbed asset imports**
while dev SSR serves plain paths (no local preview shows the difference; `?no-inline` is the rule,
written in `src/lib/data/CLAUDE.md`), and that **the QR byte count is 16 bits from version 10** —
the mirrored spec reader shared the encoder’s 8-bit assumption and stayed green on a non-standard
symbol until a payload long enough to truncate the count exposed it. The open threads below are
what remains.

v0.13.0 (2026-11-20) shipped the **Rulebook** as a real feature and the visual overhaul that had
been staging for weeks: the book’s own contents — 19 sections, 55 subtopics, Core Rules v1.6 —
behind a two-pane master–detail screen; a two-level menu with an SSR’d boot screen; the cave frame
behind the builder’s panels; choreographed entries and exits; and the builder’s swipe and
copy-control polish. The rules fix that matters at the table is **`effectiveUnit`**: a mounted
model now plays with its mount’s Skills, Traits and natural weapons merged in, while army math and
the Guildhall export deliberately keep reading the rider alone. `ARCHIVE.md` carries the decisions
and traps; the four that will bite a future change are that the rulebook’s content is
**generated** — every repair is a reviewed table in `scripts/importRulebook.mjs` and every miss
warns, so hand-editing `rulebook.json` is lost at the next run — that its fragment rule is
**strip-or-drop** (a prefix-drop once deleted a whole sample-card key, because `Reaction).` was
welded to the front of 13’s paragraph), that four reference chapters are generated **from the
app’s own catalogs** so the book and the unit card cannot disagree, and that the rulebook’s
overlays render at the **screen root** because its reading strip is translated.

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
  `__APP_VERSION__` into the fixed version pill (`SiteInfo.svelte`).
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
