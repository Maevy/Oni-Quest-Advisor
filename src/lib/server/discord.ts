import { createPublicKey, verify as verifySignature, type KeyObject } from 'node:crypto';
import type { ArmySheet, ArmySheetLine, ArmySheetPick } from '$lib/domain';

/**
 * Discord's side of Chiyo-Bot: signature verification, the card an army sheet becomes, and every
 * string the bot says to a player. No dependencies - Node's `crypto` verifies Ed25519 and global
 * `fetch` talks to Discord, which is the same reason `domain/pdf.ts` and `domain/qr.ts` are
 * hand-rolled here.
 *
 * The strings below are functional placeholders. They are community-facing voice and belong to the
 * maintainer: rewrite them here and nowhere else, so the wording stays in one place.
 */

/** Interaction types Discord sends. */
export const INTERACTION_PING = 1;
export const INTERACTION_COMMAND = 2;

/** Interaction response types. 5 defers, buying unlimited time for the follow-up call. */
export const RESPONSE_PONG = 1;
export const RESPONSE_MESSAGE = 4;
export const RESPONSE_DEFERRED = 5;

/** Discord's hard embed limits; a payload over one is rejected whole, not clipped by Discord. */
const EMBED_DESCRIPTION_MAX = 4096;
/** Ten embeds per message, and 6000 characters summed across all of them - both hard caps. */
const EMBED_COUNT_MAX = 10;
const EMBED_TOTAL_MAX = 6000;
/** Left free in the description so the "and N more" line always fits. */
const TRUNCATION_RESERVE = 64;

/**
 * How far a signature's timestamp may drift from now. Discord signs `timestamp + body`, and
 * refusing stale ones is what stops a captured interaction being replayed to make the bot answer
 * again. Generous enough that NTP skew between Fly and Discord cannot cause a false refusal.
 */
const MAX_TIMESTAMP_SKEW_SECONDS = 60;

/**
 * The waiting lines: the first response carries one of these instead of deferring, so Discord
 * never renders its own "is thinking" placeholder - the player reads Chiyo rummaging for a
 * second, then the card edits the line away. The pool is the maintainer's voice, verbatim.
 */
export const WAITING_LINES = [
	'Raiding Soga villages for roster...',
	'Koni-Chan is cooking ;) a roster...',
	'Targetlessing Tharos for a roster...',
	'Raising roster for mana...',
	'Checking Grand-Library for roster...',
	'Poking Koni-Chan for roster...',
	'Sweeping goblins for roster...',
	'Ughh, smells like a Soga roster...',
	'Remove shroud from Thenion roster...'
];

/** One waiting line, drawn uniformly. The rng is a parameter so the draw is testable. */
export function waitingLine(random: () => number = Math.random): string {
	return WAITING_LINES[Math.floor(random() * WAITING_LINES.length)];
}

export const MESSAGES = {
	notConfigured:
		'i am not wired up yet, so i cannot read anything - that one is on the maintainer, not on you.',
	notACode:
		'that does not look like an army code to me. copy one out of the Army Builder and paste the whole thing - they are long, and every character counts.',
	rosterMismatch:
		'that list was built against an older roster, so its code does not line up any more - the units it points at have moved since. open the list in the app, export it again, and the new code will read fine.',
	failed:
		'i could not read that one, and that is on me rather than on your code. give it another go, and ping me if it keeps happening.',
	unknownCommand: 'reading army codes is the only trick i know so far.'
};

export type DiscordEmbedField = { name: string; value: string; inline?: boolean };

export type DiscordEmbed = {
	title?: string;
	description?: string;
	color?: number;
	thumbnail?: { url: string };
	image?: { url: string };
	fields?: DiscordEmbedField[];
	footer?: { text: string };
};

/**
 * Discord shrink-wraps each embed to its widest line on desktop, so the boxes of one card end up
 * different widths and no embed setting fixes that. An embed carrying an `image` expands to the
 * image's width, clamped at the client's max embed width - so a wide, fully transparent PNG
 * attached to every box clamps them all to that one width. The asset is two pixels tall: the
 * price is a sliver of invisible height per box, on phones too.
 */
