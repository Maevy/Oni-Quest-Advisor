# Visual Theme

The app is used **on a phone screen during a game session**, so every rule here is
subordinate to two things: legibility in variable lighting (a table, a hall, outdoors) and
touch targets that work with cold hands. Layouts are mobile-first; desktop is a wide phone.

Tooling: Tailwind CSS 4 via `@tailwindcss/vite` plus the `@tailwindcss/forms` plugin. Prettier
sorts utility classes automatically against `src/routes/layout.css` — run `npm run format`
rather than hand-ordering classes. There is no design-token layer; the palette _is_ the
Tailwind `slate`/`sky` scale, so consistency comes from reusing the recipes below.

## Palette

Dark, cold, blueish — not neutral black. `body` is `bg-slate-950 text-slate-100`
(`layout.css`, `@layer base`).

The fixed background is the campaign key art (`assets/Background2.jpg` — swapped in on
2026-11-10 to promote the new campaign, replacing the snowy-mountain
`OniQuestAdvisorBackgroundv3.jpg`, which stays in `assets/` unreferenced), rendered by
`+layout.svelte` as a `fixed inset-0 -z-10 bg-cover bg-center` layer under a **horizontal
gradient scrim** — `rgba(2,6,23,0.95)` at both edges falling to `0.15` across the middle 25–75%.
The scrim is what keeps text legible over artwork; do not put content on top of it without a
panel. The campaign art is markedly brighter in the centre than the art the scrim was tuned
against, and a phone's `bg-cover` crop of a landscape image shows exactly that centre — so bare
text in the middle band ("Select Game Mode", "Choose a Season to begin.") carries less contrast
than it did; anything on a panel is unaffected.

Surface scale (all translucent, all with `backdrop-blur`):

| Role                                 | Recipe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel                                | `rounded-2xl border border-slate-700/50 bg-slate-800/40 p-4 backdrop-blur`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Panel, dark tone (`tone="dark"`)     | same shape with `bg-slate-900/80` — for a panel whose content is thin and low-contrast over the key art (the tournament roadmap grey dots), where readability beats the glass                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Dialog                               | `rounded-2xl border border-slate-700/50 bg-slate-800/80 p-5 backdrop-blur`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Raised popup (unit/upgrade detail)   | `rounded-2xl border-2 bg-slate-900/95 p-4 shadow-xl`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Segmented tab switcher               | container `overflow-hidden rounded-xl border border-slate-600/60 bg-slate-900/60`; tab `px-3 py-2 text-sm font-semibold`, active `bg-sky-500/20 text-sky-100`, inactive `text-slate-400`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| View switcher with sliding spotlight | container `relative grid grid-cols-{n} rounded-xl border border-slate-600/60 bg-slate-900/60 p-0.5` (`n` = 4 solo and hot-seat, 5 online); overlay `absolute inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/n)] rounded-lg bg-sky-500/25 ring-1 ring-sky-300/70 shadow-[0_0_18px_rgba(56,189,248,0.45)] transition-transform duration-300`, translated `activeIndex x 100%`; buttons above it, `relative z-10 px-1.5 py-2 text-xs font-semibold sm:px-2 sm:text-sm` (both local trackers, so four labels fit a phone); online drops to `px-1 text-[11px] whitespace-nowrap` and hides its ` Scoring` suffix below 420 px, where five cells leave ~56 px each; active `text-sky-100`, inactive `text-slate-400` |
| Map frame                            | `rounded-xs border border-slate-700/20 bg-slate-950/70`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Panel headings, where a panel has one, are `text-sm font-semibold tracking-wide uppercase` in
`text-sky-300` by default — `Panel` takes a `titleClass` for the exceptions. `title` is optional:
the score panels omit it, because a centred hero VP number is self-evident and a heading above it
was noise. A panel that belongs to one hot-seat seat takes that seat's accent instead of sky, so
**Player 2 Army** reads orange and **Player 1 Army** sky. `Panel` also takes `tone="dark"` for the
rare panel whose content needs more contrast than the frosted glass gives — the tournament
roadmap, whose thin grey dots sat on the busiest part of the key art; its title is centred through
`titleClass`, and the strip inside is centred too.

The one deliberate exception to "soft rounded edges": the map frame uses `rounded-xs` (2 px)
so the 36″ board reads as a hard-edged playing surface, and its border is dropped to `/20` so
the frame does not compete with zone colours.

### The muted text scale

