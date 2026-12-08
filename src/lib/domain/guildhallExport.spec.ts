import { describe, expect, it } from 'vitest';
import { loadArmyUpgrades } from '$lib/data/units';
import type { ArmyItemSpec, ArmyRosterRow, ArmyStats, ArmyUnitSpec, ArmyUpgradeSpec } from './army';
import {
	buildGuildhallArmy,
	GUILDHALL_ROSTER_CAP,
	GUILDHALL_STANDARD_CAP,
	GUILDHALL_STRUCTURE_VERSION,
	WRITTEN_EFFECT_KINDS,
	type GuildhallCatalog,
	type GuildhallExportInput,
	type Json
} from './guildhallExport';

const STAT_KEYS = ['STA', 'SPD', 'OFF', 'DEF', 'ACC', 'INT', 'AG', 'T', 'ARM', 'HP', 'M'] as const;

function stats(overrides: Partial<ArmyStats> = {}): ArmyStats {
	const base = {
		STA: 2,
		SPD: 6,
		OFF: 16,
		DEF: 13,
		ACC: 11,
		INT: 11,
		AG: 14,
		T: 12,
		ARM: 3,
		HP: 2,
		M: 12
	} as ArmyStats;
	return { ...base, ...overrides };
}

function unit(overrides: Partial<ArmyUnitSpec> = {}): ArmyUnitSpec {
	return {
		id: 'test-knight',
		producerId: 84,
		name: 'Test Knight',
		points: 23,
		limit: 1,
		stats: stats(),
		size: 'medium',
		classes: ['warrior'],
		...overrides
	} as ArmyUnitSpec;
}

function upgrade(overrides: Partial<ArmyUpgradeSpec> = {}): ArmyUpgradeSpec {
	return {
		id: 'devotion-anras-coalition-of-thenion',
		producerId: 28,
		name: 'Devotion: Anras',
		cost: 2,
		description: [],
		effects: [{ kind: 'stat', changes: { DEF: 1 } }],
		...overrides
	} as ArmyUpgradeSpec;
}

function item(overrides: Partial<ArmyItemSpec> = {}): ArmyItemSpec {
	return {
		id: 'mastercrafted-sword',
		producerId: 94,
		name: 'Mastercrafted Sword',
		category: 'weapon',
		effect: [],
		...overrides
	} as ArmyItemSpec;
}

function row(overrides: Partial<ArmyRosterRow> = {}): ArmyRosterRow {
	const baseUnit = unit();
	return {
		entryId: 'e1',
		unitId: baseUnit.id,
		name: baseUnit.name,
		points: baseUnit.points,
		mounted: false,
		effectiveStats: baseUnit.stats,
		effectiveSize: baseUnit.size,
		upgradedUnit: baseUnit,
		baseStats: baseUnit.stats,
		upgrades: [],
		itemOverrides: {},
		...overrides
	} as ArmyRosterRow;
}

/**
 * A producer character in their shape. Only the leaves the export touches need to be realistic;
 * the rest stands in for the description and image bulk we copy through untouched.
 */
function producerCharacter(overrides: Record<string, Json> = {}): Json {
	const statline: Record<string, Json> = { id: 84 };
	STAT_KEYS.forEach((key, index) => {
		statline[key] = { id: 600 + index, prefix: null, value: 1 };
	});
	return {
		id: 84,
		attributes: {
			name: 'Test Knight',
			code: 'TEST_KNIGHT',
			recruitment_cost: 23,
			// Stands in for the ~20KB of description and image metadata we must not disturb.
			bulk: 'verbatim-producer-payload',
			attributes: statline,
			size_info: { id: 84, size: 'Medium' },
			mount_character: { data: null },
			spellcrafts: [],
			traits: [],
			// The four rule arrays are `{data:[...]}` wrappers and are present on every real
			// character - `{data:[]}` when empty - in the dump and in all eight exports alike. The
			// serializer relies on that when appending a grant, so the fixture has to carry them too.
			classes: { data: [{ id: 7, attributes: { name: 'WARRIOR', code: 'WARRIOR' } }] },
			skills: { data: [] },
			combat_arts: { data: [] },
			stratagems: { data: [] },
			inventory: { id: 84, space: 4, items: [] },
			appliedArmyCharacterUpgrades: [],
			...overrides
		}
	} as Json;
}

function producerUpgrade(): Json {
	return {
		id: 28,
		attributes: { name: 'Devotion: Anras', code: 'DEVOTION_ANRAS', cost: 2 }
	} as Json;
}

