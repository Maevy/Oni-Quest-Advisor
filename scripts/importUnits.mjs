/**
 * Imports the producer's unit export into our per-faction content files.
 *
 * Workflow: drop their latest export into data-import/units.json, run
 * `node scripts/importUnits.mjs`, review the diff, commit.
 *
 * Mapping (v1):
 * - id     <- attributes.code, kebab-cased
 * - name   <- attributes.name
 * - points <- attributes.recruitment_cost
 * - limit  <- attributes.limit (max copies per army)
 * - stats  <- attributes.attributes.<KEY>.value (null when the model has none).
 *   For mounts, values with a '+' prefix or negative values move into statChanges
 *   (additive bonuses/maluses); the remaining values are stat overrides.
 * - mount  <- MOUNT_ASSIGNMENTS below (rider -> mount; the producer dump leaves
 *   mount_character empty, so this pairing is our game-rule knowledge). Mount units
 *   (MOUNT_CODES) are written to mounts.json instead of the recruitable roster.
 * - classes <- classList, written to classes.json; each unit keeps only the class ids.
 * - skills  <- skillGroupList, written to skills.json; units keep { id, level }.
 * - traits  <- traitGroupList, written to traits.json (template texts with
 *   (X)/(Element) placeholders for the parameterized groups); units keep
 *   { id, level } plus their dynamic value/elements, which fill the
 *   placeholders at display time. CONTINUOUS has no producer row, so a
 *   synthetic entry carries the rulebook's definition for the two spells
 *   whose markup SOURCE_LINK_FIXES repairs; RULE_TEXT_OVERRIDES replaces
 *   prose the book has reworded since the dump (Armor-Piercing).
 * - combatArts <- combatArtGroupList, written to combat-arts.json; units keep
 *   { id, level }, the level being the highest one the unit has access to.
 * - spellcrafts <- spellGroupList, written to spellcrafts.json (group id +
 *   name); the groups' spells go to spells.json with element/level/effect and
 *   the parsed PW/type/RCH/STK columns. Units keep { id, level } refs; access
 *   at display time is group + level + the unit's Affinity elements.
 * - stratagems <- strategmList, written to stratagems.json (name, type and
 *   effect; ids are slugified names because a third of the entries has no
 *   code). Character references are matched by name - only 20 of 63 units
 *   carry stratagems, so units keep plain id arrays (empty ones omitted).
 * - items <- itemList, written to items.json: PW becomes a toughness stat
 *   (T is a statline key, with modifiers, or a fixed value), RCH becomes
 *   structured range brackets (+ an AoE template and a raw-text fallback for
 *   oddities like the Sealing Javelins' reach), STK mirrors the spell column,
 *   effect keeps its rich links. Characters carry inventorySpace plus
 *   inventory slots ({ id, qty }); the QTY lives on the slot, everything
 *   else on the item. The Imported Casting Amplifier upgrade grants an item
 *   that is missing from the producer catalog, so a synthetic copy is added.
 * - upgrades <- upgradeList, written to upgrades.json: cost, per-army limit,
 *   faction (neutral when absent), rich-text description, a class requirement
 *   parsed from 'Only a ...' descriptions, curated mechanical effects
 *   (UPGRADE_EFFECTS) and curated conditional costs (UPGRADE_CONDITIONAL_COSTS,
 *   the Kassen Buki primary-weapon discounts) - other conditional rules stay
 *   in the text.
 *   Ids are kebab(code), suffixed with the faction id because
 *   Seasoned Combatant exists twice (Helian and Soga).
 * Skill/trait/combat-art entries carry the catalog's rule text per level in a
 * `levels` map (groups without per-level entries fall back to `description`).
 * Rules texts (class/skill/trait) are stored as segments; cross-references like
 * `(Knockdown)[trait.KNOCKDOWN]` become link segments (a `.1`/`.II` level
 * suffix is kept on the link), mid-sentence line breaks are normalized to
 * spaces, and known broken producer markup is repaired (SOURCE_LINK_FIXES).
 * The catalogs are written in full - they also hold the condition traits
 * (Knockdown, Bleeding, ...) that rules texts link to.
 * - faction availability from attributes.factions:
 *   - exactly one faction -> that faction's exclusive file
 *   - NEUTRAL-tagged (alone or combined) -> neutral.json, available to every faction
 *   - SUMMON_CODES (faction-less summoned creatures) -> summons.json, never recruitable
 *   - anything else without a resolvable faction -> skipped, listed below
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dump = JSON.parse(readFileSync(join(root, 'data-import', 'units.json'), 'utf8'));
const pageProps = dump.pageProps;
const characters = pageProps.characterList.data;

const STAT_KEYS = ['STA', 'SPD', 'OFF', 'DEF', 'ACC', 'INT', 'AG', 'T', 'ARM', 'HP', 'M'];

/**
 * The size ladder, smallest first - keep in sync with ARMY_UNIT_SIZES in
 * lib/domain/army.ts. Only the label is usable: the producer's size_info.id is
 * a per-character relation id (63 distinct ids for 7 sizes) and the dump has no
 * size catalog. Content JSON is loaded behind a type assertion, so this list is
 * the only thing standing between a producer typo and a silently wrong gate.
 */
const UNIT_SIZES = ['Small', 'Medium', 'Large', 'Huge', 'Gigantic', 'Colossal', 'Epic'];

function sizeId(label) {
	const known = UNIT_SIZES.find(
		(candidate) => candidate.toLowerCase() === String(label).toLowerCase()
	);
	if (!known) {
		throw new Error('unknown model size ' + JSON.stringify(label) + ' - extend UNIT_SIZES');
	}
	return known.toLowerCase();
}

const FACTIONS = {
	HELIAN_LEAGUE: 'helian-league',
	COALITION_OF_THENION: 'coalition-of-thenion',
	SAND_KINGDOMS: 'sand-kingdoms',
	EMPIRE_OF_SOGA: 'empire-of-soga',
	ONI_CLANS: 'oni-clans',
	GOBLIN_WARTRIBES: 'goblin-wartribes',
	ADVENTURERS_GUILD: 'adventurers-guild'
};

const buckets = Object.fromEntries(
	[...Object.values(FACTIONS), 'neutral', 'mounts', 'summons'].map((key) => [key, []])
);
const skipped = [];

