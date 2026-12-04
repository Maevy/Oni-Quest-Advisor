import { describe, expect, it } from 'vitest';
import {
	affinityElements,
	hostileEntries,
	hostileLinkPopup,
	indexArmyRules,
	type ArmyRulesIndexes,
	type ArmyTextSegment
} from '$lib/domain';
import { loadHostiles } from './hostiles';
import {
	loadArmyClasses,
	loadArmyCombatArts,
	loadArmyItems,
	loadArmySkills,
	loadArmySpellcrafts,
	loadArmySpells,
	loadArmyTraits,
	loadArmyUnits
} from './units';

const cards = await loadHostiles();
const units = await loadArmyUnits();
const spells = await loadArmySpells();
const items = await loadArmyItems();
const indexes: ArmyRulesIndexes = {
	classes: indexArmyRules(await loadArmyClasses()),
	skills: indexArmyRules(await loadArmySkills()),
	traits: indexArmyRules(await loadArmyTraits()),
	combatArts: indexArmyRules(await loadArmyCombatArts()),
	spellcrafts: indexArmyRules(await loadArmySpellcrafts())
};
const itemIndex = indexArmyRules(items);
const entries = hostileEntries(cards, units);

/** Every segment a card prints, across both sides: special lines and directive actions. */
function allSegments(card: (typeof cards)[number]): ArmyTextSegment[] {
	return [card.active, card.reactive].flatMap((side) => [
		...(side.special ?? []),
		...side.steps.flatMap((step) => step.directives.flatMap((directive) => directive.action))
	]);
}

describe('hostile behaviour content', () => {
	it('resolves every shipped card against the unit content', () => {
		// A card whose unitId no longer resolves would silently vanish from the book.
		expect(entries).toHaveLength(cards.length);
	});

	it('prints both sides with a target priority and at least one step', () => {
		for (const card of cards) {
			for (const side of [card.active, card.reactive]) {
				expect(side.targetPriority.length, card.unitId).toBeGreaterThan(0);
				expect(side.steps.length, card.unitId).toBeGreaterThan(0);
				for (const step of side.steps) {
					expect(step.title.length, card.unitId).toBeGreaterThan(0);
					expect(step.directives.length, card.unitId).toBeGreaterThan(0);
				}
			}
		}
	});

	it('resolves every authored link, so no printed reference falls back to plain text', () => {
		for (const { card, unit } of entries) {
			for (const segment of allSegments(card)) {
				if (!segment.link) continue;
				const popup = hostileLinkPopup(segment.link, indexes, unit, spells, itemIndex);
				expect(popup, `${card.unitId}: "${segment.text}" does not resolve`).not.toBeNull();
			}
		}
	});

	it('references only rules the model itself carries', () => {
		// The card steers this model: a directive naming a skill, spellcraft, item, combat art
		// or spell the unit cannot use would send the player to a rule their hostile does not
		// have. Traits and classes are deliberately not carries-checked: a trait can arrive
		// through an item grant (the Clan Champion's Throwing comes from its Spear).
		for (const { card, unit } of entries) {
			for (const segment of allSegments(card)) {
				const link = segment.link;
				if (!link) continue;
				if (link.type === 'skill') {
					expect(
						(unit.skills ?? []).map((ref) => ref.id),
						segment.text
					).toContain(link.id);
				} else if (link.type === 'spellcraft') {
					expect(
						(unit.spellcrafts ?? []).map((ref) => ref.id),
						segment.text
					).toContain(link.id);
				} else if (link.type === 'item') {
					expect(
						(unit.inventory ?? []).map((slot) => slot.id),
						segment.text
					).toContain(link.id);
				} else if (link.type === 'combat-art') {
					const ref = (unit.combatArts ?? []).find((candidate) => candidate.id === link.id);
					expect(ref, segment.text).toBeDefined();
					expect(ref?.level ?? 0, segment.text).toBeGreaterThanOrEqual(link.level ?? 1);
				} else if (link.type === 'spell') {
					const spell = spells.find((candidate) => candidate.id === link.id);
					expect(spell, segment.text).toBeDefined();
					const castable = (unit.spellcrafts ?? []).some(
						(ref) =>
							!!spell &&
							spell.group === ref.id &&
							spell.level <= ref.level &&
							affinityElements(unit).includes(spell.element)
					);
					expect(castable, `${segment.text} is not castable by ${unit.id}`).toBe(true);
				}
			}
		}
	});
});