function catalog(overrides: Partial<GuildhallCatalog> = {}): GuildhallCatalog {
	return {
		characters: { 84: producerCharacter(), 53: producerCharacter() },
		upgrades: { 28: producerUpgrade() },
		items: {
			94: { id: 94, attributes: { name: 'Mastercrafted Sword', code: 'MASTERCRAFTED_SWORD' } }
		},
		factions: {
			'coalition-of-thenion': {
				id: 10,
				attributes: { name: 'Coalition of Thenion', code: 'COALITION_OF_THENION' }
			}
		},
		elements: {
			// Both entries mirror the producer's elementList, which nests every spell of the element.
			// `Elder` deliberately carries a `name` the base character's innate Elder does not, so an
			// assertion can tell which source an emitted element came from: inherited elements must
			// arrive without it, granted ones with the whole catalog object.
			Fire: { id: 3, attributes: { code: 'FIRE', name: 'Fire', spells: { data: [{ id: 44 }] } } },
			Elder: { id: 1, attributes: { code: 'ELDER', name: 'Elder' } }
		},
		// Mirrors their traitGroupList entry for POISON (group id 46, levels at ids 58 and 59), which
		// is the group the Nightshade + Poisoned Weapons export used. The group keeps its own nested
		// per-level `traits`, and the granted entry's injected `trait_group` keeps it too.
		traitGroups: {
			poison: {
				id: 46,
				attributes: {
					name: 'Poison',
					code: 'POISON',
					description: 'Poison rules text',
					traits: {
						data: [
							{ id: 58, attributes: { description: 'WEAK POISON', level: 1, name__: 'Poison 1' } },
							{ id: 59, attributes: { description: 'STRONG POISON', level: 2, name__: 'Poison 2' } }
						]
					}
				}
			}
		},
		// Classes and stratagems are flat rows; skills and combat arts nest their per-level entries.
		// Stratagems are keyed by slug(name) - "Advance!" -> "advance" - because their codes are
		// unreliable, while the other three key by kebab(code).
		classes: {
			armsmaster: { id: 11, attributes: { name: 'ARMSMASTER', code: 'ARMSMASTER' } }
		},
		skillGroups: {
			climbing: {
				id: 36,
				attributes: {
					name: 'Climbing',
					code: 'CLIMBING',
					description: 'Climbing rules text',
					skills: {
						data: [{ id: 44, attributes: { description: 'CLIMB', level: 1, name__: 'Climbing 1' } }]
					}
				}
			}
		},
		combatArtGroups: {
			fencing: {
				id: 8,
				attributes: {
					name: 'Fencing',
					code: 'FENCING',
					description: 'Fencing rules text',
					combat_arts: {
						data: [
							{ id: 26, attributes: { description: 'FENCING 1', level: 1, name__: 'Fencing 1' } },
							{ id: 29, attributes: { description: 'FENCING 2', level: 2, name__: 'Fencing 2' } }
						]
					}
				}
			}
		},
		stratagems: {
			advance: { id: 16, attributes: { name: 'Advance!', code: 'ADVANCE', type: 'authority' } },
			'back-to-back': {
				id: 17,
				attributes: { name: 'Back to Back', code: 'BACK_TO_BACK', type: 'authority' }
			}
		},
		...overrides
	};
}

function build(overrides: Partial<GuildhallExportInput> = {}) {
	const input: GuildhallExportInput = {
		rows: [row()],
		format: 'standard',
		catalog: catalog(),
		itemIndex: { 'mastercrafted-sword': item() },
		upgradeIndex: { 'devotion-anras-coalition-of-thenion': upgrade() },
		options: { armyName: 'Test Army', armyId: 1789401602244, factionId: 'coalition-of-thenion' },
		...overrides
	};
	const result = buildGuildhallArmy(input);
	if (!result.ok) throw new Error(`expected success, got ${JSON.stringify(result.error)}`);
	return result.document as Record<string, Json>;
}

const charactersOf = (doc: Record<string, Json>) => doc.armyCharacterList as Record<string, Json>[];
const attrsOf = (entry: Record<string, Json>) => entry.attributes as Record<string, Json>;
const statValue = (entry: Record<string, Json>, key: string) => {
	const statline = attrsOf(entry).attributes as Record<string, Json>;
	return (statline[key] as Record<string, Json>).value;
};

