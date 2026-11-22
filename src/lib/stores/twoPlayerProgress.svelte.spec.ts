import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { twoPlayerProgressStore } from './twoPlayerProgress.svelte';

// Vitest runs in node, where the persistence layer's localStorage does not exist.
const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
	getItem: (key: string) => storage.get(key) ?? null,
	setItem: (key: string, value: string) => {
		storage.set(key, value);
	},
	removeItem: (key: string) => {
		storage.delete(key);
	}
});

afterAll(() => vi.unstubAllGlobals());

const MISSION_ID = 'treasure-hunt';
const PROGRESS_KEY = `oni-quest-advisor:2p-progress:${MISSION_ID}`;

beforeEach(() => {
	storage.clear();
	twoPlayerProgressStore.abandonGame();
});

describe('twoPlayerProgressStore active seat', () => {
	it('starts a fresh mission on player1', () => {
		twoPlayerProgressStore.loadForMission(MISSION_ID);
		expect(twoPlayerProgressStore.activePlayer).toBe('player1');
	});

	it('persists the swap and resumes on the seat that held the phone', () => {
		twoPlayerProgressStore.loadForMission(MISSION_ID);
		twoPlayerProgressStore.swapPlayer();
		expect(twoPlayerProgressStore.activePlayer).toBe('player2');
		expect(JSON.parse(storage.get(PROGRESS_KEY)!).activePlayer).toBe('player2');

		// A reload re-loads the same record; the seat must survive it.
		twoPlayerProgressStore.loadForMission(MISSION_ID);
		expect(twoPlayerProgressStore.activePlayer).toBe('player2');
	});

	it('loads a save written before the seat was persisted as player1', () => {
		storage.set(PROGRESS_KEY, JSON.stringify({ missionId: MISSION_ID, currentRound: 2 }));
		twoPlayerProgressStore.loadForMission(MISSION_ID);
		expect(twoPlayerProgressStore.activePlayer).toBe('player1');
	});

	it('abandoning deletes the record and falls back to player1', () => {
		twoPlayerProgressStore.loadForMission(MISSION_ID);
		twoPlayerProgressStore.beginGame();
		twoPlayerProgressStore.swapPlayer();
		twoPlayerProgressStore.abandonGame();

		expect(storage.has(PROGRESS_KEY)).toBe(false);
		expect(twoPlayerProgressStore.activePlayer).toBe('player1');
	});

	it('swapping without a loaded mission writes nothing', () => {
		twoPlayerProgressStore.swapPlayer();
		expect(twoPlayerProgressStore.activePlayer).toBe('player1');
		expect(storage.size).toBe(0);
	});
});
