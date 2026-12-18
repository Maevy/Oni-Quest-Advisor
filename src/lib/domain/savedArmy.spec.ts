import { describe, expect, it } from 'vitest';
import {
	armyStatsEntries,
	groupSavedArmies,
	savedArmyFormat,
	sublistsForRoster,
	type ArmyView,
	type SavedArmy
} from './savedArmy';
import type { ArmyRosterRow, ArmyStats, ArmyUnitSpec } from './army';

function saved(id: string, factionId: SavedArmy['factionId'], createdAt: string): SavedArmy {
	return { id, name: id, factionId, code: 'a' + id, createdAt };
}

/** A save whose `format` holds a string the current type no longer names. */
function legacySaved(format: string): SavedArmy {
	const army = saved('legacy', 'helian-league', '2026-09-01T10:00:00.000Z');
	return { ...army, format: format as SavedArmy['format'] };
}

describe('savedArmyFormat', () => {
	it('reads a save without the field as standard', () => {
		expect(savedArmyFormat(saved('s1', 'helian-league', '2026-09-01T10:00:00.000Z'))).toBe(
			'standard'
		);
	});

	it('reads the stored format', () => {
		expect(savedArmyFormat(legacySaved('roster'))).toBe('roster');
		expect(savedArmyFormat(legacySaved('standard'))).toBe('standard');
	});

	it('reads the pre-rename tournament format as roster', () => {
		expect(savedArmyFormat(legacySaved('tournament'))).toBe('roster');
	});
});

describe('groupSavedArmies', () => {
	it('returns no groups for no armies', () => {
		expect(groupSavedArmies([], ['helian-league', 'empire-of-soga'])).toEqual([]);
	});

	it('groups by faction in the given order, skipping empty factions', () => {
		const armies = [
			saved('s1', 'empire-of-soga', '2026-09-01T10:00:00.000Z'),
			saved('s2', 'helian-league', '2026-09-02T10:00:00.000Z')
		];
		const groups = groupSavedArmies(armies, [
			'helian-league',
			'coalition-of-thenion',
			'empire-of-soga'
		]);
		expect(groups.map((group) => group.factionId)).toEqual(['helian-league', 'empire-of-soga']);
	});

	it('orders armies within a group newest first', () => {
		const armies = [
			saved('old', 'helian-league', '2026-08-01T10:00:00.000Z'),
			saved('new', 'helian-league', '2026-09-01T10:00:00.000Z'),
			saved('mid', 'helian-league', '2026-08-15T10:00:00.000Z')
		];
		const groups = groupSavedArmies(armies, ['helian-league']);
		expect(groups[0].armies.map((army) => army.id)).toEqual(['new', 'mid', 'old']);
	});

	it('ignores armies of factions not in the order list', () => {
		const armies = [saved('s1', 'sand-kingdoms', '2026-09-01T10:00:00.000Z')];
		expect(groupSavedArmies(armies, ['helian-league'])).toEqual([]);
	});
});

describe('sublistsForRoster', () => {
	function sublist(id: string, rosterId: string, createdAt: string): SavedArmy {
		return { ...saved(id, 'helian-league', createdAt), format: 'standard', rosterId };
	}

	it('returns nothing when no save points at the roster', () => {
		const armies = [saved('s1', 'helian-league', '2026-09-01T10:00:00.000Z')];
		expect(sublistsForRoster(armies, 'r1')).toEqual([]);
	});

	it('returns only the sublists of the given roster, newest first', () => {
		const armies = [
			sublist('old', 'r1', '2026-08-01T10:00:00.000Z'),
			sublist('other', 'r2', '2026-09-01T10:00:00.000Z'),
			sublist('new', 'r1', '2026-09-01T10:00:00.000Z'),
			saved('plain', 'helian-league', '2026-09-02T10:00:00.000Z')
		];
		expect(sublistsForRoster(armies, 'r1').map((army) => army.id)).toEqual(['new', 'old']);
	});
});

// --- The Stats column projection: the flower board's order, rows and summons alike. ---