describe('the Earth Elemental card', () => {
	const entry = entries.find((candidate) => candidate.unit.id === 'earth-elemental-tier-iii');

	it('is shipped, against the Tier III token', () => {
		expect(entry).toBeDefined();
		expect(entry?.unit.name).toBe('Earth Elemental, Tier III');
	});

	it('prints Movement Step then Action Step on the active side, 3 and 2 directives', () => {
		expect(entry?.card.active.steps.map((step) => step.title)).toEqual([
			'Movement Step',
			'Action Step'
		]);
		expect(entry?.card.active.steps.map((step) => step.directives.length)).toEqual([3, 2]);
		expect(entry?.card.active.targetPriority).toBe('Closest Model');
	});

	it('prints one Reaction Step of 4 directives on the reactive side', () => {
		expect(entry?.card.reactive.steps.map((step) => step.title)).toEqual(['Reaction Step']);
		expect(entry?.card.reactive.steps[0].directives).toHaveLength(4);
		expect(entry?.card.reactive.targetPriority).toBe('Activated model');
	});

	it('opens Rooting Embrace to the spells the elemental can actually cast', () => {
		if (!entry) return;
		const popup = hostileLinkPopup(
			{ type: 'spellcraft', id: 'rooting-embrace' },
			indexes,
			entry.unit,
			spells,
			itemIndex
		);
		expect(popup?.spells?.length).toBeGreaterThan(0);
		expect(popup?.spells?.every((row) => row.element === 'earth')).toBe(true);
	});
});

describe('the Water Elemental card', () => {
	const entry = entries.find((candidate) => candidate.unit.id === 'water-elemental-tier-iii');

	it('is shipped, against the Tier III token', () => {
		expect(entry).toBeDefined();
		expect(entry?.unit.name).toBe('Water Elemental, Tier III');
	});

	it('prints Movement Step (1) then Action Step (4) on the active side', () => {
		expect(entry?.card.active.steps.map((step) => step.title)).toEqual([
			'Movement Step',
			'Action Step'
		]);
		expect(entry?.card.active.steps.map((step) => step.directives.length)).toEqual([1, 4]);
		expect(entry?.card.active.targetPriority).toBe('Closest enemy');
	});

	it('prints one Reaction Step of 4 directives and both Special lines', () => {
		expect(entry?.card.reactive.steps.map((step) => step.title)).toEqual(['Reaction Step']);
		expect(entry?.card.reactive.steps[0].directives).toHaveLength(4);
		expect(entry?.card.reactive.targetPriority).toBe('Activated Model');
		expect(entry?.card.active.special).toBeDefined();
		expect(entry?.card.reactive.special).toBeDefined();
	});

	it('keeps the Ice Picks reroll parenthetical on both sides', () => {
		for (const side of [entry?.card.active, entry?.card.reactive]) {
			const text = (side?.steps ?? [])
				.flatMap((step) => step.directives)
				.flatMap((directive) => directive.action)
				.map((segment) => segment.text)
				.join('');
			expect(text).toContain('(reroll a miss or if beaten in Confrontation)');
		}
	});
});

describe('the Colossus card', () => {
	const entry = entries.find((candidate) => candidate.unit.id === 'colossus-tier-iv');

	it('is shipped, against the Tier IV token, with no Special on either side', () => {
		expect(entry).toBeDefined();
		expect(entry?.unit.name).toBe('Colossus, Tier IV');
		expect(entry?.card.active.special).toBeUndefined();
		expect(entry?.card.reactive.special).toBeUndefined();
	});

	it('prints Movement Step (3) then Action Step (1), and a Reaction Step of 3', () => {
		expect(entry?.card.active.steps.map((step) => step.title)).toEqual([
			'Movement Step',
			'Action Step'
		]);
		expect(entry?.card.active.steps.map((step) => step.directives.length)).toEqual([3, 1]);
		expect(entry?.card.active.targetPriority).toBe('Lowest AG');
		expect(entry?.card.reactive.steps.map((step) => step.title)).toEqual(['Reaction Step']);
		expect(entry?.card.reactive.steps[0].directives).toHaveLength(3);
		expect(entry?.card.reactive.targetPriority).toBe('Activated Model');
	});

	it('links both Taunt and Trample inside the one Run directive', () => {
		const run = entry?.card.active.steps[0].directives[1];
		const links = (run?.action ?? []).flatMap((segment) => (segment.link ? [segment.link] : []));
		expect(links).toEqual([
			{ type: 'skill', id: 'taunt' },
			{ type: 'trait', id: 'trample' }
		]);
	});
});

