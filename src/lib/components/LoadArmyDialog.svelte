<script lang="ts">
	import type {
		ArmyCodeDecodeError,
		ArmyFactionConfig,
		ArmyFormat,
		SavedArmy,
		SavedArmyGroup
	} from '$lib/domain';
	import ConfirmDialog from './ConfirmDialog.svelte';
	import { onEscapeKey } from './escapeKey';

	type Props = {
		groups: SavedArmyGroup[];
		factions: ArmyFactionConfig[];
		/** Which format's saves are listed. */
		filter: ArmyFormat;
		onSetFilter: (format: ArmyFormat) => void;
		/** Imports the saved army into the builder; null on success, the decode error otherwise. */
		onLoad: (army: SavedArmy) => ArmyCodeDecodeError | null;
		/** Fires once the exit fade has run and the import succeeded. */
		onLoaded: (army: SavedArmy) => void;
		onDelete: (army: SavedArmy) => void;
		/** Opens a sublist cut from a saved roster; null on success, the decode error otherwise. */
		onCutSublist?: (roster: SavedArmy) => ArmyCodeDecodeError | null;
		/** Roster save id → name, for the "sublist from …" badge on sublist rows. */
		rosterNames?: Record<string, string>;
		/** Roster save id → its sublists, nested under the roster row on the Roster tab. */
		sublistsByRoster?: Record<string, SavedArmy[]>;
		onCancel: () => void;
	};

	let {
		groups,
		factions,
		filter,
		onSetFilter,
		onLoad,
		onLoaded,
		onDelete,
		onCutSublist,
		rosterNames = {},
		sublistsByRoster = {},
		onCancel
	}: Props = $props();

	function filterTabClasses(target: ArmyFormat): string {
		return filter === target ? 'bg-sky-500/20 text-sky-100' : 'text-slate-400';
	}

	const ERROR_MESSAGES: Record<ArmyCodeDecodeError, string> = {
		invalid: 'This saved army is not valid anymore.',
		'roster-mismatch': 'This saved army was created with a different roster version.'
	};

	let error = $state<{ armyId: string; message: string } | null>(null);
	let deleteCandidate = $state<SavedArmy | null>(null);
	let factionFilter = $state<string | null>(null);
	let closing = $state(false);

	// The backdrop darkens one frame late so the open has a from-state; the card's dialog-in
	// animation covers the same beat from the other side.
	let shown = $state(false);
	$effect(() => {
		const frame = requestAnimationFrame(() => (shown = true));
		return () => cancelAnimationFrame(frame);
	});

	// Cancel and a successful load both play the exit fade first and only then hand over, so
	// the dialog never pops out from under the player's finger. A failed import does not fade:
	// the error lands on a dialog that never left.
	function closeThen(done: () => void): void {
		if (closing) return;
		closing = true;
		setTimeout(done, 220);
	}

	function factionOf(factionId: string): ArmyFactionConfig | undefined {
		return factions.find((faction) => faction.id === factionId);
	}

	const presentFactions = $derived(
		factions.filter((faction) => groups.some((group) => group.factionId === faction.id))
	);
	const visibleGroups = $derived(
		factionFilter === null ? groups : groups.filter((group) => group.factionId === factionFilter)
	);

	function requestLoad(army: SavedArmy): void {
		if (closing) return;
		const result = onLoad(army);
		if (result) {
			error = { armyId: army.id, message: ERROR_MESSAGES[result] };
			return;
		}
		error = null;
		closeThen(() => onLoaded(army));
	}

	function requestCut(roster: SavedArmy): void {
		if (closing || !onCutSublist) return;
		const result = onCutSublist(roster);
		if (result) {
			error = { armyId: roster.id, message: ERROR_MESSAGES[result] };
			return;
		}
		error = null;
		closeThen(() => onLoaded(roster));
	}

	function requestCancel(): void {
		if (closing) return;
		closeThen(onCancel);
	}

	function cancelOrUnwind(): void {
		if (deleteCandidate) deleteCandidate = null;
		else requestCancel();
	}

	// The delete confirmation renders as a sibling overlay and registers on top of this one, so
	// Escape unwinds it first and only closes the dialog on a second press.
	$effect(() => onEscapeKey(cancelOrUnwind));
</script>

<div
	role="presentation"
	class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 px-6 backdrop-blur-sm transition-opacity duration-200 {shown &&
	!closing
		? 'opacity-100'
		: 'opacity-0'} {closing ? 'dialog-closing' : ''}"
	onclick={(e) => {
		if (e.target === e.currentTarget) requestCancel();
	}}
