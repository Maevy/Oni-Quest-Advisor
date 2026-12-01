import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ArmySheet } from '$lib/domain';
import {
	armyCard,
	editOriginalResponse,
	verifyInteractionSignature,
	waitingLine,
	WAITING_LINES
} from './discord';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');

/** Discord publishes the key as 32 bare bytes; the jwk `x` member is exactly those bytes. */
function rawPublicKeyHex(key: KeyObject): string {
	const jwk = key.export({ format: 'jwk' }) as { x?: string };
	return Buffer.from(jwk.x ?? '', 'base64url').toString('hex');
}

const PUBLIC_KEY = rawPublicKeyHex(publicKey);
const NOW_MS = 1_800_000_000_000;

/** Signs `timestamp + body` the way Discord does, over the bytes as they would arrive. */
function signBody(timestamp: string, body: string): string {
	return sign(
		null,
		Buffer.concat([Buffer.from(timestamp, 'utf8'), Buffer.from(body, 'utf8')]),
		privateKey
	).toString('hex');
}

function timestampAt(nowMs: number = NOW_MS): string {
	return String(Math.floor(nowMs / 1000));
}

const BODY = JSON.stringify({ type: 2, data: { name: 'chiyo' } });

describe('verifyInteractionSignature', () => {
	it('accepts a genuine signature over the raw bytes', () => {
		const timestamp = timestampAt();
		expect(
			verifyInteractionSignature({
				publicKey: PUBLIC_KEY,
				timestamp,
				signature: signBody(timestamp, BODY),
				rawBody: Buffer.from(BODY, 'utf8'),
				nowMs: NOW_MS
			})
		).toBe(true);
	});

	it('refuses a body altered after signing', () => {
		const timestamp = timestampAt();
		expect(
			verifyInteractionSignature({
				publicKey: PUBLIC_KEY,
				timestamp,
				signature: signBody(timestamp, BODY),
				// Equivalent JSON, different bytes - which is the point of signing the raw body.
				rawBody: Buffer.from(JSON.stringify({ data: { name: 'chiyo' }, type: 2 }), 'utf8'),
				nowMs: NOW_MS
			})
		).toBe(false);
	});

	it('refuses a signature carried onto another timestamp', () => {
		const signed = timestampAt();
		expect(
			verifyInteractionSignature({
				publicKey: PUBLIC_KEY,
				timestamp: timestampAt(NOW_MS + 1000),
				signature: signBody(signed, BODY),
				rawBody: Buffer.from(BODY, 'utf8'),
				nowMs: NOW_MS
			})
		).toBe(false);
	});

	it('refuses a replayed interaction whose timestamp has gone stale', () => {
		const stale = timestampAt(NOW_MS - 10 * 60 * 1000);
		expect(
			verifyInteractionSignature({
				publicKey: PUBLIC_KEY,
				timestamp: stale,
				signature: signBody(stale, BODY),
				rawBody: Buffer.from(BODY, 'utf8'),
				nowMs: NOW_MS
			})
		).toBe(false);
	});

	it('refuses a malformed public key or signature rather than throwing', () => {
		const timestamp = timestampAt();
		const signature = signBody(timestamp, BODY);
		for (const bad of ['', 'zz', PUBLIC_KEY.slice(0, 62)]) {
			expect(
				verifyInteractionSignature({
					publicKey: bad,
					timestamp,
					signature,
					rawBody: Buffer.from(BODY, 'utf8'),
					nowMs: NOW_MS
				})
			).toBe(false);
		}
		expect(
			verifyInteractionSignature({
				publicKey: PUBLIC_KEY,
				timestamp,
				signature: 'nothex',
				rawBody: Buffer.from(BODY, 'utf8'),
				nowMs: NOW_MS
			})
		).toBe(false);
	});

	it('refuses a timestamp that is not a number', () => {
		const timestamp = 'not-a-timestamp';
		expect(
			verifyInteractionSignature({
				publicKey: PUBLIC_KEY,
				timestamp,
				signature: signBody(timestamp, BODY),
				rawBody: Buffer.from(BODY, 'utf8'),
				nowMs: NOW_MS
			})
		).toBe(false);
	});
});

const SHEET: ArmySheet = {
	factionId: 'helian-league',
	factionName: 'Helian League',
	factionColor: '#FDF4E3',
	factionLogo: '/_app/immutable/assets/helian-abc123.png',
	format: 'standard',
	points: 61,
	pointCap: 85,
	lines: [
		{
			unitId: 'alpha',
			name: 'Alpha',
			copies: 2,
			pointsEach: 12,
			size: 'medium',
			icon: '/_app/immutable/assets/alpha-abc123.jpg',
			upgrades: ['Additional Protection']
		},
		{
			unitId: 'bravo',
			name: 'Bravo',
			copies: 1,
			pointsEach: 17,
			size: 'huge',
			mount: 'Lupus',
			upgrades: []
		}
	],
	picks: []
};

