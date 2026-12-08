<script lang="ts">
	import type {
		ArmyItemSpec,
		ArmyRulesIndexes,
		ArmyRulesPopup,
		ArmyRulesSpec,
		ArmySpellSpec,
		ArmyStratagemSpec,
		ArmyUnitContent,
		ArmyUnitSpec,
		ArmyView,
		BattleFlowerSpec,
		Faction,
		HostileBehaviourCard,
		Mission,
		PlayerKey,
		ResultsEntry,
		RuleCallout,
		SchemeCard,
		TwoPlayerMissionProgress,
		UnitStatus
	} from '$lib/domain';
	import { availableSummons, battleFlowersFor, type VitalityTarget } from '$lib/domain';
	import ActivePlayerPanel from './ActivePlayerPanel.svelte';
	import ArmyStatsPanel from './ArmyStatsPanel.svelte';
	import type { FlowerRect } from './BattleFlower.svelte';
	import BattleFlowersPanel from './BattleFlowersPanel.svelte';
	import ConfirmDialog from './ConfirmDialog.svelte';
	import CountdownOverlay from './CountdownOverlay.svelte';
	import DescriptionPanel from './DescriptionPanel.svelte';
	import FlowerDragLayer from './FlowerDragLayer.svelte';
	import FlowerInteraction from './FlowerInteraction.svelte';
	import HostileBook from './HostileBook.svelte';
	import MissionMap from './MissionMap.svelte';
	import QuestRulesPanel from './QuestRulesPanel.svelte';
	import ResultsPanel from './ResultsPanel.svelte';
	import RuleCalloutDialog from './RuleCalloutDialog.svelte';
	import RulesPopupStack from './RulesPopupStack.svelte';
	import { onEscapeKey } from './escapeKey';
	import Schemebook from './Schemebook.svelte';
	import SchemesPanelTwoPlayer from './SchemesPanelTwoPlayer.svelte';
	import ScoreSummaryPanelTwoPlayer from './ScoreSummaryPanelTwoPlayer.svelte';
	import ScreenHeader from './ScreenHeader.svelte';
	import SetupPanel from './SetupPanel.svelte';
	import Spellbook from './Spellbook.svelte';
	import UnitCard from './UnitCard.svelte';

	type GameView = 'scoring' | 'stats' | 'army' | 'mission';

	const VIEWS: Array<{ id: GameView; label: string }> = [
		{ id: 'scoring', label: 'Scoring' },
		{ id: 'stats', label: 'Stats' },
		{ id: 'army', label: 'Army' },
		{ id: 'mission', label: 'Mission' }
	];

	type Props = {
		mission: Mission;
		/** Results laid out by {@link groupResults} — plain objectives plus per-round cards. */
		entries: ResultsEntry[];
		progress: TwoPlayerMissionProgress;
		totalVPP1: number;
		totalVPP2: number;
		factions: Faction[];
		drawnP1: SchemeCard[];
		drawnP2: SchemeCard[];
		chosenCardP1: SchemeCard | null;
		chosenCardP2: SchemeCard | null;
		activePlayer: PlayerKey;
		/** Each seat's attached army, resolved for display; null when that seat picked none. */
		armyViewP1: ArmyView | null;
		armyViewP2: ArmyView | null;
		/** Called once the player confirms — abandoning discards both seats' progress. */
		onAbandon: () => void;
		onSetObjectiveChecked: (
			player: PlayerKey,
			objectiveId: string,
			checkedCount: number,
			maxCount: number
		) => void;
		onSetDraftFaction: (player: PlayerKey, factionId: string) => void;
		onSetDraftIntelligence: (player: PlayerKey, intelligence: number | null) => void;
		onDrawSchemes: (player: PlayerKey) => void;
		onChooseScheme: (player: PlayerKey, schemeId: string) => void;
		onSetSchemeChecked: (player: PlayerKey, checkedIncrements: number) => void;
		onDeleteScheme: (player: PlayerKey) => void;
		onRevealScheme: (player: PlayerKey) => void;
		onSetRound: (round: number) => void;
		onSwap: () => void;
		/** A strike landed in the damage flow: commit it to the target seat's vitality map. */
		onDamage: (target: VitalityTarget, amount: number) => void;
		/** A heal landed in the heal flow: commit it to the target seat's vitality map. */
		onHeal: (target: VitalityTarget, amount: number) => void;
		/** A status ring was confirmed: commit the draft to the target seat's vitality map. */
		onStatuses: (target: VitalityTarget, statuses: UnitStatus[]) => void;
		/** Activation Management committed a net Stamina change: apply it to that seat's map. */
		onStamina: (target: VitalityTarget, delta: number) => void;
		/** The Interaction panel dealt a Stagger: spend one of the target's activations. */
		onStagger: (target: VitalityTarget) => void;
		/** The Interaction panel dealt a Stun: spend every one of the target's activations. */
		onStun: (target: VitalityTarget) => void;
		/** Every creature a spell can put on the field; the dialog gates it per model. */
		summonPool: ArmyUnitSpec[];
		/** Summon was pressed: put the creature on the field for the target's seat. */
		onSummon: (target: VitalityTarget, unitId: string) => void;
		/** Dismiss was pressed: take that seat's creature off the field. */
		onDismissSummon: (target: VitalityTarget) => void;
		/** Every scheme in the game, for the Schemebook reference panel. */
		schemes: SchemeCard[];
		/** The Spellbook's catalogs; empty until the first tab press loads them. */
		spells: ArmySpellSpec[];
		spellcrafts: ArmyRulesSpec[];
		rulesIndexes: ArmyRulesIndexes;
		onOpenSpellbook: () => void;
		/** The Hostile Book's cards and catalogs; empty until the first tab press loads them. */
		hostileCards: HostileBehaviourCard[];
		armyUnits: ArmyUnitContent;
		itemIndex: Record<string, ArmyItemSpec>;
		stratagemIndex: Record<string, ArmyStratagemSpec>;
		onOpenHostiles: () => void;
	};

	let {
		mission,
		entries,
		progress,
		totalVPP1,
		totalVPP2,
		factions,
		drawnP1,
		drawnP2,
		chosenCardP1,
		chosenCardP2,
		activePlayer,
		armyViewP1,
		armyViewP2,
		onAbandon,
		onSetObjectiveChecked,
		onSetDraftFaction,
		onSetDraftIntelligence,
		onDrawSchemes,
		onChooseScheme,
		onSetSchemeChecked,
		onDeleteScheme,
		onRevealScheme,
		onSetRound,
		onSwap,
		onDamage,
		onHeal,
		onStatuses,
		onStamina,
		onStagger,
		onStun,
		summonPool,
		onSummon,
		onDismissSummon,
		schemes,
		spells,
		spellcrafts,
		rulesIndexes,
		onOpenSpellbook,
		hostileCards,
		armyUnits,
		itemIndex,
		stratagemIndex,
		onOpenHostiles
	}: Props = $props();

	/** A started game always opens on the score sheet; the other two views are reference. */
	let view = $state<GameView>('scoring');
	let confirmAbandon = $state(false);
	let isSwapping = $state(false);

	// The rule popups live at the screen root: the sliding strip carries a transform, which
	// would become the containing block for their fixed overlays and trap them inside a pane.
	let openRule = $state<RuleCallout | null>(null);

	/** Rules popups opened from the Stats view; the stack rides at the screen root. */
	let statsRuleLayers = $state<Array<{ popup: ArmyRulesPopup; accent: string }>>([]);

	function openStatsRule(popup: ArmyRulesPopup, accent?: string): void {
		const hue = accent ?? statsRuleLayers[statsRuleLayers.length - 1]?.accent ?? '#38bdf8';
		statsRuleLayers = [...statsRuleLayers, { popup, accent: hue }];
	}

	function closeTopStatsRule(): void {
		statsRuleLayers = statsRuleLayers.slice(0, -1);
	}

	$effect(() => {
		if (statsRuleLayers.length === 0) return;
		return onEscapeKey(closeTopStatsRule);
	});
	// The Self Interaction dialog: the tapped copy as a vitality target, plus the seat's army its
	// card resolves against. A tap opens this; a drag opens the cross-model Interaction panel
	// instead. The seat comes along because an entry id is only unique inside one army, and two
	// seats may field the same save.
	let selfDialog = $state<{ target: VitalityTarget; army: ArmyView } | null>(null);
	// The card the tapped model's icon opens, kept separate so closing it leaves the dialog up.
	let selfInfo = $state(false);
	/** A creature's card opened from the summon picker; closing it leaves the picker up. */
	let summonCard = $state<ArmyUnitSpec | null>(null);

	/** Which of the three view buttons the spotlight sits under. */
	let activeIndex = $derived(VIEWS.findIndex((candidate) => candidate.id === view));

	/** The tapped copy's roster row, while its card is open; null the rest of the time. */
	let selfRow = $derived.by(() => {
		const current = selfDialog;
		if (!current || !selfInfo) return null;
		return (
			current.army.rows.find((candidate) => candidate.entryId === current.target.entryId) ?? null
		);
	});

	/**
	 * The tapped creature's own spec, while its card is open. A summoned copy has no roster row,
	 * so Model Info on one resolves here instead - and the card frames itself in the summoning
	 * hue, since the creature belongs to no faction (not even the seat that called it).
	 */
	let selfSummonUnit = $derived.by(() => {
		const current = selfDialog;
		if (!current || !selfInfo) return null;
		return (
			current.army.summons.find((candidate) => candidate.id === current.target.entryId)?.unit ??
			null
		);
	});

	/**
	 * What the tapped model may call, from its own seat's army. An army copy resolves to the model
	 * as it plays, because an upgrade-granted Affinity is exactly what can unlock a creature the
	 * base model could not call - and a mounted model is one model, mount's rules included.
	 */
	let selfSummons = $derived.by(() => {
		const current = selfDialog;
		if (!current) return [];
		const summon = current.army.summons.find((c) => c.id === current.target.entryId);
		const unit =
			summon?.unit ??
			current.army.rows.find((row) => row.entryId === current.target.entryId)?.effectiveUnit;
		return unit ? availableSummons(unit, summonPool) : [];
	});

	function openSelf(
		flower: BattleFlowerSpec,
		_rect: FlowerRect,
		army: ArmyView,
		player: PlayerKey
	): void {
		// A drag ends with the browser firing a click on the flower it left; that click must not
		// also open the dialog. The gesture that dragged set the flag, and this consumes it.
		if (suppressFocus) {
			suppressFocus = false;
			return;
		}
		selfDialog = { target: { player, entryId: flower.entryId, flower, copy: null }, army };
		selfInfo = false;
	}

	function closeSelf(): void {
		selfDialog = null;
		selfInfo = false;
	}

	/** Both seats' flowers in seat order: what a drag's data-flower-key resolves against. */
	let seatFlowers = $derived.by(() => {
		const seats: Array<{ player: PlayerKey; flowers: BattleFlowerSpec[] }> = [];
		if (armyViewP1) seats.push({ player: 'player1', flowers: battleFlowersFor(armyViewP1) });
		if (armyViewP2) seats.push({ player: 'player2', flowers: battleFlowersFor(armyViewP2) });
		return seats;
	});

	// Swipe detection, same contract as the solo tracker and the army builder: a mostly-horizontal
	// pointer gesture steps between the views. Touch and pen only — a mouse drag is a text
	// selection on desktop, and letting it double as a swipe makes the browser cancel the gesture
	// (and swallow the click) mid-drag.
	const SWIPE_MIN_PX = 50;
	let swipeStart: { x: number; y: number } | null = null;

	function stepView(delta: number): void {
		const index = VIEWS.findIndex((candidate) => candidate.id === view);
		view = VIEWS[Math.min(Math.max(index + delta, 0), VIEWS.length - 1)].id;
	}

	function onPointerDown(event: PointerEvent): void {
		suppressFocus = false;
		swipeStart = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
		// A flower under the finger is a possible drag, but it is still a tap until it moves past
		// the threshold - so the click that focuses is left alone until then. The gesture is
		// tracked on window, because the lifted clone is a fixed overlay the pane would clip.
		const el = (event.target as HTMLElement | null)?.closest?.('[data-flower-key]');
		const key = el instanceof HTMLElement ? el.dataset.flowerKey : undefined;
		if (!(el instanceof HTMLElement) || !key) return;
		const target = targetForKey(key);
		if (!target) return;
		const r = el.getBoundingClientRect();
		grab = {
			key,
			flower: target.flower,
			player: target.player,
			rect: { x: r.x, y: r.y, width: r.width },
			startX: event.clientX,
			startY: event.clientY
		};
		window.addEventListener('pointermove', onGrabMove);
		window.addEventListener('pointerup', onGrabUp);
		window.addEventListener('pointercancel', onGrabCancel);
	}

	function onPointerUp(event: PointerEvent): void {
		// A flower drag owns this gesture; the window handler resolves the drop. No view swipe.
		if (drag) {
			swipeStart = null;
			return;
		}
		if (!swipeStart) return;
		const dx = event.clientX - swipeStart.x;
		const dy = event.clientY - swipeStart.y;
		swipeStart = null;
		if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
			stepView(dx < 0 ? 1 : -1);
		}
	}

	function onPointerCancel(): void {
		// The browser took the gesture over for scrolling - no swipe.
		swipeStart = null;
	}

	function finishSwap(): void {
		isSwapping = false;
		onSwap();
	}

	// --- Flower drag ---------------------------------------------------------------
	// Picking a flower up and dropping it on another opens the Interaction panel. The state and
	// the gesture live here, at the screen root, so the lifted clone and the panel can be fixed
	// overlays clear of the pane's overflow and the strip's translateX.
	const DRAG_MIN_PX = 8;
	let drag = $state<{
		origin: VitalityTarget;
		size: number;
		x: number;
		y: number;
		hoverRect: FlowerRect | null;
		hoverKey: string | null;
	} | null>(null);
	let interaction = $state<{ origin: VitalityTarget; target: VitalityTarget } | null>(null);
	// A grab below the drag threshold is still a tap; it becomes a drag only once it moves.
	let grab: null | {
		key: string;
		flower: BattleFlowerSpec;
		player: PlayerKey;
		rect: FlowerRect;
		startX: number;
		startY: number;
	} = null;
	let suppressFocus = false;

	/** The seat copy a strip key (`player:entryId`) names, or null if it is not on the field. */
	function targetForKey(key: string): VitalityTarget | null {
		const split = key.indexOf(':');
		if (split < 0) return null;
		const player = key.slice(0, split) as PlayerKey;
		const entryId = key.slice(split + 1);
		for (const seat of seatFlowers) {
			if (seat.player !== player) continue;
			const flower = seat.flowers.find((candidate) => candidate.entryId === entryId);
			if (flower) return { player, entryId, flower, copy: null };
		}
		return null;
	}

	/** The slot under the pointer, when it is a flower other than the one being dragged. */
	function hoverSlot(x: number, y: number): { key: string; rect: FlowerRect } | null {
		const originKey = drag ? `${drag.origin.player}:${drag.origin.entryId}` : null;
		let found: { key: string; rect: FlowerRect } | null = null;
		for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-flower-key]'))) {
			const key = el.dataset.flowerKey;
			if (!key || key === originKey) continue;
			const r = el.getBoundingClientRect();
			if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
				found = { key, rect: { x: r.x, y: r.y, width: r.width } };
		}
		return found;
	}

	function onGrabMove(event: PointerEvent): void {
		if (!grab) return;
		if (!drag) {
			if (Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) < DRAG_MIN_PX)
				return;
			drag = {
				origin: {
					player: grab.player,
					entryId: grab.flower.entryId,
					flower: grab.flower,
					copy: null
				},
				size: grab.rect.width,
				x: event.clientX,
				y: event.clientY,
				hoverRect: null,
				hoverKey: null
			};
			swipeStart = null;
		} else {
			drag.x = event.clientX;
			drag.y = event.clientY;
		}
		const hovered = hoverSlot(drag.x, drag.y);
		drag.hoverKey = hovered?.key ?? null;
		drag.hoverRect = hovered?.rect ?? null;
	}

	function detachGrab(): void {
		window.removeEventListener('pointermove', onGrabMove);
		window.removeEventListener('pointerup', onGrabUp);
		window.removeEventListener('pointercancel', onGrabCancel);
	}

	function onGrabUp(): void {
		detachGrab();
		grab = null;
		if (!drag) return; // it was a tap - the click that follows focuses the flower
		suppressFocus = true;
		const origin = drag.origin;
		const target = drag.hoverKey ? targetForKey(drag.hoverKey) : null;
		drag = null;
		if (target) interaction = { origin, target };
	}

	function onGrabCancel(): void {
		detachGrab();
		grab = null;
		drag = null;
	}