describe('buildGuildhallArmy - document shell', () => {
	it('emits their top-level shape with the caps, version and injected identity', () => {
		const doc = build();
		expect(doc.armyName).toBe('Test Army');
		expect(doc.armyId).toBe(1789401602244);
		expect(doc.armyPts).toBe(GUILDHALL_STANDARD_CAP);
		expect(doc.rosterPts).toBe(GUILDHALL_ROSTER_CAP);
		expect(doc.config).toEqual({ meta: { structureVersion: GUILDHALL_STRUCTURE_VERSION } });
		expect(doc.faction).toEqual({
			id: 10,
			attributes: { name: 'Coalition of Thenion', code: 'COALITION_OF_THENION' }
		});
		expect(doc.bonuses).toEqual({ upgradesCostDecreaseValue: 0 });
	});

	it('maps our standard format onto their NORMAL mode with an empty roster', () => {
		const doc = build({ format: 'standard' });
		expect(doc.mode).toBe('NORMAL');
		expect(doc.roster).toEqual({ characterList: [], upgradeList: [] });
		expect(charactersOf(doc)).toHaveLength(1);
	});

	it('maps our roster format onto TOURNAMENT with an empty armyCharacterList', () => {
		const doc = build({
			format: 'roster',
			options: {
				armyName: 'Roster',
				armyId: 1,
				factionId: 'coalition-of-thenion',
				rosterUpgradeIds: ['devotion-anras-coalition-of-thenion']
			}
		});
		expect(doc.mode).toBe('TOURNAMENT');
		expect(doc.armyCharacterList).toEqual([]);
		const roster = doc.roster as Record<string, Json>;
		expect(roster.characterList).toHaveLength(1);
		expect(roster.upgradeList).toEqual([producerUpgrade()]);
	});

	it('repeats a roster upgrade once per copy rather than aggregating it', () => {
		const doc = build({
			format: 'roster',
			options: {
				armyName: 'Roster',
				armyId: 1,
				factionId: 'coalition-of-thenion',
				rosterUpgradeIds: [
					'devotion-anras-coalition-of-thenion',
					'devotion-anras-coalition-of-thenion'
				]
			}
		});
		const roster = doc.roster as Record<string, Json>;
		expect(roster.upgradeList).toEqual([producerUpgrade(), producerUpgrade()]);
	});
});

describe('buildGuildhallArmy - copies and mounts', () => {
	it('writes one array entry per copy, since copies duplicate where upgrades aggregate', () => {
		const doc = build({ rows: [row({ entryId: 'e1' }), row({ entryId: 'e2' })] });
		expect(charactersOf(doc)).toHaveLength(2);
	});

	it('emits a mounted copy as rider then mount, as two unlinked entries', () => {
		const mount = unit({ id: 'lupus-rex', producerId: 53, name: 'Lupus Rex' });
		const doc = build({
			rows: [
				row({
					mounted: true,
					mount,
					// The rider's own stats, deliberately not the combined effectiveStats.
					upgradedUnit: unit(),
					effectiveStats: stats({ SPD: 9 })
				})
			]
		});
		const entries = charactersOf(doc);
		expect(entries).toHaveLength(2);
		expect((entries[0].attributes as Record<string, Json>).code).toBe('TEST_KNIGHT');
		expect((attrsOf(entries[1]) as Record<string, Json>).code).toBe('TEST_KNIGHT');
		// Neither entry carries the mount's contribution: their app combines them at display time,
		// so writing effectiveStats here would double-count the mount.
		expect(statValue(entries[0], 'SPD')).toBe(6);
	});

	it("writes the rider's own inventory, never the mount-merged model", () => {
		// The card's `effectiveUnit` folds the mount's Bite & Claws into the model. Their format
		// keeps rider and mount apart, so serializing the merged spec would hand them the weapon
		// twice - and `bite-and-claws` is deliberately absent from the fixture's itemIndex, so a
		// serializer that reached for it fails the build instead of quietly writing one item too
		// many.
		const doc = build({
			rows: [
				row({
					mounted: true,
					mount: unit({ id: 'lupus-rex', producerId: 53 }),
					upgradedUnit: unit({ inventory: [{ id: 'mastercrafted-sword', qty: 1 }] }),
					effectiveUnit: unit({
						inventory: [
							{ id: 'mastercrafted-sword', qty: 1 },
							{ id: 'bite-and-claws', qty: 1 }
						]
					})
				})
			]
		});
		const inventory = attrsOf(charactersOf(doc)[0]).inventory as Record<string, Json>;
		expect(inventory.items as Record<string, Json>[]).toHaveLength(1);
	});

	// The default fixture's mount already carries appliedArmyCharacterUpgrades, which is why the
	// rest of this suite missed it: the real Lupus Rex object has no such key, and only a round-trip
	// against Freecompany's own export showed that theirs adds `[]` to every standard-format
	// character, mounts included.
	const bareMount = () => {
		const mount = producerCharacter({ code: 'LUPUS_REX' }) as { attributes: Record<string, Json> };
		delete mount.attributes.appliedArmyCharacterUpgrades;
		return mount as unknown as Json;
	};
	const mountedRow = () => [
		row({ mounted: true, mount: unit({ id: 'lupus-rex', producerId: 53 }), upgradedUnit: unit() })
	];

	it('gives a mount entry the empty upgrade key their standard exports carry', () => {
		const doc = build({
			catalog: catalog({ characters: { 84: producerCharacter(), 53: bareMount() } }),
			rows: mountedRow()
		});
		const mountEntry = charactersOf(doc)[1];
		expect(attrsOf(mountEntry).code).toBe('LUPUS_REX');
		expect(attrsOf(mountEntry).appliedArmyCharacterUpgrades).toEqual([]);
	});

	it('omits that key on a mount entry in roster format, like every other roster unit', () => {
		const doc = build({
			format: 'roster',
			catalog: catalog({ characters: { 84: producerCharacter(), 53: bareMount() } }),
			rows: mountedRow()
		});
		const roster = doc.roster as Record<string, Json>;
		const entries = roster.characterList as Record<string, Json>[];
		expect(entries).toHaveLength(2);
		expect(Object.keys(attrsOf(entries[1]))).not.toContain('appliedArmyCharacterUpgrades');
	});
});

