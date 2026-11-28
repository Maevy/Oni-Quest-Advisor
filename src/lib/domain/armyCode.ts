import type {
	ArmyEntry,
	ArmyFactionConfig,
	ArmyFactionId,
	ArmyFormat,
	ArmyItemSpec,
	ArmyRosterPick,
	ArmyRulesSpec,
	ArmyUnitContent,
	ArmyUnitSpec,
	ArmyUpgradeChoice,
	ArmyUpgradeSpec
} from './army';

/**
 * Share codes for army lists. A code indexes every piece (faction, units,
 * upgrades, selections, roster equipment) into the sorted content catalogs,
 * so codes stay short (tens of characters, not JWT-sized). A roster
 * fingerprint derived from the catalogs themselves guards the indexes:
 * codes built on a different roster fail loudly instead of decoding into
 * the wrong units.
 *
 * Layout: `A<fp3>:<faction36><s|r>:<entries>[:<picks>]` — entries joined by
 * `_`, one entry = `<unit36>[*][-<upgrade36>[=<choice>]...]`, a choice being
 * a spellcraft index, an option index or an option index plus an item/element
 * index, interpreted through the upgrade's effects. The optional picks
 * section (roster format only) lists the roster equipment pool as
 * `<upgrade36>.<qty36>` tokens.
 *
 * The roster format's character was `t` while the format was still named
 * 'tournament'; codes carrying it still decode, but new codes are written
 * with `r`.
 */

/** The serialized army: faction, format, every copy, and the roster pool. */
export type ArmyList = {
	factionId: ArmyFactionId;
	format: ArmyFormat;
	entries: ArmyEntry[];
	/** Roster equipment pool; absent for standard armies. */
	picks?: ArmyRosterPick[];
};

/** The catalogs a code indexes into; both sides derive the fingerprint from them. */
export type ArmyCodeCatalog = {
	factions: ArmyFactionConfig[];
	units: ArmyUnitContent;
	upgrades: ArmyUpgradeSpec[];
	spellcrafts: ArmyRulesSpec[];
	items: ArmyItemSpec[];
};

export type ArmyCodeDecodeError = 'invalid' | 'roster-mismatch';

export type ArmyCodeDecodeResult =
	{ ok: true; list: ArmyList } | { ok: false; error: ArmyCodeDecodeError };

/** Code layout version, the first character of every code. */
const CODE_VERSION = 'a';

/** Elements an Affinity replacement can name, indexed in the code. */
const CODE_ELEMENTS = ['elder', 'air', 'earth', 'divine', 'fire', 'profane', 'water'];

/** Format characters. `t` is legacy: the roster format used to be named 'tournament'. */
const FORMAT_CHAR_ROSTER = 'r';
const FORMAT_CHAR_ROSTER_LEGACY = 't';

function isRosterFormatChar(char: string): boolean {
	return char === FORMAT_CHAR_ROSTER || char === FORMAT_CHAR_ROSTER_LEGACY;
}

/** Every recruitable unit across all factions plus the neutral pool, by id. */
function codeUnitPool(units: ArmyUnitContent): ArmyUnitSpec[] {
	const all = [...Object.values(units.factionUnits).flat(), ...units.neutralUnits];
	return [...all].sort((a, b) => a.id.localeCompare(b.id));
}

function byId<T extends { id: string }>(specs: T[]): T[] {
	return [...specs].sort((a, b) => a.id.localeCompare(b.id));
}

