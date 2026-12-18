import {
	ARMY_FORMAT_POINTS,
	addArmyUnit,
	addEntryUpgrade,
	addRosterPick,
	armyPoints,
	constraintAllowsUnit,
	constraintFromRoster,
	constraintMountRoom,
	constraintRemaining,
	constraintUnitRoom,
	decodeArmy,
	encodeArmy,
	indexArmyRules,
	isOverArmyLimit,
	mountToggleConflicts,
	removeArmyCopy,
	removeArmyEntry,
	removeEntryUpgrade,
	removeRosterPick,
	rosterPickPoints,
	savedArmyFormat,
	toggleArmyMount,
	unitsForFaction,
	upgradesForFaction,
	type ArmyCodeCatalog,
	type ArmyCodeDecodeError,
	type ArmyConstraint,
	type ArmyEntry,
	type ArmyFactionId,
	type ArmyFormat,
	type ArmyItemSpec,
	type ArmyRosterPick,
	type ArmyRulesIndexes,
	type ArmyUnitSpec,
	type ArmyUpgradeBlock,
	type ArmyUpgradeSelection,
	type ArmyUpgradeSpec,
	type SavedArmy
} from '$lib/domain';
import {
	addSavedArmy,
	detachSublists,
	loadSavedArmies,
	removeSavedArmy,
	updateSavedArmy
} from '$lib/data/savedArmies';
import { contentStore } from './content.svelte';

/** In-session army builder state plus the device's saved army lists. */
class ArmyBuilderStore {
	factionId = $state<ArmyFactionId | null>(null);
	format = $state<ArmyFormat>('standard');
	entries = $state<ArmyEntry[]>([]);
	/** Opens the builder on the Your-Army panel; set by a code import. */
	startOnArmyPanel = $state(false);
	savedArmies = $state<SavedArmy[]>([]);
	/** Roster equipment pool; empty in standard armies. */
	rosterPicks = $state<ArmyRosterPick[]>([]);
	/** Budgets while a roster is being cut down to a match list; null in the free builder. */
	constraint = $state<ArmyConstraint | null>(null);
	/**
	 * The roster a cut will be **saved** against, when it is a sublist build rather than an online
	 * match cut. `sublistId` is the save being edited, or null for a new sublist. An online cut
	 * leaves this null — its Accept hands the code to the match instead of saving.
	 */
	sublistCut = $state<{ rosterId: string; sublistId: string | null } | null>(null);

	points = $derived(
		armyPoints(this.entries, this.units, this.upgradeIndex, this.itemIndex) +
			rosterPickPoints(this.rosterPicks, this.upgradeIndex)
	);
	limit = $derived(ARMY_FORMAT_POINTS[this.format]);
	isOverLimit = $derived(isOverArmyLimit(this.points, this.format));

	/** Units available to the selected faction: its exclusives plus the neutral pool. */
	get units(): ArmyUnitSpec[] {
		if (this.factionId === null) return [];
		const factionUnits = unitsForFaction(this.factionId, contentStore.armyUnits);
		const constraint = this.constraint;
		return constraint === null
			? factionUnits
			: factionUnits.filter((unit) => constraintAllowsUnit(constraint, unit.id));
	}

	/** Mount options (never recruitable standalone). */
	get mounts(): ArmyUnitSpec[] {
		return contentStore.armyUnits.mounts;
	}

	/** Upgrades available to the selected faction: neutral pool plus own exclusives. */
	get upgrades(): ArmyUpgradeSpec[] {
		if (this.factionId === null) return [];
		const factionUpgrades = upgradesForFaction(this.factionId, contentStore.armyUpgrades);
		const constraint = this.constraint;
		return constraint === null
			? factionUpgrades
			: factionUpgrades.filter((upgrade) => (constraint.upgradeQty[upgrade.id] ?? 0) > 0);
	}

	get upgradeIndex(): Record<string, ArmyUpgradeSpec> {
		return indexArmyRules(contentStore.armyUpgrades);
	}

	get itemIndex(): Record<string, ArmyItemSpec> {
		return indexArmyRules(contentStore.armyItems);
	}

	/** Rules catalogs keyed by id, feeding upgrade max-level checks. */
	get rulesIndexes(): ArmyRulesIndexes {
		return {
			classes: indexArmyRules(contentStore.armyClasses),
			skills: indexArmyRules(contentStore.armySkills),
			traits: indexArmyRules(contentStore.armyTraits),
			combatArts: indexArmyRules(contentStore.armyCombatArts),
			spellcrafts: indexArmyRules(contentStore.armySpellcrafts)
		};
	}

	selectFaction(factionId: ArmyFactionId): void {
		this.factionId = factionId;
		this.format = 'standard';
		this.entries = [];
		this.rosterPicks = [];
		this.constraint = null;
		this.sublistCut = null;
		this.startOnArmyPanel = false;
	}

