# Two-Player Hot-Seat Mode

Two players share **one device**. Each has their own objectives, their own hidden Scheme, their
own army and their own VP total; the app mediates who is looking at the screen.

Hot-seat is `gameMode: 'two-player'`, chosen on the mode-select screen (**2 Player Hot Seat
Tracker**, orange). It is a completely separate implementation from online play — different
progress type, different store, different components, different `localStorage` prefix — and was
deliberately left untouched by all the online-mode work.

## Entry and navigation

Identical to solo through the mission click: `game-mode` → `season-select` → `mission-select`.
`selectMission()` loads into `twoPlayerProgressStore` and both local modes then land on the
read-only **Mission Briefing**, whose **Start Game** button records the open game and enters the
tracker. Hot-seat's briefing differs from solo's only in its army slots: the header carries
**Pick P1 Army** (sky) and **Pick P2 Army** (orange) instead of one **Pick Army**, and each seat's
attached list renders as its own panel — **Player 1 Army** / **Player 2 Army** — between the
Description and Setup panels. Both pickers carry the _Or import an army code_ field, so a seat can
be attached by pasting a code instead of building and naming a save first — it lands as
**Player 1 army** / **Player 2 army** and nothing is written to the saved-army list. See
[01-navigation-flow.md](./01-navigation-flow.md#screen-4a--mission-briefing-mission-briefing-both-local-modes).

Starting with a seat that has no army asks _"It is strongly recommended to start a game with both
players having an army. Do you want to proceed?"_ (**Start anyway** / **Not now**), because the
tracker's army panes are read-only and a run fields what it started with.

## State model

`TwoPlayerMissionProgress` — one record per mission:

```
{ missionId, gameMode: 'two-player', currentRound, activePlayer, player1: PlayerProgress, player2: PlayerProgress }
```

Each `PlayerProgress` is the shared `SeatProgress` (`checkedObjectiveCounts`, `scheme`,
`schemeDraft`, `schemeRevealed` — the same shape online's seats use) plus two local-only fields:
`pickedArmy` (the seat's snapshot) and `vitality` (Life/stamina/States per army copy). Online has
no armies, so its seats stay on `SeatProgress` and never carry them.

Persisted to `localStorage` under **`oni-quest-advisor:2p-progress:{missionId}`** (solo uses
`oni-quest-advisor:mission-progress:`), so the same mission can hold independent solo and
hot-seat states. Loaded through `hydrateTwoPlayerProgress()`, which merges **each seat** onto its
own empty defaults — a shallow spread over the whole record would replace both seats and leave a
field added later as `undefined`.

`activePlayer` **is** part of it: the seat holding the phone is written to disk on every swap, so
a reload resumes on that seat rather than silently handing Player 1's hidden scheme to whoever
refreshed. The store reads it from the record (`$derived`), never keeps a copy beside it. A save
written before the field existed — or holding a corrupted value — hydrates as `player1`.

## Player colours

Player 1 keeps the app's standard sky-blue accent. Player 2 is **orange** throughout. The pair
lives in one place (`components/playerAccent.ts`), so a seat reads the same everywhere it appears:
the briefing's pick buttons and army panel headings, the Active Player line, the two VP blocks,
the army pane titles and the interactive row's hover glow.

## The four-view tracker

The tracker is the same sliding-strip screen as solo's, with four views behind the header's
spotlight switcher: **Scoring / Stats / Army / Mission**. A horizontal swipe steps between
them like everywhere else, and each pane scrolls itself. The **Stats** view is the read-only
army summary — both seats' models stacked in one column, Player 1's panels dark blue and
Player 2's dark orange, each with collapsible items, stratagems and special rules; see
[15-army-stats.md](./15-army-stats.md).

### Scoring

Top to bottom:

1. **Active Player** panel — _"Player 1 is the active Player"_ (or Player 2) in the seat's colour,
   with that seat's army name under it, so nobody has to guess whose turn the sheet is.
2. **Score panel** — two VP blocks side by side, **Player 1 Total VP** (sky) and **Player 2 Total
   VP** (orange), each `{total} / 10` computed independently from that seat's objectives and
   scheme; the active seat's block carries its border. Below them the **round** stepper and the
   **Swap Player** button.
3. **Results** — the solo panel, grouped per-round cards included, bound to the **active seat
   only**. This is the mode's fundamental rule change: objectives are no longer a shared sheet
   with two columns, each player ticks their own after the device has been handed over.
4. **Schemes** — unchanged in spirit: both seats stacked, the active one interactive, the other
   _Hidden_ until revealed. See [04-schemes-panel.md](./04-schemes-panel.md).

The round is one counter for the table, and **Player 1 is the seat that carries it**: while
Player 2 is active the stepper's buttons are disabled and a line under them says _"Only Player 1
advances the round."_

There is **no Reset**. The score panel's only action besides the round is **Swap Player**, which
carries the app's neon beam in violet (`neon-border neon-violet`) — violet being the swap
mechanic's hue, belonging to neither seat. A fresh play is reached the way every other run ends:
Return → Abandon → pick the mission again.

### Army — the Battle Flowers

One panel split vertically in half: a translucent **sky** half for Player 1 and a translucent
**orange** half for Player 2, each headed by its seat's name and the army it fields (or _No army
attached_). Every copy in a seat's list is drawn as a **Battle Flower**: the unit's icon in a
circular orb, ringed by a circular bar in two halves.

- The **left half** is the copy's Stamina: one equal box per point of its effective STA, filled
  yellow.
- The **right half** is its Life: one box per point of its effective HP, filled red.
- A lost point **empties its box from the bottom end** of the half (a dark box keeping its
  coloured rim), so the ring's shape never changes mid-game.
- The ring is thin and sits flush on the orb, and the two halves meet at 12 and 6 o'clock, so the
  whole flower reads as **one circle** rather than an orb inside a disconnected band. Every
  filled box carries a dark border so the count reads at a glance; a lost box's coloured rim is
  what marks its slot.
- An overhealed Life **repaints its extra points blue over the red boxes from the top end**
  instead of growing the ring: two base HP healed to three read one blue and one red box, at
  four both are blue. Over-Stamina repaints the yellow boxes violet the same way, to double the
  base.
- A half a model has no value for (a null STA or HP) draws no boxes at all.
- A mounted copy is one flower: the rider's icon, the mount's stats on the ring, and the mount's
  name under the unit's.
- The States a copy carries hang off the flower as a **band of orbs over its shoulders**, just
  outside the vitality ring: eight slots — four arcing down the left, four down the right, 12
  o'clock left clear where the two ring halves meet — and the carried States fill them in order,
  the left four from the top down and then the right. Each orb wears the State's own glyph in its
  own colour; past eight, the last right slot becomes a `+n` chip counting the rest. A copy
  carrying no States shows no band, so a clean army reads exactly as it always did. The band is
  display-only — the flower's own click still focuses it — and the flower's aria-label names the
  States for a screen reader.

Both seats share the one view, so the old active/frozen distinction no longer applies to armies —
a flower is reference for whoever holds the phone.

**Tapping a flower: the Self Interaction dialog** (reworked 2026-10-11). A tap on a strip flower
no longer lifts it into a petal ring; it opens the **Self Interaction dialog** — the same shell as
the cross-model panel, rendered at the screen root, but with **one model, inert, at the top**,
centred between two _Self Interaction_ labels, and a box of six actions below it: **Assign
Damage** (red sword), **Assign Healing** (green cross), **Assign / Remove Status** (orange star),
**Assign / Remove Buff** (blue up-arrow, _inert for now_), **Model Info** (a grey bang in a grey
ring) and **Activation Management** (a plain yellow orb). Two more join them conditionally:
**Summon Creature** (a lilac horned smiley) on a model that can call one, and **Dismiss** (the same
face in red, unsmiling) on a creature already on the field — see _Summoning_ below. The model at
the top is a picture, not a control: it takes no taps of its own — everything you can do to it is
one of those buttons, so there is no box-tap shortcut and no tap-for-card on the flower itself. The dialog's backdrop blurs
and dims the strip behind it; a click outside or Escape folds it, one layer at a time when a
sub-flow or the card is open above it.

**Acting on another model: drag and drop** (2026-10-11). Cross-model interaction is its own
gesture: pick a strip flower up and drag it towards any other flower, friend or foe. Past
an 8 px threshold the lift becomes a drag — the States bands fade out to clear the field, a
measured clone of the flower follows the finger at the screen root (the pane's overflow and the
strip's transform would clip it), and a slowly turning green crosshair rings whichever other
flower the finger is over. Dropping on one opens the **Interaction panel**; dropping on nothing
returns the clone to its slot and fades the bands back in. A drag is never a view-swipe — the
strip's horizontal swipe stands down while a flower owns the gesture — and never a focus: the
click a finished drag leaves behind is swallowed.

Neither gesture is visible in the flowers themselves — a strip flower reads as a stat dial, and
the drag is the only way to reach the cross-model panel — so the board names both in one muted
line under the field: _Tap a flower for Self Interaction · Drag one onto another for Interaction
between models_. One line for the whole board rather than one per seat, since a drag may cross
halves, and only while at least one seat fields an army — an empty board has no gestures to name.

The panel puts the **origin flower on the left and the target on the right**, seat-rimmed, with a
right-pointing arrow and the word _Interaction_ between them, and below them a box of seven
actions: **Assign Damage** (red sword), **Assign Healing** (green cross), **Assign / Remove
Status** (orange star), **Assign / Remove Buff** (blue up-arrow, _inert for now_), **Deal
Stagger** (a yellow Stamina ring broken open), **Deal Stun** (a yellow Stamina ring struck through
with an X) and **Trade Item** (_inert for now_). All seven are offered regardless of friend or
foe — the player decides. Damage and Healing open the shared **amount pad**, a calculator grid of
**1 … 9** with an OK that stays dead until a digit is tapped; Status opens the shared **boxed
State picker** — the fourteen pickable States as orbs with a tooltip line naming the one under
the finger and an Accept; Stagger and Stun ask first ("Assign Stagger/Stun to the target?"). On
confirm the action's glyph **flies from the origin flower through the arrow to the target**, the
commit lands in the target seat's vitality map, and the target's boxes walk to the new value
before the panel folds; accepted States fly to the target as a cluster while removed ones simply
clear. Stagger spends **one** of the target's activations and Stun **every** one — Stamina only,
no State of their own — so a model with no Stamina track offers neither.

**The self damage and heal flows.** Assign Damage and Assign Healing open the shared **amount
pad** — a calculator grid of **1 … 9** with an OK that stays dead until a digit is tapped, tinted
red or green — and OK deals or restores the amount **to the dialog's own model**, clamped to the
Life left or to the room under the overheal cap; its Life boxes walk one by one and the dialog
folds once they settle.

**The self status flow.** Assign / Remove Status opens the shared **boxed State picker**: the
fourteen pickable States as orbs in a grid, a tooltip line naming the one under the finger, and
Cancel and Accept. A carried State lights yellow in its own colour; the rest are dark glass with a
grey glyph; the States the rules force on a fallen copy are locked rather than offered, dimmed and
labelled "forced while Life is 0". Accept writes the whole draft to the model's own seat and folds
the dialog; Cancel and click-outside discard it.

**Zero Life is a contract, not a pick** (reworked 2026-10-08). Incapacitated left the ring
entirely: a living model whose Life reaches 0 is forced into Incapacitated and Crouched —
Crouched stays a locked orb, dimmed and labelled "forced while Life is 0", while Incapacitated
cannot be offered at all — and any heal of at least one point drops the Incapacitated again as
the model stands back up, keeping whatever else it carried. A model already on the floor that
takes another hit dies: with no Life left to take, the hit's whole effect is the Dead State.
Dead itself is a pick like any other — killing is a decision — and can also be assigned straight
to a standing model; where Dead sits, Incapacitated never sits with it, so turning Dead drops
it, and taking Dead off a corpse at zero Life lands the copy back on the floor, forced States
and all. An **Undead** model has no Incapacitated: zero Life puts it straight into Dead, and a
heal up from zero takes that Dead back off. Because any flower is a valid drop target and the
self dialog acts on its own model, a heal can always reach a fallen or Dead copy — the rise
takes the Dead State off whichever copy it lifts — and a second hit on the fallen is still how
Dead arrives. Neither State rides the band: a fallen model wears a translucent **yellow wash
with the Incapacitated glyph** over its icon and a Dead one a slighter **red wash with the
skull**, on every flower — strip and dialog copy alike — so what happened to a model reads
across the table without ever looking at the orbs.

**Activation Management** (2026-10-11) is how a model spends and regains its own activations now
that the Stamina disc is gone. The yellow-orb button opens a small box with **−1 and +1** and the
staged value between them — dead at the floor and at the over-Stamina cap — plus Cancel and
Accept. Accept commits the net change to the model's own seat and walks its Stamina boxes to the
new value: a spend empties a box from the bottom end exactly like Life, a gain refills it the same
way, and past the base the extra point repaints its box **violet** from the top end, over-Stamina
overhealing to double the base the way Life's blue does. Cancel discards the staged change. A
model with no Stamina value gets a dead button instead.

**Summoning** (2026-10-24). Some models call creatures onto the field during a game rather than
fielding them from the list. The Self Interaction dialog is the only place that happens: a summon
is a play decision, not an army-building one, so summoned creatures never appear in the army
builder and never enter an army code.

_Who can call what._ Two spellcrafts summon and they gate differently. **Conjuration** is bound to
an Affinity: each creature carries the element it is called through, and the caster needs that
element among its Affinity elements _and_ a Conjuration level reaching the creature's tier. The
Vizier of Conjurations (Conjuration IV, Elder + Earth) therefore reaches the Gargoyle, Golem,
Earth Elemental and Colossus but **not** the Water Elemental — only an upgrade that grants or
replaces an Affinity with Water (Elemental Lineage, Mana Catalyst) opens that one, which is why
the dialog reads a model's _effective_ spec rather than its catalog original. **Necromancy** is
element-blind and gates on tier alone: any necromancer raises Tier I and II Undead, and the
**Deathweaving Fan** lifts that cap — the only thing that reaches the Tier V Blighted Riftspawn.
Necromancy gates on the spellcraft's **presence, not its level**, so Na'ra at Necromancy III
raises Tier I/II Undead even though Raise the Undead is a level 5 spell. It is also
**faction-agnostic**: Na'ra of the Sand Kingdoms raises an Oni Clans Bonewalker. Three of the
Undead (Bonewalker, Vengeful Spirit, Forgotten Hero) are dual-nature — bought into a list for
points, or raised during a game — while the Riftspawn is summon-only. The rulebook's **Summoning
Limit** is deliberately not modelled; the app does not police how many of a creature are out.

_The picker._ Summon Creature appears only on a model that can actually call something — most of
the board cannot, and a dead button on every dialog would be noise. It opens a picker of what that
model may reach, in tier order, each row showing the creature's portrait, its name and a line
naming its tier and route (_Tier III · Conjuration (Earth)_). Tapping the **portrait** opens that
creature's model card — the same card the army builder shows, framed in the summoning hue rather
than a faction colour, since a summoned creature belongs to no faction, not even the seat that
called it. Tapping **Summon** puts the creature on the field and folds the dialog.

_Where it lands._ A summoned creature's flower hangs **directly below the flower that called it**,
and its own summons below that, so the board reads as the tree it is rather than as two unrelated
lists. It wears a **lilac beam** around its portrait (`.neon-lilac`, reduced-motion aware like the
rest of the neon treatment); that ring, not a label, is how the board tells a called creature from
a recruited one. Its rings come from its own statline, not its summoner's.

_Leaving the field._ A summoned creature's own dialog offers **Dismiss** in place of Summon
Creature, and pressing it removes the creature at once with no confirmation — nothing is lost,
since it can be called again. Otherwise summoned creatures take part in every interaction exactly
like any other model, with two exceptions. At **0 Life** a summon does not fall: it is **removed**
instead of going Incapacitated or Dead, so it never wears the yellow or red wash. And when its
**summoner** goes Incapacitated **or Dead**, every creature it called leaves the field too,
transitively — both States count, because an Undead summoner goes straight to Dead with no
Incapacitated step. That removal is **permanent** by ruling: healing the summoner back above
0 Life does not return its creatures, which have to be summoned again.

_State._ Each seat keeps its own `summons` list of `{ id, unitId, summonerId }`, and the
creatures' Life, Stamina and States live in that seat's existing `vitality` map under `summon-N`
ids, which can never collide with an army entry id (those are random UUIDs). Leaving the field
deletes the vitality record with the creature. Like the rest of a seat's progress, summons survive
a reload and die with the run on Abandon. Solo carries the same list on `MissionProgress`.

Because decoded entry ids are position-based (`imported-1` for a list's first copy), both seats
can hold the same id; the two `vitality` maps keep them apart.

### Mission

The static reference panels, identical to solo's Mission view.

## The swap mechanic

Because both secrets live on one screen, the app needs a way to hand the device over without
leaking. The score panel's violet **Swap Player** button starts a **6-second full-screen
countdown** (`CountdownOverlay`, `z-50`): _"Player swapping in"_ above a giant number, with a
**Skip** button. Finishing the countdown and pressing Skip both perform the swap.

That delay is the whole privacy mechanism: the outgoing player looks away, the incoming player
takes the phone. `activePlayer` then flips and the Scoring sheet rebinds to the new seat's
objectives; the Army view is shared reference and does not change hands.

The swap writes **only** `activePlayer` — objectives, schemes, vitality and the round all survive
it, and the new seat is persisted, so a reload resumes on the player who took the phone.

## Return means abandon

The tracker's **← Return** asks _"Abandon this game? Both players' progress will be lost."_
(**Keep playing** / **Abandon**). Abandoning deletes the open-game record and both seats' saved
progress, and returns to the mission list — the same lifecycle solo has, since v0.7.2. A reload
mid-run offers the resume prompt, and the record's `mode` sends it into this tracker. See
[01-navigation-flow.md](./01-navigation-flow.md#open-game-lifecycle-solo-and-hot-seat).

## Differences from online play

Same game, different trust model:

|                         | Hot-seat                        | Online                                                                 |
| ----------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| Device                  | one, shared                     | one per player                                                         |
| Source of truth         | `localStorage`                  | the server                                                             |
| Scheme secrecy          | convention + a countdown        | server-enforced visibility filter                                      |
| Reveal                  | permanent, one press            | a **toggleable intent**, committed when the leader advances to Scoring |
| Revealed scheme's boxes | editable by either player       | **owner only**                                                         |
| Hidden scheme scoring   | allowed (boxes are there)       | **impossible** — boxes stay locked until revealed                      |
| Round advancement       | manual, Player 1 only           | server phase engine, leader-driven                                     |
| Objectives              | active seat's own sheet         | own column, only during the Scoring phase                              |
| Armies                  | one per seat, as Battle Flowers | none                                                                   |
| Swap mechanic           | yes                             | none needed                                                            |

The online rules that have no hot-seat equivalent (reveal-as-intent, revealed-only scoring,
phase freezing) exist because a server can enforce them; hot-seat cannot, so it does not pretend
to.

## Open questions

- **The swap countdown is skippable**, which means the privacy guarantee is opt-in at the exact
  moment it matters. Is Skip worth keeping (it is genuinely useful when the same person is
  playing both seats for a test), or should it go?
- Hot-seat has **no notion of a finished game** — no statistics, no winner, no round snapshots.
  Online computes all three. Would a post-round-5 summary be useful here, or are the two VP
  blocks enough?
