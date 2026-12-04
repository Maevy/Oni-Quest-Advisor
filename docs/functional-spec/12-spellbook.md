# 12 — Spellbook

**Status: shipped in v0.15.0 (2026-12-02); the within-school element-affinity order in v0.16.0
(2026-12-04).** An in-game reference overlay: every spell in the game,
grouped by its school of magic, one press away on any tracker. Verified by a 45-assertion Edge
harness (solo, hot-seat, 320 px, reduced motion, chips, rules links) plus the domain specs for its
grouping and cost display.

## Where it lives

The three active-game screens only: solo `mission-detail`, hot-seat `mission-detail` and the
online tracker — which is also what a tournament table's match renders, so tournament play gets
it for free. Menus, the army builder, the rulebook, briefings and lobbies have no tab.

Tab and panel render at the **screen root**, beside the tracker's own root element — the same
place `RuleCalloutDialog` rides, because the view strip's `translateX` would trap a fixed overlay
rendered inside a pane.

## The tab

A fixed bar on the **right edge**, vertically centred (`inset-y-0 my-auto`, no translate): 36 px
wide, 128 px tall, left corners rounded, **emerald fill** (`bg-emerald-400`, hover/active
`emerald-300`) with a **dark** `text-emerald-950` label reading _Spellbook_, rotated **−90°**
(counterclockwise, bottom-to-top) — the mirror of the rulebook's left Index tab. `z-40`: above the
sticky bar, below every dialog, so an open flower dialog dims it like the rest of the screen.

## The panel

Pressing the tab darkens the screen (`bg-slate-950/60` + blur) and slides a panel in **from the
right** over 300 ms (`side-panel-in` in `layout.css`, shared with the Schemebook;
`prefers-reduced-motion` disables the slide).
The panel is `85vw` capped at `max-w-sm`, full height, with its **own scroller**
(`overscroll-contain`) — the document never scrolls behind it. The 85vw is deliberate: a
full-width panel would leave no outside left to press on a phone.

- Header: _SPELLBOOK_ / "All spells by school of magic".
- **Close:** a press outside the panel, or `Escape` through the shared `escapeKey` stack. A press
  inside keeps it open. There is no close button — the backdrop sliver is the affordance.
- Open state is per-mount: leaving the screen closes the book; nothing is persisted.

## Content

Every spell in the catalog (100 at time of writing), grouped by its **spellcraft group — the
school of magic** (18 schools). `spellbookSchools()` in `domain/army.ts` decides the order:
schools alphabetical by name, spells within a school by **element affinity first** (Elder
leading, then the rulebook order air/earth/divine/fire/profane/water), then level then name
(ruling 2026-12-04: a school's spells stay together by the element a caster draws on — all
Elder 1–X, then all Earth 1–X — instead of interleaving affinities by level). That is the same
order the unit card's spellcraft popup reads. A group the spellcraft catalog does not name
keeps its id rather than dropping its spells.

Each spell card carries the same recipe as the unit card's spellcraft popup: name, the effect
text, `PW` / `Type` / `RCH` / `STK` chips where present, and the element as a **coloured chip** —
fire its red box, water blue, elder violet, and so on. The chip recipe lives in
`components/elementAccent.ts`, shared with the spellcraft popup the way seat colours live in
`playerAccent.ts`, so the two surfaces cannot drift; the level prints beside the chip in sky.

**Rules links are live**, the same orange underlined words as the unit card: a linked word whose
target resolves opens a rules popup over the panel, a link inside a popup pushes the next layer,
and Escape or an outside press folds one layer at a time while the book stays open. A link whose
target is not in the imported content stays plain text rather than promising a click.

One deliberate difference from the popup: **stat costs print without a model value.** The popup
resolves `INT (12) -3` against the unit; the book has no unit, so `spellCostLabel()` prints the
bare stat and modifier (`INT -3`). Fixed costs print as they are.

## Loading

The catalogs load **lazily on the first tab press**: `contentStore.loadSpellbook()` fetches the
spells chunk plus the five rules catalogs (`loadArmyRules()`) the links and school names resolve
against. A run that already loaded the army builder reuses what is there; online — which never
loads army catalogs for its own sake — pays for just these chunks, not the units, items and
upgrades. Until they arrive the panel reads _Loading spells…_.

## Open questions

- **No search or filter.** 100 spells scroll; a school/element/level filter may earn its place
  once the book has seen real table use.
- **The book shows every spell, not the ones your army can cast** — deliberate: it is a reference,
  not a unit card. Per-army filtering would need the attached list, and online's opponent list is
  public only as board entries.
