<script lang="ts">
	/** One coin on the table: the square it starts on and the square the demo walks it to. */
	export type RuleDemoToken = {
		id: string;
		from: [number, number];
		to: [number, number];
	};

	type Props = {
		tokens: RuleDemoToken[];
		/** The table is squares × squares; one square reads as one inch. */
		squares?: number;
		caption?: string;
		durationMs?: number;
	};

	let { tokens, squares = 8, caption = '', durationMs = 2400 }: Props = $props();

	const SQUARE = 44;

	// The coin is a cylinder, not a sprite: stacked discs give it real thickness, so the rim
	// shades correctly as the camera orbits. The top disc carries the face, the rest are edge.
	const COIN_SIZE = 30;
	const COIN_THICKNESS = 7;
	const COIN_SLICES = 8;
	const COIN_LAYERS = Array.from({ length: COIN_SLICES }, (_, layer) => layer);

	// The camera is two angles: azimuth spins the table, elevation tilts it towards the eye.
	// Both live in state so a drag and the reduced-motion stand-down share one render path.
	let azimuth = $state(-38);
	let elevation = $state(52);
	let progress = $state(0);
	let playing = $state(false);
	// Guarded because $derived also runs on the server, where there is no window to ask.
	let reduced = $derived(
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
	);

	const size = $derived(squares * SQUARE);
	// A spun square projects wider than itself (|cos|+|sin| peaks at 1.41), so the table is
	// scaled into the stage or its corners clip at the phone's edges mid-orbit.
	const stageScale = 0.85;
	const stageHeight = $derived(Math.round(size * stageScale) + 120);

	/** Squares between a token's ends - its move in inches, and the step count under reduced motion. */
	function stepsFor(token: RuleDemoToken): number {
		return Math.max(
			1,
			Math.round(
				Math.max(Math.abs(token.to[0] - token.from[0]), Math.abs(token.to[1] - token.from[1]))
			)
		);
	}

	/** Reduced motion walks the coin square by square instead of gliding it. */
	function shownFor(token: RuleDemoToken): number {
		if (!reduced) return progress;
		const steps = stepsFor(token);
		return Math.min(1, Math.floor(progress * steps + 1e-6) / steps);
	}

	function center(token: RuleDemoToken, t: number): [number, number] {
		return [
			(token.from[0] + (token.to[0] - token.from[0]) * t + 0.5) * SQUARE,
			(token.from[1] + (token.to[1] - token.from[1]) * t + 0.5) * SQUARE
		];
	}

	// The move is a rAF-driven progress value, not a CSS animation: pause, resume and rewind
	// are then exact operations on one number instead of fights with animation playback.
	let frame: number | null = null;
	let last = 0;

	function stopFrame(): void {
		if (frame !== null) cancelAnimationFrame(frame);
		frame = null;
	}

	function tick(now: number): void {
		progress = Math.min(1, progress + (now - last) / durationMs);
		last = now;
		if (progress >= 1) {
			playing = false;
			frame = null;
			return;
		}
		frame = requestAnimationFrame(tick);
	}

	function play(): void {
		if (playing) return;
		if (progress >= 1) progress = 0;
		playing = true;
		last = performance.now();
		stopFrame();
		frame = requestAnimationFrame(tick);
	}

	function pause(): void {
		playing = false;
		stopFrame();
	}

	function rewind(): void {
		pause();
		progress = 0;
	}

	$effect(() => () => stopFrame());

	// One finger orbits the table: horizontal travel spins it, vertical travel tilts it,
	// clamped so the camera never goes under the floor or straight overhead.
	let drag: { x: number; y: number; azimuth: number; elevation: number } | null = $state(null);

	function onPointerDown(event: PointerEvent): void {
		drag = { x: event.clientX, y: event.clientY, azimuth, elevation };
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag) return;
		azimuth = drag.azimuth + (event.clientX - drag.x) * 0.4;
		elevation = Math.min(75, Math.max(15, drag.elevation - (event.clientY - drag.y) * 0.3));
	}

	function onPointerUp(): void {
		drag = null;
	}

	const first = $derived(tokens[0]);
	const moved = $derived(first ? Math.round(shownFor(first) * stepsFor(first)) : 0);
</script>

