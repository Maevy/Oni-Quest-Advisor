import * as domain from '$lib/domain';
import { clearAllLocalRuns, clearOpenGame, loadOpenGame } from '$lib/data';
import {
	acknowledgePrivacyNotice,
	isOnlineIntroSeen,
	isPrivacyNoticeAcknowledged,
	markOnlineIntroSeen
} from '$lib/data/notices';
import { armyBuilderStore } from './armyBuilder.svelte';
import { contentStore } from './content.svelte';
import { missionProgressStore } from './missionProgress.svelte';
import { tournamentStore } from './tournament.svelte';
import { twoPlayerProgressStore } from './twoPlayerProgress.svelte';

export type Screen =
	| 'main-menu'
	| 'game-mode'
	| 'rulebook'
	| 'army-faction-select'
	| 'army-builder'
	| 'season-select'
	| 'mission-select'
	| 'mission-briefing'
	| 'mission-detail'
	| 'online-create'
	| 'online-join'
	| 'online-game'
	| 'tournament-setup'
	| 'tournament-lobby'
	| 'tournament-round'
	| 'tournament-results'
	| 'tournament-join';

class NavigationStore {
	screen = $state<Screen>('main-menu');
	/**
	 * The screen being left, stamped before every swap inside the builder flow so a mounting
	 * screen knows whether the top bar persists (headered origin) or drops in (main menu).
	 */
	previousScreen = $state<Screen | null>(null);
	selectedSeason = $state<string | null>(null);
	selectedMissionId = $state<string | null>(null);
	gameMode = $state<domain.GameMode>('solo');
	/** Game code from an invite link, consumed by the online-join screen. */
	onlineJoinCode = $state<string | null>(null);
	/** Tournament code from an invite link or QR scan, consumed by the tournament-join screen. */
	tournamentJoinCode = $state<string | null>(null);
	/** One-time local-storage/privacy notice, dismissed permanently per device. */
	showPrivacyNotice = $state(false);
	/** One-time heads-up shown before first entering the experimental online mode. */
	showOnlineIntro = $state(false);
	/**
	 * Where the army builder's exits return to when another flow has borrowed it; null means the
	 * main menu, which is where the builder's own entry point leaves them.
	 */
	builderReturn = $state<Screen | null>(null);

	/** The main menu's "Start a Game": the four ways to play a match. */
	openGameModeSelect(): void {
		this.previousScreen = this.screen;
		this.screen = 'game-mode';
	}

	selectSoloMode(): void {
		this.previousScreen = this.screen;
		this.gameMode = 'solo';
		this.screen = 'season-select';
	}

	selectTwoPlayerMode(): void {
		this.previousScreen = this.screen;
		this.gameMode = 'two-player';
		this.screen = 'season-select';
	}

	/** Call once on app start (browser only) to surface the privacy notice if unseen. */
	initNotices(): void {
		this.showPrivacyNotice = !isPrivacyNoticeAcknowledged();
	}

	dismissPrivacyNotice(): void {
		acknowledgePrivacyNotice();
		this.showPrivacyNotice = false;
	}

	selectOnlineMode(): void {
		this.previousScreen = this.screen;
		if (!isOnlineIntroSeen()) {
			this.showOnlineIntro = true;
			return;
		}
		this.screen = 'online-create';
	}

	acceptOnlineIntro(): void {
		markOnlineIntroSeen();
		this.showOnlineIntro = false;
		this.screen = 'online-create';
	}

	cancelOnlineIntro(): void {
		this.showOnlineIntro = false;
	}

	prepareOnlineJoin(code: string): void {
		this.onlineJoinCode = code;
		this.screen = 'online-join';
	}

	enterOnlineGame(): void {
		this.screen = 'online-game';
	}

	leaveOnline(): void {
		this.onlineJoinCode = null;
		this.screen = 'main-menu';
	}