describe('buildGuildhallArmy - patching the verbatim producer object', () => {
	it('copies untouched fields through and changes only the stat values', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ stats: stats({ DEF: 9 }) }) })]
		});
		const entry = charactersOf(doc)[0];
		const attrs = attrsOf(entry);
		expect(attrs.bulk).toBe('verbatim-producer-payload');
		expect(attrs.code).toBe('TEST_KNIGHT');
		expect(attrs.mount_character).toEqual({ data: null });
		expect(statValue(entry, 'DEF')).toBe(9);
		// The per-stat producer row id survives; only `value` is ours.
		const statline = attrs.attributes as Record<string, Json>;
		expect((statline.DEF as Record<string, Json>).id).toBe(603);
		expect(statValue(entry, 'STA')).toBe(2);
	});

	it('bumps a spellcraft level without refreshing the stale name__ cache', () => {
		const withSpellcraft = producerCharacter({
			spellcrafts: [
				{
					id: 20,
					level: 3,
					name__: 'Art of Sorcery, lvl 3',
					spell_group: { data: { id: 16, attributes: { code: 'ART_OF_SORCERY' } } }
				}
			]
		});
		const doc = build({
			catalog: catalog({ characters: { 84: withSpellcraft, 53: producerCharacter() } }),
			rows: [
				row({
					upgradedUnit: unit({ spellcrafts: [{ id: 'art-of-sorcery', level: 4 }] })
				})
			]
		});
		const spellcrafts = attrsOf(charactersOf(doc)[0]).spellcrafts as Record<string, Json>[];
		expect(spellcrafts[0].level).toBe(4);
		expect(spellcrafts[0].name__).toBe('Art of Sorcery, lvl 3');
		expect(spellcrafts[0].id).toBe(20);
	});

	/** A character carrying one Affinity (Element) trait whose innate element is Elder. */
	const affinityCharacter = () =>
		producerCharacter({
			traits: [
				{
					id: 245,
					dynamic_value: null,
					name__: null,
					// The innate element as the character object carries it: no `spells`.
					dynamic_elements: { data: [{ id: 1, attributes: { code: 'ELDER' } }] },
					trait: {
						data: {
							id: 31,
							attributes: {
								level: 1,
								trait_group: { data: { id: 20, attributes: { code: 'AFFINITY__ELEMENT' } } }
							}
						}
					}
				}
			]
		});

	const affinityRows = (dynamicElements: string[]) => [
		row({
			upgradedUnit: unit({
				// Note the double hyphen: their code is AFFINITY__ELEMENT, and kebab() maps each
				// underscore to one hyphen, so collapsing repeats would miss it.
				traits: [{ id: 'affinity--element', level: 2, dynamicElements }]
			})
		})
	];

	it('keeps an inherited element verbatim and takes only a granted one from the catalog', () => {
		const doc = build({
			catalog: catalog({ characters: { 84: affinityCharacter(), 53: producerCharacter() } }),
			rows: affinityRows(['Elder', 'Fire'])
		});
		const traits = attrsOf(charactersOf(doc)[0]).traits as Record<string, Json>[];
		expect(traits[0].id).toBe(245);
		// Elder came with the model, so it is the base object untouched and has no `spells`. Fire was
		// granted, so it is the catalog element with `spells` intact - that is how their own builder
		// writes it. Academy Expeditioner after Elemental Lineage is [ELDER bare, WATER with 20].
		expect(traits[0].dynamic_elements).toEqual({
			data: [
				{ id: 1, attributes: { code: 'ELDER' } },
				{ id: 3, attributes: { code: 'FIRE', name: 'Fire', spells: { data: [{ id: 44 }] } } }
			]
		});
		const traitData = (traits[0].trait as Record<string, Json>).data as Record<string, Json>;
		expect((traitData.attributes as Record<string, Json>).level).toBe(2);
	});

	it('drops a replaced element and writes the new one from the catalog', () => {
		const doc = build({
			catalog: catalog({ characters: { 84: affinityCharacter(), 53: producerCharacter() } }),
			rows: affinityRows(['Fire'])
		});
		const traits = attrsOf(charactersOf(doc)[0]).traits as Record<string, Json>[];
		// Mana Catalyst replaces rather than appends, so the inherited Elder is gone and Earth-or-here
		// Fire arrives full size from elementList.
		expect(traits[0].dynamic_elements).toEqual({
			data: [{ id: 3, attributes: { code: 'FIRE', name: 'Fire', spells: { data: [{ id: 44 }] } } }]
		});
	});

	// Ground truth is the Nightshade + Poisoned Weapons export, whose base traits are empty so the
	// whole entry is new. This is the shape that could only be learned from a real file.
	it('builds a granted trait from the group, with no outer join-row id', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ traits: [{ id: 'poison', level: 1 }] }) })]
		});
		const traits = attrsOf(charactersOf(doc)[0]).traits as Record<string, Json>[];
		expect(traits).toHaveLength(1);
		expect(traits[0].id).toBeUndefined();
		expect(traits[0].dynamic_value).toBeNull();
		expect(traits[0].dynamic_elements).toEqual({ data: [] });

		const data = (traits[0].trait as Record<string, Json>).data as Record<string, Json>;
		expect(data.id).toBe(58);
		const attributes = data.attributes as Record<string, Json>;
		expect(attributes.level).toBe(1);
		expect(attributes.name__).toBe('Poison 1');
		expect(attributes.description).toBe('WEAK POISON');
		// The injected group keeps its own nested per-level traits - they do not trim it here,
		// unlike the element objects they do.
		const group = (attributes.trait_group as Record<string, Json>).data as Record<string, Json>;
		expect(group.id).toBe(46);
		const groupAttrs = group.attributes as Record<string, Json>;
		expect(groupAttrs.code).toBe('POISON');
		expect(groupAttrs.traits).toBeTruthy();
	});

	it('picks the level entry matching the ref rather than the first one', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ traits: [{ id: 'poison', level: 2 }] }) })]
		});
		const traits = attrsOf(charactersOf(doc)[0]).traits as Record<string, Json>[];
		const data = (traits[0].trait as Record<string, Json>).data as Record<string, Json>;
		expect(data.id).toBe(59);
		expect((data.attributes as Record<string, Json>).name__).toBe('Poison 2');
	});

	it('appends a granted trait after the ones the model was born with', () => {
		const doc = build({
			catalog: catalog({ characters: { 84: affinityCharacter(), 53: producerCharacter() } }),
			rows: [
				row({
					upgradedUnit: unit({
						traits: [
							{ id: 'affinity--element', level: 1, dynamicElements: ['Elder'] },
							{ id: 'poison', level: 1 }
						]
					})
				})
			]
		});
		const traits = attrsOf(charactersOf(doc)[0]).traits as Record<string, Json>[];
		expect(traits).toHaveLength(2);
		// Innate first, still carrying its join-row id; granted appended without one. Reordering the
		// innate traits would add noise to every round-trip diff.
		expect(traits[0].id).toBe(245);
		expect(traits[1].id).toBeUndefined();
	});

	it('keeps an existing inventory row id and patches its QTY', () => {
		const withItem = producerCharacter({
			inventory: {
				id: 84,
				space: 4,
				items: [
					{
						id: 129,
						QTY: 1,
						name__: 'Mastercrafted Sword, QTY 1',
						item: { data: { id: 94, attributes: { code: 'MASTERCRAFTED_SWORD' } } }
					}
				]
			}
		});
		const doc = build({
			catalog: catalog({ characters: { 84: withItem, 53: producerCharacter() } }),
			rows: [
				row({
					upgradedUnit: unit({
						inventorySpace: 4,
						inventory: [{ id: 'mastercrafted-sword', qty: 2 }]
					})
				})
			]
		});
		const inventory = attrsOf(charactersOf(doc)[0]).inventory as Record<string, Json>;
		const items = inventory.items as Record<string, Json>[];
		expect(items).toHaveLength(1);
		expect(items[0].id).toBe(129);
		expect(items[0].QTY).toBe(2);
		expect(items[0].name__).toBe('Mastercrafted Sword, QTY 1');
	});

	it('writes an upgrade-granted item bare, with no join-row id', () => {
		const doc = build({
			rows: [
				row({
					upgradedUnit: unit({ inventory: [{ id: 'mastercrafted-sword', qty: 1 }] })
				})
			]
		});
		const inventory = attrsOf(charactersOf(doc)[0]).inventory as Record<string, Json>;
		const items = inventory.items as Record<string, Json>[];
		expect(items).toEqual([
			{
				item: {
					data: { id: 94, attributes: { name: 'Mastercrafted Sword', code: 'MASTERCRAFTED_SWORD' } }
				},
				QTY: 1
			}
		]);
		expect(items[0].id).toBeUndefined();
		expect(items[0].name__).toBeUndefined();
	});
});

