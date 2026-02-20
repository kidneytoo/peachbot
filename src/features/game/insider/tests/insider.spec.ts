import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InsiderGameManager } from '../logic';
import { GameState, PlayerRole } from '../types';

describe('InsiderGameManager', () => {
    let game: InsiderGameManager;

    beforeEach(() => {
        game = InsiderGameManager.getInstance();
        
        // Force reset the state between tests
        if (game) {
            (game as any).state = {
                currentState: GameState.NO_STATE,
                hostId: null,
                players: new Map(),
                history: [],
                currentWord: null,
                tiedPlayersForVote: null,
                votes: new Map()
            };
        }
    });

    it('should create a lobby successfully', () => {
        const success = game.createLobby('user1');
        expect(success).toBe(true);
        expect(game.getState().currentState).toBe(GameState.LOBBY);
        expect(game.getState().hostId).toBe('user1');
    });

    it('should not allow creating a lobby if one exists', () => {
        game.createLobby('user1');
        const success2 = game.createLobby('user2');
        expect(success2).toBe(false);
    });

    it('should allow players to join', () => {
        game.createLobby('host');
        game.joinLobby('host', 'HostName');
        game.joinLobby('player2', 'PlayerTwo');

        const state = game.getState();
        expect(state.players.size).toBe(2);
        expect(state.players.get('player2')?.name).toBe('PlayerTwo');
    });

    it('should not allow players to join twice', () => {
        game.createLobby('host');
        expect(game.joinLobby('host', 'HostName')).toBe(true);
        expect(game.joinLobby('host', 'HostName')).toBe(false);
    });

    it('should not start with fewer than 5 players', () => {
        game.createLobby('host');
        game.joinLobby('host', 'HostName');
        game.joinLobby('p2', 'P2');
        
        const res = game.startGame();
        expect(res.success).toBe(false);
        expect(res.reason).toContain('5 players');
    });

    it('should transition to ADD_WORD after starting with 5 players', () => {
        game.createLobby('host');
        game.joinLobby('host', 'HostName');
        game.joinLobby('p2', 'P2');
        game.joinLobby('p3', 'P3');
        game.joinLobby('p4', 'P4');
        game.joinLobby('p5', 'P5');

        const res = game.startGame();
        expect(res.success).toBe(true);
        expect(res.masterId).toBeDefined();

        const state = game.getState();
        expect(state.currentState).toBe(GameState.ADD_WORD);
        
        // Count roles
        const roles = Array.from(state.players.values()).map(p => p.role);
        expect(roles.filter(r => r === PlayerRole.MASTER).length).toBe(1);
        expect(roles.filter(r => r === PlayerRole.INSIDER).length).toBe(1);
        expect(roles.filter(r => r === PlayerRole.COMMON).length).toBe(3);
    });

    it('should allow master to add word and transition to CHECK_ROLE', () => {
        game.createLobby('host');
        for(let i=1; i<=5; i++) game.joinLobby(`p${i}`, `P${i}`);
        
        const { masterId } = game.startGame();

        // Non-master fails
        const nonMaster = Array.from(game.getState().players.values()).find(p => p.id !== masterId)!;
        expect(game.addWord('Apple', nonMaster.id)).toBe(false);

        // Master succeeds
        expect(game.addWord('Apple', masterId!)).toBe(true);
        expect(game.getState().currentState).toBe(GameState.CHECK_ROLE);
        expect(game.getState().currentWord).toBe('Apple');
    });

    it('should allow players to check roles and progress to QA phase', () => {
        game.createLobby('host');
        for(let i=1; i<=5; i++) game.joinLobby(`p${i}`, `P${i}`);
        
        const { masterId } = game.startGame();
        game.addWord('Apple', masterId!);

        const playerIds = Array.from(game.getState().players.keys());
        
        // 4 players check role
        for(let i=0; i<4; i++) {
            const res = game.checkRole(playerIds[i]);
            expect(res.success).toBe(true);
            expect(res.allChecked).toBe(false);
        }

        // 5th player checks
        const finalRes = game.checkRole(playerIds[4]);
        expect(finalRes.allChecked).toBe(true);

        expect(game.getState().currentState).toBe(GameState.QA);
    });

    it('should handle voting ties', () => {
        // Force state into voting phase directly for testing
        game.createLobby('host');
        for(let i=1; i<=5; i++) game.joinLobby(`p${i}`, `P${i}`);
        
        const state = game.getState();
        state.currentState = GameState.VOTE;
        
        const players = Array.from(state.players.values());
        players[0].role = PlayerRole.MASTER;
        players[1].role = PlayerRole.INSIDER;
        players[2].role = PlayerRole.COMMON;
        players[3].role = PlayerRole.COMMON;
        players[4].role = PlayerRole.COMMON;

        // Everyone votes (except Master). 2 votes for p2, 2 votes for p3
        game.vote(players[1].id, players[2].id);
        game.vote(players[2].id, players[3].id);
        game.vote(players[3].id, players[2].id);
        
        // The final vote triggers the resolution
        const finalVote = game.vote(players[4].id, players[3].id);
        
        expect(finalVote.tie).toBe(true);
        expect(state.tiedPlayersForVote).toContain(players[2].id);
        expect(state.tiedPlayersForVote).toContain(players[3].id);
    });

    it('should allow normal players to leave lobby but prevent host from leaving', () => {
        game.createLobby('host');
        game.joinLobby('host', 'HostName');
        game.joinLobby('p2', 'P2');

        // Normal player leaves
        expect(game.leaveLobby('p2')).toBe(true);
        expect(game.getState().players.size).toBe(1);

        // Host tries to leave
        expect(game.leaveLobby('host')).toBe(false);
        expect(game.getState().players.size).toBe(1);
    });

    it('should allow host to end lobby wiping all state', () => {
        game.createLobby('host');
        game.joinLobby('host', 'HostName');
        game.joinLobby('p2', 'P2');

        // Non-host tries to end
        expect(game.endLobby('p2')).toBe(false);

        // Host ends
        expect(game.endLobby('host')).toBe(true);
        expect(game.getState().currentState).toBe(GameState.NO_STATE);
        expect(game.getState().players.size).toBe(0);
    });

    it('should reward insider if QA ends with incorrect guess', () => {
        game.createLobby('host');
        for(let i=1; i<=5; i++) game.joinLobby(`p${i}`, `P${i}`);
        
        const state = game.getState();
        state.currentState = GameState.QA;
        
        const players = Array.from(state.players.values());
        players[0].role = PlayerRole.MASTER;
        players[1].role = PlayerRole.INSIDER;
        state.currentWord = 'Apple';

        // Non-master tries to end QA
        expect(game.endQA(false, players[1].id)).toBe(false);

        // Master ends QA (Fail)
        expect(game.endQA(false, players[0].id)).toBe(true);
        
        expect(state.currentState).toBe(GameState.LOBBY);
        expect(state.history.length).toBe(1);
        expect(state.history[0].winner).toBe('NONE');
        expect(state.history[0].isCorrect).toBe(false);
    });

    it('should reject votes for the Master or votes from the Master', () => {
        game.createLobby('host');
        for(let i=1; i<=5; i++) game.joinLobby(`p${i}`, `P${i}`);
        
        const state = game.getState();
        state.currentState = GameState.VOTE;
        
        const players = Array.from(state.players.values());
        players[0].role = PlayerRole.MASTER;
        players[1].role = PlayerRole.INSIDER;
        players[2].role = PlayerRole.COMMON;

        // Common votes for Master (fails)
        const v1 = game.vote(players[2].id, players[0].id);
        expect(v1.success).toBe(false);
        expect(v1.reason).toContain('Master');

        // Master tries to vote
        const v2 = game.vote(players[0].id, players[1].id);
        expect(v2.success).toBe(false);
        expect(v2.reason).toContain('Master cannot vote');
    });

    it('should enforce that tie-breaker votes can only target tied players', () => {
        game.createLobby('host');
        for(let i=1; i<=5; i++) game.joinLobby(`p${i}`, `P${i}`);
        
        const state = game.getState();
        state.currentState = GameState.VOTE;
        
        const players = Array.from(state.players.values());
        players[0].role = PlayerRole.MASTER;
        players[1].role = PlayerRole.INSIDER;
        players[2].role = PlayerRole.COMMON;
        players[3].role = PlayerRole.COMMON;
        players[4].role = PlayerRole.COMMON;

        // Simulate a tie state manually between player 2 and 3
        state.tiedPlayersForVote = [players[1].id, players[2].id];

        // Player 4 tries to vote for Player 5 (who is not in the tie!)
        const badVote = game.vote(players[3].id, players[4].id);
        expect(badVote.success).toBe(false);
        expect(badVote.reason).toContain('tied players');

        // Player 4 votes for Player 2 (valid)
        const goodVote = game.vote(players[3].id, players[1].id);
        expect(goodVote.success).toBe(true);
    });
});
