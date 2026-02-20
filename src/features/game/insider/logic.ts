import { GameState, INITIAL_LOBBY_STATE, LobbyState, PlayerRole, GameHistoryEntry } from './types';

export class InsiderGameManager {
    private static instance: InsiderGameManager;
    private state: LobbyState;

    private constructor() {
        this.state = { ...INITIAL_LOBBY_STATE, players: new Map(), history: [] };
    }

    public static getInstance(): InsiderGameManager {
        if (!InsiderGameManager.instance) {
            InsiderGameManager.instance = new InsiderGameManager();
        }
        return InsiderGameManager.instance;
    }

    public getState(): LobbyState {
        return this.state;
    }

    public createLobby(hostId: string): boolean {
        if (this.state.currentState !== GameState.NO_STATE) {
            return false;
        }
        this.state.currentState = GameState.LOBBY;
        this.state.hostId = hostId;
        return true;
    }

    public joinLobby(userId: string, userName: string): boolean {
        if (this.state.currentState !== GameState.LOBBY) {
            return false;
        }

        if (!this.state.players.has(userId)) {
            this.state.players.set(userId, {
                id: userId,
                name: userName,
                score: 0,
                hasCheckedRole: false,
            });
        } else {
            return false;
        }
        return true;
    }

    public leaveLobby(userId: string): boolean {
        if (this.state.currentState !== GameState.LOBBY) return false;
        if (userId === this.state.hostId) return false; // Host cannot leave, must end

        const deleted = this.state.players.delete(userId);
        return deleted;
    }

    public endLobby(userId: string): boolean {
        if (this.state.currentState !== GameState.LOBBY) return false;
        if (userId !== this.state.hostId) return false; // Only host can end

        this.state = { ...INITIAL_LOBBY_STATE, players: new Map(), history: [] }; // Hard reset
        return true;
    }

    public startGame(): { success: boolean; reason?: string; masterId?: string } {
        if (this.state.currentState !== GameState.LOBBY) {
            return { success: false, reason: 'Invalid state to start.' };
        }

        if (this.state.players.size < 5) {
            return { success: false, reason: 'Need at least 5 players to start.' };
        }

        // Assign roles
        const playerIds = Array.from(this.state.players.keys());
        this.shuffleArray(playerIds);

        const masterId = playerIds[0];
        const insiderId = playerIds[1];

        for (let i = 0; i < playerIds.length; i++) {
            const player = this.state.players.get(playerIds[i])!;
            player.hasCheckedRole = false;

            if (i === 0) player.role = PlayerRole.MASTER;
            else if (i === 1) player.role = PlayerRole.INSIDER;
            else player.role = PlayerRole.COMMON;
        }

        this.state.currentWord = null;
        this.state.currentState = GameState.ADD_WORD;

        return { success: true, masterId };
    }

    public addWord(word: string, userId: string): boolean {
        if (this.state.currentState !== GameState.ADD_WORD) return false;

        const player = this.state.players.get(userId);
        if (!player || player.role !== PlayerRole.MASTER) return false;

        this.state.currentWord = word;
        this.state.currentState = GameState.CHECK_ROLE;
        return true;
    }

    public checkRole(userId: string): {
        success: boolean;
        role?: PlayerRole;
        word?: string | null;
        allChecked?: boolean;
    } {
        if (this.state.currentState !== GameState.CHECK_ROLE) return { success: false };

        const player = this.state.players.get(userId);
        if (!player) return { success: false };

        player.hasCheckedRole = true;

        const allChecked = Array.from(this.state.players.values()).every((p) => p.hasCheckedRole);

        if (allChecked) {
            this.state.currentState = GameState.QA;
        }

        return {
            success: true,
            role: player.role,
            word:
                player.role === PlayerRole.MASTER || player.role === PlayerRole.COMMON ? this.state.currentWord : null,
            allChecked,
        };
    }