const STATS: ArmyStats = {
	STA: 2,
	SPD: 4,
	OFF: 10,
	DEF: 10,
	ACC: 8,
	INT: 8,
	AG: 6,
	T: 15,
	ARM: 5,
	HP: 3,
	M: 20
};

function unit(id: string, name: string): ArmyUnitSpec {
	return { id, name, points: 0, limit: 0, stats: STATS, size: 'medium', classes: ['creature'] };
}

function row(entryId: string, name: string): ArmyRosterRow {
	return {
		entryId,
		unitId: entryId,
		name,
		points: 10,
		mounted: false,
		effectiveStats: STATS,
		effectiveSize: 'medium',
		upgradedUnit: unit(entryId, name),
		baseStats: unit(entryId, name).stats,
		effectiveUnit: unit(entryId, name),
		upgrades: [],
		itemOverrides: {}
	};
}

const gargoyle = unit('gargoyle-tier-i', 'Gargoyle, Tier I');
const bonewalker = unit('bonewalker', 'Bonewalker, Tier I');

const VIEW: ArmyView = {
	army: { name: 'Test List', factionId: 'sand-kingdoms', code: 'a000:0' },
	rows: [row('vizier', 'Vizier of Conjurations'), row('guard', 'Guard')],
	picks: [],
	summons: [],
	faction: { id: 'sand-kingdoms', name: 'Sand Kingdoms', color: '#1', logo: 's' },
	upgradeIndex: {},
	classIndex: {},
	skillIndex: {},
	traitIndex: {},
	combatArtIndex: {},
	spellcraftIndex: {},
	spells: [],
	stratagemIndex: {},
	itemIndex: {},
	vitality: {}
};

function viewWith(summons: ArmyView['summons']): ArmyView {
	return { ...VIEW, summons };
}

/** The entry ids in projection order, whichever kind each entry is. */
function entryIds(view: ArmyView): string[] {
	return armyStatsEntries(view).map((entry) =>
		entry.kind === 'copy' ? entry.row.entryId : entry.summon.id
	);
}

describe('armyStatsEntries', () => {
	it('returns nothing for an empty view', () => {
		expect(armyStatsEntries({ ...VIEW, rows: [] })).toEqual([]);
	});

	it('keeps copies in list order when nothing was summoned', () => {
		expect(entryIds(VIEW)).toEqual(['vizier', 'guard']);
	});

	it('hangs each summon below the copy that called it', () => {
		const view = viewWith([
			{ id: 'summon-1', summonerId: 'vizier', unit: gargoyle },
			{ id: 'summon-2', summonerId: 'guard', unit: bonewalker }
		]);
		expect(entryIds(view)).toEqual(['vizier', 'summon-1', 'guard', 'summon-2']);
	});

	it('follows a chain depth-first, so a creature that called one takes it along', () => {
		const view = viewWith([
			{ id: 'summon-1', summonerId: 'vizier', unit: gargoyle },
			{ id: 'summon-2', summonerId: 'summon-1', unit: bonewalker }
		]);
		expect(entryIds(view)).toEqual(['vizier', 'summon-1', 'summon-2', 'guard']);
	});

	it('appends a creature whose summoner is not on the board', () => {
		const view = viewWith([{ id: 'summon-1', summonerId: 'gone', unit: gargoyle }]);
		expect(entryIds(view)).toEqual(['vizier', 'guard', 'summon-1']);
	});

	it('places a looping chain once instead of recursing forever', () => {
		const view = viewWith([
			{ id: 'summon-1', summonerId: 'summon-2', unit: gargoyle },
			{ id: 'summon-2', summonerId: 'summon-1', unit: bonewalker }
		]);
		expect(entryIds(view)).toEqual(['vizier', 'guard', 'summon-1', 'summon-2']);
	});

	it('tags each entry with its kind, so a summon never reads as a roster copy', () => {
		const view = viewWith([{ id: 'summon-1', summonerId: 'vizier', unit: gargoyle }]);
		expect(armyStatsEntries(view).map((entry) => entry.kind)).toEqual(['copy', 'summon', 'copy']);
	});
});