describe('the faction hostile cards', () => {
	/** As transcribed from the printed cards: step directive counts per side, priorities. */
	const EXPECTED = [
		{
			id: 'clan-champion',
			name: 'Clan Champion',
			priority: 'Without AP',
			active: [3, 3],
			reactive: [3],
			reactiveSpecial: false
		},
		{
			id: 'expeditionary-hierophant',
			name: 'Expeditionary Hierophant',
			priority: 'Closest Enemy',
			active: [3, 3],
			reactive: [4],
			reactiveSpecial: false
		},
		{
			id: 'vizier-of-conjurations',
			name: 'Vizier of Conjurations',
			priority: 'Closest Enemy',
			active: [2, 3],
			reactive: [1],
			reactiveSpecial: false
		},
		{
			id: 'night-temple-priestess',
			name: 'Night-Temple Priestess',
			priority: 'Enemy without AP',
			active: [3, 6],
			reactive: [1],
			reactiveSpecial: false
		},
		{
			id: 'nightshade',
			name: 'Nightshade',
			priority: 'Lowest HP',
			active: [2, 2],
			reactive: [3],
			reactiveSpecial: true
		}
	];

	it('lists the mission hostiles above the faction cards, pinned order first', () => {
		expect(entries.map((entry) => entry.unit.id)).toEqual([
			'earth-elemental-tier-iii',
			'water-elemental-tier-iii',
			'colossus-tier-iv',
			'amazon-gladiatrix',
			'clan-champion',
			'expeditionary-hierophant',
			'night-temple-priestess',
			'nightshade',
			'vizier-of-conjurations'
		]);
	});

	it('ships all five against their faction units, not the summon tokens', () => {
		for (const expected of EXPECTED) {
			const entry = entries.find((candidate) => candidate.unit.id === expected.id);
			expect(entry, expected.id).toBeDefined();
			expect(entry?.unit.name).toBe(expected.name);
			expect(units.summons.map((unit) => unit.id)).not.toContain(expected.id);
		}
	});

	it('prints each card’s steps, priorities and Special placement as transcribed', () => {
		for (const expected of EXPECTED) {
			const card = entries.find((candidate) => candidate.unit.id === expected.id)?.card;
			expect(card?.active.targetPriority, expected.id).toBe(expected.priority);
			expect(card?.reactive.targetPriority, expected.id).toBe('Activated Model');
			expect(
				card?.active.steps.map((step) => step.title),
				expected.id
			).toEqual(['Movement Step', 'Action Step']);
			expect(
				card?.active.steps.map((step) => step.directives.length),
				expected.id
			).toEqual(expected.active);
			expect(
				card?.reactive.steps.map((step) => step.title),
				expected.id
			).toEqual(['Reaction Step']);
			expect(
				card?.reactive.steps.map((step) => step.directives.length),
				expected.id
			).toEqual(expected.reactive);
			expect(card?.active.special, expected.id).toBeDefined();
			expect(card?.reactive.special !== undefined, expected.id).toBe(expected.reactiveSpecial);
		}
	});

	it('keeps the Vizier’s summon ladder as plain prose, naming no rules link', () => {
		const card = entries.find((candidate) => candidate.unit.id === 'vizier-of-conjurations')?.card;
		const summon = card?.active.steps[1].directives[1];
		expect(summon?.action.every((segment) => !segment.link)).toBe(true);
		expect(summon?.action.map((segment) => segment.text).join('')).toContain('Colossus');
	});
});

describe('the Amazon Gladiatrix card', () => {
	const entry = entries.find((candidate) => candidate.unit.id === 'amazon-gladiatrix');

	it('is shipped against the neutral pool, with a Special on both sides', () => {
		expect(entry).toBeDefined();
		expect(entry?.unit.name).toBe('Amazon Gladiatrix');
		expect(units.neutralUnits.map((unit) => unit.id)).toContain('amazon-gladiatrix');
		expect(entry?.card.active.special).toBeDefined();
		expect(entry?.card.reactive.special).toBeDefined();
	});

	it('prints Movement (1) and Action (2), a Reaction Step of 2, Highest OFF', () => {
		expect(entry?.card.active.steps.map((step) => step.directives.length)).toEqual([1, 2]);
		expect(entry?.card.active.targetPriority).toBe('Highest OFF');
		expect(entry?.card.reactive.steps.map((step) => step.directives.length)).toEqual([2]);
		expect(entry?.card.reactive.targetPriority).toBe('Activated Model');
	});

	it('links the Berserk ladder at the ranks the card prints, within her art level', () => {
		const links = [entry?.card.active, entry?.card.reactive]
			.flatMap((side) => side?.steps ?? [])
			.flatMap((step) => step.directives)
			.flatMap((directive) => directive.action)
			.flatMap((segment) => (segment.link?.type === 'combat-art' ? [segment.link] : []));
		expect(links.map((link) => link.level)).toEqual([1, 2, 3, 2]);
		expect(links.every((link) => link.id === 'berserk')).toBe(true);
	});
});
