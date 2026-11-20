# 07 — Rulebook content format

The app carries the Eldfall Chronicles core rules as generated content: an index of the book's
own chapters and subtopics, each with its text in blocks. This spec describes the pipeline that
produces it, the shape it lands in, and the text-layer faults the pipeline repairs — and the ones
it deliberately does not.

## The pipeline

```
data-import/rulebook.pdf            the producer's book (Core Rules v1.6, 112 pages)
        │  scripts/dumpRulebookLines.mjs   pdf.js 3.11.174 in headless Edge, the only working
        ▼                                  PDF route on this machine (see PROGRESS.md)
data-import/rulebook-lines.json     producer dump: per visual line { t, x, y, h, w } per page
        │  scripts/importRulebook.mjs      pure node, no browser
        ▼
src/lib/data/content/rulebook/rulebook.json   generated content, committed like the unit catalogs
```

`read_file` cannot read the PDF here (no poppler), so the dump step drives pdf.js inside the
Playwright-launched system Edge over a same-origin `node:http` server, with the worker loaded from
a blob URL. The dump is untracked producer material, exactly like `data-import/units.json`; the
generated JSON is committed, exactly like `content/units/*.json`. Re-run both scripts, then
`npx prettier --write` on the JSON, whenever a new rulebook PDF arrives.

A second, human-facing artifact lives beside the dump: `data-import/rulebook/` holds the book as
verbatim Markdown, one file per chapter, produced by `~/.qwen/tmp/oni-verify/rulebook-to-md.mjs`
with a built-in fidelity check (the md text equals the text layer, character for character). The
app does not read it; it exists so rules questions can be settled against prose rather than
re-extracted, and so the pipeline's output can be diffed against something known-faithful.

## Shape

`domain/rulebook.ts` is the single source of truth:

