import {
	loadArmyClasses,
	loadArmyCombatArts,
	loadArmyFactions,
	loadArmyItems,
	loadArmySkills,
	loadArmySpellcrafts,
	loadArmySpells,
	loadArmyStratagems,
	loadArmyTraits,
	loadArmyUnits,
	loadArmyUpgrades,
	loadFactions,
	loadHostiles,
	loadMissions,
	loadRulebook,
	loadSchemes
} from '$lib/data';
import {
	decodeArmy,
	indexArmyRules,
	resolveArmyEntries,
	summonableUnits,
	unitsForFaction,
	type ArmyCodeCatalog,
	type ArmyEntry,
	type ArmyFactionConfig,
	type ArmyFactionId,
	type ArmyFormat,
	type ArmyItemSpec,
	type ArmyRulesIndexes,
	type ArmyRulesSpec,
	type ArmySpellSpec,
	type ArmyStratagemSpec,
	type ArmyUnitContent,
	type ArmyUpgradeSpec,
	type ArmyView,
	type Faction,
	type HostileBehaviourCard,
	type Mission,
	type PickedArmy,
	type Rulebook,
	type SchemeCard,
	type SummonedModel,
	type SummonedRow,
	type UnitVitality
} from '$lib/domain';

class ContentStore {
	missions = $state<Mission[]>([]);
	factions = $state<Faction[]>([]);
	armyFactions = $state<ArmyFactionConfig[]>([]);
	armyUnits = $state<ArmyUnitContent>({
		factionUnits: {},
		neutralUnits: [],
		mounts: [],
		summons: []
	});
	armyClasses = $state<ArmyRulesSpec[]>([]);
	armySkills = $state<ArmyRulesSpec[]>([]);
	armyTraits = $state<ArmyRulesSpec[]>([]);
	armyCombatArts = $state<ArmyRulesSpec[]>([]);
	armySpellcrafts = $state<ArmyRulesSpec[]>([]);
	armySpells = $state<ArmySpellSpec[]>([]);
	armyStratagems = $state<ArmyStratagemSpec[]>([]);
	armyItems = $state<ArmyItemSpec[]>([]);
	armyUpgrades = $state<ArmyUpgradeSpec[]>([]);
	schemes = $state<SchemeCard[]>([]);
	hostileCards = $state<HostileBehaviourCard[]>([]);
	loaded = $state(false);
	armyLoaded = $state(false);
	armyRulesLoaded = $state(false);
	hostilesLoaded = $state(false);
	rulebook = $state<Rulebook | null>(null);
	private armyLoading: Promise<void> | null = null;
	private armyRulesLoading: Promise<void> | null = null;
	private spellbookLoading: Promise<void> | null = null;
	private hostileLoading: Promise<void> | null = null;
	private rulebookLoading: Promise<void> | null = null;

	/** Core content needed immediately: missions, scheme decks, factions. */
	load(): void {
		if (this.loaded) return;
		this.missions = loadMissions();
		this.factions = loadFactions();
		this.schemes = loadSchemes();
		this.loaded = true;
	}