	/** One level up from a mode-select child: back to the four ways to play. */
	returnToGameMode(): void {
		this.previousScreen = this.screen;
		this.screen = 'game-mode';
		this.selectedSeason = null;
		this.selectedMissionId = null;
		this.gameMode = 'solo';
	}

	/** The hard reset to the front door, which is where the builder and every terminal exit land. */
	returnToMainMenu(): void {
		this.screen = 'main-menu';
		this.selectedSeason = null;
		this.selectedMissionId = null;
		this.gameMode = 'solo';
	}

	/**
	 * The main menu's exit is a 200 ms fade the whole chrome joins — menu root and info button
	 * both read `menuLeaving` — and the swap fires only once it has run, so leaving the front
	 * door reads as one gesture. The guard swallows a second tap during the fade.
	 */
	menuLeaving = $state(false);

	/**
	 * The screen that fade is heading for, known before the swap because the cave frame has to
	 * decide now whether it stays lit (the builder is inside the same cave) or fades out with the
	 * menu (Start a Game leaves it). Null whenever the menu is not leaving.
	 */
	menuDestination = $state<Screen | null>(null);

	leaveMainMenu(destination: Screen, select: () => void): void {
		if (this.menuLeaving) return;
		this.menuLeaving = true;
		this.menuDestination = destination;
		setTimeout(() => {
			select();
			this.menuLeaving = false;
			this.menuDestination = null;
		}, 200);
	}

	selectArmyBuilder(): void {
		this.previousScreen = this.screen;
		this.builderReturn = null;
		this.screen = 'army-faction-select';
	}

	/**
	 * The main menu's Rulebook: a full-screen index and reader. Its only way in is the front door
	 * and its only way out is Return, so the exit is plain `returnToMainMenu()`.
	 */
	openRulebook(): void {
		this.previousScreen = this.screen;
		this.screen = 'rulebook';
	}

	selectArmyFaction(factionId: domain.ArmyFactionId): void {
		this.previousScreen = this.screen;
		armyBuilderStore.selectFaction(factionId);
		this.screen = 'army-builder';
	}

	/** Enters the builder after an army code import (faction and list already loaded). */
	openImportedArmy(): void {
		this.previousScreen = this.screen;
		this.screen = 'army-builder';
	}

	/**
	 * Hands the builder to another flow — an online match cutting a roster down to a match list.
	 * It opens on the builder itself (the caller has already loaded the list into the store), and
	 * both exits go back to `returnScreen` instead of the faction select.
	 */
	borrowArmyBuilder(returnScreen: Screen): void {
		this.previousScreen = this.screen;
		this.builderReturn = returnScreen;
		this.screen = 'army-builder';
	}

	/** The builder's way out: back to whoever borrowed it, else to the faction select. */
	leaveArmyBuilder(): void {
		const target = this.builderReturn;
		this.previousScreen = this.screen;
		armyBuilderStore.leave();
		this.builderReturn = null;
		this.screen = target ?? 'army-faction-select';
	}

	/** Opens the tournament configuration wizard on a clean draft. */
	selectTournament(): void {
		tournamentStore.start();
		this.screen = 'tournament-setup';
	}

	leaveTournament(): void {
		tournamentStore.leave();
		this.screen = 'game-mode';
	}

	/** The lobby a created or resumed tournament lives on, for the organizer and players alike. */
	enterTournamentLobby(): void {
		this.screen = 'tournament-lobby';
	}

	/**
	 * The match-preparation screen a started event lives on. Which of the two a device shows is
	 * driven by the fetched event status, not by a click — the organizer starting the event moves
	 * every participant here over SSE.
	 */
	enterTournamentRound(): void {
		this.screen = 'tournament-round';
	}

	/** The final standing, which a concluded event shows every device that is still in it. */
	enterTournamentResults(): void {
		this.screen = 'tournament-results';
	}

	/**
	 * Leaves an online screen for the tournament that owns the match instead of the main menu: a
	 * table's game is a detour from the event, and this device still holds a seat in it. Which
	 * tournament screen it lands on is the status effect's business, as everywhere else.
	 */
	leaveOnlineToTournament(): void {
		this.onlineJoinCode = null;
		this.screen = 'tournament-round';
	}

