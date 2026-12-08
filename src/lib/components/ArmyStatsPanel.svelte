<script lang="ts">
	import {
		armyStatsEntries,
		type ArmyRulesPopup,
		type ArmyView,
		type PlayerKey
	} from '$lib/domain';
	import ArmyStatsUnit from './ArmyStatsUnit.svelte';
	import Panel from './Panel.svelte';
	import { PLAYER_SEATS, seatAccent } from './playerAccent';

	type Props = {
		p1: ArmyView | null;
		p2: ArmyView | null;
		onOpenRule: (popup: ArmyRulesPopup, accent: string) => void;
	};

	let { p1, p2, onOpenRule }: Props = $props();

	const SEAT_ORDER: PlayerKey[] = ['player1', 'player2'];

	function viewFor(player: PlayerKey): ArmyView | null {
		return player === 'player1' ? p1 : p2;
	}
</script>

{#snippet seatColumn(player: PlayerKey)}
	{@const army = viewFor(player)}
	{@const seat = PLAYER_SEATS[player]}
	{@const accent = seatAccent(seat.hue)}
	{#if army}
		<div>
			<div class="mb-2 flex items-baseline justify-between gap-2">
				<p class="text-xs font-semibold tracking-wide uppercase {accent.text}">{seat.label}</p>
				<p class="truncate text-[11px] text-slate-200">{army.army.name}</p>
			</div>
			<div class="flex flex-col gap-3">
				{#each armyStatsEntries(army) as entry (entry.kind === 'copy' ? entry.row.entryId : entry.summon.id)}
					<ArmyStatsUnit {entry} {army} {accent} {onOpenRule} />
				{/each}
			</div>
		</div>
	{/if}
{/snippet}

<Panel title="Army Stats">
	<!-- Only seats that field an army get a column, so a solo run shows one rather than a
	     column beside an empty one. Both seats stack in seat order: Player 1's models in
	     their dark blue, Player 2's in their dark orange. -->
	{@const present = SEAT_ORDER.filter((player) => viewFor(player) !== null)}
	{#if present.length > 0}
		<div class="flex flex-col gap-5">
			{#each present as player (player)}
				{@render seatColumn(player)}
			{/each}
		</div>
	{:else}
		<p class="text-sm text-slate-200">
			No army to show yet — attach one before the game starts, or wait for the boards to open.
		</p>
	{/if}
</Panel>
