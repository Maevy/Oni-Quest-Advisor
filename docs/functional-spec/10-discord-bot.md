# Discord bot — Chiyo-Bot

Chiyo-Bot is the app's presence in the community Discord. A player pastes an army code, the bot
answers with a card describing that list, and the card carries two buttons: one opens the same list
in the app on their phone, the other downloads it as a file Freecompany's own builder can import. It
exists for one reason: **so nobody has to screenshot their phone to show a list on Discord.**

> **Live in production.** All four phases are complete: the sheet, the interactions endpoint, the
> card, the `?army=<code>` deep link, and the Discord-side wiring — the two secrets, the
> Interactions Endpoint URL and the command registration, which went global at v0.11.0. The
> hosting model, the output format, the command surface and the cold-start behaviour are all
> decided (see _Architecture decisions_); what is genuinely undecided — above all whether the bot
> ever posts a rendered image — is listed under **Open questions** at the end.
>
> The card's **second** button, _Download for Guildhall_, shipped in v0.12.0. It has its own spec:
> [11-guildhall-export.md](./11-guildhall-export.md).

## The shape of the feature

1. **Paste a code** — a player runs the slash command in any channel the bot can see, with an army
   code as its argument.
2. **Read the card** — the bot answers with a stack of Discord embeds: a faction box carrying the
   format, the point total against the format's cap and the army code, then one box per
   distinct pick — its portrait, name, cost and upgrades — rather than one per copy, and for a
   Roster list one text box for the shared equipment closing the card.
3. **Open it** — the card's _Open in Army Builder_ button deep-links into the app with the list
   already loaded, so a phone shows the real Army Builder view instead of a picture of it.
4. **Take it to Guildhall** — the card's second button downloads the same list as a file
   Freecompany's own builder imports, because theirs cannot be deep-linked. Built, not yet released;
   see [11-guildhall-export.md](./11-guildhall-export.md).
5. **Render it** — _deferred._ A picture of the card as the builder draws it. See _Deferred_.

## The player's view

### Invoking it

`/chiyo army code:<paste>`. The bot is **Chiyo-Bot** as an application and a member, `chiyo` is the
command it registers and `army` the subcommand; the code is the subcommand's single required
option, which means Discord itself enforces "you must give me a code" and the bot never has to
answer a bare mention with a usage lecture. The app hands players the whole line ready to paste:
the builder's **Share Army** dialog, **Copy Chiyo Bot Link**, copies
`/chiyo army code:<code>` (`chiyoArmyCommand()` in `domain/armyCode.ts`).

Replying to a mention, or noticing a code pasted with no command at all, is **not** in this
iteration — it needs the gateway and the privileged message-content intent, and therefore an
always-on process. See _Architecture decisions_.

### What comes back

**A stack of boxes** in the channel the command was run in — one embed per box, every box in the
faction's colour:

- **The faction box** leads. **Title** — the list's faction name. Below it the **format**
  (**Standard** / **Roster**) and the point total against that format's cap (`81/85`, `120/125`).
  **Thumbnail** — the faction's logo on the right, from `ArmyFactionConfig.logo`. Vite gives that
  as a root-relative, per-deploy hashed asset URL, so it is prefixed with the app's `ORIGIN` at
  send time. Below the format line, the **army code itself** as a monospace code span — copyable
  in one tap. It was removed and **restored the same day** (2026-12-01): the link carries it too,
  but the eyes-on missed it on the card once it was gone.
- **One box per distinct pick** — copies of the same unit **collapsed into one box**
  (`3× Bonewalker`), because a 125-point Roster list can be thirty rows and Discord caps a message
  at ten embeds. The unit's **portrait as thumbnail on the right** (`ArmySheetLine.icon`, the same
  asset URL the builder renders, absolutized like the logo; no portrait in content means no
  thumbnail, not a broken image). On the left: the **name as title** with the copy count, the
  **per-copy cost** below it (the mount when mounted), and the picked upgrades as **attached
  sub-lines** (`↳ Pouch`), one per line, rather than a comma tail on the cost line.
