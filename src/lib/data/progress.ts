import type { MissionProgress, TwoPlayerMissionProgress } from '$lib/domain';
import { clearOpenGame } from './openGame';

const STORAGE_KEY_PREFIX = 'oni-quest-advisor:mission-progress:';
const TWO_PLAYER_KEY_PREFIX = 'oni-quest-advisor:2p-progress:';

/**
 * A phone that slept can leave a half-written record behind (Safari evicts storage under
 * pressure), so a corrupt parse degrades to "no progress" — the mission starts fresh instead
 * of throwing on Resume.
 */
export function loadMissionProgress(missionId: string): MissionProgress | null {
	try {
		const raw = localStorage.getItem(STORAGE_KEY_PREFIX + missionId);
		return raw ? (JSON.parse(raw) as MissionProgress) : null;
	} catch {
		return null;
	}
}

export function saveMissionProgress(progress: MissionProgress): void {
	localStorage.setItem(STORAGE_KEY_PREFIX + progress.missionId, JSON.stringify(progress));
}

export function clearMissionProgress(missionId: string): void {
	localStorage.removeItem(STORAGE_KEY_PREFIX + missionId);
}

/** Same tolerance as the solo load: a corrupt hot-seat record reads as a fresh run. */
export function loadTwoPlayerProgress(missionId: string): TwoPlayerMissionProgress | null {
	try {
		const raw = localStorage.getItem(TWO_PLAYER_KEY_PREFIX + missionId);
		return raw ? (JSON.parse(raw) as TwoPlayerMissionProgress) : null;
	} catch {
		return null;
	}
}

export function saveTwoPlayerProgress(progress: TwoPlayerMissionProgress): void {
	localStorage.setItem(TWO_PLAYER_KEY_PREFIX + progress.missionId, JSON.stringify(progress));
}

export function clearTwoPlayerProgress(missionId: string): void {
	localStorage.removeItem(TWO_PLAYER_KEY_PREFIX + missionId);
}

/**
 * The emergency clean slate: every local run record and the open-game marker go. Saved armies,
 * notices and the server-backed sessions are untouched — an online or tournament seat is freed
 * only through its own abandon flow, never by a local wipe.
 */
export function clearAllLocalRuns(): void {
	try {
		// Collected first: removing while iterating shifts the indices under the loop.
		const doomed: string[] = [];
		for (let index = 0; index < localStorage.length; index++) {
			const key = localStorage.key(index);
			if (key?.startsWith(STORAGE_KEY_PREFIX) || key?.startsWith(TWO_PLAYER_KEY_PREFIX)) {
				doomed.push(key);
			}
		}
		for (const key of doomed) localStorage.removeItem(key);
	} catch {
		/* storage unavailable — nothing to clear */
	}
	clearOpenGame();
}
