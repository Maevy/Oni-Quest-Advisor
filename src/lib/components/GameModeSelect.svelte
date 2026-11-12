<script lang="ts">
	import ScreenHeader from './ScreenHeader.svelte';

	type Props = {
		/** True when the previous screen had no top bar, so this one drops in instead of persisting. */
		dropHeaderIn: boolean;
		onSoloSelect: () => void;
		onTwoPlayerSelect: () => void;
		onOnlineSelect: () => void;
		onTournamentSelect: () => void;
		onReturn: () => void;
	};

	let {
		dropHeaderIn,
		onSoloSelect,
		onTwoPlayerSelect,
		onOnlineSelect,
		onTournamentSelect,
		onReturn
	}: Props = $props();

	let leaving = $state(false);
	let headerLeaves = $state(false);

	// The bar slides out only at the main-menu boundary; picking a mode keeps it for the
	// headered child screen and merely fades the four buttons out from under it.
	function leave(select: () => void, withHeader: boolean): void {
		if (leaving) return;
		leaving = true;
		headerLeaves = withHeader;
		setTimeout(select, 300);
	}
</script>

<div
	class="{dropHeaderIn ? 'screen-entry' : ''} flex min-h-dvh flex-col {leaving
		? headerLeaves
			? 'screen-leave header-leave'
			: 'screen-leave'
		: ''}"
>
	<ScreenHeader onBack={() => leave(onReturn, true)} />

	<div class="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-8 text-center">
		<div class="mx-auto flex w-full max-w-xl flex-col items-center gap-8">
			<!-- The panel's dark ground is what makes the title readable over the bright centre
			     of the key art; enter-rise-1 makes it the first beat of the entry — the same
			     shape as the faction select's title panel, so the title left the top bar. -->
			<div
				class="enter-rise enter-rise-1 flex w-full flex-col items-center gap-2 rounded-2xl border border-slate-700/50 bg-slate-900/80 px-6 py-4 backdrop-blur"
			>
				<h1
					class="text-3xl font-extrabold tracking-tight text-slate-100 drop-shadow-[0_0_16px_rgba(56,189,248,0.55)]"
				>
					Select Game Mode
				</h1>
			</div>
			<div class="flex w-full flex-col gap-3">
				<button
					type="button"
					class="enter-rise enter-rise-2 rounded-xl border-2 border-sky-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-sky-100 backdrop-blur transition hover:bg-sky-500/10 active:bg-sky-500/20"
					onclick={() => leave(onSoloSelect, false)}
				>
					1 Player Match Tracker
				</button>
				<button
					type="button"
					class="enter-rise enter-rise-3 rounded-xl border-2 border-orange-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-orange-100 backdrop-blur transition hover:bg-orange-500/10 active:bg-orange-500/20"
					onclick={() => leave(onTwoPlayerSelect, false)}
				>
					2 Player Hot Seat Tracker
				</button>
				<button
					type="button"
					class="enter-rise enter-rise-4 rounded-xl border-2 border-emerald-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-emerald-100 backdrop-blur transition hover:bg-emerald-500/10 active:bg-emerald-500/20"
					onclick={() => leave(onOnlineSelect, false)}
				>
					Dynamic 2 Player Online Game
				</button>
				<button
					type="button"
					class="enter-rise enter-rise-5 rounded-xl border-2 border-red-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-red-100 backdrop-blur transition hover:bg-red-500/10 active:bg-red-500/20"
					onclick={() => leave(onTournamentSelect, false)}
				>
					Organize Tournament
				</button>
			</div>
		</div>
	</div>
</div>
