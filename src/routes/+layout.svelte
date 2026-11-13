<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import background from '$lib/assets/Background2.jpg';
	import PrivacyNotice from '$lib/components/PrivacyNotice.svelte';
	import BootScreen from '$lib/components/BootScreen.svelte';
	import SiteInfo from '$lib/components/SiteInfo.svelte';
	import CaveFrame from '$lib/components/CaveFrame.svelte';
	import { navigationStore, type Screen } from '$lib/stores';

	let { children } = $props();

	// True in the server-rendered HTML on purpose: that is what puts the overlay in the very
	// first paint, before any client script runs. BootScreen fades itself and reports back.
	let booting = $state(true);

	// The cave is the room the front door, the rulebook and the army builder share, so one frame
	// stays mounted across all of them: a per-screen frame would re-run its arrival fade on every
	// swap, and skip it entirely on a warm cache where the images are already complete. No other
	// screen has one.
	const CAVE_SCREENS: Screen[] = ['main-menu', 'rulebook', 'army-faction-select', 'army-builder'];

	let caveScreen = $derived(CAVE_SCREENS.includes(navigationStore.screen));
	// The full-screen panel screens are wall-to-wall glass, so there the rock goes behind them;
	// the menu is a centred column the corners never reach, so it keeps the frame over the content.
	let caveBehind = $derived(navigationStore.screen !== 'main-menu');
	// The frame fades out with the menu only on the exit that leaves the cave: walking into the
	// rulebook or the builder is a walk deeper into the same room, so there it stays lit.
	let caveLeaving = $derived(
		navigationStore.menuLeaving &&
			(navigationStore.menuDestination === null ||
				!CAVE_SCREENS.includes(navigationStore.menuDestination))
	);

	// The trackers, the army builder and the rulebook own the whole viewport and scroll inside
	// their panes; the document must not become a second scroller on top of them - one that drags
	// their pinned headers away. Both local trackers qualify: solo and hot-seat are the same
	// four-pane sliding-strip layout. The site info (version pill and info button) is fixed
	// chrome, so unlike the footer it once replaced it needs no screen to step aside on.
	const FULL_HEIGHT_SCREENS: Screen[] = ['rulebook', 'army-builder', 'mission-detail'];

	let fullHeight = $derived(FULL_HEIGHT_SCREENS.includes(navigationStore.screen));

	onMount(() => {
		navigationStore.initNotices();
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<div
	class="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
	style="background-image: linear-gradient(to right, rgba(2, 6, 23, 0.95) 0%, rgba(2, 6, 23, 0.15) 25%, rgba(2, 6, 23, 0.15) 75%, rgba(2, 6, 23, 0.95) 100%), url({background});"
></div>

<!-- A direct child of the layout on purpose: the frame's corners are fixed and, on the builder,
     carry z-index -1, which only lands behind the panels while no ancestor of theirs creates a
     stacking context. Nesting it inside the content wrapper below would still work today, but
     one transform or backdrop-filter added there would silently trap the rock above the panels. -->
{#if caveScreen}
	<CaveFrame behind={caveBehind} leaving={caveLeaving} />
{/if}

<div class={fullHeight ? 'flex h-dvh flex-col overflow-hidden' : 'flex min-h-dvh flex-col'}>
	<!-- The pb-8 is the breathing room the in-flow footer used to give scrolled content, so a
	     page ends with air at the viewport edge instead of flush against it. -->
	<div class={fullHeight ? 'min-h-0 flex-1' : 'flex-1 pb-8'}>{@render children()}</div>
</div>

<SiteInfo
	showChrome={navigationStore.screen === 'main-menu'}
	fading={navigationStore.menuLeaving}
/>

{#if navigationStore.showPrivacyNotice}
	<PrivacyNotice onDismiss={() => navigationStore.dismissPrivacyNotice()} />
{/if}

{#if booting}
	<BootScreen onDone={() => (booting = false)} />
{/if}