const WIDTH_SPACER = '/embed-spacer.png';

/** A row of components; type 2 style 5 is a link button, the only kind that leaves Discord. */
export type DiscordComponent = {
	type: number;
	style?: number;
	label?: string;
	url?: string;
	components?: DiscordComponent[];
};

export type DiscordMessage = {
	content?: string;
	embeds?: DiscordEmbed[];
	components?: DiscordComponent[];
};

/**
 * The DER SPKI wrapper Node needs around a raw Ed25519 public key. Discord publishes the key as
 * 32 bare bytes and `createPublicKey` takes no raw format, so the standard prefix is prepended.
 */
const ED25519_SPKI_PREFIX = '302a300506032b6570032100';

function ed25519PublicKey(hex: string): KeyObject | null {
	if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
	try {
		return createPublicKey({
			key: Buffer.from(ED25519_SPKI_PREFIX + hex, 'hex'),
			format: 'der',
			type: 'spki'
		});
	} catch {
		return null;
	}
}

export type InteractionSignature = {
	/** The application's public key, hex, as the developer portal shows it. */
	publicKey: string;
	/** The `x-signature-timestamp` header, verbatim. */
	timestamp: string;
	/** The `x-signature-ed25519` header, verbatim. */
	signature: string;
	/** The request body exactly as it arrived. */
	rawBody: Uint8Array;
	/** Injectable so the staleness rule is testable without waiting. */
	nowMs?: number;
};

/**
 * Verifies that an interaction really came from Discord, which is this endpoint's only
 * authentication - it is public and unauthenticated by design, and the rate limiter is switched
 * off for it in `hooks.server.ts` on the strength of this check.
 *
 * The body must be the bytes as received: Discord signs `timestamp + rawBody`, so JSON parsed and
 * re-serialized will not verify, however equivalent it looks.
 */
export function verifyInteractionSignature(signed: InteractionSignature): boolean {
	const key = ed25519PublicKey(signed.publicKey);
	if (!key) return false;
	if (!/^[0-9a-f]{128}$/i.test(signed.signature)) return false;

	const seconds = Number(signed.timestamp);
	if (!Number.isFinite(seconds)) return false;
	const nowSeconds = (signed.nowMs ?? Date.now()) / 1000;
	if (Math.abs(nowSeconds - seconds) > MAX_TIMESTAMP_SKEW_SECONDS) return false;

	try {
		return verifySignature(
			null,
			Buffer.concat([Buffer.from(signed.timestamp, 'utf8'), Buffer.from(signed.rawBody)]),
			key,
			Buffer.from(signed.signature, 'hex')
		);
	} catch {
		return false;
	}
}

/** One line of the overflow text: how many of what, at what cost, on what, carrying what. */
function unitLine(line: ArmySheetLine): string {
	// "each" only earns its place when there is more than one copy to divide the cost between.
	const cost = line.copies === 1 ? `${line.pointsEach} pts` : `${line.pointsEach} pts each`;
	const parts = [`**${line.copies}\u00d7 ${line.name}**`, cost];
	if (line.mount) parts.push(`on ${line.mount}`);
	if (line.upgrades.length > 0) parts.push(line.upgrades.join(', '));
	return parts.join(' \u00b7 ');
}

/** One pool entry as a line of the overflow text: how many of what, at what cost. */
function pickLine(pick: ArmySheetPick): string {
	// "each" only earns its place when there is more than one copy to divide the cost between.
	const cost = pick.qty === 1 ? `${pick.pointsEach} pts` : `${pick.pointsEach} pts each`;
	return `**${pick.qty}\u00d7 ${pick.name}** \u00b7 ${cost}`;
}