describe('buildGuildhallArmy - upgrades', () => {
	it('aggregates repeated upgrades into one entry with a QTY, and omits the outer id', () => {
		const picked = [upgrade(), upgrade()];
		const doc = build({ rows: [row({ upgrades: picked })] });
		const applied = attrsOf(charactersOf(doc)[0]).appliedArmyCharacterUpgrades as Record<
			string,
			Json
		>[];
		expect(applied).toEqual([{ upgrade: producerUpgrade(), QTY: 2 }]);
		expect(Object.keys(applied[0])).toEqual(['upgrade', 'QTY']);
	});

	it('writes an empty array when nothing is picked, matching their standard-format exports', () => {
		const doc = build();
		expect(attrsOf(charactersOf(doc)[0]).appliedArmyCharacterUpgrades).toEqual([]);
	});

	it('omits the key entirely for roster units rather than writing an empty array', () => {
		const doc = build({ format: 'roster', rows: [row({ upgrades: [upgrade()] })] });
		const roster = doc.roster as Record<string, Json>;
		const entry = (roster.characterList as Record<string, Json>[])[0];
		expect(Object.keys(attrsOf(entry))).not.toContain('appliedArmyCharacterUpgrades');
	});

	it('sets the army-wide cost-reduction bonus when a Devotion: Paimon is picked', () => {
		const paimon = upgrade({
			id: 'devotion-paimon-coalition-of-thenion',
			producerId: 28,
			effects: [{ kind: 'costReduction', amount: 1 }]
		});
		const doc = build({ rows: [row({ upgrades: [paimon] })] });
		expect(doc.bonuses).toEqual({ upgradesCostDecreaseValue: 1 });
	});
});