/** FNV-1a 32-bit; deterministic and dependency-free. */
function fnv1a(text: string): number {
	let hash = 0x811c9dc5;
	for (let index = 0; index < text.length; index++) {
		hash ^= text.charCodeAt(index);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash >>> 0;
}

/** One upgrade effect rendered for the fingerprint: kind plus option order. */
function effectKey(effect: ArmyUpgradeSpec['effects'][number]): string {
	if (effect.kind === 'choice') {
		return 'choice:' + effect.options.map((option) => option.id).join('+');
	}
	return effect.kind;
}

/**
 * Short roster fingerprint (3 base36 chars): equal whenever the indexed
 * catalogs are equal, changed by any unit/upgrade/spellcraft/item edit
 * that would shift an index.
 */
function catalogFingerprint(catalog: ArmyCodeCatalog): string {
	const input = [
		catalog.factions.map((faction) => faction.id).join(','),
		codeUnitPool(catalog.units)
			.map((unit) => unit.id + (unit.mount ? '>' + unit.mount.unitId : ''))
			.join(','),
		byId(catalog.upgrades)
			.map((upgrade) => upgrade.id + '|' + upgrade.effects.map(effectKey).join(';'))
			.join(','),
		byId(catalog.spellcrafts)
			.map((entry) => entry.id)
			.join(','),
		byId(catalog.items)
			.map((item) => item.id)
			.join(','),
		CODE_ELEMENTS.join(',')
	].join('#');
	return (fnv1a(input) % 46656).toString(36).padStart(3, '0');
}

function to36(value: number): string {
	return value.toString(36);
}

function from36(token: string): number | null {
	if (!/^[0-9a-z]+$/.test(token)) return null;
	return Number.parseInt(token, 36);
}

function indexOfById<T extends { id: string }>(specs: T[], id: string): number {
	return specs.findIndex((spec) => spec.id === id);
}

/** The code part selecting an upgrade's spellcraft/option/item/element. */
function encodeSelection(
	entry: ArmyEntry,
	upgrade: ArmyUpgradeSpec,
	spellcrafts: ArmyRulesSpec[],
	items: ArmyItemSpec[]
): string {
	const levelUp = upgrade.effects.some((effect) => effect.kind === 'spellcraftLevelUp');
	const choice = upgrade.effects.find(
		(effect): effect is Extract<ArmyUpgradeSpec['effects'][number], { kind: 'choice' }> =>
			effect.kind === 'choice'
	);
	if (levelUp) {
		const chosen = entry.spellcraftChoices?.[upgrade.id];
		const index = chosen === undefined ? -1 : indexOfById(spellcrafts, chosen);
		if (index === -1) throw new Error('Missing spellcraft choice for ' + upgrade.id);
		return '=' + to36(index);
	}
	if (choice) {
		const picked = entry.upgradeChoices?.[upgrade.id];
		const optionIndex = picked
			? choice.options.findIndex((option) => option.id === picked.option)
			: -1;
		if (picked === undefined || optionIndex === -1) {
			throw new Error('Missing option choice for ' + upgrade.id);
		}
		const option = choice.options[optionIndex];
		let token = '=' + to36(optionIndex);
		if (option.inscribeItem) {
			const itemIndex = picked.itemId ? indexOfById(items, picked.itemId) : -1;
			if (itemIndex === -1) throw new Error('Missing inscribed item for ' + upgrade.id);
			token += ',' + to36(itemIndex);
		} else if (option.replaceAffinity) {
			const elementIndex = picked.removedElement
				? CODE_ELEMENTS.indexOf(picked.removedElement.toLowerCase())
				: -1;
			if (elementIndex === -1) {
				throw new Error('Missing replaced element for ' + upgrade.id);
			}
			token += ',' + to36(elementIndex);
		}
		return token;
	}
	return '';
}

/** Encodes an army list as a compact share code for the current roster. */
export function encodeArmy(list: ArmyList, catalog: ArmyCodeCatalog): string {
	const factionIndex = catalog.factions.findIndex((faction) => faction.id === list.factionId);
	if (factionIndex === -1) throw new Error('Unknown faction: ' + list.factionId);
	const units = codeUnitPool(catalog.units);
	const upgrades = byId(catalog.upgrades);
	const spellcrafts = byId(catalog.spellcrafts);
	const items = byId(catalog.items);
	const entryTokens = list.entries.map((entry) => {
		const unitIndex = indexOfById(units, entry.unitId);
		if (unitIndex === -1) throw new Error('Unknown unit: ' + entry.unitId);
		let token = to36(unitIndex) + (entry.mounted === true ? '*' : '');
		for (const upgradeId of entry.upgrades ?? []) {
			const upgradeIndex = indexOfById(upgrades, upgradeId);
			if (upgradeIndex === -1) throw new Error('Unknown upgrade: ' + upgradeId);
			token +=
				'-' +
				to36(upgradeIndex) +
				encodeSelection(entry, upgrades[upgradeIndex], spellcrafts, items);
		}
		return token;
	});
	if (list.format === 'standard' && (list.picks?.length ?? 0) > 0) {
		throw new Error('Standard armies carry no roster picks');
	}
	const pickTokens =
		list.format === 'roster'
			? (list.picks ?? []).map((pick) => {
					const upgradeIndex = indexOfById(upgrades, pick.id);
					if (upgradeIndex === -1) throw new Error('Unknown upgrade: ' + pick.id);
					if (pick.qty < 1) throw new Error('Empty pick: ' + pick.id);
					return to36(upgradeIndex) + '.' + to36(pick.qty);
				})
			: [];
	const formatChar = list.format === 'standard' ? 's' : FORMAT_CHAR_ROSTER;
	return (
		CODE_VERSION +
		catalogFingerprint(catalog) +
		':' +
		to36(factionIndex) +
		formatChar +
		':' +
		entryTokens.join('_') +
		(list.format === 'roster' ? ':' + pickTokens.join('_') : '')
	);
}

/** Decodes one entry token; null when malformed or out of range. */
function decodeEntry(
	token: string,
	position: number,
	units: ArmyUnitSpec[],
	upgrades: ArmyUpgradeSpec[],
	spellcrafts: ArmyRulesSpec[],
	items: ArmyItemSpec[]
): ArmyEntry | null {
	const parts = token.split('-');
	const unitPart = parts[0];
	if (!unitPart) return null;
	const mounted = unitPart.endsWith('*');
	const unitToken = mounted ? unitPart.slice(0, -1) : unitPart;
	if (mounted && unitToken.includes('*')) return null;
	const unitIndex = from36(unitToken);
	if (unitIndex === null || unitIndex >= units.length) return null;
	const entry: ArmyEntry = {
		id: 'imported-' + (position + 1),
		unitId: units[unitIndex].id
	};
	if (mounted) entry.mounted = true;
	if (parts.length === 1) return entry;
	const upgradeIds: string[] = [];
	const spellcraftChoices: Record<string, string> = {};
	const upgradeChoices: Record<string, ArmyUpgradeChoice> = {};
	for (const upgradeToken of parts.slice(1)) {
		const segments = upgradeToken.split('=');
		if (segments.length > 2) return null;
		const [indexToken, choicePart] = segments;
		const upgradeIndex = from36(indexToken);
		if (upgradeIndex === null || upgradeIndex >= upgrades.length) return null;
		const upgrade = upgrades[upgradeIndex];
		upgradeIds.push(upgrade.id);
		const levelUp = upgrade.effects.some((effect) => effect.kind === 'spellcraftLevelUp');
		const choice = upgrade.effects.find(
			(effect): effect is Extract<ArmyUpgradeSpec['effects'][number], { kind: 'choice' }> =>
				effect.kind === 'choice'
		);
		if (levelUp && choice) return null;
		if (levelUp) {
			if (choicePart === undefined || choicePart.includes(',')) return null;
			const groupIndex = from36(choicePart);
			if (groupIndex === null || groupIndex >= spellcrafts.length) return null;
			spellcraftChoices[upgrade.id] = spellcrafts[groupIndex].id;
		} else if (choice) {
			if (choicePart === undefined) return null;
			const bits = choicePart.split(',');
			const optionIndex = from36(bits[0]);
			if (optionIndex === null || optionIndex >= choice.options.length) return null;
			const option = choice.options[optionIndex];
			if (option.inscribeItem) {
				if (bits.length !== 2) return null;
				const itemIndex = from36(bits[1]);
				if (itemIndex === null || itemIndex >= items.length) return null;
				upgradeChoices[upgrade.id] = { option: option.id, itemId: items[itemIndex].id };
			} else if (option.replaceAffinity) {
				if (bits.length !== 2) return null;
				const elementIndex = from36(bits[1]);
				if (elementIndex === null || elementIndex >= CODE_ELEMENTS.length) return null;
				upgradeChoices[upgrade.id] = {
					option: option.id,
					removedElement: CODE_ELEMENTS[elementIndex]
				};
			} else {
				if (bits.length !== 1) return null;
				upgradeChoices[upgrade.id] = { option: option.id };
			}
		} else if (choicePart !== undefined) {
			return null;
		}
	}
	if (upgradeIds.length > 0) entry.upgrades = upgradeIds;
	if (Object.keys(spellcraftChoices).length > 0) entry.spellcraftChoices = spellcraftChoices;
	if (Object.keys(upgradeChoices).length > 0) entry.upgradeChoices = upgradeChoices;
	return entry;
}

/**
 * Decodes a share code against the current roster: the list on success,
 * 'roster-mismatch' when the fingerprint differs, 'invalid' otherwise.
 */
export function decodeArmy(code: string, catalog: ArmyCodeCatalog): ArmyCodeDecodeResult {
	const invalid: ArmyCodeDecodeResult = { ok: false, error: 'invalid' };
	const normalized = code.trim().toLowerCase();
	if (normalized.length < 6 || normalized[0] !== CODE_VERSION) return invalid;
	if (normalized.slice(1, 4) !== catalogFingerprint(catalog)) {
		return { ok: false, error: 'roster-mismatch' };
	}
	if (normalized[4] !== ':') return invalid;
	const separator = normalized.indexOf(':', 5);
	if (separator === -1) return invalid;
	const head = normalized.slice(5, separator);
	const payloadParts = normalized.slice(separator + 1).split(':');
	if (payloadParts.length > 2) return invalid;
	const [entriesToken, picksToken] = payloadParts;
	if (head.length < 2 || entriesToken === '') return invalid;
	const formatChar = head[head.length - 1];
	if (formatChar !== 's' && !isRosterFormatChar(formatChar)) return invalid;
	if (picksToken !== undefined && !isRosterFormatChar(formatChar)) return invalid;
	const factionIndex = from36(head.slice(0, -1));
	if (factionIndex === null || factionIndex >= catalog.factions.length) return invalid;
	const units = codeUnitPool(catalog.units);
	const upgrades = byId(catalog.upgrades);
	const spellcrafts = byId(catalog.spellcrafts);
	const items = byId(catalog.items);
	const entries: ArmyEntry[] = [];
	for (const [position, token] of entriesToken.split('_').entries()) {
		const entry = decodeEntry(token, position, units, upgrades, spellcrafts, items);
		if (!entry) return invalid;
		entries.push(entry);
	}
	const picks: ArmyRosterPick[] = [];
	if (picksToken) {
		for (const token of picksToken.split('_')) {
			const parts = token.split('.');
			if (parts.length !== 2) return invalid;
			const [upgradeToken, qtyToken] = parts;
			if (!upgradeToken || !qtyToken) return invalid;
			const upgradeIndex = from36(upgradeToken);
			const qty = from36(qtyToken);
			if (upgradeIndex === null || upgradeIndex >= upgrades.length) return invalid;
			if (qty === null || qty < 1) return invalid;
			picks.push({ id: upgrades[upgradeIndex].id, qty });
		}
	}
	return {
		ok: true,
		list: {
			factionId: catalog.factions[factionIndex].id,
			format: formatChar === 's' ? 'standard' : 'roster',
			entries,
			...(picks.length > 0 ? { picks } : {})
		}
	};
}

/**
 * The deep link a share QR encodes: opening it lands in the builder with the list imported.
 * The code travels raw, not percent-encoded — its whole alphabet (base36 and `:_-*=.`) is
 * query-safe, and every escaped colon would cost the QR two bytes of its capacity.
 */
export function armyShareUrl(origin: string, code: string): string {
	return `${origin}/?army=${code}`;
}

/** The Discord command text that makes Chiyo-Bot answer with this army's card. */
export function chiyoArmyCommand(code: string): string {
	return `/chiyo army code:${code}`;
}