    public endQA(isCorrect: boolean, masterId: string): boolean {
        if (this.state.currentState !== GameState.QA) return false;

        const player = this.state.players.get(masterId);
        if (!player || player.role !== PlayerRole.MASTER) return false;

        if (!isCorrect) {
            this.saveGameToHistory(false, 'NONE');
            this.resetForNextRound();
        } else {
            this.state.votes.clear();
            this.state.tiedPlayersForVote = null;
            this.state.currentState = GameState.VOTE;
        }

        return true;
    }

    public vote(
        voterId: string,
        targetId: string,
    ): {
        success: boolean;
        finished: boolean;
        reason?: string;
        tie?: boolean;
        winner?: string;
        tiedPlayers?: string[];
    } {
        if (this.state.currentState !== GameState.VOTE)
            return { success: false, finished: false, reason: 'Not voting phase.' };

        const voter = this.state.players.get(voterId);
        if (!voter || voter.role === PlayerRole.MASTER)
            return { success: false, finished: false, reason: 'Master cannot vote.' };

        if (!this.state.players.has(targetId) || this.state.players.get(targetId)?.role === PlayerRole.MASTER) {
            return { success: false, finished: false, reason: 'Invalid target. Cannot vote for Master.' };
        }

        // Check if tied players restriction applies
        if (this.state.tiedPlayersForVote && !this.state.tiedPlayersForVote.includes(targetId)) {
            return { success: false, finished: false, reason: 'You must vote for one of the tied players.' };
        }

        this.state.votes.set(voterId, targetId);

        // Check if everyone voted (everyone except master)
        const expectedVotes = this.state.players.size - 1;
        if (this.state.votes.size === expectedVotes) {
            return this.resolveVotes();
        }

        return { success: true, finished: false };
    }

    private resolveVotes(): {
        success: boolean;
        finished: boolean;
        tie?: boolean;
        winner?: string;
        tiedPlayers?: string[];
    } {
        const voteCounts: Record<string, number> = {};
        for (const targetId of this.state.votes.values()) {
            voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
        }

        let maxVotes = 0;
        let candidates: string[] = [];

        for (const [targetId, count] of Object.entries(voteCounts)) {
            if (count > maxVotes) {
                maxVotes = count;
                candidates = [targetId];
            } else if (count === maxVotes) {
                candidates.push(targetId);
            }
        }

        if (candidates.length > 1) {
            // Tie!
            this.state.tiedPlayersForVote = candidates;
            this.state.votes.clear(); // Reset votes
            return { success: true, finished: true, tie: true, tiedPlayers: candidates };
        }

        // We have a winner
        const suspectedInsiderId = candidates[0];
        const suspectedPlayer = this.state.players.get(suspectedInsiderId);

        let overallWinner: 'MASTER_AND_COMMON' | 'INSIDER';

        if (suspectedPlayer?.role === PlayerRole.INSIDER) {
            // Master and common win
            overallWinner = 'MASTER_AND_COMMON';
            for (const p of this.state.players.values()) {
                if (p.role === PlayerRole.MASTER || p.role === PlayerRole.COMMON) {
                    p.score += 1;
                }
            }
        } else {
            overallWinner = 'INSIDER';
            for (const p of this.state.players.values()) {
                if (p.role === PlayerRole.INSIDER) {
                    p.score += 1;
                }
            }
        }

        this.saveGameToHistory(true, overallWinner);
        this.resetForNextRound();

        return { success: true, finished: true, tie: false, winner: overallWinner };
    }

    private saveGameToHistory(isCorrect: boolean, winner: 'MASTER_AND_COMMON' | 'INSIDER' | 'NONE') {
        const playerEntries = Array.from(this.state.players.values()).map((p) => ({
            id: p.id,
            name: p.name,
            role: p.role!,
        }));

        this.state.history.push({
            word: this.state.currentWord,
            isCorrect,
            winner,
            players: playerEntries,
        });
    }

    private resetForNextRound() {
        this.state.currentState = GameState.LOBBY;
        this.state.currentWord = null;
        this.state.tiedPlayersForVote = null;
        this.state.votes.clear();
        for (const p of this.state.players.values()) {
            p.role = undefined;
            p.hasCheckedRole = false;
        }
    }

    // Helper
    private shuffleArray(array: any[]) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }
}