</script>

<!-- The swipe is a redundant shortcut for the four labelled view buttons in the header; the
     surface itself is not a widget, so it deliberately carries no ARIA role. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="flex h-dvh touch-pan-y flex-col overflow-hidden"
	onpointerdown={onPointerDown}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
>
	<ScreenHeader onBack={() => (confirmAbandon = true)}>
		{#snippet actions()}
			<div
				class="relative grid grid-cols-4 rounded-xl border border-slate-600/60 bg-slate-900/60 p-0.5"
				aria-label="Game views"
			>
				<!-- The spotlight: one cell wide, slides to whichever view is active. -->
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/4)] rounded-lg bg-sky-500/25 shadow-[0_0_18px_rgba(56,189,248,0.45)] ring-1 ring-sky-300/70 transition-transform duration-300 ease-out motion-reduce:transition-none"
					style="transform: translateX({activeIndex * 100}%)"
				></div>
				{#each VIEWS as item (item.id)}
					<button
						type="button"
						class="relative z-10 rounded-lg px-1.5 py-2 text-xs font-semibold transition-colors duration-300 sm:px-2 sm:text-sm {view ===
						item.id
							? 'text-sky-100'
							: 'text-slate-400 hover:text-slate-200'}"
						aria-pressed={view === item.id}
						onclick={() => (view = item.id)}
					>
						{item.label}
					</button>
				{/each}
			</div>
		{/snippet}
	</ScreenHeader>

	<!-- One strip, four panes side by side: switching views slides the whole surface, so the
	     outgoing view leaves the way the gesture came from. Each pane scrolls itself, otherwise
	     the document scroll would strand the player below a short pane after reading a long one. -->
	<div class="relative min-h-0 flex-1 overflow-hidden">
		<div
			class="flex h-full w-[400%] transition-transform duration-300 ease-out motion-reduce:transition-none"
			style="transform: translateX(-{(activeIndex * 100) / 4}%)"
		>
			<div class="min-h-0 w-1/4 touch-pan-y overflow-y-auto overscroll-contain pb-6">
				<div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-4">
					<ActivePlayerPanel
						{activePlayer}
						armyName={progress[activePlayer].pickedArmy?.name ?? null}
					/>
					<ScoreSummaryPanelTwoPlayer
						{totalVPP1}
						{totalVPP2}
						round={progress.currentRound}
						{activePlayer}
						{onSetRound}
						onSwap={() => (isSwapping = true)}
					/>
					<!-- Objectives are the active seat's own: swapping hands the sheet over. -->
					<ResultsPanel
						{entries}
						important={mission.important}
						checkedObjectiveCounts={progress[activePlayer].checkedObjectiveCounts}
						onSetChecked={(objectiveId, checkedCount, maxCount) =>
							onSetObjectiveChecked(activePlayer, objectiveId, checkedCount, maxCount)}
					/>
					<SchemesPanelTwoPlayer
						{factions}
						draftP1={progress.player1.schemeDraft}
						draftP2={progress.player2.schemeDraft}
						{drawnP1}
						{drawnP2}
						chosenP1={progress.player1.scheme}
						chosenP2={progress.player2.scheme}
						{chosenCardP1}
						{chosenCardP2}
						revealedP1={progress.player1.schemeRevealed}
						revealedP2={progress.player2.schemeRevealed}
						{activePlayer}
						onSetFaction={onSetDraftFaction}
						onSetIntelligence={onSetDraftIntelligence}
						onDraw={onDrawSchemes}
						onChoose={onChooseScheme}
						onSetChecked={onSetSchemeChecked}
						onDelete={onDeleteScheme}
						onReveal={onRevealScheme}
					/>
				</div>
			</div>
			<div class="min-h-0 w-1/4 touch-pan-y overflow-y-auto overscroll-contain pb-6">
				<div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-4">
					<ArmyStatsPanel p1={armyViewP1} p2={armyViewP2} onOpenRule={openStatsRule} />
				</div>
			</div>
			<div class="min-h-0 w-1/4 touch-pan-y overflow-y-auto overscroll-contain pb-6">
				<div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-4">
					<BattleFlowersPanel
						p1={armyViewP1}
						p2={armyViewP2}
						dragging={drag !== null}
						onSelect={openSelf}
					/>
				</div>
			</div>
			<div class="min-h-0 w-1/4 touch-pan-y overflow-y-auto overscroll-contain pb-6">
				<div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-4">
					<DescriptionPanel
						name={mission.name}
						description={mission.description}
						brokenMorale={mission.brokenMorale}
						ceasefire={mission.ceasefire}
						onOpenRule={(rule) => (openRule = rule)}
					/>
					<SetupPanel setup={mission.setup} />
					<MissionMap map={mission.map} />
					<QuestRulesPanel sections={mission.questRules} />
				</div>
			</div>
		</div>
	</div>