<div class="flex flex-col items-center gap-5">
	<div
		class="relative w-full touch-none select-none"
		data-demo="stage"
		style="height: {stageHeight}px; perspective: 900px"
		role="img"
		aria-label={caption || 'Rule demonstration'}
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
	>
		<div
			class="absolute top-1/2 left-1/2"
			data-demo="plane"
			style="width: {size}px; height: {size}px; transform: translate(-50%, -50%) scale({stageScale}) rotateX({elevation}deg) rotateZ({azimuth}deg); transform-style: preserve-3d"
		>
			<div
				class="absolute inset-0 border border-slate-300/50 bg-slate-900/90"
				style="background-image: repeating-linear-gradient(to right, rgba(148, 163, 184, 0.35) 0 1px, transparent 1px {SQUARE}px), repeating-linear-gradient(to bottom, rgba(148, 163, 184, 0.35) 0 1px, transparent 1px {SQUARE}px)"
			></div>
			{#each tokens as token (token.id)}
				{@const steps = stepsFor(token)}
				{@const [ax, ay] = center(token, 0)}
				{@const [bx, by] = center(token, 1)}
				{@const [cx, cy] = center(token, shownFor(token))}
				<div
					class="absolute flex items-center justify-center rounded-full border-2 border-dashed border-slate-200/70 text-xs font-bold text-slate-100"
					style="width: {SQUARE - 10}px; height: {SQUARE - 10}px; transform: translate3d({ax -
						(SQUARE - 10) / 2}px, {ay - (SQUARE - 10) / 2}px, 0)"
				>
					A
				</div>
				<div
					class="absolute flex items-center justify-center rounded-full border-2 border-dashed border-sky-300/80 text-xs font-bold text-sky-100"
					style="width: {SQUARE - 10}px; height: {SQUARE - 10}px; transform: translate3d({bx -
						(SQUARE - 10) / 2}px, {by - (SQUARE - 10) / 2}px, 0)"
				>
					B
				</div>
				<div
					class="absolute"
					data-demo="coin"
					style="width: {COIN_SIZE}px; height: {COIN_SIZE}px; transform: translate3d({cx -
						COIN_SIZE / 2}px, {cy - COIN_SIZE / 2}px, 0); transform-style: preserve-3d"
				>
					<!-- The shadow stays on the table while the coin itself stands proud of it. -->
					<div
						class="absolute inset-0 rounded-full"
						style="transform: translate3d(4px, 5px, 0.5px); background: rgba(2, 6, 23, 0.5); filter: blur(3px)"
					></div>
					{#each COIN_LAYERS as layer (layer)}
						<div
							class="absolute inset-0 rounded-full"
							style="transform: translateZ({(layer * COIN_THICKNESS) /
								(COIN_SLICES - 1)}px); background: {layer === COIN_SLICES - 1
								? 'radial-gradient(circle at 35% 30%, rgb(253 230 138), rgb(245 158 11) 55%, rgb(146 64 14))'
								: 'rgb(180 83 9)'}"
						></div>
					{/each}
				</div>
				<span class="sr-only">{token.id} moves {steps} inches from A to B</span>
			{/each}
		</div>
	</div>

	<div class="flex gap-3">
		<button
			type="button"
			class="rounded-xl border-2 border-sky-500/50 bg-slate-900/60 px-5 py-2.5 text-sm font-medium text-sky-100 backdrop-blur transition hover:bg-sky-500/10 active:bg-sky-500/20 disabled:opacity-40"
			disabled={playing}
			onclick={play}
		>
			▶ Play
		</button>
		<button
			type="button"
			class="rounded-xl border-2 border-slate-500/50 bg-slate-900/60 px-5 py-2.5 text-sm font-medium text-slate-100 backdrop-blur transition hover:bg-slate-500/10 active:bg-slate-500/20 disabled:opacity-40"
			disabled={!playing}
			onclick={pause}
		>
			❚❚ Pause
		</button>
		<button
			type="button"
			class="rounded-xl border-2 border-slate-500/50 bg-slate-900/60 px-5 py-2.5 text-sm font-medium text-slate-100 backdrop-blur transition hover:bg-slate-500/10 active:bg-slate-500/20 disabled:opacity-40"
			disabled={!playing && progress === 0}
			onclick={rewind}
		>
			⏮ Rewind
		</button>
	</div>

	<p class="px-6 text-center text-sm text-slate-300">
		{caption}
		{#if first}
			<span class="text-slate-400">— {moved}″ of {stepsFor(first)}″</span>
		{/if}
	</p>
	<p class="px-6 text-center text-xs text-slate-500">Drag the table to orbit the camera.</p>
</div>
