<script lang="ts">
	import {
		affinityElements,
		entryUpgradeBlock,
		inscribableItems,
		upgradeCostInArmy,
		upgradeOptionUsable,
		type ArmyConstraint,
		type ArmyEntry,
		type ArmyItemSpec,
		type ArmyRulesIndexes,
		type ArmySpellSpec,
		type ArmySpellcraftOption,
		type ArmyUnitSpec,
		type ArmyUpgradeBlock,
		type ArmyUpgradeOption,
		type ArmyUpgradeSpec
	} from '$lib/domain';
	import { onEscapeKey } from './escapeKey';

	type Props = {
		entry: ArmyEntry;
		unitName: string;
		/** The upgraded unit of the entry, for spellcraft/option/item steps. */
		unit: ArmyUnitSpec;
		upgrades: ArmyUpgradeSpec[];
		entries: ArmyEntry[];
		units: ArmyUnitSpec[];
		upgradeIndex: Record<string, ArmyUpgradeSpec>;
		rulesIndexes: ArmyRulesIndexes;
		spells: ArmySpellSpec[];
		itemIndex: Record<string, ArmyItemSpec>;
		/** The budgets of a roster being cut down; null in the free builder. */
		constraint: ArmyConstraint | null;
		spellcraftOptions: ArmySpellcraftOption[];
		factionColor: string;
		onSelect: (upgradeId: string) => void;
		onSelectSpellcraft: (upgradeId: string, spellcraftId: string) => void;
		onSelectChoice: (
			upgradeId: string,
			optionId: string,
			selection: { itemId?: string; removedElement?: string }
		) => void;
		onClose: () => void;
	};

	let {
		entry,
		unitName,
		unit,
		upgrades,
		entries,
		units,
		upgradeIndex,
		rulesIndexes,
		spells,
		itemIndex,
		constraint,
		spellcraftOptions,
		factionColor,
		onSelect,
		onSelectSpellcraft,
		onSelectChoice,
		onClose
	}: Props = $props();

	$effect(() => onEscapeKey(onClose));

	/** The printed unit, not the upgraded one: a Kassen Buki discount reads the
	 * primary weapon the model came with, which the upgrade itself replaces. */
	const baseUnit = $derived(units.find((candidate) => candidate.id === entry.unitId));

	const BLOCK_LABELS: Record<ArmyUpgradeBlock, string> = {
		locked: 'This model cannot receive upgrades',
		owned: 'Already taken by this model',
		slots: 'No free upgrade slot',
		limit: 'Army limit reached',
		roster: 'None left in your roster',
		requirement: 'Model does not meet the requirement',
		'max-level': 'Already at the maximum level'
	};

	/** Set while extra selections (spellcraft, option, item) are needed. */
	let pendingUpgrade = $state<ArmyUpgradeSpec | null>(null);
	let pendingOptionId = $state<string | null>(null);

	function blockFor(upgrade: ArmyUpgradeSpec): ArmyUpgradeBlock | null {
		return entryUpgradeBlock(
			entries,
			entry.id,
			upgrade,
			units,
			upgradeIndex,
			rulesIndexes,
			spells,
			itemIndex,
			constraint
		);
	}

	function choiceEffectOf(upgrade: ArmyUpgradeSpec | null) {
		return upgrade?.effects.find(
			(effect): effect is Extract<ArmyUpgradeSpec['effects'][number], { kind: 'choice' }> =>
				effect.kind === 'choice'
		);
	}

	function pickUpgrade(upgrade: ArmyUpgradeSpec): void {
		const needsSpellcraft =
			upgrade.effects.some((effect) => effect.kind === 'spellcraftLevelUp') &&
			spellcraftOptions.filter((option) => option.upgradable).length > 1;
		if (needsSpellcraft || choiceEffectOf(upgrade) !== undefined) {
			pendingUpgrade = upgrade;
			pendingOptionId = null;
		} else {
			onSelect(upgrade.id);
		}
	}

	function back(): void {
		if (pendingOptionId !== null) pendingOptionId = null;
		else pendingUpgrade = null;
	}

	function inscribableFor(optionId: string): ArmyItemSpec[] {
		const option = choiceEffectOf(pendingUpgrade)?.options.find(
			(candidate) => candidate.id === optionId
		);
		if (!option?.inscribeItem) return [];
		return inscribableItems(unit, itemIndex, option.inscribeItem.except);
	}

	/** Whether picking this option still needs the replaced-Affinity step. */
	function needsRemovedElement(option: ArmyUpgradeOption): boolean {
		return option.replaceAffinity !== undefined && affinityElements(unit).length > 1;
	}

	/** The unit's current Affinity elements, capitalized for display. */
	function removedElementOptions(): string[] {
		return affinityElements(unit).map(
			(element) => element.charAt(0).toUpperCase() + element.slice(1)
		);
	}

	/** Why a choice option is disabled, when it is. */
	function optionBlockReason(option: ArmyUpgradeOption): string | null {
		if (upgradeOptionUsable(option, unit, itemIndex)) return null;
		if (option.inscribeItem) return 'No item to inscribe';
		if (option.grantTrait) return 'Model already has this Affinity';
		if (option.replaceAffinity) {
			return affinityElements(unit).length === 0
				? 'Model has no Affinity'
				: 'Model already has this Affinity';
		}
		return null;
	}