describe('buildGuildhallArmy - refusing rather than guessing', () => {
	it('refuses a unit whose producer row is not in the catalog', () => {
		const result = buildGuildhallArmy({
			rows: [row({ upgradedUnit: unit({ producerId: 999 }) })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({ ok: false, error: { kind: 'unknown-unit', unitId: 'test-knight' } });
	});

	it('refuses a unit with no producer id at all', () => {
		const result = buildGuildhallArmy({
			rows: [row({ upgradedUnit: unit({ producerId: undefined }) })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({ ok: false, error: { kind: 'unknown-unit', unitId: 'test-knight' } });
	});

	it('refuses an unknown faction rather than emitting a null one', () => {
		const result = buildGuildhallArmy({
			rows: [row()],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'not-a-faction' }
		});
		expect(result).toEqual({
			ok: false,
			error: { kind: 'missing-faction', factionId: 'not-a-faction' }
		});
	});

	it('refuses a granted trait whose group is absent from the artifact', () => {
		const result = buildGuildhallArmy({
			rows: [row({ upgradedUnit: unit({ traits: [{ id: 'not-a-trait', level: 1 }] }) })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({
			ok: false,
			error: { kind: 'unknown-trait', traitId: 'not-a-trait' }
		});
	});

	it('refuses a trait level the group does not define rather than picking a nearby one', () => {
		const result = buildGuildhallArmy({
			rows: [row({ upgradedUnit: unit({ traits: [{ id: 'poison', level: 7 }] }) })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({
			ok: false,
			error: { kind: 'malformed-catalog', path: 'traitGroups.poison has no level 7' }
		});
	});

	it('refuses an inventory item it cannot resolve to a producer row', () => {
		const result = buildGuildhallArmy({
			rows: [row({ upgradedUnit: unit({ inventory: [{ id: 'missing-item', qty: 1 }] }) })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: { 'missing-item': item({ id: 'missing-item', producerId: 777 }) },
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({ ok: false, error: { kind: 'unknown-item', itemId: 'missing-item' } });
	});

	it('does not mutate the catalog it was handed', () => {
		const shared = catalog();
		const before = JSON.stringify(shared);
		build({
			catalog: shared,
			rows: [row({ upgradedUnit: unit({ stats: stats({ DEF: 99 }) }), upgrades: [upgrade()] })]
		});
		expect(JSON.stringify(shared)).toBe(before);
	});
});

describe('buildGuildhallArmy - granted classes, skills, combat arts and stratagems', () => {
	it('appends a granted class bare, leaving the innate one untouched', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ classes: ['warrior', 'armsmaster'] }) })]
		});
		const container = attrsOf(charactersOf(doc)[0]).classes as Record<string, Json>;
		const classes = container.data as Record<string, Json>[];
		expect(classes).toHaveLength(2);
		// The innate entry keeps its join-row id and its position; the granted one has no outer id,
		// which is how their builder writes anything it added at runtime.
		expect(classes[0].id).toBe(7);
		expect(classes[1].id).toBeUndefined();
		expect(classes[1].attributes).toEqual({ name: 'ARMSMASTER', code: 'ARMSMASTER' });
	});

	it('appends a granted stratagem, matched by slug(name) rather than by code', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ stratagems: ['advance', 'back-to-back'] }) })]
		});
		const container = attrsOf(charactersOf(doc)[0]).stratagems as Record<string, Json>;
		const stratagems = container.data as Record<string, Json>[];
		expect(stratagems).toHaveLength(2);
		expect(stratagems[0].attributes).toEqual({
			name: 'Advance!',
			code: 'ADVANCE',
			type: 'authority'
		});
		expect(stratagems[1].id).toBeUndefined();
	});

	it('builds a granted skill from its group and strips the group nested level list', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ skills: [{ id: 'climbing', level: 1 }] }) })]
		});
		const container = attrsOf(charactersOf(doc)[0]).skills as Record<string, Json>;
		const skills = container.data as Record<string, Json>[];
		expect(skills).toHaveLength(1);
		expect(skills[0].id).toBeUndefined();
		const attributes = skills[0].attributes as Record<string, Json>;
		expect(attributes.level).toBe(1);
		expect(attributes.name__).toBe('Climbing 1');
		const group = (attributes.skill_group as Record<string, Json>).data as Record<string, Json>;
		expect(group.id).toBe(36);
		// The injected group DROPS its nested `skills` - the opposite of traits, where trait_group
		// keeps its nested `traits`. Generalising the trait rule here would ship a group object
		// their builder never writes.
		expect(group.attributes).toEqual({
			name: 'Climbing',
			code: 'CLIMBING',
			description: 'Climbing rules text'
		});
	});

	it('picks the combat-art level matching the ref and strips its nested list too', () => {
		const doc = build({
			rows: [row({ upgradedUnit: unit({ combatArts: [{ id: 'fencing', level: 2 }] }) })]
		});
		const container = attrsOf(charactersOf(doc)[0]).combat_arts as Record<string, Json>;
		const arts = container.data as Record<string, Json>[];
		expect(arts).toHaveLength(1);
		const attributes = arts[0].attributes as Record<string, Json>;
		expect(attributes.level).toBe(2);
		expect(attributes.name__).toBe('Fencing 2');
		const group = (attributes.combat_art_group as Record<string, Json>).data as Record<
			string,
			Json
		>;
		expect(group.id).toBe(8);
		expect(group.attributes).toEqual({
			name: 'Fencing',
			code: 'FENCING',
			description: 'Fencing rules text'
		});
	});

	it('patches an innate skill level in place, keeping its join-row id', () => {
		const doc = build({
			catalog: catalog({
				characters: {
					84: producerCharacter({
						skills: {
							data: [
								{
									id: 31,
									attributes: {
										description: 'CLIMB',
										level: 1,
										name__: 'Climbing 1',
										skill_group: { data: { id: 36, attributes: { code: 'CLIMBING' } } }
									}
								}
							]
						}
					}),
					53: producerCharacter()
				}
			}),
			rows: [row({ upgradedUnit: unit({ skills: [{ id: 'climbing', level: 1 }] }) })]
		});
		const container = attrsOf(charactersOf(doc)[0]).skills as Record<string, Json>;
		const skills = container.data as Record<string, Json>[];
		expect(skills).toHaveLength(1);
		expect(skills[0].id).toBe(31);
	});
});

