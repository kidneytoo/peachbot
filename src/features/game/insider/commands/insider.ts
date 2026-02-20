import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, userMention, TextChannel } from 'discord.js';
import { Command } from '../../../../shared/types/types';
import { InsiderGameManager } from '../logic';
import { GameState, PlayerRole } from '../types';
import { Messages } from '../messages';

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

async function handleCreate(interaction: ChatInputCommandInteraction) {
    const success = game.createLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.LobbyExists, ephemeral: true });
        return;
    }
    await interaction.reply(Messages.Success.LobbyCreated(interaction.user.id));
}

async function handleJoin(interaction: ChatInputCommandInteraction) {
    const state = game.getState();
    if (state.currentState !== GameState.LOBBY) {
        await interaction.reply({ content: Messages.Errors.NotInLobby, ephemeral: true });
        return;
    }

    const isAlreadyInLobby = state.players.has(interaction.user.id);
    if (isAlreadyInLobby) {
        await interaction.reply({ content: Messages.Errors.AlreadyJoined, ephemeral: true });
        return;
    }

    const success = game.joinLobby(interaction.user.id, interaction.user.username);
    if (success) {
        const player = state.players.get(interaction.user.id)!;
        await interaction.reply(Messages.Success.Joined(interaction.user.id, player.score, state.players.size));
    } else {
        await interaction.reply({ content: Messages.Errors.CannotJoin, ephemeral: true });
    }
}

async function handleLeave(interaction: ChatInputCommandInteraction) {
    const success = game.leaveLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.CannotLeave, ephemeral: true });
        return;
    }
    await interaction.reply(Messages.Success.Left(interaction.user.id));
}

async function handleEnd(interaction: ChatInputCommandInteraction) {
    const success = game.endLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.CannotEnd, ephemeral: true });
        return;
    }
    await interaction.reply(Messages.Success.LobbyEnded);
}

async function handleHistory(interaction: ChatInputCommandInteraction) {
    const state = game.getState();
    if (state.currentState === GameState.NO_STATE) {
        await interaction.reply({ content: Messages.Errors.NoHistory, ephemeral: true });
        return;
    }

    if (state.history.length === 0) {
        await interaction.reply(Messages.Errors.EmptyHistory);
        return;
    }

    const embed = new EmbedBuilder().setTitle('Insider Game History').setColor('Blurple');

    state.history.forEach((entry, index) => {
        const master = entry.players.find((p) => p.role === PlayerRole.MASTER);
        const insider = entry.players.find((p) => p.role === PlayerRole.INSIDER);

        embed.addFields({
            name: `Game ${index + 1}`,
            value:
                `Word: **${entry.word || 'N/A'}** (${entry.isCorrect ? 'Correct ✅' : 'Incorrect ❌'})\n` +
                `Master: ${master?.name || 'Unknown'}\n` +
                `Insider: ${insider?.name || 'Unknown'}\n` +
                `Winner: **${entry.winner === 'MASTER_AND_COMMON' ? 'Master + Commons' : 'Insider'}**`,
        });
    });

    await interaction.reply({ embeds: [embed] });
}

async function handleStart(interaction: ChatInputCommandInteraction) {
    const state = game.getState();

    if (interaction.user.id !== state.hostId) {
        await interaction.reply({ content: Messages.Errors.NotHostStart, ephemeral: true });
        return;
    }

    const res = game.startGame();
    if (!res.success) {
        await interaction.reply({ content: res.reason || Messages.Errors.Generic, ephemeral: true });
        return;
    }

    await interaction.reply(Messages.Success.GameStarted(res.masterId!));
}

async function handleWord(interaction: ChatInputCommandInteraction) {
    const word = interaction.options.getString('word', true);

    const success = game.addWord(word, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.NotMasterWord, ephemeral: true });
        return;
    }

    // Public message
    if (interaction.channel && 'send' in interaction.channel) {
        await interaction.channel.send(Messages.Success.WordSetPublic);
    }

    // Ephemeral reply to Master
    await interaction.reply({ content: Messages.Success.WordSetPrivate(word), ephemeral: true });
}

async function handleCheck(interaction: ChatInputCommandInteraction) {
    const res = game.checkRole(interaction.user.id);
    if (!res.success) {
        await interaction.reply({ content: Messages.Errors.CannotCheckRole, ephemeral: true });
        return;
    }

    let message = '';
    if (res.role === PlayerRole.MASTER) {
        message = Messages.Success.RoleMaster(res.word);
    } else if (res.role === PlayerRole.INSIDER) {
        message = Messages.Success.RoleInsider;
    } else {
        message = Messages.Success.RoleCommon(res.word);
    }

    await interaction.reply({ content: message, ephemeral: true });

    if (res.allChecked) {
        if (interaction.channel && 'send' in interaction.channel) {
            await interaction.channel.send(Messages.Success.AllChecked);
        }
    }
}

async function handleTimer(interaction: ChatInputCommandInteraction) {
    const seconds = interaction.options.getInteger('seconds', true);
    const state = game.getState();

    if (state.currentState !== GameState.QA) {
        await interaction.reply({ content: Messages.Errors.NotQATimer, ephemeral: true });
        return;
    }

    const player = state.players.get(interaction.user.id);
    if (!player || player.role !== PlayerRole.MASTER) {
        await interaction.reply({ content: Messages.Errors.NotMasterTimer, ephemeral: true });
        return;
    }

    await interaction.reply(Messages.Success.TimerStarted(seconds));

    setTimeout(() => {
        if (interaction.channel && 'send' in interaction.channel) {
            interaction.channel.send(Messages.Success.TimerEnded);
        }
    }, seconds * 1000);
}

async function handleCorrect(interaction: ChatInputCommandInteraction) {
    const success = game.endQA(true, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.NotMasterQA, ephemeral: true });
        return;
    }

    await interaction.reply(Messages.Success.WordGuessed);
}

async function handleLose(interaction: ChatInputCommandInteraction) {
    const success = game.endQA(false, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.NotMasterQA, ephemeral: true });
        return;
    }

    const state = game.getState(); // Fresh state references
    await interaction.reply(Messages.Success.WordFailed);
}

async function handleVote(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser('target', true);

    const res = game.vote(interaction.user.id, target.id);
    if (!res.success) {
        await interaction.reply({ content: Messages.Errors.CannotVote(res.reason), ephemeral: true });
        return;
    }

    await interaction.reply(Messages.Success.VoteCast(interaction.user.id, target.id));

    if (res.finished) {
        if (interaction.channel && 'send' in interaction.channel) {
            if (res.tie) {
                const mentions = res.tiedPlayers?.map((id) => userMention(id)).join(', ');
                await interaction.channel.send(Messages.Success.VoteTie(mentions!));
            } else {
                const winnerText = res.winner === 'MASTER_AND_COMMON' ? 'Master and Commons WIN!' : 'Insider WINS!';
                await interaction.channel.send(Messages.Success.VoteWin(winnerText));
            }
        }
    }
}