/** Mount units: never recruitable standalone, they belong under a rider. */
const MOUNT_CODES = new Set(['LUPUS_REX']);

/**
 * Summoned creatures: the producer leaves them faction-less with cost/limit 0, because
 * they enter play through a Conjuration or Necromancy spell rather than by recruitment.
 * They go to summons.json, which loadArmyUnits() keeps out of both the recruitable pool
 * and the army-code fingerprint - a summon must never shift a unit index.
 */
const SUMMON_CODES = new Set([
	'GARGOYLE_TIER_I',
	'GOLEM_TIER_II',
	'EARTH_ELEMENTAL_TIER_III',
	'WATER_ELEMENTAL_TIER_III',
	'COLOSSUS_TIER_IV',
	'BLIGHTED_RIFTSPAWN'
]);

/**
 * Summon metadata, hand-authored because the producer carries none of it: there is no tier
 * field anywhere in the dump (tier survives only inside the display name) and nothing links a
 * Conjuration spell to the creature it calls. `tier` is the Necromancy gate and the Conjuration
 * spellcraft level required; `element` binds a Conjuration to the caster's Affinity. The three
 * Undead here are ordinary Oni Clans recruits as well - they are summoned OR bought - so this
 * table is deliberately wider than SUMMON_CODES, which only routes the faction-less tokens.
 * lib/data/summons.spec.ts asserts the tiers and elements still match the spell catalog.
 */
const SUMMON_SPECS = {
	GARGOYLE_TIER_I: { tier: 1, source: { kind: 'conjuration', element: 'earth' } },
	GOLEM_TIER_II: { tier: 2, source: { kind: 'conjuration', element: 'earth' } },
	EARTH_ELEMENTAL_TIER_III: { tier: 3, source: { kind: 'conjuration', element: 'earth' } },
	WATER_ELEMENTAL_TIER_III: { tier: 3, source: { kind: 'conjuration', element: 'water' } },
	COLOSSUS_TIER_IV: { tier: 4, source: { kind: 'conjuration', element: 'earth' } },
	BLIGHTED_RIFTSPAWN: { tier: 5, source: { kind: 'necromancy' } },
	BONEWALKER: { tier: 1, source: { kind: 'necromancy' } },
	VENGEFUL_SPIRIT: { tier: 1, source: { kind: 'necromancy' } },
	FORGOTTEN_HERO: { tier: 2, source: { kind: 'necromancy' } }
};

// A token routed to summons.json without metadata would enter the pool unsummonable.
for (const code of SUMMON_CODES) {
	if (!SUMMON_SPECS[code]) throw new Error('SUMMON_CODES entry missing from SUMMON_SPECS: ' + code);
}

/** Rider code -> mount code; mount cost is the mount's own recruitment_cost. */
const MOUNT_ASSIGNMENTS = { SLAYER_DRAGON: 'LUPUS_REX' };

/** Units that can never receive upgrades (rulebook exception list). */
const UPGRADE_LOCKED_CODES = new Set([
	'TOMOE',
	'KOGETSU',
	'SEIGEN',
	'THAROS',
	'ANARI',
	'NARA',
	'CHIYOHIME',
	'CHANRE'
]);

/**
 * The mechanical effects an upgrade applies, curated per upgrade code. Only
 * well-defined effects are automated (stat boosts, trait/skill/class/combat
 * art grants, item grants, primary weapon replacement, pouch, stratagems,
 * spellcraft level-ups and pick-a-side choice options); free-form and
 * conditional rules stay in the description for the player.
 * 'spellcraftLevelUp' carries no automatic change - the player picks which
 * spellcraft advances - but it feeds the max-level warning in the picker.
 */