describe('buildGuildhallArmy - refusing what it cannot represent', () => {
	it('refuses an effect kind it does not write, rather than dropping it silently', () => {
		// Simulates a kind added to ArmyUpgradeEffect later without teaching the export about it,
		// which is the regression this tripwire exists to catch. The cast is deliberate: no such kind
		// exists today, and that is the point.
		const future = { kind: 'something-new' } as unknown as ArmyUpgradeSpec['effects'][number];
		const result = buildGuildhallArmy({
			rows: [row({ upgrades: [upgrade({ effects: [future] })] })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({
			ok: false,
			error: {
				kind: 'unsupported-effect',
				upgradeId: 'devotion-anras-coalition-of-thenion',
				effect: 'something-new'
			}
		});
	});

	it('refuses an inscribed item rather than export its un-inscribed stats', () => {
		const result = buildGuildhallArmy({
			rows: [row({ itemOverrides: { 'mastercrafted-sword': item() } })],
			format: 'standard',
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		});
		expect(result).toEqual({
			ok: false,
			error: { kind: 'unrepresentable-inscription', itemId: 'mastercrafted-sword' }
		});
	});

	it('refuses a grant missing from the artifact, naming which kind', () => {
		const base = {
			format: 'standard' as const,
			catalog: catalog(),
			itemIndex: {},
			upgradeIndex: {},
			options: { armyName: 'x', armyId: 1, factionId: 'coalition-of-thenion' }
		};
		expect(
			buildGuildhallArmy({ ...base, rows: [row({ upgradedUnit: unit({ classes: ['nope'] }) })] })
		).toEqual({ ok: false, error: { kind: 'unknown-class', classId: 'nope' } });
		expect(
			buildGuildhallArmy({
				...base,
				rows: [row({ upgradedUnit: unit({ skills: [{ id: 'nope', level: 1 }] }) })]
			})
		).toEqual({ ok: false, error: { kind: 'unknown-skill', skillId: 'nope' } });
		expect(
			buildGuildhallArmy({
				...base,
				rows: [row({ upgradedUnit: unit({ combatArts: [{ id: 'nope', level: 1 }] }) })]
			})
		).toEqual({ ok: false, error: { kind: 'unknown-combat-art', artId: 'nope' } });
		expect(
			buildGuildhallArmy({
				...base,
				rows: [row({ upgradedUnit: unit({ stratagems: ['nope'] }) })]
			})
		).toEqual({ ok: false, error: { kind: 'unknown-stratagem', stratagemId: 'nope' } });
	});
});

/**
 * The audit that caught the four silently-dropped effect kinds, made permanent.
 *
 * This is the only check that can catch that class of bug. The round-trip against Freecompany's own
 * exports stayed green the whole time the defect was live, because none of their eight samples used
 * an affected upgrade - a corpus of ground-truth files only covers the cases the files happen to
 * contain. Coverage of the input space has to be asserted separately, against the real content.
 */
describe('effect-kind coverage', () => {
	it('writes every effect kind the shipped content actually uses', async () => {
		const upgrades = await loadArmyUpgrades();
		const used = new Set<string>();
		for (const upgrade of upgrades) {
			for (const effect of upgrade.effects) used.add(effect.kind);
		}
		// Guards against the audit passing vacuously if the content ever loads empty.
		expect(used.size).toBeGreaterThan(0);
		expect([...used].filter((kind) => !WRITTEN_EFFECT_KINDS.has(kind)).sort()).toEqual([]);
	});
});
