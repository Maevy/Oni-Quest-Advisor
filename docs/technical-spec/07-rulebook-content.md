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

- `RulebookBlock` — `{ kind: 'p' | 'h', text }`: a paragraph of rule text, or a heading that sits
  inside its parent entry's body (the book's third TOC level).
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

**Figures are inline, at the measure.** When the illustrated edition lands, the importer writes a
`figure` block kind — `{ kind: 'figure', src, caption }`, reviewed per figure the way the TOC table
is — and the renderer draws it capped at the measure like a paragraph. A margin-float variant was
designed and dropped on 2026-11-19 with the hugging panel: there is no pane width left beside the
text for a float to live in, and a figure that widens its panel would make the panel's width
per-entry. Tables, once reconstructed from the dump's per-cell geometry, need the opposite
treatment: wider than the measure, inside an `overflow-x-auto` wrapper within the panel.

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