/**
 * The overflow as plain description lines - units first, then pool entries - stopping whole
 * before the budget rather than clipping mid-line. Everything past the break is counted into
 * one closing line, so the card always says it is incomplete instead of looking like the full
 * list. The reserve guarantees the closing line fits even when no line does.
 */
function describeLines(texts: string[], budget: number): string {
	const kept: string[] = [];
	let used = 0;
	for (const text of texts) {
		if (used + text.length + 1 + TRUNCATION_RESERVE > budget) break;
		kept.push(text);
		used += text.length + 1;
	}
	if (kept.length < texts.length) {
		kept.push(`\u2026and ${texts.length - kept.length} more \u2014 open the list to see them`);
	}
	return kept.join('\n');
}

/**
 * One pick as its own embed: the portrait as thumbnail on the right, the name as title with the
 * cost below it on the left, and the upgrades attached as sub-lines. Discord renders no inline
 * images and allows one thumbnail per embed, so a portrait per unit means an embed per unit.
 */
function unitEmbed(line: ArmySheetLine, origin: string, color: number | null): DiscordEmbed {
	// "each" only earns its place when there is more than one copy to divide the cost between.
	const cost = line.copies === 1 ? `${line.pointsEach} pts` : `${line.pointsEach} pts each`;
	const head = line.mount ? `${cost} \u00b7 on ${line.mount}` : cost;
	const description = [head, ...line.upgrades.map((upgrade) => `\u21b3 ${upgrade}`)].join('\n');
	return {
		title: `${line.copies}\u00d7 ${line.name}`,
		description,
		...(color === null ? {} : { color }),
		...(line.icon ? { thumbnail: { url: origin + line.icon } } : {}),
		image: { url: origin + WIDTH_SPACER }
	};
}

/**
 * The Roster pool as ONE bottom box: whole entry lines, no pictures. Ruled 2026-12-01 after the
 * per-entry picture boxes met Discord's ten-embed cap - the slots belong to the models, so the
 * equipment shares a single text box below them instead of one box per entry.
 */
function poolEmbed(picks: ArmySheetPick[], origin: string, color: number | null): DiscordEmbed {
	return {
		title: 'Equipment pool',
		description: describeLines(picks.map(pickLine), EMBED_DESCRIPTION_MAX),
		...(color === null ? {} : { color }),
		image: { url: origin + WIDTH_SPACER }
	};
}

/** What an embed counts against Discord's 6000-character budget for the whole message. */
function embedCost(embed: DiscordEmbed): number {
	return (
		(embed.title?.length ?? 0) +
		(embed.description?.length ?? 0) +
		(embed.fields ?? []).reduce((sum, field) => sum + field.name.length + field.value.length, 0) +
		(embed.footer?.text.length ?? 0)
	);
}

/** `#21888F` as the integer Discord wants; null rather than a wrong colour on anything odd. */
function embedColor(hex: string): number | null {
	if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
	return Number.parseInt(hex.slice(1), 16);
}

export type ArmyCardRequest = {
	sheet: ArmySheet;
	/** The app's own origin, so the logo and the button are absolute URLs Discord can fetch. */
	origin: string;
	/** The code as pasted, echoed into the deep link. */
	code: string;
};

/**
 * The card itself: a faction box plus one box per unit pick, and the buttons into the app.
 * Ruled 2026-12-01 on player feedback: the per-model boxes of the first portrait draft read
 * better than the single ruled box that replaced it in v0.14.0, so each pick keeps its own
 * embed with its portrait as thumbnail - Discord allows one thumbnail per embed, so a portrait
 * per unit means an embed per unit. The faction box leads with the faction name, the format and
 * point total, and the army code as a monospace code span; its logo is the thumbnail. The faction
 * supplies both the colour stripe and the logo from content that already exists, so two lists in
 * one thread are distinguishable without any palette of our own.
 *
 * A Roster list's shared equipment closes the card as ONE text box below the models - ruled
 * 2026-12-01 after per-entry picture boxes met the ten-embed cap: the slots belong to the
 * models. The fingerprint footer rides the TOP box, so a reader sees whose card it is first.
 *
 * Two budgets bound the layout, both Discord hard caps: ten embeds per message and 6000
 * characters summed across them. The slots are spent faction box, unit boxes, one overflow
 * text box for whatever units did not fit, and the pool box last; the overflow truncates whole
 * lines with the deterministic "…and N more" rule leaning on the deep link, and the pool box
 * truncates its own entries the same way.
 */
