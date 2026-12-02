<script lang="ts">
	import {
		romanNumeral,
		rulesLinkPopup,
		spellCostLabel,
		spellbookSchools,
		type ArmyRulesIndexes,
		type ArmyRulesPopup,
		type ArmyRulesSpec,
		type ArmySpellSpec,
		type ArmyTextSegment
	} from '$lib/domain';
	import { elementChipClasses, elementName } from './elementAccent';
	import { onEscapeKey } from './escapeKey';

	type Props = {
		/** Every spell in the game; empty until the first open triggers the lazy load. */
		spells: ArmySpellSpec[];
		/** The spellcraft catalog, for the school names. */
		spellcrafts: ArmyRulesSpec[];
		/** The rules catalogs a linked word resolves against; empty until the lazy load. */
		rulesIndexes: ArmyRulesIndexes;
		/** The tab was pressed: the page starts the lazy catalog load. */
		onOpen: () => void;
	};

	let { spells, spellcrafts, rulesIndexes, onOpen }: Props = $props();

	let open = $state(false);
	/** Open rules popups, stacked - a link inside a popup pushes the next layer. */
	let popupStack = $state<ArmyRulesPopup[]>([]);

	let schools = $derived(spellbookSchools(spells, spellcrafts));

	// One registration serves the book and its whole rules-popup stack: Escape closes the top
	// popup while any are open, and the book itself once they are gone.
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
	}

	function openPopup(popup: ArmyRulesPopup): void {
		popupStack = [...popupStack, popup];
	}

	function closeTopPopup(): void {
		popupStack = popupStack.slice(0, -1);
	}
</script>

<!-- The same rich-text recipe as the unit card: a linked word whose target resolves opens a
     rules popup; one that resolves to nothing stays plain text rather than promising a click. -->
{#snippet segmentsView(segments: ArmyTextSegment[])}
	{#each segments as segment, segmentIndex (segmentIndex)}
		{#if segment.link}
			{@const target = rulesLinkPopup(rulesIndexes, segment.link)}
			{#if target}
				<button
					type="button"
					class="font-semibold text-orange-300 underline decoration-orange-300/50 underline-offset-2 transition hover:text-orange-200"
					onclick={() => openPopup(target)}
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

<!-- The right-edge tab, the mirror of the rulebook's left Index tab: centred with inset-y-0 +
     my-auto so no translate competes with the panel's slide. It rides at the screen root (the
     page renders this component beside the tracker root), so the strip's transform cannot
     trap the overlay below. -->
<button
	type="button"
	aria-label="Open the spellbook"
	class="fixed inset-y-0 right-0 z-40 my-auto flex h-32 w-9 items-center justify-center rounded-l-xl bg-emerald-400 shadow-lg transition-colors hover:bg-emerald-300 active:bg-emerald-300"
	onclick={openBook}
>
	<span class="block -rotate-90 text-sm font-bold whitespace-nowrap text-emerald-950">
		Spellbook
	</span>
</button>

{#if open}
	<!-- Outside press closes: the backdrop is a button so it is keyboard-closeable too. The
	     panel leaves a sliver of it on a phone (85vw) - a full-width panel would have no
	     outside left to press. -->
	<button
		type="button"
		aria-label="Close the spellbook"
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm"
		onclick={closeBook}
	></button>
	<div
		role="dialog"
		tabindex="-1"
		aria-label="Spellbook"
		class="spellbook-panel fixed inset-y-0 right-0 z-50 flex w-[85vw] max-w-sm flex-col border-l border-emerald-400/30 bg-slate-900/95 shadow-2xl"
	>
		<div class="border-b border-slate-700/50 px-4 py-3">
			<h2 class="text-sm font-semibold tracking-wide text-emerald-300 uppercase">Spellbook</h2>
			<p class="mt-0.5 text-xs text-slate-400">All spells by school of magic</p>
		</div>
		<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
			{#if schools.length === 0}
				<p class="mt-4 text-sm text-slate-400 italic">Loading spells…</p>
			{:else}
				{#each schools as school (school.id)}
					<section class="mt-4" data-school-id={school.id}>
						<h3 class="text-xs font-semibold tracking-wide text-emerald-300 uppercase">
							{school.name}
						</h3>
						<div class="mt-1.5 space-y-1.5">
							{#each school.spells as spell (spell.id)}
								<div
									class="rounded-xl border border-slate-700/50 bg-slate-800/40 p-2.5"
									data-spell-id={spell.id}
								>
									<div class="flex items-center justify-between gap-2">
										<p class="text-sm font-medium text-slate-100">{spell.name}</p>
										<p class="flex shrink-0 items-center gap-1.5">
											<span
												class="inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase {elementChipClasses(
													spell.element
												)}"
											>
												{elementName(spell.element)}
											</span>
											<span
												class="text-[10px] font-semibold whitespace-nowrap text-sky-300 uppercase"
											>
												Lv {spell.level}
											</span>
										</p>
									</div>
									<p class="mt-1 text-xs text-slate-100">
										{@render segmentsView(spell.effect)}
									</p>
									{#if spellCostLabel(spell.pw) || spell.type || spell.rch || spellCostLabel(spell.stk)}
										<div class="mt-1.5 flex flex-wrap gap-1">
											{#each [['PW', spellCostLabel(spell.pw)], ['Type', spell.type], ['RCH', spell.rch], ['STK', spellCostLabel(spell.stk)]] as [label, value] (label)}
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
					</section>
				{/each}
			{/if}
		</div>
	</div>

	<!-- The rules popups a linked word opens, stacked over the panel exactly as the unit card
	     stacks them over itself: a link inside a popup pushes the next layer, Escape and an
	     outside press fold one layer at a time. -->
	{#each popupStack as popup, index (index)}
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
				aria-label={popup.title}
				class="max-h-[75dvh] w-full max-w-sm overflow-y-auto rounded-2xl border-2 border-emerald-400 bg-slate-900/95 p-4 shadow-xl"
			>
				<h3 class="text-sm font-semibold tracking-wide text-sky-300 uppercase">{popup.title}</h3>
				<div class="mt-2 space-y-3">
					{#each popup.sections as section, sectionIndex (sectionIndex)}
						<div class={section.available ? '' : 'opacity-50'}>
							{#if popup.sections.length > 1 && section.level !== undefined}
								<p class="text-xs font-semibold tracking-wide text-sky-300 uppercase">
									Level {romanNumeral(section.level)}
								</p>
							{/if}
							<p class="text-sm text-slate-100">
								{@render segmentsView(section.text)}
							</p>
						</div>
					{/each}
				</div>
			</div>
		</div>
	{/each}
{/if}