>
	<div
		class="dialog-card flex max-h-[80dvh] w-full max-w-sm flex-col rounded-2xl border border-slate-700/50 bg-slate-800/80 p-5 backdrop-blur"
	>
		<h2 class="text-center text-lg font-semibold text-slate-100">Load Army</h2>
		<div class="mt-3 flex overflow-hidden rounded-xl border border-slate-600/60 bg-slate-900/60">
			<button
				type="button"
				class={'flex-1 px-4 py-2 text-sm font-semibold transition ' + filterTabClasses('standard')}
				onclick={() => onSetFilter('standard')}
			>
				Standard
			</button>
			<button
				type="button"
				class={'flex-1 px-4 py-2 text-sm font-semibold transition ' + filterTabClasses('roster')}
				onclick={() => onSetFilter('roster')}
			>
				Roster
			</button>
		</div>
		{#if groups.length === 0}
			<p class="mt-4 text-center text-sm text-slate-300">
				No saved {filter === 'standard' ? 'Standard' : 'Roster'} armies yet.
			</p>
		{:else}
			<!-- One logo button per faction that actually has saves in this format, plus the red
			     X that clears the filter; the rail replaces the old per-faction group headers. -->
			<div class="mt-3 flex flex-wrap items-center justify-center gap-1.5">
				{#each presentFactions as faction (faction.id)}
					<button
						type="button"
						aria-label={'Show ' + faction.name + ' armies'}
						aria-pressed={factionFilter === faction.id}
						class="flex h-9 w-9 items-center justify-center rounded-full border-2 bg-slate-900/60 transition hover:bg-slate-800/60 active:bg-slate-800/80 {factionFilter ===
						faction.id
							? 'bg-slate-700/70'
							: ''}"
						style="border-color: {faction.color}"
						onclick={() => (factionFilter = faction.id)}
					>
						<img src={faction.logo} alt="" class="h-6 w-6 object-contain" />
					</button>
				{/each}
				<button
					type="button"
					aria-label="Show all factions"
					class="flex h-9 w-9 items-center justify-center rounded-full border-2 border-red-500/60 bg-slate-900/60 text-sm font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20"
					onclick={() => (factionFilter = null)}
				>
					✕
				</button>
			</div>
			<div class="mt-3 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
				{#each visibleGroups as group (group.factionId)}
					{#each group.armies as army (army.id)}
						<div>
							<div class="flex items-center gap-1.5">
								<button
									type="button"
									class="min-w-0 flex-1 rounded-xl border border-slate-700/50 bg-slate-900/50 px-3 py-2.5 text-left transition hover:bg-slate-800/60 active:bg-slate-800/80"
									onclick={() => requestLoad(army)}
								>
									<span class="flex items-center gap-2.5">
										<img
											src={factionOf(group.factionId)?.logo}
											alt=""
											class="h-8 w-8 shrink-0 object-contain"
										/>
										<span class="min-w-0 flex-1">
											<span class="block truncate font-medium text-slate-100">
												{army.name}
											</span>
											<span
												class="block truncate text-xs font-semibold"
												style="color: {factionOf(group.factionId)?.color ?? '#94a3b8'}"
											>
												{factionOf(group.factionId)?.name ?? group.factionId}
											</span>
											{#if filter === 'standard' && army.rosterId && rosterNames[army.rosterId]}
												<span class="block truncate text-xs text-slate-400">
													↳ sublist from {rosterNames[army.rosterId]}
												</span>
											{/if}
										</span>
									</span>
								</button>
								{#if filter === 'roster' && onCutSublist}
									<button
										type="button"
										aria-label={'Cut a sublist from ' + army.name}
										title="Cut a sublist"
										class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/50 bg-slate-900/60 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/10 active:bg-emerald-500/20"
										onclick={() => requestCut(army)}
									>
										✂
									</button>
								{/if}
								<button
									type="button"
									aria-label={'Delete ' + army.name}
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-500/50 bg-slate-900/60 text-sm font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20"
									onclick={() => (deleteCandidate = army)}
								>
									✕
								</button>
							</div>
							{#if error?.armyId === army.id}
								<p class="mt-1 text-xs text-red-400" role="alert">{error.message}</p>
							{/if}
							{#if filter === 'roster' && sublistsByRoster[army.id]?.length}
								<ul class="mt-1 flex flex-col gap-1 pl-6">
									{#each sublistsByRoster[army.id] as sublist (sublist.id)}
										<li>
											<div class="flex items-center gap-1.5">
												<button
													type="button"
													class="min-w-0 flex-1 rounded-lg border border-slate-700/40 bg-slate-900/40 px-3 py-2 text-left transition hover:bg-slate-800/60 active:bg-slate-800/80"
													onclick={() => requestLoad(sublist)}
												>
													<span class="block truncate text-sm font-medium text-slate-100">
														{sublist.name}
													</span>
													<span class="block truncate text-xs text-slate-400">Sublist</span>
												</button>
												<button
													type="button"
													aria-label={'Delete ' + sublist.name}
													class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-500/50 bg-slate-900/60 text-sm font-bold text-red-300 transition hover:bg-red-500/10 active:bg-red-500/20"
													onclick={() => (deleteCandidate = sublist)}
												>
													✕
												</button>
											</div>
											{#if error?.armyId === sublist.id}
												<p class="mt-1 text-xs text-red-400" role="alert">{error.message}</p>
											{/if}
										</li>
									{/each}
								</ul>
							{/if}
						</div>
					{/each}
				{/each}
			</div>
		{/if}
		<div class="mt-4 flex justify-center">
			<button
				type="button"
				class="rounded-xl bg-sky-300 px-6 py-2 font-semibold text-slate-950 transition hover:bg-sky-200 active:bg-sky-200"
				onclick={requestCancel}
			>
				Cancel
			</button>
		</div>
	</div>
</div>

{#if deleteCandidate}
	<ConfirmDialog
		text={'Delete "' + deleteCandidate.name + '"?'}
		confirmLabel="Yes"
		cancelLabel="No"
		onConfirm={() => {
			const candidate = deleteCandidate;
			if (!candidate) return;
			onDelete(candidate);
			deleteCandidate = null;
			error = null;
		}}
		onCancel={() => (deleteCandidate = null)}
	/>
{/if}
