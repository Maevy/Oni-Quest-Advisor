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
- `develop` carries unreleased work past the tag — the bullets under **What's next** are it. Count
  what is past it with `git rev-list --count v0.12.3..develop` rather than trusting a number here;
  this bullet went stale inside the session that wrote it four times, most recently as "level with
  the tag", which the rulebook-width session of 2026-11-18 found eleven commits wrong. That is why
  it carries neither a count nor a feature name — the diff is the only version of this claim that
  cannot rot. What shipped, with its decisions and traps, is in `ARCHIVE.md` — that file is the
  index into `git log`, not a replacement.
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

**Unreleased: the GLOSSARY is transcribed, and reads as one definition list.** The last scrambled
chapter is done: the maintainer pasted pages 100–101, whose two columns the dump had interleaved
_mid-word_ (`can do (Class, Skill, Trait, Combat Art, H it A player spends an Activation Point to`),
so nothing in it corresponds to a term any more. `TRANSCRIBED_CHAPTERS['rb-18']` is therefore a
single new block kind — `{ kind: 'terms', items: [{ term, text }] }` — rendered as a `<dl>` with the
term in sky semibold above its definition, because 33 subtitles would drown a glossary you read by
walking down its terms. All 33 entries keep the book's order, which is alphabetical only
approximately (`Activate` follows `Activation Sequence`), so the spec pins the count, the ends
(`Ability` … `(X)`) and samples rather than a sort. One print fault corrected and pinned:
`stat(statistic)` → `stat (statistic)`. 959 tests pass; the draft harness grew to 112 assertions
(one `dl` of 33 pairs, no competing subtitles, terms semibold and brighter than their definitions,
full-bleed on a phone, the interleave and the missing space gone) and rulebook-wide still passes 111. **Every rulebook chapter now reads as intended** — what is left is only what the book itself
prints. Harness note: the chapter `h2` lives in the pane's pinned header, _outside_ the scroller, so
a heading count taken from inside the scroller reads 0.

