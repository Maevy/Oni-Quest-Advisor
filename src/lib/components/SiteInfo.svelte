<script lang="ts">
	import { onEscapeKey } from './escapeKey';

	type Props = {
		/** All of the site info is main-menu chrome: button and version pill ride only there. */
		showChrome: boolean;
		/** True while the main menu fades out; the chrome leaves with it and returns with it. */
		fading: boolean;
	};

	let { showChrome, fading }: Props = $props();

	let open = $state(false);

	// The chrome fades in one frame after it appears, so returning to the menu brings it back
	// with the menu's own fade instead of popping onto a screen that is still arriving.
	let chromeIn = $state(false);
	$effect(() => {
		if (!showChrome) {
			chromeIn = false;
			return;
		}
		const frame = requestAnimationFrame(() => (chromeIn = true));
		return () => cancelAnimationFrame(frame);
	});

	// Registered only while the popup is open, so a closed info popup never sits in the
	// escape-key stack beneath the app's real dialogs.
	$effect(() => {
		if (!open) return;
		return onEscapeKey(() => (open = false));
	});
</script>

<!--
	The footer's replacement, all of it main-menu chrome that fades with the menu. The round
	button sits at z-[70], above everything but the boot screen: the cave frame's bottom-right
	rock (z-40) swallowed it at z-30, and sitting over its own popup's backdrop lets it toggle
	the popup shut. The version pill rides at z-[45] — above the cave frame so narrow screens'
	rock never swallows it, below dialogs so a modal dims it like everything else — and takes
	no taps.
-->
{#if showChrome}
	<span
		class="pointer-events-none fixed bottom-1.5 left-1/2 z-[45] -translate-x-1/2 rounded-full border border-slate-700/40 bg-slate-950/90 px-2.5 py-0.5 text-[10px] text-slate-100/80 backdrop-blur transition duration-200 {fading ||
		!chromeIn
			? 'opacity-0'
			: 'opacity-100'}">v{__APP_VERSION__}</span
	>
	<button
		type="button"
		class="fixed right-3 bottom-3 z-[70] flex h-10 w-10 items-center justify-center rounded-full border border-slate-600/60 bg-slate-900/70 text-sm font-semibold text-slate-100 backdrop-blur transition duration-200 hover:bg-slate-800/70 active:bg-slate-800 {fading ||
		!chromeIn
			? 'opacity-0'
			: 'opacity-100'}"
		aria-label="About this app"
		aria-haspopup="dialog"
		aria-expanded={open}
		onclick={() => (open = !open)}
	>
		<span class="font-serif italic" aria-hidden="true">i</span>
	</button>
{/if}

{#if open}
	<!-- Clicking anywhere outside the card lands on this backdrop and closes the popup; it is a
	     button so the close is keyboard-reachable, the way every other dialog here does it. -->
	<button
		type="button"
		class="fixed inset-0 z-50 cursor-default bg-slate-950/70 backdrop-blur-sm"
		aria-label="Close about this app"
		onclick={() => (open = false)}
	></button>
	<div class="pointer-events-none fixed inset-0 z-50 flex items-end justify-end p-4 pb-16">
		<div
			role="dialog"
			aria-modal="true"
			aria-label="About this app"
			class="pointer-events-auto w-full max-w-sm rounded-2xl border border-slate-700/50 bg-slate-800/95 p-4 text-left backdrop-blur"
		>
			<p class="text-xs leading-relaxed text-slate-200">
				Oni Quest Advisor is a pure fan project and not affiliated in any kind with FreeCompany
				d.o.o.
			</p>
			<p class="mt-2 text-xs leading-relaxed text-slate-200">
				Artwork for this fan project has been provided by Freecompany d.o.o. under a free license
				for use in connection with the project.
			</p>
		</div>
	</div>
{/if}
