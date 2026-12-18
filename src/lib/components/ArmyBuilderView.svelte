<script lang="ts">
	import { onMount } from 'svelte';
	import {
		spellcraftLevelCap,
		upgradeCostInArmy,
		upgradeSlotsFor,
		type ArmyConstraint,
		type ArmyEntry,
		type ArmyFactionConfig,
		type ArmyFormat,
		type ArmyItemSpec,
		type ArmyRosterPick,
		type ArmyRosterRow,
		type ArmyRulesIndexes,
		type ArmyRulesSpec,
		type ArmySpellSpec,
		type ArmySpellcraftOption,
		type ArmyStats,
		type ArmyStratagemSpec,
		type ArmyUnitSpec,
		type ArmyUnitSize,
		type ArmyUpgradeBlock,
		type ArmyUpgradeSelection,
		type ArmyUpgradeSpec
	} from '$lib/domain';
	import ArmyUpgradeDetail from './ArmyUpgradeDetail.svelte';
	import ArmyUpgradePicker from './ArmyUpgradePicker.svelte';
	import ScreenHeader from './ScreenHeader.svelte';
	import UnitCard from './UnitCard.svelte';

	type Props = {
		faction: ArmyFactionConfig;
		units: ArmyUnitSpec[];
		classIndex: Record<string, ArmyRulesSpec>;
		skillIndex: Record<string, ArmyRulesSpec>;
		traitIndex: Record<string, ArmyRulesSpec>;
		combatArtIndex: Record<string, ArmyRulesSpec>;
		spellcraftIndex: Record<string, ArmyRulesSpec>;
		spells: ArmySpellSpec[];
		stratagemIndex: Record<string, ArmyStratagemSpec>;
		itemIndex: Record<string, ArmyItemSpec>;
		entries: ArmyEntry[];
		upgrades: ArmyUpgradeSpec[];
		upgradeIndex: Record<string, ArmyUpgradeSpec>;
		rulesIndexes: ArmyRulesIndexes;
		armyRows: ArmyRosterRow[];
		/** Roster equipment pool. */
		rosterPicks: ArmyRosterPick[];
		counts: Record<string, number>;
		format: ArmyFormat;
		points: number;
		limit: number;
		isOverLimit: boolean;
		/** Import flow: open directly on the Your-Army panel. */
		startOnArmyPanel: boolean;
		/** True while another flow has borrowed the builder to cut a roster down to a match list. */
		constrained: boolean;
		/** The budgets that cut works inside; null in the free builder. */
		constraint: ArmyConstraint | null;
		/** How many more copies of a unit the roster has; null outside a cut. */
		unitBudget: (unitId: string) => number | null;
		/** Why a copy may not be mounted; null when it may. */
		mountBlock: (entryId: string) => ArmyUpgradeBlock | null;
		/** What is left of the roster's equipment pool, unassigned. */
		poolRemaining: ArmyRosterPick[];
		/**
		 * Hands the finished cut to whichever flow borrowed the builder. Absent outside a cut —
		 * and a cut with no listener shows no Accept, rather than one that silently does nothing.
		 */
		onAccept?: () => void;
		/**
		 * Shares the current cut as a plain Standard list, beside Accept. Present only on a sublist
		 * cut (create or edit) — an online match cut keeps its list private and shows no Share.
		 */
		onShareCut?: () => void;
		onReturn: () => void;
		onSetFormat: (format: ArmyFormat) => void;
		onShareArmy: () => void;
		onSaveArmy: () => void;
		onAddUnit: (unitId: string) => void;
		onRemoveUnit: (unitId: string) => void;
		onRemoveEntry: (entryId: string) => void;
		onToggleMount: (entryId: string) => void;
		onAddUpgrade: (entryId: string, upgradeId: string, selection?: ArmyUpgradeSelection) => void;
		onRemoveUpgrade: (entryId: string, upgradeId: string) => void;
		onAddPick: (upgradeId: string) => void;
		onRemovePick: (upgradeId: string) => void;
	};

	let {
		faction,
		units,
		classIndex,
		skillIndex,
		traitIndex,
		combatArtIndex,
		spellcraftIndex,
		spells,
		stratagemIndex,
		itemIndex,
		entries,
		upgrades,
		upgradeIndex,
		rulesIndexes,
		armyRows,
		rosterPicks,
		counts,
		format,
		points,
		limit,
		isOverLimit,
		startOnArmyPanel,
		constrained,
		constraint,
		unitBudget,
		mountBlock,
		poolRemaining,
		onAccept,
		onShareCut,
		onReturn,
		onSetFormat,
		onShareArmy,
		onSaveArmy,
		onAddUnit,
		onRemoveUnit,
		onRemoveEntry,
		onToggleMount,
		onAddUpgrade,
		onRemoveUpgrade,
		onAddPick,
		onRemovePick
	}: Props = $props();

	/** Copies of one upgrade in the roster pool. */
	function pickQty(upgradeId: string): number {
		return rosterPicks.find((pick) => pick.id === upgradeId)?.qty ?? 0;
	}

	/** The most copies of a unit this build may hold: its own limit, or the roster's budget. */
	function unitCeiling(unit: ArmyUnitSpec): number {
		const room = unitBudget(unit.id);
		if (room === null) return unit.limit;
		return Math.min(unit.limit, (counts[unit.id] ?? 0) + room);
	}

	let canAccept = $derived(entries.length > 0 && !isOverLimit);
	let acceptHint = $derived(
		entries.length === 0
			? 'Add at least one model from your roster.'
			: `Over the ${limit}-point cap — remove ${points - limit} more.`
	);

	let showArmy = $state(false);
	// Import flow: the store flags a code import, open on the Your-Army panel.
	$effect(() => {
		if (startOnArmyPanel) showArmy = true;
	});
	let selectedCard = $state<{
		unit: ArmyUnitSpec;
		stats: ArmyStats;
		size: ArmyUnitSize;
		mounted: boolean;
		mountName?: string;
		/** Item index with upgrade item overrides merged in (roster cards only). */
		itemIndex?: Record<string, ArmyItemSpec>;
		/** The copy's picked upgrades; absent on a catalog unit nobody has picked yet. */
		upgrades?: ArmyUpgradeSpec[];
	} | null>(null);
	/** The roster row currently choosing an upgrade, while the picker is open. */
	let pickerRow = $state<ArmyRosterRow | null>(null);
	/** The upgrade shown in the detail window, while it is open. `unitId` is the
	 * copy it rides on - absent for catalog and roster-pool rows, whose cost
	 * stays the catalog price because no model holds them yet. */
	let detailUpgrade = $state<{ upgrade: ArmyUpgradeSpec; unitId?: string } | null>(null);

	/**
	 * A new copy appends to the end of Your Army, and the pick happens on the
	 * other panel - so scroll that list to the end as soon as the army grows.
	 * The panel is still in the DOM while translated away, which means the new
	 * row is already in view by the time the player flips to it.
	 */
	let armyList = $state<HTMLDivElement | undefined>(undefined);
	let seenEntryCount: number | null = null;
	$effect(() => {
		const count = entries.length;
		// Seeded on the first run, so mounting with an existing army does not scroll.
		const grew = seenEntryCount !== null && count > seenEntryCount;
		seenEntryCount = count;
		if (grew && armyList) armyList.scrollTop = armyList.scrollHeight;
	});

	function freeUpgradeSlots(row: ArmyRosterRow): number {
		return Math.max(0, upgradeSlotsFor(row.upgradedUnit, row.upgrades) - row.upgrades.length);
	}

	/** The printed unit behind a copy: conditional upgrade costs read its base
	 * inventory, never the upgraded one the Kassen Buki itself rewrote. */
	function baseUnitOf(unitId: string | undefined): ArmyUnitSpec | undefined {
		return unitId === undefined ? undefined : units.find((candidate) => candidate.id === unitId);
	}

	/** One entry per free upgrade slot, keyed by slot index for the each block. */
	function upgradeSlotIndexes(row: ArmyRosterRow): number[] {
		return Array.from({ length: freeUpgradeSlots(row) }, (value, index) => index);
	}

	/** The row's spellcrafts with their upgradability, for the picker's choice step. */
	function spellcraftOptionsFor(row: ArmyRosterRow): ArmySpellcraftOption[] {
		return (row.upgradedUnit.spellcrafts ?? []).flatMap((ref) => {
			const group = spellcraftIndex[ref.id];
			if (!group) return [];
			const cap = spellcraftLevelCap(ref.id, row.upgradedUnit, spells);
			return [
				{ id: ref.id, name: group.name, level: ref.level, upgradable: cap > 0 && ref.level < cap }
			];
		});
	}

	// Swipe detection: a mostly-horizontal pointer gesture flips the panels. The gesture is
	// tracked on the window once a pointer goes down inside the strip, so a swipe may start on
	// any child — portrait, stepper, list — while a tap below the threshold still clicks
	// through; flipping at the threshold (not on release) keeps the slide under the finger.
	const SWIPE_MIN_PX = 50;
	let swipeStartX = 0;
	let swipeStartY = 0;
	let swiping = false;
	let lastSwipeAt = 0;
	let stripEl: HTMLDivElement | undefined = $state(undefined);

	function onSwipeDown(e: PointerEvent): void {
		swipeStartX = e.clientX;
		swipeStartY = e.clientY;
		swiping = true;
	}

	function onSwipeMove(e: PointerEvent): void {
		if (!swiping) return;
		const dx = e.clientX - swipeStartX;
		const dy = e.clientY - swipeStartY;
		if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
			swiping = false;
			lastSwipeAt = performance.now();
			showArmy = dx < 0;
		}
	}

	function onSwipeEnd(): void {
		swiping = false;
	}

	// A mouse drag past the threshold still fires click on whatever sat under the cursor;
	// swallow it for a beat after a flip so a swipe never doubles as a tap.
	function swallowPostSwipeClick(e: MouseEvent): void {
		if (performance.now() - lastSwipeAt < 400) {
			e.preventDefault();
			e.stopPropagation();
		}
	}

	onMount(() => {
		const strip = stripEl;
		if (!strip) return;
		strip.addEventListener('click', swallowPostSwipeClick, true);
		return () => strip.removeEventListener('click', swallowPostSwipeClick, true);
	});

	function formatTabClasses(target: ArmyFormat): string {
		return format === target ? 'bg-sky-500/20 text-sky-100' : 'text-slate-400';
	}

	let leaving = $state(false);

	// Return plays the exit like the faction select does: both panels fade out, the bar slides
	// up, and only then does the store swap - from whichever panel the player was looking at.
	function leave(): void {
		if (leaving) return;
		leaving = true;
		setTimeout(onReturn, 300);
	}

	// The arrow into Your Army warms to orange while the army holds models, so the player sees
	// from the other panel that there is something worth looking at; empty, it stays blue.
	function edgeTabClasses(): string {
		return armyRows.length > 0
			? 'bg-orange-300 hover:bg-orange-200 active:bg-orange-200'
			: 'bg-sky-300 hover:bg-sky-200 active:bg-sky-200';
	}