export function armyCard({ sheet, origin, code }: ArmyCardRequest): DiscordMessage {
	const format = sheet.format === 'standard' ? 'Standard' : 'Roster';
	const header = `**${format}** \u00b7 ${sheet.points}/${sheet.pointCap} points`;
	const color = embedColor(sheet.factionColor);
	const trimmed = code.trim();
	// The code's own fingerprint characters, so a stale list is diagnosable from the card alone.
	const fingerprint = trimmed.toLowerCase().slice(1, 4);
	const footer = { text: `Chiyo-Bot \u00b7 roster ${fingerprint}` };
	// The code rides in the faction box as a code span - monospace, and copyable in one tap.
	// Removed and restored the same day (2026-12-01): the eyes-on missed it once it was gone.
	const codeLine = '`' + trimmed + '`';
	const headerEmbed: DiscordEmbed = {
		title: sheet.factionName,
		description:
			sheet.lines.length === 0
				? `${header}\n${codeLine}\n\n_This list has no units the current content knows._`
				: `${header}\n${codeLine}`,
		...(color === null ? {} : { color }),
		thumbnail: { url: origin + sheet.factionLogo },
		image: { url: origin + WIDTH_SPACER },
		footer
	};
	// The pool box is built up front so its whole cost is reserved against the character budget
	// before a single unit box is spent.
	const pool = sheet.picks.length === 0 ? null : poolEmbed(sheet.picks, origin, color);
	const embeds: DiscordEmbed[] = [headerEmbed];
	let used = embedCost(headerEmbed) + (pool ? embedCost(pool) : 0);
	let shownUnits = 0;
	for (const line of sheet.lines) {
		// One slot stays free for the overflow text, and one for the pool box when there is one.
		if (
			EMBED_COUNT_MAX - embeds.length - (pool ? 1 : 0) <= 1 &&
			sheet.lines.length - shownUnits > 1
		) {
			break;
		}
		const embed = unitEmbed(line, origin, color);
		const cost = embedCost(embed);
		if (used + cost + TRUNCATION_RESERVE > EMBED_TOTAL_MAX) break;
		embeds.push(embed);
		used += cost;
		shownUnits += 1;
	}
	if (shownUnits < sheet.lines.length) {
		const budget = Math.min(EMBED_DESCRIPTION_MAX, EMBED_TOTAL_MAX - used - TRUNCATION_RESERVE);
		embeds.push({
			...(color === null ? {} : { color }),
			description: describeLines(sheet.lines.slice(shownUnits).map(unitLine), budget),
			image: { url: origin + WIDTH_SPACER }
		});
	}
	// The equipment box closes the card, below everything the models got.
	if (pool) embeds.push(pool);
	return {
		embeds,
		components: [
			{
				type: 1,
				components: [
					{
						type: 2,
						style: 5,
						label: 'Open in Army Builder',
						url: `${origin}/?army=${encodeURIComponent(code.trim())}`
					},
					{
						// Guildhall cannot be deep-linked - six static routes, armies in browser
						// localStorage, import by file drop - so this hands over a file to drop
						// rather than a list to load. One more click for the player, and the only
						// door their builder has.
						type: 2,
						style: 5,
						label: 'Download for Guildhall',
						url: `${origin}/api/guildhall-export?code=${encodeURIComponent(code.trim())}`
					}
				]
			}
		]
	};
}

/**
 * Discord's answer to a webhook post; `status` is what separates its refusals from a call that
 * never landed, and `body` carries Discord's own reason on a refusal - a 400 says which field
 * broke, and discarding it leaves the failure undiagnosable (the cold-start lesson, again).
 */
