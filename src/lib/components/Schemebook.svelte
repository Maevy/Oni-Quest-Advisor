<script lang="ts">
	import { copiesForFaction, schemebookDecks, type Faction, type SchemeCard } from '$lib/domain';
	import { onEscapeKey } from './escapeKey';
	import { schemeFactionColor } from './factionAccent';

	type Props = {
		/** Every scheme in the game; core content, loaded at boot. */
		schemes: SchemeCard[];
		/** The six scheme factions, for the sections and their hues. */
		factions: Faction[];
	};

	let { schemes, factions }: Props = $props();

	let open = $state(false);

	let decks = $derived(schemebookDecks(schemes, factions));

	$effect(() => {
		if (!open) return;
		return onEscapeKey(() => (open = false));
	});

	/** The card's VP line: uniform per box, or the per-box values left to right. */
	function vpLabel(card: SchemeCard): string {
		const perBox = card.incrementVp ? card.incrementVp.join(' / ') : String(card.vpPerIncrement);
		return perBox + ' VP per box';
	}

	/** One index per increment box, so the static row can key its squares. */
	function incrementBoxes(card: SchemeCard): number[] {
		return Array.from({ length: card.maxIncrements }, (_value, index) => index);
	}
</script>

<!-- The lilac sibling of the Spellbook tab, stacked above it on the same right edge with a
     12px gap: the Spellbook owns the vertical centre, this bar's bottom sits 76px above it
     (half its own 128px height plus the gap). Centred by its bottom edge, so no translate
     competes with the panel's slide. -->
<button
	type="button"
	aria-label="Open the schemes panel"
	class="fixed right-0 bottom-[calc(50%+76px)] z-40 flex h-32 w-9 items-center justify-center rounded-l-xl bg-violet-300 shadow-lg transition-colors hover:bg-violet-200 active:bg-violet-200"
	onclick={() => (open = true)}
>
	<span class="block -rotate-90 text-sm font-bold whitespace-nowrap text-slate-950"> Schemes </span>
</button>

{#if open}
	<!-- Outside press closes, the same contract as the Spellbook: an 85vw panel leaves a
	     sliver of backdrop on a phone to press. -->
	<button
		type="button"
		aria-label="Close the schemes panel"
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm"
		onclick={() => (open = false)}
	></button>
	<div
		role="dialog"
		tabindex="-1"
		aria-label="Schemes"
		class="schemes-panel fixed inset-y-0 right-0 z-50 flex w-[85vw] max-w-sm flex-col border-l border-violet-300/30 bg-slate-900/95 shadow-2xl"
	>
		<div class="border-b border-slate-700/50 px-4 py-3">
			<h2 class="text-sm font-semibold tracking-wide text-violet-300 uppercase">Schemes</h2>
			<p class="mt-0.5 text-xs text-slate-400">All schemes by faction</p>
		</div>
		<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
			{#each decks as deck (deck.faction.id)}
				<section class="mt-4" data-faction-id={deck.faction.id}>
					<h3
						class="text-xs font-semibold tracking-wide uppercase"
						style="color: {schemeFactionColor(deck.faction.id)}"
					>
						{deck.faction.name}
					</h3>
					<div class="mt-1.5 space-y-1.5">
						{#each deck.schemes as card (card.id)}
							<!-- Each scheme wears its faction's colour as the panel frame, the unit
							     card's border-2 accent recipe. A shared card repeats under every
							     faction whose deck holds it, in that faction's hue. -->
							<div
								class="rounded-xl border-2 bg-slate-800/40 p-2.5"
								style="border-color: {schemeFactionColor(deck.faction.id)}"
								data-scheme-id={card.id}
							>
								<p class="text-sm font-medium text-slate-100">{card.title}</p>
								<p class="mt-1 text-xs text-slate-100">{card.ruleText}</p>
								<div
									class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-300"
								>
									<span
										class="flex items-center gap-1"
										aria-label="{card.maxIncrements} increments"
									>
										{#each incrementBoxes(card) as box (box)}
											<span class="h-3 w-3 rounded-sm border border-slate-500/70" data-box={box}
											></span>
										{/each}
									</span>
									<span class="tabular-nums">{vpLabel(card)}</span>
									<span class="tabular-nums">
										{copiesForFaction(card, deck.faction.id)}× in deck
									</span>
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	</div>
{/if}
