import {
	armySpellRow,
	itemPopupFor,
	rulesLinkPopup,
	spellcraftPopupFor,
	type ArmyItemSpec,
	type ArmyRulesIndexes,
	type ArmyRulesLink,
	type ArmyRulesPopup,
	type ArmySpellSpec,
	type ArmyTextSegment,
	type ArmyUnitContent,
	type ArmyUnitSpec
} from './army';

/** One numbered directive on a behaviour card: a condition and the action it triggers. */
export type HostileDirective = {
	condition: string;
	action: ArmyTextSegment[];
};

/** A named block of directives - the card's Movement / Action / Reaction Step. */
export type HostileStepGroup = {
	title: string;
	directives: HostileDirective[];
};

/** One printed side of a hostile-behaviour card. */
export type HostileSide = {
	targetPriority: string;
	special?: ArmyTextSegment[];
	steps: HostileStepGroup[];
};

/**
 * A double-printed behaviour card for a model that can appear as a neutral hostile: the
 * game steers it, and the card says what it does on its active and reactive turns. `unitId`
 * addresses the unit catalog, so the card borrows the model's icon and stats.
 */
export type HostileBehaviourCard = {
	unitId: string;
	active: HostileSide;
	reactive: HostileSide;
};

/** A behaviour card joined with its unit spec, ready for display. */
export type HostileEntry = {
	card: HostileBehaviourCard;
	unit: ArmyUnitSpec;
};

/**
 * The mission hostiles players reach for most, in the order the book lists them (ruling
 * 2026-12-04): the two Tier 3 elementals lead because most quests place them, Colossus third.
 * Every other hostile follows alphabetical, so the faction cards never push the common ones
 * below the fold on a phone.
 */
const PINNED_HOSTILES = [
	'earth-elemental-tier-iii',
	'water-elemental-tier-iii',
	'colossus-tier-iv'
];

/**
 * The book's cards resolved against the unit content: the pinned mission hostiles first in
 * their pinned order, everything else name-sorted after them. A card whose unit the current
 * content no longer has is dropped rather than drawn blank - the same ruling as a summon that
 * no longer resolves: better absent than wrong. Mounts are never hostiles.
 */
export function hostileEntries(
	cards: HostileBehaviourCard[],
	content: ArmyUnitContent
): HostileEntry[] {
	const pool = [
		...Object.values(content.factionUnits).flatMap((units) => units ?? []),
		...content.neutralUnits,
		...content.summons
	];
	const entries: HostileEntry[] = [];
	for (const card of cards) {
		const unit = pool.find((candidate) => candidate.id === card.unitId);
		if (unit) entries.push({ card, unit });
	}
	const rank = (entry: HostileEntry): number => {
		const index = PINNED_HOSTILES.indexOf(entry.unit.id);
		return index === -1 ? PINNED_HOSTILES.length : index;
	};
	return entries.sort((a, b) => rank(a) - rank(b) || a.unit.name.localeCompare(b.unit.name));
}

/**
 * Resolves a directive's rules link with the card's own model as context: skills, traits,
 * classes and combat arts go through the shared resolver, a spellcraft opens the spells this
 * model can actually cast, a named spell opens that one spell with its costs resolved against
 * the model, and an item opens its effect text. Null when nothing resolves - the word stays
 * plain rather than promising a click.
 */
export function hostileLinkPopup(
	link: ArmyRulesLink,
	indexes: ArmyRulesIndexes,
	unit: ArmyUnitSpec,
	spells: ArmySpellSpec[],
	itemIndex: Record<string, ArmyItemSpec>
): ArmyRulesPopup | null {
	if (link.type === 'spellcraft') {
		const level = unit.spellcrafts?.find((ref) => ref.id === link.id)?.level ?? link.level ?? 1;
		return spellcraftPopupFor(
			indexes.spellcrafts[link.id],
			{ id: link.id, level },
			unit,
			unit.stats,
			spells
		);
	}
	if (link.type === 'spell') {
		const spell = spells.find((candidate) => candidate.id === link.id);
		return spell
			? { title: spell.name, sections: [], spells: [armySpellRow(spell, unit.stats)] }
			: null;
	}
	if (link.type === 'item') return itemPopupFor(itemIndex[link.id]);
	return rulesLinkPopup(indexes, link);
}
