<script lang="ts">
	import { onMount } from 'svelte';
	import caveBottomLeft from '$lib/assets/CaveBottomLeft.webp';
	import caveBottomRight from '$lib/assets/CaveBottomRight.webp';
	import caveTopLeft from '$lib/assets/CaveTopLeft.webp';
	import caveTopRight from '$lib/assets/CaveTopRight.webp';

	type Glow = {
		/** Centre of the flame, in percent of the corner box. */
		x: number;
		y: number;
		/** Glow diameter, in percent of the corner box width. */
		r: number;
		/** One flicker cycle in seconds, and a negative delay so no two flames dance in sync. */
		duration: number;
		delay: number;
	};

	type Corner = {
		id: string;
		src: string;
		placement: string;
		glows: Glow[];
	};

	/**
	 * The four cave vignettes, one per screen corner, each with a glow over every flame in its
	 * art. The placement classes are literal so Tailwind sees whole names; the shared recipe —
	 * fixed, above the UI, tap-transparent, the width clamp, the too-small-to-fit fade and the
	 * flicker — lives in layout.css's `.cave-corner` and `.cave-glow`.
	 */
	const CORNERS: Corner[] = [
		{
			id: 'top-left',
			src: caveTopLeft,
			placement: 'left-0 top-0',
			glows: [{ x: 37, y: 59, r: 17, duration: 2.6, delay: -0.4 }]
		},
		{ id: 'top-right', src: caveTopRight, placement: 'right-0 top-0', glows: [] },
		{
			id: 'bottom-left',
			src: caveBottomLeft,
			placement: 'bottom-0 left-0',
			glows: [
				{ x: 33.5, y: 28.5, r: 10, duration: 2.2, delay: -1.1 },
				{ x: 18, y: 47.5, r: 9, duration: 2.8, delay: -0.3 },
				{ x: 26, y: 55.5, r: 7, duration: 1.9, delay: -1.6 },
				{ x: 45, y: 47.5, r: 9, duration: 2.4, delay: -0.9 },
				{ x: 54, y: 43, r: 8, duration: 2.1, delay: -1.4 },
				{ x: 49.5, y: 53, r: 9, duration: 2.7, delay: -0.6 },
				{ x: 57.5, y: 54, r: 7, duration: 1.8, delay: -1.2 },
				{ x: 63, y: 48.5, r: 8, duration: 2.5, delay: -0.2 }
			]
		},
		{
			id: 'bottom-right',
			src: caveBottomRight,
			placement: 'bottom-0 right-0',
			glows: [
				{ x: 36.5, y: 47, r: 9, duration: 2.3, delay: -0.8 },
				{ x: 45.5, y: 36.8, r: 8, duration: 2, delay: -1.5 },
				{ x: 66.8, y: 29, r: 10, duration: 2.6, delay: -0.5 },
				{ x: 73, y: 52.5, r: 9, duration: 1.9, delay: -1 },
				{ x: 83, y: 47.5, r: 8, duration: 2.4, delay: -0.1 }
			]
		}
	];

	let arrived = $state(false);
	const decoded = [false, false, false, false];
	let images: Array<HTMLImageElement | undefined> = [];

	type Props = {
		/**
		 * True on screens wall-to-wall with panels: the rock drops below the in-flow content
		 * instead of riding over it, so no corner ever covers a row. Still above the key art.
		 */
		behind?: boolean;
		/** True while the screen that owns the frame fades out towards a screen with no cave. */
		leaving?: boolean;
	};

	let { behind = false, leaving = false }: Props = $props();

	function markDecoded(index: number): void {
		if (decoded[index]) return;
		decoded[index] = true;
		if (decoded.every(Boolean)) arrived = true;
	}

	// A warm cache can finish the fetch between the server paint and hydration, before any
	// onload listener exists; complete images are counted here so the frame still arrives.
	onMount(() => {
		images.forEach((image, index) => {
			if (image?.complete && image.naturalWidth > 0) markDecoded(index);
		});
	});
</script>

<!--
	Decorative: the cave the app sits in. Four fixed corners, pointer-events none, so no tap ever
	lands on rock. On the main menu they ride above the UI (z-40, over the sticky bar's z-30) and
	below dialogs (z-50) and the boot screen (z-100); on the army builder's two screens they drop
	behind the panels (z-index -1, still over the -z-10 key art), because that body is one
	full-bleed frosted panel and rock over it would cover the list. The wrapper renders nothing of
	its own — it only carries the arrived and leaving flags the fades read.
-->
<div
	class="{arrived ? 'cave-frame-arrived' : ''} {leaving ? 'cave-frame-leaving' : ''}"
	aria-hidden="true"
>
	{#each CORNERS as corner, index (corner.id)}
		<div class="cave-corner {behind ? 'cave-behind' : ''} {corner.placement}">
			<img
				src={corner.src}
				alt=""
				class="block h-auto w-full"
				bind:this={images[index]}
				onload={() => markDecoded(index)}
			/>
			{#each corner.glows as glow (glow.x + ':' + glow.y)}
				<i
					class="cave-glow"
					style="--gx: {glow.x}%; --gy: {glow.y}%; --gr: {glow.r}%; --flicker-duration: {glow.duration}s; --flicker-delay: {glow.delay}s"
				></i>
			{/each}
		</div>
	{/each}
</div>
