<script lang="ts">
	import chiohime from '$lib/assets/Chiohime.png';
	import rasetsu from '$lib/assets/Rasetsu.png';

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
		<!-- The portraits and the title glide with the viewport between their phone and desktop
		     sizes instead of stepping at the sm breakpoint, so shrinking the window never snaps
		     them; the title's line-height rides its own clamp so wrapped lines glide too. -->
		<div
			class="enter-rise enter-rise-1 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-700/50 bg-slate-800/40 px-3 py-5 backdrop-blur"
		>
			<img
				src={chiohime}
				alt="Chiohime"
				class="w-[clamp(70px,16.5vw,106px)] shrink-0 object-contain"
			/>
			<h1
				class="flex-1 text-[clamp(1.875rem,5.625vw,2.25rem)] leading-[clamp(2.25rem,6.25vw,2.5rem)] font-extrabold tracking-tight text-slate-100 drop-shadow-[0_0_16px_rgba(56,189,248,0.55)]"
			>
				Oni Quest Advisor
			</h1>
			<img src={rasetsu} alt="Rasetsu" class="w-[clamp(64px,15vw,96px)] shrink-0 object-contain" />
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
