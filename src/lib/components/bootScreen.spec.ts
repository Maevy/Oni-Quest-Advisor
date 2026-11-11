import { describe, expect, it } from 'vitest';
import { BOOT_CAP_MS, BOOT_FADE_MS, BOOT_MIN_MS, bootHoldMs } from './bootScreen';

describe('bootHoldMs', () => {
	it('holds out the rest of the minimum when the app was ready almost at once', () => {
		expect(bootHoldMs(1000, 1050)).toBe(650);
		expect(bootHoldMs(0, 0)).toBe(BOOT_MIN_MS);
	});

	it('holds nothing once the minimum has already elapsed', () => {
		expect(bootHoldMs(1000, 1000 + BOOT_MIN_MS)).toBe(0);
		expect(bootHoldMs(1000, 1000 + BOOT_MIN_MS + 4000)).toBe(0);
	});

	it('honours an injected minimum', () => {
		expect(bootHoldMs(0, 100, 500)).toBe(400);
		expect(bootHoldMs(0, 600, 500)).toBe(0);
	});

	it('never returns a negative hold, however late readiness arrives', () => {
		expect(bootHoldMs(0, 60_000)).toBe(0);
	});
});

describe('the boot window', () => {
	// Load-bearing: a cap at or below the minimum could never release the overlay early, so the
	// "safety valve" would be decoration and a stalled asset would hold the full minimum anyway.
	it('caps strictly above the minimum', () => {
		expect(BOOT_CAP_MS).toBeGreaterThan(BOOT_MIN_MS);
	});

	it('leaves time for the fade inside the cap', () => {
		expect(BOOT_CAP_MS).toBeGreaterThan(BOOT_MIN_MS + BOOT_FADE_MS);
	});

	it('releases between the minimum and the cap for any readiness inside the cap', () => {
		for (let readyAt = 0; readyAt <= BOOT_CAP_MS; readyAt += 250) {
			const releasedAt = readyAt + bootHoldMs(0, readyAt);
			expect(releasedAt).toBeGreaterThanOrEqual(BOOT_MIN_MS);
			expect(releasedAt).toBeLessThanOrEqual(BOOT_CAP_MS);
		}
	});
});
