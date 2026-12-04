<script lang="ts">
	import {
		hostileEntries,
		hostileLinkPopup,
		romanNumeral,
		type ArmyItemSpec,
		type ArmyRulesIndexes,
		type ArmyRulesPopup,
		type ArmySpellRow,
		type ArmySpellSpec,
		type ArmyStratagemSpec,
		type ArmyTextSegment,
		type ArmyUnitContent,
		type ArmyUnitSpec,
		type HostileBehaviourCard,
		type HostileSide
	} from '$lib/domain';
	import { elementChipClasses } from './elementAccent';
	import { onEscapeKey } from './escapeKey';
	import UnitCard from './UnitCard.svelte';

	type Props = {
		/** The behaviour cards; empty until the first tab press triggers the lazy load. */
		cards: HostileBehaviourCard[];
		/** The unit content a card's model resolves against, for its icon and stats. */
		units: ArmyUnitContent;
		/** The rules catalogs a directive's linked word resolves against. */
		rulesIndexes: ArmyRulesIndexes;
		spells: ArmySpellSpec[];
		stratagemIndex: Record<string, ArmyStratagemSpec>;
		itemIndex: Record<string, ArmyItemSpec>;
		/** The tab was pressed: the page starts the lazy catalog load. */
		onOpen: () => void;
	};

	let { cards, units, rulesIndexes, spells, stratagemIndex, itemIndex, onOpen }: Props = $props();

	let open = $state(false);
	/** Per-card side: absent or false is the printed Active side, true the Reactive one. */
	let flipped = $state<Record<string, boolean>>({});
	/** Open rules popups, stacked; each remembers the model its links resolve against. */
	let popupStack = $state<Array<{ popup: ArmyRulesPopup; unit: ArmyUnitSpec }>>([]);
	/** The model whose stats card is open over the book. */
	let cardUnit = $state<ArmyUnitSpec | null>(null);

	let entries = $derived(hostileEntries(cards, units));

	/** The book's amber, shared by the tab, the card frames and the stats card's border.
	 * The theme variable, not a hex: Tailwind 4's amber-400 is an oklch value, and a v3 hex
	 * would wear a visibly different amber beside the tab. */
	const HOSTILE_ACCENT = 'var(--color-amber-400)';

	// One registration serves the book and its rules-popup stack. The stats card registers
	// above it while mounted, so Escape folds the topmost layer first.
	$effect(() => {
		if (!open) return;
		return onEscapeKey(() => {
			if (popupStack.length > 0) closeTopPopup();
			else open = false;
		});
	});

	function openBook(): void {
		open = true;
		onOpen();
	}

	function closeBook(): void {
		open = false;
		popupStack = [];
		cardUnit = null;
	}

	function toggleFlip(unitId: string): void {
		flipped = { ...flipped, [unitId]: !flipped[unitId] };
	}

	function openPopup(popup: ArmyRulesPopup, unit: ArmyUnitSpec): void {
		popupStack = [...popupStack, { popup, unit }];
	}

	function closeTopPopup(): void {
		popupStack = popupStack.slice(0, -1);
	}

	type SpellGroup = { element: string; label: string; rows: ArmySpellRow[] };

	/** Group the already Elder-first sorted spell rows by element, as the unit card does. */
	function spellGroups(rows: ArmySpellRow[]): SpellGroup[] {
		const groups: SpellGroup[] = [];
		for (const row of rows) {
			const last = groups[groups.length - 1];
			if (last && last.element === row.element) last.rows.push(row);
			else groups.push({ element: row.element, label: row.elementName, rows: [row] });
		}
		return groups;
	}
</script>