Readable text never sits below `slate-300`. Body copy and captions are `text-slate-200`, primary
and list text `text-slate-100`, and the dimmest readable role — italic "nothing here yet" states —
`text-slate-300`. Placeholders are `placeholder:text-slate-400`.

The reason is the background: the scrim over the key art falls to 15% opacity across the middle of
the screen, so any text placed outside a panel sits on **photograph**, and grey body text on a
bright burst of artwork was the app's most common legibility complaint. Raising the muted end of
the scale by two steps fixed it without touching the frosted-glass surfaces.

`slate-400` and `slate-500` therefore survive only as **state** colours, never as body text:
inactive segments of the tab and view switchers, off-state status glyphs (`fill-slate-500`), the
locked/none round chip, the lobby's "Not ready" chip, and disabled buttons. Where dimness _is_ the
meaning, it stays.

## Buttons

Outlined, never solid-bright: a coloured `border-2` at `/50` over a near-black fill, with the
label in that hue's `-100`. The fill tints toward the hue on hover/active.

```
rounded-xl border-2 border-{hue}-500/50 bg-slate-900/60 px-8 py-3 text-lg font-medium
text-{hue}-100 backdrop-blur transition
enabled:hover:bg-{hue}-500/10 enabled:active:bg-{hue}-500/20
disabled:cursor-not-allowed disabled:border-slate-600/30 disabled:text-slate-600
```

Hue carries meaning — keep it consistent:

| Hue       | Meaning                                | Examples                                                                |
| --------- | -------------------------------------- | ----------------------------------------------------------------------- |
| `sky`     | Neutral primary / navigation           | Select Mission, Import Army, mission grid tiles, Return on most screens |
| `emerald` | Go / confirm / positive                | Start Game, Save, "Yes" confirms                                        |
| `red`     | Destructive, or leave-and-lose-context | Close Game, Delete ✕, "No" cancels, the briefing's ← Return             |
| `orange`  | Randomness, and Player 2               | Random mission, upgrade/Schemes accents                                 |
| `violet`  | The hot-seat swap mechanic             | Swap Player                                                             |

Four inverted (solid-fill) exceptions exist on purpose, places where a _filled_ button must
be unmissable: the army builder's panel **flip tabs** (`bg-sky-300` with a bold `text-slate-950`
glyph — inverted after players missed the translucent version), the briefing's red
`bg-red-500` **← Return**, and the trackers' two reference-book tabs, both rotated −90°: the
**Spellbook** (`bg-emerald-400`, dark `text-emerald-950`) and, stacked 12 px above it, the
**Schemebook** (`bg-violet-300`, black `text-slate-950`). Emerald and lilac here mark references,
not confirms; see [../functional-spec/12-spellbook.md](../functional-spec/12-spellbook.md) and
[../functional-spec/13-schemebook.md](../functional-spec/13-schemebook.md).

Small square icon buttons (steppers, round ±, dialog close) are
`h-9 w-9 rounded-lg border border-slate-600/60 bg-slate-800/80`, disabled at `opacity-30`.
`VitalityMarker.svelte` is the single source of the heart and orb glyphs — the read-only roster
rows (army builder, roster browse) render their tracks through it, including the depleted and
overheal states. The trackers' vitality editing moved to the flower dialogs, whose round −1/+1
buttons reuse the same `h-11 w-11 rounded-full` circular shape.

**Touch targets: ≥ 36 px.** The compact unit stepper was deliberately shrunk 40 → 36 px to
free ~75 px of row width for the unit name on phones; that is the floor, not a target.

### Status glyphs