	/** Invite-link / QR entry point: hand the code to the join screen. */
	prepareTournamentJoin(code: string): void {
		this.tournamentJoinCode = code;
		this.screen = 'tournament-join';
	}

	/** Leaves the live tournament screens — the lobby, the round and the join screen alike. */
	leaveTournamentLobby(): void {
		this.tournamentJoinCode = null;
		this.screen = 'main-menu';
	}

	selectSeason(season: string): void {
		this.selectedSeason = season;
		this.screen = 'mission-select';
	}

	returnToSeasonSelect(): void {
		this.screen = 'season-select';
		this.selectedSeason = null;
		this.selectedMissionId = null;
	}

	selectMission(missionId: string): void {
		this.selectedMissionId = missionId;
		if (this.gameMode === 'two-player') {
			twoPlayerProgressStore.loadForMission(missionId);
		} else {
			missionProgressStore.loadForMission(missionId);
		}
		// Both local modes land on the read-only briefing; Start Game moves on to the tracker.
		this.screen = 'mission-briefing';
	}

	/** Leaves the briefing for the interactive tracker and marks the run as the open game. */
	startGame(): void {
		if (this.gameMode === 'two-player') twoPlayerProgressStore.beginGame();
		else missionProgressStore.beginGame();
		this.screen = 'mission-detail';
	}

	/**
	 * Re-enters the open game found at app start, straight into the tracker — the briefing is for
	 * deciding whether to play, and that decision was already made. The record's mode decides
	 * which progress store and which tracker the run resumes into.
	 */
	resumeOpenGame(game: domain.OpenGame, mission: domain.Mission): void {
		this.gameMode = game.mode;
		this.selectedSeason = mission.season;
		this.selectedMissionId = mission.id;
		if (game.mode === 'two-player') twoPlayerProgressStore.loadForMission(mission.id);
		else missionProgressStore.loadForMission(mission.id);
		this.screen = 'mission-detail';
	}

	/**
	 * App start: returns the local game left open, so the page can offer to resume it. A record
	 * pointing at a mission the bundled content no longer has is stale, and is dropped here
	 * rather than offered.
	 */
	findResumableGame(): { game: domain.OpenGame; mission: domain.Mission } | null {
		const open = loadOpenGame();
		if (!open) return null;
		const mission = contentStore.missions.find((candidate) => candidate.id === open.missionId);
		if (!mission) {
			clearOpenGame();
			return null;
		}
		return { game: open, mission };
	}

	/** The tracker's Return, once confirmed. Discards the run and goes back to the list. */
	abandonGame(): void {
		if (this.gameMode === 'two-player') twoPlayerProgressStore.abandonGame();
		else missionProgressStore.abandonGame();
		this.returnToMissionSelect();
	}

	/**
	 * The main menu's emergency exit, for storage a sleeping phone left unstable: every local run
	 * record and the open-game marker go, and both progress stores drop what they hold (their
	 * abandon methods degrade to that once no open game exists). Armies, notices and the
	 * server-backed sessions stay — those seats are freed only through their own abandon flows.
	 */
	resetLocalRuns(): void {
		clearAllLocalRuns();
		missionProgressStore.abandonGame();
		twoPlayerProgressStore.abandonGame();
	}

	returnToMissionSelect(): void {
		this.screen = 'mission-select';
		this.selectedMissionId = null;
	}

	/** Picks a random mission from the current season and opens it directly, same as a manual click. */
	rollRandomMission(rng: domain.Rng = Math.random): void {
		if (!this.selectedSeason) return;
		const missions = domain.getMissionsForSeason(contentStore.missions, this.selectedSeason);
		if (missions.length === 0) return;
		const mission = domain.pickRandomMission(missions, rng);
		this.selectMission(mission.id);
	}
}

export const navigationStore = new NavigationStore();
