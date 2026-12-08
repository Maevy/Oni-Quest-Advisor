<script lang="ts">
	import type {
		ArmyItemSpec,
		ArmyRosterRow,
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
		MissionProgress,
		ResultsEntry,
		RuleCallout,
		SchemeCard,
		UnitStatus,
		VitalityTarget
	} from '$lib/domain';
	import { availableSummons, battleFlowersFor } from '$lib/domain';
	import ArmyStatsPanel from './ArmyStatsPanel.svelte';
	import BattleFlowersPanel from './BattleFlowersPanel.svelte';
	import ConfirmDialog from './ConfirmDialog.svelte';
	import DescriptionPanel from './DescriptionPanel.svelte';
	import FlowerDragLayer from './FlowerDragLayer.svelte';
	import FlowerInteraction from './FlowerInteraction.svelte';
	import HostileBook from './HostileBook.svelte';
	import MissionMap from './MissionMap.svelte';
	import Panel from './Panel.svelte';
	import QuestRulesPanel from './QuestRulesPanel.svelte';
	import ResultsPanel from './ResultsPanel.svelte';
	import RuleCalloutDialog from './RuleCalloutDialog.svelte';
	import RulesPopupStack from './RulesPopupStack.svelte';
	import { onEscapeKey } from './escapeKey';
	import Schemebook from './Schemebook.svelte';
	import ScoreSummaryPanel from './ScoreSummaryPanel.svelte';
	import SchemesPanel from './SchemesPanel.svelte';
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
		progress: MissionProgress;
		totalVP: number;
		factions: Faction[];
		drawnSchemes: SchemeCard[];
		chosenSchemeCard: SchemeCard | null;
		/** The army attached to this run, resolved for display; null when none is picked. */
		armyView: ArmyView | null;
		/** Called once the player confirms — abandoning discards the whole run. */
		onAbandon: () => void;
		onReset: () => void;
		onSetObjectiveChecked: (objectiveId: string, checkedCount: number, maxCount: number) => void;
		onSetDraftFaction: (factionId: string) => void;
		onSetDraftIntelligence: (intelligence: number | null) => void;
		onDrawSchemes: () => void;
		onChooseScheme: (schemeId: string) => void;
		onSetSchemeChecked: (checkedIncrements: number) => void;
		onDeleteScheme: () => void;
		onSetRound: (round: number) => void;
		/** The flower dialogs committed a change to the attached army's copy. */
		onDamage: (target: VitalityTarget, amount: number) => void;
		onHeal: (target: VitalityTarget, amount: number) => void;
		onStatuses: (target: VitalityTarget, statuses: UnitStatus[]) => void;
		onStagger: (target: VitalityTarget) => void;
		onStun: (target: VitalityTarget) => void;
		onStamina: (target: VitalityTarget, delta: number) => void;
		/** Every creature a spell can put on the field; the dialog gates it per model. */
		summonPool: ArmyUnitSpec[];
		onSummon: (target: VitalityTarget, unitId: string) => void;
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
		totalVP,
		factions,
		drawnSchemes,
		chosenSchemeCard,
		armyView,
		onAbandon,
		onReset,
		onSetObjectiveChecked,
		onSetDraftFaction,
		onSetDraftIntelligence,
		onDrawSchemes,
		onChooseScheme,
		onSetSchemeChecked,
		onDeleteScheme,
		onSetRound,
		onDamage,
		onHeal,
		onStatuses,
		onStagger,
		onStun,
		onStamina,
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

	// The army popups and the flower overlays live at the screen root: the sliding strip carries
	// a transform, which would become the containing block for their fixed overlays and trap
	// them inside a pane.
	let armyCardRow = $state<ArmyRosterRow | null>(null);
	/** A creature's card opened from the summon picker, or a summoned copy's Model Info. */
	let summonCard = $state<ArmyUnitSpec | null>(null);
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

	/** Which of the three view buttons the spotlight sits under. */
	let activeIndex = $derived(VIEWS.findIndex((candidate) => candidate.id === view));

	// --- The flower board: one seat, the two gestures of the hot-seat board. ---
	// A tap opens the Self Interaction dialog; a drag onto another flower opens the cross-model
	// Interaction panel. Solo fields a single army, so every target is player1 and a "cross"
	// interaction is one of your own models acting on another.
	let selfDialog = $state<VitalityTarget | null>(null);
	let interaction = $state<{ origin: VitalityTarget; target: VitalityTarget } | null>(null);
	let drag = $state<{
		origin: VitalityTarget;
		size: number;
		x: number;
		y: number;
		hoverRect: { x: number; y: number; width: number } | null;
		hoverKey: string | null;
	} | null>(null);
	let grab: null | {
		key: string;
		flower: BattleFlowerSpec;
		rect: { x: number; y: number; width: number };
		startX: number;
		startY: number;
	} = null;
	// Set once a drag has run, so the click the browser fires on release does not also open the
	// self dialog. The next pointerdown clears it.
	let suppressSelf = false;

	let seatFlowers = $derived.by(() => (armyView ? battleFlowersFor(armyView) : []));

	/**
	 * The spec behind a board id: an army copy resolves to the model as it plays (so an upgrade
	 * that granted an Affinity is what unlocks a creature, and a mounted model carries its
	 * mount's rules too), a summoned copy to its own.
	 */
	function unitForEntryId(entryId: string): ArmyUnitSpec | null {
		if (!armyView) return null;
		const summon = armyView.summons.find((candidate) => candidate.id === entryId);
		if (summon) return summon.unit;
		return armyView.rows.find((row) => row.entryId === entryId)?.effectiveUnit ?? null;
	}

	/** What the self dialog's model may call; empty for the great majority of the board. */
	let selfSummons = $derived.by(() => {
		const unit = selfDialog ? unitForEntryId(selfDialog.entryId) : null;
		return unit ? availableSummons(unit, summonPool) : [];
	});

	/** The copy a strip key (`player1:entryId`) names, or null if it is not on the field. */
	function targetForKey(key: string): VitalityTarget | null {
		const split = key.indexOf(':');
		if (split < 0) return null;
		const entryId = key.slice(split + 1);
		const flower = seatFlowers.find((candidate) => candidate.entryId === entryId);
		return flower ? { player: 'player1', entryId, flower, copy: null } : null;
	}

	/** The slot under the pointer, when it is a flower other than the one being dragged. */
	function hoverSlot(
		x: number,
		y: number
	): { key: string; rect: { x: number; y: number; width: number } } | null {
		const originKey = drag ? `player1:${drag.origin.entryId}` : null;
		let found: { key: string; rect: { x: number; y: number; width: number } } | null = null;
		for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-flower-key]'))) {
			const key = el.dataset.flowerKey;
			if (!key || key === originKey) continue;
			const r = el.getBoundingClientRect();
			if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
				found = { key, rect: { x: r.x, y: r.y, width: r.width } };
		}
		return found;
	}

	function openSelf(flower: BattleFlowerSpec): void {
		if (suppressSelf) {
			suppressSelf = false;
			return;
		}
		selfDialog = { player: 'player1', entryId: flower.entryId, flower, copy: null };
	}

	function closeSelf(): void {
		selfDialog = null;
	}

	const DRAG_MIN_PX = 8;

	function onGrabMove(event: PointerEvent): void {
		if (!grab) return;
		if (!drag) {
			if (Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) < DRAG_MIN_PX)
				return;
			drag = {
				origin: {
					player: 'player1',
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
		if (!drag) return; // it was a tap - the click that follows opens the self dialog
		suppressSelf = true;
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

	// Swipe detection, same contract as the army builder: a mostly-horizontal pointer gesture
	// steps between the views, so the app has one swipe feel. Vertical scrolling cancels it.
	// Touch and pen only: a mouse drag is a text selection on desktop, and letting it double as
	// a swipe makes the browser cancel the gesture (and swallow the click) mid-drag.
	const SWIPE_MIN_PX = 50;
	let swipeStart: { x: number; y: number } | null = null;

	function stepView(delta: number): void {
		const index = VIEWS.findIndex((candidate) => candidate.id === view);
		view = VIEWS[Math.min(Math.max(index + delta, 0), VIEWS.length - 1)].id;
	}

	function onPointerDown(event: PointerEvent): void {
		suppressSelf = false;
		swipeStart = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
		// A flower under the finger is a possible drag, but it is still a tap until it moves past
		// the threshold - so the click that opens the self dialog is left alone until then. The
		// gesture is tracked on window, because the lifted clone is a fixed overlay the pane
		// would clip.
		const el = (event.target as HTMLElement | null)?.closest?.('[data-flower-key]');
		const key = el instanceof HTMLElement ? el.dataset.flowerKey : undefined;
		if (!(el instanceof HTMLElement) || !key) return;
		const target = targetForKey(key);
		if (!target) return;
		const r = el.getBoundingClientRect();
		grab = {
			key,
			flower: target.flower,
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
					<ScoreSummaryPanel {totalVP} round={progress.currentRound} {onSetRound} {onReset} />
					<ResultsPanel
						{entries}
						important={mission.important}
						checkedObjectiveCounts={progress.checkedObjectiveCounts}
						onSetChecked={onSetObjectiveChecked}
					/>
					<SchemesPanel
						{factions}
						schemeDraft={progress.schemeDraft}
						{drawnSchemes}
						chosenScheme={progress.scheme}
						{chosenSchemeCard}
						onSetFaction={onSetDraftFaction}
						onSetIntelligence={onSetDraftIntelligence}
						onDraw={onDrawSchemes}
						onChoose={onChooseScheme}
						onSetChecked={onSetSchemeChecked}
						onDelete={onDeleteScheme}
					/>
				</div>
			</div>
			<div class="min-h-0 w-1/4 touch-pan-y overflow-y-auto overscroll-contain pb-6">
				<div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-4">
					<ArmyStatsPanel p1={armyView} p2={null} onOpenRule={openStatsRule} />
				</div>
			</div>
			<div class="min-h-0 w-1/4 touch-pan-y overflow-y-auto overscroll-contain pb-6">
				<div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-4">
					{#if armyView}
						<BattleFlowersPanel
							p1={armyView}
							p2={null}
							dragging={drag !== null}
							onSelect={openSelf}
						/>
					{:else}
						<Panel title="Army">
							<p class="text-sm text-slate-200">
								No army is attached to this run. Pick one from the mission briefing before starting
								the game.
							</p>
						</Panel>
					{/if}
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

{#if confirmAbandon}
	<ConfirmDialog
		text="Abandon this game? All progress will be lost."
		confirmLabel="Abandon"
		cancelLabel="Keep playing"
		onConfirm={onAbandon}
		onCancel={() => (confirmAbandon = false)}
	/>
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

<!-- A tap opens the Self Interaction dialog; a drop opens the cross-model panel. The unit card
     is rendered after both, so its own backdrop is the layer an outside click meets first. -->
{#if selfDialog}
	<FlowerInteraction
		self
		origin={selfDialog}
		target={selfDialog}
		{onDamage}
		{onHeal}
		{onStatuses}
		{onStagger}
		{onStun}
		{onStamina}
		summons={selfSummons}
		onSummon={(unitId) => {
			if (selfDialog) onSummon(selfDialog, unitId);
		}}
		onSummonInfo={(unit) => (summonCard = unit)}
		onDismiss={() => {
			if (selfDialog) onDismissSummon(selfDialog);
		}}
		onInfo={() => {
			if (!armyView) return;
			// Read the id out first: `{#if selfDialog}` does not narrow inside the find callback,
			// since selfDialog is mutable state the closure could outlive.
			const entryId = selfDialog?.entryId;
			if (!entryId) return;
			const row = armyView.rows.find((candidate) => candidate.entryId === entryId);
			if (row) {
				armyCardRow = row;
				return;
			}
			// A summoned creature has no roster row: its card is its own spec, and it wears the
			// summoning hue rather than a faction it does not belong to.
			summonCard = unitForEntryId(entryId);
		}}
		onClose={closeSelf}
	/>
{/if}

{#if interaction}
	<FlowerInteraction
		origin={interaction.origin}
		target={interaction.target}
		{onDamage}
		{onHeal}
		{onStatuses}
		{onStagger}
		{onStun}
		{onStamina}
		onClose={() => (interaction = null)}
	/>
{/if}

{#if armyView && armyCardRow}
	<UnitCard
		unit={armyCardRow.effectiveUnit}
		faction={armyView.faction}
		classIndex={armyView.classIndex}
		skillIndex={armyView.skillIndex}
		traitIndex={armyView.traitIndex}
		combatArtIndex={armyView.combatArtIndex}
		spellcraftIndex={armyView.spellcraftIndex}
		spells={armyView.spells}
		stratagemIndex={armyView.stratagemIndex}
		itemIndex={{ ...armyView.itemIndex, ...armyCardRow.itemOverrides }}
		stats={armyCardRow.effectiveStats}
		size={armyCardRow.effectiveSize}
		mounted={armyCardRow.mounted}
		mountName={armyCardRow.mount?.name}
		upgrades={armyCardRow.upgrades}
		onClose={() => (armyCardRow = null)}
	/>
{/if}

<!-- No faction prop: a summoned creature belongs to none, so the card frames itself in the
     summoning hue instead. Its own spec carries the stats and size - there are no upgrades,
     no mount and no roster row behind it. -->
{#if armyView && summonCard}
	<UnitCard
		unit={summonCard}
		classIndex={armyView.classIndex}
		skillIndex={armyView.skillIndex}
		traitIndex={armyView.traitIndex}
		combatArtIndex={armyView.combatArtIndex}
		spellcraftIndex={armyView.spellcraftIndex}
		spells={armyView.spells}
		stratagemIndex={armyView.stratagemIndex}
		itemIndex={armyView.itemIndex}
		stats={summonCard.stats}
		size={summonCard.size}
		mounted={false}
		onClose={() => (summonCard = null)}
	/>
{/if}

<RuleCalloutDialog rule={openRule} onClose={() => (openRule = null)} />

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