`StatusGlyph.svelte` owns the fifteen State markers of the read-only Army rows, the Battle
Flower's States band and the boxed State picker's orbs — hand-drawn 24×24 SVG, like every
other glyph in the app. Off, all of them read `slate-500`; on, each State owns a colour. Inner
cut-outs (skull eyes, poison numbers, the snail's spiral) are `slate-900`, so they read on any
fill, grey included.

| Status                      | Glyph                   | Colour when on |
| --------------------------- | ----------------------- | -------------- |
| Bleeding                    | blood drop              | `red-500`      |
| Blinded                     | dashed eye              | `yellow-400`   |
| Confused                    | stars above a head      | `orange-400`   |
| Crippled                    | broken bone             | `orange-400`   |
| Crouched                    | down arrow              | `purple-300`   |
| Dead                        | skull                   | `red-500`      |
| Flying                      | angel wing              | `cyan-400`     |
| Fatigued                    | hunched stickman        | `orange-400`   |
| Immobilized                 | slashed boot            | `purple-300`   |
| Incapacitated               | head with X eyes        | `yellow-400`   |
| Panicked                    | three exclamation marks | `orange-400`   |
| Weak Poison / Strong Poison | numbered drop (1 / 2)   | `emerald-500`  |
| Slowed                      | snail                   | `purple-300`   |
| Weakened                    | shield split in half    | `slate-200`    |

## Accent systems

### Player accents (two-player modes)

Player 1 keeps the standard sky-blue accent. Player 2 is orange throughout. The pair lives in one
place — `components/playerAccent.ts` (`SEAT_ACCENTS`, `PLAYER_SEATS`) — as literal class strings
per hue: the bright text, the micro-label colour, the panel border, the outlined pick-button
recipe and the interactive army row's hover glow. Everything that shows a seat reads from it, so
the briefing's **Pick P1/P2 Army** buttons, the **Player 1/2 Army** panel headings, the Active
Player line, the two VP blocks and the army rows all agree. Solo is not a seat but is Player 1's
blue, so single-player screens hand the helpers `'sky'`.

### Round accents

`components/roundAccent.ts` owns the green → red ramp as the game closes on round 5. Shared by
the score panels' round steppers, the Results panels' per-round rows and the `ObjectiveRoundChip`
labels, so a round always reads the same colour everywhere.

| Round         | Border               | Text               | Row background      |
| ------------- | -------------------- | ------------------ | ------------------- |
| 1             | `border-emerald-500` | `text-emerald-300` | `bg-emerald-500/10` |
| 2             | `border-lime-500`    | `text-lime-300`    | `bg-lime-500/10`    |
| 3             | `border-amber-400`   | `text-amber-300`   | `bg-amber-400/10`   |
| 4             | `border-orange-500`  | `text-orange-300`  | `bg-orange-500/10`  |
| 5             | `border-red-500`     | `text-red-300`     | `bg-red-500/10`     |
| locked / none | `border-slate-600`   | `text-slate-400`   | `bg-slate-500/10`   |

Row backgrounds sit at `/10` — faint enough not to compete with the objective text. The map is
a plain object of **literal class strings**: Tailwind only sees whole class names at build time,
so these must never be constructed by string interpolation.

### Penalty vs score

`IncrementBoxes` takes a `tone` prop, `'score' | 'penalty'`. Score boxes are sky-blue with a ✓;
penalty boxes are red. Used for the "Ceasefire broken" objective (−4 VP per breach) so a
negative-value row does not render as a positive achievement.

### The neon border

`.neon-border` (`layout.css`, `@layer components`) is a conic-gradient beam masked to the border
ring with a soft `drop-shadow`, sweeping once per `3.2s linear infinite` via the registered
`--neon-angle` custom property, plus a resting `box-shadow` halo so the button still reads as lit
between passes. It is `pointer-events: none` and **disabled under `prefers-reduced-motion:
reduce`**. **No menu button carries it any more**: the mode select's Solo button (then labelled
_Solo Quest Tracker_) was the last one, and the beam was dropped when the menu became two levels
in the November 2026 overhaul — a treatment that marks "this is new" had nothing left to announce.
The Online button had carried it in emerald before that, and lost it once online play wasn't new
either. Its remaining users are mechanics and the loader, not entry points: the hot-seat **Swap
Player** button, the summon ring on a Battle Flower, and the [boot screen](#the-boot-screen) ring.
Reserve it for one entry point at a time when something new arrives; if everything glows, nothing
does.

The beam's three colours are custom properties (`--neon-beam`, `--neon-beam-bright`,
`--neon-glow`) plus a resting `box-shadow`, so a second accent is a four-line modifier declared
_after_ `.neon-border`: `.neon-violet` re-colours the beam for the hot-seat **Swap Player**
button, whose violet is the swap mechanic's hue and belongs to neither seat. A modifier can change
the geometry and tempo rather than the hue — `.neon-boot` thickens the ring and re-times the sweep
— because at equal specificity the later declaration wins whichever properties it names.

## The boot screen

`BootScreen.svelte` covers the one gap code cannot close: the entry menu is server-rendered, so its
markup is in the first HTML, but the ~880 KB key art behind it, the ~237 KB logo and the spinner
portrait are not.
On mobile data the player otherwise watches a bare dark backdrop and then the artwork snap in.

It works because **SSR ships it**. `+layout.svelte` holds `booting = $state(true)`, so the overlay
is in the server response and paints before a single client script runs — no hand-written markup in
`app.html`, and SvelteKit inlines the stylesheet next to it, so the beam is styled at first paint
too. Its backdrop is `bg-slate-950/95 backdrop-blur-sm` at `z-[100]`, above the privacy notice's
`z-50`: that banner is a decision to make once the app has arrived, not while it is arriving.

