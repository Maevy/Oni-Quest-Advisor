import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProgress, createEmptyTwoPlayerProgress } from '$lib/domain';
import { saveOpenGame } from './openGame';
import {
	clearAllLocalRuns,
	loadMissionProgress,
	loadTwoPlayerProgress,
	saveMissionProgress,
	saveTwoPlayerProgress
} from './progress';

// Vitest runs in node, where the persistence layer's localStorage does not exist. The stub
// carries length/key too — the bulk reset enumerates keys to find the progress prefixes.
const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
	getItem: (key: string) => storage.get(key) ?? null,
	setItem: (key: string, value: string) => {
		storage.set(key, value);
	},
	removeItem: (key: string) => {
		storage.delete(key);
	},
	key: (index: number) => [...storage.keys()][index] ?? null,
	get length() {
		return storage.size;
	}
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => storage.clear());

describe('progress loads tolerate a corrupt record', () => {
	it('round-trips a solo record', () => {
		const progress = createEmptyProgress('treasure-hunt');
		saveMissionProgress(progress);
		expect(loadMissionProgress('treasure-hunt')).toEqual(progress);
	});

	it('round-trips a hot-seat record', () => {
		const progress = createEmptyTwoPlayerProgress('treasure-hunt');
		saveTwoPlayerProgress(progress);
		expect(loadTwoPlayerProgress('treasure-hunt')).toEqual(progress);
	});

	it('reads a half-written solo record as no progress, not a throw', () => {
		// A phone that slept can leave storage half-written; Resume must start fresh, not crash.
		storage.set('oni-quest-advisor:mission-progress:treasure-hunt', '{"missionId":');
		expect(loadMissionProgress('treasure-hunt')).toBeNull();
	});

	it('reads a half-written hot-seat record as no progress, not a throw', () => {
		storage.set('oni-quest-advisor:2p-progress:treasure-hunt', 'not json at all');
		expect(loadTwoPlayerProgress('treasure-hunt')).toBeNull();
	});

	it('reads an absent record as null', () => {
		expect(loadMissionProgress('treasure-hunt')).toBeNull();
		expect(loadTwoPlayerProgress('treasure-hunt')).toBeNull();
	});
});

describe('clearAllLocalRuns', () => {
	it('deletes every run record and the open-game marker, keeping armies and notices', () => {
		saveMissionProgress(createEmptyProgress('treasure-hunt'));
		saveMissionProgress(createEmptyProgress('clue-trail'));
		saveTwoPlayerProgress(createEmptyTwoPlayerProgress('magic-stones'));
		saveOpenGame({ missionId: 'magic-stones', mode: 'two-player' });
		storage.set('oni-quest-advisor:saved-armies', '[{"id":"keep-me"}]');
		storage.set('oni-quest-advisor:notice:privacy', '1');

		clearAllLocalRuns();

		expect([...storage.keys()].sort()).toEqual([
			'oni-quest-advisor:notice:privacy',
			'oni-quest-advisor:saved-armies'
		]);
	});

	it('is a no-op on empty storage', () => {
		expect(() => clearAllLocalRuns()).not.toThrow();
		expect(storage.size).toBe(0);
	});
});
