# Army Builder

A standalone list-building tool, separate from the mission flow. The player picks a faction and
builds an army under a format's point cap, inspecting every rule a unit carries along the way.

It is reached from the main menu's **Army Builder** button (violet) and never sets a game mode.
What it saves does reach the mission flow, though: the Mission Briefing's army pick buttons list
saved **standard**-format armies and attach one to the run as a read-only snapshot — one button in
solo, one per seat in hot-seat — see
[01-navigation-flow.md](./01-navigation-flow.md).

The builder is **in-memory only**. Leaving it discards the list; army codes and saved armies are
the only persistence. Data formats, the import pipeline and code serialization are in
[../technical-spec/05-army-data-format.md](../technical-spec/05-army-data-format.md).

## Loading gate

Army content is lazy-loaded — it is far too large to ship in the initial bundle. Pressing Army
Builder starts `contentStore.loadArmy()`, and until it resolves the screen shows only
**"Loading army builder…"**. The faction select is unreachable before that, which is what lets the
army-code import keep a synchronous contract.

## Faction select

The shared top bar's red **← Return** returns to the main menu. Headed **Army Builder** /
_"Choose your faction."_ inside a dark panel (`bg-slate-900/80`) — the key art's bright centre
made the bare title unreadable — then the **seven** factions in a three-column grid, each button
bordered in that faction's RAL colour over its logo, the name set in white on every faction
because several hue-on-dark names were unreadable.

