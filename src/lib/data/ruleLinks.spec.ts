import { describe, expect, it } from 'vitest';
import {
	indexArmyRules,
	rulesLinkPopup,
	type ArmyRulesIndexes,
	type ArmyRulesSpec,
	type ArmyTextSegment,
	type ArmyUnitSpec
} from '$lib/domain';
import {
	loadArmyClasses,
	loadArmyCombatArts,
	loadArmyItems,
	loadArmySkills,
	loadArmySpellcrafts,
	loadArmySpells,
	loadArmyStratagems,
	loadArmyTraits,
	loadArmyUnits,
	loadArmyUpgrades
} from './units';

const [classes, skills, traits, combatArts, spellcrafts, spells, stratagems, items, upgrades] =
	await Promise.all([
		loadArmyClasses(),
		loadArmySkills(),
		loadArmyTraits(),
		loadArmyCombatArts(),
		loadArmySpellcrafts(),
		loadArmySpells(),
		loadArmyStratagems(),
		loadArmyItems(),
		loadArmyUpgrades()
	]);

const units = await loadArmyUnits();

/** Every model the importer writes, across all four buckets. */
const allUnits: ArmyUnitSpec[] = [
	...Object.values(units.factionUnits).flatMap((list) => list ?? []),
	...units.neutralUnits,
	...units.mounts,
	...units.summons
];

/** Built exactly the way `armyBuilderStore.rulesIndexes` builds it for the card. */
const indexes: ArmyRulesIndexes = {
	classes: indexArmyRules(classes),
	skills: indexArmyRules(skills),
	traits: indexArmyRules(traits),
	combatArts: indexArmyRules(combatArts),
	spellcrafts: indexArmyRules(spellcrafts)
};

/** The link types {@link rulesLinkPopup} has an index for; anything else renders as plain text. */
const RESOLVED_LINK_TYPES = ['class', 'skill', 'trait', 'combat-art'];

/** One run of rules text, labelled with where it came from so a failure names the entry. */
type TextRun = { where: string; segments: ArmyTextSegment[] };

const runs: TextRun[] = [];

function add(where: string, segments: ArmyTextSegment[] | undefined): void {
	if (segments && segments.length > 0) runs.push({ where, segments });
}

function addCatalog(kind: string, entries: ArmyRulesSpec[]): void {
	for (const entry of entries) {
		add(`${kind} ${entry.id}`, entry.description);
		for (const [level, segments] of Object.entries(entry.levels ?? {})) {
			add(`${kind} ${entry.id} level ${level}`, segments);
		}
	}
}

addCatalog('class', classes);
addCatalog('skill', skills);
addCatalog('trait', traits);
addCatalog('combat-art', combatArts);
addCatalog('spellcraft', spellcrafts);
for (const spell of spells) add(`spell ${spell.id}`, spell.effect);
for (const stratagem of stratagems) add(`stratagem ${stratagem.id}`, stratagem.effect);
for (const item of items) add(`item ${item.id}`, item.effect);
for (const upgrade of upgrades) add(`upgrade ${upgrade.id}`, upgrade.description);
for (const unit of allUnits) {
	(unit.specialRules ?? []).forEach((paragraph, paragraphIndex) =>
		add(`unit ${unit.id} special rule ${paragraphIndex + 1}`, paragraph)
	);
}

const text = (segments: ArmyTextSegment[]) => segments.map((segment) => segment.text).join('');

