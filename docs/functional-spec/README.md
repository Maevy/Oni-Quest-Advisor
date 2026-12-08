# Functional Spec — Oni Quest Advisor

**What the app does from the player's perspective.** Behaviour, not implementation — for data
shapes, rendering geometry, colours and server architecture see
[../technical-spec/](../technical-spec/README.md). For the layered code architecture and the
rules each layer must follow, see the root [QWEN.md](../../QWEN.md) and the `CLAUDE.md` inside
each `src/lib/` folder.

> These specs describe the app **as built**, verified against the code at v0.16.0 plus the
> unreleased Stats view. Where the app is mid-iteration or internally inconsistent, the relevant
> document says so explicitly and lists it under **Open questions** — those sections are live
> to-do lists, not rhetorical.

## Entity glossary

### Content

- **Season** — a top-level grouping of missions (e.g. "Season 2"). Derived from the missions
  themselves; there is no season registry. Old seasons stay selectable even when outdated.
- **Mission** — belongs to exactly one season. Carries a name, lore description, setup items, a
  map, Results (scoreable objectives), optional _Important_ callouts, and quest rules prose.
  Two boolean flags — `brokenMorale` (informational) and `ceasefire` (drives the automatic
  penalty objective and forbids Round-1 scoring).
- **Results objective** — one scoreable entry: text, a VP value, and a `count` of independent
  scoreable instances. Round-scoped objectives are authored **one entry per round** sharing a
  `group`.
- **Ceasefire broken** — the automatic −4 VP penalty objective added to every ceasefire mission.
  Scoreable three times (one per breach), rendered as red penalty boxes. Never authored in JSON.
