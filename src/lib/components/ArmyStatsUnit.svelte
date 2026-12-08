<script lang="ts">
	import {
		ARMY_STAT_KEYS,
		armyUnitSizeLabel,
		classPopupFor,
		combatArtPopupFor,
		itemTypeDisplay,
		reachBoxLines,
		rulesLinkPopup,
		skillPopupFor,
		spellCostDisplay,
		spellcraftPopupFor,
		stratagemsFor,
		traitPopupFor,
		upgradePopupFor,
		type ArmyItemSpec,
		type ArmyRulesIndexes,
		type ArmyRulesPopup,
		type ArmyStatsEntry,
		type ArmyTextSegment,
		type ArmyView
	} from '$lib/domain';
	import type { SeatAccent } from './playerAccent';

	type Props = {
		entry: ArmyStatsEntry;
		/** The seat's army: its catalogs resolve the model's items and stratagems. */
		army: ArmyView;
		accent: SeatAccent;
		/** Opens a rules popup on the tracker's screen-root stack, in this seat's hue. */
		onOpenRule: (popup: ArmyRulesPopup, accent: string) => void;
	};

	let { entry, army, accent, onOpenRule }: Props = $props();

	let linkIndexes = $derived<ArmyRulesIndexes>({
		classes: army.classIndex,
		skills: army.skillIndex,
		traits: army.traitIndex,
		combatArts: army.combatArtIndex,
		spellcrafts: army.spellcraftIndex
	});

	/** The model as it plays: a copy reads its merged effective values, a summon its own spec. */
	let model = $derived.by(() => {
		if (entry.kind === 'copy') {
			const row = entry.row;
			return {
				unit: row.effectiveUnit,
				stats: row.effectiveStats,
				size: row.effectiveSize,
				points: row.points as number | null,
				mounted: row.mounted,
				mountName: row.mount?.name,
				itemIndex: { ...army.itemIndex, ...row.itemOverrides },
				summoned: false
			};
		}
		const summon = entry.summon;
		return {
			unit: summon.unit,
			stats: summon.unit.stats,
			size: summon.unit.size,
			points: null as number | null,
			mounted: false,
			mountName: undefined as string | undefined,
			itemIndex: army.itemIndex,
			summoned: true
		};
	});

	type InventoryRow = { item: ArmyItemSpec; qty: number };

	let inventoryRows = $derived.by(() => {
		const rows: InventoryRow[] = [];
		for (const slot of model.unit.inventory ?? []) {
			const item = model.itemIndex[slot.id];
			if (item) rows.push({ item, qty: slot.qty });
		}
		return rows;
	});
	let stratagems = $derived(
		model.unit.stratagems ? stratagemsFor(model.unit.stratagems, army.stratagemIndex) : []
	);
	let specialRules = $derived(model.unit.specialRules ?? []);

	// Upgrade deltas against the printed card: raised green, lowered red. The mount's own stat
	// swap is not an upgrade, so a mounted model's mount-driven values stay neutral.
	let statValueClass = $derived.by(() => {
		const classes: Record<string, string> = {};
		const base = entry.kind === 'copy' ? entry.row.baseStats : null;
		const played = entry.kind === 'copy' ? entry.row.upgradedUnit.stats : null;
		for (const key of ARMY_STAT_KEYS) {
			const b = base?.[key];
			const p = played?.[key];
			const delta = b !== null && b !== undefined && p !== null && p !== undefined ? p - b : 0;
			classes[key] = delta > 0 ? 'text-green-400' : delta < 0 ? 'text-red-400' : 'text-slate-100';
		}
		return classes;
	});
	let classPopups = $derived(
		model.unit.classes.flatMap((id) => {
			const popup = classPopupFor(army.classIndex[id]);
			return popup ? [popup] : [];
		})
	);

	// The ability chips: every tag kind the unit card pills, as plain printed titles. A mounted
	// model reads its merged effective unit, so the mount's skills and traits chip in too.
	let abilityGroups = $derived.by(() => {
		const unit = model.unit;
		const skills = (unit.skills ?? []).flatMap((ref) => {
			const popup = skillPopupFor(army.skillIndex[ref.id], ref);
			return popup ? [popup] : [];
		});
		const traits = (unit.traits ?? []).flatMap((ref) => {
			const popup = traitPopupFor(army.traitIndex[ref.id], ref);
			return popup ? [popup] : [];
		});
		const arts = (unit.combatArts ?? []).flatMap((ref) => {
			const popup = combatArtPopupFor(army.combatArtIndex[ref.id], ref);
			return popup ? [popup] : [];
		});
		const crafts = (unit.spellcrafts ?? []).flatMap((ref) => {
			const popup = spellcraftPopupFor(
				army.spellcraftIndex[ref.id],
				ref,
				unit,
				model.stats,
				army.spells
			);
			return popup ? [popup] : [];
		});
		const upgrades = (entry.kind === 'copy' ? entry.row.upgrades : []).map((spec) =>
			upgradePopupFor(spec)
		);
		return [
			{ label: 'Skills', tags: skills },
			{ label: 'Traits', tags: traits },
			{ label: 'Combat Arts', tags: arts },
			{ label: 'Spellcrafts', tags: crafts },
			{ label: 'Upgrades', tags: upgrades }
		].filter((group) => group.tags.length > 0);
	});

	// Which groups are open (items / stratagems / special). Local to this panel: the Stats
	// view changes nothing about the run, and an open group need not survive leaving the view.
	let open = $state<Record<string, boolean>>({});

	function toggle(key: string): void {
		open[key] = !open[key];
	}
