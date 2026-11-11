<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import background from '$lib/assets/Background2.jpg';
	import PrivacyNotice from '$lib/components/PrivacyNotice.svelte';
	import BootScreen from '$lib/components/BootScreen.svelte';
	import SiteInfo from '$lib/components/SiteInfo.svelte';
	import { navigationStore } from '$lib/stores';

	let { children } = $props();

	// True in the server-rendered HTML on purpose: that is what puts the overlay in the very
	// first paint, before any client script runs. BootScreen fades itself and reports back.
	let booting = $state(true);

	// The trackers and the army builder own the whole viewport and scroll inside their panes;
	// the document must not become a second scroller on top of them - one that drags their
	// pinned headers away. Both local trackers qualify: solo and hot-seat are the same
	// four-pane sliding-strip layout. The site info (version pill and info button) is fixed
	// chrome, so unlike the footer it once replaced it needs no screen to step aside on.
	let fullHeight = $derived(
		navigationStore.screen === 'army-builder' || navigationStore.screen === 'mission-detail'
	);

	onMount(() => {
		navigationStore.initNotices();
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<div
	class="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
	style="background-image: linear-gradient(to right, rgba(2, 6, 23, 0.95) 0%, rgba(2, 6, 23, 0.15) 25%, rgba(2, 6, 23, 0.15) 75%, rgba(2, 6, 23, 0.95) 100%), url({background});"
></div>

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