export type DiscordTransport = (
	url: string,
	init: RequestInit
) => Promise<{ ok: boolean; status?: number; body?: string }>;

/** The real transport: reads the refusal body, which is the only place Discord says why. */
const fetchTransport: DiscordTransport = async (url, init) => {
	const response = await fetch(url, init);
	return {
		ok: response.ok,
		status: response.status,
		body: response.ok ? undefined : await response.text()
	};
};

/** How the card's delivery ended, and how many times it was tried. */
export type DeliveryResult =
	{ delivered: true; attempts: number } | { delivered: false; reason: string; attempts: number };

const FOLLOW_UP_ATTEMPTS = 2;
const RETRY_DELAY_MS = 400;

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** One delivery attempt: either it landed, or it says why and whether another try could help. */
type FollowUpAttempt =
	{ delivered: true } | { delivered: false; reason: string; retryable: boolean };

async function attemptFollowUp(
	webhook: string,
	init: RequestInit,
	transport: DiscordTransport
): Promise<FollowUpAttempt> {
	try {
		const response = await transport(webhook, init);
		if (response.ok) return { delivered: true };
		const status = response.status ?? 0;
		// A rate limit or a server-side failure is Discord's problem and worth another try; any
		// other 4xx means our payload is wrong and the same bytes are refused identically.
		// The body is Discord's own account of which field broke - the only trace a 400 leaves.
		const detail = response.body ? ` ${response.body.slice(0, 400)}` : '';
		return {
			delivered: false,
			reason: `Discord answered ${status}${detail}`,
			retryable: status === 429 || status >= 500
		};
	} catch (error) {
		return {
			delivered: false,
			reason: error instanceof Error ? error.message : String(error),
			retryable: true
		};
	}
}

/**
 * Edits the interaction's original response - the waiting line the handler answered with - into
 * the card, on the interaction's own webhook. The token in the URL is the credential, so the bot
 * token is not needed at runtime. Editing rather than posting a follow-up is what keeps the
 * exchange to ONE message: the waiting line becomes the card in place, and Discord's own
 * "is thinking" placeholder never appears because nothing was deferred.
 *
 * `content: null` clears the waiting line when the card carries only embeds; an error message
 * (which is content-only) replaces it instead.
 *
 * A failure here leaves the player staring at the waiting line forever, which is the worst
 * outcome the bot can produce - and one observed on staging in the defer era, where the first
 * command after a cold start deferred correctly and the card never landed. That failure was
 * undiagnosable, because delivery returned a bare boolean and threw away both Discord's status
 * and the transport error. So the result carries the reason, and anything transient is tried
 * once more.
 *
 * A 4xx other than 429 is deliberately not retried: Discord refused the payload itself, and the
 * same bytes are refused identically a moment later.
 *
 * The transport is a parameter rather than the global `fetch` so the delivery path is testable
 * without mutating globals: a spec passes its own and asserts the webhook URL, the headers and the
 * body that would have been sent.
 */

export async function editOriginalResponse(
	applicationId: string,
	interactionToken: string,
	message: DiscordMessage,
	transport: DiscordTransport = fetchTransport
): Promise<DeliveryResult> {
	const webhook = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`;
	const init: RequestInit = {
		method: 'PATCH',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ ...message, content: message.content ?? null })
	};

	// Every path returns, so the loop cannot run past FOLLOW_UP_ATTEMPTS.
	for (let attempt = 1; ; attempt += 1) {
		if (attempt > 1) await delay(RETRY_DELAY_MS);
		const outcome = await attemptFollowUp(webhook, init, transport);
		if (outcome.delivered) return { delivered: true, attempts: attempt };
		if (!outcome.retryable || attempt >= FOLLOW_UP_ATTEMPTS) {
			return { delivered: false, reason: outcome.reason, attempts: attempt };
		}
	}
}