</script>

<svelte:window onpointermove={onSwipeMove} onpointerup={onSwipeEnd} onpointercancel={onSwipeEnd} />

<div class="flex h-dvh flex-col overflow-hidden {leaving ? 'army-leave' : ''}">
	<ScreenHeader wide onBack={leave}>
		{#snippet actions()}
			{#if constrained}
				<span
					class="rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200"
				>
					Cut down from your roster
				</span>
			{:else}
				<div class="flex overflow-hidden rounded-xl border border-slate-600/60 bg-slate-900/60">
					<button
						type="button"
						class={'px-4 py-2 text-sm font-semibold transition ' + formatTabClasses('standard')}
						onclick={() => onSetFormat('standard')}
					>
						Standard
					</button>
					<button
						type="button"
						class={'px-4 py-2 text-sm font-semibold transition ' + formatTabClasses('roster')}
						onclick={() => onSetFormat('roster')}
					>
						Roster
					</button>
				</div>
			{/if}
		{/snippet}
	</ScreenHeader>
	<div class="flex min-h-0 flex-1 flex-col gap-4 px-4 pt-4 pb-6">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex flex-wrap items-center gap-2">
				{#if constrained && onAccept}
					<button
						type="button"
						disabled={!canAccept}
						class="rounded-xl bg-emerald-300 px-4 py-2 text-sm font-semibold whitespace-nowrap text-slate-950 transition enabled:hover:bg-emerald-200 enabled:active:bg-emerald-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
						onclick={onAccept}
					>
						Accept
					</button>
					{#if onShareCut}
						<button
							type="button"
							aria-label="Share Army"
							disabled={entries.length === 0}
							class="rounded-xl border-2 border-sky-500/50 bg-slate-900/40 px-3 py-2 text-xs font-semibold whitespace-nowrap text-sky-100 transition enabled:hover:bg-sky-500/10 enabled:active:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
							onclick={onShareCut}
						>
							Share
						</button>
					{/if}
				{:else if !constrained}
					<button
						type="button"
						aria-label="Share Army"
						disabled={entries.length === 0}
						class="rounded-xl bg-sky-300 px-3 py-2 text-xs font-semibold whitespace-nowrap text-slate-950 transition hover:bg-sky-200 active:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
						onclick={onShareArmy}
					>
						Share Army
					</button>
					<button
						type="button"
						disabled={entries.length === 0}
						class="rounded-xl border-2 border-sky-500/50 bg-slate-900/40 px-3 py-2 text-xs font-semibold whitespace-nowrap text-sky-100 transition enabled:hover:bg-sky-500/10 enabled:active:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
						onclick={onSaveArmy}
					>
						Save Army
					</button>
				{/if}
			</div>
			<div
				class={'rounded-xl border-2 px-4 py-2 text-sm font-bold tabular-nums ' +
					(isOverLimit
						? 'border-red-500/60 text-red-400'
						: 'border-emerald-500/60 text-emerald-300')}
			>
				{points}/{limit}
			</div>
		</div>

		{#if constrained && onAccept && !canAccept}
			<p class="-mt-2 text-xs text-slate-200">{acceptHint}</p>
		{/if}

		<div
			class="relative min-h-0 flex-1 touch-pan-y overflow-hidden"
			role="group"
			aria-label="Army list panels"
			bind:this={stripEl}
			onpointerdown={onSwipeDown}
		>
			<div
				class={'flex h-full w-[200%] transition-transform duration-300 ease-in-out' +
					(showArmy ? ' -translate-x-1/2' : '')}
			>
				<section class="flex w-1/2 flex-col pr-2">
					<div
						class="enter-rise flex min-h-0 flex-1 flex-col rounded-2xl border bg-slate-800/40 p-4 backdrop-blur"
						style="border-color: {faction.color}"
					>
						<h2 class="mb-3 text-sm font-semibold tracking-wide text-sky-300 uppercase">
							Available Units
						</h2>
						<div
							class="min-h-0 flex-1 touch-pan-y space-y-2 overflow-y-auto overscroll-contain pr-1"
						>
							{#each units as unit, index (unit.id)}
								<div
									class="builder-row flex items-center justify-between gap-2 rounded-xl border border-slate-700/50 bg-slate-900/50 px-3 py-2.5"
									style="--rise-delay: {120 + Math.min(index * 40, 480)}ms"
								>
									{#if unit.icon}
										<div class="relative shrink-0">
											<button
												type="button"
												aria-label={'Show unit details for ' + unit.name}
												class="h-[70px] w-[70px] overflow-hidden rounded-lg border-2 bg-slate-900/60 transition hover:bg-slate-800/60 active:bg-slate-800/80"
												style="border-color: {faction.color}"
												onclick={() =>
													(selectedCard = {
														unit,
														stats: unit.stats,
														size: unit.size,
														mounted: false
													})}
											>
												<img src={unit.icon} alt="" class="h-full w-full object-contain" />
											</button>
											<!-- The copy count rides the icon's corner: space in the
											     row is scarce, and a count of zero wears no orb. -->
											{#if (counts[unit.id] ?? 0) > 0}
												<span
													class="pointer-events-none absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums"
													aria-hidden="true"
												>
													{counts[unit.id]}
												</span>
											{/if}
										</div>
									{/if}
									<div>
										<p class="font-medium text-slate-100">{unit.name}</p>
										{#if (counts[unit.id] ?? 0) > 0}
											<span class="sr-only">{counts[unit.id]} in the army</span>
										{/if}
										<div class="mt-1 flex items-center justify-center gap-1.5">
											<span
												class="rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
											>
												Limit {unitCeiling(unit)}
											</span>
											<span
												class="rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums"
											>
												{unit.points} pts
											</span>
										</div>
									</div>
									<!-- Stacked and small: the row's width buys the list another
									     column of name. Both buttons always render; each greys out
									     at its own bound instead of vanishing. -->
									<div class="flex shrink-0 flex-col gap-1">
										<button
											type="button"
											disabled={(counts[unit.id] ?? 0) >= unitCeiling(unit)}
											aria-label={'Add ' + unit.name}
											class="flex h-7 w-9 items-center justify-center rounded-md border-2 border-sky-500/50 bg-slate-900/60 text-base font-bold text-sky-100 transition hover:bg-sky-500/10 active:bg-sky-500/20 disabled:cursor-not-allowed disabled:border-slate-600/40 disabled:text-slate-500 disabled:hover:bg-slate-900/60"
											onclick={() => onAddUnit(unit.id)}
										>
											+
										</button>
										<button
											type="button"
											disabled={(counts[unit.id] ?? 0) === 0}
											aria-label={'Remove ' + unit.name}
											class="flex h-7 w-9 items-center justify-center rounded-md border-2 border-red-500/50 bg-slate-900/60 text-base font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20 disabled:cursor-not-allowed disabled:border-slate-600/40 disabled:text-slate-500 disabled:hover:bg-slate-900/60"
											onclick={() => onRemoveUnit(unit.id)}
										>
											−
										</button>
									</div>
								</div>
							{/each}
							{#if format === 'roster'}
								<h3 class="pt-2 pb-1 text-xs font-semibold tracking-wide text-sky-300 uppercase">
									Equipment
								</h3>
								{#each upgrades as upgrade, index (upgrade.id)}
									<div
										class="builder-row flex items-center justify-between gap-2 rounded-xl border border-slate-700/50 bg-slate-900/50 px-3 py-2.5"
										style="--rise-delay: {120 + Math.min((units.length + index) * 40, 480)}ms"
									>
										{#if upgrade.icon}
											<div class="relative shrink-0">
												<button
													type="button"
													aria-label={'Show details for ' + upgrade.name}
													class="h-14 w-14 overflow-hidden rounded-full border border-slate-950/30 transition hover:opacity-80 active:opacity-80"
													onclick={() => (detailUpgrade = { upgrade })}
												>
													<img src={upgrade.icon} alt="" class="h-full w-full object-cover" />
												</button>
												<!-- The picked count rides the icon's corner exactly
												     like the copy orb on the unit rows. -->
												{#if pickQty(upgrade.id) > 0}
													<span
														class="pointer-events-none absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums"
														aria-hidden="true"
													>
														{pickQty(upgrade.id)}
													</span>
												{/if}
											</div>
										{/if}
										<!-- The same column shape as the unit rows: a wrapping name,
										     then the centred chips with the limit leading the points. -->
										<div class="min-w-0">
											<button
												type="button"
												aria-label={'Show details for ' + upgrade.name}
												class="font-medium text-slate-100 transition hover:text-sky-200 active:text-sky-200"
												onclick={() => (detailUpgrade = { upgrade })}
											>
												{upgrade.name}
											</button>
											{#if pickQty(upgrade.id) > 0}
												<span class="sr-only">{pickQty(upgrade.id)} in the roster</span>
											{/if}
											<div class="mt-1 flex items-center justify-center gap-1.5">
												{#if upgrade.limit}
													<span
														class="rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
													>
														Limit {upgrade.limit}
													</span>
												{/if}
												<span
													class="rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums"
												>
													{upgrade.cost} pts
												</span>
											</div>
										</div>
										<div class="flex shrink-0 flex-col gap-1">
											<button
												type="button"
												disabled={upgrade.limit !== undefined &&
													pickQty(upgrade.id) >= upgrade.limit}
												aria-label={'Add ' + upgrade.name + ' to the roster'}
												class="flex h-7 w-9 items-center justify-center rounded-md border-2 border-sky-500/50 bg-slate-900/60 text-base font-bold text-sky-100 transition hover:bg-sky-500/10 active:bg-sky-500/20 disabled:cursor-not-allowed disabled:border-slate-600/40 disabled:text-slate-500 disabled:hover:bg-slate-900/60"
												onclick={() => onAddPick(upgrade.id)}
											>
												+
											</button>
											<button
												type="button"
												disabled={pickQty(upgrade.id) === 0}
												aria-label={'Remove ' + upgrade.name + ' from the roster'}
												class="flex h-7 w-9 items-center justify-center rounded-md border-2 border-red-500/50 bg-slate-900/60 text-base font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20 disabled:cursor-not-allowed disabled:border-slate-600/40 disabled:text-slate-500 disabled:hover:bg-slate-900/60"
												onclick={() => onRemovePick(upgrade.id)}
											>
												−
											</button>
										</div>
									</div>
								{/each}
							{/if}
						</div>
					</div>
				</section>

				<section class="flex w-1/2 flex-col pl-2">
					<div
						class="enter-rise flex min-h-0 flex-1 flex-col rounded-2xl border bg-slate-800/40 p-4 backdrop-blur"
						style="border-color: {faction.color}"
					>
						<h2 class="mb-3 text-sm font-semibold tracking-wide text-sky-300 uppercase">
							Your Army
						</h2>
						{#if armyRows.length === 0 && rosterPicks.length === 0 && poolRemaining.length === 0}
							<p class="text-sm text-slate-300">No units yet. Add some from the unit list.</p>
						{:else}
							<div
								bind:this={armyList}
								class="min-h-0 flex-1 touch-pan-y space-y-2 overflow-y-auto overscroll-contain pr-1"
							>
								{#each armyRows as row (row.entryId)}
									<div class="rounded-xl border border-slate-700/50 bg-slate-900/50 px-3 py-2.5">
										<div class="flex items-center justify-between gap-2">
											{#if row.icon}
												<button
													type="button"
													aria-label={'Show unit details for ' + row.name}
													class="h-[70px] w-[70px] shrink-0 overflow-hidden rounded-lg border-2 bg-slate-900/60 transition hover:bg-slate-800/60 active:bg-slate-800/80"
													style="border-color: {faction.color}"
													onclick={() => {
														selectedCard = {
															unit: row.effectiveUnit,
															stats: row.effectiveStats,
															size: row.effectiveSize,
															mounted: row.mounted,
															mountName: row.mount?.name,
															itemIndex: { ...itemIndex, ...row.itemOverrides },
															upgrades: row.upgrades
														};
													}}
												>
													<img src={row.icon} alt="" class="h-full w-full object-contain" />
												</button>
											{/if}
											{#if format === 'standard'}
												<div class="flex shrink-0 flex-col gap-1">
													{#each upgradeSlotIndexes(row) as slotIndex (slotIndex)}
														<button
															type="button"
															aria-label={'Add an upgrade to ' + row.name}
															class="flex h-7 w-7 items-center justify-center rounded-md border-2 border-orange-400/50 bg-slate-900/60 text-base font-bold text-orange-300 transition hover:bg-orange-400/10 active:bg-orange-400/20"
															onclick={() => (pickerRow = row)}
														>
															+
														</button>
													{/each}
												</div>
											{/if}
											<div class="min-w-0 flex-1">
												<p class="font-medium text-slate-100">
													{row.name}
												</p>
												<span
													class="mt-1 inline-block rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums"
												>
													{row.points} pts
												</span>
											</div>
											{#if row.mount}
												<button
													type="button"
													disabled={mountBlock(row.entryId) !== null}
													title={mountBlock(row.entryId) !== null
														? 'Not mounted in your roster'
														: undefined}
													aria-label={(row.mounted ? 'Remove ' : 'Add ') +
														row.mount.name +
														' mount for ' +
														row.name}
													class={'relative shrink-0 rounded-lg border-2 p-0.5 transition disabled:cursor-not-allowed disabled:opacity-40 ' +
														(row.mounted ? 'border-emerald-500/60' : 'border-slate-600/60')}
													onclick={() => onToggleMount(row.entryId)}
												>
													{#if row.mount.icon}
														<img
															src={row.mount.icon}
															alt=""
															class="h-9 w-9 rounded object-contain"
														/>
													{/if}
													<span
														class={'absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ' +
															(row.mounted
																? 'bg-emerald-500 text-slate-950'
																: 'bg-red-500/80 text-slate-100')}
													>
														{row.mounted ? '✓' : '✕'}
													</span>
												</button>
											{/if}
											<button
												type="button"
												aria-label={'Remove ' + row.name}
												class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-red-500/50 bg-slate-900/60 text-xl font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20"
												onclick={() => onRemoveEntry(row.entryId)}
											>
												−
											</button>
										</div>
										{#if format === 'standard' && row.upgrades.length > 0}
											<div class="mt-1.5 space-y-1 pl-8">
												{#each row.upgrades as upgrade (upgrade.id)}
													<div class="flex items-center justify-between gap-2">
														<div class="flex min-w-0 items-center gap-1.5">
															<span class="text-slate-300">└</span>
															<button
																type="button"
																aria-label={'Show details for ' + upgrade.name}
																class="flex min-w-0 items-center gap-1.5 rounded-full bg-orange-400 py-0.5 pr-2.5 pl-0.5 text-[11px] font-semibold text-slate-950 transition hover:bg-orange-300 active:bg-orange-300"
																onclick={() => (detailUpgrade = { upgrade, unitId: row.unitId })}
															>
																{#if upgrade.icon}
																	<img
																		src={upgrade.icon}
																		alt=""
																		class="h-5 w-5 shrink-0 rounded-full border border-slate-950/30 object-cover"
																	/>
																{/if}
																<span class="truncate">{upgrade.name}</span>
															</button>
															<span
																class="shrink-0 rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums"
															>
																{upgradeCostInArmy(
																	upgrade,
																	entries,
																	upgradeIndex,
																	baseUnitOf(row.unitId),
																	itemIndex
																)} pts
															</span>
														</div>
														<button
															type="button"
															aria-label={'Remove ' + upgrade.name + ' from ' + row.name}
															class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-red-500/50 bg-slate-900/60 text-xs font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20"
															onclick={() => onRemoveUpgrade(row.entryId, upgrade.id)}
														>
															✕
														</button>
													</div>
												{/each}
											</div>
										{/if}
									</div>
								{/each}
								{#if format === 'roster' && rosterPicks.length > 0}
									<h3 class="pt-2 pb-1 text-xs font-semibold tracking-wide text-sky-300 uppercase">
										Equipment
									</h3>
									{#each rosterPicks as pick (pick.id)}
										{@const upgrade = upgradeIndex[pick.id]}
										{#if upgrade}
											<div
												class="flex items-center justify-between gap-2 rounded-xl border border-slate-700/50 bg-slate-900/50 px-3 py-2.5"
											>
												<div class="flex min-w-0 items-center gap-1.5">
													{#if upgrade.icon}
														<button
															type="button"
															aria-label={'Show details for ' + upgrade.name}
															class="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-slate-950/30 transition hover:opacity-80 active:opacity-80"
															onclick={() => (detailUpgrade = { upgrade })}
														>
															<img src={upgrade.icon} alt="" class="h-full w-full object-cover" />
														</button>
													{/if}
													<button
														type="button"
														aria-label={'Show details for ' + upgrade.name}
														class="truncate font-medium text-slate-100 transition hover:text-sky-200 active:text-sky-200"
														onclick={() => (detailUpgrade = { upgrade })}
													>
														{upgrade.name}
													</button>
												</div>
												<div class="flex shrink-0 items-center gap-1.5">
													<span
														class="rounded-md border border-slate-600/60 bg-slate-900/60 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100 tabular-nums"
													>
														×{pick.qty}
													</span>
													<span
														class="rounded-md border border-emerald-500/50 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums"
													>
														{upgrade.cost * pick.qty} pts
													</span>
													<button
														type="button"
														aria-label={'Remove ' + upgrade.name + ' from the roster'}
														class="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-red-500/50 bg-slate-900/60 text-lg font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20"
														onclick={() => onRemovePick(pick.id)}
													>
														−
													</button>
												</div>
											</div>
										{/if}
									{/each}
								{/if}
								{#if constrained && poolRemaining.length > 0}
									<h3 class="pt-2 pb-1 text-xs font-semibold tracking-wide text-sky-300 uppercase">
										Still in your roster
									</h3>
									<div class="flex flex-wrap gap-1.5">
										{#each poolRemaining as pick (pick.id)}
											{@const upgrade = upgradeIndex[pick.id]}
											{#if upgrade}
												<span
													class="rounded-md border border-slate-600/60 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-100"
												>
													{upgrade.name} ×{pick.qty}
												</span>
											{/if}
										{/each}
									</div>
								{/if}
							</div>
						{/if}
					</div>
				</section>
			</div>
		</div>

		{#if showArmy}
			<button
				type="button"
				aria-label="Show available units"
				class="fixed top-1/2 left-0 -translate-y-1/2 rounded-r-xl bg-sky-300 px-2 py-8 text-xl font-bold text-slate-950 transition hover:bg-sky-200 active:bg-sky-200"
				onclick={() => (showArmy = false)}
			>
				‹
			</button>
		{:else}
			<button
				type="button"
				aria-label="Show your army"
				class={'fixed top-1/2 right-0 -translate-y-1/2 rounded-l-xl px-2 py-8 text-xl font-bold text-slate-950 transition-colors duration-300 ' +
					edgeTabClasses()}
				onclick={() => (showArmy = true)}
			>
				›
			</button>
		{/if}

		{#if selectedCard}
			<UnitCard
				unit={selectedCard.unit}
				{faction}
				{classIndex}
				{skillIndex}
				{traitIndex}
				{combatArtIndex}
				{spellcraftIndex}
				{spells}
				{stratagemIndex}
				itemIndex={selectedCard.itemIndex ?? itemIndex}
				stats={selectedCard.stats}
				size={selectedCard.size}
				mounted={selectedCard.mounted}
				mountName={selectedCard.mountName}
				upgrades={selectedCard.upgrades}
				onClose={() => (selectedCard = null)}
			/>
		{/if}

		{#if pickerRow}
			{@const row = pickerRow}
			{@const pickerEntry = entries.find((candidate) => candidate.id === row.entryId)}
			{#if pickerEntry}
				<ArmyUpgradePicker
					entry={pickerEntry}
					unitName={row.name}
					unit={row.upgradedUnit}
					{upgrades}
					{entries}
					{units}
					{upgradeIndex}
					{rulesIndexes}
					{spells}
					{itemIndex}
					{constraint}
					spellcraftOptions={spellcraftOptionsFor(row)}
					factionColor={faction.color}
					onSelect={(upgradeId) => {
						onAddUpgrade(row.entryId, upgradeId);
						pickerRow = null;
					}}
					onSelectSpellcraft={(upgradeId, spellcraftId) => {
						onAddUpgrade(row.entryId, upgradeId, { spellcraftId });
						pickerRow = null;
					}}
					onSelectChoice={(upgradeId, optionId, selection) => {
						onAddUpgrade(row.entryId, upgradeId, { optionId, ...selection });
						pickerRow = null;
					}}
					onClose={() => (pickerRow = null)}
				/>
			{/if}
		{/if}

		{#if detailUpgrade}
			<ArmyUpgradeDetail
				upgrade={detailUpgrade.upgrade}
				cost={upgradeCostInArmy(
					detailUpgrade.upgrade,
					entries,
					upgradeIndex,
					baseUnitOf(detailUpgrade.unitId),
					itemIndex
				)}
				factionColor={faction.color}
				onClose={() => (detailUpgrade = null)}
			/>
		{/if}
	</div>
</div>
