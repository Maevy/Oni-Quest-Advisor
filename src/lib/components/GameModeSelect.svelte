<script lang="ts">
	import ScreenHeader from './ScreenHeader.svelte';

	type Props = {
		onSoloSelect: () => void;
		onTwoPlayerSelect: () => void;
		onOnlineSelect: () => void;
		onTournamentSelect: () => void;
		onReturn: () => void;
	};

	let { onSoloSelect, onTwoPlayerSelect, onOnlineSelect, onTournamentSelect, onReturn }: Props =
		$props();
</script>

<div class="flex min-h-dvh flex-col">
	<ScreenHeader title="Select Game Mode" onBack={onReturn} />

	<div class="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-8 text-center">
		<div class="mx-auto flex w-full max-w-xl flex-col items-center gap-8">
			<div class="flex w-full flex-col gap-3">
				<button
					type="button"
					class="rounded-xl border-2 border-sky-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-sky-100 backdrop-blur transition hover:bg-sky-500/10 active:bg-sky-500/20"
					onclick={onSoloSelect}
				>
					1 Player Match Tracker
				</button>
				<button
					type="button"
					class="rounded-xl border-2 border-orange-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-orange-100 backdrop-blur transition hover:bg-orange-500/10 active:bg-orange-500/20"
					onclick={onTwoPlayerSelect}
				>
					2 Player Hot Seat Tracker
				</button>
				<button
					type="button"
					class="rounded-xl border-2 border-emerald-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-emerald-100 backdrop-blur transition hover:bg-emerald-500/10 active:bg-emerald-500/20"
					onclick={onOnlineSelect}
				>
					Dynamic 2 Player Online Game
				</button>
				<button
					type="button"
					class="rounded-xl border-2 border-red-500/50 bg-slate-900/60 px-8 py-4 text-lg font-medium text-red-100 backdrop-blur transition hover:bg-red-500/10 active:bg-red-500/20"
					onclick={onTournamentSelect}
				>
					Organize Tournament
				</button>
			</div>
		</div>
	</div>
</div>