<!-- The same rich-text recipe as the Spellbook, resolved with the card's own model as
     context: a spellcraft link opens the spells this model can cast, an item link its
     effect text. A word that resolves to nothing stays plain rather than promising a click. -->
{#snippet segmentsView(segments: ArmyTextSegment[], unit: ArmyUnitSpec)}
	{#each segments as segment, segmentIndex (segmentIndex)}
		{#if segment.link}
			{@const target = hostileLinkPopup(segment.link, rulesIndexes, unit, spells, itemIndex)}
			{#if target}
				<button
					type="button"
					class="font-semibold text-orange-300 underline decoration-orange-300/50 underline-offset-2 transition hover:text-orange-200"
					onclick={() => openPopup(target, unit)}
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

{#snippet sideView(side: HostileSide, unit: ArmyUnitSpec)}
	<p class="text-xs text-slate-100">
		<span class="font-semibold text-slate-400">Target Priority:</span>
		{side.targetPriority}
	</p>
	{#if side.special}
		<p class="mt-1 text-xs text-slate-100">
			<span class="font-semibold text-slate-400">Special:</span>
			{@render segmentsView(side.special, unit)}
		</p>
	{/if}
	{#each side.steps as step (step.title)}
		<p class="mt-2 text-[10px] font-semibold tracking-wide text-amber-300 uppercase">
			{step.title}
		</p>
		<ol class="mt-1 space-y-1">
			{#each step.directives as directive, index (index)}
				<li class="flex gap-1.5 text-xs text-slate-100">
					<span class="shrink-0 text-slate-500 tabular-nums">{index + 1}.</span>
					<span class="min-w-0">
						<span class="text-slate-300">{directive.condition}:</span>
						{@render segmentsView(directive.action, unit)}
					</span>
				</li>
			{/each}
		</ol>
	{/each}
{/snippet}

<!-- The amber sibling below the Spellbook tab: the Spellbook owns the vertical centre, this
     bar's top edge sits 76px below it (half its own 128px height plus the 12px gap), the
     mirror of the lilac Schemes bar above. Centred by its top edge, so no translate competes
     with the panel's slide. -->
<button
	type="button"
	aria-label="Open the hostile behaviour panel"
	class="fixed top-[calc(50%+76px)] right-0 z-40 flex h-32 w-9 items-center justify-center rounded-l-xl bg-amber-400 shadow-lg transition-colors hover:bg-amber-300 active:bg-amber-300"
	onclick={openBook}
>
	<span class="block -rotate-90 text-sm font-bold whitespace-nowrap text-amber-950">
		Hostiles
	</span>
</button>

{#if open}
	<!-- Outside press closes, the same contract as the other books: an 85vw panel leaves a
	     sliver of backdrop on a phone to press. -->
	<button
		type="button"
		aria-label="Close the hostile behaviour panel"
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm"
		onclick={closeBook}
	></button>
	<div
		role="dialog"
		tabindex="-1"
		aria-label="Hostiles"
		class="hostile-panel fixed inset-y-0 right-0 z-50 flex w-[85vw] max-w-sm flex-col border-l border-amber-400/30 bg-slate-900/95 shadow-2xl"
	>
		<div class="border-b border-slate-700/50 px-4 py-3">
			<h2 class="text-sm font-semibold tracking-wide text-amber-300 uppercase">Hostiles</h2>
			<p class="mt-0.5 text-xs text-slate-400">Neutral model behaviour</p>
		</div>
		<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
			{#if entries.length === 0}
				<p class="mt-4 text-sm text-slate-400 italic">Loading hostiles…</p>
			{:else}
				{#each entries as entry (entry.unit.id)}
					{@const isReactive = flipped[entry.unit.id] === true}
					<article
						class="mt-4 rounded-xl border-2 border-amber-400/60 bg-slate-800/40 p-3"
						data-hostile-id={entry.unit.id}
					>
						<div class="flex items-center gap-2.5">
							<!-- The model's icon opens its stats card in the middle, the same
							     unit card the summon picker uses - framed in the book's amber
							     rather than a faction it does not belong to. -->
							<button
								type="button"
								class="h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 border-amber-400/60 bg-slate-900/60 transition hover:border-amber-300"
								aria-label="Show {entry.unit.name} stats"
								onclick={() => (cardUnit = entry.unit)}
							>
								{#if entry.unit.icon}
									<img src={entry.unit.icon} alt="" class="h-full w-full object-cover" />
								{:else}
									<span class="flex h-full w-full items-center justify-center text-slate-500">
										?
									</span>
								{/if}
							</button>
							<div class="min-w-0 flex-1">
								<p class="text-sm font-semibold text-slate-100">{entry.unit.name}</p>
								<p class="mt-0.5">
									<span
										class="inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase {isReactive
											? 'border-sky-400/30 bg-sky-400/10 text-sky-300'
											: 'border-amber-400/30 bg-amber-400/10 text-amber-300'}"
									>
										{isReactive ? 'Reactive' : 'Active'}
									</span>
								</p>
							</div>
							<button
								type="button"
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-600/60 bg-slate-900/60 text-slate-300 transition hover:border-amber-400/60 hover:text-amber-300"
								aria-label="Flip to the {isReactive ? 'active' : 'reactive'} side"
								onclick={() => toggleFlip(entry.unit.id)}
							>
								<svg
									viewBox="0 0 24 24"
									class="h-5 w-5"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M8 3 4 7l4 4" />
									<path d="M4 7h16" />
									<path d="m16 21 4-4-4-4" />
									<path d="M20 17H4" />
								</svg>
							</button>
						</div>
						<!-- Both printed faces ride stacked in one grid cell so the card keeps
						     the taller side's height while it turns; the hidden face is inert,
						     so its links cannot be pressed or focused through the back. -->
						<div class="hostile-flip-scene mt-2.5">
							<div class="hostile-flip-card" class:is-flipped={isReactive}>
								<div class="hostile-flip-face" aria-hidden={isReactive} inert={isReactive}>
									{@render sideView(entry.card.active, entry.unit)}
								</div>
								<div
									class="hostile-flip-face hostile-flip-face--back"
									aria-hidden={!isReactive}
									inert={!isReactive}
								>
									{@render sideView(entry.card.reactive, entry.unit)}
								</div>
							</div>
						</div>
					</article>
				{/each}
			{/if}
		</div>
	</div>

	<!-- The rules popups a linked word opens, stacked over the panel exactly as the unit card
	     stacks them over itself: a link inside a popup pushes the next layer, Escape and an
	     outside press fold one layer at a time. -->
	{#each popupStack as layer, index (index)}
		<div
			class="fixed inset-0 flex items-center justify-center bg-slate-950/50 p-6"
			style="z-index: {60 + index * 10}"
			role="presentation"
			onclick={(event) => {
				if (event.target === event.currentTarget) closeTopPopup();
			}}
		>
			<div
				role="dialog"
				tabindex="-1"
				aria-label={layer.popup.title}
				class={'max-h-[75dvh] w-full overflow-y-auto rounded-2xl border-2 bg-slate-900/95 p-4 shadow-xl ' +
					(layer.popup.spells ? 'max-w-md' : 'max-w-sm')}
				style="border-color: {HOSTILE_ACCENT}"
			>
				<h3 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">
					{layer.popup.title}
				</h3>
				{#if layer.popup.spells}
					{#if layer.popup.spells.length > 0}
						<div class="mt-2 space-y-3">
							{#each spellGroups(layer.popup.spells) as group (group.element)}
								<div>
									<span
										class="inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase {elementChipClasses(
											group.element
										)}"
									>
										{group.label}
									</span>
									<div class="mt-1.5 space-y-1.5">
										{#each group.rows as spell (spell.element + '-' + spell.level + '-' + spell.name)}
											<div class="rounded-xl border border-slate-700/50 bg-slate-800/40 p-2.5">
												<div class="flex items-baseline justify-between gap-2">
													<p class="text-sm font-medium text-slate-100">{spell.name}</p>
													<p
														class="text-[10px] font-semibold whitespace-nowrap text-sky-300 uppercase"
													>
														Lv {spell.level}
													</p>
												</div>
												<p class="mt-1 text-xs text-slate-100">
													{@render segmentsView(spell.effect, layer.unit)}
												</p>
												{#if spell.pw || spell.type || spell.rch || spell.stk}
													<div class="mt-1.5 flex flex-wrap gap-1">
														{#each [['PW', spell.pw], ['Type', spell.type], ['RCH', spell.rch], ['STK', spell.stk]] as [label, value] (label)}
															{#if value}
																<span
																	class="rounded-md bg-slate-900/60 px-1.5 py-0.5 text-[10px] text-slate-200"
																>
																	<span class="font-semibold tracking-wide text-slate-300 uppercase"
																		>{label}</span
																	>
																	<span class="tabular-nums">{value}</span>
																</span>
															{/if}
														{/each}
													</div>
												{/if}
											</div>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<p class="mt-2 text-sm text-slate-300">
							No spells at this level for the unit's affinities.
						</p>
					{/if}
				{:else}
					<div class="mt-2 space-y-3">
						{#each layer.popup.sections as section, sectionIndex (sectionIndex)}
							<div class={section.available ? '' : 'opacity-50'}>
								{#if layer.popup.sections.length > 1 && section.level !== undefined}
									<p class="text-xs font-semibold tracking-wide text-sky-300 uppercase">
										Level {romanNumeral(section.level)}
									</p>
								{/if}
								<p class="text-sm text-slate-100">
									{@render segmentsView(section.text, layer.unit)}
								</p>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	{/each}

	<!-- The model's stats card, centred over the book. No faction: a neutral hostile belongs
	     to none, so it wears the book's amber instead of the summoning lilac. Its own spec
	     carries the stats and size - no upgrades, no mount, no roster row behind it. -->
	{#if cardUnit}
		<UnitCard
			unit={cardUnit}
			accentOverride={HOSTILE_ACCENT}
			classIndex={rulesIndexes.classes}
			skillIndex={rulesIndexes.skills}
			traitIndex={rulesIndexes.traits}
			combatArtIndex={rulesIndexes.combatArts}
			spellcraftIndex={rulesIndexes.spellcrafts}
			{spells}
			{stratagemIndex}
			{itemIndex}
			stats={cardUnit.stats}
			size={cardUnit.size}
			mounted={false}
			onClose={() => (cardUnit = null)}
		/>
	{/if}
{/if}
