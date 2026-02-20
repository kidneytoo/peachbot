export enum GameState {
    NO_STATE = 'NO_STATE',
    LOBBY = 'LOBBY',
    ADD_WORD = 'ADD_WORD',
    CHECK_ROLE = 'CHECK_ROLE',
    QA = 'QA',
    VOTE = 'VOTE',
}

export enum PlayerRole {
    MASTER = 'MASTER',
    INSIDER = 'INSIDER',
    COMMON = 'COMMON',
}

export interface Player {
    id: string; // Discord User ID
    name: string;
    score: number;
    role?: PlayerRole;
    hasCheckedRole: boolean;
}

export interface GameHistoryEntry {
    word: string | null;
    isCorrect: boolean;
    winner: 'MASTER_AND_COMMON' | 'INSIDER' | 'NONE';
    players: {
        id: string;
        name: string;
        role: PlayerRole;
    }[];
}

export interface LobbyState {
    currentState: GameState;
    hostId: string | null;
    players: Map<string, Player>;
    history: GameHistoryEntry[];
    currentWord: string | null;
    tiedPlayersForVote: string[] | null; // If tie occurs in vote, store IDs here
    votes: Map<string, string>; // Voter ID -> Voted Player ID
}

export const INITIAL_LOBBY_STATE: LobbyState = {
    currentState: GameState.NO_STATE,
    hostId: null,
    players: new Map(),
    history: [],
    currentWord: null,
    tiedPlayersForVote: null,
    votes: new Map(),
};