const UPGRADE_EFFECTS = {
	// Helian League
	ADEPT_SHAPER: [{ kind: 'spellcraftLevelUp' }],
	GLYPHSCRIBE_REDUCE_WEIGHT: [
		{
			kind: 'choice',
			options: [
				{
					id: 'inscribed-item',
					label: 'Inscribed Item',
					inscribeItem: { except: ['casting-amplifier', 'imported-casting-amplifier'] }
				},
				{
					id: 'inscribed-armor',
					label: 'Inscribed Armor',
					statChanges: { AG: 1, SPD: 1 },
					inventorySpace: 1
				}
			]
		}
	],
	SEASONED_COMBATANT: [{ kind: 'trait', traitId: 'fearless', level: 1 }],
	COMPANION_OF_HAIRON: [],
	TACTICAL_EXPERTISE: [{ kind: 'trait', traitId: 'tactician', level: 1 }],
	GIFT_OF_LONGEVITY: [{ kind: 'stat', changes: { INT: 1 } }],
	EXPEDITIONARY_TACTICS_DOUBLE_TIME: [],
	GLYPHSCRIBE_HYPERIAS_PROVIDENCE: [],
	EXPEDITIONARY_TACTICS_SURGE_ORDER: [],
	// Empire of Soga
	BUJUTSU_EXPERTISE: [
		{ kind: 'class', classId: 'armsmaster' },
		// "If the model already has the Fencing Combat Art, it gains access to the next rank."
		{ kind: 'combatArt', artId: 'fencing', level: 1, advance: true }
	],
	KASSEN_BUKI_KANABOU_TSUKAI: [{ kind: 'replacePrimaryWeapon', itemId: 'heavy-bludgeon' }],
	KASSEN_BUKI_DAIKYUU_TSUKAI: [{ kind: 'replacePrimaryWeapon', itemId: 'war-bow' }],
	KASSEN_BUKI_YARI_TSUKAI: [{ kind: 'replacePrimaryWeapon', itemId: 'lance' }],
	LUCKY_CHARM: [],
	TRAVELING_DUELIST: [{ kind: 'trait', traitId: 'duelist', level: 1 }],
	KYUJUTSU_EXPERTISE: [
		{ kind: 'class', classId: 'marksman' },
		// "If the model already has Archery Combat Art, it gains access to the next rank."
		{ kind: 'combatArt', artId: 'archery', level: 1, advance: true }
	],
	KASSEN_BUKI_NAGAMAKI_TSUKAI: [{ kind: 'replacePrimaryWeapon', itemId: 'longhilted-sword' }],
	// Coalition of Thenion
	DEVOTION_ANRAS: [
		{
			kind: 'stat',
			changes: { DEF: 1 },
			insteadIfTrait: { traitId: 'duelist', changes: { DEF: 2 } }
		}
	],
	CLIMBING_EXPERTISE: [{ kind: 'skill', skillId: 'climbing', level: 1 }],
	MUFFLED_MOVEMENT: [{ kind: 'skill', skillId: 'stealth', level: 1 }],
	CONCEALED_APPROACH: [],
	FANGS_OF_TIAMAT: [{ kind: 'item', itemId: 'war-darts' }],
	DEVOTION_TIAMAT: [
		{
			kind: 'stat',
			changes: { T: 1 },
			extraIfClasses: { classIds: ['warrior', 'rogue'], changes: { OFF: 1 } }
		}
	],
	// "If it already has Poison I trait, it gains access to the next level of the Trait."
	POISONED_WEAPONS: [{ kind: 'trait', traitId: 'poison', level: 1, advance: true }],
	DEVOTION_PAIMON: [
		{ kind: 'stat', changes: { INT: 1 } },
		{ kind: 'costReduction', amount: 1 }
	],
	// Sand Kingdoms
	MANA_CATALYST: [
		{
			kind: 'choice',
			options: [
				{ id: 'fire', label: 'Fire', replaceAffinity: { element: 'Fire' } },
				{ id: 'water', label: 'Water', replaceAffinity: { element: 'Water' } },
				{ id: 'earth', label: 'Earth', replaceAffinity: { element: 'Earth' } },
				{ id: 'air', label: 'Air', replaceAffinity: { element: 'Air' } }
			]
		}
	],
	ELEMENTAL_LINEAGE: [
		{
			kind: 'choice',
			options: [
				{
					id: 'affinity-fire',
					label: 'Affinity (Fire)',
					grantTrait: { traitId: 'affinity--element', dynamicElements: ['Fire'] }
				},
				{
					id: 'affinity-water',
					label: 'Affinity (Water)',
					grantTrait: { traitId: 'affinity--element', dynamicElements: ['Water'] }
				},
				{
					id: 'affinity-earth',
					label: 'Affinity (Earth)',
					grantTrait: { traitId: 'affinity--element', dynamicElements: ['Earth'] }
				},
				{
					id: 'affinity-air',
					label: 'Affinity (Air)',
					grantTrait: { traitId: 'affinity--element', dynamicElements: ['Air'] }
				}
			]
		}
	],
	FLYING_CARPET: [{ kind: 'item', itemId: 'flying-carpet' }],
	PERSONAL_GUARD: [],
	ARCANE_TOME: [{ kind: 'spellcraftLevelUp' }],
	CASTING_AMPLIFIER: [{ kind: 'item', itemId: 'casting-amplifier' }],
	CONJURED_RETINUE: [],
	// Neutral
	ADDITIONAL_PROTECTION: [{ kind: 'stat', changes: { ARM: 2, AG: -2 } }],
	POUCH: [{ kind: 'pouch' }],
	IMPORTED_CROSSBOW: [{ kind: 'item', itemId: 'crossbow' }],
	UTILITY_TOOL: [{ kind: 'item', itemId: 'dagger' }],
	IMPORTED_CASTING_AMPLIFIER: [{ kind: 'item', itemId: 'imported-casting-amplifier' }],
	KING_OF_THE_BATTLEFIELD: [{ kind: 'item', itemId: 'spear' }],
	CAMARADERIE: [],
	SMOKESCREEN: [{ kind: 'item', itemId: 'haze-bomb' }],
	FIRST_AID: [],
	JOURNEYMAN_ADVENTURER: [
		{ kind: 'trait', traitId: 'resourceful', level: 2 },
		{ kind: 'trait', traitId: 'survival--x-environment', level: 1, dynamicValue: 'Difficult' }
	],
	EXPEDITION_LEADER: [{ kind: 'stratagem', stratagemIds: ['advance', 'back-to-back'] }],
	// Raid Leader's stratagems are not in the producer catalog - text only.
	RAID_LEADER: []
};

/**
 * Conditional costs, curated per upgrade code: 'If the model's primary weapon
 * is (Spear)[item.SPEAR], this Upgrade costs only 1pts'. The discount reads the
 * model's printed primary weapon (its first weapon-category inventory item),
 * never the upgraded one - the Kassen Buki themselves replace that weapon.
 */
const UPGRADE_CONDITIONAL_COSTS = {
	KASSEN_BUKI_YARI_TSUKAI: { itemId: 'spear', cost: 1 },
	KASSEN_BUKI_DAIKYUU_TSUKAI: { itemId: 'short-bow', cost: 2 }
};

/**
 * Requirements live in the description: 'Only a (Warrior)[class.WARRIOR] can
 * receive ...' (needs the class), 'Cannot be assigned to a model with the
 * (Demon)[trait.DEMON] Trait' (forbidden trait) and 'may be equipped by a
 * model of Size Medium or smaller' (size ceiling). Parses all three patterns.
 */
function parseUpgradeRequirement(description) {
	const classMatch = description.match(/^Only a (?:model of the )?\([^)]*\)\[class\.([A-Z_]+)\]/i);
	const forbiddenMatches = [
		...description.matchAll(
			/\bCannot be assigned to a model with the \([^)]*\)\[trait\.([A-Z_]+)/gi
		)
	];
	const sizeMatch = description.match(/\bSize:?\s+(\w+)\s+or smaller/i);
	const requirement = {};
	if (classMatch) requirement.classes = [kebab(classMatch[1])];
	if (forbiddenMatches.length > 0) {
		requirement.notTraits = [...new Set(forbiddenMatches.map((match) => kebab(match[1])))];
	}
	if (sizeMatch) requirement.maxSize = sizeId(sizeMatch[1]);
	return Object.keys(requirement).length > 0 ? requirement : undefined;
}

function kebab(code) {
	return code.toLowerCase().replace(/_/g, '-');
}

