# 15 — The Stats View: a brief look at your models

**Status: shipped in v0.17.0** (2026-12-08). A fourth view in the local trackers' slider and a
fifth in the online one: **Scoring / Stats / Army / Mission** (online: **P1 Scoring / P2 Scoring /
Stats / Army / Mission**). Players asked for a way to read their army's statistics without
pressing through the flower board's dialogs; the Stats view is that read-only summary.

## What it is

A vertical column of **unit panels**, one per model on the field, in the same order as the
flower board: each army copy followed by the creatures it called (depth-first), a creature
whose summoner is gone appended at the end (`armyStatsEntries`, the same traversal rule as
`battleFlowersFor`). Nothing in the view edits anything — no vitality, no objectives, no
schemes; the only state it holds is which collapses are open, and that state is local to the
panel and dies with the view.

In **hot-seat** both seats stack in one column, Player 1's models first: each seat gets a
heading (its label and army name) and its models wear the seat's **dark surface** — Player 1 a
dark blue (`bg-sky-900/50`), Player 2 a dark orange (`bg-orange-900/50`), the `surface` recipe
in `playerAccent.ts` beside the lighter `wash` the split panels use. **Solo** shows one column
in Player 1's blue. **Online** shows both seats' published boards once the round runs, in the
same seat order and hues; before a seat publishes, its column is simply absent, and with
neither board open the view says there is nothing to show yet.

## One unit panel

Top to bottom:

1. **Header** — the model's icon, its name, its cost in points (a summoned creature carries
   none), and a `Size: {label}` line that reads `Size: {label} · Mounted on {mount}` while
   mounted. Under the size line the model's **classes** print as sky chips in the unit card's
   class recipe (`MAGE`, `MYSTIC`, `WARRIOR`), plain spans like the ability chips (ruling
   2026-12-08). A summoned creature adds a violet **Summoned** micro-label.
2. **The statline** — all eleven stats (`STA SPD OFF DEF ACC INT AG T ARM HP M`) in one tight
   row, the model's values **as it plays**: upgrades and mount applied (`effectiveStats`), a
   stat the model has no value for printing `–`. Printed stats only — live Life/Stamina stays
   the Battle Flower board's job (ruling 2026-12-08). A stat an **upgrade** raised prints
   green (`text-green-400`), one it lowered red (`text-red-400`), against the unit's printed
   card (`baseStats` vs `upgradedUnit.stats`, so conditional upgrade effects resolve exactly
   as the applier resolved them). The mount's own stat swap is not an upgrade and stays
   neutral (ruling 2026-12-08).
3. **Items** — a group collapse (`Items`, or `Items (n)`). **One press opens every item in
   full**: each as its own card in the opened branch — name (with `×n` when it carries more
   than one), type line, effect prose and the PW / RCH / STK / QTY / WGT boxes, the unit card's
   item box in miniature. Pressing the group again closes everything. There is **no per-item
   collapse** (ruling 2026-12-08, reversing the earlier two-level design).
4. **Stratagems** — the same contract: one press on `Stratagems` / `Stratagems (n)` opens every
   stratagem as a name-plus-effect card, in the catalog's type-then-name order.
5. **Special Rules** — one collapse for the whole panel (the paragraphs carry no names of
   their own), labelled `Special Rules` or `Special Rules (n)` when a model carries several;
   opening it shows each producer paragraph as its own card.

Every opened branch hangs indented behind a 2 px seat-coloured left spine, so the details read
as belonging to the group row that opened them; the group row is the only control.

**Ability chips** (ruling 2026-12-08): between the statline and the collapses, every Skill,
Trait, Combat Art, Spellcraft and picked Upgrade prints as a compact orange chip — the unit
card's pill recipe at a smaller size — grouped under a micro-label per kind and **always
visible**, no press needed to see them. Titles carry their printed level suffix (`Follow Up I`,
`Art of Sorcery III`); a mounted model's chips include its mount's merged rules. Chips are
buttons: pressing one opens its rules popup (below).

**Live rules links** (ruling 2026-12-08): the chips and the prose inside opened item, stratagem
and special-rule details carry the unit card's orange underline links. They open
`RulesPopupStack` — the popup stack extracted from `UnitCard` and shared with it — rendered at
the **screen root** beside the books, because the sliding strip's transform traps fixed
overlays inside a pane. Each layer is framed in the hue of the seat that opened it; a link
inside a popup stacks the next layer; Escape and an outside press fold exactly one layer.

A model with no items, stratagems or special rules shows header, statline and its ability
chips alone. The triangle rotates 90° while its row is open (`rotate-90`, reduced-motion
instant).

## What it deliberately is not

- **Not a second unit card.** Skills, Traits, Combat Arts, Spellcrafts and Upgrades render as
  compact chips opening their rules popups; the full card with inventory and vitality is one
  tap away on the Army view (a flower's Model Info).
- **No vitality.** The statline prints the model's values, not its current Life/Stamina.

## Navigation

The view sits between Scoring and Army in the sliding strip, so the existing swipe gesture
steps through it like every other view and each pane keeps its own scroll. The online
switcher's ` Scoring` suffix waits for **420 px** (five cells leave ~56 px each at 390, less
than "P1 Scoring" needs); below it the seats read `P1` / `P2`. The local trackers' four labels
fit a 320 px phone on one line beside Return.

## Open questions

- **The duo screen.** The seat-stacked column is the groundwork for a split-screen layout
  (two columns side by side, one per seat, on a wide or folded device). Nothing about the
  panel component assumes a single column; the split itself is unbuilt.
- **Mission-aware content.** Like the Hostile Book's open question: whether the view should
  highlight the models a mission places as hostiles. Nothing today distinguishes them.
- **Search or filter on a long list.** A 30-copy army is a long scroll; no filter exists.
