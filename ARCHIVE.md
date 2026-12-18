# Session archive

What was built, release by release. **`git log` is the authoritative record** — this file is
the index into it, not a copy of it. Each entry says what shipped, which of its decisions and
traps are still load-bearing, and the commit range to read for the full story.

This replaced the per-session log that used to make up ~93% of `PROGRESS.md` (about 1870
lines of it). Compressing rather than moving it verbatim was deliberate: commit messages in
this repo are already multi-paragraph essays (the last 60 alone run to 74 KB), so a verbatim
copy would have duplicated `git log` and started rotting the day it was written — the old log
had already grown stale references to components that no longer exist. The uncompressed
original is still in history: `git log --follow -- PROGRESS.md`.

`PROGRESS.md` now carries only the live state: where things stand, what is next, and the traps
worth knowing before touching the code.

---

## v0.18.0 — roster sublists (2026-12-18, 2 commits)

`git log v0.17.2..v0.18.0`. **No database wipe** — the diff over the persisted paths
(`domain/online.ts`, `lib/server`, `routes/api`) is empty; the feature is client-only
(an additive save field, the cut builder's reuse, four dialogs and the page wiring).
A roster is "everything I bring" (125 points); a match is only 85. The cut-down
builder already existed but was reachable only from online prep and handed its result
straight to the match, never saved. Roster sublists add the missing persistence: cut
several tailored Standard lists from one roster in advance — "List against Goblins",
"List against Onis" — and field whichever suits the opponent.

A sublist is an ordinary Standard save plus one additive field, `SavedArmy.rosterId`,
pointing at its roster save. The code carries the whole list as always; `rosterId` is
local metadata that never travels in a code, so a shared or imported sublist is a
plain Standard army with no parent. Roster saves are immutable snapshots (editing a
roster means load and save-as-new), so a sublist can never drift out of sync with the
roster it was cut from. **Create** from Load Army's Roster tab (✂ → constrained cut →
Accept → Save Sublist dialog); **edit** by loading the sublist (Standard tab,
"↳ sublist from {roster}" badge) which reopens the cut pre-filled inside the parent's
budgets and updates the same save in place; the Roster tab also nests each roster's
sublists beneath its row. **Pick** nested under the roster in the mission Pick Army
dialog (every row carries its faction logo on the right) and under "Or field a saved
sublist" in online prep. **Share** via a Share button beside Accept on a sublist cut,
sharing the cut as a plain Standard list. **Delete a roster** and its sublists survive
as standalone Standard saves, the pointer dropped.

### Rulings and traps worth carrying

- **The sublist shares as a plain list, never as a sublist.** `rosterId` is metadata,
  not in the code, so a recipient imports an ordinary Standard army. The Share button
  is gated to sublist cuts (`sublistCut !== null`) — an online match cut shows no
  Share, keeping its list private. The user moved Share off the Load-dialog rows onto
  the cut builder beside Accept ("we dont need it in the load army screen").
- **A picked sublist keeps its own name; a fresh cut keeps the registered army's.**
  Online prep matches the roster save by **code**, because the registration is a
  snapshot with no save id.
- **The pre-fill replays under the constraint, rejected whole.** `importArmy`'s replay
  was extracted into a constraint-aware `replayEntries` shared by import, pre-fill and
  sublist edit; `beginRosterCut(code, existingCut?)` pre-fills (also used by the online
  "Edit match list", which now reopens the current combat army rather than empty). A
  pre-fill exceeding the roster is refused, not trimmed.
- **A roster with no sublist stays out of the mission picker** — it is not fieldable
  in a mission; only rosters that have sublists appear as groups.
- **The cut's Add button disables at the roster budget** and a sublist edit opens on
  the Your-Army panel (`startOnArmyPanel=true`), so the Available panel is off-screen —
  both cost a harness run before the assertions were corrected.
- Verified: 1070 unit tests (15 new), a 35-assertion local Edge harness (`sublists.mjs`)
  and a 9-assertion online one (`online-sublist.mjs`), 0 type/lint errors. Specs 07/08
  and QWEN.md carry the behaviour.

Deployed 2026-12-18: staging carried the feature first (image
`deployment-01MA57RXRCDGGJAQTPF60A3XCY`, the 35-assertion `sublists` harness green against
its origin), then production from `main` (image `deployment-01MA585V2FJZYS16ZKRM2P3C1H`,
machine `287e646c41d668`, checks good). `/api/health` kept its pre-deploy `dbBytes` 356352
byte-for-byte with 11 closed / 25 finished games preserved — the no-wipe evidence; the
active count drifted 4→3 with live traffic between reads, not a wipe. The 10-assertion
production smoke (`prod-smoke-0180.mjs`) read the v0.18.0 pill and cut a sublist from a
seeded roster end to end (✂ → constrained builder with Accept + Share → Save Sublist →
nested under its roster on the Roster tab).

## v0.17.2 — the Kassen Buki conditional costs (2026-12-16, 2 commits)

`git log v0.17.1..v0.17.2`. **No database wipe** — the diff over the persisted paths
(`domain/online.ts`, `lib/server`, `routes/api`) is empty; the hotfix is client-only
(domain cost math, two components, one store, one curated content field). A playtest
bug report: Clan Champion was paying 2 for Kassen Buki: Yari-tsukai although its
printed primary weapon is a Spear and the upgrade's own text says 1. Daikyuu-tsukai's
identical Short Bow condition (Bushi Attendant, 2 instead of 3) rode along — the only
two conditional-cost upgrades in the catalog. Deployed 2026-12-16: `/api/health` kept
its pre-deploy rows (4 active / 9 closed / 25 finished games, dbBytes 356352), the
machine serves `deployment-01M9Z4JBEA072EM16Q0YMMGWZ8` with checks 1/1, and the
7-assertion production smoke (`prod-smoke-0172.mjs`) read the v0.17.2 pill and walked
Clan Champion's Yari-tsukai pick end to end (picker 1 pts, chip 1 pts, total 24/85).
Staging carried the fix first and passed the 17-assertion `kassen-cost` harness
against its origin.

The condition is a curated spec field (`costIfPrimaryWeapon`, the importer's
`UPGRADE_CONDITIONAL_COSTS`), not an effect kind: the Guildhall export audit derives
its expectation from the `ArmyUpgradeEffect` union and Freecompany's format has no
per-model conditional cost — the export writes their catalog costs and is untouched.
Army codes are untouched too (`catalogFingerprint()` hashes ids and mount pairings
only). The discount threads through picker rows, picked chips, the detail dialog, row
points, the army total, the army sheet and the Chiyo card; the Paimon reduction stacks
on top, still to a minimum of 1.

### Rulings and traps worth carrying

- **The condition reads the BASE unit's inventory, never the upgraded one.** The
  Kassen Buki replace the primary weapon themselves — reading the upgraded inventory
  would flip a picked upgrade's own cost back to the catalog price. `primaryWeaponItem`
  is the first weapon-category slot, shared with the `replacePrimaryWeapon` effect.
