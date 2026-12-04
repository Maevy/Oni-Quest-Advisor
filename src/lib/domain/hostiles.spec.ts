import { describe, expect, it } from 'vitest';
import { hostileEntries, hostileLinkPopup, type HostileBehaviourCard } from './hostiles';
import type {
	ArmyItemSpec,
	ArmyRulesIndexes,
	ArmyRulesSpec,
	ArmySpellSpec,
	ArmyStats,
	ArmyUnitContent,
	ArmyUnitSpec
} from './army';

const STATS: ArmyStats = {
	STA: 2,
	SPD: 4,
	OFF: 12,
	DEF: 14,
	ACC: 10,
	INT: 8,
	AG: 6,
	T: 16,
	ARM: 10,
	HP: 4,
	M: 20
};

function unit(id: string, name: string, extra: Partial<ArmyUnitSpec> = {}): ArmyUnitSpec {
	return { id, name, points: 0, limit: 0, stats: STATS, size: 'gigantic', classes: [], ...extra };
}

function side(priority: string): HostileBehaviourCard['active'] {
	return {
		targetPriority: priority,
		steps: [
			{ title: 'Movement Step', directives: [{ condition: 'Other', action: [{ text: 'Walk.' }] }] }
		]
	};
}

function card(unitId: string): HostileBehaviourCard {
	return { unitId, active: side('Closest Model'), reactive: side('Activated model') };
}

function content(summons: ArmyUnitSpec[], neutral: ArmyUnitSpec[] = []): ArmyUnitContent {
	return { factionUnits: {}, neutralUnits: neutral, mounts: [], summons };
}

const EMPTY_INDEXES: ArmyRulesIndexes = {
	classes: {},
	skills: {},
	traits: {},
	combatArts: {},
	spellcrafts: {}
};

describe('hostileEntries', () => {
	it('resolves a card against the summons pool and keeps its unit', () => {
		const elemental = unit('earth-elemental-tier-iii', 'Earth Elemental, Tier III');
		const entries = hostileEntries([card(elemental.id)], content([elemental]));
		expect(entries).toHaveLength(1);
		expect(entries[0].unit).toBe(elemental);
		expect(entries[0].card.unitId).toBe(elemental.id);
	});

	it('lists the pinned mission hostiles first, in their pinned order', () => {
		const colossus = unit('colossus-tier-iv', 'Colossus, Tier IV');
		const earth = unit('earth-elemental-tier-iii', 'Earth Elemental, Tier III');
		const water = unit('water-elemental-tier-iii', 'Water Elemental, Tier III');
		const entries = hostileEntries(
			[card(colossus.id), card(water.id), card(earth.id)],
			content([colossus, water, earth])
		);
		expect(entries.map((entry) => entry.unit.id)).toEqual([earth.id, water.id, colossus.id]);
	});

	it('sorts everything unpinned by name, after the pinned cards', () => {
		const champion = unit('clan-champion', 'Clan Champion');
		const nightshade = unit('nightshade', 'Nightshade');
		const earth = unit('earth-elemental-tier-iii', 'Earth Elemental, Tier III');
		const entries = hostileEntries(
			[card(nightshade.id), card(earth.id), card(champion.id)],
			content([nightshade, earth, champion])
		);
		expect(entries.map((entry) => entry.unit.id)).toEqual([earth.id, champion.id, nightshade.id]);
	});

	it('drops a card whose unit the content no longer has, rather than drawing it blank', () => {
		const elemental = unit('earth-elemental-tier-iii', 'Earth Elemental, Tier III');
		const entries = hostileEntries(
			[card('gone-elemental'), card(elemental.id)],
			content([elemental])
		);
		expect(entries.map((entry) => entry.unit.id)).toEqual([elemental.id]);
	});

	it('finds a hostile in the neutral pool too, but never among mounts', () => {
		const neutral = unit('some-neutral', 'A Neutral');
		const mount = unit('some-mount', 'A Mount');
		const withMount: ArmyUnitContent = { ...content([], [neutral]), mounts: [mount] };
		const entries = hostileEntries([card(neutral.id), card(mount.id)], withMount);
		expect(entries.map((entry) => entry.unit.id)).toEqual([neutral.id]);
	});
});

