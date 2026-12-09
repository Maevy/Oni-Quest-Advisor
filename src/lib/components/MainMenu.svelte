<script lang="ts">
	import LogoCard from './LogoCard.svelte';

	type Props = {
		/** A one-line heads-up about something that ended server-side, dismissible. */
		notice?: string | null;
		/** True while the menu fades out on its way to another screen; the store owns the timer. */
		leaving: boolean;
		onDismissNotice?: () => void;
		onArmyBuilderSelect: () => void;
		onRulebookSelect: () => void;
		onStartGameSelect: () => void;
	};

	let {
		notice = null,
		leaving,
		onDismissNotice,
		onArmyBuilderSelect,
		onRulebookSelect,
		onStartGameSelect
	}: Props = $props();

	// The arrival is the same beat language every other screen speaks - the hero panel first,
	// then the three buttons in stagger - because a single flat fade over the whole menu read as
	// a pop on a phone (2026-11-16, judged on staging). The root's own opacity transition is the
	// exit only: `leaving` fades the finished beats out as one before the store swaps the screen.
</script>

<div
	class="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 text-center transition-opacity duration-200 {leaving
		? 'opacity-0'
		: 'opacity-100'}"
>
	<div class="mx-auto flex w-full max-w-xl flex-col items-center gap-8">
		<div class="enter-rise enter-rise-1 w-full">
			<LogoCard />
		</div>

		{#if notice}
			<div
				class="enter-rise enter-rise-1 flex w-full items-center gap-3 rounded-xl border border-red-500/40 bg-slate-800/40 px-3 py-2.5 text-left backdrop-blur"
				role="status"
			>
				<p class="min-w-0 flex-1 text-sm text-red-300">{notice}</p>
				<button
					type="button"
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-600/60 bg-slate-900/60 text-sm font-bold text-slate-100 transition hover:bg-slate-800/60"
					aria-label="Dismiss"
					onclick={onDismissNotice}
				>
					<span aria-hidden="true">✕</span>
				</button>
			</div>
		{/if}

		<div class="flex w-full flex-col gap-3">
			<button
				type="button"
				class="enter-rise enter-rise-2 rounded-xl border-2 border-violet-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-violet-100 backdrop-blur transition hover:bg-violet-500/10 active:bg-violet-500/20"
				onclick={onArmyBuilderSelect}
			>
				Army Builder
			</button>
			<button
				type="button"
				class="enter-rise enter-rise-3 rounded-xl border-2 border-teal-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-teal-100 backdrop-blur transition hover:bg-teal-500/10 active:bg-teal-500/20"
				onclick={onRulebookSelect}
			>
				Rulebook
			</button>
			<button
				type="button"
				class="enter-rise enter-rise-4 rounded-xl border-2 border-sky-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-sky-100 backdrop-blur transition hover:bg-sky-500/10 active:bg-sky-500/20"
				onclick={onStartGameSelect}
			>
				Start a Game
			</button>
		</div>
	</div>
</div>