**Unreleased: STATES is transcribed from the page, and the rulebook grows a `list` block.** The
maintainer pasted the chapter's sixteen states, so `TRANSCRIBED_CHAPTERS['rb-8']` replaces the
entry's blocks outright — there was nothing in the dump worth matching: `DEAD BLEEDING A model in
this State must perform a Toughness roll…` filed Bleeding's rule under two headings, the chapter
opened on orphaned tails (`its base.`), `FATIGUED … at the beginning of Whil` was cut mid-word, and
SHROUDED and ENGAGED had lost their headings entirely. The transcription keeps one paragraph per
printed line (a line that does not end a sentence is a wrap and joins the next), headings in the
casing `UNIT_STATUS_LABELS` already uses so the chapter matches the Battle Flower's status orbs, and
the two Notes fall into the existing aside pass untouched. **Flying's eight restrictions needed a
block kind the book's other shapes did not**: `{ kind: 'list', items }`, rendered as a real `<ul>`
with disc markers, full-bleed on a phone and capped at the 68-character measure from `sm` up like
the prose. Two obvious print faults were corrected rather than copied — `Melee Meapon Reach` and
`againstShrouded` — and the spec pins both, so the decision is visible instead of buried. 958 tests
pass; the draft harness grew to 103 assertions (sixteen headings in book order, the eight-item list,
both Notes as dashed boxes, the scramble gone, the typo corrected) and rulebook-wide still passes 111. **The GLOSSARY (pages 100–101) is now the last scrambled chapter** and waits on screenshots.
One harness trap worth keeping: `/STATES/i` also matches **1.9 STATES**, the game-phase section, so
index clicks must be exact (`'8 STATES'`).

**Unreleased: the four reference chapters are generated from the app's own catalogs.** CLASSES,
SKILLS, TRAITS and COMBAT ARTS were the rulebook's worst pages — two-column lists the PDF's column
order interleaved past repair: `DEAD BLEEDING A model in this State must perform a Toughness roll…`
files Bleeding's rule under two headings, a chapter opens on orphaned sentence tails (`its base.`),
`FATIGUED … at the beginning of Whil` is cut mid-word, and SHROUDED and ENGAGED lose their headings
entirely. The app already carries the same rules as structured content — `classes.json` (23),
`skills.json` (24), `traits.json` (69), `combat-arts.json` (5), the catalogs the unit card's popups
read — so a reviewed `CATALOG_CHAPTERS` map replaces those entries' blocks wholesale: one subtitle
per catalog entry in catalog order, then its rule text, with the roman prefix printed **only when an
entry really has several levels** (Charm reads `I:` / `II:`; Bleed's lone level is its whole rule and
reads bare). Cross-references survive as `segments` on the paragraph while `text` still holds the
whole sentence, so the plain path and any text search are untouched, and `RulebookView` renders them
as the same orange links the unit card uses, opening the same popup through `rulesLinkPopup` — the
stack rides at the screen root because the strip's translate would otherwise trap it, and Escape
closes the top popup before it reaches the lightbox. The catalogs come from a new
`contentStore.loadArmyRules()` (the five rules catalogs only, not the units/items/upgrades the
builder pulls in); until they land `rulesIndexes` is null and a link reads as plain text rather than
a button that goes nowhere. **STATES and the GLOSSARY have no catalog**, so they wait on page
screenshots to be transcribed the way 14's tables were. 957 tests pass; the draft harness grew to 96
assertions (69 trait subtitles in catalog order each with text beneath, Bleed unnumbered, links as
buttons, the Bleeding popup centred on the viewport carrying the trait's own rule, Escape closing it
while the chapter stays open, Charm's `I:` / `II:`), with rulebook-wide still at 111.

**Unreleased: 1.2's second sample card arrives, and 11: SPECIAL lost its glued captions.** The
`Front oF thE CArd … BACk oF thE CArd 5. 15.` chrome that trailed the SPECIAL sentence was the
book's own picture captions in the small-caps mangle, standing where page 12's card screenshots
belong: the inbox's `secondDataCardFront/Back.jpg` are now
`static/rulebook/datacard-2-front/back.jpg` — the `RENAMES` table keys on the **lowercased** stem
now, because the inbox's casing is arbitrary per file — and a reviewed `CAPTION_CHROME` table
strips the captions in a figure entry, dropping a paragraph left holding nothing but the dots'
callout numbers. The two new `FIGURES` rows share one `after` anchor on the SPECIAL sentence and
**stack in table order**, a rule the anchor loop needed because two inserts at one index land in
reverse. The card is the Bladebrethren Elite, so its alt text names the model while the first
pair's captions stay generic. `rulebook.spec.ts` grew a test pinning the order (sentence, front,
back, then 12: STRATAGEMS) and that neither caption survives as prose; the figures harness grew to
44 assertions (the second card's thumbnails sit between the two subtitles, and its lightbox stops
at its own 632 px rather than upscaling), with rulebook-draft and rulebook-wide still passing 56
and 111 untouched. **The same pass took 1.2's tail, in the batched loop:** 12's trailing dots and
15's leading dot stripped, 13's `(X)` off its sentence, the Consumable sentence re-joined, 14's
four orphan category labels promoted to the subtitles of the sentences they head, 15's prose
re-united with its amputated `cards.` and moved back under its own heading (`MOVES` now runs in
both directions), and the column debris dropped — `Reaction).`, `Grapeshot Targetless. 12`, the
banner-label soup, the stray `REROLL` / `roll result.` diagram label. The trap worth remembering:
`Reaction).` arrives **welded to the front of the 13: INVENTORY paragraph**, so a prefix-drop
deleted a whole key of the sample card while every test about 12 stayed green; `DROPPED_FRAGMENTS`
therefore strips a fragment off the paragraph it is glued to and drops only a paragraph left
holding nothing but debris. **13's two inventory labels then got the same treatment as the eleven
stats**: `QTY (Quantity)` and `WGT (Weight)` are attribute-shaped but not stats, so a reviewed
per-entry `EXTRA_KEYS` list admits them to the same `sub` + sentence split (their colons go; the
stats never had one). **14's example profiles are then transcribed, not repaired:** five 8-column
item tables, their headings, their descriptions, a note and an example box arrive interleaved by
the column order into three unreadable paragraphs and two orphans, and no rule can re-order what
the dump never ordered — so a reviewed `TRANSCRIPTIONS` row drops those paragraphs and splices the
book's own blocks in at the first one's position. That is why the block union gained
`{ kind: 'table', headers, rows }`: eight columns do not fit the 68-character measure, so the table
scrolls sideways inside its own box (`overflow-x-auto`, `min-w-[36rem]`) instead of being squeezed.
The same scramble explained two repairs that had looked unrelated — `Reaction).` (the closing of
"…once per Activation (or Reaction).") was the fragment welded to the front of 13's paragraph, and
`unequipped.` (the closing of the Two-Handed Weapon note) was the stranded orphan — so the note is
transcribed whole and the equip sentence gets its closing and its missing full stop back through
`PROSE_FIXES`. **1.2 now reads clean end to end**; the draft harness grew to 82 assertions (five
tables, the book's eight headers, the Sword and Grapeshot rows verbatim, each table under its
heading and above its description, the box scrolling sideways at 390 px and fitting the measure at
1280 px, both new boxes present, the scrambled text gone) run at both widths. 953 tests pass.

**Unreleased: a mounted model plays by its mount's rules too.** Mounting the Lupus Rex under a
Slayer Dragoon moved the stats, the size and the points — and left the model's Skills, Traits and
Weapons exactly the rider's, so the card never showed Bite & Claws, Hit and Retreat, Acute Senses
or Vigilance, and a rules lookup ("what may this model call?") read a model that is not on the
table. `resolveArmyEntries` now also folds the mount into the row's new **`effectiveUnit`**
(`effectiveMountedUnit`): the union of both models' Skills / Traits / Combat Arts / Spellcrafts /
Stratagems / Special Rules and inventory, a leveled reference both carry held at **the higher
level** (the upgrade path's own rule, never a sum), a shared trait's dynamic values unioned, and
**one inventory slot per item id** — the card keys its item rows on the id, so a duplicate id would
be two rows under one key. It carries the merged stats and the mount's size as well, so it stands
alone; on foot it _is_ `upgradedUnit`, the same object. The rider keeps its own classes, its
inventory capacity (Bite & Claws is weightless, so a mounted dragoon still reads 4/4) and its
points. **Army math and the Guildhall export deliberately stay on `upgradedUnit`**: upgrade slots
and cost gates belong to the rider, and their format writes a mounted copy as two unlinked entries,
so the merged inventory would hand their builder the weapon a second time. All five `UnitCard` call
sites and the three summon lookups (`unitForEntryId`, `unitInArmy`, hot-seat's `selfSummons`) read
the merged model now. Guarded by seven new `effectiveMountedUnit` tests, a new
`lib/data/mounts.spec.ts` over the real catalog (every rider's mount option resolves, the
denormalized points/size still match the mount's own, every mount rule and weapon has a catalog
entry the card can resolve, the Lupus Rex pairing pinned by id) and a `guildhallExport.spec.ts`
tripwire whose `effectiveUnit` carries an item the fixture's index cannot resolve, so a serializer
that reached for it fails the build; 948 tests pass, plus a 34-assertion Edge harness
(`~/.qwen/tmp/oni-verify/mounted-card.mjs`) that mounts a real dragoon, reads the card back and
checks the exported file still writes SLAYERS_LANCE + SHORT_SWORD on the rider with LUPUS_REX as
its own entry.

**Unreleased: the sample-card key is subtitles, not prose.** 1.2's numbered key — the list that
explains the data cards' dots — arrived as run-on paragraphs (`1: NAME The name of the model.`), so
a reviewed pass in `importRulebook.mjs` promotes each `n: TITLE` to a new `sub` block with its
sentence beneath, and 3's attribute table becomes one `sub` + `p` per row: header dropped, rows
glued into one paragraph split at a sentence end, and every shortcut/expansion normalised out of the
small-caps mangle — `StA (StAMinA)` → `STA (Stamina)`, `D eFenSe` → `DEF (Defense)`, shortcut caps
and expansion Title Case, exactly as directed. Three column-order faults needed reviewed tables of
their own: a key can start mid-paragraph (`…etc. 5: RECRUITMENT COST The amount…`), two keys can sit
glued together (`6: LIMIT 4: SIZE Indicates…`), and 6's sentence lands two paragraphs below its key,
which a `MOVES` table puts back. `sub` carries **no case transform**, unlike `h`, because its casing
is content; the renderer gives it the entry heading's sky number and 15/16 px semibold. The size
chain became a `ladder` block of its own — one row per size with a sky letter chip, the dimensions
aligned at the end and the chain's own `<` between rows, because seven sizes in one sentence read as
noise — and the inbox's `sizecomparison.jpg` sits directly below it through a new `after` anchor on
its `FIGURES` row (an exact subtitle, the literal `size-ladder`, or a prose prefix), so a figure can
now land anywhere reviewed, not only where a passage was cut. The mangled run-in heading below the
picture is corrected through a reviewed `RUN_IN_HEADINGS` table and promoted to a subtitle
(`H itbox AnD Size` → `Hitbox and Size`), its sentence standing alone beneath. **Hints, notes and
examples are now boxed asides in every entry** — a paragraph whose lead-in word is `Hint`, `Note` or
`Example` becomes an `aside` block drawn in a dashed border of its tone, orange / greenish / grey in
the book's order of importance, the lead-in word kept as a coloured label of the same sentence; 40
of them in v1.6 (25 notes, 9 hints, 6 examples). Guarded by `rulebook.spec.ts` grown to
8 tests (the eleven attribute subtitles in order and casing, each followed by its sentence, 6: LIMIT
re-joined, the ladder's seven steps with the picture below, the corrected run-in heading, the aside
tones with no paragraph keeping a lead-in) and twelve new assertions in `rulebook-draft.mjs`
(56 total, the box hues read back through a canvas pixel because Tailwind 4 computes oklab);
934 tests pass. **What 1.2 still carries, for the next directives:** see the top bullet — the tail
(12's dots, 13's `(X)`, 14's labels, 15's fragments, the stray `REROLL`) left in the same batch;
only the item-example table's run-on prose and the stranded `unequipped.` remain.

**Unreleased: the rulebook carries its first figures, and 1.2 lost its diagram chrome.** The book's
diagrams arrive as page screenshots in an inbox outside the repo (`d:\eldfallunits\rulebook\`), and
`scripts/importRulebookImages.mjs <inbox>` writes them to `static/rulebook/` — kebab-cased through a
reviewed `RENAMES` table because `static/` ships to a case-sensitive filesystem, copied
byte-identical under the ceilings (1600 px edge, 400 KB) and downscaled in headless Edge above them,
this machine having no image encoder outside a browser canvas. `importRulebook.mjs` gained two
reviewed tables beside the TOC: `FIGURES` places `{ src, caption }` per entry, and
`DROPPED_PASSAGES` cuts prose the app does not carry — 1.2's Guild-Hall advertisement paragraph,
whose place the two data-card screenshots take, so the numbered key that explains the cards' dots
keeps sitting beside them. The caption is alt text: the book's captions are baked into the picture.
With the passage went the diagram chrome the text layer emits — bare callout runs (`7. 8. 10. 9.`)
are now dropped in **every** entry, and in an entry that carries figures a glued leading run of two
or more callouts is stripped from the prose (two, so `1. Something` in prose survives). The
thumbnail sits at the measure inside a `cursor-zoom-in` button; tapping it glides the picture out of
the thumbnail to the largest size the viewport allows **without upscaling past its own pixels**, a
click on the picture does nothing, and a click outside or Escape glides it back into the
thumbnail's space — re-measured at close, because the pane may have scrolled — with reduced motion
standing the glide down to a swap. The overlay is the house dialog pattern at the screen root
(button backdrop, handler-less `role="dialog"` layer, picture taking pointer events), because every
panel below it is backdrop-filtered. Guarded by a new `lib/data/rulebook.spec.ts` (no bare callout
paragraph anywhere, no glued run in a figure entry, 1.2's two figures in order with their files
present under `static/`) and a 34-assertion Edge harness
(`~/.qwen/tmp/oni-verify/rulebook-figures.mjs`) that samples the close mid-flight to prove the glide
is a glide; 930 tests pass.

**Unreleased: the article panel hugs its column, and the reading surface is one fixed size.** A day
after the measure landed, the empty frosted glass beside the 550 px column read worse than the cave
beside the panel, so from `lg` up both panes are fixed widths — the 20 rem rail and a 36.5 rem
article panel, the measure plus its own padding and border, glass ending exactly at the text edge —
and the pair caps at 60 rem and centres: 320 + 584 px of reading surface, identical at 1024 and at
2560, with the key art fully visible on both sides. **And the panel keeps that size in both states
of the slide** — from `sm` up it centres in its pane below `lg` instead of stretching to the viewport
when the index slides away, because hiding the index must not rescale the reading surface; under
`sm` a 36.5 rem panel cannot fit a phone and adjusts to the pane, which is why the measure and the
15 px scale start at `sm`, not `lg`. Two consequences. The margin-float figure
placement decided with the measure is **dropped** — there is no pane width left beside the text for
a float, and a figure that widened its panel would make the panel's width per-entry — so spec 07's
`figure` block is now `{ kind, src, caption }`, drawn inline at the measure. And the harness's
figure-margin assertion became a hugging assertion: `rulebook-wide.mjs` grown to 111 assertions
(panel 584 ±2 at every width from `sm` up, closed and open alike, centred in its pane in slide mode;
panel = prose + 34; ≥800 px of background across both sides at 1920; the phone's panel adjusting to
its pane), `rulebook-draft.mjs`'s desktop block rewritten for the centred pair; 926 tests pass.

**Unreleased: the rulebook reads on a widescreen.** The screen was the app's only full-bleed one,
and prose is the one content that cannot stretch: measured on 2026-11-18, an open entry ran a
285-character paragraph as **one unbroken 1842 px line** at 1920 (329 at 2560) against the phone's
48 characters per line. From `lg` up the 200% strip stops sliding and becomes master–detail — the
index a 20 rem rail that never leaves, the `^ Index ^` tab unrendered because there is nothing to
go back to — the pair caps at 60 rem and centres like every other screen's column (the panel widths
moved to fixed the next day, see the bullet above), and
each text block caps itself at `lg:max-w-[68ch]` at 15 px/28 px: a 550 px column, 71–82 characters
per line. Three traps worth carrying: **`max-w-prose` does not exist in Tailwind 4** (no
`--container-prose` token in the default theme, typography plugin not installed, `npm install`
blocked), so the measure is an arbitrary value; **the cap sits on each block**, because it is what
defines the column the panel's fixed width is derived from; and **`lg:mx-auto` alone collapses
the capped box to fit-content**, because an auto cross-axis margin switches off a flex item's
cross-axis stretch — the `lg:w-full` beside it is load-bearing. The figure contract is decided
before any figure exists (spec 07): a `figure` block kind drawn inline at the measure — the
margin-float variant designed alongside it was dropped the next day with the hugging panel.
Verified with a new 84-assertion Edge harness
(`~/.qwen/tmp/oni-verify/rulebook-wide.mjs`) sampling 390/1023/1024/1440/1920/2560 — the phone's
slide, gutter sliver and tab untouched, `computedStyle.translate` reading `-50%` there and `0px`
from `lg` up — and `rulebook-draft.mjs` grown to 43 assertions with its desktop block rewritten to
the master-detail contract; 926 tests pass.

**Unreleased: Continuous is a linked rule, and the card's silent plain-text fallback has a guard.**
The two Necromancy spells that open with the word — Command the Undead and Curse of Decay — spelled
it as bare prose, so it was the one rules word in their effect with no popup while every neighbour
had one. CONTINUOUS is in the rulebook's List of Traits (Core Rules v1.6, p. 68) but has **no row in
the producer's `traitGroupList`**, so the importer now adds the entry itself (level-less like
`acute-senses`, definition transcribed verbatim) and `SOURCE_LINK_FIXES` supplies the markup; the
same array repairs three trait codes that were linked but to ids the catalog does not carry —
`ELEMENTAL_ESSENCE` and `KNOCKBACK_X` missing their `__X` / `__ELEMENT` suffix, `UNDEAD_1` carrying
its level inside the code — which rendered as plain text through `segmentsView`'s `{:else}`
fallback, a link that silently is not one. `lib/data/ruleLinks.spec.ts` walks every rich-text run in
the army content and asserts every link the popup stack addresses resolves, that no unlinked segment
spells Continuous, and that the two link types with no index (`item`, `spell` — 16 words that still
render as plain text, a gap to close by giving `rulesLinkPopup` those indexes) stay exactly those
two. Verified with a 24-assertion Edge harness (`~/.qwen/tmp/oni-verify/continuous-link.mjs`) that
opens Chiyohime's Necromancy V popup and the Aeroturge's Art of Enchanting III, clicks Continuous /
Elemental Essence / Undead I / Knockback 3 through the popup stack and asserts the book's sentence;
923 tests pass. **The workflow trap this cost:** the committed content JSON is Prettier-collapsed
while the importer writes `JSON.stringify(..., null, '\t')`, so a regeneration is ~550 lines of
formatting noise until `npx prettier --write "src/lib/data/content/units/*.json"` runs — review the
diff only after it.

**Unreleased: Armor-Piercing reads the way the rulebook words it.** The producer catalog — and
Freecompany's own builder — still carry the pre-v1.6 sentence ("you only add halved ARM value"), so
the importer's new `RULE_TEXT_OVERRIDES` replaces the trait's level text with the book's own (Core
Rules v1.6, p. 68, "subtract only half the target's ARM value"), keyed to the stale sentence so a
dump that fixes the source fails the import loudly instead of being masked. Riding with it: Heavy
Bludgeon's markup broke the display text across a line break, so the card printed "Armor- Piercing";
`SOURCE_LINK_FIXES` repairs it (the match has to carry the link's `.1` level suffix, which is why
the first attempt silently did nothing). Neither touches the Guildhall export — Armor-Piercing is
not among the seven grantable trait groups, so the artifact regenerated byte-identically and
`guildhallContent.spec.ts` passes untouched. `ruleLinks.spec.ts` grew three assertions (the book's
sentence behind the link, the stale sentence absent from every text, no folded line break inside a
linked word); 926 tests and the harness grown to 26 assertions, Blue Rasetsu's Cursed Grab included.

**Unreleased: the main menu arrives in beats, because a flat fade read as a pop on a phone.** The
200 ms whole-menu opacity fade that the overhaul added reads as a cut on a real screen — judged on
staging, on a phone, after a redeploy — so the menu now speaks the beat language every other screen
arrives with: the hero panel (and the notice, when one rides along) on `enter-rise-1`, then Army
Builder / Rulebook / Start a Game on `enter-rise-2/3/4`, while the root's opacity transition stays
the **exit** only (`menuLeaving` fades the finished beats out as one before the swap). Reduced
motion stands the arrival down with everything else; the info button and version pill keep their
own 200 ms fade. Per-frame sampling shows the cascade (hero leads, each button ~140 ms behind, all
rising 10 px), and `army-entry.mjs` grew to 22 assertions pinning the delays, the root reading
opacity 1 from the first frame of the arrival, and reduced motion. On the way, `main-menu.mjs` was
dragged out of staleness: its button count predated the site-info chrome, its Rulebook assertions
predated the populated book, and its `header h1` title checks predated the title's move into the
beat panel.

**Unreleased: the rulebook loads in three lazy layers, ready for the illustrated edition.** The
~200 KB of text was already its own chunk behind `loadRulebook()`; the screen _component_ was not —
`+page.svelte` imported it statically like every other screen, so it rode the 347 kB page node on
every first paint. It is now a dynamic import of its own (`loadRulebookView()`, named in the page
only through an erased `typeof import(...)`), fired together with the content fetch by the menu's
Rulebook button, with an effect as a safety net for future entry points; the page node dropped to
335.7 kB (gzip 84.8 → 81.7). A dev-server probe shows the initial load fetching zero rulebook
modules and the entry fetching exactly two (component + content), and `rulebook-draft.mjs` still
passes 41/41 through the async component. The image convention is decided in spec 07 before any
figure exists: `static/rulebook/*.webp`, referenced by plain path from `rulebook.json`, rendered
`loading="lazy"` only inside the open article — never in `src/lib/assets/`, never inlined, so a
figure costs a request only when its rule is read.

**Unreleased: `/lab` — the rotatable 3D rule-demo prototype.** `RuleDemo3D.svelte` draws a CSS-3D
table (perspective + `preserve-3d`, one square = one inch) and walks a coin from A to B on a
rAF-driven progress value, so **Play / Pause / Rewind are exact operations on one number** rather
than fights with animation playback; one finger orbits the camera (azimuth free, elevation clamped
15–75°), the table is scaled 0.85 into the stage because a spun square projects 1.41× wider than
itself, and reduced motion hops the coin square by square instead of gliding. It lives on a route
of its own so the experiment adds nothing to the app's entry bundle — its node is 5.6 kB, fetched
only on `/lab` — and needs no dependencies, which matters because `npm install` stays blocked.
`lab-demo.mjs` pins it with 14 assertions (transport disabled-states, pause holding the coin
pixel-exact, resume, rewind, the drag changing the plane's matrix, reduced-motion stepping). This
is the feasibility answer for illustrated rules: the demos can later ride rulebook articles as
data — token lists plus keyframed moves — lazy-loaded in their own chunk like the figures. The
coin is a **cylinder, not a sprite**: eight stacked discs give it real thickness whose rim shades
as the camera orbits (2026-11-17, on the user's "can it be an actual coin"), and the harness finds
stage, plane and coin through `data-demo` attributes because style-substring selectors collide
with the coin's own `preserve-3d` wrapper.

**Unreleased: the rulebook is populated.** The screen now carries the book itself:
`scripts/dumpRulebookLines.mjs` dumps every visual line of `data-import/rulebook.pdf` (text, x, y,
font size, width) via pdf.js in headless Edge into the untracked producer dump
`data-import/rulebook-lines.json`, and `scripts/importRulebook.mjs` cuts it into
`src/lib/data/content/rulebook/rulebook.json` — 19 chapters and 55 subtopics of Core Rules v1.6,
with the six chapters named on 2026-11-12 left out (Foreword, Introduction, Sample Quests, Useful
Tips, Major Factions & Play-styles, What Next?) — behind the book's own table of contents,
transcribed into the importer because the contents pages' typography defeats parsing. The importer
repairs three text-layer faults (column-top headings glued onto one baseline, headings wrapped over
two lines, and the top-band/columns reading order) and re-flows prose by the PDF's leading;
`domain/rulebook.ts` holds the shape, `data/rulebook.ts` lazy-loads the chunk on first entry through
`contentStore.loadRulebook()`. Known and documented in the new
`docs/technical-spec/07-rulebook-content.md`: tables arrive as run-on rows, and the list chapters
(STATES, CLASSES, SKILLS, TRAITS, GLOSSARY) glue each entry's name to its first description line
because name and text share a baseline — nothing is lost, the names are just not yet promoted to
headings. Verified with the screen harness grown to 41 assertions, including a spot-check that an
article's opening sentence equals the transcript's; 918 tests pass.

**Unreleased groundwork: the rulebook is now a verbatim Markdown transcript.** `data-import/rulebook/`
holds 26 md files — one per top-level section of the book's own table of contents, plus the cover
and contents — transcribed from `data-import/rulebook.pdf` (112 pages, Core Rules v1.6) by
`~/.qwen/tmp/oni-verify/rulebook-to-md.mjs` (pdf.js in headless Edge, the only working route on this
machine). The transcript is **verbatim by construction**: items are concatenated exactly as the text
layer yields them (real spaces arrive as their own items, so a space-join inserts spaces the book
never had — "your fi rst quest"), lines break on the layer's `hasEOL` plus a y-jump past subscript
noise, paragraph breaks come from the PDF's own leading, and page provenance rides in HTML comments
so any rule traces back to its page. The script ends by re-reading every md it wrote and asserting
the concatenation equals the text layer — 197,205 characters both ways, PASSED. No images. The known
artifacts are documented in the folder's README rather than repaired, because repairing them would
mean editing the text: small-caps casing in display headings (`StA (StAMinA)`), stream-order
interleaving on the few two-column pages (7, 8, 12), and bare diagram callout numbers. This is the
surface the rulebook transition will operate on; nothing in the app reads it yet.

**Unreleased: the cave frame moved into the army builder, behind its panels.** `CaveFrame` mounts
once from `+layout.svelte`, gated to `main-menu` / `army-faction-select` / `army-builder` — one
mount, because a per-screen frame would re-run its arrival fade on every swap and skip it entirely
on a warm cache, where the images are already complete — and a `behind` prop drops the corners from
`z-40` to `z-index: -1` on the two builder screens: below every panel and the sticky bar, above the
`-z-10` key art, so the frosted glass picks the rock up as candlelit texture and no corner ever
covers a row. The rock now stays lit while the menu hands over to the builder (same cave, the
camera walks in) and fades out with the menu only on the exit that leaves it, which is why
`leaveMainMenu` gained a `destination` argument and the store a `menuDestination` stamp;
`.cave-frame-leaving` fades the corners over the menu's own 200 ms instead of the 400 ms arrival.
Verified with a 43-assertion Edge harness (`~/.qwen/tmp/oni-verify/cave-builder.mjs`) whose
paint-order proof makes the rock hit-testable for one `elementsFromPoint` call and asserts the
panel and the bar list before it, plus an ancestor walk proving no stacking context traps the
frame, and an A/B screenshot pair showing the unit rows pixel-identical with and without the rock;
the shipped 50-assertion `cave-frame.mjs` still passes untouched; 918 tests pass.

**Unreleased: the mode-select title moved into a beat panel.** The top bar on `game-mode` now
carries only **← Return**; "Select Game Mode" sits in the same dark panel shape as the faction
select's title, as the first beat of the entry, with the four way-to-play buttons following at
260…680 ms (`enter-rise-2`…`enter-rise-5`, a new fifth delay). Verified with the game-mode harness
grown to 14 assertions (title panel beat, bar without the title, shifted delays); 918 tests pass.

**Unreleased: the game-mode screen joined the fade language.** The bar drops in only from the
main menu and slides out only back to it (`screen-entry` / `screen-leave header-leave`, gated by
`navigationStore.previousScreen`); the four way-to-play buttons rise as beats at 120/260/400/540 ms
and fade out over 300 ms on every exit, while picking a mode keeps the bar for the headered child
and returning from those children keeps it again. Verified with a 12-assertion Edge harness
(`~/.qwen/tmp/oni-verify/game-mode-fade.mjs`); 918 tests pass.

**Unreleased: the top bar persists through the builder flow.** The faction select drops the bar in
only when arriving from the main menu (`dropHeaderIn`, from a new `navigationStore.previousScreen`
stamp) and the builder no longer drops or slides it at all — between the two screens only the bar's
content changes; the slide-out lives behind a `header-leave` class that Return adds only when the
destination is the main menu. Verified with the 13-assertion `builder-fade.mjs` (bar computes no
animation in either direction across the swap) and the still-green 20-assertion `army-entry.mjs`
(bar drops from the menu, slides back on Return to it); 918 tests pass.

**Unreleased: the builder fades in and out as a whole.** Entering it drops the top bar and rises
both panel frames at once, then the Available rows follow in a capped 40 ms-per-row wave (equipment
rows continue the count in Roster); Return from either panel fades both panels out — rows leaving
without their entry delays — and slides the bar up before the 300 ms swap to the faction select.
Verified with a 13-assertion Edge harness (`~/.qwen/tmp/oni-verify/builder-fade.mjs`) sampling the
wave per frame and exiting from both panels; 918 tests pass.

**Unreleased: the builder's Return lands on the faction select.** `leaveArmyBuilder()`'s fallback
changed from `main-menu` to `army-faction-select`, so the normal way into the builder is also the
way back out; borrowed flows (the online roster cut) still return to whoever borrowed them via
`builderReturn`, and its **Accept** still reads the finished code before the leave wipes the list.

**Unreleased: the builder's swipe and edge tab got their polish.** A swipe now starts anywhere in
the panel strip — portrait, stepper, list — (pointer tracked on the window, flip at the 50 px
threshold) while taps still click through and a mouse drag that crosses the threshold is swallowed
instead of doubling as a tap; both panel lists carry `touch-pan-y` so horizontal gestures stay with
the app. The `›` edge tab warms to orange while the army holds models and cools back to sky when it
empties, over a 300 ms colour transition. Verified with an 11-assertion Edge harness
(`~/.qwen/tmp/oni-verify/builder-swipe.mjs`) driving synthetic touch swipes and a real mouse drag;
918 tests pass.

**Unreleased: the builder's copy controls moved onto the portrait.** The count is a small red orb
at the icon's top-right corner (absent at zero, `aria-hidden` with an sr-only twin in the row);
the stepper is a vertical stack of smaller `+` / `−` buttons that always both render — `+` greys
out at the ceiling (copy limit or point-cap headroom), `−` at count 0 — instead of the old
horizontal stepper that hid `−` and the count at zero. The Roster equipment rows got the same
treatment twice over: the column shape of the units (limit chip first, chips centred under a
wrapping name) and then the orb plus vertical grey-at-bounds stepper, so a picked upgrade wears its
count on the icon like a copied model. Verified with a 20-assertion Edge harness
(`~/.qwen/tmp/oni-verify/builder-copies.mjs`) at phone width, picking a row whose Limit chip
allows three copies because an expensive first unit greys its `+` after one; 918 tests pass.

**Unreleased: the Load Army dialog got its polish pass.** The screen darkens smoothly and the
card fades in on open; Cancel, a backdrop click, Escape and a successful pick all play the exit
fade (`dialog-out`, 220 ms hand-off) before handing over — a failed import skips the fade and
reports inline on a dialog that never left. The list is flat now: each row carries the faction
logo inside the name panel and the faction name in its colour beneath the army name, the old
group headers are gone, and a rail of round faction-logo buttons plus a red **✕** filters the
visibility by faction. Verified with a 17-assertion Edge harness
(`~/.qwen/tmp/oni-verify/load-army.mjs`) seeded with one real and one invalid save; 918 tests pass.

**Unreleased: the army builder's entry is choreographed.** Leaving the main menu fades it as a
whole — cave frame included — over 200 ms before the store call fires; on `army-faction-select`
the top bar drops in from above the viewport (`.army-entry > header`, scoped so the sticky bar
keeps its pin) and the content rises top to bottom in three beats — title panel, faction grid,
import/load block — at 120/260/400 ms (`enter-rise-1/2/3`, `backwards` fill so no transform
survives). Readability along the way: the title sits in a `bg-slate-900/80` panel because the key
art's bright centre swallowed bare text, and every faction name is white with only the border
keeping the RAL colour. The exit plays it backwards: Return fades the beats out, slides the bar
back up (`army-leave`, 300 ms timer) and the main menu fades in again — info button and version
pill included, because the leave orchestration moved into `navigationStore.leaveMainMenu()` behind
a `menuLeaving` flag both the page and the layout read. Reduced motion stands the whole
choreography down. Verified with a 20-assertion Edge harness
(`~/.qwen/tmp/oni-verify/army-entry.mjs`) that samples the beats per frame and the chrome's fades
in both directions; 918 tests pass.

**Unreleased: the footer became fixed chrome.** The in-flow footer is scrapped; `SiteInfo.svelte`
renders its replacement as **main-menu-only** chrome that fades with the menu in both directions:
a round 40 px **i** button at `z-[70]` (above everything but the boot screen — the cave frame's
bottom-right rock (`z-40`) swallowed it at `z-30` — and over its own popup's backdrop, so it
toggles the popup) and the version as a `text-[10px]` pill fixed bottom-centre at `z-[45]`, above
the cave frame but below dialogs, `pointer-events-none`, near-solid so it reads as a chip over the
key art. The popup carries the fan-project disclaimer and the Freecompany artwork credit in a
small card anchored above the button (the house dialog pattern: `<button>` backdrop,
`escapeKey.ts`, a handler-less `role="dialog"` card). Verified with a 23-assertion Edge harness
(`~/.qwen/tmp/oni-verify/info-badge.mjs`): no `<footer>` anywhere, pill and button geometry,
z-order and tap-through, the popup's text and every close path including the toggle, and both
absent off the main menu; 918 tests pass.

**Unreleased: the cave frame puts the entry menu inside a candlelit cave.** `CaveFrame.svelte`
fixes four transparent vignettes — stalactites with a lantern and a moon charm on top, candlelit
ledges with a chalice and a skull below — to the screen corners, `pointer-events: none` at `z-40`:
above the UI including the sticky bar, below dialogs and the boot screen. The whole recipe is
layout.css's `.cave-corner`: a `clamp(170px, 24vw, 340px)` width shrinks the corners with the
viewport, and below the size that can no longer hold two floors plus a 20px breathing gap — 360px
wide, 527px tall — a media query fades the frame out rather than let opposite corners collide, and
fades it back when the window grows. The same transition carries the arrival: opacity stays 0 until
the last of the four has decoded (`.cave-frame-arrived`, with an `onMount` complete-check for warm
caches), so the frame fades in as one; it is not part of the boot gate. Scope is **the main menu
only** for now — extending it is moving the component up into the layout. The art ships as four
680×1014 WebP at ~180 KB together against the producer's 2.9 MB of PNG; this machine has no WebP
_encoder_ (the Store extension decodes only, WIC answers `0x88982F50`), so the re-encode runs in
headless Edge through `canvas.toBlob`, in the throwaway
`~/.qwen/tmp/oni-verify/make-cave-webp.mjs`, with the sources left in `data-import/newImages/`.
Verified with a 50-assertion Edge harness (`~/.qwen/tmp/oni-verify/cave-frame.mjs`) covering
geometry, stacking, tap-through, both fade thresholds in both directions, the glow recipe and the
menu-only scope; 918 tests pass. **The flames flicker**: `.cave-glow` pins a `screen`-blended
radial blob over each of the fourteen flames — the lantern plus eight and five candles — each with
its own duration and a negative delay so no two dance in sync, and under `prefers-reduced-motion`
the flicker settles to a steady glow. The extension beyond the main menu shipped in the same
fortnight (the bullet above): on the builder's two screens the frame drops behind the panels. What
waits on a phone's eyes now is whether that behind-the-glass depth reads well enough in daylight,
and any further light work on top of it.

**Unreleased: the visual overhaul has begun, and its first step is a two-level menu.** The entry
screen is now `main-menu` — **Army Builder** (violet), a **Rulebook** (teal; inert and muted only
until the populated book landed, see that bullet above) and **Start a Game** (sky)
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
`npm run check` clean, 911 tests pass. The hero portraits and the title glide with the viewport
(`clamp(70px, 16.5vw, 106px)` / `clamp(64px, 15vw, 96px)` / `clamp(1.875rem, 5.625vw, 2.25rem)`
with a matching clamp line-height) instead of stepping at the `sm` breakpoint — the 18-assertion
`~/.qwen/tmp/oni-verify/hero-scale.mjs` samples seventeen widths, dense across the old breakpoint,
and asserts no size slope ever approaches the old 36 px jump.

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