</script>

{#snippet segmentsView(segments: ArmyTextSegment[])}
	{#each segments as segment, segmentIndex (segmentIndex)}
		{#if segment.link}
			{@const target = rulesLinkPopup(linkIndexes, segment.link)}
			{#if target}
				<button
					type="button"
					class="font-semibold text-orange-300 underline decoration-orange-300/50 underline-offset-2 transition hover:text-orange-200"
					onclick={() => onOpenRule(target, accent.hex)}
				>
					{segment.text}
				</button>
			{:else}
				{segment.text}
			{/if}
		{:else}
			{segment.text}
		{/if}
	{/each}
{/snippet}

{#snippet collapseRow(key: string, label: string)}
	<button
		type="button"
		class="flex w-full items-center justify-between gap-2 rounded-lg bg-slate-950/30 px-2.5 py-2 text-left text-xs font-medium text-slate-100 transition hover:bg-slate-950/50"
		aria-expanded={open[key] === true}
		onclick={() => toggle(key)}
	>
		<span class="truncate">{label}</span>
		<span
			aria-hidden="true"
			class="shrink-0 text-[10px] transition-transform duration-200 motion-reduce:transition-none {open[
				key
			]
				? 'rotate-90'
				: ''} {accent.text}"
		>
			▸
		</span>
	</button>
{/snippet}

<div
	class="rounded-2xl border p-3 {accent.border} {accent.surface}"
	data-stats-unit={entry.kind === 'copy' ? entry.row.entryId : entry.summon.id}
>
	<div class="flex items-start gap-2.5">
		{#if model.unit.icon}
			<img
				src={model.unit.icon}
				alt=""
				class="h-12 w-12 shrink-0 rounded-lg border bg-slate-950/40 object-contain {accent.border}"
			/>
		{/if}
		<div class="min-w-0 flex-1">
			<div class="flex items-baseline justify-between gap-2">
				<h3 class="truncate text-sm font-bold text-slate-100">{model.unit.name}</h3>
				{#if model.points !== null}
					<span class="shrink-0 text-[11px] font-semibold tabular-nums {accent.text}">
						{model.points} pts
					</span>
				{/if}
			</div>
			<p class="text-[11px] text-slate-300">
				{model.mounted && model.mountName
					? `Size: ${armyUnitSizeLabel(model.size)} · Mounted on ${model.mountName}`
					: `Size: ${armyUnitSizeLabel(model.size)}`}
			</p>
			{#if classPopups.length > 0}
				<div class="mt-1 flex flex-wrap gap-1">
					{#each classPopups as popup (popup.title)}
						<button
							type="button"
							class="rounded-full bg-sky-300 px-2 py-0.5 text-[10px] font-semibold text-slate-950 transition hover:bg-sky-200"
							onclick={() => onOpenRule(popup, accent.hex)}
						>
							{popup.title}
						</button>
					{/each}
				</div>
			{/if}
			{#if model.summoned}
				<p class="text-[10px] font-semibold tracking-wide text-violet-300 uppercase">Summoned</p>
			{/if}
		</div>
	</div>

	<div class="mt-2.5 grid grid-cols-11 gap-0.5">
		{#each ARMY_STAT_KEYS as key (key)}
			<div class="rounded bg-slate-950/40 px-0.5 py-1 text-center">
				<p class="text-[8px] font-semibold tracking-wide {accent.text}">{key}</p>
				<p class="text-[11px] font-medium tabular-nums {statValueClass[key]}">
					{model.stats[key] ?? '–'}
				</p>
			</div>
		{/each}
	</div>

	{#if abilityGroups.length > 0}
		<div class="mt-2.5 space-y-1">
			{#each abilityGroups as group (group.label)}
				<div class="flex flex-wrap items-center gap-1">
					<span class="mr-0.5 text-[9px] font-semibold tracking-wide uppercase {accent.label}">
						{group.label}
					</span>
					{#each group.tags as popup (popup.title)}
						<button
							type="button"
							class="rounded-full bg-orange-400 px-2 py-0.5 text-[10px] font-semibold text-slate-950 transition hover:bg-orange-300"
							onclick={() => onOpenRule(popup, accent.hex)}
						>
							{popup.title}
						</button>
					{/each}
				</div>
			{/each}
		</div>
	{/if}

	{#if inventoryRows.length > 0}
		<div class="mt-2.5">
			{@render collapseRow(
				'items',
				inventoryRows.length > 1 ? `Items (${inventoryRows.length})` : 'Items'
			)}
			{#if open['items']}
				<!-- One press opens every item in full: no second collapse level (ruling
				     2026-12-08). The branch spine still marks the content as the group's. -->
				<div class="mt-1 ml-2 space-y-1 border-l-2 pl-2 {accent.border}">
					{#each inventoryRows as row (row.item.id)}
						<div class="rounded-lg border border-slate-700/50 bg-slate-950/40 p-2.5">
							<p class="text-xs font-bold text-slate-100">
								{row.qty > 1 ? `${row.item.name} ×${row.qty}` : row.item.name}
							</p>
							<p class="mt-0.5 text-[10px] tracking-wide text-slate-200 uppercase">
								{itemTypeDisplay(row.item.category, row.item.mode)}
							</p>
							{#if row.item.effect.length > 0}
								<p class="mt-1 text-xs text-slate-100">{@render segmentsView(row.item.effect)}</p>
							{/if}
							<div class="mt-1.5 grid grid-cols-5 gap-1">
								<div class="rounded bg-slate-900/60 px-0.5 py-1 text-center">
									<p class="text-[8px] font-semibold tracking-wide {accent.text}">PW</p>
									<p class="text-[9px] font-medium text-slate-100 tabular-nums">
										{spellCostDisplay(row.item.toughness, model.stats) ?? '–'}
									</p>
								</div>
								<div class="rounded bg-slate-900/60 px-0.5 py-1 text-center">
									<p class="text-[8px] font-semibold tracking-wide {accent.text}">RCH</p>
									{#each reachBoxLines(row.item.reach) as line (line)}
										<p class="text-[9px] font-medium text-slate-100 tabular-nums">{line}</p>
									{/each}
								</div>
								<div class="rounded bg-slate-900/60 px-0.5 py-1 text-center">
									<p class="text-[8px] font-semibold tracking-wide {accent.text}">STK</p>
									<p class="text-[9px] font-medium text-slate-100 tabular-nums">
										{spellCostDisplay(row.item.stk, model.stats) ?? '–'}
									</p>
								</div>
								<div class="rounded bg-slate-900/60 px-0.5 py-1 text-center">
									<p class="text-[8px] font-semibold tracking-wide {accent.text}">QTY</p>
									<p class="text-[9px] font-medium text-slate-100 tabular-nums">{row.qty}</p>
								</div>
								<div class="rounded bg-slate-900/60 px-0.5 py-1 text-center">
									<p class="text-[8px] font-semibold tracking-wide {accent.text}">WGT</p>
									<p class="text-[9px] font-medium text-slate-100 tabular-nums">
										{row.item.weight ?? '–'}
									</p>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	{#if stratagems.length > 0}
		<div class="mt-2.5">
			{@render collapseRow(
				'stratagems',
				stratagems.length > 1 ? `Stratagems (${stratagems.length})` : 'Stratagems'
			)}
			{#if open['stratagems']}
				<div class="mt-1 ml-2 space-y-1 border-l-2 pl-2 {accent.border}">
					{#each stratagems as stratagem (stratagem.id)}
						<div class="rounded-lg border border-slate-700/50 bg-slate-950/40 p-2.5">
							<p class="text-xs font-bold text-slate-100">{stratagem.name}</p>
							<p class="mt-1 text-xs text-slate-100">{@render segmentsView(stratagem.effect)}</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	{#if specialRules.length > 0}
		<div class="mt-2.5">
			{@render collapseRow(
				'special',
				specialRules.length > 1 ? `Special Rules (${specialRules.length})` : 'Special Rules'
			)}
			{#if open['special']}
				<div class="mt-1 ml-2 space-y-1 border-l-2 pl-2 {accent.border}">
					{#each specialRules as paragraph, paragraphIndex (paragraphIndex)}
						<div class="rounded-lg border border-slate-700/50 bg-slate-950/40 p-2.5">
							<p class="text-xs text-slate-100">{@render segmentsView(paragraph)}</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/if}
</div>