	/**
	 * Army builder catalogs, fetched on demand when the army flow is first
	 * entered — they live in separate chunks and stay out of the initial JS.
	 */
	loadArmy(): Promise<void> {
		if (this.armyLoaded) return Promise.resolve();
		this.armyLoading ??= (async () => {
			const [
				armyUnits,
				armyClasses,
				armySkills,
				armyTraits,
				armyCombatArts,
				armySpellcrafts,
				armySpells,
				armyStratagems,
				armyItems,
				armyUpgrades
			] = await Promise.all([
				loadArmyUnits(),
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
			this.armyFactions = loadArmyFactions();
			this.armyUnits = armyUnits;
			this.armyClasses = armyClasses;
			this.armySkills = armySkills;
			this.armyTraits = armyTraits;
			this.armyCombatArts = armyCombatArts;
			this.armySpellcrafts = armySpellcrafts;
			this.armySpells = armySpells;
			this.armyStratagems = armyStratagems;
			this.armyItems = armyItems;
			this.armyUpgrades = armyUpgrades;
			this.armyLoaded = true;
		})();
		return this.armyLoading;
	}

	/**
	 * The five rules catalogs a rules link resolves against, fetched on demand. The rulebook's
	 * reference chapters are generated from them, so opening the book needs the same text the unit
	 * card's popups read - but not the units, items and upgrades the army builder pulls in.
	 */
	loadArmyRules(): Promise<void> {
		if (this.armyRulesLoaded) return Promise.resolve();
		this.armyRulesLoading ??= (async () => {
			const [armyClasses, armySkills, armyTraits, armyCombatArts, armySpellcrafts] =
				await Promise.all([
					loadArmyClasses(),
					loadArmySkills(),
					loadArmyTraits(),
					loadArmyCombatArts(),
					loadArmySpellcrafts()
				]);
			this.armyClasses = armyClasses;
			this.armySkills = armySkills;
			this.armyTraits = armyTraits;
			this.armyCombatArts = armyCombatArts;
			this.armySpellcrafts = armySpellcrafts;
			this.armyRulesLoaded = true;
		})();
		return this.armyRulesLoading;
	}

	/**
	 * The Spellbook's catalogs - every spell, the school names and the five rules catalogs its
	 * links resolve against - fetched on the first tab press. A run that already loaded the army
	 * builder has them; online never loads the army catalogs for its own sake, so the book pulls
	 * just these chunks, not the units, items and upgrades the builder needs.
	 */
	loadSpellbook(): Promise<void> {
		if (this.armyLoaded) return Promise.resolve();
		this.spellbookLoading ??= (async () => {
			const [armySpells] = await Promise.all([loadArmySpells(), this.loadArmyRules()]);
			this.armySpells = armySpells;
		})();
		return this.spellbookLoading;
	}

	/**
	 * The Hostile Book's content - the behaviour cards plus the full army catalogs, fetched on
	 * the first tab press. Unlike the Spellbook it genuinely needs the units (the card's icon
	 * and its model's stats popup) and the items and stratagems that popup reads, so it rides
	 * loadArmy() rather than pulling a minimal subset.
	 */
	loadHostileBook(): Promise<void> {
		if (this.hostilesLoaded) return Promise.resolve();
		this.hostileLoading ??= (async () => {
			const [cards] = await Promise.all([loadHostiles(), this.loadArmy()]);
			this.hostileCards = cards;
			this.hostilesLoaded = true;
		})();
		return this.hostileLoading;
	}

	/** The rulebook text, fetched on demand when the rulebook screen is first entered. */
	loadRulebook(): Promise<void> {
		if (this.rulebook) return Promise.resolve();
		this.rulebookLoading ??= (async () => {
			this.rulebook = await loadRulebook();
		})();
		return this.rulebookLoading;
	}

	/**
	 * Resolves a run's summoned creatures against the catalogs. A creature whose unit the
	 * current content no longer has is dropped rather than drawn blank - the same ruling as a
	 * code that no longer decodes: better absent than wrong. Public because online's board folds
	 * its summons out of the interaction log rather than holding them in a store.
	 */
	summonRows(summons: SummonedModel[]): SummonedRow[] {
		if (summons.length === 0) return [];
		const pool = summonableUnits(this.armyUnits);
		const rows: SummonedRow[] = [];
		for (const summon of summons) {
			const unit = pool.find((candidate) => candidate.id === summon.unitId);
			if (unit) rows.push({ id: summon.id, summonerId: summon.summonerId, unit });
		}
		return rows;
	}

	/**
	 * The catalogs an army code indexes into. Every decode in the app goes through this, so a
	 * code and the fingerprint that guards it are always computed against the same content.
	 */
	get armyCodeCatalog(): ArmyCodeCatalog {
		return {
			factions: this.armyFactions,
			units: this.armyUnits,
			upgrades: this.armyUpgrades,
			spellcrafts: this.armySpellcrafts,
			items: this.armyItems
		};
	}

	/** The rules indexes a rules link resolves against, for overlays outside an army view. */
	get armyRulesIndexes(): ArmyRulesIndexes {
		return {
			classes: indexArmyRules(this.armyClasses),
			skills: indexArmyRules(this.armySkills),
			traits: indexArmyRules(this.armyTraits),
			combatArts: indexArmyRules(this.armyCombatArts),
			spellcrafts: indexArmyRules(this.armySpellcrafts)
		};
	}

	/** The item index, for overlays outside an army view (the Hostile Book's unit card). */
	get armyItemIndex(): Record<string, ArmyItemSpec> {
		return indexArmyRules(this.armyItems);
	}

	/** The stratagem index, for overlays outside an army view (the Hostile Book's unit card). */
	get armyStratagemIndex(): Record<string, ArmyStratagemSpec> {
		return indexArmyRules(this.armyStratagems);
	}

	/**
	 * Resolves a run's attached-army snapshot into everything the read-only Army view renders.
	 * Null when nothing is picked, the catalogs are still loading, or the snapshot no longer
	 * decodes against the current roster — a code from before a content update must refuse to
	 * render rather than resolve the wrong units.
	 */
	armyView(
		picked: PickedArmy | null,
		vitality: Record<string, UnitVitality>,
		summons: SummonedModel[] = []
	): ArmyView | null {
		if (!picked || !this.armyLoaded) return null;
		const decoded = decodeArmy(picked.code, this.armyCodeCatalog);
		if (!decoded.ok) return null;
		const faction = this.armyFactions.find((candidate) => candidate.id === decoded.list.factionId);
		if (!faction) return null;
		const upgradeIndex = indexArmyRules(this.armyUpgrades);
		return {
			army: picked,
			rows: resolveArmyEntries(
				decoded.list.entries,
				unitsForFaction(decoded.list.factionId, this.armyUnits),
				this.armyUnits.mounts,
				upgradeIndex,
				indexArmyRules(this.armyItems)
			),
			picks: decoded.list.picks ?? [],
			summons: this.summonRows(summons),
			faction,
			upgradeIndex,
			classIndex: indexArmyRules(this.armyClasses),
			skillIndex: indexArmyRules(this.armySkills),
			traitIndex: indexArmyRules(this.armyTraits),
			combatArtIndex: indexArmyRules(this.armyCombatArts),
			spellcraftIndex: indexArmyRules(this.armySpellcrafts),
			spells: this.armySpells,
			stratagemIndex: indexArmyRules(this.armyStratagems),
			itemIndex: indexArmyRules(this.armyItems),
			vitality
		};
	}
	/**
	 * The combat list's entries as the builder holds them - what a seat publishes as its board
	 * once the round runs. Null when nothing is picked or the code no longer decodes.
	 */
	armyEntries(picked: PickedArmy | null): ArmyEntry[] | null {
		if (!picked || !this.armyLoaded) return null;
		const decoded = decodeArmy(picked.code, this.armyCodeCatalog);
		return decoded.ok ? decoded.list.entries : null;
	}

	/**
	 * The same view as {@link armyView}, but from board entries a seat published rather than from
	 * a code this device holds: the opponent's half of the online flower board. Their entry ids
	 * arrive as declared, so the fold and their device key the same copies; nothing here decodes,
	 * and the snapshot carries no code because none ever travelled.
	 */
	armyViewFromEntries(
		army: { name: string; factionId: ArmyFactionId; format: ArmyFormat },
		entries: ArmyEntry[],
		vitality: Record<string, UnitVitality>
	): ArmyView | null {
		if (!this.armyLoaded) return null;
		const faction = this.armyFactions.find((candidate) => candidate.id === army.factionId);
		if (!faction) return null;
		const upgradeIndex = indexArmyRules(this.armyUpgrades);
		return {
			army: { name: army.name, factionId: army.factionId, code: '', format: army.format },
			// Online has no summons yet: they arrive with the interaction log's own event type.
			summons: [],
			rows: resolveArmyEntries(
				entries,
				unitsForFaction(army.factionId, this.armyUnits),
				this.armyUnits.mounts,
				upgradeIndex,
				indexArmyRules(this.armyItems)
			),
			picks: [],
			faction,
			upgradeIndex,
			classIndex: indexArmyRules(this.armyClasses),
			skillIndex: indexArmyRules(this.armySkills),
			traitIndex: indexArmyRules(this.armyTraits),
			combatArtIndex: indexArmyRules(this.armyCombatArts),
			spellcraftIndex: indexArmyRules(this.armySpellcrafts),
			spells: this.armySpells,
			stratagemIndex: indexArmyRules(this.armyStratagems),
			itemIndex: indexArmyRules(this.armyItems),
			vitality
		};
	}
}

export const contentStore = new ContentStore();
