<script lang="ts">
	import ScreenHeader from './ScreenHeader.svelte';

	type Props = {
		seasons: string[];
		onSelect: (season: string) => void;
		onReturn: () => void;
	};

	let { seasons, onSelect, onReturn }: Props = $props();
</script>

<div class="flex min-h-dvh flex-col">
	<ScreenHeader title="Select a Season" onBack={onReturn} />

	<div class="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-8 text-center">
		<div class="mx-auto flex w-full max-w-xl flex-col items-center gap-8">
			<p class="text-slate-200">Choose a Season to begin.</p>

			{#if seasons.length > 0}
				<div class="flex flex-col gap-3">
					{#each seasons as season (season)}
						<button
							type="button"
							class="rounded-xl border-2 border-sky-500/50 bg-slate-900/60 px-8 py-3 text-lg font-medium text-sky-100 backdrop-blur transition hover:bg-sky-500/10 active:bg-sky-500/20"
							onclick={() => onSelect(season)}
						>
							{season}
						</button>
					{/each}
				</div>
			{:else}
				<p class="text-slate-300">No seasons available yet.</p>
			{/if}
		</div>
	</div>
</div>