/** Id from a display name (spells have no code): lowercase, words to dashes. */
function slug(name) {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

function normalize(text) {
	return (text ?? '')
		.replace(/\s*\n\s*/g, ' ')
		.replace(/ {2,}/g, ' ')
		.trim();
}

/** Broken or missing rich-link markup in the producer dump, repaired before parsing. */
const SOURCE_LINK_FIXES = [
	['(Armor-Piercing([trait.ARMOR_PIERCING]', '(Armor-Piercing)[trait.ARMOR_PIERCING]'],
	// Heavy Bludgeon's markup breaks the display text across a line break, which normalize()
	// folds to a space *inside* the linked word, so the card prints "Armor- Piercing". The
	// suffix is part of the match: the dump spells this link with a level.
	['(Armor- Piercing)[trait.ARMOR_PIERCING.1]', '(Armor-Piercing)[trait.ARMOR_PIERCING.1]'],
	['[trait.POSION.', '[trait.POISON.'],
	// Slayer's Blade is the one effect in the dump written as plain text, so its granted traits
	// were the only weapon traits in the catalog that rendered without a popup.
	[
		'Sweep I, Cleave. If the user has neither a Shield',
		'(Sweep I)[trait.SWEEP.1], (Cleave)[trait.CLEAVE]. If the user has neither a Shield'
	],
	// The two Necromancy spells that open with the Trait (Command the Undead, Curse of Decay)
	// spell it as bare prose, so it was the only rules word in their effect with no popup. The
	// trait itself has no producer row either - see the synthetic `continuous` entry below.
	// Idempotent: once linked, the word is followed by ')' rather than '. '.
	['Continuous. ', '(Continuous)[trait.CONTINUOUS]. '],
	// Three spell effects link a Trait by a code that is not the catalog's: the parameterized
	// groups lose their `__X` / `__ELEMENT` suffix (elsewhere in the dump the same Traits are
	// linked correctly, so both spellings occur), and Undead is written `UNDEAD_1` where the
	// level belongs after the code. Unrepaired they resolve to no entry, and UnitCard's
	// segmentsView falls back to plain text - a link that silently is not one.
	['[trait.ELEMENTAL_ESSENCE]', '[trait.ELEMENTAL_ESSENCE__ELEMENT]'],
	['[trait.KNOCKBACK_X]', '[trait.KNOCKBACK__X]'],
	// The leveled spelling first: the blanket one below would strip its level.
	['(Undead I)[trait.UNDEAD_1]', '(Undead I)[trait.UNDEAD.1]'],
	['[trait.UNDEAD_1]', '[trait.UNDEAD]']
];

const ROMAN_DIGITS = { I: 1, V: 5, X: 10 };

/** Numeric or Roman level suffix of a link code, e.g. '2' or 'II'; undefined when unparseable. */
function parseLinkLevel(suffix) {
	if (/^\d+$/.test(suffix)) return Number(suffix);
	let total = 0;
	for (let index = 0; index < suffix.length; index++) {
		const value = ROMAN_DIGITS[suffix[index]];
		if (value === undefined) return undefined;
		const next = ROMAN_DIGITS[suffix[index + 1]] ?? 0;
		total += value < next ? -value : value;
	}
	return total > 0 ? total : undefined;
}

/**
 * Rich-text segments; `(Knockdown)[trait.KNOCKDOWN]` becomes a link segment.
 * A level suffix (`[trait.POISON.II]`, `[trait.KNOCKDOWN.1]`) is kept on the
 * link so popups can grey out the levels above it.
 */
function richText(text) {
	let normalized = normalize(text);
	for (const [broken, fixed] of SOURCE_LINK_FIXES) {
		normalized = normalized.split(broken).join(fixed);
	}
	const segments = [];
	let last = 0;
	const linkPattern = /\(([^()]*)\)\[([A-Za-z_-]+)\.([A-Z0-9_]+)(?:\.(\d+|[IVX]+))?\]/g;
	for (const match of normalized.matchAll(linkPattern)) {
		if (match.index > last) segments.push({ text: normalized.slice(last, match.index) });
		const link = { type: match[2].toLowerCase(), id: kebab(match[3]) };
		const level = match[4] ? parseLinkLevel(match[4]) : undefined;
		if (level !== undefined) link.level = level;
		segments.push({ text: match[1], link });
		last = match.index + match[0].length;
	}
	if (last < normalized.length) segments.push({ text: normalized.slice(last) });
	return segments;
}

/**
 * The producer's `abilities_additional_info`: rules unique to one model, which are neither a
 * Skill, a Trait nor a Stratagem. A Strapi rich-text node whose blocks are paragraphs, so it
 * flattens to one paragraph per block rather than to one run of text - three models carry two
 * distinct rules each, and `normalize` would merge them into a single unreadable sentence.
 * Undefined when the model has none (49 of 63).
 */
function specialRules(info) {
	const paragraphs = (info?.description ?? [])
		.map((block) => {
			if (block.type !== 'paragraph') {
				console.log(
					'WARNING: unexpected abilities_additional_info block type "' +
						block.type +
						'" - flattened as plain text'
				);
			}
			return normalize((block.children ?? []).map((child) => child.text ?? '').join(''));
		})
		.filter((text) => text.length > 0);
	return paragraphs.length > 0 ? paragraphs.map((text) => richText(text)) : undefined;
}

/** One entry per class from the producer's class catalog. */
function buildClassEntries() {
	return pageProps.classList.data
		.map((wrapper) => {
			const classAttributes = wrapper.attributes;
			return {
				id: kebab(classAttributes.code),
				name: classAttributes.name,
				description: richText(classAttributes.description)
			};
		})
		.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * One entry per group from a skill/trait/combat-art catalog: the catalog's
 * rule text for every level that has one. Groups without per-level entries
 * fall back to the group description.
 */
function buildCatalogEntries(list, levelKey) {
	const entries = [];
	for (const wrapper of list) {
		const group = wrapper.attributes;
		const levels = {};
		for (const levelEntry of group[levelKey]?.data ?? []) {
			const text = levelEntry.attributes.description;
			if (text) levels[levelEntry.attributes.level] = richText(text);
		}
		const entry = { id: kebab(group.code), name: group.name };
		if (Object.keys(levels).length > 0) entry.levels = levels;
		else entry.description = richText(group.description);
		entries.push(entry);
	}
	entries.sort((a, b) => a.name.localeCompare(b.name));
	return entries;
}

function titleCase(code) {
	return code.charAt(0).toUpperCase() + code.slice(1).toLowerCase();
}

/**
 * Parses a PW/STK cell: fixed text ('8', '-', 'x', '5 in Active, ...') or a
 * character stat with an optional modifier ('Int', 'Int -3', 'Int+2', 'STA',
 * and the item toughness column 'T', which is a statline key itself).
 */
function parseCost(raw) {
	if (raw === null || raw === undefined) return undefined;
	const trimmed = String(raw).trim();
	if (trimmed === '') return undefined;
	if (/^\d+$/.test(trimmed)) return { fixed: trimmed };
	const statMatch = trimmed.match(/^([A-Za-z]+)\s*(?:([+-])\s*(\d+))?$/);
	if (statMatch && STAT_KEYS.includes(statMatch[1].toUpperCase())) {
		const cost = { stat: statMatch[1].toUpperCase() };
		if (statMatch[2]) cost.modifier = (statMatch[2] === '-' ? -1 : 1) * Number(statMatch[3]);
		return cost;
	}
	return { fixed: trimmed };
}

/**
 * Parses an item RCH cell into structured range brackets: `0-20'': 0` or the
 * multi-line `0-24: 0\n25-48: -6` variants become { range, modifier } pairs
 * (inches sign normalized), `AOE: Spray L` templates and leftover raw text
 * (the Sealing Javelins' reach `T`) are kept separately.
 */
function parseReach(raw) {
	if (raw === null || raw === undefined) return undefined;
	const text = String(raw).trim();
	if (text === '' || text === '-') return undefined;
	const reach = { brackets: [] };
	for (const line of text.split('\n')) {
		let rest = line;
		const aoeMatch = rest.match(/\bAOE\s*:\s*(.+)$/i);
		if (aoeMatch) {
			reach.aoe = normalize(aoeMatch[1]);
			rest = rest.slice(0, aoeMatch.index).replace(/[,;\s]+$/, '');
		}
		rest = rest.trim();
		if (!rest) continue;
		const bracket = rest.match(/^(\d+)\s*[-–]\s*(\d+)\s*[’'"“”]*\s*:\s*([+-]?\d+)$/);
		if (bracket) {
			reach.brackets.push({
				range: bracket[1] + '-' + bracket[2] + '"',
				modifier: Number(bracket[3])
			});
			continue;
		}
		if (/^\d+$/.test(rest)) {
			reach.brackets.push({ range: rest, modifier: 0 });
			continue;
		}
		reach.text = reach.text ? reach.text + ', ' + rest : rest;
	}
	if (reach.brackets.length === 0 && !reach.aoe && !reach.text) return undefined;
	return reach;
}

/** Display type of a spell: categories comma-separated, pipe, attack mode. */
function spellType(spell) {
	const categories = (spell.category_info ?? []).map((info) => titleCase(info.category));
	categories.sort((a, b) => (a === 'Spell' ? -1 : b === 'Spell' ? 1 : a.localeCompare(b)));
	const mode = spell.attack_mode?.mode;
	const modeText =
		mode === 'MELEE_AND_RANGED'
			? 'Melee & Ranged'
			: mode
				? titleCase(mode.toLowerCase())
				: undefined;
	const parts = [];
	if (categories.length > 0) parts.push(categories.join(', '));
	if (modeText) parts.push(modeText);
	return parts.length > 0 ? parts.join(' | ') : undefined;
}

for (const character of characters) {
	const attributes = character.attributes;
	const codes = attributes.factions.data.map((faction) => faction.attributes.code);
	const isMount = MOUNT_CODES.has(attributes.code);
	const stats = {};
	const statChanges = {};
	for (const key of STAT_KEYS) {
		const stat = attributes.attributes[key];
		const value = stat.value ?? null;
		const isChange = stat.prefix === '+' || (typeof value === 'number' && value < 0);
		if (isMount && isChange) {
			stats[key] = null;
			if (value !== null) statChanges[key] = value;
		} else {
			stats[key] = value;
		}
	}
	const skillRefs = (attributes.skills?.data ?? [])
		.map((wrapper) => wrapper.attributes)
		.filter((skillAttributes) => skillAttributes?.skill_group?.data?.attributes)
		.map((skillAttributes) => ({
			id: kebab(skillAttributes.skill_group.data.attributes.code),
			level: skillAttributes.level
		}))
		.sort((a, b) => a.id.localeCompare(b.id) || a.level - b.level);
	const combatArtRefs = (attributes.combat_arts?.data ?? [])
		.map((wrapper) => wrapper.attributes)
		.filter((artAttributes) => artAttributes?.combat_art_group?.data?.attributes)
		.map((artAttributes) => ({
			id: kebab(artAttributes.combat_art_group.data.attributes.code),
			level: artAttributes.level
		}))
		.sort((a, b) => a.id.localeCompare(b.id) || a.level - b.level);
	const spellcraftRefs = (attributes.spellcrafts ?? [])
		.filter((craft) => craft.spell_group?.data?.attributes)
		.map((craft) => ({
			id: kebab(craft.spell_group.data.attributes.code),
			level: craft.level
		}))
		.sort((a, b) => a.id.localeCompare(b.id) || a.level - b.level);
	const stratagemIds = [
		...new Set(
			(attributes.stratagems?.data ?? [])
				.map((wrapper) => wrapper.attributes)
				.filter((stratagem) => stratagem?.name)
				.map((stratagem) => slug(stratagem.name))
		)
	].sort();
	const inventoryRows = (attributes.inventory?.items ?? []).filter(
		(row) => row.item?.data?.attributes?.code
	);
	const traitRefs = [];
	for (const traitEntry of attributes.traits ?? []) {
		const traitAttributes = traitEntry.trait?.data?.attributes;
		const group = traitAttributes?.trait_group?.data?.attributes;
		if (!traitAttributes || !group) continue;
		const ref = { id: kebab(group.code), level: traitAttributes.level };
		if (traitEntry.dynamic_value) ref.dynamicValue = traitEntry.dynamic_value;
		const elements = (traitEntry.dynamic_elements?.data ?? []).map((element) =>
			titleCase(element.attributes.code)
		);
		if (elements.length > 0) ref.dynamicElements = elements;
		traitRefs.push(ref);
	}
	traitRefs.sort((a, b) => a.id.localeCompare(b.id) || a.level - b.level);
	const unit = {
		id: kebab(attributes.code),
		// The producer's own row id, kept because our slug is not reversible: a third of
		// the entries has no code at all, and the Guildhall export has to address their
		// catalog objects by id rather than guess the slug back.
		producerId: character.id,
		name: attributes.name,
		points: attributes.recruitment_cost,
		limit: attributes.limit,
		classes: (attributes.classes?.data ?? []).map((classEntry) =>
			kebab(classEntry.attributes.code)
		),
		stats,
		size: sizeId(attributes.size_info?.size)
	};
	if (skillRefs.length > 0) unit.skills = skillRefs;
	if (traitRefs.length > 0) unit.traits = traitRefs;
	if (combatArtRefs.length > 0) unit.combatArts = combatArtRefs;
	if (spellcraftRefs.length > 0) unit.spellcrafts = spellcraftRefs;
	if (stratagemIds.length > 0) unit.stratagems = stratagemIds;
	if (inventoryRows.length > 0) {
		if (typeof attributes.inventory.space === 'number') {
			unit.inventorySpace = attributes.inventory.space;
		}
		unit.inventory = inventoryRows.map((row) => ({
			id: kebab(row.item.data.attributes.code),
			qty: row.QTY ?? 1
		}));
	}
	const special = specialRules(attributes.abilities_additional_info);
	if (special) unit.specialRules = special;
	if (UPGRADE_LOCKED_CODES.has(attributes.code)) {
		unit.upgradesLocked = true;
	}
	const summon = SUMMON_SPECS[attributes.code];
	if (summon) unit.summon = summon;
	if (isMount && Object.keys(statChanges).length > 0) {
		unit.statChanges = statChanges;
	}
	const mountCode = MOUNT_ASSIGNMENTS[attributes.code];
	if (mountCode) {
		const mountAttributes = characters.find(
			(candidate) => candidate.attributes.code === mountCode
		).attributes;
		unit.mount = {
			unitId: kebab(mountCode),
			points: mountAttributes.recruitment_cost,
			size: sizeId(mountAttributes.size_info?.size)
		};
	}
	if (MOUNT_CODES.has(attributes.code)) {
		buckets.mounts.push(unit);
	} else if (SUMMON_CODES.has(attributes.code)) {
		buckets.summons.push(unit);
	} else if (codes.includes('NEUTRAL')) {
		buckets.neutral.push(unit);
	} else if (codes.length === 1 && FACTIONS[codes[0]]) {
		buckets[FACTIONS[codes[0]]].push(unit);
	} else {
		skipped.push(attributes.code + ' (' + (codes.join(', ') || 'no factions') + ')');
	}
}

const outDir = join(root, 'src', 'lib', 'data', 'content', 'units');
mkdirSync(outDir, { recursive: true });
for (const [key, units] of Object.entries(buckets)) {
	units.sort((a, b) => a.name.localeCompare(b.name));
	writeFileSync(join(outDir, key + '.json'), JSON.stringify(units, null, '\t') + '\n');
	console.log(key + ': ' + units.length + ' units');
}
const classes = buildClassEntries();
writeFileSync(join(outDir, 'classes.json'), JSON.stringify(classes, null, '\t') + '\n');
console.log('classes: ' + classes.length + ' classes');
const skills = buildCatalogEntries(pageProps.skillGroupList.data, 'skills');
writeFileSync(join(outDir, 'skills.json'), JSON.stringify(skills, null, '\t') + '\n');
console.log('skills: ' + skills.length + ' skills');
const traits = buildCatalogEntries(pageProps.traitGroupList.data, 'traits');
// Rules prose the producer catalog still carries in a wording the rulebook has since replaced,
// keyed by our trait id and catalog level. The value is the book's own sentence (Core Rules v1.6,
// List of Traits, p. 68); Freecompany's own builder still prints the stale one, which is why the
// dump never fixes itself. The importer throws when the producer's text no longer reads as the
// sentence being replaced, so a dump that does fix the source drops the override loudly instead
// of the override silently masking a new wording.
const RULE_TEXT_OVERRIDES = {
	'armor-piercing': {
		stale: 'When making a Damage Roll for a Hit with this Trait you only add halved ARM value.',
		levels: {
			1: 'When making a DMG roll for a Hit with this Trait, subtract only half the target’s ARM value.'
		}
	}
};
for (const [id, override] of Object.entries(RULE_TEXT_OVERRIDES)) {
	const entry = traits.find((candidate) => candidate.id === id);
	if (!entry) {
		throw new Error(`RULE_TEXT_OVERRIDES names '${id}', which the dump no longer carries.`);
	}
	for (const [level, text] of Object.entries(override.levels)) {
		const currentText = ((entry.levels ?? {})[level] ?? []).map((segment) => segment.text).join('');
		if (currentText !== override.stale) {
			throw new Error(
				`Trait '${id}' level ${level} reads "${currentText}", not the stale sentence ` +
					`RULE_TEXT_OVERRIDES replaces; drop or retarget the override.`
			);
		}
		entry.levels[level] = richText(text);
	}
}
// CONTINUOUS is one of the rulebook's List of Traits (Core Rules v1.6, p. 68) but has no row in
// the producer's traitGroupList, so nothing in the dump can link to it and the two spells that
// open with the word rendered it as prose. Definition transcribed from the book verbatim - the
// glossary's "PASSive eFFeCt: a continuous effect" is a cross-reference to this entry, not a
// second definition. Same shape as the level-less producer traits (`acute-senses`): no levels,
// so the popup shows one section under the bare name. No producerId, and none is needed - no
// upgrade grants it, so the Guildhall export never resolves it.
traits.push({
	id: 'continuous',
	name: 'Continuous',
	description: richText(
		'An effect with this Trait remains in play until the end of the Quest or until removed with a certain other effect, regardless of other imposed time durations (Sorcery, Enchantment, etc.).'
	)
});
traits.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(outDir, 'traits.json'), JSON.stringify(traits, null, '\t') + '\n');
console.log('traits: ' + traits.length + ' traits');
const combatArts = buildCatalogEntries(pageProps.combatArtGroupList.data, 'combat_arts');
writeFileSync(join(outDir, 'combat-arts.json'), JSON.stringify(combatArts, null, '\t') + '\n');
console.log('combat arts: ' + combatArts.length + ' combat arts');
const spellcrafts = pageProps.spellGroupList.data
	.map((wrapper) => ({ id: kebab(wrapper.attributes.code), name: wrapper.attributes.name }))
	.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(outDir, 'spellcrafts.json'), JSON.stringify(spellcrafts, null, '\t') + '\n');
console.log('spellcrafts: ' + spellcrafts.length + ' spellcrafts');
const spells = [];
for (const group of pageProps.spellGroupList.data) {
	for (const wrapper of group.attributes.spells?.data ?? []) {
		const spell = wrapper.attributes;
		const entry = {
			id: slug(spell.name),
			name: spell.name,
			group: kebab(group.attributes.code),
			element: (spell.element?.data?.attributes?.code ?? '').toLowerCase(),
			level: spell.level,
			effect: richText(spell.effect)
		};
		const pw = parseCost(spell.PW);
		if (pw) entry.pw = pw;
		const type = spellType(spell);
		if (type) entry.type = type;
		const rch = normalize(spell.RCH);
		if (rch) entry.rch = rch;
		const stk = parseCost(spell.STK);
		if (stk) entry.stk = stk;
		spells.push(entry);
	}
}
// The same spell name can sit in two groups (Flare, Inferno, ...): keep ids
// unique by appending the group where the name alone collides.
const idCounts = new Map();
for (const spell of spells) idCounts.set(spell.id, (idCounts.get(spell.id) ?? 0) + 1);
for (const spell of spells) {
	if (idCounts.get(spell.id) > 1) spell.id = spell.id + '-' + spell.group;
}
spells.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(outDir, 'spells.json'), JSON.stringify(spells, null, '\t') + '\n');
console.log('spells: ' + spells.length + ' spells');
const stratagems = pageProps.strategmList.data
	.map((wrapper) => {
		const stratagem = wrapper.attributes;
		return {
			id: slug(stratagem.name),
			name: normalize(stratagem.name),
			type: stratagem.type.toLowerCase(),
			effect: richText(stratagem.effect)
		};
	})
	.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(outDir, 'stratagems.json'), JSON.stringify(stratagems, null, '\t') + '\n');