- **Colour stripe** — the faction's own accent on every box, so two lists in one thread are
  distinguishable at a glance. `ArmyFactionConfig.color` already carries it as a hex string (each
  army faction's dominant RAL Classic colour), which is exactly the integer an embed wants — no
  new palette.
- **Width spacer** — every box carries the same wide, fully transparent PNG
  (`static/embed-spacer.png`, 800×2) as its `image`. Discord shrink-wraps each embed to its widest
  line on desktop and offers no width setting, so without this the boxes end up different widths;
  an embed carrying an image expands to the image's width, clamped at the client's max embed
  width, which clamps every box to that one width. Ruled 2026-12-01 after the first eyes-on run
  showed the ragged desktop widths. The price is a sliver of invisible height per box, on phones
  too, and the image URL counts against no text budget.
- **The Roster equipment pool as one bottom box** — title _Equipment pool_, the entries as whole
  text lines (`2× Pouch · 1 pts each`), truncating whole with its own `…and N more` line.
  **No pictures**: ruled 2026-12-01 after a same-day draft gave every entry its own small-icon
  box and met Discord's **ten-embed cap** — the slots belong to the models, so the equipment
  shares one text box below them. The box always takes the last slot, even when an overflow box
  precedes it. The faction box carries no equipment field.
- **Footer** — Chiyo's voice, plus the roster fingerprint the code was read against, on the
  **top box only** (ruled 2026-12-01: a reader sees whose card it is before scrolling the models).
- **Buttons** — _Open in Army Builder_, the deep link; and _Download for Guildhall_, which serves
  the same list as a file Freecompany's own builder imports, because theirs cannot be deep-linked.
  Spec 11 covers that second path.

**The layout is a ruling, not an accident — twice.** The per-unit-embed portrait draft shipped
first (2026-11-28) and rendered in the client as a stack of **separate boxes**, not one grouped
card; the maintainer ruled one box with separation lines, and that single-box ansi card shipped in
v0.14.0. Player feedback then preferred the boxes-per-model layout, and on **2026-12-01** the
maintainer reversed the ruling: the card is a faction box plus one box per pick again, with the
army code as a code span in the faction box (removed and restored the same day — the eyes-on
missed it once gone).
The ansi colour block went with the single box — embed
descriptions render markdown, not ansi — and the separate boxes are now the intent, not the
disappointment. `ArmySheetLine.icon` carries each portrait's asset URL: the sheet remains the seam
a future rendered-image card would read.

The persona, the footer text and the wording of every message the bot sends are the maintainer's to
write — they are community-facing voice, not implementation detail. They live in one module so they
can be rewritten without touching logic. That includes `WAITING_LINES`, the pool of jokes the first
response draws from (2026-12-01), verbatim down to the typos.

### When it goes wrong

Every failure is a _message_, never a stack trace and never silence:

- **Not a code.** `That doesn't look like an army code.` Nothing is logged beyond the fact.
- **A code from older content.** The fingerprint no longer matches, which happens on every content
  re-import. This is the message that matters most, because a whole Discord will hit it at once the
  day the units change: _"That list was built against an older roster — re-export it from the app."_
- **A list too long for one card.** Two Discord hard caps bound the stack: **ten embeds per
  message** and **6000 characters summed across them**. The slots are spent in order — faction
  box, unit boxes, one overflow text box for the units that did not fit, and the Roster pool box
  last. The overflow truncates whole lines at the description budget with a closing
  `…and 4 more — open the list to see them` pointing at the deep link; the pool box truncates its
  own entries the same way. The rule is deterministic and tested, not an accident of whatever
  fit. A second message was ruled out the same day: one card, never two.
- **The app is cold.** The first response is a static waiting line, so a slow decode or a busy
  machine cannot time the interaction out. The residual case is the machine still booting when
  Discord calls: right after a deploy the first command may show _"The application did not
  respond"_. Warm wakes are 1–2 s and fit inside Discord's 3 s.
- **The card never lands.** Observed on staging 2026-10-25, and so far the only failure the bot has
  actually produced: the first command after a cold start deferred correctly (`200` in 76 ms — the
  first catalog load) and the webhook post failed, leaving that player on _"Chiyo-Bot is thinking…"_
  permanently while the four commands that followed all delivered. In the edit era the same
  failure leaves the player on the waiting line instead; the log and retry rules are unchanged.
  It was undiagnosable, because
  delivery returned a bare boolean and discarded both Discord's status and the transport error. The
  result now carries the reason and the attempt count into the log, and a transient failure — a
  transport error, a 429, a 5xx — is retried once after 400 ms. Any other 4xx is not: Discord
  refused the payload itself, and the same bytes are refused identically a moment later. **The
  original cause is still unknown and the retry is a mitigation, not a fix** — the next occurrence
  will say which it was.
- **The card is refused whole (400).** Happened once, 2026-11-28, on the first staging run of the
  per-unit-embed card: every unit thumbnail was a base64 **data URI**, because the prod SSR build
  inlines globbed asset imports (see `src/lib/data/CLAUDE.md`), and Discord answers
  `BASE_TYPE_MAX_LENGTH` + `URL_TYPE_INVALID_URL` on a thumbnail URL over 2048 characters. The
  refusal reason lives only in the webhook response body, which the transport used to discard —
  it now rides into the log line, so a 400 names the field that broke instead of leaving a guess.
  A 400 is never retried: the same bytes are refused identically.

## Architecture decisions

Taken together these decide the shape of the work, and each was chosen over a concrete alternative.

- **The bot lives inside the existing app, not a new repo or a new service.** It is a route
  (`/api/discord/interactions`) plus two `lib/server` modules on the Fly app that already serves the
  game. Why: the bot's _only_ domain knowledge is the app's content shape, and a second repository
  would have to duplicate that shape and re-sync it on every content re-import. It also avoids
  standing up a new Fly app, whose first deploy on this org hits the known IP-provisioning failure.
  The module is self-contained, so lifting it into its own app later is a move, not a rewrite.
- **The app owns the content; the bot never carries a catalog.** An army code is base36 **indexes**
  into the sorted content catalogs, guarded by a 3-char fingerprint computed from every unit,
  upgrade, spellcraft and item id. A bot that shipped its own copy would silently decode into the
  wrong units the moment the two diverged. Instead the bot resolves the code in-process against the
  same content the app loaded, through the same path the app's own Army view uses
  (`decodeArmy` → `unitsForFaction` → `resolveArmyEntries` → one row per copy), so a card can never
  contradict the screen.
- **Discord's HTTP interactions endpoint, not a gateway connection.** The app runs with
  `min_machines_running = 0` and auto-stop; a websocket bot would be killed every idle period.
  Slash commands arrive as signed POSTs, and `auto_start_machines` wakes the machine to answer them.
  The cost of this choice is that mentions and free-form chat are out of reach until something is
  always-on.
- **Zero dependencies.** `npm install` is blocked on this machine, and the house pattern is already
  to hand-roll rather than depend (`domain/pdf.ts`, `domain/qr.ts`). A Discord interactions bot
  needs nothing else: Node 22's `crypto` verifies Ed25519 signatures, global `fetch` talks to
  Discord, global `FormData`/`Blob` would post an attachment. The follow-up call is authenticated by
  the **interaction token itself**, so the running server needs only the public key and the
  application id — the bot token is used once, by the registration script, and stays out of the
  request path.
- **Answer with a waiting line, then edit.** Discord allows 3 s to the first response. The handler
  answers `{type:4}` immediately with a random line from `WAITING_LINES` — the maintainer's pool of
  jokes ("Raiding Soga villages for roster...") — and the card then **edits that same message** via
  `PATCH .../messages/@original` on the interaction webhook, so generation time is unconstrained.
  Ruled 2026-12-01: deferring (`{type:5}`) makes Discord render its own "_Chiyo-Bot is thinking…_"
  placeholder, whose text no API can change; answering with content replaces it with Chiyo's voice
  and keeps the exchange to one message. The static line always fits the 3 s; a cold machine still
  drops the interaction before anything shows, exactly as in the defer era.
- **The rate limiter must exempt this one path.** `hooks.server.ts` throttles every `POST /api/**`
  at 120/min **per client IP**, and every Discord interaction arrives from Discord's IPs — one
  shared bucket would throttle the entire bot, and one busy server would starve everyone else. The
  exemption is safe because the Ed25519 signature replaces the IP check as the authentication; an
  unverified POST is refused. The 64 KB body cap stays.

### Where the pieces sit

Following the layering rules — `routes/api → server → domain`, and `domain` importing nothing:

- `src/lib/domain/armySheet.ts` — pure. Code plus an `ArmyCodeCatalog` in, a sheet or a typed error
  out (`invalid` / `roster-mismatch`). Knows nothing about Discord. Colocated `armySheet.spec.ts`.
- `src/lib/server/content.ts` — `getArmyCodeCatalog()` assembles the catalog the code indexes into
  by awaiting the existing `loadArmy*()` functions in `$lib/data`. Those are plain async
  `import.meta.glob` loaders with no browser APIs, so they run server-side unchanged; the result is
  memoized, the content being static. Lives in `server`, not `domain`, because `domain` may not
  import `data`. This is the server's **one sanctioned** reason to load army content — online games
  still never decode a code, and army legality stays the client's word.
- `src/lib/server/discord.ts` — signature verification over the **raw request bytes**, the command
  definition, the embed builder, the edit-original delivery, the waiting-line pool, and every
  player-facing string.
- `src/routes/api/discord/interactions/+server.ts` — the thin handler: PING, verify, waiting line,
  sheet, edit.
- `scripts/registerDiscordCommand.mjs` — one-off command registration, after the `importUnits.mjs`
  precedent.
- Deep link: `?army=<code>` handled on mount in `+page.svelte` → `armyBuilderStore.importArmy(code)`
  → the builder screen. That replays every pick through the domain guards, so **a deep-linked list
  can never be invalid**, and it reuses the paste-a-code path that shipped in v0.10.0.
- Guildhall export: `domain/guildhallExport.ts` (a pure serializer), `server/guildhallContent.ts`
  with its generated `server/guildhall/catalog.json` artifact, and `routes/api/guildhall-export`.
  Same layering, and the same guarantee by the same route: it resolves through `decodeArmy` →
  `resolveArmyEntries`, so an exported file cannot disagree with the card next to the button that
  produced it. See [11-guildhall-export.md](./11-guildhall-export.md).

## Rollout

Phase 1 needed nothing from Discord, which is why it landed on its own.

1. **The sheet** — _built._ `domain/armySheet.ts` and its spec, plus `getArmyCodeCatalog()` added to
   the existing `lib/server/content.ts` rather than a new file. No secrets, no deploy, no Discord
   account. It is also the seam any future image renderer or link-unfurl route would reuse.
2. **Discord plumbing** — _built._ `lib/server/discord.ts` holds the signature verification, the
   card, the edit-original delivery and every player-facing string; the route answers PING and
   answers a command with a waiting line; `hooks.server.ts` carries the rate-limit exemption;
   `scripts/registerDiscordCommand.mjs`
   registers `/chiyo army code:`. **Ordering constraint:** the developer portal validates the
   Interactions Endpoint URL by sending a live PING, so the PING handler must be deployed before the
   URL can be saved.
3. **The deep link** — _built._ `?army=<code>` on the single page: it consumes the param before
   awaiting anything, loads the lazy catalogs, replays the code through `importArmy` and opens the
   builder. It **outranks the resume chain**, because a click on _Open in Army Builder_ is a more
   explicit intent than a run left open — and it leaves that run untouched in storage, so it still
   resumes on the next plain launch. A code that will not resolve offers the builder's own paste
   field rather than a dead end.
4. **Discord-side wiring** — _done, and it is what put the bot in front of a player._ The two
   secrets on the app, the bot invited with the `bot` + `applications.commands` scopes, a deploy,
   then the endpoint URL, then command registration. Development registered **guild-scoped** with
   `DISCORD_GUILD_ID` set, so it was instant rather than up to an hour; production registers
   **globally** by leaving that unset, so allow up to an hour for `/chiyo` to appear on every
   server the bot is on.

Development pointed at the staging app (`oni-quest-advisor-test.fly.dev`, which runs `develop`);
the endpoint URL moved to production with v0.11.0.

## Another server adopting the bot

One application serves every server it is invited to, and **nothing in this repo or on Fly changes
when another guild adopts it** — there is no per-server configuration to add. Four facts make that
true, each checked against the deployed code rather than assumed:

- `/chiyo` is registered **globally** (production leaves `DISCORD_GUILD_ID` unset), so the command
  belongs to the application: a freshly joined guild gets it with no re-registration and no deploy.
  Allow up to an hour for it to appear, so "the command isn't there yet" is a normal report in the
  first ten minutes.
- The interactions handler keeps **no guild allowlist** — it reads `type`, `id`, `token` and `data`
  and answers any correctly signed interaction, whichever server it came from.
- An application has **one** Interactions Endpoint URL and it already points at production, so every
  server's traffic is served by the same app.
- Both card buttons are **link buttons** (`type: 2`, `style: 5`) built from `url.origin`, so the
  _player's own browser_ fetches them. There is no callback URL to register per server.

**The only gate is the portal's _Public Bot_ toggle** (Developer Portal → app → Bot). While it is
off, just the owner and any app-team members can add the bot, and everyone else's invite link
errors. With it on, a server admin installs from
`https://discord.com/oauth2/authorize?client_id=<APPLICATION_ID>&scope=bot%20applications.commands&permissions=0`
(the URL the portal's OAuth2 URL Generator produces), picks their server and authorizes. That is the
whole adoption.

`permissions=0` is deliberate, and it is the answer for an admin who asks what the bot can see: it
never posts into a channel on its own — it replies through the interaction's own webhook, authorized
by the interaction token Discord hands it — so it needs no View Channels, no Send Messages, no
message-content intent and no gateway. At runtime it holds only the two application-wide secrets,
`DISCORD_APPLICATION_ID` and `DISCORD_PUBLIC_KEY`; the bot token is used by the registration script
and never by the server.

**What adoption lets neither side do.** The command sets neither `contexts` nor
`default_member_permissions`, so every member of an adopting server can run it in every channel by
default. Their admin can lock it down under _Server Settings → Integrations_ — Discord applies
per-command permissions to any slash command — but we cannot restrict a server from our side, and
there is no per-server configuration such a rule could hang off. DM use is probably enabled by the
same omission; nothing tests it. And one application means one identity: whatever the bot does in
someone else's server is attributed to this app, which is the real cost of adoption and the reason
the reply surface stays as small as it is.

**Capacity is settled rather than open.** The expected volume is at most one request per 10–20
minutes across the whole community, against a machine that idles near zero and has been always-on
since v0.11.0. The catalog and the Guildhall artifact are memoized per process, so memory grows once
rather than per server. The interactions route stays exempt from the app's rate limiter by design —
every interaction arrives from Discord's own address range, so one shared bucket would throttle the
whole bot — and Discord's own limits are the bound that matters. The export GET _is_ limited
(30/min per IP), and because it is a link button that bucket is per real player.

**After every deploy, run `/chiyo` once yourself.** A deploy starts a fresh process, so the first
command afterwards is the only realistic window for the cold-start follow-up failure — the one that
left a player on "thinking…" forever, now retried once, with `discord follow-up needed a retry` as
its trace. At this traffic level a real player can easily be that first request; spending it
yourself absorbs the risk and doubles as the bot's post-deploy smoke test.

Listing the bot in Discord's **App Directory** instead of sharing a link would additionally need app
verification. Nothing above requires it.

## Verification

- **vitest** — _done, 12 tests._ The sheet against a real minted code, both decoder refusals, the
  collapse rules (identical copies merge, a mounted copy and a differing spellcraft choice do not,
  upgrade order does not split a line), the portrait carried when content has one, a Roster list's
  equipment pool, line order, and parity with `armyPoints` + `rosterPickPoints` so the card cannot
  disagree with the builder's counter.
- **vitest for the signature check** — _done, 6 tests._ A real Ed25519 keypair generated inside the
  spec signs `timestamp + body`; the check accepts it and refuses a tampered body, a signature
  carried onto another timestamp, a stale replay and malformed keys. The security-critical piece is
  covered without Discord at all.
- **vitest for the card** — _done, 17 tests._ Colour, logo absolutization, the format/points
  header, the army code line below it, one box per pick
  with its portrait and attached upgrades,
  the width spacer on every box, the "each" cost rule, the Roster pool as one picture-less bottom
  box, the fingerprint footer on the top box only, the encoded deep links, the overflow box sitting
  above the pool box which keeps the last slot, and truncation held under all three Discord caps
  at 400 rows — ten embeds, the 4096-character description limit and the 6000-character message
  sum.
- **A throwaway Edge harness** — _done, 22 assertions_ (`~/.qwen/tmp/oni-verify/deep-link.mjs`,
  outside the project root so the dev server does not full-page-reload every browser): a valid code
  reaching the builder with all four decoded units present and the param consumed, both decode
  failures showing their own wording, both dialog exits, and the deep link outranking a seeded
  open-game resume — with a control pass proving that same seed does prompt when the param is
  absent, so the negative assertion is not vacuous.
- **A signed interaction against a spawned dev server** — _done, 12 assertions_
  (`~/.qwen/tmp/oni-verify/endpoint.mjs`). It generates its own Ed25519 keypair and starts vite on a
  spare port with that public key in the environment, then posts real signed payloads: unsigned,
  forged, stale-replayed and body-swapped are all refused with a 401; a PING is answered `{type:1}`;
  a command is answered `{type:4}` with a line from the waiting pool and nothing unhandled; and the
  server's own log proves the chain ran through to the edit call. Spawn vite through
  `node node_modules/vite/bin/vite.js` rather
  than `npm.cmd` — Node 24 on Windows refuses to spawn a `.cmd` without `shell: true`.
- **Real Discord** — _done._ A live pass on staging first (endpoint URL saved, command registered
  guild-scoped, cards delivering with a working deep-link button), then production at v0.11.0 with
  the command registered globally. Staging is where the one real failure was caught: see
  _Cold start_ in `ARCHIVE.md`'s v0.11.0 entry.
- `npm run check`, `npm run lint`, `npm run test` as usual.

## Deferred

- **The image.** Nothing in this repo can rasterize text: there is no webfont anywhere in `src` (the
  UI is Tailwind's system stack), `pdf.ts` uses viewer-side Helvetica and embeds no glyph outlines,
  the production image is `node:22-slim` with dev dependencies stripped, and the machine has 256 MB
  — no headless Chromium. There is also no URL to screenshot: the app is a single-page screen
  switcher with four route files, so an army is not addressable today. Two viable paths, both
  larger than everything above combined — (a) a browser-side canvas on a new share route, where real
  fonts are free, offering a PNG download; or (b) a hand-rolled PNG encoder beside `pdf.ts`, which
  still needs a font asset we would have to supply and license. Decided: ship the text card first and
  choose with something real in front of us.
- **Mentions and free-form chat** — needs the gateway, the message-content intent and an always-on
  process.
- **Link unfurling** — an SSR'd `/army/[code]` page with `og:` tags would make a bare URL preview
  itself in Discord with no bot involved. Cheap, and it is the same route the image path would want.

## Open questions

- **Does the bot ever post an image?** The embed answers the screenshot problem, but not the "looks
  like the app" half of it. If it should, the choice is a browser-side canvas download (a human tap,
  no server rasterizer) or a hand-rolled PNG encoder plus a font asset. Open, deliberately, until
  the text card has been in front of players.
- **What exactly goes on a line?** Cost, mount, upgrades — and whether effective stats or size
  belong there too, or make the card noise. Depends on what a list discussion on Discord actually
  needs, which is a question for the community rather than for the code. _Partly resolved
  2026-11-28:_ upgrades are no longer a comma tail but attached `↳` sub-lines under their unit's
  cost — since 2026-12-01 in the pick's own box.
- **The truncation budget.** _Resolved 2026-12-01:_ one message, never two — ten embeds and 6000
  characters summed across them, the overflow picks as whole plain-text lines in one closing
  embed, with the deterministic `…and N more` line leaning on the deep link. (The 2026-11-28
  single-box resolution — whole blocks under one 4096-character description — went with the
  reversed layout.)
- **Portraits on the card.** _Ruled 2026-12-01: yes, one box per model._ The 2026-11-28 ruling
  against them (separate boxes read worse than one ruled box) was reversed on player feedback:
  the community preferred the boxes-per-model layout, so each pick carries its portrait again.
  The rendered-image alternative (the deferred _image_ thread above) stays deferred regardless.
- **Faction accents.** _Resolved 2026-10-25:_ no new palette is needed. `ArmyFactionConfig` already
  carries each army faction's dominant RAL Classic colour as a hex string and its logo as an asset
  URL (`data/armyFactions.ts`), which covers both the embed's colour stripe and its thumbnail. The
  seat colours in `components/playerAccent.ts` are a different thing entirely and stay out of it.
- **Should the fingerprint be player-visible?** The card's footer would carry it, and the app's
  share UI could too, so a player can tell a stale code from a mistyped one before asking. Open.
- **Always-on or not.** _Resolved 2026-10-26 (v0.11.0):_ production carries
  `min_machines_running = 1` (`fly.toml`), because Discord allows an interaction 3 s and a cold wake
  measured 4.71 s — and a dropped interaction is never logged, so the bot would simply have looked
  broken. Staging stays at `0` and sleeps (`fly.test.toml`), which is why it must be warmed before
  any test against it. What remains is narrower: a deploy still starts a fresh process, so the first
  command after one is the only window left for that failure — see _Another server adopting the bot_.
- **A public sheet endpoint.** `/api/army-sheet/[code]` is not needed while the bot runs in-process,
  but unfurling and any external tool would want it. Whether to expose one — and with what rate
  limit, since decoding is public and unauthenticated — is open.
- **Channel scope and abuse.** Whether the bot should answer in threads, and whether a server should
  be able to lock it to one channel. Discord's own rate limits bound the second half; the first is
  a permissions question nobody has asked yet. Neither is ours to decide per server today: the
  command declares no `contexts` and no `default_member_permissions`, so an adopting server's admin
  restricts it under _Server Settings → Integrations_ and we have no configuration to hang a rule on
  — see _Another server adopting the bot_. Setting either field would be the change, and it would
  need a re-registration plus up to an hour of propagation.