	/** Switches the format, clearing the list - the page confirms beforehand. */
	setFormat(format: ArmyFormat): void {
		if (format === this.format) return;
		// A cut-down build has no format to switch to: it is Standard by definition.
		if (this.constraint !== null) return;
		this.format = format;
		this.entries = [];
		this.rosterPicks = [];
		this.startOnArmyPanel = false;
	}

	/** Adds one copy of an upgrade to the roster pool (limit-guarded). */
	addRosterPick(upgradeId: string): void {
		// A cut-down build is a Standard list: its equipment is assigned per copy, never pooled.
		if (this.constraint !== null) return;
		this.rosterPicks = addRosterPick(this.rosterPicks, upgradeId, this.upgrades);
	}

	removeRosterPick(upgradeId: string): void {
		this.rosterPicks = removeRosterPick(this.rosterPicks, upgradeId);
	}

	addUnit(unitId: string): void {
		const constraint = this.constraint;
		if (constraint !== null && constraintUnitRoom(constraint, this.entries, unitId) < 1) return;
		this.entries = addArmyUnit(this.entries, unitId, this.units, crypto.randomUUID());
	}

	/** Removes one copy via the available-units stepper (the most recently added). */
	removeUnit(unitId: string): void {
		this.entries = removeArmyCopy(this.entries, unitId);
	}

	removeEntry(entryId: string): void {
		this.entries = removeArmyEntry(this.entries, entryId);
	}

	/** The picked upgrades a mount toggle on this copy would invalidate. */
	mountConflicts(entryId: string): ArmyUpgradeSpec[] {
		return mountToggleConflicts(
			this.entries,
			entryId,
			this.units,
			this.upgradeIndex,
			this.rulesIndexes,
			contentStore.armySpells,
			this.itemIndex
		);
	}

	/**
	 * Flips the mount on one copy, dropping the upgrades the new size
	 * invalidates - the page confirms beforehand.
	 */
	toggleMount(entryId: string): void {
		if (this.mountBlock(entryId) !== null) return;
		let next = this.entries;
		for (const upgrade of this.mountConflicts(entryId)) {
			next = removeEntryUpgrade(next, entryId, upgrade.id);
		}
		this.entries = toggleArmyMount(next, entryId, this.units);
	}

	/** Picks an upgrade for one copy unless the domain rules block it. */
	addUpgrade(entryId: string, upgradeId: string, selection?: ArmyUpgradeSelection): void {
		const upgrade = this.upgradeIndex[upgradeId];
		if (!upgrade) return;
		this.entries = addEntryUpgrade(
			this.entries,
			entryId,
			upgrade,
			this.units,
			this.upgradeIndex,
			this.rulesIndexes,
			contentStore.armySpells,
			this.itemIndex,
			selection,
			this.constraint
		);
	}

	removeUpgrade(entryId: string, upgradeId: string): void {
		this.entries = removeEntryUpgrade(this.entries, entryId, upgradeId);
	}

	// --- cutting a roster down to a match list ---

	/** What is left of the roster's equipment pool, for the constrained builder's summary. */
	get poolRemaining(): ArmyRosterPick[] {
		const constraint = this.constraint;
		return constraint === null ? [] : constraintRemaining(constraint, this.entries);
	}

	/** How many more copies of a unit the roster has; null outside a cut-down build. */
	unitBudget(unitId: string): number | null {
		const constraint = this.constraint;
		return constraint === null ? null : constraintUnitRoom(constraint, this.entries, unitId);
	}

	/**
	 * Why this copy may not be mounted, or null when it may. Unmounting is always allowed — the
	 * roster's mounted copies are a ceiling that only ever comes down.
	 */
	mountBlock(entryId: string): ArmyUpgradeBlock | null {
		const constraint = this.constraint;
		if (constraint === null) return null;
		const entry = this.entries.find((candidate) => candidate.id === entryId);
		if (!entry || entry.mounted === true) return null;
		return constraintMountRoom(constraint, this.entries, entry.unitId) < 1 ? 'roster' : null;
	}