- **Unassigned catalog and equipment-pool rows keep the catalog price** — no target
  model is known yet; the discount lands once a cut assigns the upgrade to a qualifying
  copy (spec 08's Open questions).
- The importer's raw JSON is not Prettier-formatted: re-running `importUnits.mjs`
  expands inline arrays across every unit file. Run `npm run format` before reviewing
  the diff and the real content change converges to the new fields alone.
- Verified: 1055 unit tests (5 new domain cases + 2 real-content store cases), the
  17-assertion `kassen-cost.mjs` (spear / short-bow / plain-bow primaries), and the
  upgrade-card (14) and mounted-card (34) regressions green — the latter re-minted
  `afwh:0s:1a`, so codes in the wild still decode.

## v0.17.1 — the app logo: the maintainer's wordmark, main-menu only (2026-12-09, 2 commits)

`git log v0.17.0..v0.17.1`. **No database wipe** — the diff over the persisted paths
(`domain/online.ts`, `lib/server`, `routes/api`) is empty; the release is client-only
(components, one stylesheet utility, one asset, one script). Deployed 2026-12-09:
`/api/health` kept its pre-deploy rows (4 active / 8 closed / 25 finished / 2 lobby games,
dbBytes 356352), the machine serves `deployment-01M9DJSR11WHXHZKE0RAQAFVW1` with checks 1/1,
and the 13-assertion production smoke (`prod-smoke-0171.mjs`) read the v0.17.1 pill, the
borderless pool with the derived WebP and the sky-700 glow, and the logo-free bars on season
select and online create. Staging carried the logo commit first and passed the 52-assertion
`hero-scale` harness at DPR 2 against its origin.

The Chiohime / title / Rasetsu hero lockup is gone. The main menu carries the maintainer's
coloured wordmark (`LogoCard.svelte`, `assets/OniQuestAdvisorLogo.webp`, 237 KB at full
1344x756) as drawn — black ink on opaque white fills, true transparency around the mark —
floating on `.logo-pool`, a borderless radial fade in `layout.css` (deliberately no
backdrop-filter: its blur boundary is a hard rectangle even when the background fades), with
the old title's sky hue deepened to sky-700 so the halo separates the mark from the key art
instead of competing with it. Season select, online create and online join lost the legacy
lockup outright and name themselves in the top bar (Select a Season / Online 2 Player Game /
Join Online Game). BootScreen preloads the logo and keeps Chiohime as its spinner;
`Rasetsu.png` stays unreferenced for revertibility.

### Rulings and traps worth carrying

- **Seven rulings in one day**: print-look paper card → white-on-alpha inversion → monochrome
  as-is → coloured as-is → borderless pool → sky-700 glow → legacy lockups off the non-menu
  screens. The first source's "grainy maze" was its **compression dither**, not the artwork.
  Judge logo art at **DPR 2+**: DPR 1 undersamples the 1344 px source into a ~324 px column 4x
  and speckles in a way no phone shows.
- **The asset is derived**: `scripts/processLogo.mjs <original> <out> [radius] [--as-is]
[--webp[=q]]` — default composites on white and inverts (alpha = 255 − luminance, white line
  art); `--as-is` keeps the RGBA as drawn; `--webp` re-encodes through headless Edge canvas
  (the only image encoder on this machine, same route as `importRulebookImages.mjs`). As-is
  RGBA defeats PNG (1.61 MB with per-row adaptive filters: entropy in all four channels);
  WebP q0.92 = 237 KB. Re-run on every new original from the maintainer.
- **Deleting an asset format wedges the dev server** if any importer still names it: LogoCard
  and BootScreen both import the logo — grep every importer before removing a file.
- The reworked `hero-scale.mjs` harness (52 assertions, DPR 2, `LOGO_ORIGIN` env for staging)
  pins the card's 1:1 glide below the `max-w-xl` cap, the borderless pool, the glow, the boot
  spinner, and that season select and online create carry no logo and name themselves in the
  bar. Specs 01 (navigation + visual theme, "The logo card") carry the ruling chain.

## v0.17.0 — the Stats view: the army at a glance (2026-12-08, 2 commits)

`git log v0.16.0..v0.17.0`. **No database wipe** — the diff over the persisted paths
(`domain/online.ts`, `lib/server`, `routes/api`) is empty; the new `baseStats` field lives on
the client-resolved roster row only, and the online server persists `ArmyEntry[]`, not rows.
Deployed 2026-12-08: `/api/health` kept its pre-deploy rows (4 active / 8 closed / 25 finished /
2 lobby games, dbBytes 356352), and the 9-assertion production smoke (`prod-smoke-0170.mjs`)
read the v0.17.0 pill and walked the Stats view end to end.

A fourth slider view in both local trackers and a fifth online (**Scoring / Stats / Army /
Mission**; online **P1 Scoring / P2 Scoring / Stats / Army / Mission**): a read-only column of
compact unit panels in flower-board order (`armyStatsEntries`, the same depth-first traversal
as `battleFlowersFor`). Panels wear the seat's dark surface (new `surface` recipe: P1 blue,
P2 orange) and read header with class chips → the eleven-stat line → always-visible ability
chips (Skills, Traits, Combat Arts, Spellcrafts, Upgrades) → three group collapses (Items /
Stratagems / Special Rules) where one press opens every detail in full. Upgrade deltas colour
against the printed card (`baseStats` vs `upgradedUnit.stats`): raised green, lowered red;
mount swaps stay neutral. Chips and prose carry live rules links through **`RulesPopupStack`**,
extracted from UnitCard and shared with it, rendered at the screen root in all three trackers
(the strip's transform traps fixed overlays), each layer framed in the opening seat's hue,
Escape/outside press folding one layer through the LIFO helper. The online switcher's
` Scoring` suffix moves from 340 px to 420 px for the fifth cell. Spec 15 carries the view;
the duo split screen is its documented next step.

### Rulings and traps worth carrying

- **The two-level collapse was built and reversed the same day**: group row → per-name rows →
  detail read as friction in playtest, so one press opens everything; the opened branch keeps
  a 2 px seat-coloured spine so details still read as belonging to their group.
- **The delta baseline is the applier's output, not a sum of upgrade text**: conditional stat
  effects (Devotion Anras/Tiamat's `insteadIfTrait` / `extraIfClasses`) resolve only inside
  `upgradedArmyUnit`, so the colour compares its stats against the printed `baseStats`.
- **Popup titles carry the link's level**: the Dagger's _Throwing_ link is level 1, so the
  dialog titles itself "Throwing I" — a bare-word selector misses it (same family as the
  mounted-card roman-suffix trap).
- **Five switcher cells leave ~56 px each at 390 px**: the suffixed "P1 Scoring" collided with
  its neighbour until the suffix breakpoint moved to 420 px; and visible-label assertions must
  read `innerText`, not `textContent` (hidden suffix spans still read in the latter).
- Harness: `stats-view.mjs`, 65 assertions across solo, hot-seat, two-device online and 320 px,
  re-run green against staging after every deploy; the UnitCard regressions (continuous-link
  26, upgrade-card 14, mounted-card 34) re-run green after the stack extraction.

## v0.16.0 — the Hostile Book: behaviour cards at the table (2026-12-04, 3 commits)

`git log v0.15.0..v0.16.0`. **No database wipe** — the diff over the persisted paths
(`domain/online.ts`, `lib/server`, `routes/api`) is empty; all three commits are client/domain.

The third right-edge reference book, on all three trackers: an **amber** tab below the
Spellbook (12 px gap, the mirror of the lilac Schemes bar above) opening the double-printed
**hostile-behaviour cards** for models that appear as neutrals — nine at release: the Earth and
Water Elementals and Colossus plus six recruitable models (Amazon Gladiatrix, Clan Champion,
Expeditionary Hierophant, Vizier of Conjurations, Night-Temple Priestess, Nightshade). Each card
opens on its printed **Active** side; a flip icon turns it to **Reactive** over a 400 ms
`rotateY`, both faces grid-stacked in one cell so the card keeps the taller side's height, the
hidden face `inert` + `aria-hidden`. The model's icon opens its centred `UnitCard` framed in the
book's amber via a new optional `accentOverride` — a neutral is not a summon, so not the lilac.
Directives carry live links resolved with the card's own model as context (`hostileLinkPopup`):
spellcraft → the spells that model casts, named spell → one row with costs against the model
(`armySpellRow`, shared with the spellcraft popup), item → effect text, the rest through
`rulesLinkPopup`. Content is hand-authored JSON (print cards have no producer dump), guarded by
a content spec that fails on any unresolvable link or any rule the model cannot use.
`loadHostileBook()` rides `loadArmy()` on first press. The same release reorders the
**Spellbook** within each school: element affinity first (Elder leading, rulebook order), then
level then name — the spellcraft popup's order — instead of level alone. Spec 14 carries the
book; spec 12 the ordering.

### Rulings and traps worth carrying

- **Order is a ruling, not a sort**: `PINNED_HOSTILES` lists Earth, Water, Colossus first
  (most quests place the Tier 3 elementals), everything else alphabetical after, so the common
  cards sit above the fold on a phone. The harness's expected order mirrors it.
- **Traits and classes are exempt from the carries-check**: a trait can arrive through an item
  grant — the Clan Champion's _Throwing_ comes from its Spear, not its printed trait list.
  Skills, spellcrafts, items, combat-art ranks and spell castability are checked.
- **Card prose follows the print, headers follow the catalog**: _Ice Picks_ vs the catalog's
  _Ice Pick_, _Night Temple Priestess_ vs _Night-Temple Priestess_, the Gladiatrix's _Tier IV_
  with no tier in the catalog.
- **Smite's PW is stat M (Morale), not INT** — a resolved-cost assertion must read the spell's
  own `pw.stat`; and class popups are titled in rulebook uppercase (`ASSASSIN`) while card link
  text prints "Assassin". Both cost a harness run as wrong expectations, not app bugs.
- **The book's amber is `var(--color-amber-400)`**, not a v3 hex: Tailwind 4's amber-400 is
  oklch (rgb 255,185,0), visibly different from #fbbf24 beside the tab.
- **`mounted-card.mjs`'s tail was stale since v0.14.0** (the header copy button died with the
  Share Army rework); repaired to the dialog flow. A harness timeout on a missing label can be
  a release-old harness — grep src for the label before doubting the change.

## v0.15.0 — the Spellbook and Schemebook: reference books at the table (2026-12-02, 2 commits)

`git log v0.14.2..v0.15.0`. **No database wipe** — both features are client-only; the diff over
the persisted paths (`domain/online.ts`, `lib/server`, `routes/api`) is empty.

Two side-tab overlays on all three trackers (solo, hot-seat, online — tournament matches
included, since a table's match renders the online tracker). The **Spellbook**: emerald
right-edge tab, every spell grouped by its school of magic (`spellbookSchools`), element chips
shared with the spellcraft popup through `elementAccent.ts`, effect keywords opening the unit
card's stacked rules popups, stat costs printed without a model value (`spellCostLabel`), and a
lazy `loadSpellbook()` = spells + the five rules catalogs, never the units/items/upgrades. The
**Schemebook**: lilac tab stacked 12 px above, every scheme grouped by faction
(`schemebookDecks`) in faction-coloured panels, shared cards repeated under every deck that
holds them, core content so no lazy load. Specs 12 and 13 carry the behaviour; their Open
questions are the deliberate gaps (no search, whole catalog rather than per-army).

### Rulings and traps worth carrying

- **Monster Factions wears Goblin mint `#006F3D`** (ruled 2026-12-02): the combined Oni + Goblin
  scheme deck has no army colour of its own. `factionAccent.ts` holds the six scheme hues and
  its spec guards the five shared ids against `loadArmyFactions()` — the drift guard is the
  point, not the map.
- **The 85vw panel is a close affordance**: a full-width panel leaves no outside sliver to
  press on a phone. Both books close on outside press or Escape, never on a press inside.
- **Tailwind 4 computes class colours as `oklch(...)` and `-rotate-90` as the standalone
  `rotate` property** — the harnesses read colours through a canvas pixel and rotation through
  `getComputedStyle(el).rotate`; a regex over the computed colour's digits reads nonsense.
- **The slide settle-wait**: a click "inside" a sliding panel must wait ~400 ms or it lands on
  the backdrop mid-slide and closes the book. Both harnesses (`spellbook.mjs` 45 assertions,
  `schemebook.mjs` 31) encode it, alongside the exact school/deck pools and the link-popup
  folding.

## v0.14.2 — Chiyo's waiting line replaces Discord's "thinking" (2026-12-01, 1 commit)

`git log v0.14.1..v0.14.2`. **No database wipe** — the diff over the persisted paths touches only
the Discord delivery path (`server/discord.ts`, its spec, the interactions route).

Deferring a command (`{type:5}`) makes Discord render its own "_Chiyo-Bot is thinking…_"
placeholder, and no API field changes that text. The handler now answers `{type:4}` immediately
with a random line from `WAITING_LINES` — the maintainer's pool of nine jokes, verbatim — and the
card **edits that same message** (`PATCH .../messages/@original`, `editOriginalResponse`) instead
of posting a follow-up: one message, Chiyo's voice, no placeholder. The static line always fits
the 3 s, so the cold-start calculus is unchanged; a failed edit leaves the player on the waiting
line, the same worst outcome in a new costume, with the same retry-once and refusal-body logging.
`content: null` clears the line for an embed-only card; an error message's content replaces it.

**What will bite:** the waiting pool is maintainer voice like every other string — rewrite it in
`server/discord.ts` and nowhere else; `waitingLine` takes the rng as a parameter so the draw stays
testable; and the signed-interaction harness (`endpoint.mjs`) asserts the type-4 first response
and pool membership, so a future return to deferring fails it loudly.

## v0.14.1 — the Chiyo-Bot card hotfix: a box per model, at equal widths (2026-12-01, 6 commits)

`git log v0.14.0..v0.14.1`. No new feature — the community looked at v0.14.0's single ruled box
and preferred the first portrait draft's stack of boxes, so the card was re-ruled four times in
one day and shipped as a hotfix. **No database wipe**: the diff over the persisted paths touches
only the card builder and its spec.

### The rulings, in order (`5424df4`, `c7ca487`, `c5dbff3`, `3fbdd6f`, `c5ee3e9`)

1. **Box per model again.** Faction box (name, format/points, logo) plus one embed per collapsed
   pick: portrait right, name + cost left, `↳` upgrade sub-lines. The ansi colour block died with
   the single box — embed descriptions render markdown, not ansi.
2. **Equal widths.** Discord shrink-wraps each embed to its content on desktop and has no width
   setting; an embed carrying an `image` clamps to the client's max embed width, so every box
   carries `static/embed-spacer.png` (800×2 fully transparent, 86 bytes, node:zlib-generated).
   The price is a sliver of invisible height per box, on phones too.
3. **The ten-embed cap rules the pool.** A draft gave every Roster pool entry its own small-icon
   box (48×48 thumbs, an Edge-canvas generator); staging showed the cap — ten embeds per message,
   one thumbnail each — so the item images and the whole thumb pipeline were reverted the same
   day. The pool is **one picture-less text box closing the card**, the units' overflow box sits
   above it, and a second message was ruled out: one card, never two.
4. **Footer on top, code span round trip.** The fingerprint footer moved from the last box to the
   faction box; the army code was removed from the card ("the link carries it") and restored
   within the hour because the eyes-on missed it. Both now ride: code span in the faction box,
   code in the deep link.

### What will bite a future change

**Discord's embed limits are the design surface**: ten embeds, one thumbnail each, 4096 per
description, 6000 summed per message — all enforced deterministically in `armyCard` and tested
at 400 rows. **Every card ruling needs a staging `/chiyo` eyes-on**: thumbnail sizing, spacer
clamping and box grouping are undocumented client behaviour that no local harness can see; the
day's four reversals were each caught by a look, not by a test. The slot arithmetic reserves one
embed for the overflow and one for the pool box, so a long Roster list pictures fewer models
than a Standard one — the price of the equipment box.

## v0.14.0 — the Chiyo-Bot card redesign and Share Army (2026-11-28, 8 commits)

`git log v0.13.1..v0.14.0`. Two threads: the Discord card became a designed object instead of a
text dump, and the builder's share path grew from one clipboard button into a dialog with three
ways to hand a list to someone. **No database wipe** — nothing touched the persisted online shape.

### The card: portraits, then one box, then colour (`33d9da9`, `63a335f`, `6f3164c`, `7e22ef4`)

The first cut gave every unit pick its own embed with its portrait as thumbnail, on the assumption
that same-colour embeds group into one card. **They do not** — the client rendered a stack of
separate boxes, and the maintainer ruled one box with separation lines between models. One box
means one embed and one embed means one thumbnail, so per-model portraits and a single card cannot
coexist under Discord's limits; the portraits stay in the app behind the deep-link button, and
`ArmySheetLine.icon` keeps carrying them as the seam a future rendered-image card would read. The
ruled layout: unit blocks separated by a line of `─` characters (embed descriptions render no
horizontal rule), upgrades as attached `↳` sub-lines instead of a comma tail.

Colour came next: embed prose renders none, so the unit list lives in one ` ```ansi ` code block —
the only text colour Discord has. The maintainer's light blue / green / orange reads as **bold cyan
/ green / yellow**, because the ANSI palette is eight basic colours with no orange, and **bold
(`1;3x`) selects Discord's bright variant** — the plain `0;3x` shades read dark and were rejected on
sight. Escape bytes and the fence count against the 4096 description budget as the bytes they are.

### Two failures that taught the module to speak (`6a1b252`, `b5126a3`)

The first staging run of the portrait card deferred correctly and lost every follow-up to
`Discord answered 400` — and the transport discarded the response body, the only place Discord
names the broken field. The body now rides into the log line, and it named
`embeds[1].thumbnail.url`: **the prod SSR build inlines globbed asset imports as base64 data URIs**
(static imports resolve to hashed client URLs; dev SSR serves plain paths, so no local preview can
show the difference). `?no-inline` on the icon globs forces the URL export; the rule lives in
`src/lib/data/CLAUDE.md` so the next asset glob does not rediscover it.

### Share Army and the QR ceiling (`61e9254`, `edb304f`)

**Share Army** replaces Copy Army Code: a dialog with **Copy Army Code**, **Copy Chiyo Bot Link**
(the `/chiyo army code:<code>` line ready to paste, `chiyoArmyCommand()`) and **Generate QR Code** —
the deep link `<origin>/?army=<code>` as an in-app symbol, code raw because its alphabet is
query-safe and every escaped colon costs the symbol two bytes. Escape unwinds QR→menu→close; the
house fade contract holds; a link past the encoder's ceiling degrades to a note plus Copy Army Link.

The ceiling itself moved: **QR versions 7–13** (level M, ~331 bytes) — version-information blocks,
multi-pattern alignment tables, and the **16-bit byte-mode count from version 10**, a standard rule
the old 1–6 range never exercised. The mirrored spec reader shared the 8-bit assumption and stayed
green on a non-standard v10 symbol; the 332-byte case exposed it by truncating the count to a byte.
Verified by the independent reader and by real jsQR decodes of v7/v8/v10/v13 symbols.

**Worth remembering:** a rendered Discord card is a third-party API with hard caps and its own
colour system — the embed limits, the ansi palette and the SSR asset inlining are all invisible
locally, so the staging `/chiyo` run is the only eyes-on check, and the refusal body is the only
witness when it says no.

## v0.13.1 — the phone-sleep hotfix train (2026-11-23, 3 commits)

`git log v0.13.0..v0.13.1`. Three fixes from the 2026-11-22 tournament and the reports that
followed it, released together because players on v0.13.0 were still meeting all three. **No
database wipe** — the diff over the persisted paths is empty; nothing server-side changed.

### The active seat survives a reload (`8d07fc0`)

Hot-seat's `activePlayer` lived only in the store and reset to `player1` on every load, so a
phone that slept and reloaded resumed through the open-game prompt on Player 1 — putting P1's
hidden scheme in front of whoever held the phone. The seat now lives in the persisted record
(`TwoPlayerMissionProgress.activePlayer`), hydrates as `player1` for pre-field saves, and the
store reads it as `$derived` — no copy beside the record to fall out of sync. The fact worth
carrying: this is a localStorage record **with** a hydrate mechanism, unlike the online shape —
a field added here needs no wipe conversation.

### The unit card names the copy's upgrades (`58ac0b3`)

Tournament feedback: the army rows wear an orange label per picked upgrade, but the unit card —
the screen a player opens to ask what a model does — never named the picks. An **Upgrades**
section now sits above Inventory, one pill per pick, opening the description in the card's own
popup stack so cross-reference links resolve (the builder's detail window joins segments as plain
text and drops them). `ArmyRosterRow.upgrades` already carried the resolved picks; five row-based
call sites pass them through, and a catalog unit, a summon or a Roster-format copy shows none.
Harness traps: a fresh copy has **one** upgrade slot (Pouch grants the second), picker rows carry
leading whitespace, and no upgrade in content has an icon yet.

### Reset Game Data, and reads that survive a sleeping phone (`060106d`)

Players reported the cache going unstable after turning the phone off and on. The mechanism:
Safari evicts or half-writes localStorage under pressure; the open-game marker still validates,
so the resume prompt offered a run whose progress record threw on parse — the two progress loads
were the only storage wrappers parsing raw. They now degrade a corrupt record to absent like
every other wrapper, so Resume starts a fresh run. The explicit escape hatch is a **circular
trashcan above the info button** — main-menu chrome, fading with the menu — behind a
confirmation: every local run record and the open-game marker go; **armies, notices and the
server-backed sessions stay** (clearing a tournament session locally is the stranded-seat bug
the lifecycle prevents). The scope was a confirmed ruling: local runs only.

## v0.13.0 — the Rulebook ships, and the visual overhaul lands (2026-11-20, 20 commits)

`git log v0.12.3..v0.13.0`. Three threads: the **Rulebook** becomes a real feature rather than an
inert menu button, the **visual overhaul** that had been staging for weeks arrives on every screen,
and the army side gains both a polish pass and its most consequential rules fix to date.

### The Rulebook (`90f9be9`, `5fa13a9`, `1bbd4dc`, `7727996`, `c85cbf7`, `95ed9c5`, `b76a4f4`, `bc7b3e5`, `f2d45ad`, `d49336e`)

The book's own table of contents — 19 sections, 55 subtopics, Core Rules v1.6 — behind the menu
button that had been inert since the menu restructure. The pipeline is
`scripts/dumpRulebookLines.mjs` (pdf.js line dump with x/y/height/width) →
`scripts/importRulebook.mjs` (reviewed repairs, block structuring) → one static
`content/rulebook/rulebook.json`, which the screen and its component share as a lazy chunk so the
menu never pays for the book. Reading is a two-pane master–detail strip on a phone and, from `sm`
up, one **fixed 584 px reading panel** beside a 320 px index rail that never scrolls away — hiding
the index must not rescale the reading surface, which is why the panel is fixed rather than flexed.
Prose caps at 68 characters per line, figures enlarge into a lightbox that glides back to its
thumbnail and never upscales past the picture's own pixels, and the book's block shapes each got a
block kind: `ladder` (the size chain), `aside` (Hint/Note/Example boxes), `table` (14's eight-column
item profiles, scrolling sideways in their own box), `list` (Flying's restrictions), `terms` (the
glossary as one `<dl>`), `figure`.

**The dump is damage, and the repairs are reviewed tables, not heuristics.** A PDF's text layer
arrives with the book's small-caps as `Front oF thE CArd`, diagram callout numbers glued onto prose,
and — worst — two-column pages whose columns interleaved. Each repair is therefore an explicit
reviewed table (`CAPTION_CHROME`, `PROSE_FIXES`, `JOINS`, `DROPPED_FRAGMENTS`, `CATEGORY_HEADINGS`,
`MOVES`, `TRANSCRIPTIONS`, `TRANSCRIBED_CHAPTERS`, `RUN_IN_HEADINGS`, `EXTRA_KEYS`), every miss
warns, and `rulebook.spec.ts` pins the result. Three chapters could not be repaired at all and were
handled differently: **CLASSES, SKILLS, TRAITS and COMBAT ARTS are generated from the app's own
catalogs** (23/24/69/5 entries, one subtitle each, roman level prefixes only when an entry really
has several levels), which also gave the rulebook **live cross-references** — a linked word renders
in the card's orange and opens the same `rulesLinkPopup` the unit card opens, so the book and the
card cannot quote different text; **14's example item profiles**, **STATES** and the **GLOSSARY** are
transcribed from the page by the maintainer, because their columns interleaved mid-word.

### The mounted model plays by its mount's rules (`74f10f4`)

Mounting the Lupus Rex under a Slayer Dragoon moved the stats, the size and the points — and left
everything else the rider's: no Bite & Claws among its weapons, no Hit and Retreat among its Skills,
no Acute Senses or Vigilance among its Traits, and a rules lookup asking a model that is not on the
table. `resolveArmyEntries` merged `effectiveMountedStats` and `effectiveUnitSize` only, while every
`UnitCard` reads Skills, Traits and Inventory from the row's `upgradedUnit`. The row now also
carries **`effectiveUnit`**: the union of both models' Skills, Traits, Combat Arts, Spellcrafts,
Stratagems, Special Rules and inventory, a shared leveled reference held at **the higher** level
(never a sum), a shared trait's dynamic values unioned, and **one inventory slot per item id** —
the card keys its item rows on the id, so a duplicate would be two rows under one key. On foot it
_is_ `upgradedUnit`, the same object. All five card call sites and the three summon lookups read it.

### The visual overhaul (`693282c`, `aa9fa9a`, `235ad1a`, `a5a2dc4`) and the builder's polish (`bd9b197`)

The menu became two levels (`main-menu` → `game-mode`) with an SSR'd boot screen whose overlay is in
the first painted HTML, the cave frame grew from the menu to sit behind the builder's panels, every
screen gained a choreographed entry and exit, the footer became the fixed `SiteInfo` chrome, and the
main menu now **arrives in beats** — a flat 200 ms fade read as a pop on a phone, judged on staging.
The builder gained the copy orb and vertical stepper, the Load Army dialog, swipe anywhere in the
strip with a warm `›` edge tab, a persistent top bar, and Return landing on the faction select.

### `/lab` (`7b8d572`, `f9565af`)

A rotatable CSS-3D table for rule demos with play/pause/rewind, and a coin that is an actual
stacked-disc cylinder — the feasibility answer for illustrated rules, not a shipped feature.

**Worth remembering: a mounted model is one model, but the army's _math_ is not.** Upgrade slots and
cost gates belong to the rider, and `domain/guildhallExport.ts` writes a mounted copy as **two
unlinked entries** with their own statlines and inventories, so handing the serializer the merged
model would give Freecompany's builder the mount's Bite & Claws a second time. Both consumers stay
on `upgradedUnit`, and `guildhallExport.spec.ts` pins it with a row whose `effectiveUnit` carries an
item the fixture's index cannot resolve — a serializer that reached for it fails the build instead
of writing one item too many.

**Worth remembering: the importer's fragment rule is strip-or-drop, and getting it wrong loses
content silently.** `Reaction).` — the closing of "…once per Activation (or Reaction)." — arrives
_welded to the front of_ the `13: INVENTORY (X) It represents…` paragraph, so a naive prefix-drop
deleted a whole key of the sample card while every assertion about the neighbouring key stayed
green. A fragment is now cut off the paragraph it is glued to, and only a paragraph left holding
nothing but debris is dropped whole.

**Worth remembering: the trait catalog keeps its text in `levels`, not `description`.** Generating
TRAITS from `description` alone produced 65 empty headings; only the importer's own "catalog entry
carries no rule text" warning caught it. Text lives in either field depending on the catalog, and a
lone level reads without a roman prefix.

**Worth remembering: a transformed ancestor traps `fixed`.** The rulebook's strip is translated, so
both the figure lightbox and the rules-popup stack render at the screen root — the third time this
class of bug has shipped, and the reason the components layer file states it as a rule.

**No database wipe.** The diff over `domain/online.ts`, `domain/tournamentEvent.ts`, `lib/server`
and `routes/api` since v0.12.3 is empty: this release is client content, presentation and one derived
row field, and an army code still decodes identically (`catalogFingerprint()` hashes ids and mount
pairings, none of which moved). Verified by svelte-check (0 errors, 0 warnings), **959 unit tests
across 42 files**, eslint and Prettier, `npm run build`, and the throwaway Edge harnesses — rulebook
figures 44, rulebook draft 112, rulebook wide 111, mounted-card 34, plus the visual and builder
passes (cave-frame 50, game-mode fade 14, builder entry 22, builder copies 20, builder swipe 13,
builder fade 13, load-army 17, site-info 23, hero-scale 18, special-rules 17).

---

## v0.12.3 — the campaign key art takes the background (2026-11-10, 2 commits)

A promotional swap: the fixed background is now the new campaign's key art
(`assets/Background2.jpg`, the candlelit hall with the party on the bridge) instead of the
snowy-mountain `OniQuestAdvisorBackgroundv3.jpg`. One import line in `+layout.svelte`; the scrim,
the layer classes and everything else are untouched.

**Worth remembering: a phone never sees the whole artwork.** `bg-cover bg-center` on a landscape
image in a portrait viewport shows its central vertical slice — for this art that is the heroes
themselves, the archer over the axe-knight, so the crop reads as a deliberate poster rather than an
accident. Panels are unaffected because they sit on `backdrop-blur` surfaces. The two bare-text
lines in the middle band ("Select Game Mode", "Choose a Season to begin.") do carry less contrast
than they did over the old dark snow, because the new art's centre is bright and the scrim falls to
15% there; that was reviewed on a 390×844 viewport and **left as is** — a conscious choice, recorded
in the theme spec rather than fixed silently. The old key art stays in `assets/` unreferenced:
Vite bundles only imported assets, so it costs nothing in the build and the swap remains a one-line
revert.

**No database wipe.** The diff over `domain/online.ts`, `lib/server` and `routes/api` since v0.12.2
is empty — this release touches one client import and two prose documents. Verified by
svelte-check (0 errors, 0 warnings), 911 unit tests across 38 files, eslint and Prettier, and an A/B
screenshot pair before and after the swap.

Detail: `git log v0.12.2..v0.12.3`

## v0.12.2 — fourteen rules of their own, finally visible (2026-11-09, 2 commits)

A rule the user spotted at the table turned out to be a whole unmigrated producer field.
**Bladebrethren Elite** — _"When declaring a Melee Attack as a Reaction, you may perform a M roll.
On success, regain the AP spent on this Reaction."_ — was assumed to be a one-off special case. It
is not: **14 of the 63 characters** carry `abilities_additional_info`, a rule belonging to no
catalog (neither Skill, Trait nor Stratagem), and the importer had never read it. Every one of them
was invisible in the app, and several are load-bearing: the Goblin Warchief's Fearless aura _and_
its "Stratagems are called Tribes" ruling, Djinnborn Marzban choosing its element for Resistance and
Affinity alike, Paladin of the Order succeeding a fallen Leader, Renegade Rasetsu's −4 Morale on its
party, Tomoe's Light Cover, Kogetsu's Protective Currents, Bonewalker's per-Undead-ally buff.

**Worth remembering: the paragraphs stay separate.** The field is a Strapi rich-text node whose
blocks are paragraphs, and three models (Chiyohime, Djinnborn Marzban, Goblin Warchief) carry two
_distinct_ rules in it. Running the whole node through `normalize` — which folds line breaks — would
merge them into one sentence about neither, so `specialRules` is `ArmyTextSegment[][]`, one entry
per block, and `lib/data/specialRules.spec.ts` pins both the id set and the split. The heading is
the app's own (**Special Rules**) because the producer titles 12 of the 14 `"Special"` and leaves 2
`null`. The panel sits below Stratagems behind **its own divider**, so it reads as set apart whether
or not the model has equipment — which matters most for Tomoe, who has neither inventory nor
stratagems and whose special rule is the only thing below her spellcrafts.

**And: adding the field invalidates nothing.** `catalogFingerprint()` hashes ids and mount pairings,
so a new field on a unit shifts no index — not one saved army, `?army=` deep link, tournament
registration or online seat. The Guildhall catalog regenerates byte-identically, which is the check
that a re-import moved content and not formatting. The unit card renders the _effective_ unit, so
`army.spec.ts` also pins that `upgradedArmyUnit` carries the field through: a return rewritten to
enumerate fields would make the panel vanish on upgraded copies only, invisible in the catalog.

Two traps found on the way. `data-import/units3.json` is still **not** a usable replacement for
`units.json` (3 of 12 sections), but its `characterList` agrees with ours on all 14 abilities
exactly, so the dump's staleness does not touch this field — the partial dump is good evidence, not
good input. And spec 08 claimed the builder header's back button reads "← Main Menu" while the app
renders the shared `ScreenHeader`'s "← Return"; a browser harness trusted the doc and timed out on
it, so the line is corrected in this release.

**No database wipe.** The diff over `domain/online.ts`, `lib/server` and `routes/api` since v0.12.1
is empty. Verified by svelte-check (0 errors, 0 warnings), 911 unit tests across 38 files, eslint and
Prettier, and a 17-assertion browser pass over the one-card, two-card, no-equipment and negative
cases.

Detail: `git log v0.12.1..v0.12.2`

## v0.12.1 — the Imported Casting Amplifier could not be exported (2026-11-03, 3 commits)

A hotfix for the Guildhall export. **Every** army carrying the neutral 4-point Imported Casting
Amplifier was refused outright — 422, `'{"kind":"unknown-item","itemId":"imported-casting-amplifier"}'
has no Guildhall counterpart` — from the Chiyo-Bot card's _Download for Guildhall_ button and the
route alike, while the Sand Kingdoms 2-point one exported fine. That asymmetry is what made it look
faction-specific rather than content-wide. Probed in production before and after with a minted code
(`afwh:1s:3-n`, Bladebrethren Elite + the upgrade): **422 → 200**, with the Sand Kingdoms code
`afwh:2s:0-5` at 200 throughout as the control.

The importer had invented an item for that upgrade to grant, because the producer's catalog carries
no "Imported Casting Amplifier" item — and an invented entry has no `producerId`, which is the one
field the serializer resolves a granted item through (`itemIndex[id].producerId → catalog.items[row]`).
The refusal was correct behaviour over wrong content. Two exports produced in Guildhall on request
settle what the content should be: upgrade row 9 (4 points, neutral) and row 42 (2 points, Sand
Kingdoms) both end with **the same** bare inventory entry — item row 46, `CASTING_AMPLIFIER`, no
join-row id, no `name__`. Their builder hands out the same accessory either way; only the upgrade
record differs. The synthetic display item now borrows that row's id, looked up **by code** so a
renumbered dump still resolves it.

**Worth remembering: the fix keeps the invented entry** rather than deleting it or repointing the
effect at `casting-amplifier`, however tidier that content model would be. `catalogFingerprint()`
hashes the item **id list**, so removing an entry would reject every code in the wild as
`roster-mismatch` — saved armies, `?army=` deep links on cards already sitting in Discord, tournament
registrations, online seats' armies. Adding a field to an existing entry hashes identically, so this
fix is invisible to every code ever minted. Any future "just delete that content entry" instinct has
to answer this first.

**And the blind spot is the one v0.12.0 recorded, arriving a second time.** The effect-kind audit can
see that a kind is _written_, not that the item behind it is _addressable_; the round-trip against
Freecompany's eight exports stayed green because none of them used this upgrade. So both guards now
sit at the source: the importer **throws** when a `UPGRADE_EFFECTS` grant has no producer row, and
`guildhallContent.spec.ts` audits the real content against the real artifact — both amplifiers must
resolve to row 46, and every item an export can be asked to write, granted or innate, must have a
producer row present. Both tests failed before the change, naming `imported-casting-amplifier`.

**No database wipe.** The diff over `domain/online.ts`, `lib/server` and `routes/api` returns one
file, a spec. Verified by re-running the real pipeline (`getArmyCodeCatalog → resolveArmyEntries →
buildGuildhallArmy`) for both ground-truth armies and deep-comparing `appliedArmyCharacterUpgrades`
and the granted inventory entry against their files: exact match on both. 905 unit tests across 37
files, svelte-check clean, eslint and Prettier clean. A re-import changes one line of content and
regenerates `catalog.json` byte-identically — the wide diff a re-import appears to produce is
Prettier collapsing the importer's unformatted arrays, not content drift.

Riding with it: doc 10's **"Another server adopting the bot"** section (`f791119`), which is where a
server admin's questions get answered instead of re-derived — the only gate is the portal's Public Bot
toggle, `permissions=0` is the privacy story, and the global command needs no re-registration.

Left open and recorded in spec 11 rather than guessed at: a Sand Kingdoms model can carry **both**
amplifiers, and since both now resolve to item row 46 the export writes two bare entries of QTY 1,
where their builder would probably write one entry with QTY 2. The serializer aggregates _upgrades_ by
QTY but walks _inventory_ by our item id, and the two ids differ. One such export settles it.

Detail: `git log v0.12.0..v0.12.1`

## v0.12.0 — the Guildhall export: a list Freecompany's builder can import (2026-10-27, 20 commits)

Chiyo-Bot could read a list into Discord and hand it back to this app, but not to the game's own
builder. **The Guildhall export** closes that: a second button on the card, and
`GET /api/guildhall-export?code=<army code>`, write a `.json` in Freecompany's own saved-army
format that their builder imports by file drop. The property the whole feature is organised around
is that **an exported army and this app's Army view are the same army** — the serializer consumes
`resolveArmyEntries` rows rather than re-deriving anything, so every effect application goes through
the code path the app already uses. A file that disagreed with the card next to the button that
produced it would be worse than no file.

**No database wipe needed.** The diff over `domain/online.ts`, `lib/server` and `routes/api`
returns eleven files, and none of them is a persisted shape or a schema change: `db.ts` and
`domain/online.ts` are untouched, the Guildhall pieces are new files, and the SSE fix below changes
an in-process registry that a restart already emptied. Live games and tournaments survive.

### A file, because there is no link to give (`021168e`, `c6b9306`)

Established by reading their client bundles rather than guessing: **six static routes**, no dynamic
one, and **zero `router.query` reads** in the army bundle; **saved armies live in that browser's
`localStorage`**, which a link from our origin cannot write; **`armyId` is `Date.now()`**, so forging
one addresses nothing; import is a `type:"file"` input plus `onDrop` on `/army-saving`. The journey
is therefore tap → download → drop → select, two clicks more than a deep link and the only door their
builder has. The route is **unauthenticated by design** — a share code is already public the moment
somebody pastes it into a channel, and this reveals nothing the code does not.

The code travels as a **query parameter**, not a path segment: codes carry `:`, `_`, `-`, `.` and `*`
(the mount marker), and `*` in a path segment is exactly what proxies and CDNs handle inconsistently.
This URL is clicked from a Discord button, so the encoding has to survive intermediaries nobody
controls. It is also **the only GET this app rate limits** (30/min per IP) — `hooks.server.ts` had
always limited POSTs alone on the reasoning that its other GETs are the app's own polling, and this
one differs on both counts that matter: it does real work and streams a large body, and it sits
behind a button any member of a channel can click.

### The artifact, and why it lives under `lib/server` (`fcfc5c2`, `8a38046`)

Their saved character is the **full Strapi object** — nested rule text, image metadata, per-stat row
ids — and fidelity requires copying it verbatim and patching only the leaf. Our content cannot supply
it: `scripts/importUnits.mjs` strips exactly those fields on purpose, because a phone has no use for
twenty kilobytes of description per model. So the importer generates a second artifact,
`src/lib/server/guildhall/catalog.json` (~600 KB, minified, `.prettierignore`d), holding what we threw
away.

Its location is the load-bearing choice. `lib/data` content reaches the phone through an eager
`import.meta.glob`; `$lib/server/**` makes a client import a **build error**. That is a structural
guarantee rather than a convention somebody has to remember, which is what you want when the thing
being kept out is half a megabyte of someone else's rules prose. The loader parses it lazily behind a
memoized promise, so boot does not pay for it and an online game never does either — measured, a first
export costs ~0.24 s and every one after ~0.005 s. Characters are 456 KB of it and irreducible;
everything else is narrowed to only what an upgrade can **grant** (trait groups, classes, skill
groups, combat-art groups, stratagems), derived from `UPGRADE_EFFECTS` rather than listed twice, and
the importer **throws** if a granted row is missing from the dump — a catalog that silently could not
build one grant would surface only as a refusal at export time, with no hint why.

Two keying conventions, both matching our content's own: most things key by **`kebab(code)`**, which
is exactly our id (`COALITION_OF_THENION` → `coalition-of-thenion`, and `AFFINITY__ELEMENT` →
`affinity--element` with the double hyphen — a fixture written from the readable form missed it, and
the failure surfaced as a bogus refusal rather than a mismatch). **Stratagems key by `slug(name)`**,
because a third of theirs have no usable code: several contain spaces (`"active support"`,
`"solemn- presence"`) and some are `null`.

Getting to those row ids needed content to carry them at all, so the importer now **stamps the
producer's id** beside ours on units, upgrades and items. That is safe for every code already in the
wild, which was the thing to check first: `catalogFingerprint()` hashes faction ids, sorted unit ids
with their mount pairings, upgrade ids with their effect kinds and choice-option order, spellcraft ids
and item ids — and nothing else, so adding a field cannot shift an index or change a fingerprint.

### The format rules that are easy to get backwards

Every one of these came out of diffing ground-truth exports against the producer catalog, and each
was a way to be plausibly wrong:

- **Copies duplicate; upgrades and items aggregate.** A second copy of a unit is a second array
  entry. A second copy of an upgrade is `QTY: 2` on one entry. Same concept, opposite representation,
  one document.
- **A mounted model is two unlinked entries.** Rider and mount sit side by side with nothing joining
  them (`mount_character.data` stays `null` — dead Strapi residue) and **each keeps its own
  statline**, so `effectiveStats` must never be written into either: their app combines them at
  display time, and writing the combined value double-counts the mount.
- **Elements have two provenances with two shapes.** One the model was born with rides inside the
  character object and carries **no** `spells`; one an upgrade granted is pulled from their
  `elementList` and carries **all** of them (Elder nests 19 spells with full rules text). Academy
  Expeditioner after Elemental Lineage is stored as `[ELDER bare, WATER with 20]`. Lineage **appends**,
  Mana Catalyst **replaces**.
- **A granted rule is assembled, not copied**, and the injected group's nesting **differs per kind**:
  `trait_group` keeps its nested `traits`, while `skill_group` and `combat_art_group` strip theirs.
  Classes and stratagems are flat rows with no levels. Do not generalise one rule to the others.
- **Display caches are not refreshed** — a spellcraft bumped to level 4 still reads
  `name__: "Art of Sorcery, lvl 3"`. Regenerating that string would make our file differ from what
  their own builder writes.
- **Roster format inverts the document**: `mode: "TOURNAMENT"`, `armyCharacterList: []`, units in
  `roster.characterList` with the `appliedArmyCharacterUpgrades` key **absent entirely** (not `[]`),
  and the equipment pool as raw upgrade objects one per copy rather than aggregated. `mode` is the
  discriminator — their own default state pairs `NORMAL` with `TOURNAMENT_ROSTER`, so the variant is
  vestigial unless mode is `TOURNAMENT`.
- **`armyPts` / `rosterPts` are caps, not totals.** Their builder computes the total itself, so this
  side does no points arithmetic.

Anything unrepresentable is a **typed error, never a best guess**: eleven `unknown-*` kinds for
content drift, `malformed-catalog` (a group with no entry at the requested level — taking the nearest
would write the wrong rules text into a player's army), `unrepresentable-inscription` (Glyphscribe's
per-copy stat overrides have no observed representation in their format), `roster-mismatch` (409, a
code built against older content — the one a whole Discord hits at once on re-import day), and
`unsupported-effect`.

### Three defects, and only one of them was found by the thing built to find it

1. **Element trimming.** The round-trip harness against Freecompany's own exports found that the
   serializer was copying each element's `spells` array through, ballooning every exported caster.
   **The first fix was wrong**: `dba1bde` blanket-stripped `spells`, which matched the three samples
   that then went byte-perfect — and none of the three contained a granted element. Reading the
   element objects directly rather than the diff totals is what revealed the two-provenance rule
   (`a242773`). **A fix verified only against samples that lack the case it concerns is not
   verified.**
2. **A missing key on mounts.** Mount entries needed `appliedArmyCharacterUpgrades: []` in standard
   format. The _test fixture's_ mount happened to include the key, so the suite passed against a
   serializer that was wrong. **A fixture that already contains the field under test hides its
   absence** — build fixtures from the real producer object.
3. **Four effect kinds the serializer never wrote.** `class`, `skill`, `combatArt` and `stratagem`
   are applied by our domain and were written by no part of the export, so five upgrades shipped with
   the upgrade listed in `appliedArmyCharacterUpgrades` and the grant silently absent — a model
   missing what the player paid for. **The round-trip could not have caught this**: none of the eight
   samples used any of those five upgrades, so every diff stayed green while the defect sat in the
   code. It surfaced only by auditing the kinds in `ArmyUpgradeEffect` against the kinds the
   serializer writes. **A corpus of ground-truth samples covers only the cases the samples happen to
   contain; coverage of the _input space_ has to be checked separately.** That is why
   `unsupported-effect` now exists as a **tripwire** — all twelve kinds are covered today, so it is
   inert, and its whole job is to stop being inert the moment a thirteenth is added to the domain —
   and why the audit itself is a permanent test (`82455e4`) that derives its expectation from
   `ArmyUpgradeEffect` rather than restating it. An audit that duplicates the thing it audits will
   eventually disagree with it, and be believed.

Verification ended at **six of eight ground-truth exports reproducing byte-for-byte** (including the
granted-trait and mount cases), with every remaining difference accounted for as array ordering, a
stale producer dump, or a choice upgrade the harness declined to reconstruct. Then, because four of
the five granted-rule shapes exist in no file of theirs — their builder has no handler for any of the
five upgrades that grant them — two test armies covering all six grant-bearing upgrades were
**imported into Guildhall itself** (`22ee17b`): every grant rendered, and the sharpest case was
Resourceful II with Survival (Difficult) on an Eonian Runner that has **no innate traits at all**, so
nothing on it could have come from the character object. Both totals read 56/85, so their cost model
agrees with ours. Import is the only verification available for those shapes, and it is now done.

### Left open on purpose

- **`expedition-leader` / `journeyman-adventurer` are a fairness call, not a technical one.** Their
  client has no handler for either, and their upgrade objects carry no structured trait or stratagem
  relation at all — both grants exist purely as prose inside `description`, which is why they can
  neither apply them nor duplicate them. We bake in the rulebook-correct reading, and the import test
  confirmed both render **exactly once**, so the double-display worry is empirically gone. What
  remains: an army imported from us is stronger than the same list built natively there, visible to
  both players in a tournament. Worth reporting to Freecompany as a bug, since their own card text
  promises grants their builder does not make.
- **The producer dump is stale** (`data-import/units.json`, 2026-08-31, against their 2026-09-10
  edits), which is why the round-trip showed array-ordering noise, why one Glyphscribe sample is
  still unexplained, and why we carry two live rules errors — Cryomancy's attack mode should be
  `RANGED`, and Art of Sorcery's Armor-Piercing markup was repaired upstream. The replacement offered
  so far, `units3.json`, carries **3 of 12 sections and cannot be imported**: the importer does not
  guard against an empty list, so it would write nine valid-looking empty catalogs. This affects the
  whole app's content, not just this export.
- **`structureVersion` drift.** Everything observed says `"2.0.0"`; nothing compares it against
  anything. The constant is exported so a guard has somewhere to live.
- **No permanent route test.** The end-to-end pass was a throwaway harness plus curl; a committed
  test would need a route-handler pattern this repo does not have yet.

### The SSE fix that shipped alongside it (`c61ea4b`, `2500afe`)

The channel registry removed a sender in exactly one place — the `ReadableStream`'s `cancel()`
callback — and the other signal was thrown away on purpose, with the assumption written in the
comment beside it: `catch { /* Stream already closed; cancel() cleans up. */ }`. A client that
vanishes (tab closed, phone locked, network dropped) does not necessarily produce either a cancel or
a throwing enqueue, so its sender could stay in the channel Set with its 25 s heartbeat still
running. That is functional rather than cosmetic: `subscriberCount()` gates new subscriptions at
`MAX_SUBSCRIBERS_PER_GAME` = 8 (tournaments 40), so a match whose players refresh eight times starts
answering 429 to the phones that are actually there.

**Why it surfaced now:** until v0.11.0 production ran at `min_machines_running = 0` and auto-stopped
after roughly five minutes idle, and every restart cleared the in-process Map. The leak was
self-healing because nothing ran long enough to accumulate. **Making production always-on removed
that mitigation.** The fix routes every teardown through one idempotent `detach()`, reachable from
three triggers instead of one: `cancel()`, the request's abort signal (now threaded from both events
routes as `request.signal`), and a heartbeat backstop checking `controller.desiredSize === null`. The
backstop is deliberately redundant, because it is not established that adapter-node aborts
`request.signal` on every disconnect path — a half-open TCP connection is exactly the hard case. Ten
tests, including the one that names the consequence: eight subscriptions exhaust a game's cap, and
aborting all eight recovers every slot.

`2500afe` then **retracted the incident claim** the first commit had justified itself with. Staging's
`/api/health` reading `sseStreams: 1` minutes after "the only client had gone" was a misreading — the
log showed a client reconnecting seven seconds after a machine restart, and the counter-evidence had
been there all along, read backwards: `/events` had been opened twice with the count still at 1,
which is `cancel()` working. What survives is a code-review argument, not an incident, and the
comments were corrected to match. **The transferable error is worth more than either correction: a
server-side counter is not evidence that a client is gone.** Read the request log for a reconnect
before inferring one, and prefer a fresh-process baseline over a count read from a process of unknown
history.

### Dev and ops hygiene (`7287c9f`, `2538e68`)

The dev server died mid-session with `EBUSY: resource busy or locked, watch
'data-import/exportarmy.json'` — a producer export being written while chokidar walked the tree
emitted an unhandled `error` on the FSWatcher, which takes the Node process down. `vite.config.ts` now
ignores `**/data-import/**` and `**/.qwen/**`; nothing in the app imports either folder, but no
`server.watch` was set at all, so Vite watched the whole root and picked both up by proximity. The
`.qwen` half also removes the stray `[vite] (ssr) page reload` storm that used to drop a
mid-journey verification harness back to the startup prompt. Verified by A/B against the actual
failure mechanism — hold an exclusive lock on a file, then start the server — **with a control**: the
same probe on a non-ignored path still crashes, which is what makes the passing case mean something
rather than proving the lock was never taken.

Staging went back to `min_machines_running = 0`: it had been pinned to 1 only while the Discord
Interactions Endpoint URL pointed at it, and production took that over in v0.11.0.

Spec: `docs/functional-spec/11-guildhall-export.md`.

---

## v0.11.0 — Chiyo-Bot: an army code read in Discord (2026-10-26, 12 commits)

Sharing a list meant screenshotting a phone and squinting at it in a channel. **Chiyo-Bot** replaces
that: `/chiyo army code:<code>` answers with an embed card describing the list — faction colour and
logo, format, total against its cap, one line per distinct pick, the Roster equipment pool, the
fingerprint in the footer — plus a button that opens the same list in the app's Army Builder.

**Deployed with no database wipe.** The documented test over `domain/online.ts`, `lib/server` and
`routes/api` returns new files only (`discord.ts`, its spec, the interactions route) plus an
additive memoized `getArmyCodeCatalog()` in `content.ts` and one rate-limit exemption in
`hooks.server.ts`. `db.ts`, the schema and the persisted online shape are untouched, so live games
and tournaments survive the deploy.

The release is **not** purely additive on the ops side: **production went always-on**
(`min_machines_running = 1` in `fly.toml`, matching staging), for the reason in _Cold start_ below.

### The four locked decisions (`f825dd8`)

Each was taken over a concrete alternative, and each still constrains what the bot can become:

- **A route in the existing app**, not a new repo or a second Fly app. An army code is base36
  _indexes_ into the content catalogs behind a roster fingerprint, so a bot carrying its own copy of
  the content would mis-decode after any re-import; resolving in-process through `decodeArmy` →
  `resolveArmyEntries` cannot contradict the app's own Army view. A second app would also have met
  this org's IP-provisioning failure on its first deploy.
- **An embed, not an image.** Nothing in-repo can rasterize text: there is no webfont anywhere in
  `src` (the UI is Tailwind's system stack), `pdf.ts` uses viewer-side Helvetica and embeds no glyph
  outlines, the production image is `node:22-slim` with dev dependencies stripped on a 256 MB
  machine, and the SPA has no URL for an army a browser could be pointed at.
- **Slash commands only**, over Discord's HTTP interactions endpoint. A gateway websocket would be
  killed every idle period.
- **Defer, then follow up**, for Discord's 3 s first-response limit.

`getArmyCodeCatalog()` is the **one sanctioned exception** to "the game flow loads no army
catalogs". The ruling it looks like it breaks still holds: `payload.ts` cannot read a format out of
a code, army legality stays the client's word, and no seat's registered army is ever decoded
server-side. Both `lib/server/CLAUDE.md` and `QWEN.md` were amended to name the exception rather
than leave the rules file asserting something the layer file contradicts (`fd25dd4`).

### The three phases (`55b73de`, `b2f9640`, `ba891cd`)

1. **The sheet** — `domain/armySheet.ts` resolves a code into a flat, presentation-free sheet. It
   knows nothing about Discord or its character budgets, so an unfurl route or an image renderer
   would read the same thing. The total is **not recomputed**: it is `armyPoints + rosterPickPoints`
   over `unitsForFaction`, the exact expression the builder's points derived uses, with a test
   asserting parity so a card cannot disagree with the counter it stands in for.
2. **The endpoint** — `lib/server/discord.ts` holds the whole protocol (Ed25519 verification over
   the raw bytes, the card, the follow-up call) and every player-facing string in one `MESSAGES`
   object, so the maintainer's voice can be rewritten without touching logic. No dependencies:
   `node:crypto` verifies and global `fetch` talks to Discord — the same reason `pdf.ts` and `qr.ts`
   are hand-rolled. The **bot token is never needed at runtime**; the follow-up is authenticated by
   the interaction token, so the deployed app needs only the application id and the public key.
3. **The deep link** — `?army=<code>` on the single page, reusing the paste-a-code path from
   v0.10.0. It replays every pick through the domain guards, so **a deep-linked list can never be
   invalid**.

Three traps that cost real time:

- **Copies collapse on the `ArmyEntry`, not on the resolved row.** The row has already lost which
  spellcraft or option was chosen inside an upgrade, so keying on it merged two copies leveling
  different spellcrafts into one line and silently hid one of them. Upgrade order deliberately does
  _not_ split a line — the same set in a different order is the same list. Both are pinned by tests,
  as is a mounted copy staying out of an unmounted one's count.
- **`contentStore.loadArmy()` must be awaited before an import.** The catalogs are non-eager globs,
  so an unresolved code is not read as invalid but as `roster-mismatch`, because an empty catalog
  cannot reproduce the fingerprint. Every shared code would have looked stale — which reads like a
  content bug rather than a missing await.
- **The signature covers the bytes as they arrived**, so the body is read once as a buffer and
  parsed from that rather than through `request.json()`; equivalent re-serialized JSON will not
  verify. Verification also refuses a timestamp more than 60 s off, which is what stops a captured
  interaction being replayed.

`hooks.server.ts` gained its **one rate-limit exemption**: every interaction arrives from Discord's
own address range, so a shared per-IP bucket would throttle the whole bot and let one busy server
starve every other. The Ed25519 signature replaces the limiter as the authentication and an
unverified request gets a 401; the 64 KB body cap still applies.

The deep link **outranks the resume chain** and returns early rather than suppressing it — a click
on _Open in Army Builder_ is a more explicit intent than a run left open — but it **leaves that run
untouched in storage**, so it still resumes on the next plain launch. The link borrows the session,
it does not consume it.

### Cold start: the failure the bot actually produced (`7c00e1e`, `9c49a3f`, `a2481a8`)

Staging caught one real failure. The first command after a cold start deferred correctly (200 in
76 ms — the first catalog load) and **the webhook post failed**, leaving that player on
"thinking…" forever while the four commands after it all delivered. It was undiagnosable because
delivery returned a bare boolean, collapsing "Discord answered a 4xx" and "the call never reached
Discord" into the same `false`. Delivery now returns the reason and the attempt count, and a
transient (transport error, 429, 5xx) is retried once after 400 ms. Any other 4xx deliberately is
not: Discord refused the payload itself and would refuse the same bytes identically.

**The cause is still unknown.** The machine had been listening 29 s before that request, which
weakens a just-booted network story, but a payload Discord rejected would have failed every attempt
rather than only the first. The retry is a mitigation, not a fix, and the spec records it as
observed behaviour with its evidence. `a2481a8` closes the other half of the blind spot: a retry
that _succeeded_ used to log nothing, so "recovered" and "never happened" were indistinguishable.

The measurement that changed the ops posture: a health probe against a **stopped** machine took
**4.71 s end to end** (the proxy's own `machine became reachable` line read 2.4 s; boot ran start →
Node listening ~3 s → health passing ~4 s). Discord allows 3 s and starts that clock when it sends,
so the entire budget is gone before the handler runs a line — **deferring cannot help**, because the
deferred response is exactly what Discord never stays connected long enough to receive, and the
interaction is dropped without the app ever logging it.

**`min_machines_running` is a floor on auto-stop, not a resurrection guarantee.** Proven by
`flyctl machine stop` then five `flyctl status` polls over 5.3 min with no traffic sent to the app
(flyctl talks to Fly's API and cannot wake a machine): Fly never restarted it. A _running_ machine
is kept running indefinitely (12 m 22 s of zero traffic observed, where the same idle had
auto-stopped it in ~4.6 min), but a stopped one stays stopped until a request arrives. Hence the
step that must not be skipped: **warm the machine with a health probe after every deploy.**

Staging went to `min = 1` in `9c49a3f`; **production follows in this release**, because shipping a
bot to a machine that auto-stops would drop the first interaction after every idle period
silently. Players get the same benefit — no more 4 s first click on an online game. ~$2.19/mo at
shared-cpu-1x/256mb (cheapest-region figure; `fra` may differ).

### Verification

848 unit tests. The security-critical piece is covered without Discord at all: a real Ed25519
keypair generated inside the spec signs `timestamp + body`, and the check refuses a tampered body, a
signature carried onto another timestamp, a stale replay and malformed keys. Beyond that, two
throwaway harnesses (in `~/.qwen/tmp/oni-verify/`, outside the project root so the dev server does
not full-page-reload every browser): **22 assertions** on the deep link in Edge, including a
control pass proving the resume prompt _does_ fire without the param so the negative assertion is
not vacuous; and **12 assertions** posting real signed payloads at a spawned vite — unsigned,
forged, stale-replayed and body-swapped all 401, PING answered `{type:1}`, a command answered
`{type:5}` with nothing unhandled. Then a **live pass against real Discord on staging**: endpoint
URL saved, command registered guild-scoped, cards delivering with a working deep-link button.

Two harness traps worth keeping: spawn vite through `node node_modules/vite/bin/vite.js`, not
`npm.cmd` — Node 24 on Windows refuses to spawn a `.cmd` without `shell: true`. And the deep-link
harness's "press outside the popup" must click something inert (the header title) or it lands on a
table panel's Enter Game and walks the device into its match.

### Deferred

**The image** — both viable paths (a browser-side canvas on a new share route, where real fonts are
free; or a hand-rolled PNG encoder beside `pdf.ts`, which still needs a font asset to supply and
license) are larger than everything above combined. Decided: ship the text card and choose with
something real in front of us. **Link unfurling** — an SSR'd `/army/[code]` with `og:` tags would
make a bare URL preview itself with no bot involved, and it is the same route the image path would
want. **Mentions and free-form chat** — needs the gateway, the message-content intent and an
always-on process.

---

## v0.10.0 — summoning, and attaching an army by pasting its code (2026-10-25, 9 commits)

Two features: **summoning**, across all three modes, and the **paste-an-army-code shortcut** on the
single-phone slots. **Deployed with no database wipe** — unlike v0.9.0 this release touches
neither `domain/online.ts`, `lib/server` nor `routes/api`, so the persisted online shape and the
schema are unchanged (verified by `git diff v0.9.0..develop --stat` over those paths coming back
empty). The only online change is two new action kinds inside the existing `vitality-committed`
payload, which a client that does not know them skips rather than chokes on. Army codes are also
unaffected: the new content bucket sits outside `codeUnitPool()`, so the fingerprint never moved.

### Summoning (`2fab769`, `e25105f`, `6353c28`, `a5d1711`, `23a178a`)

Creatures a spell puts on the field during a game, which the producer dump has carried since the
first import and the importer has skipped all along — nothing could recruit a model with cost 0
and limit 0. Nine are summonable: six faction-less tokens (Gargoyle, Golem, the Earth and Water
Elementals, Colossus, Blighted Riftspawn) plus three Undead that are **dual-nature**, bought into
a list _or_ raised mid-game (Bonewalker, Vengeful Spirit, Forgotten Hero). The Riftspawn is the
one summon-only creature. The phased-out Imp gets no creature; `summon-imp` stays in the spell
catalog unlinked.

Decisions still worth knowing:

- **The bucket is outside `codeUnitPool()`, deliberately.** That pool is `factionUnits +
neutralUnits` sorted by id and is what the army-code fingerprint hashes, so a token landing in
  either would take an index, shift every unit after it and reject every code a player had ever
  saved or been sent. `armyCode.spec.ts` pins it by encoding a list with an `aaa-summon` in the
  pool — a name that sorts to index 0 — and asserting the code is byte-identical.
- **Tier and the spell→creature link are hand-authored** (`SUMMON_SPECS`, beside
  `MOUNT_ASSIGNMENTS` and `UPGRADE_LOCKED_CODES`), because the producer carries neither: there is
  no tier field anywhere in the dump, tier survives only inside the display name, and a summon
  spell names its creature in free text. `lib/data/summons.spec.ts` asserts every conjuration
  creature's tier and element still match its spell, so a dump that breaks the coincidence fails
  loudly instead of gating silently wrong.
- **Conjuration binds on Affinity**, so the Vizier of Conjurations (Conjuration IV, Elder + Earth)
  reaches four Earth creatures and _not_ the Water Elemental — only an Elemental Lineage or Mana
  Catalyst choice grants Water. Eligibility must therefore read the **effective** unit, never the
  catalog original. **Necromancy** is element-blind, **faction-agnostic** (a Sand Kingdoms
  necromancer raises an Oni Clans Bonewalker) and gates on the spellcraft's **presence, not its
  level** — a ruling, since Na'ra carries Necromancy III while Raise the Undead is level 5. The
  Deathweaving Fan lifts the Tier I/II cap, which is the only thing that reaches the Tier V
  Riftspawn. The rulebook's Summoning Limit is deliberately unmodelled.

The two traps that cost real debugging:

1. **A summoned creature has no `ArmyRosterRow`.** Every vitality flow in `+page.svelte` resolved
   its base HP/STA through a roster row, so damage, healing, States, Stagger, Stun and Activation
   Management all **silently no-opped** against a summon — the flower sat there untouched no
   matter what was done to it. Unit tests could not catch it; a browser pass did. All twelve sites
   now go through `basesWithin(view, entryId)`, which falls back to the creature's own spec.
2. **Online needed no new event type.** A summon is a `vitality-committed` row whose action is
   `{ kind: 'summon', unitId, hp, sta, undead }`; Dismiss is `{ kind: 'dismiss' }`. The **bases
   ride inside the action** because the server loads no catalogs and neither published roster has
   a row for the creature, so `foldHistory` registers them as it replays. The caller travels in
   the entry's existing `originEntryId` — which already means "the model on the actor's seat that
   acted" — so the commit shape grew no field either.

The three vanish rules: a summon at zero Life is **removed** rather than going Incapacitated or
Dead; a summoner going Incapacitated **or Dead** drops everything it called, transitively (both
States count, because an Undead summoner goes straight to Dead); and removal is **permanent** —
healing the summoner back does not return its creatures. Online stores no removal at all: the fold
only replays forward, so permanence falls out of that. Which produces one deliberate asymmetry —
**undoing the blow that felled the summoner does bring them back**, because that blow then never
landed and neither did the cascade. `settleVitalityStates` moved out of both stores and into
`setMissionVitality`/`setTwoPlayerVitality` so no caller can commit a vitality record that
skipped the rules.

Also: `.neon-lilac` is the summoning mechanic's hue (violet is the hot-seat swap's) and inherits
`.neon-border`'s reduced-motion fallback; a summon's `UnitCard` takes **no** `faction` prop (now
optional), because Necromancy is faction-agnostic and the caller's faction would be a lie; and
`battleReportStats` counts damage and heal rows only, so calling a creature never inflates a
ranking — pinned by a test, since these reports are the play data that goes onward to Freecompany.

### Attaching an army by pasting its code (`badf557`)

Building a list and naming a save before you can play was the slow part at the table. The
single-phone slots (solo, P1, P2) now carry an _Or import an army code_ field that attaches the
list straight to the run under a default name (**Player army** / **Player 1 army** / **Player 2
army**) and **saves nothing** — a friend's code pasted once should not clutter the saved-army
list. Online and tournament keep the saved-army flow, since each device picks for itself there.

`pickedArmyFromCode` decodes, refuses a code whose format is not the slot's (`'wrong-format'`, so
a mission run cannot be handed a Roster list and discover it mid-game), and **re-encodes what it
stores** — folding a legacy `t` format character to `r` and guaranteeing the snapshot decodes
against the current catalogs rather than trusting the paste. `contentStore.armyCodeCatalog` became
the one catalog every decode in the app uses, replacing two inline literals, so a pasted code is
checked against exactly the content that later renders it.

The fix hiding inside it: `openPickArmy` used to dead-end into _"It seems you don't have any saved
armies. Do you want to create one?"_ whenever the save list was empty, so **a brand-new player
could never reach the picker at all** — precisely the person holding a code from a friend. On the
code-capable slots the picker now opens anyway, with _No saved armies yet_, its code field, and a
**Create an army** button; the old prompt survives only on the multi-phone slots.

Verified by 815 unit tests and three Edge harnesses (53 + 36 + 24 assertions): the picker's
gating for both families, portrait→card, placement below the caller, the lilac ring, both vanish
rules, heal-does-not-return versus undo-does, two devices folding the same creature onto the same
id, the report over a summon-carrying log, and the code field's refusals and default names.

## v0.9.0 — the online rebuild, tournaments, flowers and reports (2026-10-13, 56 commits)

Two features landed in this order: the tournament, then a ground-up redesign of the online front
door; the Battle Flowers, the interaction log and both reports followed on top. **Deployed
2026-10-13 with a database-wide wipe** — the online half could not carry its pre-redesign rows
(a seat gained required `army`/`combatArmy`/`leader` fields, the phase union changed, and there is
no `hydrateOnlineGameState` to migrate with), and a wipe takes the tournament tables too, which
was accepted by choice. The procedure that worked, and the rule for any future change to the
persisted online shape, is in `PROGRESS.md`.

### Tournament (`9367fc1`…`19d7fea`, 9 commits)

A Tournament Organizer configures an event, invites players by link or QR, assigns pairings
and starts rounds. Built in five steps, each shipped behind the previous one.

- **Configuration wizard** (`9367fc1`, `566e201`, `134cc3e`) — a red **Organize Tournament**
  entry on the mode select, then a local three-pane wizard on `TournamentDraft`
  (`domain/tournament.ts`): basics (name, external link normalized to http(s), organizer,
  "TO also plays" revealing a Roster army pick), Missions & Tables (Add Quest popup, one
  editable name per table, count derived as half the field), and a read-only Overview
  (`TOURNAMENT_SETUP_STEPS`, `previousTournamentStep()` as the only back rule). Nothing is
  persisted or sent while configuring.
- **Server-side creation, lobby and joining** (`75a4627`) — `TournamentState`
  (`domain/tournamentEvent.ts`) with `createTournamentEvent`/`joinTournament` guards and the
  `viewForTournamentToken`/`peekTournament` visibility filters; `tournaments` +
  `tournament_events` tables; `tournamentRepository.ts` mirroring the games repository (one
  write transaction per mutation behind its own FIFO queue, so concurrent joins cannot
  double-book a seat); `sse.ts` became a registry factory shared by games and tournaments.
  Create Tournament first shows the retention notice — data kept 48 hours _after it
  concludes_ so a report can be generated — and only a proceed from that makes the first
  server call.
- **Resume and abandon** (`ff0ab26`) — a stored seat session produces a startup **prompt**
  rather than dropping the device in, and it is the third startup claim (after the online
  seat, before the local game). Abandon is the only way out and always reaches the server:
  `leaveTournament` frees a player's seat (lobby only — a seat in a running pairing needs a
  forfeit rule that does not exist yet), `cancelTournament` is the organizer's and sets
  status `closed` with **seats kept** so every open device still authenticates and can be
  told what happened instead of meeting a bare 404. The lobby's ← Return opens the same
  prompt; there is no local-only exit any more, because that is what stranded seats.
- **Starting and match prep** (`8c5a293`) — `/start` needs ≥ 2 registered players with at
  most one seat empty; `/assign` and `/start-round` drive the `tournament-round` screen,
  which every device reaches by following the event **status**, not a click.

**Worth remembering:**

- **The QR symbol is encoded in-app.** `npm install` is blocked on this machine, so
  `domain/qr.ts` is a from-scratch byte-mode, EC-level-M, versions 1–6, mask-0 encoder
  rendered as SVG — nothing about a join link goes to a third-party generator, which matters
  because the link _is_ the credential to join. Verified by an independent in-spec reader, by
  jsQR decoding the rendered symbol, and by diffing codewords against a third-party encoder.
  That verification found two real bugs: the timing pattern was drawn over the finder rings,
  and the RS generator multiplied by x in the wrong direction.
- **The BYE is a first-class occupant**, `{ kind: 'bye' }` next to `{ kind: 'seat',
seatIndex }`, assigned by the organizer like any player. This settled the long-open "who
  takes the BYE" question as _the TO's choice_; what a BYE win is worth in points is still
  open.
- **The assignment gate is not just "everybody assigned".** With four tables and six players,
  2/2/1/1 assigns everybody and still strands two of them without an opponent, so a table
  holding a single occupant blocks Start Round.
- **Table assignment needs two input paths.** HTML5 drag-and-drop does not exist on touch, so
  there is pointer-event dragging _and_ tap-a-chip-then-"Place here" — and only the second is
  keyboard/screen-reader reachable, and only the second works when the pool and the target
  table are not on screen at once.
- **`payload.tableIndex ?? undefined` was a bug**: `null` means "back to the pool" and
  collapsing it into "missing" made unassigning 400. A `null` that carries meaning must not
  go through `??`.
- **Svelte eats whitespace at an inline `{#if}` boundary** — `every player{#if odd} and the
BYE{/if}` rendered as "playerand the BYE". Recorded in `src/lib/components/CLAUDE.md`.
- **Chromium's `URL` accepts `https://not a link`** (percent-encoding the spaces into the
  host) where Node throws, so link validation that only parses is engine-dependent. The
  domain rejects whitespace before parsing and a unit test pins it for both engines.

### The round plays: `game`, `scoring` and the conclusion (2026-10-02)

The round's `game` and `scoring` phases got their content: a table's match became an ordinary
online game the tournament owns, the organizer got a megaphone, and the event learned to end.

- **Enter Game** — a table's match is created by the first of its two players to press it, with
  **both seats filled** from the registrations (`createTournamentGame`), the round's mission and
  its season; the second press takes the other seat. No join code, no approval, no mission to
  pick: the pairing was already decided. From there the pair walks the ordinary online flow, and
  the match's exits come back to the board (`Return to Tournament` on the score screen, the
  header's Return, and a silent tournament resume when a device reloads into its match).
- **The game id is derived** — `CODE-R{round}T{table}A{attempt}` — which is what makes Enter Game
  idempotent and race-free: two devices pressing at once aim at one row, and the second insert
  meets a primary-key conflict instead of opening a rival table. `/enter-game` also **re-mints the
  caller's seat token**, the recovery path for a device that lost its session (the old token dies,
  which is the same one-token-one-seat rule a join lives by).
- **Results report themselves.** A finished game folds its VP into the round
  (`recordTableResult`, idempotent — a retention auto-finish and a leader's last click can both
  arrive), the standing is **cumulative across rounds**, and the round moves to `scoring` by
  itself when its last table reports. The organizer's **Next Round** archives the round into
  `completedRounds` (the report's raw material) and opens the next mission; **Conclude
  Tournament** ends the event onto the final standing — gold, silver, bronze and grey, ties
  sharing the higher place.
- **A dead table replays** (a closed game bumps the table's `attempt`, giving the replay a fresh
  id); there is deliberately **no organizer score override**. A BYE table is settled at round
  start with **5 VP**, so it never holds a round open.
- **The megaphone** — per-table composers on the board plus a broadcast in the organizer's
  header; a player's inbox lives in the header of the board _and_ of all six online screens,
  glowing yellow with a count while unread, grey once read, closing on a press outside. Messages
  belong to the round they were sent in and carry per-seat read state.
- **A concluded event frees no seat**: its exits are local, because a freed seat would drop that
  player out of the archived standing the 48-hour report window exists to keep.

Traps this pass added to the collection:

- **Vite full-page-reloads every connected browser on any write under the project root** —
  including a throwaway `.mjs` harness in `.qwen/tmp/`, which made mid-journey devices drop back
  onto the startup prompt and read as a flaky app. Harnesses live outside the tree now.
- **"Press outside the popup" must click something inert.** The first attempt clicked mid-page
  and landed on a table panel's Enter Game, walking the test device into its match.
- **A re-minted token retires the old one**, so a harness that keeps the first Enter Game's
  session and presses again gets a 401 on the old token — correct behaviour, surprising test.

**Next, agreed but not built:** the tournament report — `completedRounds` holds everything it
needs and the **Prepare Tournament Report** button is on the conclusion screen, inert.

### The online redesign (`da407c1`…`4ddd789`, 17 commits)

The online mode's front door was inverted, its opening grew two preparation steps, its rounds
lost their sub-phases, and its game view became a tracker.

- **A game is born set up** (`ba18257`) — the create screen is a **frontend-only draft**
  (player name, season → mission, army) and **Open Lobby** is the first server call. Gone
  with the old flow: `canSelectMission`, `selectMission`, `/select-mission` and the lobby's
  Mission Selection card. The joiner does the same, so **both seats arrive with an army**
  (`PendingJoin` carries it through and `acceptJoin` seats it).
- **Readiness** (`283e14e`) — `OnlineSeatState.ready`, toggled by its own seat only and
  public in the filtered view, because the leader's Start Game is gated on it and hiding it
  would leave that button locked for a reason no client could name.
- **The borrowed builder** (`2f9d17d`) — `domain/armyConstraint.ts` cuts a Roster
  registration down to a legal 85-point Standard list, enforced through the seams that
  already existed (`entryUpgradeBlock`/`addEntryUpgrade` gained an optional constraint and a
  `'roster'` reason; the store's `units`/`upgrades` getters filter to the roster's ids).
- **Army Preparation and Scheme Selection** (`abf7779`) — a seat carries `combatArmy` next to
  its registered `army`; `createEmptySeat` sets it to the registration when that is already
  Standard and to `null` for a Roster, which is exactly what makes a seat read _"Needs a match
  list"_. `leavePrep` seeds the Scheme **faction from the combat army** as a transition rather
  than a client call, so no seat can draw from a deck its army does not belong to.
- **The army reveal** (`d70a853`), **the Leader** (`cdeb5ce`) and **the Leader's
  intelligence** (`d473b25`) — rulebook steps 3, 4 and 6.
- **The match became a tracker** (`a03faaf`) — `OnlineTracker` on the shared groundwork, and
  `OnlineGamePhase` collapsed to `armies | prep | setup | playing`.
- **Muted text moved up two steps app-wide** (`4829725`) and **one top bar everywhere**
  (`c10cdae`, `f23ec18`, `6c222de`, `a67a71a`).

**Worth remembering:**

- **The Roster format is no longer internally named `'tournament'`** (`da407c1`), because
  `ArmyFormat`'s second value collided with the tournament feature's vocabulary just as the
  redesign put a format into server payloads for the first time. It is `'roster'` behind a
  **decode** migration, not a data one: `encodeArmy` writes `r`, `decodeArmy` accepts both `r`
  and the legacy `t`, and `savedArmyFormat()` folds a stored `'tournament'` string — so no
  saved-army record is rewritten and a code shared before the rename still imports. The
  fingerprint is catalog-derived and was untouched, which is _why_ old codes still decode
  instead of failing as `roster-mismatch`. The `'tournament'`/`'tournament-join'` **slot ids**
  name the wizard's army slots, not the format, and stayed.
- **`startGame` is a total function, which is the trap.** A caller that forgets readiness gets
  no error — it silently keeps a lobby. `cleanup.spec`'s synthetic journey would have gone on
  passing its retention tests for the wrong reason. Every fixture that starts a game goes
  through a `readyUp()` helper.
- **The cut's budget is only three counts** — copies per unit, **mounted** copies per unit,
  and assignable copies per upgrade id. That is all a roster's `{ id, qty }` equipment pool
  can express: it is a shopping list with a price, not an equipped state, and nothing in the
  codebase ever resolved "Pouch ×2 in the pool" onto a model. The mounted-copies rule (a
  mount picked in the roster may be deselected, one never picked may never be added) is a pure
  ceiling, so no entry has to be traced back to the copy it came from and unmounting gives the
  budget back.
- **The point cap stayed soft.** The free builder has always let a list overshoot and shown the
  total in red, so `acceptCut()` refuses an over-cap list instead of the `+` buttons blocking.
- **`borrowArmyBuilder()` exists because `leaveArmyBuilder()` hard-coded `game-mode` _and_
  called the store's `leave()`** — borrowing the builder from a live match would have dumped
  the player out of the match and wiped the list they were cutting.
- **Preparation steps are phases, not statuses**, because `cleanup.ts` buckets retention by
  status literal — a new status would match no bucket and leak forever.
- **A `factionId` in a `/draft` body is a 400, not a silent ignore.** `/draft` was narrowed to
  intelligence and then deleted outright once the intelligence came from the Leader.
- **`schemeFactionForArmy()` is the monster-faction bridge** (`domain/faction.ts`): five of the
  seven army ids are also scheme ids, but **Oni Clans and Goblin Wartribes have no scheme deck
  of their own** — they are the two halves of the scheme data's Monster Factions and share its
  deck. Resolving an army faction against the scheme catalogs without the mapping finds
  nothing for exactly those two. The related trap: `PublicSeatState.factionId` is a **scheme**
  faction (6 ids) while an army's is an `ArmyFactionId` (7 ids); they overlap on five and
  resolve against different catalogs, so the army faction had to be its own field.
- **A Standard registration's code is withheld forever.** `toPublicSeat` publishes
  `rosterCode` only when the game is out of the lobby **and** the registration is a Roster,
  because for a Standard seat the registered list _is_ the match list and the rulebook keeps
  parties secret until deployment. Hence the deliberate asymmetry on screen. `toPublicSeat`
  takes a `SeatReveal` record so a caller cannot forget to decide either half.
- **`ArmyView` never carried the equipment pool** — the tracker only ever rendered Standard
  lists, so a browsed roster showed its units and silently dropped half its points. It carries
  `picks` and an `upgradeIndex` now.
- **The client declares the Leader's M and INT** with the assignment, because the server loads
  no army catalogs and cannot compute effective stats from a code — the same "client's word"
  ruling army legality rests on. Only those two numbers are published, only from `setup` on,
  and the identity never travels. A re-cut clears the leader (a new list renumbers its copies
  on decode and the old `entryId` would dangle).
- **The intelligence is the Leader's, so nobody types it.** The setup screen's input was a
  second, private, contradictable copy of a number the app already knew and published: a
  player could type 20, draw four cards, and the opponent would never see it. All 56 bundled
  models have an INT, so a null-INT Leader is unreachable in practice.
- **Revealing a scheme is a one-way seat action at any moment** in a running round, behind a
  confirmation. That deleted `revealIntent`, `toggleRevealIntent`, `advanceToScoring`,
  `bothSchemesRevealed`, `/reveal-intent` and `/finish`.
- **`slate-400/500` survive only as _state_ colours** after the palette pass (inactive tab
  segments, off-state glyphs, the locked-round and "Not ready" chips, disabled buttons). Eight
  sites were restored by hand, because a find-replace that brightens an inactive tab also
  deletes the distinction it exists to draw. Nothing readable sits below `slate-300` now;
  `01-visual-theme` records the floor and the exception list.
- **Wiring the header's Return to the store's `leave()` would have stranded seats** (session
  token cleared, server game alive). Return on a live screen keeps the session; only terminal
  exits drop it.
- **A reload into a live game never loaded the army catalogs** — nothing but the create/join
  pickers did — leaving the roster browse and the Leader picker silently empty.
- **Stores are unit-testable.** The `sveltekit()` vite plugin applies the runes transform under
  vitest too, so a `$state` class instantiates in the node environment;
  `armyBuilder.svelte.spec.ts` is the working example. Its fixtures are built from whatever the
  bundled content offers rather than naming unit ids, and one recorded a fact the first attempt
  got wrong: **no single unit reaches 85 points at its copy limit**, so building an over-cap
  list takes several.

**Open questions** (all in `docs/functional-spec/07-online-two-player.md`): the cut keeps its
registration's name, so the two badges on the prep screen read identically apart from the
format tag; a combat army's **legality is the client's word**; a vanished leader now strands a
table in two more places, neither with a timeout; **deployment never reveals a party** — the
rulebook's step 10 puts both armies on the table but our mission screen shows none, so a
Standard player's list stays secret for the whole match; and the **initiative roll** (step 8)
is still unmodelled, its formula and prize being rulebook text we do not have, though the
exposure it exists for (the Leader's M and INT) is already in place. Still deferred: the
leader's accept popup cannot show the joiner's army, `pendingJoinNickname` is only hidden
client-side, and online's resume/leave flow is not aligned with the tournament's
prompt-and-abandon pattern.

### 2026-10-05 — two fixes and the Battle Flowers

- **Slayer's Blade's granted traits had no popups.** The producer wrote that one item effect as
  plain text — a scan of every rich-text segment in the generated content found it to be the
  only unlinked grant list in the catalog — so a third `SOURCE_LINK_FIXES` entry repairs the
  markup before parsing; the regenerated `items.json` gains exactly one changed effect.
- **The army builder's header floated centred over its full-bleed body**, the one screen whose
  panels are not `max-w-xl`. `ScreenHeader` gained a `wide` prop that drops the centred column
  so Return lines up with the panel edge; every other screen keeps the column.
- **Battle Flowers**: hot-seat's two army panes became a single **Army** view (the switcher is
  now Scoring / Army / Mission) holding one panel split into a sky and an orange half. Every
  copy is a flower — the icon in a circular orb with one thin ring flush against it: Stamina
  boxes yellow on the left half, Life red on the right, a lost point an empty box with its
  coloured rim from the bottom end, an overhealed Life repainting blue from the top end instead
  of growing the ring (`vitalityRingStates`). Clicking a flower **focuses** it: the screen
  blurs, a 1.3× clone glides from the slot to the viewport centre and the other flowers fade;
  once landed, a ring of eight **petal buttons** (damage / heal / status × self / enemy / ally,
  tinted red / emerald / violet) blooms out from behind the flower, and dismissing retracts the
  petals before the flower glides home. The clone lives at the screen root because the sliding
  strip's transform would trap a `fixed` overlay inside the pane. Petal icons and functions are
  the next session's work; until then hot-seat cannot edit Life, stamina or States at all — the
  vitality menu went with the army panes it lived in.

### 2026-10-06 — the petals grow hands (98e4c26)

- The six petals got their **glyphs** (grey bang in a ring for the card, red sword, green medic's
  cross, orange star to assign and light-blue one to remove a status, yellow disc for Stamina)
  and the first two functions. Damage and heal share one shape: pressing the petal blooms a
  **third ring** of amounts (1…6 and X, painted behind the action ring so it emerges from behind
  it; X opens a small amount entry), an amount brings the field forward as a target row under the
  flower — the living copies for damage, every copy below its overheal cap for heal, seat rims
  and copy badges, the focused copy's twin among them so a model can act on itself — one tap
  selects under a turning green crosshair, the second confirms, the flow's glyph flies to the
  target and its Life boxes walk one by one before the overlay closes with the change committed.
- **Worth remembering:** the amount ring _is_ the third ring (petals 47–61, amounts 64–76 in the
  overlay's 125-unit box), so anything new that wants a radius has to take it from somewhere. The
  row hangs at `top: calc(50% + width × 1.05)` with `max-h-[34dvh]` — on a 640 px-tall phone it
  already ends past the bottom edge, which is why pushing the rings outward is not free. The hit
  commits the moment the glyph lands, so the row renders from a **snapshot** taken when the amount
  was chosen; rendering it from the live views would change every affected box at once mid-fade.

### 2026-10-07 — the status flow: a band on the strip, a ring of States at the centre

- The States a copy carries now hang off its strip flower as a **band of orbs on the upper arc**,
  just outside the vitality ring — own glyph in its own colour (`StatusGlyph`), a `+n` chip once
  more than four would not fit the arc, absent on a clean copy, display-only. The band is capped
  and the panel's flower gap is `gap-5` because the topmost orb reaches ~16 px past the flower's
  box, into the gap.
- The assign/remove petal pair **collapsed into one orange star**: the ring it opens both assigns
  and removes, so a second petal would only be a second door into the same room. Five petals now.
- The status flow is the first that **moves the focus**: the star's row holds every copy of both
  seats (States are not a function of Life), one tap — not two, because the ring is reversible and
  has its own commit — moves the focus onto that copy. The overlay keeps one instance and _swaps
  its displayed flower_: the wrapper's `left/top/width` and its centring translate transition
  together, so changing the anchor mid-flight moves nothing, and on close the flower glides home
  into the **target's** slot. The flower the overlay opened from stays **lit** in its slot (a new
  `undimmed` on the panel, keyed by seat _and_ entry because two seats may field the same save).
- All fifteen States bloom around the target as tappable 44 px orbs on a radius fitted to the
  smaller screen dimension. Nothing competes for that radius: the petals went home with the flower
  they belonged to, and this flow has no amount ring. Taps edit a **draft**; the model icon
  commits it — first tap arms the crosshair, second writes the whole draft in one go — and
  toggling an orb disarms a pending commit. Escape and click-outside discard.
- **Worth remembering:** `setUnitVitality` runs every commit through `applyZeroHpStates`, so a
  status editor that offered to clear Incapacitated or Crouched on a 0-Life copy would show the
  tap silently undone. The ring therefore **locks** those two orbs while Life is 0, and
  `ZERO_HP_STATUSES` / `statusLockedAtZeroHp` share one list with `applyZeroHpStates` so the lock
  and the rule cannot drift (a spec asserts both directions). Verified end to end in a real
  browser (45 assertions: the flow, the draft discard, the lock, the `+n` chip, and the
  damage/heal regression after the petal count changed).

---

### 2026-10-08 … 10-13 — two dialogs replace the petals; the flowers carry to solo and online; the log and the reports

- **The petals are gone** (`07d27ac`, `5300018`, `a396896`, `f9323e1`): a **tap** on a flower
  opens the **Self Interaction dialog** — the cross-model shell with one inert model at the top
  and six buttons (Assign Damage / Healing / Status, the inert Buff, Model Info, Activation
  Management) — and a **drag** past an 8 px threshold lifts a measured clone, rings the hovered
  flower with a crosshair and opens the **Interaction panel** on drop (seven actions, friend or
  foe; Stagger spends one activation, Stun every one). Both dialogs reuse the shared amount pad
  and boxed State picker and render at the screen root, because the strip's transform traps
  `fixed` overlays. The target rows and the petal rings they served went with them; a finished
  drag's leftover click is swallowed, and the desktop mouse drags a flower now that the icon no
  longer native-drags (`4542ee7`).
- **Solo carried the board** (`70bd405`): its Army view is the flower board with the same two
  dialogs, committing into `MissionProgress.vitality`; the vitality menu it replaced is gone.
  A muted line under every board names the two gestures (`6f293cb`).
- **The interaction log** (`9d2dbd9`): online stores **no vitality at all** — every flower-dialog
  commit appends a `vitality-committed` row to `game_events` (round server-stamped) and both
  devices fold the log into their boards (`foldHistory`), so the log _is_ the state and the
  battle report later folds the same rows. An undo appends a `vitality-reverted` the fold skips:
  **actor-only, and only while their action is still the last one**. The opponent's half of the
  board arrives through `POST /roster` — each seat publishes its combat list as board entries
  once the round runs, once only, because the server cannot derive entry ids from a code; the
  composition opens at play, the importable code never travels. Above the board a history strip
  previews the latest sentence; tapping it opens the round-grouped dialog with the Undo button.
- **The reports** (`c36bd2b`, `51a4932`): `domain/pdf.ts` is a hand-written PDF 1.4 writer —
  no dependency may be installed — deterministic, uncompressed streams, Helvetica widths for
  wrapping. The **battle report** (finished online screen) carries code, match date, mission
  with a vector map thumbnail, both armies, rounds with scores and interactions, and the
  damage/healing rankings; the **tournament report** (conclusion screen, organizer-only
  `GET /report`) adds the tournament page, the field with the final standing and the matches
  grouped by round, folding every match's log into the event-wide conclusion. Both are built on
  the device and **persisted nowhere**; both share `domain/reportLayout.ts`.

**Worth remembering:**

- **A reverted action keeps its sentence but no forced-State lines** — it never changed the
  state they describe — and the fold narrates commits whose target entry its bases do not know,
  because a report must list what was recorded even where a board half never published.
- **The composition reveal survives the finish and a finished match still accepts a publish**,
  or a device reconnecting after the last round could never field its half of a report.
- **Dead and Incapacitated never share a copy**: the kill trades the fall's Incapacitated for
  Dead, so a death must not read as "stands back up" — the lift lines fire only on a rise.
- **The PDF's uncompressed streams are the verification story**: poppler is not installed here,
  so the harnesses grep the downloaded bytes; escaped parens (`\(Ada\)`) are the usual surprise.
- **The API limiter is 120 POSTs/minute/IP** — a tournament harness burns it in one journey;
  throttle at ~70 and wait the window out between runs.

---

## v0.8.0 — the hot-seat parity release (2026-09-26, 3 commits)

The 2-player tracker caught up with the solo one. Both local modes now go through the
read-only **Mission Briefing**, whose army slots are per seat in hot-seat (**Pick P1 Army** /
**Pick P2 Army**, seat-coloured panels, and a warning when either seat starts without a
list); the tracker is a four-view **Scoring / P1 Army / P2 Army / Mission** sliding strip
opening on an **Active Player** panel and an inline score panel (two **Player 1/2 Total VP**
blocks, a round stepper only Player 1 may move, and a violet neon **Swap Player** replacing
the drawer's Reset); Results binds to the active seat, which brings the grouped per-round
cards to hot-seat; each army pane is editable for its own seat and frozen for the other; and
the open-game lifecycle now covers hot-seat via a `mode` on the record.

**Worth remembering:** hot-seat's **Reset is gone** — a fresh play is Return → Abandon →
re-pick the mission. `OpenGame` gained `mode`, and records written before hot-seat joined the
lifecycle carry none and read as solo. `PlayerProgress` gained `pickedArmy` + `vitality`,
hydrated **per seat** so old saves get their defaults; online's seats moved to a shared
`SeatProgress` base so the online protocol never carries army state. `CommandPanelTwoPlayer`
and `ResultsPanelTwoPlayer` were deleted. `ScreenHeader`'s actions container wraps, which is
what lets four buttons or a four-up switcher fit a 320 px phone.

Detail: `git log v0.7.1..v0.8.0`

## v0.7.1 — rules-link hotfix (2026-09-14, 3 commits)

The Broken Morale / Ceasefire rule cards render again in the tracker's Mission view. First
bug report against v0.7.0: clicking them dimmed the screen but showed no card.

**Worth remembering:** the dialog was correct, its _position_ was not. `DescriptionPanel`
rendered `RuleCalloutDialog` as a sibling of `Panel`, which escaped the panel's
`backdrop-filter` but not the three-view **sliding strip** — whose `translateX` makes it the
containing block for `fixed` descendants. The backdrop (`inset-0` of a 300%-wide translated
strip) still covered the viewport while the centred card sat off-screen in the strip's middle.
The rule was widened and recorded: **any transformed _or_ backdrop-filtered ancestor traps a
`fixed` descendant**, so the panels now emit `onOpenRule` and all five screens render
`RuleCalloutDialog` at their root.

Detail: `git log v0.7.0..v0.7.1`

## v0.7.0 — the solo view release (2026-09-14, 18 commits)

Thirteen sessions' work: the read-only **Mission Briefing** on the additive v2 Results schema
(`round`/`group`, per-round cards); a working **Start Game** that warns before a run begins
without an army; the tracker rebuilt as a **Scoring / Army / Mission** three-view screen
behind a sliding spotlight switcher with the open-game lifecycle; **Pick Army** attaching a
saved Standard army as a read-only snapshot with per-copy vitality tracks and the vitality
menu (damage, heal with overheal to double, stamina, fifteen States); the shared
`ScreenHeader` top bar; the leveled-grant fix; and the glowing Solo entry button. Also in this
range: Supply Run's rescoring, overlay Escape handling, and the **docs catch-up**
(2026-09-11) that took `docs/` from 7 spec documents to 14 and made it current against the
code for the first time.

**Worth remembering:**

- **The full-height screen rule was established here.** `ArmyBuilderView` and the two local
  trackers are `h-dvh overflow-hidden` roots with a pinned header and per-panel
  `overflow-y-auto overscroll-contain` lists. Going back to `min-h-dvh` lets the root grow to
  the length of the longest panel, which makes the document the one scroller shared by all
  panels and strands the player far below a short panel after scrolling a long one.
- **A leveled grant must not invent ranks**: an upgrade reading "receives the Stealth I skill"
  was granting Stealth II.
- **Overheal leaves the extra hearts lit for a manual cancel** when healing back up — recorded
  as an open question rather than resolved.
- Overlays must render as siblings of `Panel` with the parent holding the open state, or a
  panel's `backdrop-filter` traps them (the defect v0.7.1 then hit again from a different
  direction).

Detail: `git log v0.6.4..v0.7.0`

## v0.6.4 — scoring hotfix (2026-09-11, 2 commits)

Two player-reported bugs around the 1st Round Ceasefire. **"Ceasefire broken" is scoreable
three times** at −4 VP each (red penalty boxes in solo, hot-seat and online, up to −12 VP) —
the penalty is incurred per breach, but `CEASEFIRE_OBJECTIVE` had `count: 1`. And **the
ceasefire missions no longer offer Round-1 VP** (Quarter War lost stronger-presence-round-1
and uncontested-round-1; Awaiting Reinforcements went from 5 to 4 boxes per objective), both
gaining an amber note that players cannot score VP during Round 1. Persisted objective counts
are clamped to the objective count in the VP math so pre-fix saves cannot overcount, and a new
mission-content spec fails when a ceasefire mission ships a Round-1 objective.

Detail: `git log v0.6.3..v0.6.4`

## v0.6.3 — model size + builder scrolling (2026-09-06, 4 commits)

Model size migrated from the producer's `size_info` to a required, ordered `ArmyUnitSize`
literal union (`small`…`epic`, **compared by rank** because every size rule is a ceiling or a
"two Sizes larger" test). Flying Carpet's "Size Medium or smaller" ceiling became an automated
upgrade gate, and **a mounted model counts as its mount's size** (Slayer Dragoon is medium,
huge on Lupus Rex) with a confirmation before an invalidated upgrade is dropped. Also fixed
the army builder's panel scrolling (`h-dvh` containment, `overscroll-contain`, new picks
scrolled into view).

Detail: `git log v0.6.2..v0.6.3`

## v0.6.2 — saved armies, Roster format, phone polish (2026-09-02, 15 commits)

Saved armies (save/load/delete with a Standard/Roster filter), the **Roster format** (125 pts
with a sideboard equipment pool, a guarded format switch, format-aware codes and saves), lazy
army content, resized first-screen portraits, and a phone-polish round (unit-card divider,
compact stepper, header, touch swipe, flip tabs, readability).

Detail: `git log v0.6.1..v0.6.2`

## v0.6.1 — producer-markup hotfix (2026-09-01, 2 commits)

Repaired broken producer markup for Piercing Stream's Armor-Piercing trait link (plus a
`POSION` typo). Roman/numeric level suffixes are now parsed onto links, and popups grey out
the levels above the unit's own.

Detail: `git log v0.6.0..v0.6.1`

## v0.6.0 — the army builder (2026-09-01, 28 commits)

The largest feature after the app itself: faction select, the producer unit import
(`scripts/importUnits.mjs`), unit cards carrying the full rules catalogs (classes, skills,
traits, combat arts, spellcrafts, inventories, stratagems), mounts, standard-mode upgrades
with a picker and choice dialogs, and army codes with roster-fingerprinted export/import.
Built across many sessions — abandoned-game retention, per-copy entries and unit rules,
combat arts and level lists, spellcrafts and spell tables, stratagems/inventories/upgrades,
the Sand Kingdoms selection upgrades, then army codes. Roster format and Save Army shipped as
teasers and were finished in v0.6.2.

Detail: `git log v0.5.1..v0.6.0`

## v0.5.1 — join-accept fix and presentation (2026-08-23, 8 commits)

Join-accept fix, the official Eldfall Chronicles artwork, the neon border, one-time notices
(privacy banner, online intro) and the LF pin in `.gitattributes`.

Detail: `git log v0.5.0..v0.5.1`

## v0.5.0 — online 2-player mode (2026-08-21, 8 commits)

The server-backed online mode in four phases, plus a hardening pass (integrity, security, ops)
and the ops baseline: SQLite on the Fly volume, the SSE registry, seat-token auth, rate
limiting, the mutation queue and retention cleanup. A player-feedback round followed the
release.

Detail: `git log v0.4.1..v0.5.0`

## v0.4.1 / v0.4.0 — hot-seat mode (2026-08-19, 3 commits)

v0.4.0 added two-player hot-seat mode with per-player objectives, hidden schemes and the swap
mechanic; v0.4.1 fixed the scheme draw counts to match the rulebook.

Detail: `git log v0.3.0..v0.4.1`

## v0.3.0 — mode select (2026-08-18, 1 commit)

The game mode select screen, the scheme draw threshold fix and inverted button styling.

Detail: `git log v0.2.0..v0.3.0`

## v0.2.0 — map rulers and the VP cap (2026-08-16, 2 commits)

Nearest-edge map rulers, the 10 VP mission cap, and the Open Hostilities and Awaiting
Reinforcements missions.

Detail: `git log v0.1.0..v0.2.0`

## v0.1.0 — first release (2026-08-16, 4 commits)

The command panel, rule popups, the automatic ceasefire objective, all six faction Scheme
decks, app versioning and the fan-project footer. Work began 2026-08-06.

Detail: `git log v0.1.0`
