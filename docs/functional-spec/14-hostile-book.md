# 14 — Hostile Book

**Status: shipped in v0.16.0 (2026-12-04).** The third reference book: the double-printed
hostile-behaviour cards for models that can appear as neutrals, one press away on any tracker.
Some missions place hostiles on the map (Supply Run has each player place a Tier 3 Hostile);
the game steers those models, and the behaviour card is what says how. Verified by a
89-assertion Edge harness (solo, hot-seat, 320 px, reduced motion, the flip, both faces, the
rules links, the stats card) plus a domain spec and a content guard over the shipped card.

## Where it lives

The same three active-game screens as the other books — solo, hot-seat and the online tracker
(tournament matches included) — and nowhere else. Tab and panel ride at the **screen root**.

## The tab

An **amber** bar (`bg-amber-400`, hover/active `amber-300`) with a dark `text-amber-950` label
_Hostiles_, rotated −90°, the same 36×128 px shape as its siblings. It stacks **below** the
Spellbook tab on the right edge with a 12 px gap: the Spellbook owns the vertical centre, this
bar's top edge sits 76 px below the centre (half its height plus the gap) — the mirror of the
lilac Schemes bar above. `z-40`. The three tabs never overlap at phone height.

## The panel

The books' contract unchanged: backdrop darkens, panel slides in from the right over 300 ms
(`side-panel-in`, reduced-motion aware), `85vw` capped at `max-w-sm` so a phone keeps an outside
sliver to press, own scroller, closes on outside press or Escape, a press inside keeps it open.
Header: _HOSTILES_ / "Neutral model behaviour", amber accent.

## The cards

One card per hostile model, each framed in the book's amber (`border-2`). Nine are shipped
(all added 2026-12-04): the summon tokens **Earth Elemental, Tier III**, **Water Elemental,
Tier III** and **Colossus, Tier IV**, plus six recruitable models — **Amazon Gladiatrix**
(neutral pool), **Clan Champion** (Soga), **Expeditionary Hierophant** (Helian), **Vizier of
Conjurations** (Sand Kingdoms), **Night-Temple Priestess** and **Nightshade** (Thenion).

**Order is a ruling, not a sort** (2026-12-04): the two Tier 3 elementals lead because most
quests place them, Colossus third, and the recruitable models follow alphabetical — so the
cards players reach for most sit above the fold on a phone instead of behind six recruitable
cards.
`PINNED_HOSTILES` in `domain/hostiles.ts` holds the pinned ids; everything unpinned sorts by
name after them. A side with no Special rule prints no Special line — the Colossus has none on
either side; Nightshade carries one on **both** sides.

- **Top left, the model's icon** (48 px, from the unit catalog). Pressing it opens that model's
  **stats card in the middle of the screen** — the same `UnitCard` the summon picker uses, with
  its own spec's stats and size, no faction, no upgrades, no mount. It frames itself in the
  book's amber through the card's `accentOverride` prop rather than the summoning lilac, because
  a neutral hostile is not a summon. Outside press or Escape folds the stats card alone; the
  book stays open underneath.
- **Top right, a flip icon** (a circular two-arrow button). The card is **double-printed**: it
  opens on the **Active** side and the flip turns it to the **Reactive** side and back. Both
  faces ride stacked in one grid cell, so the card keeps the taller side's height while it
  turns; the turn is a 400 ms `rotateY` over a perspective scene, and the hidden face is
  `backface-hidden`, `aria-hidden` and `inert`, so its links cannot be pressed or focused
  through the back. Reduced motion swaps the faces instantly. The side a card was flipped to
  survives closing and reopening the book on the same screen; leaving the screen resets it.
- A **side chip** beside the name reads _Active_ (amber) or _Reactive_ (sky), so the printed
  side is never in doubt mid-flip.