The gate, the minimum hold and the hard cap all live in `components/bootScreen.ts`:

| Rule         | Value                                         | Why                                                                                                                                              |
| ------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| waits for    | the three first-screen images + `window.load` | hydration is implied — `onMount` cannot run before it. Everything else in the app is fetched on demand behind its own screen                     |
| minimum hold | `BOOT_MIN_MS` 700                             | on a warm cache the art is already there, and an overlay that appears and vanishes inside 200 ms reads as a glitch rather than a transition      |
| hard cap     | `BOOT_CAP_MS` 6000                            | one stalled request must never leave a player staring at a spinner over a working app                                                            |
| fade         | `BOOT_FADE_MS` 500                            | the darkening fades out, then the overlay unmounts — the duration is bound to the constant inline so the CSS and the JS timer cannot drift apart |

Two details worth keeping. A **failed image resolves rather than rejects**
(`image.decode().then(noop, noop)`) — the cap would release the overlay eventually, but only after
six seconds of spinner over an asset the app can live without. And `waitForWindowLoad()` resolves
at once when `document.readyState` is already `complete`, because hydration can finish after `load`
has fired.

Under `prefers-reduced-motion` the boot ring is the **one** animation in the app that does not
simply stop: a loader that stops moving reads as a hung app. It swaps the sweep for a 1.8 s opacity
breath (`.neon-boot::after`, declared after the blanket `animation: none` so it wins).

## The logo card