console.log('stratagems: ' + stratagems.length + ' stratagems');
const items = pageProps.itemList.data.map((wrapper) => {
	const item = wrapper.attributes;
	const entry = {
		id: kebab(item.code),
		producerId: wrapper.id,
		name: normalize(item.name),
		category: item.category.toLowerCase()
	};
	if (item.attack_mode?.mode) entry.mode = kebab(item.attack_mode.mode);
	const toughness = parseCost(item.PW);
	if (toughness && toughness.fixed !== '-') entry.toughness = toughness;
	const reach = parseReach(item.RCH);
	if (reach) entry.reach = reach;
	const stk = parseCost(item.STK);
	if (stk && stk.fixed !== '-') entry.stk = stk;
	entry.effect =
		item.effect && item.effect.trim() !== '' && item.effect.trim() !== '/'
			? richText(item.effect)
			: [];
	if (item.WGT !== null && item.WGT !== undefined) entry.weight = item.WGT;
	return entry;
});
// The neutral "Imported Casting Amplifier" upgrade has no item of its own in the producer catalog.
// Freecompany's builder injects the *same* Casting Amplifier accessory the Sand Kingdoms upgrade
// grants: two of their own exports (Academy Expeditioner with upgrade row 42, Bladebrethren Elite
// with row 9) both end with an inventory entry for item CASTING_AMPLIFIER. We keep our own display
// entry - named after the upgrade the player picked - but it must carry that row's id, because the
// Guildhall export resolves a granted item through `producerId` and refuses the whole army with
// `unknown-item` when there is none. Looked up by code rather than hardcoded, so a renumbered dump
// still resolves it.
const castingAmplifierRow = pageProps.itemList.data.find(
	(wrapper) => wrapper.attributes?.code === 'CASTING_AMPLIFIER'
);
if (!castingAmplifierRow) {
	throw new Error(
		'CASTING_AMPLIFIER is missing from the dump; the Imported one borrows its row id.'
	);
}
items.push({
	id: 'imported-casting-amplifier',
	producerId: castingAmplifierRow.id,
	name: 'Imported Casting Amplifier',
	category: 'accessory',
	mode: 'melee',
	effect: richText("The upgraded model's Spells have +4 RCH."),
	weight: 0
});
// An item a UPGRADE_EFFECTS entry grants but cannot resolve makes every army carrying that upgrade
// unexportable, and nothing downstream can see it - the effect kind is written, the item behind it
// is not addressable. Same reasoning as assertComplete() for the granted rules below.
const grantedItemIds = new Set(
	Object.values(UPGRADE_EFFECTS).flatMap((effects) =>
		effects.flatMap((effect) => ('itemId' in effect ? [effect.itemId] : []))
	)
);
const producerIdByItem = new Map(items.map((entry) => [entry.id, entry.producerId]));
const unexportableItems = [...grantedItemIds].filter(
	(id) => producerIdByItem.get(id) === undefined
);
if (unexportableItems.length > 0) {
	throw new Error(
		'UPGRADE_EFFECTS grants items with no producer row, so the Guildhall export cannot write them: ' +
			unexportableItems.join(', ')
	);
}
items.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(outDir, 'items.json'), JSON.stringify(items, null, '\t') + '\n');
console.log('items: ' + items.length + ' items');
const upgrades = pageProps.upgradeList.data
	.map((wrapper) => {
		const upgrade = wrapper.attributes;
		const factionCode = upgrade.faction?.data?.attributes?.code;
		const factionId = factionCode ? FACTIONS[factionCode] : undefined;
		const entry = {
			id: kebab(upgrade.code) + (factionId ? '-' + factionId : ''),
			producerId: wrapper.id,
			name: normalize(upgrade.name),
			cost: upgrade.cost,
			factionId
		};
		if (upgrade.limit !== null && upgrade.limit !== undefined) entry.limit = upgrade.limit;
		const requirement = parseUpgradeRequirement(upgrade.description);
		if (requirement) entry.requirement = requirement;
		entry.description = richText(upgrade.description);
		entry.effects = UPGRADE_EFFECTS[upgrade.code] ?? [];
		const conditionalCost = UPGRADE_CONDITIONAL_COSTS[upgrade.code];
		if (conditionalCost) entry.costIfPrimaryWeapon = conditionalCost;
		return entry;
	})
	.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(outDir, 'upgrades.json'), JSON.stringify(upgrades, null, '\t') + '\n');