	/**
	 * Opens a constrained build: the roster code becomes the budget and the list starts empty in
	 * Standard format. Returns the decode error, or null on success.
	 *
	 * `existingCut` pre-fills the build from a prior Standard cut of the same roster — an online
	 * "Edit match list" or a saved sublist being reopened — replayed under the same budgets so it
	 * can never exceed what the roster held.
	 */
	beginRosterCut(code: string, existingCut?: string): ArmyCodeDecodeError | null {
		const decoded = decodeArmy(code, this.codeCatalog);
		if (!decoded.ok) return decoded.error;
		if (decoded.list.format !== 'roster') return 'invalid';
		const constraint = constraintFromRoster(decoded.list.entries, decoded.list.picks);
		let entries: ArmyEntry[] = [];
		let startOnArmyPanel = false;
		if (existingCut !== undefined) {
			const cut = decodeArmy(existingCut, this.codeCatalog);
			if (!cut.ok) return cut.error;
			if (cut.list.format !== 'standard' || cut.list.factionId !== decoded.list.factionId) {
				return 'invalid';
			}
			const replayed = this.replayEntries(cut.list.entries, decoded.list.factionId, constraint);
			if (replayed === null) return 'invalid';
			entries = replayed;
			startOnArmyPanel = true;
		}
		this.factionId = decoded.list.factionId;
		this.format = 'standard';
		this.entries = entries;
		this.rosterPicks = [];
		this.constraint = constraint;
		this.sublistCut = null;
		this.startOnArmyPanel = startOnArmyPanel;
		return null;
	}

	/**
	 * Opens a new sublist cut from a saved roster: the constrained builder plus the session that
	 * makes Accept save the result attached to this roster rather than hand it to a match.
	 */
	beginSublistCut(roster: SavedArmy): ArmyCodeDecodeError | null {
		const error = this.beginRosterCut(roster.code);
		if (error !== null) return error;
		this.sublistCut = { rosterId: roster.id, sublistId: null };
		return null;
	}

	/**
	 * Reopens a saved sublist for editing: the parent roster's budgets, pre-filled with the
	 * sublist's picks. A sublist whose roster save is gone loads as an ordinary free Standard list
	 * instead — the pointer is dropped on delete, so this is only a guard against a stale store.
	 */
	beginSublistEdit(sublist: SavedArmy): ArmyCodeDecodeError | null {
		const roster = this.savedArmies.find((army) => army.id === sublist.rosterId);
		if (!roster) return this.importArmy(sublist.code);
		const error = this.beginRosterCut(roster.code, sublist.code);
		if (error !== null) return error;
		this.sublistCut = { rosterId: roster.id, sublistId: sublist.id };
		return null;
	}

	/**
	 * Persists the open sublist cut under a name — a new save attached to the roster, or an update
	 * of the sublist being edited. Null on success, an error message otherwise. Accept's guards
	 * apply: an empty or over-cap cut refuses.
	 */
	saveSublist(name: string): string | null {
		const session = this.sublistCut;
		if (session === null || this.factionId === null) return 'No roster cut is open.';
		const trimmed = name.trim();
		if (trimmed === '') return 'Give the sublist a name first.';
		const code = this.acceptCut();
		if (code === null) {
			return this.entries.length === 0
				? 'Add at least one model from your roster.'
				: 'Over the 85-point cap — remove models to save.';
		}
		const existing =
			session.sublistId !== null
				? this.savedArmies.find((army) => army.id === session.sublistId)
				: undefined;
		if (existing) {
			updateSavedArmy({ ...existing, name: trimmed, code });
		} else {
			addSavedArmy({
				id: crypto.randomUUID(),
				name: trimmed,
				factionId: this.factionId,
				code,
				createdAt: new Date().toISOString(),
				format: 'standard',
				rosterId: session.rosterId
			});
		}
		this.sublistCut = null;
		this.refreshSavedArmies();
		return null;
	}

	/**
	 * The finished cut as a Standard army code, or null while there is nothing to accept or the
	 * list is over the cap. The builder never blocks an over-cap pick — it shows the total in red
	 * and refuses here, the same way it has always treated the free builder.
	 */
	acceptCut(): string | null {
		if (this.constraint === null || this.isOverLimit) return null;
		return this.exportArmyCode();
	}

	/** The catalogs an army code indexes into (and fingerprints against). */
	private get codeCatalog(): ArmyCodeCatalog {
		return {
			factions: contentStore.armyFactions,
			units: contentStore.armyUnits,
			upgrades: contentStore.armyUpgrades,
			spellcrafts: contentStore.armySpellcrafts,
			items: contentStore.armyItems
		};
	}

	/** The compact share code for the current army; null while it is empty. */
	exportArmyCode(): string | null {
		if (!this.factionId || this.entries.length === 0) return null;
		return encodeArmy(
			{
				factionId: this.factionId,
				format: this.format,
				entries: this.entries,
				...(this.format === 'roster' && this.rosterPicks.length > 0
					? { picks: this.rosterPicks }
					: {})
			},
			this.codeCatalog
		);
	}

	/** Re-reads the device's saved armies (call when the load dialog opens). */
	refreshSavedArmies(): void {
		this.savedArmies = loadSavedArmies();
	}