Each side prints, in order: **Target Priority**, an optional **Special** line, then its named
step blocks with numbered directives (`1. <condition>: <action>`). The Earth Elemental's Active
side carries _Movement Step_ (3 directives) and _Action Step_ (2); its Reactive side one
_Reaction Step_ (4).

**Rules links are live**, the same orange underlined words as the other books, resolved by
`hostileLinkPopup()` in `domain/hostiles.ts` with the card's own model as context:

- skill, trait, class and combat-art links go through the shared `rulesLinkPopup`;
- a **spellcraft** link opens the spells _this model_ can actually cast — `spellcraftPopupFor`
  at the unit's own craft level, so Rooting Embrace lists the Earth spell at Lv 1;
- a **named spell** link (`spell`) opens that one spell as a single row, its PW/STK resolved
  against the card's model — the Hierophant's Smite prints `M (12)`;
- a **leveled combat-art** link carries its printed level (_Fencing III_), so the popup greys
  the ranks above it;
- an **item** link opens the item's effect text (`itemPopupFor`).

A word nothing resolves stays plain text rather than promising a click — _Dodge_ and
_Immobilized_ are rulebook prose, not catalog entries, and print unlinked. Popups stack over
the panel exactly as the unit card's do: a link inside a popup pushes the next layer, Escape
and an outside press fold one layer at a time while the book stays.

## Content

Hand-authored, **not generated**: the behaviour cards are physical print content with no
producer dump behind them. One JSON array per model under
`src/lib/data/content/hostiles/<model>.json`, each card carrying a `unitId` that addresses the
unit catalog (the Earth Elemental is the `earth-elemental-tier-iii` summon token) plus its
`active` and `reactive` sides. A card whose unit the content no longer has is dropped rather
than drawn blank — the same ruling as a summon that no longer resolves.

`src/lib/data/hostiles.spec.ts` guards the shipped content: every card resolves, both sides
print, **every authored link resolves** (no silent plain-text fallback), and every linked
skill, spellcraft, item, combat art or spell is one the model itself can use — a combat art at
or above the printed rank, a spell inside the model's own craft level and affinity elements.
The card steers this model, so a directive naming a rule it does not have would send the
player to a rule their hostile cannot use. **Traits and classes are deliberately not
carries-checked**: a trait can arrive through an item grant — the Clan Champion's _Throwing_
comes from its Spear, not from its printed trait list.

## Loading

Lazy on the **first tab press**: `contentStore.loadHostileBook()` fetches the cards chunk and
rides `loadArmy()`. Unlike the Spellbook's minimal pull, this book genuinely needs the units
(the icon and the stats card) and the items and stratagems that card reads, so it takes the
full catalog load; a run that already opened the builder pays nothing extra. Until the
catalogs arrive the panel reads _Loading hostiles…_. Online, which never loads army content
for its own sake, pays for it here on first press.

## What it is not

Reference only. Nothing here steers a model, tracks a hostile's vitality, or filters by
mission: the book lists every shipped behaviour card regardless of what the mission places.

## Open questions

- **Mission-aware filtering.** Supply Run places Tier 3 hostiles; whether the book should list
  only the models a mission actually places (or mark them) is undecided. The card content
  carries no mission link today.
- **More models.** Each further hostile is one more JSON file, no code change. The Water
  Elemental's card prints _Ice Picks_ (plural) for the catalog's _Ice Pick_ item, the
  Priestess is catalogued as _Night-Temple Priestess_ where the card prints _Night Temple
  Priestess_, and the Gladiatrix's card prints _Tier IV_ where the catalog carries no tier —
  the link text and card prose follow the printed card, headers and popup titles follow the
  catalog.
- **No search or filter**, same as the other books; nine cards scroll, and a filter may earn
  its place once the book has seen real table use.
- **The online tracker is wired identically but was not browser-driven this session** — the
  solo no-army journey proves the cold lazy load, and the online props are the same five; a
  two-device online pass is still owed when the book next changes.