console.log('upgrades: ' + upgrades.length + ' upgrades');
const unmapped = pageProps.upgradeList.data
	.map((wrapper) => wrapper.attributes.code)
	.filter((code) => !(code in UPGRADE_EFFECTS));
if (unmapped.length > 0) {
	console.log('WARNING: upgrades without curated effects: ' + unmapped.join(', '));
}
if (skipped.length > 0) {
	console.log('skipped ' + skipped.length + ' units with no resolvable faction:');
	for (const entry of skipped) console.log(' - ' + entry);
}

/**
 * The Guildhall export artifact. Freecompany's builder stores the **verbatim** Strapi objects -
 * descriptions, image metadata, per-stat row ids and all - and an army exported to it has to carry
 * theirs, not our reduced form. That is why this sits beside the catalogs above rather than being
 * derived from them: everything the importer strips is exactly what their format needs back.
 *
 * It lands under `lib/server`, where SvelteKit turns a client import into a build error, because
 * ~590 KB of someone else's rules prose must never reach a phone. Written minified: it is generated,
 * so a pretty-printed diff would be unreadable anyway, and .prettierignore keeps `npm run lint` off
 * it. Regenerating from this same dump is what stops it drifting from content/units.
 */
const guildhallDir = join(root, 'src', 'lib', 'server', 'guildhall');
mkdirSync(guildhallDir, { recursive: true });