The entry is choreographed: the main menu fades out as a whole while the cave frame stays lit —
the builder lives in the same cave, so the rock hands over rather than leaves, and on both of its
screens it drops behind the panels (`z-index: -1`), where no corner can cover a row and the frosted
glass picks it up as candlelit texture — then the top bar drops in from above the viewport and the
content rises top to bottom in three beats: title panel, faction grid, import/load block
(`enter-rise-1/2/3` at 120/260/400 ms). Return plays it backwards: the beats fade out, the top bar
slides back up (`army-leave`), and the main menu — info button included, the cave back over the
content — fades in again. Under `prefers-reduced-motion` the choreography stands down entirely; see
[the entry choreography](../technical-spec/01-visual-theme.md#the-entry-choreography).

Order and colours: Helian League, Coalition of Thenion, Sand Kingdoms, Empire of Soga, Oni
Clans, Goblin Wartribes, Adventurers' Guild.

Picking a faction resets the builder (format `standard`, empty list) and opens it.

> The **Adventurers' Guild has no exclusive units** — its generated faction file is empty and its
> whole pool comes from the neutral list, so its Available Units panel shows only neutrals. That
> is correct, not a load failure.

Below the grid:

- **Or import an army code** — an input (_"Paste the army code"_) and an **Import Army** button,
  disabled while the field is blank. Errors: **"This is not a valid army code."**, **"This code
  was created with a different roster version."**, and on an unexpected failure **"Import failed —
  please reload the app and try again."** Success opens the builder directly on the Your Army
  panel.
- **Load Army** — opens the saved-army dialog.

## Formats

Two formats, switched by tabs in the builder header:

| UI label     | Internal id | Point cap | Upgrades                            |
| ------------ | ----------- | --------- | ----------------------------------- |
| **Standard** | `standard`  | 85        | per model, through slots            |
| **Roster**   | `roster`    | 125       | a shared **equipment pool** instead |

The Roster format's internal id used to be `tournament`, which collided with the tournament
feature's own vocabulary. It was renamed; `savedArmyFormat()` folds the old string in saved-army
JSON to `roster`, and `decodeArmy` still reads the old `t` format character, so neither an
existing save nor a code shared before the rename breaks. Encoding always writes `r`.

Switching with a non-empty list asks for confirmation — _"Switch to {Standard|Roster}? The
current list will be deleted."_ (**Yes** / **No**) — and then clears the units **and** the
equipment pool. The faction is kept. An empty list switches silently.

The **points badge** reads `{points}/{cap}`, green normally and red when over. "Over" is
_strictly_ greater, so sitting exactly on the cap stays green.

> **Nothing prevents exceeding the cap.** The badge turns red and the player may keep adding. That
> is deliberate — the app is a tracker, and a table may want to see how far over they are.

## The builder screen

The app's only **full-height screen**: a pinned header, and two panels that slide horizontally,
each scrolling independently. (Why this screen alone is `h-dvh overflow-hidden` is explained in
[../technical-spec/01-visual-theme.md](../technical-spec/01-visual-theme.md#scrolling-model).)

**Header** — row 1: **← Return** and the Standard/Roster tabs. Row 2: **Share Army** and
**Save Army**, both disabled while the army is empty, plus the points badge at the right edge.

**Share Army** opens the share dialog (ruled 2026-11-28, replacing the old direct Copy Army Code
button): three actions — **Copy Army Code**, **Copy Chiyo Bot Link** (the Discord command text
`/chiyo army code:<code>` that makes Chiyo-Bot answer with the card, see
[10-discord-bot.md](./10-discord-bot.md)) and **Generate QR Code**. A copy attempt shows a result
panel inside the dialog: **"Copied to clipboard ✓"**, or **"Clipboard unavailable — long-press the
text below to copy it."** — in both cases the text itself is shown, selectable. The QR view renders
the army's deep link (`<origin>/?army=<code>`, raw code — its alphabet is query-safe) as an in-app
QR symbol with the link selectable below it; scanning opens the builder with the list imported.
A link too long for the encoder's ceiling (version 13, level M) shows a note and a **Copy Army
Link** button instead of a symbol. Escape unwinds the QR view to the menu first and closes the
dialog on a second press; the dialog follows the house fade contract.

**Panels** — **Available Units** (left) and **Your Army** (right), moved between by the fixed edge
tabs (`‹` / `›`), by swipe (a mostly-horizontal drag of ≥ 50 px), or implicitly when a code or
save loads. A swipe may start anywhere in the strip — portrait, stepper, list — because the
gesture is tracked on the window from the strip's pointerdown and flips at the threshold; a tap
below the threshold still clicks through, and a click fired by a mouse drag that crossed it is
swallowed for a beat. Both panel lists carry `touch-pan-y` so horizontal gestures stay with the
app instead of the browser. The `›` tab warms from sky to orange (`transition-colors`, 300 ms)
while the army holds at least one model, and cools back when the last one leaves.

The builder plays its own entry: both panel frames rise at once, then the Available rows follow in
a wave — each row's `enter-rise` delayed by 120 ms plus 40 ms per row, capped at 600 ms
(`--rise-delay`), equipment rows continuing the count after the units — while the Your Army panel
and whatever it holds arrive with the frames. The top bar is **persistent** across the faction
select ↔ builder swap: it drops in only when the flow enters from the main menu (the faction
select reads `dropHeaderIn` from `navigationStore.previousScreen`) and slides out only when Return
lands back on the main menu (`army-leave header-leave`); between the two headered screens only the
bar's content changes. **← Return** from either panel fades both panels out (rows exit without
their entry delays) before the 300 ms timer swaps. Under `prefers-reduced-motion` the whole
choreography stands down; see
[the entry choreography](../technical-spec/01-visual-theme.md#the-entry-choreography).

### Available Units

One row per recruitable unit: a 70 px portrait button (opening the unit card), the name, chips
**"Limit {n}"** and **"{pts} pts"**, and a compact stepper. The copy count rides the portrait's
top-right corner as a small red orb, absent at zero; a screen-reader-only span carries the count
for assistive tech. The stepper is a vertical stack of small `+` / `−` buttons that are **always
both visible**: `+` greys out at the ceiling (the copy limit or what the point cap still affords,
whichever is tighter) and `−` greys out at count 0.

Order: the faction's exclusives (alphabetical), then the neutral pool. Mounts are never listed.

In **Roster** format this panel gains an **Equipment** section listing every upgrade the faction
can access, each row mirroring the unit rows: round icon, wrapping name, then the centred chips
with the per-army **Limit** chip leading the cost chip. The picked count rides the icon as the same
red orb, and the stepper is the same vertical, always-visible pair — `+` greys out at the
upgrade's per-army limit, `−` at zero.

### Your Army

One row per **copy** — every copy is its own entry with its own id, so a single copy can be
mounted, upgraded or removed independently of its siblings. Empty state: _"No units yet. Add some
from the unit list."_

Each row: the portrait (opening the unit card with all upgrade effects applied), one orange **+**
per free upgrade slot (**Standard only**), the name, its total **"{pts} pts"** (unit + mount +
discounted upgrades), a **mount toggle** when the unit has one, and a red **−** removing exactly
that copy. Picked upgrades render beneath as orange pills (icon + name, opening the upgrade
detail) with their cost and a **✕**.

In **Roster** format an **Equipment** section lists the pool picks instead: name, **×{qty}**,
total cost, and a **−**.

Adding a copy appends to the end of a list the player may not be looking at — the pick happens on
the other panel — so the Your Army list **auto-scrolls to its new row** when the army grows. On
first mount the scroll is suppressed, so loading an existing army via a code does not jump.

## The unit card

Tapping any portrait opens a scrollable card (`max-h-[85dvh]`), closed by backdrop click or
`Escape`. Header: portrait, name, **"Size: {size}"**, the faction name in its colour, class tags
as clickable sky pills, and — while mounted — an emerald **"Mounted on {name}"**.

Then the **11-stat statline** as a tinted box grid (`STA SPD OFF DEF ACC INT AG T ARM HP M`, an
en dash where a model has no value), showing the **effective** stats: the mount's overrides and
all applied upgrade effects.

Everything below the statline is the effective model as well: while mounted, the card lists the
mount's own Skills, Traits and natural weapons among the rider's (see _Mounts_), because the pair
is one model in play.

Below, in this order: **Skills → Traits → Combat Arts → Spellcrafts**, a divider, then
**Upgrades → Inventory → Stratagems**, a divider, then **Special Rules**. The first divider
exists because the four above it are the model's own rules while everything below it is what
this copy carries — its picked upgrades, its equipment and its options — and it renders only
when at least one of those exists. **Special Rules carries its own divider** so
the panel is visually separated whether or not the model has equipment — which matters most for
the models that have none: Tomoe, Endless Rain has neither inventory nor stratagems, so hers is
the only rule on the card and the divider is what sets it apart.

- **Rules tags** open popups. A **leveled** entry (Charm, Fencing, Resourceful, …) lists _every_
  catalog level ascending: levels up to the unit's are normal, higher ones greyed out, each headed
  **"Level {roman}"**. Tag titles carry the roman suffix as printed (_Fencing III_).
- **Links inside rules text** (the producer's cross-references, e.g. Rogue → Knockdown → Crouched)
  open further popups **stacked** on top of each other; `Escape` or a backdrop click unwinds one
  layer at a time.
- **Spellcrafts** open element-grouped spell cards, sorted Elder-first then level then name, with
  **PW** and **STK** resolved against _this unit's_ stats (so `INT -3` reads `INT (12) -3`). Only
  spells the unit can actually cast are listed — its group, at or below its level, in its
  Affinity elements. With none: _"No spells at this level for the unit's affinities."_
- **Upgrades** lists the upgrades picked for this copy as orange pills — the same label the army
  rows wear, icon included once the catalog carries one — each opening its description as a rules
  popup, cross-reference links included.
  Only a copy that has picks carries the section: a catalog unit nobody has picked yet, a summoned
  creature and a Roster-format copy (whose equipment pool assigns no upgrades to copies) show none.
- **Inventory** is headed **"INVENTORY ({used}/{total} Space used)"**, grouped
  Weapons / Shields / Accessories / Consumables, each item showing PW, RCH, STK, QTY and WGT.
  Inscribed items (a Glyphscribe choice) show their modified weight and strike here.
- **Stratagems** render inline as cards grouped Authority / Subterfuge / Tribe.
- **Special Rules** render inline as plain cards, one per paragraph, and only for the 14 models
  the producer gives a rule of their own — a rule that belongs to no catalog, so it is neither a
  Skill, a Trait nor a Stratagem (Bladebrethren Elite: _"When declaring a Melee Attack as a
  Reaction, you may perform a M roll. On success, regain the AP spent on this Reaction."_). The
  heading is the app's, not the producer's: 12 of the 14 are titled `"Special"` upstream and 2
  carry no title at all.

## Mounts

A rider unit may be mounted. Mounting:

- adds the mount's **points** to that copy,
- **overrides** the rider's stats with the mount's non-null values, then **adds** the mount's stat
  changes on top,
- makes the model count as **the mount's size**, not its own,
- and **folds the mount's own rules into the model**: its Skills, Traits, Combat Arts, Spellcrafts,
  Stratagems, Special Rules and its inventory. On the one pairing the catalog holds, the Lupus
  Rex's _Bite & Claws_ joins the Slayer Dragoon's weapons, its _Hit and Retreat_ joins the
  dragoon's Skills, and its _Acute Senses_ and _Vigilance_ join its Traits. A rider and its mount
  are one model on the table, so the unit card — and anything asking what that model can do, such
  as which creatures it may summon — reads the union.

How the union is formed: a leveled reference the model already carries meets the mount's at **the
higher of the two levels**, never their sum (the rule an upgrade grant follows); a shared trait's
dynamic values union, both Advantage's list and Affinity's elements; and the inventory keeps **one
slot per item id**, so a weapon both carry gains the mount's copies rather than appearing twice —
the card keys its item rows on the id. What deliberately does **not** merge: the rider's
**classes** (the card already names the mount below them), its **inventory capacity** (the mount's
space is its own — _Bite & Claws_ is weightless, so a mounted Slayer Dragoon still reads
_4/4 Space used_) and its **points** (the row carries the pair's total).

The merge is for display and rules lookups only. Army **math** keeps reading the rider alone:
upgrade slots, cost gates and the size guard below belong to the rider, and the **Guildhall
export** writes a mounted copy as two unlinked entries with their own statlines and inventories, so
handing the serializer the merged model would give their builder the Bite & Claws a second time.

The size rule can invalidate an upgrade already picked — a size-capped item such as Flying
Carpet ("Size Medium or smaller") becomes illegal when a Medium rider becomes Huge. So the toggle
is guarded: the app lists what the toggle would _newly_ block, and confirms before dropping it —
_"Mount this model? Its size changes, so {names} will be removed."_ (**Yes** / **No**). With
nothing at stake the toggle is immediate. Still-legal upgrades are untouched, and unmounting
never conflicts.

## Upgrades (Standard format)

Each copy has a slot budget: **1 + its Resourceful level + the number of Pouch upgrades it
carries**. Units the rulebook excludes from upgrades have **zero** slots (Tomoe, Kogetsu, Seigen,
Tharos, Anari, Na'ra, Chiyohime, Chanra — note the generic Goblin Shaman is _not_ excluded).

Access is by faction: the four main factions (Helian League, Empire of Soga, Coalition of
Thenion, Sand Kingdoms) get their own exclusives plus the neutral upgrades; **Oni Clans, Goblin
Wartribes and the Adventurers' Guild get neutrals only**.

Picking happens in an overlay headed **"Upgrade {unit name}"**, listing each candidate with its
artwork, **discounted** cost, per-army limit and description. A candidate that cannot be taken
shows why, in red:

| Reason        | Shown as                              |
| ------------- | ------------------------------------- |
| `locked`      | "This model cannot receive upgrades"  |
| `owned`       | "Already taken by this model"         |
| `slots`       | "No free upgrade slot"                |
| `limit`       | "Army limit reached"                  |
| `requirement` | "Model does not meet the requirement" |
| `max-level`   | "Already at the maximum level"        |

`requirement` covers a missing required class, a forbidden trait, a size ceiling (judged against
the **effective** size, so a mounted model is gated by its mount) and a choice upgrade with no
usable option left.

**What a pick does to a leveled entry follows the rulebook's wording, not one rule.** A grant that
says _"receives the Stealth I skill"_ adds it when the model lacks it and leaves a model that
already has it at its own rank; one that says _"gains access to the next rank of the art"_ raises
the model's rank by one; one that names a rank (_"Resourceful II"_) raises the model to that rank
and no further. A pick whose grant would change nothing is still allowed — `max-level` only blocks
a model already at the catalog's top rank. See
[../technical-spec/05-army-data-format.md](../technical-spec/05-army-data-format.md).

Some upgrades need a further decision, which opens as an extra step:

- **Advance a Spellcraft** — only when more than one school could advance; a single candidate
  resolves automatically. Rows read **"Level {n} → {n+1}"**, or are disabled at the cap, which is
  derived from the unit's Affinity elements.
- **Choose an Option** — e.g. Glyphscribe's _Inscribed Item_ vs _Inscribed Armor_, or Elemental
  Lineage's choice of Affinity. Disabled options explain themselves: **"No item to inscribe"**,
  **"Model already has this Affinity"**, **"Model has no Affinity"**.
- **Choose an Item** — for inscribing: _"…choose the item to inscribe. Its weight drops by 1 and
  its Strike rises by 1."_
- **Replace an Affinity** — only when the unit has more than one element; rows read **"This
  Affinity is replaced by {element}."** A single element resolves without asking.

Every selection is stored on the entry, so it survives a code export and a reload.

**Costs** flow into the army total. One upgrade (Devotion: Paimon) discounts _every other_
upgrade army-wide by 1, to a minimum of 1; the provider itself keeps its full cost. The two
Kassen Buki upgrades carry a **conditional cost**: Yari-tsukai costs 1 instead of 2 when the
model's printed primary weapon is a Spear (Clan Champion), Daikyuu-tsukai 2 instead of 3 when it
is a Short Bow (Bushi Attendant). The condition reads the model's **base** inventory — the
upgrade replaces that weapon, and the discount must survive its own pick — and the Paimon
reduction applies on top, still to a minimum of 1. An unassigned catalog or equipment-pool row
shows the catalog price: no model holds it yet, and the discount lands once a cut assigns the
upgrade to a qualifying copy.

## Roster format: the equipment pool

A Roster army keeps units and mounts but carries **no per-unit upgrades** — the slot `+` buttons
do not render. Instead the faction's whole upgrade catalog becomes a shared pool, picked with
steppers in the Available panel's **Equipment** section and listed in Your Army's **Equipment**
section.

Each copy costs points toward the 125 cap and is limited by the upgrade's per-army limit.

> **The Paimon discount does not apply in Roster format** — the reduction only scans per-entry
> upgrades, and Roster entries carry none. Whether that is a rules ruling or an oversight is
> unresolved; see Open questions.

## Cutting a roster down to a match list

A Roster army is "everything I bring"; a match is only 85 points. When a match is played with a
Roster list — an online game today, a tournament round later — the player cuts a **Standard** army
out of it, tailored against the opponent's faction. The builder is _borrowed_ for this: another
flow loads the roster as a budget, the player builds inside it, and **Accept** hands the result
back.

The budget is derived from the roster and is nothing more than three counts:

| Budget   | From the roster                              | Enforced by                                       |
| -------- | -------------------------------------------- | ------------------------------------------------- |
| copies   | one per entry, per unit                      | the Available panel's `+` disables at the ceiling |
| mounts   | one per entry that was **mounted**, per unit | a copy may be left on foot, never newly mounted   |
| upgrades | the equipment pool's `qty`, per upgrade id   | assignable copy by copy until the pool runs out   |

Three consequences worth knowing:

- **The mount rule only ever comes down.** A unit mounted twice in the roster may field two
  mounted copies, one or none; a unit never mounted may not be mounted at all. Unmounting gives
  the budget back, so the choice stays reversible while the cut is open.
- **The pool has no memory of a target.** `ArmyRosterPick` is `{ id, qty }` — a shopping list, not
  an equipped state — so which copy receives which upgrade, which item a Glyphscribe inscribes and
  which Affinity a Mana Catalyst swaps are all decided fresh, per copy, during the cut. Nothing
  can be inferred from the roster.
- **Everything else is unchanged.** Slots (1 + Resourceful + Pouches), per-army upgrade limits,
  `upgradesLocked` units, class/trait requirements and size ceilings all still apply — they never
  knew about formats. Where the pool and the per-army limit disagree, the **tighter** one wins and
  the picker says which: `Army limit reached` versus `None left in your roster`.

The cut is an ordinary Standard list, so it encodes to a normal `s` code with no picks section and
replays through an import unchanged.

While borrowed the builder looks different: the top bar's **← Return** goes back to the match
instead of the main menu, a _"Cut down from your roster"_ tag sits in the bar's action slot where
the Standard/Roster tabs were (there is no format to choose), **Accept** replaces Share Army
and Save Army, and a **Still in your roster** chip list in Your Army shows what the pool has left
unassigned. The point badge keeps its normal behaviour — the builder never blocks an over-cap pick,
it shows the total in red — and **Accept refuses** instead, naming what is wrong: _"Add at least
one model from your roster."_ or _"Over the 85-point cap — remove {n} more."_

Leaving through **← Return** abandons the cut and resets the builder; both exits return to whichever
screen borrowed it rather than the faction select the un-borrowed builder returns to.

A cut can also open **pre-filled** from a prior Standard cut of the same roster (`beginRosterCut`
takes an optional existing-cut code): the online **Edit match list** reopens the seat's current
combat army this way, and editing a saved sublist reopens it inside its roster's budgets. The
pre-fill replays through the same constraint gates as a fresh cut, so one that exceeds the roster
is rejected whole rather than trimmed.

## Army codes

An entire list — faction, format, every copy, mounts, upgrades with all their selections, and the
Roster equipment pool — serializes to a short share code.

**Export**: the **Share Army** dialog's **Copy Army Code** writes it to the clipboard and shows
the result panel described above; **Copy Chiyo Bot Link** copies the Discord command text and
**Generate QR Code** renders the deep link as a scannable symbol. When the clipboard API is
unavailable (common in mobile browsers outside a secure context) the text is still displayed for
manual copying.

**Import**: paste a code on the faction select. Decoding is **strict** — malformed input in any
way is rejected — but tolerant of case and surrounding whitespace. Before anything is applied, the
code's **roster fingerprint** is compared against the current content: because the code stores
_indexes_ into sorted catalogs, a code built against a different roster would otherwise decode
into silently wrong units. A mismatch is refused loudly as **"This code was created with a
different roster version."**

A successful import **replays every pick through the same guards the UI uses** — copy limits,
mount toggles, upgrade gating and selections — so an import can never produce an illegal army. If
any replayed pick would be blocked, the whole import is rejected as invalid rather than partially
applied.

> Accepted consequence: a pre-size-rule code holding a _mounted_ Slayer Dragoon _with_ Flying
> Carpet is now rejected outright, because that list is genuinely illegal under the mount-size
> rule. Rejecting beats silently trimming.

## Saved armies

**Save Army** opens a dialog titled **Save Army** with a name input (_"Name this army list"_,
max 40 characters) and **Cancel** / **Save** (disabled while blank). Errors: **"Give the army a
name first."** and **"The army is empty."** A save stores only metadata plus the code — the code
_is_ the list.

**Load Army** lists the saves behind **Standard** / **Roster** filter tabs as a **flat list**,
**newest first** within each faction: every row carries the faction logo at the left inside the
name panel and the faction name beneath the army name, set in that faction's colour — the old
per-faction group headers are gone. Above the list a rail of round faction-logo buttons (one per
faction that actually has saves in this format) filters the visibility by faction, and a red **✕**
button clears the filter. Empty states read _"No saved Standard armies yet."_ / _"No saved Roster
armies yet."_. Picking one replays its code exactly like a pasted import and opens the builder on
the Your Army panel — but only after the dialog's exit fade: the open darkens the screen and fades
the card in (`dialog-in`), and Cancel, a backdrop click, Escape or a successful pick play
`dialog-out` first and hand over afterwards (`onLoad` imports and reports the decode error,
`onLoaded` fires once the fade has run). A failed import does not fade: the error lands on a
dialog that never left.

Each row has a **✕** which confirms _"Delete "{name}"?"_ (**Yes** / **No**). `Escape` unwinds a
pending delete confirmation before it closes the dialog.

A stale save is **never auto-deleted** — it simply refuses to load, with **"This saved army is not
valid anymore."** or **"This saved army was created with a different roster version."** inline on
its row.

## Roster sublists

A **sublist** is a Standard match list saved attached to a Roster — "List against Goblins",
"List against Onis" — so a tournament roster can carry several tailored 85-point lists cut from it
in advance. It is an ordinary Standard save with one extra field, `rosterId`, pointing at its
roster save; the code carries the whole list as always, and the field is additive (older saves
read as standalone).

**Creating.** On the Load Army dialog's **Roster** tab each roster row carries a **✂** action
(_"Cut a sublist from {name}"_) beside load and delete. It opens the constrained cut builder on
that roster; **Accept** opens a **Save Sublist** dialog (the Save Army dialog with a sublist title)
rather than handing the code to a match. Saving writes a Standard save with `rosterId` set and
returns to the faction select. A roster save is an immutable snapshot — editing a roster means
load and save-as-new — so a sublist can never drift out of sync with the roster it was cut from.

**Editing.** On the **Standard** tab a sublist row shows a _"↳ sublist from {roster name}"_
badge. Loading it reopens the constrained builder **pre-filled** with its picks inside the parent's
budgets; **Accept** opens an **Update Sublist** dialog with the name pre-filled, and saving
updates the same save in place (same id). A sublist whose roster save is gone loads as an ordinary
free Standard list instead. On the **Roster** tab each roster's sublists nest beneath its row
(indented, labelled _Sublist_), so the roster and the lists cut from it read together; clicking one
there opens the same pre-filled edit, and each carries its own delete **✕**.

**Picking for a mission.** The solo/hot-seat Pick Army dialog lists standalone Standard saves
flat as before, plus each roster **that has sublists** as a group: a roster header (name, faction,
_Roster_) with its sublists nested beneath, each pickable. Every row carries its **faction logo on
the right** for quick identification. The roster itself is not fieldable in a mission, and a
roster with no sublist stays out of the picker. Picking a sublist attaches it as a Standard
snapshot exactly like any other save — the trackers, flowers and vitality need no change.

**Online prep.** A seat that registered a Roster this device still holds sees its sublists under
_"Or field a saved sublist"_ beside the fresh-cut button; picking one fields it as the match list
(`setCombatArmy`) with the **sublist's own name**, where a fresh cut keeps the registered army's
name. The registration is a snapshot with no save id, so the roster save is matched by its code.

**Deleting a roster** keeps its sublists: they survive as standalone Standard saves with the
parent pointer dropped, because the code carries everything and they remain legal lists.

**Sharing.** A sublist cut (create or edit) shows a **Share** button **beside Accept** in the
borrowed builder, opening the same **Share Army** dialog as the free builder — code, Chiyo link,
QR. It shares the cut **as a plain Standard list**: the code carries the list alone, never the
roster attachment (`rosterId` is local metadata), so a recipient imports an ordinary Standard army
with no parent. The button is gated to sublist cuts (`sublistCut !== null`) — an **online match cut
shows no Share**, keeping its list private. There is no share action on the Load Army dialog rows;
the cut builder is the sublist's share path.

## Open questions

- **The Roster equipment pool ignores the Paimon cost reduction.** Structurally impossible today
  (the reduction scans per-entry upgrades). Is that the correct ruling? The Kassen Buki
  conditional costs keep the catalog price in the pool for the same reason — no target model is
  known yet — but unlike Paimon they land once the cut assigns the upgrade to a qualifying copy.
- **Nothing blocks exceeding the point cap** — only the badge turns red. Intentional in the free
  builder, and worth restating whenever someone asks for a "legal army" check. The borrowed
  builder is the exception: it still never blocks a pick, but **Accept refuses** an over-cap cut.
- **Upgrade descriptions in the picker and detail dialogs strip rich links to plain text**; only
  the unit card's rules popups render them clickable. Inconsistent, and it hides cross-references
  exactly where a player is deciding whether to take an upgrade.
- **The item stat box labelled PW actually shows the item's toughness.** Consistent end to end
  (the producer's item PW column is imported as `toughness`) but easy to misread — worth a comment
  or a rename.
- **The unit-card popup stack has no depth limit.** Rules links can nest arbitrarily; on a phone a
  deep stack is only closable one layer at a time.
- **A picked army is a snapshot, not a link.** Saving an army and then picking it for a run copies
  name, faction and code into the run; editing or deleting the save afterwards does not touch the
  run. Whether a run should instead track its save live is undecided.
- **Roster saves cannot be picked for a mission run directly.** The mission briefing's picker
  lists standard-format saves only, so a Roster list has no path into a solo or hot-seat run as
  itself — but its **sublists** do (see _Roster sublists_), which is the intended way to field a
  roster's contents locally. Online create/join lists **both** formats, because a Roster list
  there is cut down to 85 afterwards. Whether a local run should also offer a fresh cut from a
  roster (rather than a pre-made sublist) is undecided.
