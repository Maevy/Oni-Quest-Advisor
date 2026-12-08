<script lang="ts">
	import {
		romanNumeral,
		rulesLinkPopup,
		type ArmyRulesIndexes,
		type ArmyRulesPopup,
		type ArmySpellRow,
		type ArmyTextSegment
	} from '$lib/domain';
	import { elementChipClasses } from './elementAccent';

	type Props = {
		/** Open popups, outermost last; each layer carries the accent of what opened it. */
		layers: Array<{ popup: ArmyRulesPopup; accent: string }>;
		indexes: ArmyRulesIndexes;
		onOpen: (popup: ArmyRulesPopup) => void;
		onCloseTop: () => void;
	};

	let { layers, indexes, onOpen, onCloseTop }: Props = $props();

	type SpellGroup = { element: string; label: string; rows: ArmySpellRow[] };

	/** Group the already Elder-first sorted spell rows by element. */
	function spellGroups(spells: ArmySpellRow[]): SpellGroup[] {
		const groups: SpellGroup[] = [];
		for (const row of spells) {
			const last = groups[groups.length - 1];
			if (last && last.element === row.element) last.rows.push(row);
			else groups.push({ element: row.element, label: row.elementName, rows: [row] });
		}
		return groups;
	}
</script>

{#snippet segmentsView(segments: ArmyTextSegment[])}
	{#each segments as segment, segmentIndex (segmentIndex)}
		{#if segment.link}
			{@const target = rulesLinkPopup(indexes, segment.link)}
			{#if target}
				<button
					type="button"
					class="font-semibold text-orange-300 underline decoration-orange-300/50 underline-offset-2 transition hover:text-orange-200"
					onclick={() => onOpen(target)}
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

<!-- Renders at the screen root: a transformed ancestor (the sliding strip) would trap these
     fixed layers inside a pane. Escape is the caller's job, one layer per press. -->
{#each layers as layer, index (index)}
	<div
		class="fixed inset-0 flex items-center justify-center bg-slate-950/50 p-6"
		style="z-index: {60 + index * 10}"
		role="presentation"
		onclick={(event) => {
			if (event.target === event.currentTarget) onCloseTop();
		}}
	>
		<div
			role="dialog"
			tabindex="-1"
			aria-label={layer.popup.title}
			class={'max-h-[75dvh] w-full overflow-y-auto rounded-2xl border-2 bg-slate-900/95 p-4 shadow-xl ' +
				(layer.popup.spells ? 'max-w-md' : 'max-w-sm')}
			style="border-color: {layer.accent}"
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
												{@render segmentsView(spell.effect)}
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
								{@render segmentsView(section.text)}
							</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
{/each}
