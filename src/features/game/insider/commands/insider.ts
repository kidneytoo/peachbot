import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, userMention, TextChannel } from 'discord.js';
import { Command } from '../../../../shared/types/types';
import { InsiderGameManager } from '../logic';
import { GameState } from '../types';
import { Messages } from '../messages';
import {
    handleCreate,
    handleJoin,
    handleLeave,
    handleEnd,
    handleHistory,
    handleStart,
    handleWord,
    handleCheck,
    handleTimer,
    handleCorrect,
    handleLose,
    handleVote,
} from '../handlers';

const game = InsiderGameManager.getInstance();

const REQUIRED_STATE: Record<string, GameState[]> = {
    join: [GameState.LOBBY],
    leave: [GameState.LOBBY],
    end: [GameState.LOBBY],
    // 'start' is only used to begin the game from the lobby
    start: [GameState.LOBBY],
    word: [GameState.ADD_WORD],
    check: [GameState.CHECK_ROLE],
    timer: [GameState.QA],
    correct: [GameState.QA],
    lose: [GameState.QA],
    vote: [GameState.VOTE],
};

export const command: Command = {
    data: new SlashCommandBuilder()
        .setName('insider')
        .setDescription('Play the Insider board game')
        // 1. Create Lobby
        .addSubcommand((subcmd) => subcmd.setName('create').setDescription('Create a new Insider game lobby'))
        // 2. Join
        .addSubcommand((subcmd) => subcmd.setName('join').setDescription('Join the current Insider game lobby'))
        // 2.A. Leave
        .addSubcommand((subcmd) => subcmd.setName('leave').setDescription('Leave the current Insider game lobby'))
        // 2.B. End
        .addSubcommand((subcmd) => subcmd.setName('end').setDescription('Host ends and deletes the Insider game lobby'))
        // 3. History
        .addSubcommand((subcmd) => subcmd.setName('history').setDescription('View the game history of this lobby'))
        // 4. Start (Contextual)
        .addSubcommand((subcmd) =>
            subcmd.setName('start').setDescription('Host starts the game OR Master starts the QA phase'),
        )
        // 5. Assign Word
        .addSubcommand((subcmd) =>
            subcmd
                .setName('word')
                .setDescription('Master sets the secret word (Private)')
                .addStringOption((opt) => opt.setName('word').setDescription('The secret word').setRequired(true)),
        )
        // 6. Check Role
        .addSubcommand((subcmd) => subcmd.setName('check').setDescription('Check your role for this round (Private)'))
        // 7. Timer
        .addSubcommand((subcmd) =>
            subcmd
                .setName('timer')
                .setDescription('Start a countdown timer')
                .addIntegerOption((opt) =>
                    opt.setName('seconds').setDescription('Seconds to countdown').setRequired(true),
                ),
        )
        // 8. Correct
        .addSubcommand((subcmd) =>
            subcmd.setName('correct').setDescription('Master marks the word as guessed correctly'),
        )
        // 9. Lose
        .addSubcommand((subcmd) =>
            subcmd.setName('lose').setDescription('Master marks the round as lost (out of time)'),
        )
        // 10. Vote
        .addSubcommand((subcmd) =>
            subcmd
                .setName('vote')
                .setDescription('Vote for who you think the Insider is')
                .addUserOption((opt) => opt.setName('target').setDescription('The suspected player').setRequired(true)),
        ),

    async execute(interaction: ChatInputCommandInteraction) {
        const subCmd = interaction.options.getSubcommand();
        const state = game.getState();

        const allowedStates = REQUIRED_STATE[subCmd];
        if (allowedStates && !allowedStates.includes(state.currentState)) {
            await interaction.reply({
                content: Messages.Errors.WrongState(subCmd, state.currentState),
                ephemeral: true,
            });
            return;
        }

        try {
            switch (subCmd) {
                case 'create':
                    await handleCreate(interaction);
                    break;
                case 'join':
                    await handleJoin(interaction);
                    break;
                case 'leave':
                    await handleLeave(interaction);
                    break;
                case 'end':
                    await handleEnd(interaction);
                    break;
                case 'history':
                    await handleHistory(interaction);
                    break;
                case 'start':
                    await handleStart(interaction);
                    break;
                case 'word':
                    await handleWord(interaction);
                    break;
                case 'check':
                    await handleCheck(interaction);
                    break;
                case 'timer':
                    await handleTimer(interaction);
                    break;
                case 'correct':
                    await handleCorrect(interaction);
                    break;
                case 'lose':
                    await handleLose(interaction);
                    break;
                case 'vote':
                    await handleVote(interaction);
                    break;
            }
        } catch (error) {
            console.error(error);
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp({ content: Messages.Errors.Generic, ephemeral: true });
            } else {
                await interaction.reply({ content: Messages.Errors.Generic, ephemeral: true });
            }
        }
    },
};
