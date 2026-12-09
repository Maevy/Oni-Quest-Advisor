# Navigation Flow

The app is a **single page** (`/`) whose visible screen is switched by
`navigationStore.screen`. There is no router-level navigation between screens, no URL per
mission and no browser-history integration — the back button leaves the app.

The one extra route is `/join/[code]`, the invite-link entry point for online play: it hands
the code to `navigationStore.prepareOnlineJoin()` and immediately
`goto('/', { replaceState: true })`, so the player continues in the single-page flow.

`Screen` values (`lib/stores/navigation.svelte.ts`):

```
main-menu | game-mode | season-select | mission-select | mission-briefing | mission-detail
army-faction-select | army-builder
online-create | online-join | online-game
```

## Screen map

```
                                   ┌──────────────────────┐
                                   │      main-menu       │  ← entry screen
                                   └──────────────────────┘
                    ┌──────────────────┼──────────────────┐
                    │                  │                  │
             "Army Builder"        "Rulebook"         "Start a Game"
                    │                  │                     │
                    ▼                  ▼                     ▼
           army-faction-select      rulebook        ┌──────────────────┐
                                                    │    game-mode     │
                                                    └──────────────────┘
             ┌───────────────────────┼───────────────────────────┐
             │                       │                           │
   "1 Player Match Tracker"  "2 Player Hot Seat Tracker"  "Dynamic 2 Player Online Game"
      (solo)                  (two-player)                       │
             │                       │              [one-time online intro modal]
             └───────────┬───────────┘                           │
                         ▼                                       ▼
                  season-select                            online-create
                         │                                       │
                         ▼                                       ▼
                  mission-select                           online-join
                         │                                       │
                         ▼                                       ▼
                  mission-briefing                          online-game
              (one army slot solo, one per seat hot-seat)
                    │ "Start Game" — records the open game
                    ▼
             mission-detail  ══▶  solo:   [ Scoring | Stats | Army | Mission ]
                                  hot-seat: [ Scoring | Stats | Army | Mission ]
                    │
                    │ "← Return" → confirm "Abandon this game?"
                    ├── Keep playing ─▶ stays put
                    └── Abandon ──────▶ mission-select  (open game + progress deleted)

  app start ──open game found──▶ "You have an open game: {mission}"
                                   ├── Resume Game ─▶ mission-detail (progress restored)
                                   └── Abandon ─────▶ stays on main-menu (progress deleted)

  app start ──tournament session found──▶ "You are participating in {name}"
                                          (organizer: "You are the organizer of {name}")
                                   ├── Return ──▶ the screen the event status says
                                   │            (lobby / round / results; refetched, live over SSE)
                                   └── Abandon ─▶ stays on main-menu — participant: seat freed
                                                                  organizer: event cancelled
                                   (a concluded event: Abandon reads "Leave" and is local —
                                    there is no seat left to free)


  main-menu ──"Army Builder"──▶ army-faction-select ──pick faction──▶ army-builder
                                        │  ▲                             │
                                Import Army code ───────────────────────┘
                                        │                          "Main Menu"
                                        └──────────────────────────────┘

  game-mode ──"Organize Tournament"──▶ tournament-setup
                                        │  step 1: name, link, organizer, seat, field, pairing
                                        │  step 2: missions (Add Quest) + table names
                                        │  step 3: overview ─"Create Tournament"─▶ retention notice
                                        │                                          └─ Create ─▶ tournament-lobby
                                        │
                                        │ "← Return" (step 1) ─▶ game-mode (draft discarded)
                                        └─ "← Return" (steps 2-3) ─▶ the pane before (draft kept)

  tournament-lobby ──"Start Tournament" (organizer, ≥ 2 players, ≤ 1 empty seat)──▶ tournament-round
                     an odd field gets the BYE info panel first        (every device follows
                                                                        the event status here,
                                                                        not a click)

  tournament-lobby ──"← Return"──▶ the same "You are participating in {name}" prompt
  tournament-round                 ├── Return ──▶ back onto the screen the status says
                                   └── Abandon ─▶ main-menu (seat freed / event cancelled)

  tournament-round ──"Enter Game" (the two players a table holds)──▶ online-game
                     (the match is an ordinary online game the tournament created; its exits —
                      Return, the score screen's Return to Tournament — come back here)
  tournament-round ──"Next Round" / "Conclude Tournament" (organizer, round scored)──▶
                     tournament-round (the next mission) / tournament-results (every device)
  tournament-results ──"Leave Tournament" (player) / "End Tournament" (organizer)──▶ main-menu
                     (both local: a concluded event has no seat left to free)
```

## Screen 1 — Main Menu (`main-menu`)

