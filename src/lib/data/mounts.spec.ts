import { describe, expect, it } from 'vitest';
import type { ArmyUnitSpec } from '$lib/domain';
import { effectiveMountedUnit } from '$lib/domain';
import { loadArmyItems, loadArmySkills, loadArmyTraits, loadArmyUnits } from './units';

const content = await loadArmyUnits();
const items = await loadArmyItems();
const skills = await loadArmySkills();
const traits = await loadArmyTraits();

/** Everything a player can recruit - the two buckets a rider can live in. */
const recruitable: ArmyUnitSpec[] = [
	...Object.values(content.factionUnits).flatMap((units) => units ?? []),
	...content.neutralUnits
];

const riders = recruitable.filter((unit) => unit.mount !== undefined);

/** Every rider paired with its resolved mount: the pairs a mounted model is built from. */
const pairs = riders.flatMap((rider) => {
	const resolved = content.mounts.find((candidate) => candidate.id === rider.mount?.unitId);
	return resolved ? [{ rider, mount: resolved }] : [];
});

const skillIds = new Set(skills.map((entry) => entry.id));
const traitIds = new Set(traits.map((entry) => entry.id));
const itemIds = new Set(items.map((item) => item.id));
const idsOf = (refs: { id: string }[] | undefined) => (refs ?? []).map((ref) => ref.id);

/**
 * The one pairing the catalog holds today. Pinned because a mount's rules reach the player only
 * through the merge: a dump that renames or drops one of them would otherwise leave the mounted
 * model silently short of the Bite & Claws, Skills and Traits the card promises.
 */
const LUPUS_REX = {
	rider: 'slayer-dragon',
	mount: 'lupus-rex',
	skills: ['hit-and-retreat'],
	traits: ['acute-senses', 'vigilance'],
	items: ['bite-and-claws']
};

describe('mount content', () => {
	it('resolves every rider mount option against the mount catalog', () => {
		expect(riders.length, 'the catalog has at least one mountable unit').toBeGreaterThan(0);
		expect(pairs, 'a dangling mount id would drop the merge and the stat overrides').toHaveLength(
			riders.length
		);
	});

	it('carries the mount points and size on the rider, matching the mount itself', () => {
		// The rider's copy is what the cost gate and effectiveUnitSize read when no mounts list
		// is at hand, so a dump that edits one without the other splits the model in two.
		for (const { rider, mount } of pairs) {
			expect(rider.mount?.points, `${rider.id} points`).toBe(mount.points);
			expect(rider.mount?.size, `${rider.id} size`).toBe(mount.size);
		}
	});

	it('gives every mount rule and weapon an entry the card can resolve', () => {
		// An unresolvable id renders nothing at all: the card drops it, so the rule is invisible
		// rather than wrong - the same silent fallback ruleLinks.spec.ts guards for rich text.
		for (const { mount } of pairs) {
			for (const id of idsOf(mount.skills))
				expect(skillIds, `${mount.id} skill ${id}`).toContain(id);
			for (const id of idsOf(mount.traits))
				expect(traitIds, `${mount.id} trait ${id}`).toContain(id);
			for (const slot of mount.inventory ?? []) {
				expect(itemIds, `${mount.id} item ${slot.id}`).toContain(slot.id);
			}
		}
	});

	it('merges the whole mount into the model that rides it', () => {
		for (const { rider, mount } of pairs) {
			const merged = effectiveMountedUnit(rider, mount);
			for (const id of idsOf(mount.skills)) expect(idsOf(merged.skills), rider.id).toContain(id);
			for (const id of idsOf(mount.traits)) expect(idsOf(merged.traits), rider.id).toContain(id);
			for (const slot of mount.inventory ?? []) {
				expect(idsOf(merged.inventory), rider.id).toContain(slot.id);
			}
			for (const id of idsOf(rider.skills)) expect(idsOf(merged.skills), rider.id).toContain(id);
			for (const slot of rider.inventory ?? []) {
				expect(idsOf(merged.inventory), rider.id).toContain(slot.id);
			}
		}
	});

	it('still holds the Lupus Rex pairing the app ships', () => {
		const pair = pairs.find(
			(candidate) =>
				candidate.rider.id === LUPUS_REX.rider && candidate.mount.id === LUPUS_REX.mount
		);
		expect(pair, 'the Slayer Dragoon rides the Lupus Rex').toBeDefined();
		expect(idsOf(pair!.mount.skills).sort()).toEqual([...LUPUS_REX.skills].sort());
		expect(idsOf(pair!.mount.traits).sort()).toEqual([...LUPUS_REX.traits].sort());
		expect(idsOf(pair!.mount.inventory).sort()).toEqual([...LUPUS_REX.items].sort());

		const merged = effectiveMountedUnit(pair!.rider, pair!.mount);
		expect(idsOf(merged.inventory)).toContain('bite-and-claws');
		expect(merged.inventorySpace, "the rider's own capacity").toBe(pair!.rider.inventorySpace);
		expect(merged.classes, 'the mount class stays off the rider').toEqual(pair!.rider.classes);
	});
});