// Only the catalog rows an upgrade can *grant* have to be reconstructible from scratch; every other
// class, skill, combat art, stratagem and trait reaches the export inside its character object.
// Derived from UPGRADE_EFFECTS rather than listed a second time, so it tracks the curation.
const grantedTraits = new Set();
const grantedClasses = new Set();
const grantedSkills = new Set();
const grantedArts = new Set();
const grantedStratagems = new Set();
for (const effects of Object.values(UPGRADE_EFFECTS)) {
	for (const effect of effects ?? []) {
		if (effect.kind === 'trait') grantedTraits.add(effect.traitId);
		if (effect.kind === 'class') grantedClasses.add(effect.classId);
		if (effect.kind === 'skill') grantedSkills.add(effect.skillId);
		if (effect.kind === 'combatArt') grantedArts.add(effect.artId);
		if (effect.kind === 'stratagem') {
			for (const id of effect.stratagemIds ?? []) grantedStratagems.add(id);
		}
		for (const option of effect.options ?? []) {
			if (option.grantTrait?.traitId) grantedTraits.add(option.grantTrait.traitId);
		}
	}
}

// Classes, skills and combat arts are keyed by kebab(code). Stratagems are keyed by slug(name),
// because a third of the producer's stratagems have no usable code - several contain spaces
// ("active support", "solemn- presence") and some are null - and our content ids them by name.
// Both functions are the importer's own, so the artifact's keys match content/units by construction.
const pickByCode = (list, wanted) => list.filter((w) => wanted.has(kebab(w.attributes?.code)));
const pickBySlug = (list, wanted) => list.filter((w) => wanted.has(slug(w.attributes?.name ?? '')));