	/** Persists the current army under a name; null on success, an error message otherwise. */
	saveArmy(name: string): string | null {
		const trimmed = name.trim();
		if (trimmed === '') return 'Give the army a name first.';
		const code = this.exportArmyCode();
		if (!code || !this.factionId) return 'The army is empty.';
		addSavedArmy({
			id: crypto.randomUUID(),
			name: trimmed,
			factionId: this.factionId,
			code,
			createdAt: new Date().toISOString(),
			format: this.format
		});
		this.refreshSavedArmies();
		return null;
	}

	/** Deletes a saved army from the device. */
	deleteSavedArmy(armyId: string): void {
		const army = this.savedArmies.find((candidate) => candidate.id === armyId);
		// A deleted roster leaves its sublists behind as standalone Standard saves.
		if (army && savedArmyFormat(army) === 'roster') detachSublists(armyId);
		removeSavedArmy(armyId);
		this.refreshSavedArmies();
	}

	/**
	 * Loads an army from a share code, replaying every pick through the
	 * domain guards so an import can never yield an invalid army. Null on
	 * success, the decode error otherwise.
	 */
	importArmy(code: string): ArmyCodeDecodeError | null {
		const decoded = decodeArmy(code, this.codeCatalog);
		if (!decoded.ok) return decoded.error;
		const { factionId, format, entries } = decoded.list;
		const next = this.replayEntries(entries, factionId, null);
		if (next === null) return 'invalid';
		const availableUpgrades = upgradesForFaction(factionId, contentStore.armyUpgrades);
		let nextPicks: ArmyRosterPick[] = [];
		for (const pick of decoded.list.picks ?? []) {
			for (let copy = 0; copy < pick.qty; copy++) {
				const grown = addRosterPick(nextPicks, pick.id, availableUpgrades);
				if (grown === nextPicks) return 'invalid';
				nextPicks = grown;
			}
		}
		this.factionId = factionId;
		this.format = format;
		this.entries = next;
		this.rosterPicks = nextPicks;
		// An import replaces the whole list, so any budget left over from a cut would be wrong.
		this.constraint = null;
		this.sublistCut = null;
		this.startOnArmyPanel = true;
		return null;
	}

	/**
	 * Replays a decoded list's copies, mounts and upgrades through the same guards the interactive
	 * builder uses, so a replay can never yield an illegal army. With a constraint the roster's
	 * budgets gate each pick too — a cut pre-fill that exceeds them is rejected whole. Returns the
	 * rebuilt entries, or null when any pick is blocked.
	 */
	private replayEntries(
		listEntries: ArmyEntry[],
		factionId: ArmyFactionId,
		constraint: ArmyConstraint | null
	): ArmyEntry[] | null {
		const units = unitsForFaction(factionId, contentStore.armyUnits);
		const unitIds = new Set(units.map((unit) => unit.id));
		const upgradeIds = new Set(
			upgradesForFaction(factionId, contentStore.armyUpgrades).map((upgrade) => upgrade.id)
		);
		for (const entry of listEntries) {
			if (!unitIds.has(entry.unitId)) return null;
			for (const upgradeId of entry.upgrades ?? []) {
				if (!upgradeIds.has(upgradeId)) return null;
			}
		}
		let next: ArmyEntry[] = [];
		for (const entry of listEntries) {
			if (constraint !== null && constraintUnitRoom(constraint, next, entry.unitId) < 1)
				return null;
			const before = next.length;
			next = addArmyUnit(next, entry.unitId, units, entry.id);
			if (next.length === before) return null;
			if (entry.mounted) {
				if (constraint !== null && constraintMountRoom(constraint, next, entry.unitId) < 1) {
					return null;
				}
				next = toggleArmyMount(next, entry.id, units);
			}
		}
		const upgradeIndex = indexArmyRules(contentStore.armyUpgrades);
		for (const entry of listEntries) {
			for (const upgradeId of entry.upgrades ?? []) {
				const upgrade = upgradeIndex[upgradeId];
				if (!upgrade) return null;
				const choice = entry.upgradeChoices?.[upgradeId];
				const before = next;
				next = addEntryUpgrade(
					next,
					entry.id,
					upgrade,
					units,
					upgradeIndex,
					this.rulesIndexes,
					contentStore.armySpells,
					this.itemIndex,
					{
						spellcraftId: entry.spellcraftChoices?.[upgradeId],
						optionId: choice?.option,
						itemId: choice?.itemId,
						removedElement: choice?.removedElement
					},
					constraint
				);
				if (next === before) return null;
			}
		}
		return next;
	}

	/** Resets the builder when returning to the main menu. */
	leave(): void {
		this.factionId = null;
		this.format = 'standard';
		this.entries = [];
		this.rosterPicks = [];
		this.constraint = null;
		this.sublistCut = null;
		this.startOnArmyPanel = false;
	}
}

export const armyBuilderStore = new ArmyBuilderStore();