const ORIGIN = 'https://oni-quest-advisor.fly.dev';
const CODE = 'afwh:2s:0_c-5_1d-i_19-11';

function cardOf(sheet: ArmySheet = SHEET, code: string = CODE) {
	const message = armyCard({ sheet, origin: ORIGIN, code });
	const embed = message.embeds?.[0];
	if (!embed) throw new Error('expected the card to carry an embed');
	return { message, embed };
}

/** The sum Discord caps at 6000 per message: every embed's title, description, fields and footer. */
function totalEmbedText(message: ReturnType<typeof armyCard>): number {
	return (message.embeds ?? []).reduce(
		(sum, embed) =>
			sum +
			(embed.title?.length ?? 0) +
			(embed.description?.length ?? 0) +
			(embed.fields ?? []).reduce((n, field) => n + field.name.length + field.value.length, 0) +
			(embed.footer?.text.length ?? 0),
		0
	);
}

describe('armyCard', () => {
	it('names the faction and stripes it with the faction colour', () => {
		const { embed } = cardOf();
		expect(embed.title).toBe('Helian League');
		expect(embed.color).toBe(0xfdf4e3);
	});

	it('absolutizes the logo so Discord can fetch it', () => {
		expect(cardOf().embed.thumbnail?.url).toBe(ORIGIN + SHEET.factionLogo);
	});

	it('reports the format, the total and the cap in the faction box', () => {
		expect(cardOf().embed.description).toContain('**Standard** \u00b7 61/85 points');
	});

	it('carries the army code in the faction box, below the format line', () => {
		const description = cardOf().embed.description ?? '';
		expect(description).toContain('`' + CODE + '`');
		expect(description.indexOf('`' + CODE + '`')).toBeGreaterThan(
			description.indexOf('61/85 points')
		);
	});

	it('is one box per pick plus the faction box, each portrait on the right', () => {
		const { message } = cardOf();
		expect(message.embeds).toHaveLength(3);
		const alpha = message.embeds?.[1];
		expect(alpha?.title).toBe('2\u00d7 Alpha');
		expect(alpha?.thumbnail?.url).toBe(ORIGIN + '/_app/immutable/assets/alpha-abc123.jpg');
		expect(alpha?.description).toContain('12 pts each');
		expect(alpha?.description).toContain('\u21b3 Additional Protection');
		const bravo = message.embeds?.[2];
		expect(bravo?.title).toBe('1\u00d7 Bravo');
		expect(bravo?.description).toContain('17 pts \u00b7 on Lupus');
		// No portrait in content means no thumbnail, not a broken image.
		expect(bravo?.thumbnail).toBeUndefined();
	});

	it('carries the width spacer on every box so desktop widths match', () => {
		const { message } = cardOf();
		expect(message.embeds?.length).toBeGreaterThan(1);
		expect(
			message.embeds?.every((embed) => embed.image?.url === ORIGIN + '/embed-spacer.png')
		).toBe(true);
	});

	it('says "each" only when there is more than one copy to divide the cost between', () => {
		const solo = {
			unitId: 'solo',
			name: 'Solo',
			copies: 1,
			pointsEach: 19,
			size: 'medium' as const,
			upgrades: [] as string[]
		};
		const one = cardOf({ ...SHEET, lines: [solo] }).message.embeds?.[1];
		const many = cardOf({ ...SHEET, lines: [{ ...solo, copies: 3 }] }).message.embeds?.[1];
		expect(one?.title).toBe('1\u00d7 Solo');
		expect(one?.description).toBe('19 pts');
		expect(many?.description).toContain('19 pts each');
	});

	it('keeps the Roster pool as one bottom box, without pictures', () => {
		const { message } = cardOf({
			...SHEET,
			format: 'roster',
			pointCap: 125,
			picks: [
				{ id: 'a', name: 'Additional Protection', qty: 2, pointsEach: 2 },
				{ id: 'b', name: 'Adept Shaper', qty: 1, pointsEach: 3 }
			]
		});
		// Faction box + two unit boxes + ONE pool box: the ten slots belong to the models.
		expect(message.embeds).toHaveLength(4);
		expect(message.embeds?.[0].fields).toBeUndefined();
		expect(message.embeds?.[0].description).toContain('**Roster**');
		const pool = message.embeds?.[3];
		expect(pool?.title).toBe('Equipment pool');
		expect(pool?.description).toBe(
			'**2\u00d7 Additional Protection** \u00b7 2 pts each\n**1\u00d7 Adept Shaper** \u00b7 3 pts'
		);
		expect(pool?.thumbnail).toBeUndefined();
		expect(pool?.image?.url).toBe(ORIGIN + '/embed-spacer.png');
	});

	it('carries no equipment field on the faction box of a Standard list', () => {
		expect(cardOf().embed.fields).toBeUndefined();
	});

	it('overflows the units above the pool box, which stays bottom', () => {
		const many = Array.from({ length: 12 }, (_, index) => ({
			unitId: 'unit-' + index,
			name: 'Unit ' + index,
			copies: 1,
			pointsEach: 10,
			size: 'medium' as const,
			upgrades: [] as string[]
		}));
		const { message } = cardOf({
			...SHEET,
			format: 'roster',
			pointCap: 125,
			lines: many,
			picks: [
				{ id: 'a', name: 'Additional Protection', qty: 2, pointsEach: 2 },
				{ id: 'b', name: 'Adept Shaper', qty: 1, pointsEach: 3 }
			]
		});
		// Faction + seven unit boxes + overflow + pool: the pool keeps the last slot.
		expect(message.embeds).toHaveLength(10);
		const overflow = message.embeds?.[8].description ?? '';
		expect(overflow).toContain('**1\u00d7 Unit 7**');
		expect(overflow).toContain('**1\u00d7 Unit 11**');
		expect(overflow.split('\n')).toHaveLength(5);
		expect(message.embeds?.[9].title).toBe('Equipment pool');
		expect(message.embeds?.[9].description).toContain('**2\u00d7 Additional Protection**');
	});

	it('echoes the code fingerprint in the footer of the top box only', () => {
		const { message } = cardOf();
		expect(message.embeds?.[0].footer?.text).toBe('Chiyo-Bot \u00b7 roster fwh');
		expect(message.embeds?.slice(1).every((embed) => embed.footer === undefined)).toBe(true);
	});

	it('links into the app with the code encoded', () => {
		const button = cardOf(SHEET, 'afwh:2s:weird code').message.components?.[0].components?.[0];
		expect(button?.label).toBe('Open in Army Builder');
		expect(button?.url).toBe(`${ORIGIN}/?army=afwh%3A2s%3Aweird%20code`);
		expect(button?.style).toBe(5);
	});

	it('offers the Guildhall download, carrying the same code as a query param', () => {
		const button = cardOf(SHEET, 'afwh:2s:weird code').message.components?.[0].components?.[1];
		expect(button?.label).toBe('Download for Guildhall');
		// A query param rather than a path segment: codes carry `:` and `*` (the mount marker), and
		// `*` in a path segment is exactly what proxies handle inconsistently.
		expect(button?.url).toBe(`${ORIGIN}/api/guildhall-export?code=afwh%3A2s%3Aweird%20code`);
		expect(button?.style).toBe(5);
	});

	it('omits the colour rather than send a wrong one', () => {
		const { message } = cardOf({ ...SHEET, factionColor: 'rebecca-purple' });
		expect(message.embeds?.every((embed) => embed.color === undefined)).toBe(true);
	});

	it('keeps the tenth embed slot free for the overflow text', () => {
		const many = Array.from({ length: 12 }, (_, index) => ({
			unitId: 'unit-' + index,
			name: 'Unit ' + index,
			copies: 1,
			pointsEach: 10,
			size: 'medium' as const,
			upgrades: [] as string[]
		}));
		const { message } = cardOf({ ...SHEET, lines: many });
		// Faction box + eight unit boxes + one overflow box: the tenth slot is never a ninth pick.
		expect(message.embeds).toHaveLength(10);
		// The overflow box carries the remaining four picks as whole text lines - they all fit,
		// so no "…and N more" line is owed; that line only appears when the text itself truncates.
		const overflow = message.embeds?.[9].description ?? '';
		expect(overflow).toContain('**1\u00d7 Unit 8**');
		expect(overflow).toContain('**1\u00d7 Unit 11**');
		expect(overflow.split('\n')).toHaveLength(4);
		expect(message.embeds?.[0].footer?.text).toBe('Chiyo-Bot \u00b7 roster fwh');
	});

	it('truncates whole lines under both Discord caps and says the card is incomplete', () => {
		const many = Array.from({ length: 400 }, (_, index) => ({
			unitId: 'unit-' + index,
			name: 'A rather long unit name number ' + index,
			copies: 3,
			pointsEach: 12,
			size: 'medium' as const,
			upgrades: ['Additional Protection', 'Something Else Entirely']
		}));
		const { message } = cardOf({ ...SHEET, lines: many });
		const embeds = message.embeds ?? [];
		// Discord rejects a payload over any limit wholesale, so all must hold, not approximate.
		expect(embeds.length).toBeLessThanOrEqual(10);
		expect(embeds.every((embed) => (embed.description?.length ?? 0) <= 4096)).toBe(true);
		expect(totalEmbedText(message)).toBeLessThanOrEqual(6000);
		// The overflow box is a box too, so it carries the spacer like every other.
		expect(embeds.every((embed) => embed.image?.url === ORIGIN + '/embed-spacer.png')).toBe(true);
		const last = embeds[embeds.length - 1];
		expect(last.description).toMatch(/\u2026and \d+ more/);
		expect((last.description ?? '').split('\n').length).toBeLessThan(400);
	});

	it('says so when nothing in the list resolves', () => {
		const { message } = cardOf({ ...SHEET, lines: [] });
		expect(message.embeds).toHaveLength(1);
		expect(message.embeds?.[0].description).toContain('no units');
		expect(message.embeds?.[0].footer?.text).toBe('Chiyo-Bot \u00b7 roster fwh');
	});
});