- `RulebookBlock` — `{ kind: 'p' | 'h' | 'sub', text }`: a paragraph of rule text, a heading that
  sits inside its parent entry's body (the book's third TOC level), or a **subtitle** the importer
  promotes out of run-on prose — the numbered key of a sample card (`1: NAME`), the attribute
  names under it (`STA (Stamina)`), or an entry of a reference list. Unlike `h`, a `sub` carries no
  case transform: its casing is content, because the shortcut must stay caps while the expansion
  stays Title Case. A paragraph may also carry `segments` — the same text split at its
  cross-references, in the `ArmyTextSegment` shape the unit card uses — and `text` always holds the
  whole sentence, so the plain render and any text search work without the catalogs being loaded.
  Six structured kinds join them: `{ kind: 'list', items }` — a bullet run the book prints as one
  (Flying's eight restrictions), rendered as a real `<ul>` so the markers are markers —
  `{ kind: 'terms', items: [{ term, text }] }` — a definition list, rendered as a `<dl>` with the
  term in sky semibold above its definition, because the glossary is read by walking down its terms
  and 33 subtitles would drown the page —
  `{ kind: 'ladder', steps: [{ name, letter, dimensions }] }` — the book's one-line
  size chain as one row per size — `{ kind: 'aside', tone: 'hint' | 'note' | 'example', text }` — a
  Hint/Note/Example paragraph, boxed in a dashed border of its tone with the lead-in word as a
  coloured label — `{ kind: 'table', headers, rows }` — a table the book prints as one (an example
  item profile: eight columns, which no phone measure holds, so it scrolls inside its own box) —
  and `{ kind: 'figure', src, caption }` (below).
- `RulebookEntry` — `id`, `number`, `title`, `blocks`, optional `children`. Sections carry their
  subtopics; subtopics carry none and the JSON omits the key.
- `RulebookSection` — an entry whose `children` are present.
- `Rulebook` — `version` (the book edition) and `sections`.

Numbering is the app's, not the book's: the book's contents pages carry no numbers, so kept
chapters are numbered 1..n in the book's order and subtopics n.m; the numbers double as ids
(`rb-3`, `rb-3.6`). Entries are keyed internally by their TOC position, never by title — the book
lists UPGRADES twice (a subtopic of Playing the Game and a chapter of its own), and a title-keyed
map lets the second silently overwrite the first.

Loading is lazy in **three** layers, because the rulebook is the app's largest feature and must
not tax the first paint (2026-11-16, ahead of the illustrated edition): `data/rulebook.ts`
exposes `loadRulebook()`, a dynamic import that keeps the ~200 KB of text in its own chunk; the
**screen component** is a dynamic import of its own (`loadRulebookView()` in `+page.svelte`, type
referenced only through an erased `typeof import(...)`, so the entry graph never sees it — the
page node dropped ~12 kB raw / ~3 kB gzip when it moved out); and `+page.svelte` fires both from
the main menu's Rulebook button before the screen swap, rendering the "Loading the rulebook…"
placeholder until the last of the two lands. An effect re-fires the component import whenever the
screen is `rulebook`, so a future entry point cannot strand the placeholder.

**Images, when the illustrated edition lands, live in `static/rulebook/` and nowhere else.** Not
in `src/lib/assets/` (an imported asset joins a bundle graph and an eager glob would ship every
figure's URL to every player), not inlined into the JSON. `rulebook.json` references them by plain
path (`/rulebook/<name>.webp`), the article renderer emits `<img loading="lazy">` only for the
open article, and the importer copies the figures out of the PDF extract into that folder — so a
figure costs a request only when a player actually reads the rule that carries it.

## The screen's measure, and where a figure sits in it

The rulebook is the app's only full-bleed screen — every other one centres a `max-w-xl` column —
and prose is the one content that cannot stretch: measured on 2026-11-18, an open entry ran a
285-character paragraph as **one unbroken 1842 px line** at 1920, and 329 characters at 2560,
against the phone's 48 characters per line. The fix is three decisions, all in `RulebookView.svelte`:

- **From `lg` the strip is master–detail, not a slide.** The index stays put as a 20 rem rail and
  the `^ Index ^` tab does not render because the index never left. Below `lg` the 200% strip and
  its slide are untouched.
- **Both panes are fixed widths from `lg` up, and the pair caps at 60 rem and centres.** The
  article panel is 36.5 rem — the 68 ch measure plus its own padding and border — so the frosted
  glass ends exactly at the text edge and the reading surface is the same size on every desktop;
  the cave frames it instead of showing through an empty half-panel. The panel keeps that size from
  `sm` up even in the slide below `lg`, centred in its pane, because hiding the index must not
  rescale the reading surface; under `sm` a 36.5 rem panel cannot fit a phone and adjusts to the
  pane. (It was an 84 rem cap with a stretching article pane for one day, 2026-11-18; the empty
  glass beside the column read worse than the cave beside the panel.)
- **Each text block caps itself at `sm:max-w-[68ch]`** at 15 px/28 px (the phone keeps 14 px):
  a 550 px column, 71–82 characters per line. `max-w-prose` is _not_ available — Tailwind 4's
  default theme carries no `--container-prose` token and the typography plugin is not installed —
  so the measure is an arbitrary value. The cap is per block because it is what defines the column
  the panel's fixed width is derived from; the two must stay in step.

**Figures are screenshots of the book's own diagrams, inline at the measure, and they enlarge.**
They arrive in an inbox of page screenshots outside the repo (`d:\eldfallunits\rulebook\` on the
maintainer's machine) and `scripts/importRulebookImages.mjs <inbox>` writes them to
`static/rulebook/`: kebab-cased through a reviewed `RENAMES` table — the served names are decided
there because `static/` ships to a case-sensitive filesystem while the inbox's casing is arbitrary —
copied byte-identical under the ceilings (1600 px longest edge, 400 KB) and downscaled or
re-encoded in headless Edge above them, this machine having no image encoder outside a browser
canvas. The importer's reviewed `FIGURES` table places them: entry id → ordered `{ src, caption }`,
inserted where a `DROPPED_PASSAGES` cut left (1.2's advertisement paragraph and the captions glued
onto it), so a numbered key keeps sitting beside the picture its dots belong to. The caption is
**alt text**, not a visible one: the book's captions are baked into the picture. The renderer draws
a figure capped at the measure like a paragraph — a margin-float variant was designed and dropped
on 2026-11-19 with the hugging panel — inside a `cursor-zoom-in` button that opens the lightbox:
the picture glides out of its thumbnail to the largest size the viewport allows **without upscaling
past its own pixels**, because a blurred enlarge reads worse than a small crisp one; a click on the
picture does nothing, a click outside or Escape glides it back into the thumbnail's space —
re-measured at close, because the pane may have scrolled while it was up — and reduced motion
stands the glide down to a swap. The overlay is the house dialog pattern at the screen root: a
button backdrop, a handler-less `role="dialog"` layer, and the picture taking pointer events so
only a click outside closes.

**Diagram callout numbers are chrome, and are repaired away.** The sample cards' numbered dots
arrive as lines of their own (`7. 8. 10. 9.`) or glued onto the start of the next real line. Bare
runs are dropped in every entry; in an entry that carries figures, a glued leading run of two or
more callouts is stripped from the prose — two, so a prose list item like `1. Something` is never
mistaken for chrome. The book's own **picture captions** are chrome of the same kind once their
picture is carried as a screenshot: they arrive in the small-caps mangle, glued onto the sentence
before them (`…this section. Front oF thE CArd`) or standing alone with the dots' numbers after
them (`BACk oF thE CArd 5. 15.`), so a reviewed `CAPTION_CHROME` table strips them in a figure
entry and drops a paragraph that is left holding nothing but callout numbers. The same
**strip-or-drop** rule governs `DROPPED_FRAGMENTS`, a reviewed table of column debris — banner
labels, item-table rows, a stray `Reaction).`: a fragment glued onto the front of a real paragraph
is cut off it, and only a paragraph left with nothing but debris, or a bare dot number, is dropped
whole. That distinction is load-bearing: `Reaction).` arrives welded to the front of the
`13: INVENTORY (X) It represents …` paragraph, so a naive prefix-drop silently deletes a whole key
of the sample card. Trailing dot runs, glued lead-ins (`15. `, `(X) `), label runs glued onto a
sentence's end, and words the column order amputated from one (`append: ' cards.'`) are reviewed
rows of `PROSE_FIXES`, matched by paragraph prefix; `JOINS` re-unites two halves of one sentence
the columns filed apart, appending the tail paragraph to the one that ends mid-sentence.

**Some pages are transcribed, not repaired.** 14's example item profiles arrive as a hopeless
scramble — five 8-column tables, their headings, their descriptions, a note and an example box all
interleaved by the column order into three unreadable paragraphs and two orphans — and no rule can
re-order what the dump never ordered. A reviewed `TRANSCRIPTIONS` row names the paragraphs to drop
and the blocks that replace them, spliced in at the first dropped paragraph's position; the text in
it is the book's, verbatim, and the `table` blocks it carries are why that block kind exists. The
same scramble explains two repairs that look unrelated: `Reaction).` — the closing of "…once per
Activation (or Reaction)." — turned up welded to the front of 13's paragraph, and `unequipped.` —
the closing of the Two-Handed Weapon note — stranded two blocks away, so the note is transcribed
whole and the equip sentence gets its closing back through `PROSE_FIXES`.

**A chapter with nothing worth keeping is transcribed whole.** STATES arrived with every block
scrambled — `DEAD BLEEDING A model in this State must perform a Toughness roll…` files Bleeding's
rule under two headings, the chapter opens on orphaned sentence tails (`its base.`), `FATIGUED … at
the beginning of Whil` is cut mid-word, and SHROUDED and ENGAGED lose their headings entirely — so
there is no paragraph to match and repair. A reviewed `TRANSCRIBED_CHAPTERS` table therefore
replaces the entry's blocks outright with the page's own text, transcribed by the maintainer: one
paragraph per printed line (a line that does not end a sentence is a wrap and joins the next), a
bullet run as one `list` block, and headings in the casing the app already uses for them —
`UNIT_STATUS_LABELS`, so a chapter heading matches the name on the Battle Flower's status orb.
Two obvious print faults were corrected rather than copied (`Melee Meapon Reach`, `againstShrouded`)
and are pinned by the spec so the decision is visible; the book's own spellings are otherwise kept.
The GLOSSARY was the last such chapter and is transcribed the same way, but as one `terms` block
rather than as headings: its two columns interleaved _mid-word_ (`can do (Class, Skill, Trait,
Combat Art, H it A player spends an Activation Point to`), so nothing in the dump corresponds to a
term any more. Its 33 entries keep the book's order, which is alphabetical only approximately —
`Activate` follows `Activation Sequence` — so the spec pins the count, the ends and samples rather
than a sort.

**Four reference chapters are generated from the app's own catalogs, not from the dump.** CLASSES,
SKILLS, TRAITS and COMBAT ARTS are two-column list pages, and the column order interleaved them
past repair: names glued to the wrong description (`DEAD BLEEDING A model in this State must
perform a Toughness roll…` — which is Bleeding's rule under two headings), a chapter opening with
orphaned sentence tails (`its base.`), headings lost between columns, words cut mid-letter (`at the
beginning of Whil`). The app already holds the same rules as structured content — `classes.json`,
`skills.json`, `traits.json`, `combat-arts.json`, the catalogs the unit card's popups read — so a
reviewed `CATALOG_CHAPTERS` map replaces those entries' blocks wholesale: one `sub` per catalog
entry in catalog order, then its rule text. Text lives in `description` or in `levels` depending on
the catalog (most traits carry a single level), and the roman prefix is printed **only when an
entry really has several levels** — Charm reads `I:` / `II:`, while Bleed's lone level is its whole
rule and reads without a numeral. Cross-references survive as `segments`, so a linked word in the
rulebook opens the same popup the unit card opens and the two can never quote different text;
`rulesLinkPopup` resolves them against indexes the page passes down, fetched by
`contentStore.loadArmyRules()` — the five rules catalogs only, not the units, items and upgrades the
builder pulls in. Until they arrive `rulesIndexes` is `null` and a linked word reads as plain text
rather than as a button that goes nowhere. `rulebook.spec.ts` pins all of it: subtitles equal to the
catalog names in order, every subtitle followed by its text, each chapter's scrambled string gone,
`text` equal to the concatenation of its `segments`, and every link in the book resolvable — an
unresolvable one renders as prose and the reader never learns it was a reference. STATES and the
GLOSSARY have no catalog, so they wait on page screenshots to be transcribed like 14's tables.

**The sample-card key is a list of subtitles, not prose (2026-11-19, 1.2 first).** In a reviewed
entry, `n: TITLE sentence` becomes a `sub` plus its `p`; a key may start mid-paragraph where the
column order glued it onto the previous sentence (`…etc. 5: RECRUITMENT COST The amount…`), and two
keys can sit glued together (`6: LIMIT 4: SIZE Indicates…`), so the split fires after a sentence end
or after a caps title word. 3's attribute table becomes one `sub` + `p` per row: the header
(`ATTRIBUTE M EANING`) is dropped, rows glued into one paragraph are split at a sentence end
followed by a shortcut, and each row's shortcut and expansion are normalised out of the small-caps
mangle — shortcut to caps, expansion to Title Case with the dump's stray inner spaces merged
(`D eFenSe` → `Defense`). The row gate is a reviewed attribute set, so a prose parenthesis like
`Small (S)` is never read as a row — plus a reviewed per-entry `EXTRA_KEYS` list for the
attribute-shaped labels that are not stats, which is how 13's `QTY (Quantity)` and `WGT (Weight)`
got the same subtitle + sentence treatment (their colons go; the eleven stats never had one).
Where the column order stranded a description away from its key
— 6: LIMIT's sentence lands two paragraphs below it — a reviewed `MOVES` table puts it back, in
either direction: a paragraph stranded below its heading moves up to it, and one the columns filed
_above_ it (15: AFFILIATION's prose, ahead of its own subtitle) moves back down beside it. The
size chain (`Small (S) (25mmx25mm) < Medium (M) …`) becomes a `ladder` block when every part of the
`<`-separated line parses, and renders as one row per size with the chain's own `<` between them;
a figure whose `FIGURES` row carries an `after` anchor — an exact subtitle, the literal
`size-ladder`, or a prose prefix — is inserted after that block rather than at a cut passage, which
is how the size-comparison picture came to sit below the ladder. **Rows sharing one anchor stack in
table order**, which is how 1.2's second sample card — the Bladebrethren Elite of page 12, the card
whose dots 11 and 12 the key explains — came to sit between 11: SPECIAL's sentence and
12: STRATAGEMS, its alt text naming the model so the two pairs stay apart. 14's example table
arrives with its four category labels orphaned as paragraphs of their own; a reviewed
`CATEGORY_HEADINGS` table makes each the subtitle of the sentence it heads. Run-in headings the
dump mangled are corrected through a reviewed `RUN_IN_HEADINGS` table and promoted to subtitles —
`H itbox AnD Size` → `Hitbox and Size` — so the sentence glued onto them stands alone.

**Hints, notes and examples are boxed asides, in every entry.** A paragraph whose lead-in word is
`Hint`, `Note` or `Example` (with its number) becomes an `aside` block of that tone; the renderer
draws a dashed border in the book's order of importance — orange for an example, greenish for a
hint, grey for a note, the least important — with the lead-in word as a coloured label of the same
sentence, so nothing is added to or removed from the book's text. 40 of them in Core Rules v1.6:
25 notes, 9 hints, 6 examples.

Tables, once reconstructed from the dump's per-cell geometry, need the opposite treatment: wider
than the measure, inside an `overflow-x-auto` wrapper within the panel.

Two CSS facts the verification harnesses depend on: Tailwind 4 implements `translate-*` through the
CSS `translate` property, so a harness must measure pane rects (or `computedStyle.translate`) and
never `transform`, which reads `none`; and an auto cross-axis margin switches off a flex item's
cross-axis stretch, which is why the capped container carries `lg:w-full` — without a definite
width, `lg:mx-auto` collapses the box to its fit-content instead of centring it.

## Where the structure comes from

The importer carries the book's table of contents as a transcribed table (`TOC` in
`scripts/importRulebook.mjs`): level, title, page, for all three levels. It is transcribed rather
than parsed because the contents pages' typography defeats parsing — entries wrap with the page
number on either half or on both halves, one chapter (RULES IN GENERAL) carries no page number at
all, and the font sizes that mark the three levels swap between the two contents pages. The table
is the reviewed ground truth; a new edition means re-transcribing it from the new contents pages.

Chapters the app does not carry are listed in `EXCLUDED`: Foreword, Introduction, Sample Quests,
Useful Tips, Major Factions & Play-styles, What Next?. They still act as cut points, so no text
leaks from an excluded chapter into a kept one.

Each entry's body runs from its heading line on its contents-page number to the next entry's
heading. Heading lines are located by normalised text (lower-case, alphanumerics only — the book's
display type is small-caps, so casing is not information) at 10pt or larger, the smallest heading
size in the book; body prose is 9.7-9.8pt and notes 8pt.

## What the pipeline repairs, and what it does not

Reading order per page is a **top band** (chapter titles, centred headings and full-width intro
lines, which sit above the columns), then the left column, then the right, each top to bottom. A
line belongs to the band when it starts in the left margin and reaches past x≈205 into the right
column's range, or sits centred over both; left-column lines are ~150pt wide and stop short. Three
text-layer faults are repaired on the way:

- **Glued column-top headings.** Two headings that share a baseline across the column gap arrive
  as one line (`RULES IN GENERAL EFFECT`, `MODIFIERSDISTANCE &`). The importer splits them when
  the line's normalised text is one entry title followed by the prefix of another on the same
  page, and gives the halves column geometry so each heads its own column.
- **Wrapped headings.** `DETERMINE THE GAME` / `SIZE` is one heading in two lines; the importer
  consumes the span and keeps it out of the body.
- **Wrapped prose.** Body lines are re-flowed into paragraphs using the PDF's own leading: a new
  paragraph starts on a leading jump within one column, while a column change continues the
  paragraph.

Dropped as chrome, not content: page numbers (digits-only lines), running heads (the chapter name
in 7-8pt at a page edge), and the back-cover copyright and advertisement block. Kept: figure
captions and `Note:` lines — they are text, and the captions' figures are simply not carried.

Known limitations, present on purpose because repairing them would mean inventing structure the
text layer does not contain:

- **Tables arrive as run-on rows.** The turn/role matrix on page 38 and the stat tables read as
  single lines of glued cells (`TURN 2 Reactive ActiveActive Reactive`). Reconstructing them needs
  per-cell x geometry, which the dump has but the importer does not yet use.
- **List chapters glue names to descriptions.** STATES, CLASSES, SKILLS, TRAITS and the GLOSSARY
  set each entry's name and its first description line on one baseline, so a name can appear at
  the end of the previous entry's last line (`cannot regain HP. BLEEDING`). Nothing is lost; the
  names are not yet promoted to headings.
- **Small-caps casing is preserved verbatim** (`StA (StAMinA)`), matching the verbatim transcript.
- **The INDEX chapter's numbers are the book's page numbers**, not the app's.

## Open questions

- Promote the glued list-chapter names to `h` blocks (an all-caps run at a line's start or end),
  once a pass over STATES and the GLOSSARY shows the guards do not split prose.
- Reconstruct the book's tables from per-cell x geometry in the dump.
- Full-text search across blocks; the screen's search currently matches entry and section titles.
- The army builder shares the full-bleed strip and has no widescreen story either. Its rows
  tolerate the width, but the `UnitCard`'s rule text has the same measure problem the rulebook
  fixed on 2026-11-18; deliberately left out of scope then.