- **Important callout** — an amber rules note shown alongside Results (e.g. "round 1 cannot
  score"). Display only, never counted for VP.
- **Faction** — a player-selectable side with its own 20-card Scheme deck. Six exist; cards can
  be shared across several decks.
- **Scheme** — a secret objective card drawn from a faction's deck. Has a title, rule text, a
  number of **increments** (checkboxes) and a VP value per increment (flat, or per-box for capped
  cards). A player holds exactly one per mission.
- **Increment** — one scoreable step of a chosen Scheme. Ticking increments earns its VP.
- **Round** — 1 to 5. Tracked manually by the players in solo and hot-seat; driven by the
  server's phase engine online.

### Play state

- **Game mode** — `'solo'` or `'two-player'` (hot-seat). Decides which mission screen a click
  opens. Online play is **not** a game mode; it is a separate flow with its own screens.
- **Mission progress** (solo) — checked objective counts, the chosen Scheme, the Scheme draft
  (faction + intelligence) and the current round, persisted per mission in `localStorage`.
- **Two-player progress** (hot-seat) — a `PlayerProgress` per seat (checked objectives, scheme,
  draft, `schemeRevealed`, the seat's picked army and its vitality) plus a shared round and the
  active player, persisted under a separate key prefix.
- **Active player** (hot-seat only) — whose sheet, schemes and army are currently editable.
  Persisted with the progress record, so a reload resumes on the seat that held the phone;
  switched by the Swap Player countdown.
- **Reveal** — making a hidden Scheme visible. Permanent and one-press in hot-seat; online it is
  the seat's own **one-way act at any moment of a running round**, behind a confirmation, and a
  hidden scheme **cannot be scored at all**.
- **Total VP** — Results VP + Scheme VP, capped at 10, not floored at 0 (ceasefire penalties can
  push a party negative).
- **Open game** — a local run started from the briefing and not yet abandoned, recorded under
  `oni-quest-advisor:open-game` with its mode. Its existence is what makes the app offer to resume
  on the next launch; abandoning deletes it together with that mission's progress.
- **Game view** — one of the tabs a tracker splits into: solo has **Scoring** (the default, holding
  the score panel, Results and Schemes), **Stats**, **Army** and **Mission**; hot-seat has the same
  four, its Army view holding both seats at once. Online splits the scoring by seat
  (**P1 Scoring / P2 Scoring / Stats / Army / Mission**), each scoring pane carrying that seat's
  identity, scheme and Results. The **Stats** view is the read-only army summary — one compact
  panel per model with collapsible items, stratagems and special rules; see
  [15-army-stats.md](./15-army-stats.md).
- **Battle Flower** — one army copy drawn as its icon in a circular orb ringed by two half-rings
  of boxes: Stamina (yellow) on the left, Life (red) on the right. Lost points empty from the
  bottom end of a half; an overhealed Life repaints blue from the top end instead of growing the
  ring. Both local trackers' Army views are the flower board: hot-seat splits it into a sky and
  an orange half, one flower per row per seat; solo shows one centred column. Two gestures do all
  the work — a **tap** opens the **Self Interaction dialog** (the model alone between two _Self
  Interaction_ labels, with Assign Damage, Assign Healing, Assign / Remove Status, Assign /
  Remove Buff, Model Info and Activation Management — plus Summon Creature on a model that can
  call one and Dismiss on a creature already out), and a **drag** onto another flower opens
  the cross-model **Interaction panel** (origin left, target right, an _Interaction_ arrow, seven
  actions including Deal Stagger and Deal Stun). Damage and Healing reuse a 1–9 amount pad,
  Status a boxed picker of the fourteen orbs; a commit flies the glyph to the target and walks
  its boxes. See [06-two-player-hot-seat.md](./06-two-player-hot-seat.md).
- **Spellbook** — an in-game reference overlay on the three trackers: an emerald right-edge tab
  opens a slide-in panel listing every spell grouped by its school of magic (its spellcraft
  group). A reference, not a unit card — it shows the whole catalog, loads lazily on first press,
  and closes on a press outside or Escape. See [12-spellbook.md](./12-spellbook.md).
- **Schemebook** — the Spellbook's lilac sibling, stacked above it on the right edge: every
  scheme grouped by faction, each scheme panel framed in its faction's colour, shared cards
  repeated under every deck that holds them. Core content, so no lazy load. See
  [13-schemebook.md](./13-schemebook.md).
- **Hostile behaviour card** — the double-printed card that steers a model appearing as a
  neutral hostile: an Active side (target priority, special, Movement and Action Steps) and a
  Reactive side (Reaction Step), each a numbered list of condition/action directives. Borrowed
  by the Hostile Book, which flips between the two faces.
- **Hostile Book** — the Spellbook's amber sibling, stacked below it on the right edge: the
  hostile-behaviour cards, one per model, flipped between their printed sides; the model's icon
  opens its stats card centred over the book. Lazy on first press. See
  [14-hostile-book.md](./14-hostile-book.md).
- **Summoned creature** — a model a spell puts on the field during a game rather than one fielded
  from the list: never recruitable, and never part of an army code. Its flower hangs below the
  flower that called it and wears a lilac beam. At 0 Life it is removed rather than falling, and
  it leaves for good when its summoner goes Incapacitated or Dead — healing the summoner does not
  bring it back. Conjuration reaches creatures by Affinity element and tier, Necromancy any
  faction's Undead by tier, with the Deathweaving Fan lifting that cap. See
  [06-two-player-hot-seat.md](./06-two-player-hot-seat.md).

### Online

- **Game** — a server-side match identified by a short code (`Game#K3FQZ2`), in one of four
  statuses: `lobby`, `active`, `finished`, `closed`. Born with its mission and its leader's army
  already fixed, from the create screen's local draft.
- **Player name** — the 1–24 character name a seat is known by (the field is still called
  `nickname` in the domain and on the wire; only the labels say "Player Name").
- **Registered army** — the `PickedArmy` snapshot a seat brings to the game: name, faction, code
  and format. The server stores it and shows name, faction and a **Standard**/**Roster** tag to
  both players; the code stays with its owner.
- **Combat army** — the Standard (≤85) list a seat actually fields. A Standard registration _is_
  its combat army from the start; a Roster registration has none until its player cuts one down in
  the borrowed builder and accepts it. The opponent sees only a **combat-ready** flag.
- **Leader** — the one copy of a combat army its player assigns in private during Army
  Preparation. Any copy qualifies; only the Leader may use Stratagems. Its **M** and **INT** become
  public at Scheme selection, for the initiative roll; which copy it is never travels.
- **Seat** — one of the two player slots, authenticated by a token whose hash only the server
  stores. A seat's view of the game is filtered: the opponent's unrevealed Scheme never reaches
  it.
- **Game leader** — the player who created the game. Alone may advance phases, finish and close it.
  Not to be confused with a seat's **Leader** below.
- **Ready** — a seat's lobby readiness, toggled by its own player and public to both, because the
  leader's Start Game is gated on it.
- **Phase** — within an active game: `armies` (both rosters flip open) → `prep` (cut the armies and
  name Leaders) → `setup` (choose Schemes) → `playing`, which is every round at once: a round has
  no sub-phase, and revealing a scheme is a one-way act available at any moment of it. The
  preparation steps are phases rather than statuses so the retention buckets, which key on status,
  keep applying.
- **Army reveal** — the rulebook's faction and roster reveal as one step: from the moment the game
  is running, a Roster registration's contents are browsable by both players. A Standard
  registration's are not, because for it the registered list is the match list.
- **Round snapshot** — each player's cumulative VP recorded at every round end; feeds the
  statistics table.

### Army builder

- **Army** — an in-memory list built for one faction under a format's point cap. Not persisted
  except as a code or a save.
- **Format** — `standard` (85 points, per-model upgrades) or `roster` (the UI's **Roster**, 125
  points, upgrades become a shared equipment pool instead). The roster format's id used to be
  `tournament`; codes and saves carrying the old value still read as roster.
- **Army entry** — **one copy** of a unit. Every copy is its own entry with its own id, so a
  single copy can be mounted, upgraded or removed independently.
- **Upgrade slot** — a per-copy budget for upgrades: 1 + the unit's Resourceful level + its Pouch
  count.
- **Mount** — a rider unit may be mounted; the mount adds its cost, overrides stats and **changes
  the model's size**, which can invalidate a size-capped upgrade.
- **Army code** — a short share string encoding an entire list, fingerprinted against the content
  catalog so a code built on a different roster is rejected rather than mis-decoded.
- **Saved army** — a named army code in `localStorage`, listed and loadable from the faction
  select.
- **Cut** — a Standard (≤85) list built out of a Roster one, restricted to the copies, mounts and
  equipment the roster actually held. Produced in the **borrowed builder**: the army builder
  opened by another flow, with an **Accept** instead of Save/Copy and exits that return to the
  borrower rather than the main menu.

### Tournament

- **Tournament** — an event run by a Tournament Organizer: a named field of players paired round
  by round at tables, concluding with a victor. Under construction; everything through the
  conclusion screen exists — the configuration wizard, the lobby and joining, table assignment,
  the round's matches, scoring and the final standing — and only the report does not. See
  [09-tournament.md](./09-tournament.md).
- **Tournament Organizer (TO)** — creates, configures, pairs and concludes a tournament and
  overwatches its tables. May also take one of the seats.
- **Field** — the tournament's participant count: an even number from 4 to 32, one seat per
  pairing slot. A playing TO holds one of those seats rather than adding to them.
- **Pairing mode** — automatic (a Swiss system pairs each round; **not built yet**) or manual (the
  TO assigns each round's tables by hand, which is what exists today).
- **Round** — one pass through the field: its number, the mission it plays (mission _n_ of the
  configured list), the table assignments and the victory-point standing, which is **cumulative
  across rounds**. Round 1 opens when the TO starts the event.
- **BYE** — the imaginary player an odd registered field adds so that every table can still be
  paired. It is an occupant the TO assigns like any player, and whoever it lands with sits that
  round out and takes it as a win worth a fixed **5 VP**.
- **Occupant** — what a table holds in the round being prepared: a registered player's seat, or
  the BYE. At most two per table, and no table may hold one alone.
- **Round phase** — `setup` (tables are being assigned), `game` (the matches are played, tables
  locked) or `scoring` (results become victory points). Server state, so every device agrees.
- **Roadmap** — the event's progress as a line of glowing steps: three phases per round, then the
  conclusion. Derived from the round and phase, never stored.
- **Seat session** — the per-device record (code, role, token) a created or joined tournament
  leaves behind, and the reason a reload offers to return to the lobby. Abandoning deletes it _and_
  tells the server: a participant frees their seat for the next joiner, the TO cancels the event
  for everyone.

## Screen map

```
main-menu ──┬── Army Builder ───────▶ army-faction-select ▶ army-builder
            ├── Rulebook ───────────▶ rulebook (index and reader, generated from the v1.6 PDF)
            └── Start a Game ───────▶ game-mode ─┬─ 1 Player Match Tracker ─────▶ season-select ▶ mission-select ▶ mission-briefing ▶ mission-detail
                                                 ├─ 2 Player Hot Seat Tracker ──▶ season-select ▶ mission-select ▶ mission-briefing ▶ mission-detail
                                                 ├─ Dynamic 2 Player Online Game ▶ [intro notice] ▶ online-create ▶ online-join ▶ online-game
                                                 └─ Organize Tournament ────────▶ tournament-setup (wizard) ▶ tournament-lobby ▶ tournament-round ▶ tournament-results
                                                                                   (a round's tables open their matches in online-game)
```

`/join/[code]` is the online invite-link entry point and `/tournament-join/[code]` the tournament
one; each hands its code to navigation and continues in the single-page flow on `/`.

The solo `mission-detail` is itself a **four-view screen** — **Scoring** (the default), **Stats**,
**Army** and **Mission** — behind a sticky tab bar, and is entered either by pressing Start Game or
by resuming an **open game** at app start. Full detail, including the open-game lifecycle and what
each transition clears, in [01-navigation-flow.md](./01-navigation-flow.md).

## Documents

1. [01-navigation-flow.md](./01-navigation-flow.md) — the screen map, every transition, the solo
   open-game lifecycle (start / abandon / resume), state on navigation, one-time notices.
2. [02-mission-detail-static-panels.md](./02-mission-detail-static-panels.md) — Description (incl.
   the rule-label popups), Setup, Deployment Map, Quest Rules; panel order per screen;
   collapsibility.
3. [03-results-panel.md](./03-results-panel.md) — objectives, boxes vs checkboxes, round-scoped
   groups, the ceasefire penalty, Important callouts, total VP, per-mode editability, persistence
   and reset.
4. [04-schemes-panel.md](./04-schemes-panel.md) — faction/intelligence/draw/select/track, the draw
   brackets, hidden vs revealed in each mode.
5. [05-score-and-round-controls.md](./05-score-and-round-controls.md) — where the running score,
   round stepper and reset live: an inline panel at the top of each local tracker's Scoring view
   (hot-seat's adds the Active Player line and the swap), and nothing at all in online.
6. [06-two-player-hot-seat.md](./06-two-player-hot-seat.md) — one device, two secrets: state
   model, seat colours, the Battle Flowers army view, the swap countdown, and how it differs from
   online.
7. [07-online-two-player.md](./07-online-two-player.md) — the online player journey: create,
   invite, join, setup, rounds and phases, finish and statistics, reconnection, closing.
8. [08-army-builder.md](./08-army-builder.md) — faction select, the builder, unit cards, mounts,
   upgrades, the Roster equipment pool, army codes and saved armies.
9. [09-tournament.md](./09-tournament.md) — the Tournament Organizer's event: configuration
   wizard, creation, the lobby and joining, table assignment, the round's matches, scoring, the
   megaphone, the conclusion and the client-side PDF report (all built). Under construction; grows
   step by step.
10. [10-discord-bot.md](./10-discord-bot.md) — Chiyo-Bot: an army code pasted into Discord answers
    with a card and a deep link into the builder. **Live in production** — the sheet, the
    interactions endpoint, the card and `?army=<code>` are in, and `/chiyo army` answers on the
    production endpoint. The image is still undecided.
11. [11-guildhall-export.md](./11-guildhall-export.md) — exporting a list as a file Freecompany's
    own Guildhall builder can import, and why it has to be a file rather than a link. Released in
    v0.12.0; every granted rule is written, and six of eight ground-truth exports reproduce
    byte-for-byte. v0.12.1 fixed the Imported Casting Amplifier, the one upgrade that refused to
    export at all.
12. [12-spellbook.md](./12-spellbook.md) — the in-game Spellbook: the emerald right-edge tab on
    every tracker, the slide-in panel of all spells grouped by school of magic, its lazy catalog
    load and its close paths. Shipped in v0.15.0.
13. [13-schemebook.md](./13-schemebook.md) — the Schemebook: the lilac tab above the Spellbook,
    all schemes grouped by faction in faction-coloured panels, the Monster Factions hue ruling
    and the shared-card repetition. Shipped in v0.15.0.
14. [14-hostile-book.md](./14-hostile-book.md) — the Hostile Book: the amber tab below the
    Spellbook, the double-printed hostile-behaviour cards with their 3D flip, the model's stats
    card behind its icon, and the live rules links in the directives. Shipped in v0.16.0.
15. [15-army-stats.md](./15-army-stats.md) — the Stats view: the read-only army summary in every
    tracker's slider, one compact seat-tinted panel per model with collapsible items, stratagems
    and special rules. Built, unreleased.

## Open questions

Each document ends with its own **Open questions** section — keep them updated as decisions get
made, and treat them as the backlog of behavioural gaps. The cross-cutting ones:

- **The picked army is display-only.** The Army views are reference sheets; nothing validates a
  list against the mission (points, faction, required units). Whether it ever should is an open
  question in [01-navigation-flow.md](./01-navigation-flow.md).
