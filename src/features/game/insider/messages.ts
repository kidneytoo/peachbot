import { userMention } from 'discord.js';
import { GameState } from './types';

export const Messages = {
    Errors: {
        AlreadyJoined: 'You are already in this lobby!',
        CannotCheckRole: 'Cannot check role right now, or you are not in the game.',
        CannotEnd: 'Could not end the lobby (must be in lobby, and you must be the host).',
        CannotJoin: 'Could not join (game is not in lobby).',
        CannotLeave: 'Could not leave (must be in lobby, or you are the host). Host can use `/insider end`.',
        CannotVote: (reason?: string) => reason || 'Cannot vote right now or invalid target.',
        EmptyHistory: 'No history for this lobby yet.',
        Generic: 'An error occurred running this game command.',
        LobbyExists: 'A lobby already exists! Use `/insider join` to join it.',
        NoHistory: 'No active lobby.',
        NotHostStart: 'Only the host can start the game.',
        NotInLobby: 'Game is not in lobby state!',
        NotMasterQA: 'Cannot do this right now. Are you the Master in QA phase?',
        NotMasterTimer: 'Only the master can set the timer.',
        NotMasterWord: 'You can only set the word as Master during the ADD WORD phase.',
        NotQATimer: 'Can only use timer during Q&A phase.',
        WrongState: (cmd: string, state: GameState) =>
            `⚠️ You cannot use \`/insider ${cmd}\` right now.\nThe game is currently in the **${state}** phase.`,
    },
    Success: {
        AllChecked: `✅ Everyone has checked their role!\n\n⏳ **QA Phase Started!**\n\nAsk yes/no questions to the Master! Master can use \`/insider timer\` to start a countdown.\n\nMaster, when finished, use \`/insider correct\` or \`/insider lose\`.`,
        GameStarted: (masterId: string) =>
            `� **Game Started!**\n\nThe Master is ${userMention(masterId)}!\n\nMaster: Use \`/insider word [word]\` to set the secret word (this command is private).`,
        Joined: (userId: string, score: number, total: number) =>
            `${userMention(userId)} joined the game! Score: ${score}\nTotal players: **${total}**`,
        Left: (userId: string) => `${userMention(userId)} has left the lobby.`,
        LobbyCreated: (hostId: string) =>
            `� **Insider Game Lobby Created!**\nHost: ${userMention(hostId)}\n\nAnyone can use \`/insider join\` to join the game.`,
        LobbyEnded: `🛑 **The lobby has been ended and cleared.**`,
        RoleCommon: (word: string | null | undefined) =>
            `You are **COMMON**. The word is **${word}**. Ask the Master questions to guess it!`,
        RoleInsider: `You are the **INSIDER** 🕵️‍♂️! Lead the commons to the correct word secretly!`,
        RoleMaster: (word: string | null | undefined) =>
            `You are the **MASTER**! The word is **${word}**. Answer questions with Yes/No/Don't know.`,
        TimerEnded: `⏰ **Time's up!** Master, please dictate the result using \`/insider correct\` or \`/insider lose\`.`,
        TimerStarted: (seconds: number) => `⏱️ Timer started for **${seconds}** seconds!`,
        VoteCast: (voterId: string, targetId: string) =>
            `🗳️ ${userMention(voterId)} cast their vote for ${userMention(targetId)}!`,
        VoteTie: (tiedMentions: string) =>
            `⚖️ **It's a TIE!**\n\nVoters, please use \`/insider vote @player\` again. You may ONLY vote between: ${tiedMentions}`,
        VoteWin: (winnerText: string) =>
            `🏆 **Voting Complete!**\n\n${winnerText}\n\nThe game history has been updated and we have returned to the Lobby. Use \`/insider history\` to see stats, or host can \`/insider start\` a new round.`,
        WordFailed: `❌ **Failed to guess!** The word was not guessed in time. Everyone loses.\n\nReturning to Lobby...`,
        WordGuessed: `🎉 **The word was guessed correctly!**\n\nNow entering the **VOTE** phase.\nDiscuss, then vote using \`/insider vote @player\`. Everyone (even Insider) should vote! Tag a suspected player.`,
        WordSetPrivate: (word: string) => `Word set to **${word}**.`,
        WordSetPublic: `🤫 The Master has set the word! Everyone please use \`/insider check\` to view your roles privately.`,
    },
};
