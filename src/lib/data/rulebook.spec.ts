import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RulebookEntry } from '$lib/domain';
import { loadRulebook } from './rulebook';

// The importer's reviewed repairs, asserted against the generated content so a re-import that
// loses one fails here rather than shipping diagram chrome as prose.
const CALLOUT_RUN = /^(\d{1,2}\.\s*)+/;
const GLUED_CALLOUTS = /^\d{1,2}\.\s*\d{1,2}\./;

const entriesOf = (sections: RulebookEntry[]): RulebookEntry[] => [
	...sections,
	...sections.flatMap((section) => section.children ?? [])
];
const figuresOf = (entry: RulebookEntry) => entry.blocks.filter((b) => b.kind === 'figure');
const entry = (sections: RulebookEntry[], id: string) => {
	const found = entriesOf(sections).find((e) => e.id === id);
	expect(found, `entry ${id}`).toBeDefined();
	return found as RulebookEntry;
};

describe('rulebook content', () => {
	it('carries no bare diagram-callout paragraphs', async () => {
		const { sections } = await loadRulebook();
		for (const e of entriesOf(sections)) {
			for (const block of e.blocks) {
				if (block.kind !== 'p') continue;
				const run = block.text.match(CALLOUT_RUN);
				expect(
					run === null || block.text.slice(run[0].length).trim() !== '',
					`${e.id} carries callout noise: "${block.text}"`
				).toBe(true);
			}
		}
	});

	it('starts no figure entry’s prose with a glued callout run', async () => {
		const { sections } = await loadRulebook();
		for (const e of entriesOf(sections).filter((x) => figuresOf(x).length > 0)) {
			for (const block of e.blocks) {
				if (block.kind !== 'p') continue;
				expect(GLUED_CALLOUTS.test(block.text), `${e.id}: "${block.text.slice(0, 40)}"`).toBe(
					false
				);
			}
		}
	});

	it('gives MODEL PROFILES the two data cards where the cut passage was', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		const figures = figuresOf(profiles);
		expect(figures.map((f) => (f.kind === 'figure' ? f.src : ''))).toEqual([
			'/rulebook/datacard-front.jpg',
			'/rulebook/datacard-back.jpg',
			'/rulebook/size-comparison.jpg',
			'/rulebook/datacard-2-front.jpg',
			'/rulebook/datacard-2-back.jpg'
		]);
		expect(figures.every((f) => f.kind === 'figure' && f.caption.trim().length > 0)).toBe(true);
		// The advertisement paragraph and its glued captions left with the passage.
		expect(profiles.blocks.some((b) => b.kind === 'p' && b.text.includes('Guild Hall'))).toBe(
			false
		);
		// The numbered key that explains the cards' dots follows the pictures, as a subtitle.
		const afterFigures = profiles.blocks[profiles.blocks.indexOf(figures[1]) + 1];
		expect(afterFigures.kind === 'sub' && afterFigures.text === '1: NAME').toBe(true);
	});

	it('puts the second card where 11: SPECIAL’s glued captions were', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		// The book's own captions are chrome once their pictures are carried: neither survives,
		// and neither does the callout run that trailed the back caption.
		expect(
			profiles.blocks.some(
				(b) => b.kind === 'p' && /Front oF thE CArd|BACk oF thE CArd/.test(b.text)
			)
		).toBe(false);
		const special = profiles.blocks.findIndex((b) => b.kind === 'sub' && b.text === '11: SPECIAL');
		expect(special).toBeGreaterThan(0);
		const sentence = profiles.blocks[special + 1];
		expect(
			sentence.kind === 'p' &&
				sentence.text === 'Some models have unique abilities displayed in this section.'
		).toBe(true);
		expect(
			profiles.blocks.slice(special + 2, special + 4).map((b) => (b.kind === 'figure' ? b.src : ''))
		).toEqual(['/rulebook/datacard-2-front.jpg', '/rulebook/datacard-2-back.jpg']);
		const after = profiles.blocks[special + 4];
		expect(after.kind === 'sub' && after.text === '12: STRATAGEMS').toBe(true);
	});

	it('repairs 1.2’s tail: chrome stripped, categories headed, debris dropped', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		const texts = profiles.blocks.flatMap((b) => ('text' in b ? [b.text] : []));
		// 12 keeps both sentences and loses its dots; 13 keeps its sentence and loses the (X).
		expect(texts).toContain(
			'Available Stratagems can be found on the Model Profile of the selected Leader.'
		);
		expect(texts.some((t) => t.startsWith('There are two types of Stratagems.'))).toBe(true);
		expect(texts.some((t) => t.startsWith('It represents the available space'))).toBe(true);
		expect(
			texts.some((t) => t.startsWith('(X) ')),
			'no stray placeholder opens a paragraph'
		).toBe(false);
		// 14's four stranded category labels head their sentences as subtitles.
		for (const title of ['Weapons', 'Shields', 'Accessories', 'Consumables']) {
			const at = profiles.blocks.findIndex((b) => b.kind === 'sub' && b.text === title);
			expect(at, title).toBeGreaterThan(0);
			expect(profiles.blocks[at + 1].kind, title).toBe('p');
		}
		// The Consumable sentence is whole again, and 15's prose ends where the book ends it.
		expect(
			texts.some((t) => t.endsWith('You do not need to unequip other Items to use a Consumable.'))
		).toBe(true);
		expect(texts.some((t) => t.endsWith('Hostile Behavior (AI), and Scheme cards.'))).toBe(true);
		// 15's heading precedes its prose again, not the other way round.
		const affiliation = profiles.blocks.findIndex(
			(b) => b.kind === 'sub' && b.text === '15: AFFILIATION'
		);
		const afterAffiliation = profiles.blocks[affiliation + 1];
		expect(
			afterAffiliation.kind === 'p' && afterAffiliation.text.startsWith('Affiliation is indicated')
		).toBe(true);
		// Column debris and the stray reroll diagram label are gone.
		for (const debris of ['Reaction).', 'Grapeshot Targetless.', 'Short Bow Two-Handed T']) {
			expect(texts, debris).not.toContain(debris);
		}
		expect(profiles.blocks.some((b) => b.kind === 'h' && b.text === 'REROLL')).toBe(false);
		expect(texts).not.toContain('roll result.');
	});

	it('gives 13’s inventory labels the subtitle treatment the stats get', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		const labels: [string, string][] = [
			['QTY (Quantity)', 'Indicates the amount of an Item'],
			['WGT (Weight)', 'Indicates the heaviness of a single Item']
		];
		for (const [label, sentence] of labels) {
			const at = profiles.blocks.findIndex((b) => b.kind === 'sub' && b.text === label);
			expect(at, label).toBeGreaterThan(0);
			const next = profiles.blocks[at + 1];
			expect(next.kind === 'p' && next.text.startsWith(sentence), label).toBe(true);
		}
	});

	it('renders 14’s example item profiles as tables under their own headings', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		const tables = profiles.blocks.flatMap((b) => (b.kind === 'table' ? [b] : []));
		expect(tables).toHaveLength(5);
		for (const table of tables) {
			expect(table.headers).toEqual(['Name', 'Effect', 'PW', 'RCH', 'STK', 'TYPE', 'QTY', 'WGT']);
			expect(table.rows).toHaveLength(1);
			expect(table.rows[0]).toHaveLength(8);
		}
		expect(tables.map((t) => t.rows[0][0])).toEqual([
			'Sword',
			'Short Bow',
			'Staff of Sorceries',
			'Shield',
			'Grapeshot'
		]);
		// Each table sits between its heading and the book's description of it.
		const at = profiles.blocks.findIndex((b) => b.kind === 'sub' && b.text === 'WEAPON 1: SWORD');
		expect(at, 'the first example heading').toBeGreaterThan(0);
		expect(profiles.blocks[at + 1].kind).toBe('table');
		const description = profiles.blocks[at + 2];
		expect(description.kind === 'p' && description.text.startsWith('The Sword is a Weapon')).toBe(
			true
		);
		// The note and the example box read as boxes, and the scrambled paragraphs are gone.
		expect(
			profiles.blocks.some(
				(b) => b.kind === 'aside' && b.text.startsWith('Note: If a model has a Two-Handed Weapon')
			)
		).toBe(true);
		expect(
			profiles.blocks.some(
				(b) => b.kind === 'aside' && b.text.startsWith('Example: The Throwing Trait')
			)
		).toBe(true);
		const texts = profiles.blocks.flatMap((b) => ('text' in b ? [b.text] : []));
		expect(texts.some((t) => t.includes('EXAMPLES OF ITEMS AND THEIR PROFILES NAME'))).toBe(false);
		expect(texts).not.toContain('unequipped.');
		// The equip sentence is whole again: the column order had filed its "Reaction)." onto 13.
		expect(texts.some((t) => t.endsWith('once per Activation (or Reaction).'))).toBe(true);
	});

	it('keeps every table row as wide as its header', async () => {
		const { sections } = await loadRulebook();
		const tables = entriesOf(sections).flatMap((e) =>
			e.blocks.flatMap((b) => (b.kind === 'table' ? [b] : []))
		);
		expect(tables.length).toBeGreaterThan(0);
		for (const table of tables) {
			for (const row of table.rows) expect(row).toHaveLength(table.headers.length);
		}
	});

	it('ships every figure it references under static/rulebook/', async () => {
		const { sections } = await loadRulebook();
		const figures = entriesOf(sections).flatMap(figuresOf);
		expect(figures.length).toBeGreaterThan(0);
		for (const figure of figures) {
			if (figure.kind !== 'figure') continue;
			expect(figure.src.startsWith('/rulebook/'), figure.src).toBe(true);
			expect(
				existsSync(fileURLToPath(new URL(`../../../static${figure.src}`, import.meta.url))),
				figure.src
			).toBe(true);
		}
	});

	it('structures the sample-card key as subtitles, attributes normalised', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		const subs = profiles.blocks.flatMap((b) => (b.kind === 'sub' ? [b.text] : []));
		expect(subs.slice(0, 3)).toEqual(['1: NAME', '2: CLASS', '3: ATTRIBUTES']);
		for (const attr of [
			'STA (Stamina)',
			'SPD (Speed)',
			'ARM (Armor)',
			'HP (Health Points)',
			'OFF (Offense)',
			'DEF (Defense)',
			'ACC (Accuracy)',
			'INT (Intellect)',
			'AG (Agility)',
			'T (Toughness)',
			'M (Morale)'
		]) {
			expect(subs, attr).toContain(attr);
		}
		// Every attribute subtitle carries its sentence beneath it, and no small-caps mangle
		// survives in any subtitle: the shortcut is caps, the expansion Title Case.
		for (let i = 0; i < profiles.blocks.length; i++) {
			const block = profiles.blocks[i];
			if (block.kind !== 'sub' || !/^[A-Z]{1,3} \(/.test(block.text)) continue;
			const next = profiles.blocks[i + 1];
			expect(next.kind === 'p' && next.text.startsWith('Indicates'), block.text).toBe(true);
		}
		expect(
			subs.every((s) => !/[a-z][A-Z]/.test(s)),
			JSON.stringify(subs)
		).toBe(true);
		// The column order stranded 6's description two paragraphs below it; it is back beside it.
		const limit = profiles.blocks.findIndex((b) => b.kind === 'sub' && b.text === '6: LIMIT');
		const after = profiles.blocks[limit + 1];
		expect(limit).toBeGreaterThan(0);
		expect(
			after.kind === 'p' && after.text.startsWith('Indicates how many models'),
			'6: LIMIT'
		).toBe(true);
	});

	it('breaks the size chain into a ladder with the comparison picture below it', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		const at = profiles.blocks.findIndex((b) => b.kind === 'ladder');
		expect(at, 'a ladder block').toBeGreaterThan(0);
		const ladder = profiles.blocks[at];
		if (ladder.kind !== 'ladder') throw new Error('unreachable');
		expect(ladder.steps.map((s) => s.letter)).toEqual(['S', 'M', 'L', 'H', 'G', 'C', 'E']);
		expect(ladder.steps[0]).toEqual({ name: 'Small', letter: 'S', dimensions: '25mmx25mm' });
		expect(ladder.steps[6]).toEqual({
			name: 'Monstrous/Epic',
			letter: 'E',
			dimensions: '100mmx100mm'
		});
		const next = profiles.blocks[at + 1];
		expect(next.kind === 'figure' && next.src === '/rulebook/size-comparison.jpg').toBe(true);
	});

	it('corrects the mangled run-in heading under 4: SIZE', async () => {
		const { sections } = await loadRulebook();
		const profiles = entry(sections, 'rb-1.2');
		expect(
			profiles.blocks.some(
				(b) => (b.kind === 'p' || b.kind === 'sub' || b.kind === 'h') && b.text.includes('H itbox')
			)
		).toBe(false);
		const at = profiles.blocks.findIndex((b) => b.kind === 'sub' && b.text === 'Hitbox and Size');
		expect(at, 'the corrected subtitle').toBeGreaterThan(0);
		const after = profiles.blocks[at + 1];
		expect(
			after.kind === 'p' && after.text.startsWith('Every model in the game has a Hitbox')
		).toBe(true);
	});

	it('boxes hints, notes and examples in their own tones', async () => {
		const { sections } = await loadRulebook();
		const asides = entriesOf(sections).flatMap((e) =>
			e.blocks.flatMap((b) => (b.kind === 'aside' ? [b] : []))
		);
		expect(asides.length).toBeGreaterThan(30);
		expect([...new Set(asides.map((a) => a.tone))].sort()).toEqual(['example', 'hint', 'note']);
		// The lead-in word survives as the label of the same sentence, and no paragraph keeps one.
		expect(asides.every((a) => /^(Hint|Note|Example(\s\d+)?):/.test(a.text))).toBe(true);
		expect(
			entriesOf(sections).every((e) =>
				e.blocks.every((b) => b.kind !== 'p' || !/^(Hint|Note|Example(\s\d+)?):/i.test(b.text))
			)
		).toBe(true);
	});
});