describe('rules links in the army content', () => {
	it('gives Continuous the definition the rulebook prints and the producer catalog does not', () => {
		// CONTINUOUS is one of the book's List of Traits (Core Rules v1.6, p. 68) but has no row
		// in the producer's traitGroupList, so the importer adds the entry itself. Level-less
		// like `acute-senses`, so the popup is one section under the bare name.
		const popup = rulesLinkPopup(indexes, { type: 'trait', id: 'continuous' });
		expect(popup?.title).toBe('Continuous');
		expect(popup?.sections).toHaveLength(1);
		expect(popup?.sections[0].level).toBeUndefined();
		expect(text(popup?.sections[0].text ?? [])).toBe(
			'An effect with this Trait remains in play until the end of the Quest or until removed with a certain other effect, regardless of other imposed time durations (Sorcery, Enchantment, etc.).'
		);
	});

	it('links the word in both Necromancy spells that open with it', () => {
		// The producer spells the Trait as bare prose in these two, so it was the one rules word
		// in their effect with no popup while every neighbour had one.
		for (const id of ['command-the-undead', 'curse-of-decay']) {
			const first = spells.find((spell) => spell.id === id)?.effect[0];
			expect(first?.text, id).toBe('Continuous');
			expect(first?.link, id).toEqual({ type: 'trait', id: 'continuous' });
			expect(rulesLinkPopup(indexes, first?.link ?? { type: 'trait', id: '' })?.title, id).toBe(
				'Continuous'
			);
		}
	});

	it('carries the rulebook wording for Armor-Piercing, not the producer’s stale one', () => {
		// The book (Core Rules v1.6, List of Traits, p. 68) reworded the Trait; the producer
		// catalog - and Freecompany's own builder - still print the old sentence, so the
		// importer overrides it, keyed to the stale text so a fixed dump fails loudly.
		const popup = rulesLinkPopup(indexes, { type: 'trait', id: 'armor-piercing' });
		expect(popup?.title).toBe('Armor-Piercing');
		expect(text(popup?.sections[0].text ?? [])).toBe(
			'When making a DMG roll for a Hit with this Trait, subtract only half the target’s ARM value.'
		);
	});

	it('keeps the producer’s stale Armor-Piercing sentence out of every text', () => {
		const stale = runs
			.filter((run) => text(run.segments).includes('halved ARM value'))
			.map((run) => run.where);
		expect(stale).toEqual([]);
	});

	it('keeps a folded line break out of every linked word', () => {
		// normalize() turns the dump's mid-word line breaks into spaces, which inside a link's
		// display text prints as "Armor- Piercing" on the card (Heavy Bludgeon carried one).
		// SOURCE_LINK_FIXES repairs it; this keeps the next one from shipping unseen.
		const folded = runs
			.flatMap((run) => run.segments)
			.filter((segment) => segment.link && /-\s|\s-/.test(segment.text))
			.map((segment) => segment.text);
		expect(folded).toEqual([]);
	});

	it('resolves every link the popup stack addresses', () => {
		// A link with no entry behind it is invisible everywhere but the card: segmentsView
		// falls back to plain text, so the word simply stops being clickable. Three producer
		// codes used to land here (ELEMENTAL_ESSENCE, KNOCKBACK_X, UNDEAD_1) before the
		// importer's SOURCE_LINK_FIXES repaired them.
		const dangling: string[] = [];
		for (const run of runs) {
			for (const segment of run.segments) {
				const link = segment.link;
				if (!link || !RESOLVED_LINK_TYPES.includes(link.type)) continue;
				if (rulesLinkPopup(indexes, link) === null) {
					dangling.push(`${run.where}: (${segment.text})[${link.type}.${link.id}]`);
				}
			}
		}
		expect(dangling).toEqual([]);
	});

	it('keeps the link types with no popup to the two the card cannot resolve', () => {
		// `spell` and `item` links arrive from the producer's markup but have no index in
		// ArmyRulesIndexes, so those words render as plain text today. Pinned so the gap cannot
		// widen unnoticed - closing it means giving rulesLinkPopup those two indexes.
		const unresolved = new Set<string>();
		for (const run of runs) {
			for (const segment of run.segments) {
				if (segment.link && !RESOLVED_LINK_TYPES.includes(segment.link.type)) {
					unresolved.add(segment.link.type);
				}
			}
		}
		expect([...unresolved].sort()).toEqual(['item', 'spell']);
	});

	it('never spells Continuous as ordinary prose', () => {
		// The reported bug was not a broken link but no link at all, which the audit above
		// cannot see. Scoped to this word rather than to every trait name because Trait names
		// legitimately occur unlinked inside other entries' prose ("models with the Demon
		// Trait"), so a catalog-wide sweep would only ever list false positives.
		const bare: string[] = [];
		for (const run of runs) {
			for (const segment of run.segments) {
				if (segment.link) continue;
				if (/\bContinuous\b/.test(segment.text)) bare.push(`${run.where}: ${segment.text}`);
			}
		}
		expect(bare).toEqual([]);
	});
});
