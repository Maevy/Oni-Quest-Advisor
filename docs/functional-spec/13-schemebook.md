# 13 — Schemebook

**Status: shipped in v0.15.0 (2026-12-02).** The Spellbook's sibling: every scheme in the game,
grouped by faction, one press away on any tracker. Verified by a 31-assertion Edge harness
(solo, hot-seat, 320 px, reduced motion, faction hues, shared-card repetition) plus the domain
specs for its grouping.

## Where it lives

The same three active-game screens as the Spellbook — solo, hot-seat and the online tracker
(tournament matches included) — and nowhere else. Tab and panel ride at the **screen root**.

## The tab

A **lilac** bar (`bg-violet-300`, hover/active `violet-200`) with **black** (`text-slate-950`)
label _Schemes_, rotated −90°, same 36×128 px shape as the Spellbook tab. It stacks **above** the
Spellbook tab on the same right edge with a 12 px gap: the Spellbook owns the vertical centre,
this bar's bottom edge sits 76 px above the centre (half its height plus the gap). `z-40`.

## The panel

The Spellbook's contract unchanged: backdrop darkens, panel slides in from the right over
300 ms (`side-panel-in`, reduced-motion aware), `85vw` capped at `max-w-sm` so a phone keeps an
outside sliver to press, own scroller, closes on outside press or Escape, a press inside keeps
it open. Header: _SCHEMES_ / "All schemes by faction", lilac accent.

## Content

Six sections, **factions alphabetical by name**, each listing the unique cards its deck can
draw (`schemebookDecks()` in `domain/scheme.ts`, title-sorted). A **shared card repeats under
every faction whose deck holds it**, in that faction's hue — the book answers "what can this
faction draw", not "where was this card first printed". `common` cards reach every section.

Each scheme is a panel **framed in its faction's colour** (`border-2`, the unit card's accent
recipe), with the faction name as the section heading in the same hue: title, rule text, a
static row of increment boxes, the VP line (`2 VP per box`, or per-box values left to right —
`2 / 1 VP per box`), and the deck's physical copy count (`4× in deck`, per-faction overrides
honoured). Reference only: nothing here is checkable or persisted.

The hues live in `components/factionAccent.ts`: the five tabletop RAL colours the army surfaces
wear, plus **Goblin mint `#006F3D` for Monster Factions** — the combined Oni + Goblin deck has
no army colour of its own (ruled 2026-12-02). The colocated spec guards the five shared ids
against `loadArmyFactions()` so the two surfaces cannot drift.

## Loading

None needed: schemes and factions are **core content**, loaded at boot (`contentStore.load()`),
so the panel is full on first press in every mode, online included.

## Open questions

- **No search or filter**, same as the Spellbook; 27 unique cards across six decks scroll.
- **Copies are shown, draw odds are not.** Whether the book should say "4 of 20 cards" rather
  than "4× in deck" is a table-readability question, not a rules one.