The entry screen, shown on every app start. `navigationStore.screen` initialises to
`'main-menu'`. It is the only screen with no top bar — it is the root, so there is nothing to
return from — and the only screen whose hero is the app logo itself: `LogoCard.svelte`, the
wordmark (two oni portraits flanking ONI QUEST ADVISOR) as drawn — coloured portraits and a
white crackle wordmark in black ink, true transparency around the mark
(`scripts/processLogo.mjs --as-is --webp`) — a decal floating on
the borderless `.logo-pool` radial fade with a deepened sky-700 glow (see
[01-visual-theme.md](../technical-spec/01-visual-theme.md#the-logo-card)). The card is
the column's full width, so the logo glides 1:1 with the viewport below the `max-w-xl` cap and
stays flat above it, instead of stepping at a breakpoint; the app name survives as an `sr-only`
`h1` inside the card. The card is **main-menu only**: on `season-select`, `online-create` and
`online-join` the legacy lockup was removed outright on 2026-12-09 (seventh ruling) and the top
bar's title names the screen instead — **Select a Season**, **Online 2 Player Game**,
**Join Online Game**.
Every cold load is covered by the **boot screen** while this screen's artwork arrives — the key art
behind the menu is ~880 KB on its own — so the menu is never watched half-painted. It fades itself
out and unmounts; see
[the boot screen](../technical-spec/01-visual-theme.md#the-boot-screen). Three buttons, in this
order:

- **Army Builder** → `selectArmyBuilder()`: goes to `army-faction-select`. The army builder is a
  standalone feature — it does not set `gameMode` and never enters the mission flow. Violet, its
  hue everywhere else in the app.
- **Rulebook** → `openRulebook()`: goes to `rulebook`, the index and reader of
  [Screen 1c](#screen-1c--rulebook-rulebook). Teal — its own hue, since violet, sky and emerald
  are the builder's, the game's and the tournament's.
- **Start a Game** → `openGameModeSelect()`: goes to `game-mode`, the four ways to play. Sky, the
  app's primary accent.

The emergency exit for storage a sleeping phone left unstable is a **circular trashcan button
above the bottom-right info button** — main-menu chrome like the info button and version pill,
fading in one frame late and out with the menu, at `z-[45]` so dialogs dim it. It is deliberately
not a fourth feature button. It opens a confirmation (_"Reset all game data on this device? Every
solo and hot-seat run will be deleted. Your saved armies are kept. Online and tournament games
are not affected."_, **Reset** / **Keep**) and on confirm calls `resetLocalRuns()`: every
`mission-progress:*` and `2p-progress:*` record plus the open-game marker go, and both progress
stores drop their in-memory state. Saved armies and notices stay; the online and tournament
sessions stay too — those seats are freed only through their own abandon flows, never by a local
wipe. A resume prompt on screen when the reset is confirmed goes with the records it was offering.

The dismissible server-side notice banner (a tournament cancelled while the app was shut) renders
here, because every terminal exit lands on this screen — see
[09-tournament.md](./09-tournament.md).

Nothing on either menu carries the rotating neon border any more; the treatment is still available
for whatever is new next (see
[01-visual-theme.md](../technical-spec/01-visual-theme.md)).

## Screen 1b — Game Mode (`game-mode`)

Reached only through **Start a Game**, and the parent of every match flow. It opens under the
shared top bar: a red **← Return** (→ `returnToMainMenu()`) and the title **Select Game Mode**;
the logo card stays on the main menu. Four way-to-play buttons:

- **1 Player Match Tracker** → `selectSoloMode()`: sets `gameMode = 'solo'`, goes to
  `season-select`. Sky — Player 1's accent, and hot-seat's Player 1 seat colour.
- **2 Player Hot Seat Tracker** → `selectTwoPlayerMode()`: sets `gameMode = 'two-player'`, goes to
  `season-select`. Orange, Player 2's accent.
- **Dynamic 2 Player Online Game** → `selectOnlineMode()`. On the **first** press it shows the
  one-time `OnlineIntroNotice` modal (an experimental-feature heads-up) instead of navigating:
  **Continue** persists the acknowledgement and proceeds to `online-create`, **Back** returns here.
  Afterwards it goes straight to `online-create`. Emerald.
- **Organize Tournament** → `selectTournament()`: resets the tournament draft and goes to
  `tournament-setup`. Red, like everything else about the feature's entry point; see
  [09-tournament.md](./09-tournament.md).

The screen carries the same choreography as the builder flow: the bar drops in only when the flow
enters from the main menu (`dropHeaderIn`, from `navigationStore.previousScreen`), the title lives
in a dark panel above the buttons — the same shape as the faction select's title panel, so the top
bar carries only **← Return** — and that panel plus the four way-to-play buttons rise as beats at
120/260/400/540/680 ms (`enter-rise-1`…`enter-rise-5`); every exit fades the content out over
300 ms before the store swaps. **← Return** adds `header-leave`, so the bar slides out only at the
main-menu boundary; picking a mode keeps the bar for the headered child (`season-select`,
`online-create`, `tournament-setup`), and returning from those children keeps it again — only the
bar's content changes across those swaps.

`gameMode` (`'solo' | 'two-player'`) is what later decides which mission screen a mission click
opens. Online mode is deliberately **not** a `GameMode` — it has its own screens and its own
server-authoritative state.

**Two levels, two Returns.** A screen entered _from_ the mode select returns to it
(`returnToGameMode()` — the season select and `online-create`); the army builder, entered from the
main menu, and every terminal exit (leaving an online game, abandoning or concluding a tournament)
return to the front door (`returnToMainMenu()`). Both clear `selectedSeason`,
`selectedMissionId` and `gameMode`.

## Screen 1c — Rulebook (`rulebook`)

Reached only through the main menu's **Rulebook** and left only through **← Return**
(`returnToMainMenu()`), so it sits outside every match flow and holds no game state. Its content is
generated from the rulebook PDF — 19 chapters and 55 subtopics of Core Rules v1.6, loaded lazily on
first entry (`contentStore.loadRulebook()`, with a "Loading the rulebook…" placeholder until it
resolves); the pipeline, the text-layer faults it repairs and the ones it deliberately leaves are
[07-rulebook-content.md](../technical-spec/07-rulebook-content.md).

The bar carries **← Return** and a **search field** and nothing else. Below it one full-height
panel holds the index: one button per section with its number and title, and every subtopic as a
narrower button indented under its section. Tapping an entry slides the index pane out to the left
and the text pane in from the right — the army builder's 200% strip, one pane width of travel — and
a vertical **^ Index ^** tab appears on the left edge (the builder's edge tab, its label turned
−90°) which reverses the slide. The text pane shows the entry's number and title with its section's
name above it, then its body; a section's body ends with its subtopics as buttons, so the reader
can walk down without returning to the index. The search filters the index to matching sections and
subtopics, each match naming the section it lives in; clearing it restores the full index.

Like the builder, the screen is a full-height one (`h-dvh`, its panes scroll inside themselves) and
the cave frame rides behind its panels.

**Below `lg` the strip is a phone pattern; from `lg` up it is master–detail.** At 1024 px and wider
the slide stops: the index stays put as a 20 rem rail on the left and the `^ Index ^` tab does not
render because the index never left. Both panes are fixed widths up there — the rail, and a
36.5 rem article panel that hugs its 68-character column so the frosted glass ends exactly at the
text edge — and the pair caps at 60 rem and centres, the way every other screen centres its column,
so the reading surface is the same size on every desktop and the cave frames it instead of showing
through an empty half-panel. **The article panel is that same fixed size from `sm` up, in both
states of the slide**: below `lg` it centres in its pane rather than stretching to the viewport when
the index slides away, because hiding the index must not rescale the reading surface; under `sm` a
36.5 rem panel cannot fit a phone, and there it adjusts to the pane as it always has. Inside the
panel the prose caps itself at 68 characters (`sm:max-w-[68ch]`, 15 px/28 px against the phone's
14 px) — full-bleed, a paragraph ran 285 characters on one unbroken line. Hints, notes and examples
render as dashed boxes in three tones — orange, greenish, grey — so they read apart from rule text.
A table the book prints as one (14's example item profiles, eight columns wide) keeps its shape and
scrolls sideways inside its own box rather than being squeezed into the measure. The four reference
lists — **CLASSES, SKILLS, TRAITS and COMBAT ARTS** — are generated from the app's own catalogs
instead of the book's two-column text, so each entry reads as a heading with its rule beneath, a
leveled one numbered I / II / III, and a cross-reference inside the prose is a link that opens the
same rules popup the unit card opens (it renders as plain text until the catalogs arrive). **STATES**
is transcribed from the page instead: one heading per state in the casing the Battle Flower's status
orbs use, its two Notes boxed, and Flying's restrictions as a real bullet list. The **GLOSSARY**
renders as one definition list — term in sky semibold, definition beneath — rather than 33 headings,
because a glossary is read by walking down its terms.
The cap sits on each block
because it is what defines the column the panel's width is derived from; illustrated entries draw
their figures inline at that measure, and a figure is a tap target — it enlarges to the largest
readable size the viewport allows without upscaling past its own pixels, and a click outside or
Escape glides it back into its space (the contract lives in
[07-rulebook-content.md](../technical-spec/07-rulebook-content.md)).

## Screen 2 — Season Select (`season-select`)

One button per season, derived from the bundled missions (`getSeasons()` — distinct `season`
values). Old seasons stay clickable even when outdated; nothing is hidden or disabled. The screen
opens under the shared top bar (`ScreenHeader`): a red **← Return** (→ `returnToGameMode()`) and
the title **Select a Season**; the body opens with the guidance line above the season buttons.

Selecting a season → `selectSeason(season)`: stores `selectedSeason`, goes to `mission-select`.

## Screen 3 — Mission Select (`mission-select`)

The selected season's missions as a grid of clickable tiles (`getMissionsForSeason()`), under the
same shared top bar: red **← Return** on the left, the season's name as the bar's title, and
**Random** on the right. The two controls:

- **Return** → `returnToSeasonSelect()`: back to `season-select`, clearing `selectedSeason` and
  `selectedMissionId`.
- **Random** → `rollRandomMission(rng)`: picks one of the _currently listed_ missions at random
  and opens it — identical in effect to clicking that mission's tile, so it lands on the same
  screen a manual click would. Does nothing if no season is selected or the season has no
  missions. The RNG is injected (`domain.Rng`, defaulting to `Math.random`) so the pick is
  testable.

Clicking a mission → `selectMission(missionId)`, which **branches on `gameMode`** only in
_which progress store_ it loads:

| Mode         | Loads progress into                         | Goes to            |
| ------------ | ------------------------------------------- | ------------------ |
| `two-player` | `twoPlayerProgressStore.loadForMission(id)` | `mission-briefing` |
| `solo`       | `missionProgressStore.loadForMission(id)`   | `mission-briefing` |

Both modes therefore reach their tracker in **two steps**: the mission click opens the read-only
**Mission Briefing**, and its **Start Game** button (`startGame()`) switches to `mission-detail`
and records the open game. Progress is loaded once, at the mission click, so Start Game changes
only the screen — nothing is re-initialised, and any previously saved state for that mission is
already in place. The briefing is mode-aware: solo shows one army slot, hot-seat shows one per
seat (see below).

## Screen 4a — Mission Briefing (`mission-briefing`, both local modes)

A read-only walkthrough of the mission: no scheme selection, no VP scoring, no score panel. See
[02-mission-detail-static-panels.md](./02-mission-detail-static-panels.md) for the panel stack.
It carries the shared top bar: red **← Return** (→ `returnToMissionSelect()`) on the left, and the
army slots plus **Start Game** (→ `startGame()`) on the right.

The briefing takes a list of **army slots** and is otherwise mode-agnostic — solo brings one,
hot-seat brings one per seat:

| Mode       | Header buttons                                                    | Attached-army panels                                |
| ---------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| solo       | **Pick Army** (sky), **Start Game**                               | **Selected Army** (sky heading)                     |
| two-player | **Pick P1 Army** (sky), **Pick P2 Army** (orange), **Start Game** | **Player 1 Army** (sky), **Player 2 Army** (orange) |

Each slot's button opens the same saved-army picker, and each attached army renders as its own
panel between the Description and Setup panels with an **✕** that detaches just that seat. The
picker lists the device's saved **standard**-format armies (Roster saves are excluded — a mission
run fields a standard list). Picking attaches a **snapshot** (`PickedArmy`: name, faction, code)
to that seat, so later edits or deletion of the save cannot change a run that is already under
way. Two seats may attach the same save; their vitality maps stay separate.

**Or paste a code** (2026-10-25). Building a list and naming a save before you can play is slow at
the table, so the single-phone slots — solo, P1 and P2 — also carry an _Or import an army code_
field with an **Import Army** button. It attaches the list straight to the run under a default
name (**Player army**, **Player 1 army**, **Player 2 army**) and **saves nothing**: a friend's
code pasted once should not clutter the saved-army list, and the run only ever needed the snapshot.
A code whose format is not the slot's is refused with _"This is a Roster list; a mission run
fields a Standard one"_ rather than attached and discovered mid-game; the decoder's own refusals
(_"This is not a valid army code"_, _"This code was created with a different roster version"_)
read the same as they do in the builder, and the dialog stays open on any of them.

Because the code field is there, **an empty save list no longer dead-ends** on these slots: the
picker opens with _No saved armies yet_, its code field, and a **Create an army** button into the
builder. The multi-phone slots keep the old behaviour and still ask _"It seems you don't have any
saved armies. Do you want to create one?"_ — **Create one** jumps to the army builder, **Not now**
closes — because online and tournament each pick on their own device, where a pasted code would
have to be retyped on the phone that owns it anyway.

**Start Game is the boundary between browsing and playing**: it records the mission as the **open
game** (with the mode, so a reload resumes into the right tracker) and switches to
`mission-detail`. From then on the run has a lifecycle — see below.

Pressing **Start Game with a gap in the army slots** asks first, because the tracker's Army views
are read-only and a run fields whatever it started with for its whole life:

| Slots                    | Warning                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| solo, none attached      | _"You are starting this game without a selected army. Do you want to proceed?"_                          |
| hot-seat, any seat empty | _"It is strongly recommended to start a game with both players having an army. Do you want to proceed?"_ |

**Start anyway** starts the run, **Not now** (and Escape) stays on the briefing, where the pick
buttons are one press away. With every slot filled, Start Game is direct and no dialog appears.

## Screen 4b — Mission Detail (`mission-detail`)

The interactive tracker. In **solo** it is a **four-view screen** under the same shared top bar
as the briefing: red **← Return** on the left, and four **Scoring / Stats / Army / Mission**
buttons on the right with a glowing **spotlight** that slides under whichever is active
(`aria-pressed` marks it for assistive tech). A started game always
opens on **Scoring**; the other three are reference views the player can switch to at any time.

| View        | Contents                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scoring** | score panel (VP total, round stepper, Reset) → Results (editable) → Schemes (editable)                                                                  |
| **Stats**   | the read-only army summary: one compact panel per model, collapsible items/stratagems/special rules — [15-army-stats.md](./15-army-stats.md)            |
| **Army**    | the **Battle Flowers** board: the attached army's copies as orb-and-ring flowers; a tap opens the Self Interaction dialog, a drag the cross-model panel |
| **Mission** | the static panels only: Description (with its rule-label popups) → Setup → Deployment Map → Quest Rules                                                 |

Results and Schemes live **only** in Scoring, so nothing appears twice: the Mission view is the
reference sheet, not a second read-only copy of the score.

The **Army** view renders the attached snapshot as the **Battle Flowers** board (2026-10-11): one
centred column, one flower per copy — its icon in a circular orb ringed by two half-rings of
boxes, Stamina yellow on the left and Life red on the right, with the States it carries as a band
of orbs over its shoulders. The read-only roster list and its vitality menu are gone from solo;
unit detail is the self dialog's **Model Info** button, and the upgrade/roster browse lives on in
the army builder and the roster-browse dialog. With no army attached the view says so and points
back at the briefing's Pick Army.

The board carries the same two gestures as hot-seat. A **tap** opens the **Self Interaction
dialog** — the model alone at the top between two _Self Interaction_ labels, and six buttons:
Assign Damage, Assign Healing, Assign / Remove Status, Assign / Remove Buff (_inert_), Model Info
and Activation Management — plus **Summon Creature** on a model that can call one, and **Dismiss**
on a creature already on the field. A **drag** onto another of your own flowers opens the
cross-model **Interaction panel** (origin left, target right, an _Interaction_ arrow), whose seven
actions let one of your models act on another — including Deal Stagger and Deal Stun, which spend
the target's activations. Both dialogs reuse the shared amount pad and boxed State picker; commits
land in `MissionProgress.vitality`, keyed by entry id, so they survive reloads and die with the
run on abandon. Summoned creatures share that map under their own `summon-N` ids and are listed
alongside it in `MissionProgress.summons`. Accepting a copy at **0 Life** assigns
**Incapacitated** and **Crouched** on its behalf — the rulebook's fall — and a fallen model wears
a yellow wash with the Incapacitated glyph, a Dead one a red wash with the skull, on every flower.
A summoned creature at 0 Life does neither: it leaves the field. The board carries the same muted
hint line under the field as hot-seat — _Tap a flower for Self Interaction · Drag one onto
another for Interaction between models_ — shown only while an army is attached. See
[06-two-player-hot-seat.md](./06-two-player-hot-seat.md) for the dialogs' full behaviour; solo
differs only in fielding a single seat.

On a phone, a **horizontal swipe** across the screen steps between the views in the same order —
swipe left for the next view, right for the previous — clamped at both ends. The views live in one
sliding strip, so the outgoing view physically leaves the way the gesture came from and the
incoming one arrives from the opposite edge; the header's spotlight slides along in step. Each
view keeps its own scroll position. A mostly-vertical drag scrolls instead and cancels the swipe.
The four buttons remain the accessible path; the swipe is a shortcut, never the only way.

In **hot-seat** the same screen id renders `MissionDetailTwoPlayer` — the same sliding-strip
tracker with **four** views; its Army view holds both seats at once, and its Stats view stacks
both seats' models in one column, Player 1's dark-blue panels above Player 2's dark-orange ones:

| View        | Contents                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Scoring** | Active Player panel → score panel (both seats' VP, round, Swap Player) → Results (**active seat only**) → Schemes (both seats) |
| **Stats**   | both seats' models as compact read-only panels, seat-tinted — [15-army-stats.md](./15-army-stats.md)                           |
| **Army**    | the **Battle Flowers**: one panel split into a sky and an orange half, each seat's copies as orb-and-ring flowers              |
| **Mission** | the static panels only: Description (with its rule-label popups) → Setup → Deployment Map → Quest Rules                        |

The flowers render each seat's `vitality` map and carry the same two gestures as solo — a tap for
the Self Interaction dialog, a drag for the cross-model panel. See
[06-two-player-hot-seat.md](./06-two-player-hot-seat.md).

### Return means abandon

The tracker's **← Return** does not navigate directly — it asks _"Abandon this game? All progress
will be lost."_ in solo and _"Abandon this game? Both players' progress will be lost."_ in
hot-seat, with **Keep playing** (the prominent branch, and what Escape takes) and **Abandon**.
Confirming calls `abandonGame()`, which deletes the open-game record **and** the run's saved
progress (that mission's solo record, or both seats' hot-seat record), then returns to
`mission-select`. There is deliberately no path back to the briefing from the tracker, because
leaving the tracker ends the run.

## Open game lifecycle (solo and hot-seat)

A local run is an explicit session, not "whatever progress happens to be saved for this mission".
One game can be open at a time, recorded under `oni-quest-advisor:open-game`
(`lib/data/openGame.ts`) as `{ missionId, mode }` — records written before hot-seat joined the
lifecycle carry no mode and are read as solo.

| Event                             | Effect                                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Start Game** in the briefing    | records the open game, enters the tracker                                                                                                      |
| **← Return → Abandon**            | deletes the open game _and_ the mission's progress, back to the mission list                                                                   |
| **← Return → Keep playing** / Esc | nothing changes                                                                                                                                |
| **Reload or reopen the app**      | the record is still there → the resume prompt appears                                                                                          |
| **Resume Game**                   | `resumeOpenGame(mission)` restores season, mission and progress and enters the tracker **directly** — not the briefing, that decision was made |
| **Abandon** from the prompt       | deletes the record and the progress, stays on the main menu                                                                                    |
| **Reset Game Data** on the menu   | deletes _every_ local run record and the open-game marker; armies, notices and the server-backed sessions stay                                 |

The prompt reads _"You have an open game: {mission name}. Abandoning it loses all progress."_ and
deliberately makes **Resume Game** the prominent button _and_ the Escape branch — losing a run is
never the accidental choice. It is the last of the three startup claims: an online seat resumes
first, a held tournament seat next (into its own prompt, below), and only when neither exists is the
local game offered. The solo record survives a skipped prompt and is offered on a later start.

A record pointing at a mission the bundled content no longer has is **stale**:
`findResumableGame()` drops it silently rather than offering a game that cannot render. A
progress record the phone left **half-written** reads as absent — both progress loads tolerate a
corrupt parse like every other storage wrapper — so Resume starts a fresh run instead of
throwing; the menu's Reset Game Data link is the explicit escape hatch for whatever remains.

Progress written before this feature existed has no open-game record. It is not discarded — it is
picked up when that mission is next started, so no one loses an old run to the upgrade.

Online has no open-game record: its state lives on the server and its seat resumes itself, straight
onto the `online-game` screen with no prompt — landing on whichever of that screen's five views the
fetched state names, so a reload during Army Preparation returns to the preparation step. The one
thing a reload does lose is an **in-progress cut**: it lives only in the borrowed builder, so the
seat is back to "needs a match list". A tournament seat does prompt — _"You are participating in
{name}. Abandoning it gives up your seat."_ (the organizer gets _"You are the organizer of {name}.
Abandoning it cancels the tournament and deletes it for everyone."_) — because unlike a local run,
abandoning it changes something on the server: a participant frees their seat for the next joiner,
the organizer cancels the event for every device in the lobby. **Return** is the prominent button
and the Escape branch, and enters `tournament-lobby` with the freshly fetched view; the lobby's own
**← Return** opens the same prompt, so there is no local-only way out. A tournament that was
cancelled while the app was shut is not offered — the session is dropped and a dismissible banner on
the main menu says why. See [09-tournament.md](./09-tournament.md).

## Army builder flow

- `army-faction-select` — the faction grid, the **Import Army** code input and the **Load Army**
  list. Selecting a faction → `selectArmyFaction(id)` (calls `armyBuilderStore.selectFaction`,
  then `army-builder`). A successful code import → `openImportedArmy()`, which enters the builder
  with faction and list already loaded.
- `army-builder` — **← Return** → `leaveArmyBuilder()`: calls `armyBuilderStore.leave()`
  (discarding the in-memory list; the builder is not persisted) and returns to
  `army-faction-select`, **or to `builderReturn` when another flow has borrowed the builder**.
- **Borrowed builder** — `borrowArmyBuilder(returnScreen)` hands the same screen to another flow
  after that flow has loaded a list into the store. Both exits then go back to `returnScreen`
  instead of the faction select, and `selectArmyBuilder()` clears any stale target so the normal
  entry point is unaffected. The online army-preparation step uses this to cut a Roster down to a
  match list; `ArmyBuilderView` renders its borrowed shape (← Back, no format tabs, **Accept** in
  place of Copy/Save) from the `constrained` prop.

The builder is in-memory only, so leaving it always loses the unsaved list — saves and army
codes are the persistence mechanism. A borrowed builder is the one exception worth noting: its
**Accept** reads the finished code out of the store _before_ `leaveArmyBuilder()` wipes it, and
hands that code to the borrowing flow.
See [08-army-builder.md](./08-army-builder.md).

## Tournament flow

`game-mode` → **Organize Tournament** → `tournament-setup`, a three-pane wizard on one screen id
(`selectTournament()` resets the draft first, so the wizard always opens clean):

- **Step 1** — tournament name, optional external link, organizer name, the "I am also a
  participant" tick (which reveals the Roster-army pick), the 4–32 pair stepper and the
  manual-pairing tick. **Continue** is gated on the names and a usable link.
- **Step 2** — the mission list (Add Quest popup) and the table names. **Overview**, gated on at
  least one mission, opens the last pane.
- **Step 3** — the read-only overview of everything configured, and **Create Tournament** on the
  same one-mission gate. That button opens the retention notice (the data is kept 48 hours after
  the tournament concludes, for report generation); its **Create** is the first server contact and
  lands the organizer on `tournament-lobby`.

`tournament-lobby` is the tournament's shared screen: the event's name, external link, organizer,
pairing mode, join code, missions and tables, plus one row per seat — a registered player (with
their army's name and faction, `you` on the viewer's own row) or an empty one. The organizer also
gets the **Invite Players** panel (**Share Link** copies `/tournament-join/<code>`, **QR Code**
shows it as a scannable symbol) and a **Start Tournament** button that stays disabled until the
odd-field BYE rule exists; players see the same lobby read-only. Joins reach every open lobby live
over SSE.

`/tournament-join/<code>` — the invite link or its QR code — hands the code to `tournament-join`,
where a player enters a name and picks a **Roster** army; **Join** seats them in the first free
slot and opens the lobby. A seat session is stored per device, so a reload offers to return to the
lobby (and resynchronizes it), and an already-seated device opening its own link again goes to the
lobby instead of taking a second seat.

**Return** in the wizard steps back one pane at a time keeping the draft, and leaves it from step
1, discarding it — like the army builder, the draft is in-memory only and the wizard has no
persistence and no open-game record. **Return** in the lobby is a different matter: it asks first,
and abandoning tells the server (a participant frees their seat, the organizer cancels the event).

`tournament-round` is the one screen a started event lives on through all three of its round's
phases: the progress roadmap, the round and its mission, the victory-point standing, and a table
panel whose contents follow the phase — the assignment board and **Start Round** (the organizer's
alone, gated on a complete pairing) in `setup`; locked tables with an **Enter Game** button for the
two players each table holds in `game`; greyed, scored tables with **Next Round** / **Conclude
Tournament** for the organizer in `scoring`. **Enter Game** hands the device an ordinary online
seat — the match the tournament created for that table — and moves it to `online-game`, whose
exits (the header's Return, the score screen's **Return to Tournament**) come back here. **Which
screen a device shows is driven by the event's status, not by a click** — the organizer's **Start
Tournament**, **Next Round** and **Conclude Tournament** move every participant over the change
notification, and the page only follows that status while a tournament screen is already up, so a
device that walked away to the menu — or into its match — is never pulled back into the event. The
startup prompt's **Return** lands on whichever screen the fetched status names.
`tournament-results` is where a concluded event puts every device still in it: the final standing
in medal colours, and the exits (all local). Full detail in
[09-tournament.md](./09-tournament.md).

## Online flow

`online-create` (a **local draft** — player name, mission and army — then **Open Lobby**, the
first server call) → `online-join` (invite code + player name + army → request → pending) →
`online-game`. That one screen id renders six different views, chosen by the fetched server state
rather than by any click: the lobby, the **Army Reveal** (`status active`, `phase armies`),
**Army Preparation** (`phase prep`), **Scheme Selection** (`phase setup`), the game view
(`phase reveal`/`scoring`, and only when the mission content resolves) and the statistics view
(`status finished`). Because the switch follows the state, a leader's Start Game / Continue /
Proceed / Begin Round 1 moves **every** device without a reload.
`enterOnlineGame()` moves into it; `leaveOnline()` clears `onlineJoinCode` and returns to
`main-menu`.

Army Preparation **borrows the army builder** for a seat that registered a Roster — see the
borrowed-builder note above — so the flow briefly leaves `online-game` for `army-builder` and
comes back on Accept or ← Back.

Full journey in [07-online-two-player.md](./07-online-two-player.md).

## Returning to the start

Two resets, one per menu level. `returnToMainMenu()` is the hard reset back to the front door
(`main-menu`); `returnToGameMode()` is the same reset one level down, back to the four ways to
play. Both clear `selectedSeason` and `selectedMissionId` and reset `gameMode` to `'solo'`. The
mode select's own ← Return and the army builder's exits use the former; the season select's and
`online-create`'s use the latter, because those screens were entered from the mode select.

## State on navigation

- **Local progress belongs to the open game.** Ticking a box writes
  `oni-quest-advisor:mission-progress:{missionId}` (solo) or
  `oni-quest-advisor:2p-progress:{missionId}` (hot-seat); abandoning deletes the record together
  with the `oni-quest-advisor:open-game` entry. Merely viewing the briefing writes nothing — a
  progress record only appears once the run actually mutates.
- **Hot-seat is session-scoped like solo.** Its run is an open game too: Return abandons it, a
  reload offers to resume it, and the record's `mode` sends the resume into the hot-seat tracker
  with both seats' state restored **on the seat that held the phone** — `activePlayer` is
  persisted with the record, so a resume cannot hand Player 1's hidden scheme to whoever
  refreshed. See [06-two-player-hot-seat.md](./06-two-player-hot-seat.md).
- The scheme **draft** (faction + intelligence inputs) is part of that persisted progress and
  survives a scheme delete/reset, so the player only re-presses Draw.
- Online state lives on the **server**; the seat (game code + seat + token) is in `localStorage`
  under `oni-quest-advisor:online-session`, and the page resumes it on mount.
- The army builder list is **not** persisted at all.
- The tournament draft is **not** persisted at all — leaving the wizard discards it, and
  re-entering starts from a clean sheet. Once the tournament exists, its state lives on the
  **server** and only the seat (code, role, token) is stored per device under
  `oni-quest-advisor:tournament-session`; abandoning deletes that entry _and_ tells the server,
  which is what frees the seat or cancels the event.

## One-time notices

Both are per-device, stored under `oni-quest-advisor:notice:` (`lib/data/notices.ts`):

| Notice                         | Key             | Trigger                                       | Dismissal                                                                                  |
| ------------------------------ | --------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Privacy notice (bottom banner) | `:privacy`      | first visit; `initNotices()` on layout mount  | persists permanently                                                                       |
| Online intro (modal)           | `:online-intro` | first press of "Dynamic 2 Player Online Game" | **Continue** persists and proceeds; **Back** returns to the mode select without persisting |

Both treat unavailable `localStorage` as "already seen" when reading and fail silently when
writing, so a blocked-storage browser simply shows the notice again next visit rather than
breaking.

## Open questions

- **Healing a fallen model does not cancel its fall.** Accepting at 0 Life assigns Incapacitated
  and Crouched, but the rulebook also cancels Incapacitated once the model regains Life — the app
  leaves both lit until the player toggles them off. Automatic cancellation on heal was
  deliberately not built; is it wanted?
- **Should the picked army influence anything beyond display?** Today it is a reference sheet in
  the Army view; nothing checks the list against the mission (points, faction, required units).
  The snapshot is already there if such a rule ever arrives.
- **Only one open game can exist**, and nothing enforces it — `beginGame()` simply overwrites the
  record. Unreachable by clicking today (the tracker's Return abandons before the mission list is
  reachable again), but a deep link or a "switch mission" control would need a rule.
- **Deep linking**: should a mission/season be reachable by URL? Navigation is still in-memory
  only. Solo is now partly covered — an open game is offered on the next app start — but a player
  who merely _browsed_ to a mission (briefing, never pressed Start Game) lands back on the mode
  select and must re-click through. The online flow already has a URL entry point
  (`/join/[code]`) — the same trick could serve solo.
- **Browser back**: because screens are not routes, the hardware/browser back button exits the
  app instead of going up a level. On a phone this is a real mis-tap risk. Is intercepting it
  wanted?
- **`gameMode` resets to solo** in `returnToGameMode()`, so a hot-seat player who returns to the
  main menu must re-pick their mode. Intentional, or should the last mode be remembered?
- **Season ordering** is glob/file order, not semantic — see
  [../technical-spec/02-mission-data-format.md](../technical-spec/02-mission-data-format.md).
  Invisible with one bundled season, wrong the day a second one ships.
