<script lang="ts">
	import { onMount } from 'svelte';
	import background from '$lib/assets/Background2.jpg';
	import chiohime from '$lib/assets/Chiohime.png';
	import logo from '$lib/assets/OniQuestAdvisorLogo.webp';
	import {
		BOOT_CAP_MS,
		BOOT_FADE_MS,
		bootHoldMs,
		delay,
		waitForImages,
		waitForWindowLoad
	} from './bootScreen';

	type Props = {
		/** Called once the fade has run, so the layout can drop the overlay out of the DOM. */
		onDone: () => void;
	};

	let { onDone }: Props = $props();

	/**
	 * The art the entry screen paints with — the ~880 KB key art behind everything, the menu's
	 * logo card and the spinner portrait. Everything else in the app is fetched on demand, behind
	 * its own screen, so waiting for more here would only lengthen a gate nobody is looking past.
	 */
	const FIRST_SCREEN_ART = [background, logo, chiohime];

	let fading = $state(false);

	// Runs after hydration, so reaching this callback at all is half of "the app is ready"; the
	// other half is the document's own resources, which waitForWindowLoad covers.
	onMount(() => {
		const startedAt = performance.now();
		void (async () => {
			// The cap wins this race whenever an asset stalls, so readiness can never exceed it —
			// and a failed image resolves rather than rejects, so it cannot hold the gate either.
			await Promise.race([
				Promise.all([waitForImages(FIRST_SCREEN_ART), waitForWindowLoad()]),
				delay(BOOT_CAP_MS)
			]);
			await delay(bootHoldMs(startedAt, performance.now()));
			fading = true;
			await delay(BOOT_FADE_MS);
			onDone();
		})();
	});
</script>

<!--
	Server-rendered with `fading` false, so this overlay is in the very first HTML and paints
	before any client script runs — the point of it is to cover the gap the bundle cannot.
	z-[100] sits above the privacy notice's z-50: that banner is a decision to make once the app
	has arrived, not something to answer while it is still arriving.
-->
<div
	class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 backdrop-blur-sm transition-opacity ease-out {fading
		? 'pointer-events-none opacity-0'
		: 'opacity-100'}"
	style="transition-duration: {BOOT_FADE_MS}ms"
	role="status"
>
	<div class="relative h-28 w-28">
		<div
			class="neon-border neon-boot absolute inset-0 rounded-full border border-sky-500/20"
			aria-hidden="true"
		></div>
		<img src={chiohime} alt="" class="absolute inset-0 m-auto h-16 w-16 object-contain" />
	</div>
	<span class="sr-only">Loading…</span>
</div>