</script>

<div
	class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
	role="presentation"
	onclick={(event) => {
		if (event.target === event.currentTarget) onClose();
	}}
>
	<div
		role="dialog"
		tabindex="-1"
		aria-label={'Choose an upgrade for ' + unitName}
		class="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border-2 bg-slate-900/95 p-4 shadow-xl"
		style="border-color: {factionColor}"
	>
		{#if pendingUpgrade && choiceEffectOf(pendingUpgrade) && pendingOptionId !== null}
			{@const pendingOption = choiceEffectOf(pendingUpgrade)?.options.find(
				(candidate) => candidate.id === pendingOptionId
			)}
			{#if pendingOption?.replaceAffinity}
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">
						Replace an Affinity
					</h2>
					<button
						type="button"
						aria-label="Back to the options"
						class="rounded-lg border border-slate-600/60 px-2.5 py-1.5 text-xs text-slate-100 transition hover:bg-slate-800/60 active:bg-slate-800"
						onclick={back}
					>
						Back
					</button>
				</div>
				<p class="mt-2 text-xs text-slate-200">
					{pendingUpgrade.name}: choose the current Affinity that
					{pendingOption.label} replaces.
				</p>
				<div class="mt-3 space-y-2">
					{#each removedElementOptions() as element (element)}
						<button
							type="button"
							class="w-full rounded-xl border border-slate-700/50 bg-slate-800/40 p-2.5 text-left transition hover:border-orange-400/50 hover:bg-slate-800/70 active:bg-slate-800/70"
							onclick={() =>
								pendingUpgrade &&
								pendingOptionId !== null &&
								onSelectChoice(pendingUpgrade.id, pendingOptionId, {
									removedElement: element.toLowerCase()
								})}
						>
							<p class="text-sm font-medium text-slate-100">{element}</p>
							<p class="mt-0.5 text-xs text-slate-100">
								This Affinity is replaced by {pendingOption.label}.
							</p>
						</button>
					{/each}
				</div>
			{:else}
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">Choose an Item</h2>
					<button
						type="button"
						aria-label="Back to the options"
						class="rounded-lg border border-slate-600/60 px-2.5 py-1.5 text-xs text-slate-100 transition hover:bg-slate-800/60 active:bg-slate-800"
						onclick={back}
					>
						Back
					</button>
				</div>
				<p class="mt-2 text-xs text-slate-200">
					{pendingUpgrade.name}: choose the item to inscribe. Its weight drops by 1 and its Strike
					rises by 1.
				</p>
				<div class="mt-3 space-y-2">
					{#each inscribableFor(pendingOptionId) as item (item.id)}
						<button
							type="button"
							class="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-700/50 bg-slate-800/40 p-2.5 text-left transition hover:border-orange-400/50 hover:bg-slate-800/70 active:bg-slate-800/70"
							onclick={() =>
								pendingUpgrade &&
								pendingOptionId !== null &&
								onSelectChoice(pendingUpgrade.id, pendingOptionId, { itemId: item.id })}
						>
							<p class="text-sm font-medium text-slate-100">{item.name}</p>
							<p class="text-[10px] whitespace-nowrap text-slate-200 uppercase">
								WGT {item.weight}
							</p>
						</button>
					{/each}
				</div>
			{/if}
		{:else if pendingUpgrade && choiceEffectOf(pendingUpgrade)}
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">Choose an Option</h2>
				<button
					type="button"
					aria-label="Back to the upgrade list"
					class="rounded-lg border border-slate-600/60 px-2.5 py-1.5 text-xs text-slate-100 transition hover:bg-slate-800/60 active:bg-slate-800"
					onclick={back}
				>
					Back
				</button>
			</div>
			<p class="mt-2 text-xs text-slate-200">{pendingUpgrade.name}: choose one option.</p>
			<div class="mt-3 space-y-2">
				{#each choiceEffectOf(pendingUpgrade)?.options ?? [] as option (option.id)}
					{@const reason = optionBlockReason(option)}
					<button
						type="button"
						disabled={reason !== null}
						class={'w-full rounded-xl border p-2.5 text-left transition ' +
							(reason === null
								? 'border-slate-700/50 bg-slate-800/40 hover:border-orange-400/50 hover:bg-slate-800/70 active:bg-slate-800/70'
								: 'cursor-not-allowed border-slate-700/40 bg-slate-900/40 opacity-50')}
						onclick={() => {
							if (!pendingUpgrade) return;
							if (option.inscribeItem || needsRemovedElement(option)) {
								pendingOptionId = option.id;
							} else {
								onSelectChoice(pendingUpgrade.id, option.id, {});
							}
						}}
					>
						<p class="text-sm font-medium text-slate-100">{option.label}</p>
						{#if reason}
							<p class="mt-0.5 text-xs font-semibold text-red-400">{reason}</p>
						{/if}
					</button>
				{/each}
			</div>
		{:else if pendingUpgrade}
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">
					Advance a Spellcraft
				</h2>
				<button
					type="button"
					aria-label="Back to the upgrade list"
					class="rounded-lg border border-slate-600/60 px-2.5 py-1.5 text-xs text-slate-100 transition hover:bg-slate-800/60 active:bg-slate-800"
					onclick={back}
				>
					Back
				</button>
			</div>
			<p class="mt-2 text-xs text-slate-200">
				{pendingUpgrade.name}: choose which spellcraft to raise one level.
			</p>
			<div class="mt-3 space-y-2">
				{#each spellcraftOptions as option (option.id)}
					<button
						type="button"
						disabled={!option.upgradable}
						class={'w-full rounded-xl border p-2.5 text-left transition ' +
							(option.upgradable
								? 'border-slate-700/50 bg-slate-800/40 hover:border-orange-400/50 hover:bg-slate-800/70 active:bg-slate-800/70'
								: 'cursor-not-allowed border-slate-700/40 bg-slate-900/40 opacity-50')}
						onclick={() => pendingUpgrade && onSelectSpellcraft(pendingUpgrade.id, option.id)}
					>
						<p class="text-sm font-medium text-slate-100">{option.name}</p>
						{#if option.upgradable}
							<p class="mt-0.5 text-xs text-slate-100">
								Level {option.level} → {option.level + 1}
							</p>
						{:else}
							<p class="mt-0.5 text-xs font-semibold text-red-400">Already at the maximum level</p>
						{/if}
					</button>
				{/each}
			</div>
		{:else}
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">
					Upgrade {unitName}
				</h2>
				<button
					type="button"
					aria-label="Close upgrade picker"
					class="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600/60 text-slate-100 transition hover:bg-slate-800/60 active:bg-slate-800"
					onclick={onClose}
				>
					✕
				</button>
			</div>
			<div class="mt-3 space-y-2">
				{#each upgrades as upgrade (upgrade.id)}
					{@const block = blockFor(upgrade)}
					<button
						type="button"
						disabled={block !== null}
						class={'w-full rounded-xl border p-2.5 text-left transition ' +
							(block
								? 'cursor-not-allowed border-slate-700/40 bg-slate-900/40 opacity-50'
								: 'border-slate-700/50 bg-slate-800/40 hover:border-orange-400/50 hover:bg-slate-800/70 active:bg-slate-800/70')}
						onclick={() => pickUpgrade(upgrade)}
					>
						<div class="flex gap-2.5">
							{#if upgrade.icon}
								<img
									src={upgrade.icon}
									alt=""
									class="h-14 w-14 shrink-0 rounded-lg border border-slate-700/50 object-cover"
								/>
							{/if}
							<div class="min-w-0 flex-1">
								<div class="flex items-baseline justify-between gap-2">
									<p class="text-sm font-medium text-slate-100">{upgrade.name}</p>
									<p class="text-xs font-semibold whitespace-nowrap text-orange-300 tabular-nums">
										{upgradeCostInArmy(upgrade, entries, upgradeIndex, baseUnit, itemIndex)} pts
									</p>
								</div>
								{#if upgrade.limit}
									<p class="mt-0.5 text-[10px] tracking-wide text-slate-300 uppercase">
										Max {upgrade.limit} per army
									</p>
								{/if}
								<p class="mt-1 text-xs text-slate-100">
									{upgrade.description.map((segment) => segment.text).join('')}
								</p>
								{#if block}
									<p class="mt-1 text-xs font-semibold text-red-400">
										{BLOCK_LABELS[block]}
									</p>
								{/if}
							</div>
						</div>
					</button>
				{/each}
			</div>
		{/if}
	</div>
</div>
