/**
 * The boot screen's clock and its asset probes.
 *
 * The app is server-rendered, so the entry menu is in the very first HTML — but the artwork it
 * paints with is not: `Background2.jpg` alone is ~880 KB, and a phone on mobile data shows the
 * menu over a bare dark backdrop for as long as that takes. The boot screen covers exactly that
 * gap. It cannot cover the HTML/CSS/JS themselves (nothing of ours runs until they arrive), so
 * what it waits for is the first screen's art plus hydration.
 *
 * Two rules keep it from becoming the thing it was meant to hide: a **minimum hold**, because on
 * a fast connection the art is already there and an overlay that appears and vanishes inside
 * 200 ms reads as a glitch, and a **hard cap**, because one failed or stalled request must never
 * leave a player staring at a spinner over a working app.
 */

/** Shown at least this long, so a warm cache still gets a transition rather than a flicker. */
export const BOOT_MIN_MS = 700;
/** Released no later than this, whatever is still outstanding. Must exceed `BOOT_MIN_MS`. */
export const BOOT_CAP_MS = 6000;
/** The fade-out the overlay runs before it is dropped from the DOM. */
export const BOOT_FADE_MS = 500;

/**
 * How much longer to hold once the app reported ready, which is what enforces the minimum.
 * Pure on two timestamps so the rule is testable without a DOM or fake timers: the component
 * passes `performance.now()` from mount and from readiness, and the cap is already applied to
 * `readyAt` by the race that produced it.
 */
export function bootHoldMs(startedAt: number, readyAt: number, minMs = BOOT_MIN_MS): number {
	return Math.max(0, minMs - (readyAt - startedAt));
}

export function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolves once every url has decoded — **or failed**. A missing asset must never hold the boot
 * screen: the cap would release it eventually, but that is six seconds of spinner over an image
 * the app can live without. `decode()` waits for the fetch and rejects on error, so one handler
 * covers both outcomes; a warm HTTP cache resolves it immediately.
 */
export function waitForImages(urls: readonly string[]): Promise<void> {
	return Promise.all(
		urls.map((url) => {
			const image = new Image();
			image.src = url;
			return image.decode().then(noop, noop);
		})
	).then(noop);
}

/**
 * Resolves at the document's `load` event — every stylesheet, script and image the first HTML
 * references is in. Already-complete documents resolve at once, because hydration can finish
 * after `load` has fired.
 */
export function waitForWindowLoad(): Promise<void> {
	if (document.readyState === 'complete') return Promise.resolve();
	return new Promise((resolve) => {
		window.addEventListener('load', () => resolve(), { once: true });
	});
}

function noop(): void {
	/* the value of a decoded image is of no interest; only its settling is */
}