describe('waitingLine', () => {
	it('draws every line of the maintainer pool under an injected rng', () => {
		for (let index = 0; index < WAITING_LINES.length; index += 1) {
			expect(waitingLine(() => index / WAITING_LINES.length)).toBe(WAITING_LINES[index]);
		}
		expect(waitingLine(() => 0.999999)).toBe(WAITING_LINES[WAITING_LINES.length - 1]);
	});

	it('defaults to a line from the pool', () => {
		expect(WAITING_LINES).toContain(waitingLine());
	});
});

describe('editOriginalResponse', () => {
	it('patches the original response, clearing the waiting line for an embed-only card', async () => {
		const calls: Array<{ url: string; init: RequestInit }> = [];
		const message = { embeds: [{ title: 'Helian League' }] };
		const result = await editOriginalResponse('app-1', 'token-1', message, (url, init) => {
			calls.push({ url, init });
			return Promise.resolve({ ok: true, status: 200 });
		});
		// Asserted before the outcome: a transport that never ran would also read as a failure.
		expect(calls).toHaveLength(1);
		expect(result).toEqual({ delivered: true, attempts: 1 });
		expect(calls[0].url).toBe(
			'https://discord.com/api/v10/webhooks/app-1/token-1/messages/@original'
		);
		expect(calls[0].init.method).toBe('PATCH');
		expect(calls[0].init.headers).toEqual({ 'content-type': 'application/json' });
		expect(JSON.parse(String(calls[0].init.body))).toEqual({ ...message, content: null });
	});

	it('replaces the waiting line with an error message content', async () => {
		const calls: Array<{ url: string; init: RequestInit }> = [];
		const message = { content: 'that does not look like an army code to me.' };
		await editOriginalResponse('app-1', 'token-1', message, (url, init) => {
			calls.push({ url, init });
			return Promise.resolve({ ok: true, status: 200 });
		});
		expect(JSON.parse(String(calls[0].init.body))).toEqual(message);
	});

	it('does not retry a payload Discord refused, and says which status', async () => {
		let called = 0;
		const result = await editOriginalResponse('app-1', 'token-1', {}, () => {
			called += 1;
			return Promise.resolve({ ok: false, status: 400 });
		});
		// Retrying the same bytes at a 400 would only be refused identically.
		expect(called).toBe(1);
		expect(result).toEqual({ delivered: false, reason: 'Discord answered 400', attempts: 1 });
	});

	it("carries Discord's own refusal reason into the result, not just the status", async () => {
		const result = await editOriginalResponse('app-1', 'token-1', {}, () =>
			Promise.resolve({ ok: false, status: 400, body: '{"embeds":["0: Invalid"]}' })
		);
		expect(result).toEqual({
			delivered: false,
			reason: 'Discord answered 400 {"embeds":["0: Invalid"]}',
			attempts: 1
		});
	});

	it('retries a rate limit and a server-side failure once', async () => {
		for (const status of [429, 503]) {
			let called = 0;
			const result = await editOriginalResponse('app-1', 'token-1', {}, () => {
				called += 1;
				return Promise.resolve({ ok: false, status });
			});
			expect(called).toBe(2);
			expect(result).toEqual({
				delivered: false,
				reason: `Discord answered ${status}`,
				attempts: 2
			});
		}
	});

	it('retries a transport failure and reports the error it ended on', async () => {
		let called = 0;
		const result = await editOriginalResponse('app-1', 'token-1', {}, () => {
			called += 1;
			return Promise.reject(new Error('socket hang up'));
		});
		expect(called).toBe(2);
		expect(result).toEqual({ delivered: false, reason: 'socket hang up', attempts: 2 });
	});

	it('lands the card on the second try when the first fails - the staging cold-start case', async () => {
		let called = 0;
		const result = await editOriginalResponse('app-1', 'token-1', { content: 'card' }, () => {
			called += 1;
			return called === 1
				? Promise.reject(new Error('socket hang up'))
				: Promise.resolve({ ok: true, status: 200 });
		});
		expect(called).toBe(2);
		expect(result).toEqual({ delivered: true, attempts: 2 });
	});
});