describe('hostileLinkPopup', () => {
	const elemental = unit('earth-elemental-tier-iii', 'Earth Elemental, Tier III', {
		skills: [{ id: 'hurl', level: 1 }],
		spellcrafts: [{ id: 'rooting-embrace', level: 2 }],
		traits: [{ id: 'affinity--element', level: 1, dynamicElements: ['Earth'] }]
	});

	const hurl: ArmyRulesSpec = {
		id: 'hurl',
		name: 'Hurl',
		levels: { 1: [{ text: 'Ranged attack.' }] }
	};

	it('resolves a skill link through the shared resolver', () => {
		const indexes = { ...EMPTY_INDEXES, skills: { hurl } };
		const popup = hostileLinkPopup({ type: 'skill', id: 'hurl' }, indexes, elemental, [], {});
		expect(popup?.title).toBe('Hurl');
		expect(popup?.sections[0].text).toEqual([{ text: 'Ranged attack.' }]);
	});

	it('resolves a spellcraft link to the spells this model can cast, at its own level', () => {
		const indexes = {
			...EMPTY_INDEXES,
			spellcrafts: { 'rooting-embrace': { id: 'rooting-embrace', name: 'Rooting Embrace' } }
		};
		const spell: ArmySpellSpec = {
			id: 'rooting-embrace-1',
			name: 'Rooting Embrace',
			group: 'rooting-embrace',
			element: 'earth',
			level: 1,
			effect: [{ text: 'Immobilize.' }]
		};
		const popup = hostileLinkPopup(
			{ type: 'spellcraft', id: 'rooting-embrace' },
			indexes,
			elemental,
			[spell],
			{}
		);
		// The unit carries the craft at level 2, so the title says II even though the link
		// names no level - the card speaks for this model, not for an abstract entry.
		expect(popup?.title).toBe('Rooting Embrace II');
		expect(popup?.spells?.map((row) => row.name)).toEqual(['Rooting Embrace']);
	});

	it('resolves an item link to its effect text', () => {
		const fists: ArmyItemSpec = {
			id: 'earthen-fists',
			name: 'Earthen Fists',
			category: 'weapon',
			effect: [{ text: 'Melee attack.' }]
		};
		const popup = hostileLinkPopup(
			{ type: 'item', id: 'earthen-fists' },
			EMPTY_INDEXES,
			elemental,
			[],
			{ 'earthen-fists': fists }
		);
		expect(popup?.title).toBe('Earthen Fists');
		expect(popup?.sections[0].text).toEqual([{ text: 'Melee attack.' }]);
	});

	it('resolves a named spell to one row, its costs against the card model', () => {
		const spell: ArmySpellSpec = {
			id: 'smite',
			name: 'Smite',
			group: 'hieromancy',
			element: 'divine',
			level: 3,
			effect: [{ text: 'A divine hit.' }],
			pw: { stat: 'INT', modifier: -3 }
		};
		const popup = hostileLinkPopup(
			{ type: 'spell', id: 'smite' },
			EMPTY_INDEXES,
			elemental,
			[spell],
			{}
		);
		expect(popup?.title).toBe('Smite');
		expect(popup?.spells).toHaveLength(1);
		expect(popup?.spells?.[0].pw).toBe('INT (8) -3');
		expect(popup?.spells?.[0].effect).toEqual([{ text: 'A divine hit.' }]);
	});

	it('returns null for a link nothing resolves, so the word stays plain', () => {
		expect(
			hostileLinkPopup({ type: 'skill', id: 'dodge' }, EMPTY_INDEXES, elemental, [], {})
		).toBeNull();
		expect(
			hostileLinkPopup({ type: 'item', id: 'gone' }, EMPTY_INDEXES, elemental, [], {})
		).toBeNull();
		expect(
			hostileLinkPopup({ type: 'spell', id: 'gone' }, EMPTY_INDEXES, elemental, [], {})
		).toBeNull();
		expect(
			hostileLinkPopup({ type: 'spellcraft', id: 'gone' }, EMPTY_INDEXES, elemental, [], {})
		).toBeNull();
	});
});