The app logo (`assets/OniQuestAdvisorLogo.webp`, swapped in 2026-12-09) is two oni portraits
flanking the ONI QUEST ADVISOR wordmark. Seven rulings in one day: the print-look paper card was
ruled out (the first source's compression dither read as grain at phone width); the
white-on-alpha inversion that replaced it was ruled out in turn (the maintainer wants the mark
**as drawn**, fills included); the monochrome clean export (`freshversion.png`) shipped as-is
until the maintainer's **coloured** export (`logo_v3.png`, 2.0 MB) replaced it — the portraits
in colour read better on the dark theme. The shipped asset is that export **as-is**: coloured
portraits and a white crackle wordmark in black ink, true transparency only around the mark, a
decal on the glass. `scripts/processLogo.mjs --as-is --webp` re-encodes it through headless
Edge's canvas (the only image encoder on this machine): as-is RGBA carries entropy in all four
channels and PNG barely shrinks it (1.61 MB for the monochrome), WebP q0.92 takes the coloured
one to **237 KB** at full 1344 px, alpha included. The script's default mode still composites on white
and inverts (`alpha = 255 - luminance`, white line art on true alpha) for a future variant, and
its box-blur radius stays for dithered sources. The fifth ruling retired the box itself: the
panel's visible border read as friction around the finished mark, so `LogoCard.svelte` mounts it
on `.logo-pool` (layout.css) — a borderless `radial-gradient(ellipse closest-side, …)` dark pool
that fades to transparent before any edge, and deliberately no backdrop-filter, whose blur
boundary would be a hard rectangle even when the background fades. The glow is the old text
title's sky hue deepened to sky-700 (`drop-shadow-[0_0_18px_rgba(3,105,161,0.6)]`): at sky-400 the
halo was bright enough to compete with the key art instead of separating the mark from it. The
card
is the column's full width (`max-w-xl`), so the logo glides 1:1 with the viewport below the cap
and stays flat above it; the app name rides an `sr-only` `h1` inside the card. It replaced the
Chiohime / title / Rasetsu lockup on the main menu; on season select, online create and online
join the legacy lockup was removed outright (seventh ruling) and the top bar's title names the
screen. `Rasetsu.png` stays in `assets/` unreferenced and Chiohime survives as the boot spinner,
so the
swap is revertible. Judge the art at **device pixel ratio 2+**: at DPR 1 the ~324 px column
undersamples the 1344 px source 4x and speckles in a way no phone shows.

## The cave frame

`CaveFrame.svelte` puts the app inside a candlelit cave: four transparent-background vignettes —
stalactites with a hanging lantern and a moon charm on top, candlelit rock ledges with a chalice
and a skull below — fixed to the four screen corners. It is decoration and takes no input:
`pointer-events: none`, `aria-hidden`, above the UI (including the sticky bar's `z-30`) and below
dialogs (`z-50`) and the boot screen (`z-[100]`). **The frame mounts once, from `+layout.svelte`**,
gated to the three screens that live in the cave — `main-menu`, `army-faction-select` and
`army-builder` — because a per-screen frame would re-run its arrival fade on every swap and skip
it entirely on a warm cache, where the images are already complete and the `onMount` check fires
before the first paint. One mount also means the rock stays lit while the menu hands over to the
builder: it is the same room, so the camera walks in rather than the cave being rebuilt.

**The frame has two depths.** On the main menu it rides at `z-40`, over the content — the menu is a
centred column the corners never reach, so the rock frames it. The army builder's two screens are
wall-to-wall frosted panels, so there a `behind` prop drops the corners to `z-index: -1`: below
every in-flow panel and below the sticky bar, still above the `-z-10` key art, and the panels' own
`backdrop-blur` picks the frame up, so the cave reads as candlelit texture behind the glass instead
of vanishing. That only holds while no ancestor of the corners creates a stacking context — the
layout renders the frame as a direct child for exactly that reason, and the builder harness walks
the ancestor chain asserting none of them does. The swap between the two depths lands on the screen
change itself, at the one moment when neither the outgoing nor the incoming content is on screen.

**One exit fades the frame out.** `navigationStore.leaveMainMenu(destination, select)` stamps the
screen the menu's 200 ms fade is heading for, so the layout can keep the frame lit on the walk into
the builder and fade it with the menu on the one exit that leaves the cave — Start a Game. The fade
is `.cave-frame-leaving .cave-corner` at 200 ms rather than the 400 ms arrival, so the rock is gone
by the time the swap unmounts it instead of being cut off half-faded.

The responsive story is one width clamp in layout.css's `.cave-corner`: `clamp(170px, 24vw, 340px)`.
The corners shrink with the viewport down to a 170 px floor, and once the viewport cannot hold two
floors plus a 20 px breathing gap — 360 px wide, or 527 px tall at the art's 680:1014 aspect — a
media query fades the whole frame out rather than let opposite corners collide, and fades it back
when the room returns. The same 400 ms opacity transition carries the arrival: the images start at
opacity 0 and `.cave-frame-arrived` lifts them together once the last of the four has decoded (an
`onMount` complete-check covers caches warm enough to finish before hydration), so the frame fades
in as one gesture instead of popping in piece by piece. It is deliberately **not** in the boot
gate: the boot screen covers the menu's own art, and the frame arriving a beat later is exactly
what its fade is for.

The art ships as four 680×1014 WebP, ~180 KB together, against the producer's 848×1264 PNGs at
2.9 MB. This machine has no WebP _encoder_ — the Store's WebP extension decodes only, WIC answers
`WINCODEC_ERR_COMPONENTNOTFOUND` (`0x88982F50`) on encode — so the re-encode runs in headless Edge:
canvas downscale plus `canvas.toBlob('image/webp')`, in the throwaway
`~/.qwen/tmp/oni-verify/make-cave-webp.mjs`. The sources stay in `data-import/newImages/`.

The flames carry their own light. `.cave-glow` pins a soft radial blob over every flame in the art
— the lantern, the eight candles on the chalice ledge and the five on the skull ledge; the moon
charm carries none — positioned in percent of the corner box so it tracks the clamp, and
`mix-blend-mode: screen` so it brightens the rock rather than paint over it. The flicker
(`@keyframes candle-flicker`) is opacity plus a touch of `scale`, and each glow carries its own
duration and a negative delay from the component's corner data, because candles that pulse in
unison read as a fault, not as fire. Under `prefers-reduced-motion` the glow gives up the flicker
but keeps a steady 0.85 light — a flame that vanished entirely would read as the art losing its
candles — and that override is declared **after** the base `.cave-glow` rule, since at equal
specificity the later declaration wins and an earlier one silently loses the animation back.

## The top bar

`ScreenHeader.svelte` is the one bar **every screen with somewhere to go back to** shares: the
mode select, the season and mission selects, the mission briefing in both local modes, both local
trackers, the army builder's two screens, all eight online screens and all five tournament ones.
Only the **main menu** has no bar — it is the root, so it passes no `onBack` and there is nothing
to return from.
Chrome: `sticky top-0 z-30` over a
`border-b border-slate-700/40 bg-slate-950/80 backdrop-blur` strip, its row centred in the same
`max-w-xl px-4` column as the page body — unless the screen passes `wide`, which only the army
builder does: its panels are the one full-bleed body in the app, so there the row spans the same
width as the body and Return lines up with the panel edge instead of floating in the middle of
the screen. Left: the red inverted **← Return** — the one filled
navigation button, the treatment the briefing established, and `shrink-0 whitespace-nowrap`
because a wide right side used to squeeze it until "← Return" wrapped onto two lines and silently
grew every header by 13 px. Middle: an optional `title`, rendered
as the page's `h1` (the mission select's season name; screens that title themselves below, like
the season select's logo card, pass none). Right: an `actions` snippet — plain outlined buttons
on the selects and briefing, a tracker's spotlight view switcher, the builder's Standard/Roster
tabs, Close Game on a live online screen — then a `trailing` slot kept apart from `actions`
because whatever sits there must never be squeezed or wrapped, and the tournament megaphone at
the very end of the bar.

Sticky is a harmless no-op on the four full-height screens (`ArmyBuilderView`, `MissionDetail`,
`MissionDetailTwoPlayer`, `OnlineTracker`), whose layout pins the bar already,
and is what keeps Return in reach while a long mission list scrolls. The row carries `min-h-16` so
the bar is the same height on every screen: without it the height follows the tallest control, and
a lone border-less Return sits 6 px lower than the tracker's bordered switcher. The min-height has
to clear that control _plus_ the row's `py-2.5`, because `border-box` measures it on the padded
box — an earlier `min-h-11` silently did nothing for exactly that reason. It is a **minimum**, and
the actions container wraps (`flex-wrap justify-end`) for the screens whose right side does
not fit one row on a phone: the hot-seat briefing (Return + two army picks + Start Game) and any
tracker (Return + a view switcher, plus the megaphone online). A wrapped bar simply grows taller.

Nothing hand-rolls a back button any more. The online screens' and the army builder's ad-hoc bars
moved onto this one, each keeping its screen-specific control in `actions`, so a screen's identity
now lives in a banner or a panel title below the bar rather than in a second chrome of its own.

## Overlays, stacking and the backdrop-filter trap

| Layer                           | z-index   |
| ------------------------------- | --------- |
| Boot screen                     | `z-[100]` |
| Version pill (`SiteInfo`)       | `z-[45]`  |
| Dialogs and rule popups         | `z-50`    |
| Book panels and backdrops       | `z-50`    |
| Cave frame, main menu           | `z-40`    |
| Book edge tabs, trackers        | `z-40`    |
| Cave frame, army builder        | `z-[-1]`  |
| Sticky top bar (`ScreenHeader`) | `z-30`    |
| Site info button (`SiteInfo`)   | `z-[70]`  |

Backdrop is `bg-slate-950/70 backdrop-blur-sm` for informational popups (rule callouts, the unit
card, the upgrade picker and its detail view) and the heavier `bg-slate-950/90` for dialogs that
gate a decision (Save Army, Load Army, Confirm). Every dialog closes on outside click **and**
`Escape`.

**`Escape` runs through one shared stack**, `components/escapeKey.ts`. Each open overlay
registers a handler from an `$effect`; a single window listener dispatches to the **topmost** one
only, so nested overlays — Load Army over the builder plus its delete confirmation, a unit card
plus its rules popups — close exactly one layer per keypress. Binding `onkeydown` to the backdrop
`div` instead does not work: that div is not focusable, so the handler only fires while focus
happens to sit inside the overlay. That is how Escape came to do nothing in the army dialogs.

Outside-click is detected with `event.target === event.currentTarget` on the backdrop, **not**
with `stopPropagation` on the card — a click handler on a `role="dialog"` div trips
`a11y_click_events_have_key_events`.

**The trap:** a `fixed inset-0` overlay must render **above every transformed or
backdrop-filtered ancestor**, because either makes that ancestor the containing block for the
overlay's fixed descendants. Inside a `Panel` the overlay covers only that panel; inside a
tracker's sliding strip — which carries a `translateX` for the view slide — the backdrop still
dims the whole screen while the centred card lands off-screen, which reads as "clicking the label
only darkens the page". Both happened for real: extracting the Broken Morale / Ceasefire labels
first moved their popup inside a `Panel`, and the three-view strip later re-trapped it. Hence the
split pattern — trigger component (`RuleLabels`, emits `onOpenRule`) + overlay component
(`RuleCalloutDialog`) rendered at the **screen root**, with the screen holding the open state, the
same place the army popups live. See `src/lib/components/CLAUDE.md`.

The **segmented tab switcher** (army format tabs, saved-army filter) is a single monolithic pill
whose active segment tints. The trackers' **view switcher** is deliberately different: equal
buttons in a `grid-cols-{n}` — three in solo, four in hot-seat — with a glowing **spotlight** — a
one-cell-wide overlay carrying a sky fill, ring and drop-shadow — that _slides_ under the active
button via `transition-transform`, so pressing another view moves the light rather than
repainting a background. Both mark the active tab with `aria-pressed`; the spotlight adds
`motion-reduce:transition-none`.

> The grid is load-bearing: an earlier `flex` version gave the buttons unequal widths, because
> `flex-1` floors each item at its label's content width, and the spotlight's cell math then no
> longer matched any button. `grid-cols-{n}` makes the cells equal by definition, and the
> spotlight's width is `calc((100% - 0.25rem)/n)` to match.

**Swiping between views** reuses the army builder's gesture contract on the tracker root:
`touch-pan-y`, a ≥ 50 px mostly-horizontal pointer move, and `pointercancel` (the browser taking
over for scrolling) cancels it. It listens to **touch and pen pointers only**. A mouse drag is a
text selection on desktop, and letting it double as a swipe makes the browser cancel the gesture
and swallow the click mid-drag — precisely how the first implementation broke. The swipe surface
carries no ARIA role on purpose (an explicit `svelte-ignore` says why): the three labelled buttons
are the accessible control, the gesture is a redundant shortcut.

`touch-pan-y` must sit on the **scrolling panes**, not only on the root. A scroll container with
the default `touch-action: auto` makes Chromium reserve horizontal gestures for itself and fire
`pointercancel`, which silently kills the swipe — the first strip implementation failed exactly
this way until the panes got the property too.

## Scrolling model

**Three screens are full-height: `ArmyBuilderView` and the two local trackers (`MissionDetail`,
`MissionDetailTwoPlayer`).** All have an `h-dvh overflow-hidden` root with a header pinned by
layout, and each of their side-by-side panels scrolls itself (`overflow-y-auto
overscroll-contain`). The trackers need it for exactly the reason the builder does: their views
live in one sliding strip, and a shared document scroller would strand the player below a short
view after reading a long one. Per-view scrollers also mean each view keeps its own scroll
position across a switch.

This is load-bearing, not stylistic. With `min-h-dvh` the root grows to the length of the unit
list, the panels' `min-h-0 flex-1 overflow-y-auto` lists never receive a height to scroll
within, and the **document** becomes the single scroller shared by both panels — which strands
the player far below a short panel after scrolling a long one. The layout enforces the contract
from the outside: on these three screens `+layout.svelte` locks its column to `h-dvh
overflow-hidden`, so the document is exactly the viewport, the pinned header can never scroll
away, and the active panel is the one and only scroller.
`overscroll-contain` on the panels still stops gestures chaining into anything else. Requires
Safari 16+.

**Every other screen scrolls the document normally**; a `pb-8` on the layout's content wrapper
gives a scrolled page ending the breathing room the in-flow footer used to provide, so a page
ends with air at the viewport edge. Internal scrolling elsewhere uses a definite height (e.g.
`max-h-[85dvh]` on the unit-card and upgrade popups).

## The site info

The in-flow footer is gone; `SiteInfo.svelte` renders the fixed chrome that replaced it, and all
of it is main-menu chrome (a `showChrome` prop the layout wires from `navigationStore.screen`)
that fades out with the menu and back in one frame after the menu returns (`fading` prop plus a
one-frame-late fade-in): the round 40 px **i** button hugs the bottom-right corner at `z-[70]`,
above everything but the boot screen — the cave frame's bottom-right rock (`z-40`) swallowed it
at `z-30` — which also lets it sit over its own popup's backdrop and toggle the popup shut, and
the app version (`__APP_VERSION__`, injected by `vite.config.ts` from `package.json` — bump it
there for a release) is a `text-[10px]` pill fixed bottom-centre at `z-[45]`: above the cave
frame so narrow screens' rock never swallows it, below dialogs so a modal dims it like
everything else, and `pointer-events-none`. The pill's ground is near-solid (`bg-slate-950/90`
behind a hairline border) so it reads as a chip over the key art rather than text floating in it.
The popup carries the fan-project disclaimer and the Freecompany artwork credit as a small card
anchored above the button — the house dialog pattern: a full-bleed `<button>` backdrop that closes
on click, a `pointer-events-none` wrapper, and a `role="dialog"` card carrying no handler of its
own, so Escape (through `escapeKey.ts`) and outside click close it like every other overlay.

## The entry choreography

Leaving the main menu fades it as a whole — `MainMenu` holds a `leaving` flag, its root carries a
200 ms opacity transition, and the store call fires only once the fade has run, so the swap reads
as one gesture. The cave frame no longer rides inside the fading root: it mounts from the layout
and stays lit through the fade when the destination is inside the cave — the army builder — fading
out with the menu only on the exit that leaves it (see the cave frame section). The destination
then plays its entry: `layout.css` offers two keyframes, `enter-drop` (from `translateY(-100%)`,
for the top bar) and `enter-rise` (opacity 0 and 10 px down, for content blocks), both with
`backwards` fill so each from-state holds through its delay and **no transform survives the
animation** — a leftover transform on an ancestor is the containing-block trap that has bitten
fixed overlays here twice. The header is animated through a scoped `.army-entry > header`
selector rather than a wrapper div, because a wrapper would become the sticky bar's parent and
kill its pin. The army builder's faction select is the first screen to opt in: the header drop,
then `.enter-rise-1/2/3` at 120/260/400 ms for title panel, faction grid and import/load block.
Under `prefers-reduced-motion` both keyframes stand down — declared after the base rules, since
at equal specificity the later declaration wins.

The exit mirrors the entry, and its orchestration lives in `navigationStore.leaveMainMenu()`: a
`menuLeaving` flag, and the `menuDestination` screen it now stamps, that the page (menu root) and
the layout (info button, and the cave frame's own fade-out) read, so the button and the rock fade
with the menu instead of popping out at the swap, and the wrapped store call fires only once the
200 ms fade has run. On Return the faction select adds `army-leave`, which swaps
the beats to `exit-rise` (200 ms) and the header to `exit-drop` (260 ms, `forwards` holding the
gone state) before its own 300 ms timer swaps; the menu, the button and the pill then fade back
in on mount, each one frame late so the transition has a from-state to leave from.

Dialogs joined the same language with `dialog-in` / `dialog-out` in layout.css: the backdrop
darkens over one frame while the card rises in, and leaving plays the beat backwards with
`forwards` fill holding the gone state until the parent unmounts. `LoadArmyDialog` is the first
adopter, and its contract is split so the fade can finish first: `onLoad` imports and returns the
decode error (a failed import keeps the dialog, no fade), `onLoaded` fires after the exit fade and
only then does the parent close and navigate. Under `prefers-reduced-motion` the card's animation
stands down and the fades become cuts.

The builder is the second screen to opt in, and its rows carry a wave: `.builder-row` reads its
delay from a `--rise-delay` custom property (120 ms plus 40 ms per row, capped at 600 ms) because
an inline `animation-delay` would survive into the exit — `.army-leave .builder-row` resets the
delay to zero so the list leaves as one breath instead of in the order it arrived, half of it after
the screen has already swapped. The bar itself persists across the faction-select ↔ builder swap:
`navigationStore` stamps `previousScreen` before every swap in the flow, the faction select drops
its header in only when that origin had no bar (`dropHeaderIn`), and the exit slide is gated behind
a second `header-leave` class so `.army-leave` alone fades content while the bar stays put — it
slides out only at the main-menu boundary. The game-mode screen is the third adopter, under
neutral `screen-entry` / `screen-leave` classes that share the same rules in layout.css; its title
left the top bar for a dark panel above the buttons (the faction select's shape), and panel plus
the four way-to-play buttons ride beats `enter-rise-1`…`enter-rise-5` (120…680 ms).

## Accessibility

No formal target (e.g. WCAG AA) — legibility is judged by eye, against the phone-in-daylight
use case. Practical rules that follow from it: never rely on colour alone (rounds carry a
numeric label as well as a hue; penalty boxes carry a sign), keep contrast high on small text,
honour `prefers-reduced-motion`, and mark decorative glyphs `aria-hidden`.

## Open questions

- Should the button recipes above become real shared components/classes? They are currently
  copy-pasted Tailwind strings, which is why the disabled treatment drifted between screens.
- The palette has no semantic names (`--color-danger` etc.), so "red means destructive" is
  convention, not enforcement. Worth revisiting if the button components happen.
- Faction logos (261–725 kB PNGs) and upgrade artwork (43–64 kB JPGs) are still unoptimized —
  the unit portraits were resized in v0.6.2 (~1.7 MB off the first screen) but these two were
  left as a follow-up. The app logo left this list on 2026-12-09: WebP q0.92 through Edge canvas
  took the 2.0 MB coloured export to 237 KB at full resolution (`scripts/processLogo.mjs --as-is
--webp`); a downscale to the ~558 px render cap remains possible if the boot gate ever needs it.