const guildhallTraitGroups = pickByCode(pageProps.traitGroupList.data, grantedTraits);
const guildhallClasses = pickByCode(pageProps.classList.data, grantedClasses);
const guildhallSkillGroups = pickByCode(pageProps.skillGroupList.data, grantedSkills);
const guildhallCombatArtGroups = pickByCode(pageProps.combatArtGroupList.data, grantedArts);
const guildhallStratagems = pickBySlug(pageProps.strategmList.data, grantedStratagems);

// Throw rather than ship an artifact that quietly cannot build some grant - the export would refuse
// at runtime with no hint that the catalog is missing a row. Same reasoning as sizeId().
const assertComplete = (label, wanted, picked, keyOf) => {
	const have = new Set(picked.map(keyOf));
	const missing = [...wanted].filter((id) => !have.has(id));
	if (missing.length > 0) {
		throw new Error(`UPGRADE_EFFECTS grants ${label} missing from the dump: ${missing.join(', ')}`);
	}
};
const codeOf = (w) => kebab(w.attributes?.code);
const slugOf = (w) => slug(w.attributes?.name ?? '');
assertComplete('traits', grantedTraits, guildhallTraitGroups, codeOf);
assertComplete('classes', grantedClasses, guildhallClasses, codeOf);
assertComplete('skills', grantedSkills, guildhallSkillGroups, codeOf);
assertComplete('combat arts', grantedArts, guildhallCombatArtGroups, codeOf);
assertComplete('stratagems', grantedStratagems, guildhallStratagems, slugOf);

const guildhallCatalog = {
	characters: pageProps.characterList.data,
	upgrades: pageProps.upgradeList.data,
	items: pageProps.itemList.data,
	factions: pageProps.factionList.data,
	// All seven elements, not just the four a choice upgrade currently offers: Mana Catalyst and
	// Elemental Lineage between them cover Fire/Water/Earth/Air today, and the extra three cost
	// ~17 KB against the risk of a future grant refusing to export.
	elements: pageProps.elementList.data,
	traitGroups: guildhallTraitGroups,
	classes: guildhallClasses,
	skillGroups: guildhallSkillGroups,
	combatArtGroups: guildhallCombatArtGroups,
	stratagems: guildhallStratagems
};
writeFileSync(join(guildhallDir, 'catalog.json'), JSON.stringify(guildhallCatalog));
console.log(
	'guildhall catalog: ' +
		guildhallCatalog.characters.length +
		' characters, ' +
		guildhallCatalog.upgrades.length +
		' upgrades, ' +
		guildhallCatalog.items.length +
		' items, ' +
		guildhallCatalog.factions.length +
		' factions, ' +
		guildhallCatalog.elements.length +
		' elements, ' +
		guildhallTraitGroups.length +
		' grantable trait groups, ' +
		guildhallClasses.length +
		' classes, ' +
		guildhallSkillGroups.length +
		' skill groups, ' +
		guildhallCombatArtGroups.length +
		' combat-art groups, ' +
		guildhallStratagems.length +
		' stratagems'
);
