import { ChatInputCommandInteraction, userMention, EmbedBuilder } from 'discord.js';
import { InsiderGameManager } from './logic';
import { GameState, PlayerRole } from './types';
import { Messages } from './messages';

const game = InsiderGameManager.getInstance();

export async function handleCreate(interaction: ChatInputCommandInteraction) {
    const success = game.createLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.LobbyExists, ephemeral: true });
        return;
    }
    await interaction.reply(Messages.Success.LobbyCreated(interaction.user.id));
}

export async function handleJoin(interaction: ChatInputCommandInteraction) {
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

export async function handleLeave(interaction: ChatInputCommandInteraction) {
    const success = game.leaveLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.CannotLeave, ephemeral: true });
        return;
    }
    await interaction.reply(Messages.Success.Left(interaction.user.id));
}

export async function handleEnd(interaction: ChatInputCommandInteraction) {
    const success = game.endLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.CannotEnd, ephemeral: true });
        return;
    }
    await interaction.reply(Messages.Success.LobbyEnded);
}

export async function handleHistory(interaction: ChatInputCommandInteraction) {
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

export async function handleStart(interaction: ChatInputCommandInteraction) {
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

export async function handleWord(interaction: ChatInputCommandInteraction) {
    const word = interaction.options.getString('word', true);

    const success = game.addWord(word, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.NotMasterWord, ephemeral: true });
        return;
    }

    if (interaction.channel && 'send' in interaction.channel) {
        await interaction.channel.send(Messages.Success.WordSetPublic);
    }

    await interaction.reply({ content: Messages.Success.WordSetPrivate(word), ephemeral: true });
}

export async function handleCheck(interaction: ChatInputCommandInteraction) {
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

export async function handleTimer(interaction: ChatInputCommandInteraction) {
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

export async function handleCorrect(interaction: ChatInputCommandInteraction) {
    const success = game.endQA(true, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.NotMasterQA, ephemeral: true });
        return;
    }

    await interaction.reply(Messages.Success.WordGuessed);
}

export async function handleLose(interaction: ChatInputCommandInteraction) {
    const success = game.endQA(false, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: Messages.Errors.NotMasterQA, ephemeral: true });
        return;
    }

    await interaction.reply(Messages.Success.WordFailed);
}

export async function handleVote(interaction: ChatInputCommandInteraction) {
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
                const mentions = res.tiedPlayers?.map((id: string) => userMention(id)).join(', ');
                await interaction.channel.send(Messages.Success.VoteTie(mentions!));
            } else {
                const winnerText = res.winner === 'MASTER_AND_COMMON' ? 'Master and Commons WIN!' : 'Insider WINS!';
                await interaction.channel.send(Messages.Success.VoteWin(winnerText));
            }
        }
    }
}
