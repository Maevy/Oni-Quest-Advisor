import { describe, expect, it } from 'vitest';
import { loadArmyFactions } from '$lib/data/armyFactions';
import { schemeFactionColor } from './factionAccent';

describe('schemeFactionColor', () => {
	it('matches the army configs for the five factions both id spaces share', () => {
		const shared = loadArmyFactions().filter(
			(faction) => faction.id !== 'oni-clans' && faction.id !== 'goblin-wartribes'
		);
		expect(shared).toHaveLength(5);
		for (const faction of shared) {
			expect(schemeFactionColor(faction.id)).toBe(faction.color);
		}
	});

	it('gives Monster Factions the Goblin mint hue, the ruled colour of the combined deck', () => {
		expect(schemeFactionColor('monster-factions')).toBe('#006F3D');
	});

	it('falls back to slate for an unknown faction', () => {
		expect(schemeFactionColor('ghost')).toBe('#94a3b8');
	});
});