</div>

{#if isSwapping}
	<CountdownOverlay onComplete={finishSwap} onSkip={finishSwap} />
{/if}

{#if confirmAbandon}
	<ConfirmDialog
		text="Abandon this game? Both players' progress will be lost."
		confirmLabel="Abandon"
		cancelLabel="Keep playing"
		onConfirm={onAbandon}
		onCancel={() => (confirmAbandon = false)}
	/>
{/if}

<RuleCalloutDialog rule={openRule} onClose={() => (openRule = null)} />

<!-- At the screen root, like the rule dialog: the strip's transform would trap a fixed overlay
     rendered inside the pane. A tap opens the Self Interaction dialog - the same shell as the
     cross-model panel, but one model acting on itself, with box taps on its ring and its card
     a tap on the icon away. -->
{#if selfDialog}
	<FlowerInteraction
		self
		origin={selfDialog.target}
		target={selfDialog.target}
		{onDamage}
		{onHeal}
		{onStatuses}
		{onStagger}
		{onStun}
		{onStamina}
		summons={selfSummons}
		onSummon={(unitId) => {
			if (selfDialog) onSummon(selfDialog.target, unitId);
		}}
		onSummonInfo={(unit) => (summonCard = unit)}
		onDismiss={() => {
			if (selfDialog) onDismissSummon(selfDialog.target);
		}}
		onInfo={() => (selfInfo = true)}
		onClose={closeSelf}
	/>
{/if}

<!-- After the dialog in the document and on the same layer, so its own backdrop is what catches
     an outside click: dismissing the card leaves the dialog up, and only the next click outside
     reaches the dialog's backdrop and closes it. Escape closes one layer at a time for the same
     reason - the card registers later, so it is the one that answers. -->
{#if selfDialog && selfRow}
	<UnitCard
		unit={selfRow.effectiveUnit}
		faction={selfDialog.army.faction}
		classIndex={selfDialog.army.classIndex}
		skillIndex={selfDialog.army.skillIndex}
		traitIndex={selfDialog.army.traitIndex}
		combatArtIndex={selfDialog.army.combatArtIndex}
		spellcraftIndex={selfDialog.army.spellcraftIndex}
		spells={selfDialog.army.spells}
		stratagemIndex={selfDialog.army.stratagemIndex}
		itemIndex={{ ...selfDialog.army.itemIndex, ...selfRow.itemOverrides }}
		stats={selfRow.effectiveStats}
		size={selfRow.effectiveSize}
		mounted={selfRow.mounted}
		mountName={selfRow.mount?.name}
		upgrades={selfRow.upgrades}
		onClose={() => (selfInfo = false)}
	/>
{/if}

<!-- A summoned creature's card. No faction prop: it belongs to none, not even the seat that
     called it, so the card frames itself in the summoning hue. No roster row either - its own
     spec carries the stats and size, and it has no upgrades or mount behind it. Shared by Model
     Info on a summoned copy and by a portrait tapped in the summon picker. -->
{#snippet summonCardView(unit: ArmyUnitSpec, army: ArmyView, onClose: () => void)}
	<UnitCard
		{unit}
		classIndex={army.classIndex}
		skillIndex={army.skillIndex}
		traitIndex={army.traitIndex}
		combatArtIndex={army.combatArtIndex}
		spellcraftIndex={army.spellcraftIndex}
		spells={army.spells}
		stratagemIndex={army.stratagemIndex}
		itemIndex={army.itemIndex}
		stats={unit.stats}
		size={unit.size}
		mounted={false}
		{onClose}
	/>
{/snippet}

{#if selfDialog && selfSummonUnit}
	{@render summonCardView(selfSummonUnit, selfDialog.army, () => (selfInfo = false))}
{/if}

<!-- After the dialog, so its own backdrop is the layer an outside click meets first: closing the
     card leaves the picker open underneath it. -->
{#if selfDialog && summonCard}
	{@render summonCardView(summonCard, selfDialog.army, () => (summonCard = null))}
{/if}

<!-- The lifted clone and its drop crosshair, at the screen root: the pane's overflow and the
     strip's translateX would clip a fixed overlay rendered inside them. -->
{#if drag}
	<FlowerDragLayer
		flower={drag.origin.flower}
		x={drag.x}
		y={drag.y}
		size={drag.size}
		hoverRect={drag.hoverRect}
	/>
{/if}

<!-- The Interaction panel: origin on the left, target on the right, the seven ways one model
     can act on another between them. -->
{#if interaction}
	<FlowerInteraction
		origin={interaction.origin}
		target={interaction.target}
		{onDamage}
		{onHeal}
		{onStatuses}
		{onStagger}
		{onStun}
		onClose={() => (interaction = null)}
	/>
{/if}

<!-- The Spellbook tab and its panel ride at the screen root for the same reason as the rule
     dialog: the strip's transform would trap a fixed overlay rendered inside a pane. -->
<Spellbook {spells} {spellcrafts} {rulesIndexes} onOpen={onOpenSpellbook} />

<!-- The Schemebook: the lilac sibling above the Spellbook tab, same overlay contract. -->
<Schemebook {schemes} {factions} />

<!-- The Hostile Book: the amber sibling below the Spellbook tab, same overlay contract. -->
<HostileBook
	cards={hostileCards}
	units={armyUnits}
	{rulesIndexes}
	{spells}
	{stratagemIndex}
	{itemIndex}
	onOpen={onOpenHostiles}
/>

<!-- The Stats view's rules popups: same screen-root contract as the books and the rule dialog. -->
<RulesPopupStack
	layers={statsRuleLayers}
	indexes={rulesIndexes}
	onOpen={(popup) => openStatsRule(popup)}
	onCloseTop={closeTopStatsRule}
/>
