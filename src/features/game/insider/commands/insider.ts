import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, userMention, TextChannel } from 'discord.js';
import { Command } from '../../../../shared/types/types';
import { InsiderGameManager } from '../logic';
import { GameState, PlayerRole } from '../types';

const game = InsiderGameManager.getInstance();

const REQUIRED_STATE: Record<string, GameState[]> = {
            'join': [GameState.LOBBY],
            'leave': [GameState.LOBBY],
            'end': [GameState.LOBBY],
            // 'start' is only used to begin the game from the lobby
            'start': [GameState.LOBBY],
            'word': [GameState.ADD_WORD],
            'check': [GameState.CHECK_ROLE],
            'timer': [GameState.QA],
            'correct': [GameState.QA],
            'lose': [GameState.QA],
            'vote': [GameState.VOTE]
        };

export const command: Command = {
    data: new SlashCommandBuilder()
        .setName('insider')
        .setDescription('Play the Insider board game')
        // 1. Create Lobby
        .addSubcommand(subcmd => 
            subcmd.setName('create').setDescription('Create a new Insider game lobby')
        )
        // 2. Join
        .addSubcommand(subcmd => 
            subcmd.setName('join').setDescription('Join the current Insider game lobby')
        )
        // 2.A. Leave
        .addSubcommand(subcmd => 
            subcmd.setName('leave').setDescription('Leave the current Insider game lobby')
        )
        // 2.B. End
        .addSubcommand(subcmd => 
            subcmd.setName('end').setDescription('Host ends and deletes the Insider game lobby')
        )
        // 3. History
        .addSubcommand(subcmd => 
            subcmd.setName('history').setDescription('View the game history of this lobby')
        )
        // 4. Start (Contextual)
        .addSubcommand(subcmd => 
            subcmd.setName('start').setDescription('Host starts the game OR Master starts the QA phase')
        )
        // 5. Assign Word
        .addSubcommand(subcmd => 
            subcmd.setName('word')
                .setDescription('Master sets the secret word (Private)')
                .addStringOption(opt => opt.setName('word').setDescription('The secret word').setRequired(true))
        )
        // 6. Check Role
        .addSubcommand(subcmd => 
            subcmd.setName('check').setDescription('Check your role for this round (Private)')
        )
        // 7. Timer
        .addSubcommand(subcmd => 
            subcmd.setName('timer')
                .setDescription('Start a countdown timer')
                .addIntegerOption(opt => opt.setName('seconds').setDescription('Seconds to countdown').setRequired(true))
        )
        // 8. Correct
        .addSubcommand(subcmd => 
            subcmd.setName('correct').setDescription('Master marks the word as guessed correctly')
        )
        // 9. Lose
        .addSubcommand(subcmd => 
            subcmd.setName('lose').setDescription('Master marks the round as lost (out of time)')
        )
        // 10. Vote
        .addSubcommand(subcmd => 
            subcmd.setName('vote')
                .setDescription('Vote for who you think the Insider is')
                .addUserOption(opt => opt.setName('target').setDescription('The suspected player').setRequired(true))
        ),

    async execute(interaction: ChatInputCommandInteraction) {
        const subCmd = interaction.options.getSubcommand();
        const state = game.getState();

        const allowedStates = REQUIRED_STATE[subCmd];
        if (allowedStates && !allowedStates.includes(state.currentState)) {
            await interaction.reply({ 
                content: `⚠️ You cannot use \`/insider ${subCmd}\` right now.\nThe game is currently in the **${state.currentState}** phase.`, 
                ephemeral: true 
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
            await interaction.reply({ content: 'An error occurred running this game command.', ephemeral: true });
        }
    }
};

async function handleCreate(interaction: ChatInputCommandInteraction) {
    const success = game.createLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: 'A lobby already exists! Use `/insider join` to join it.', ephemeral: true });
        return;
    }
    await interaction.reply(`🎮 **Insider Game Lobby Created!**\nHost: ${userMention(interaction.user.id)}\n\nAnyone can use \`/insider join\` to join the game.`);
}

async function handleJoin(interaction: ChatInputCommandInteraction) {
    const state = game.getState();
    if (state.currentState !== GameState.LOBBY) {
        await interaction.reply({ content: 'Game is not in lobby state!', ephemeral: true });
        return;
    }

    const isAlreadyInLobby = state.players.has(interaction.user.id);
    if (isAlreadyInLobby) {
        await interaction.reply({ content: 'You are already in this lobby!', ephemeral: true });
        return;
    }

    const success = game.joinLobby(interaction.user.id, interaction.user.username);
    if (success) {
        const player = state.players.get(interaction.user.id)!;
        await interaction.reply(`${userMention(interaction.user.id)} joined the game! Score: ${player.score}\nTotal players: **${state.players.size}**`);
    } else {
        await interaction.reply({ content: 'Could not join (game is not in lobby).', ephemeral: true });
    }
}

async function handleLeave(interaction: ChatInputCommandInteraction) {
    const success = game.leaveLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: 'Could not leave (must be in lobby, or you are the host). Host can use `/insider end`.', ephemeral: true });
        return;
    }
    await interaction.reply(`${userMention(interaction.user.id)} has left the lobby.`);
}

async function handleEnd(interaction: ChatInputCommandInteraction) {
    const success = game.endLobby(interaction.user.id);
    if (!success) {
        await interaction.reply({ content: 'Could not end the lobby (must be in lobby, and you must be the host).', ephemeral: true });
        return;
    }
    await interaction.reply(`🛑 **The lobby has been ended and cleared.**`);
}

async function handleHistory(interaction: ChatInputCommandInteraction) {
    const state = game.getState();
    if (state.currentState === GameState.NO_STATE) {
        await interaction.reply({ content: 'No active lobby.', ephemeral: true });
        return;
    }

    if (state.history.length === 0) {
        await interaction.reply('No history for this lobby yet.');
        return;
    }

    const embed = new EmbedBuilder()
        .setTitle('Insider Game History')
        .setColor('Blurple');

    state.history.forEach((entry, index) => {
        const master = entry.players.find(p => p.role === PlayerRole.MASTER);
        const insider = entry.players.find(p => p.role === PlayerRole.INSIDER);
        
        embed.addFields({
            name: `Game ${index + 1}`,
            value: `Word: **${entry.word || 'N/A'}** (${entry.isCorrect ? 'Correct ✅' : 'Incorrect ❌'})\n` +
                   `Master: ${master?.name || 'Unknown'}\n` +
                   `Insider: ${insider?.name || 'Unknown'}\n` +
                   `Winner: **${entry.winner === 'MASTER_AND_COMMON' ? 'Master + Commons' : 'Insider'}**`
        });
    });

    await interaction.reply({ embeds: [embed] });
}

async function handleStart(interaction: ChatInputCommandInteraction) {
    const state = game.getState();

    if (interaction.user.id !== state.hostId) {
        await interaction.reply({ content: 'Only the host can start the game.', ephemeral: true });
        return;
    }

    const res = game.startGame();
    if (!res.success) {
        await interaction.reply({ content: res.reason || 'Failed to start.', ephemeral: true });
        return;
    }

    await interaction.reply(`🎲 **Game Started!**\n\nThe Master is ${userMention(res.masterId!)}!\n\nMaster: Use \`/insider word [word]\` to set the secret word (this command is private).`);
}

async function handleWord(interaction: ChatInputCommandInteraction) {
    const word = interaction.options.getString('word', true);
    
    // Command shouldn't be visible to others. Since it's an option on a standard command, 
    // it's tricky to hide the invocation if people don't use it right, but Discord natively 
    // hides slash command inputs unless the bot replies publicly. We reply ephemerally!
    
    const success = game.addWord(word, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: 'You can only set the word as Master during the ADD WORD phase.', ephemeral: true });
        return;
    }

    // Public message
    if (interaction.channel && 'send' in interaction.channel) {
        await interaction.channel.send(`🤫 The Master has set the word! Everyone please use \`/insider check\` to view your roles privately.`);
    }
    
    // Ephemeral reply to Master
    await interaction.reply({ content: `Word set to **${word}**.`, ephemeral: true });
}

async function handleCheck(interaction: ChatInputCommandInteraction) {
    const res = game.checkRole(interaction.user.id);
    if (!res.success) {
        await interaction.reply({ content: 'Cannot check role right now, or you are not in the game.', ephemeral: true });
        return;
    }

    let message = '';
    if (res.role === PlayerRole.MASTER) {
        message = `You are the **MASTER**! The word is **${res.word}**. Answer questions with Yes/No/Don't know.`;
    } else if (res.role === PlayerRole.INSIDER) {
        message = `You are the **INSIDER** 🕵️‍♂️! Lead the commons to the correct word secretly!`;
    } else {
        message = `You are **COMMON**. The word is **${res.word}**. Ask the Master questions to guess it!`;
    }

    await interaction.reply({ content: message, ephemeral: true });

    if (res.allChecked) {
        if (interaction.channel && 'send' in interaction.channel) {
            await interaction.channel.send(`✅ Everyone has checked their role!\n\n⏳ **QA Phase Started!**\n\nAsk yes/no questions to the Master! Master can use \`/insider timer\` to start a countdown.\n\nMaster, when finished, use \`/insider correct\` or \`/insider lose\`.`);
        }
    }
}

async function handleTimer(interaction: ChatInputCommandInteraction) {
    const seconds = interaction.options.getInteger('seconds', true);
    const state = game.getState();

    if (state.currentState !== GameState.QA) {
        await interaction.reply({ content: 'Can only use timer during Q&A phase.', ephemeral: true });
        return;
    }

    const player = state.players.get(interaction.user.id);
    if (!player || player.role !== PlayerRole.MASTER) {
        await interaction.reply({ content: 'Only the master can set the timer.', ephemeral: true });
        return;
    }

    await interaction.reply(`⏱️ Timer started for **${seconds}** seconds!`);
    
    setTimeout(() => {
        if (interaction.channel && 'send' in interaction.channel) {
            interaction.channel.send(`⏰ **Time's up!** Master, please dictate the result using \`/insider correct\` or \`/insider lose\`.`);
        }
    }, seconds * 1000);
}

async function handleCorrect(interaction: ChatInputCommandInteraction) {
    const success = game.endQA(true, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: 'Cannot do this right now. Are you the Master in QA phase?', ephemeral: true });
        return;
    }

    await interaction.reply(`🎉 **The word was guessed correctly!**\n\nNow entering the **VOTE** phase.\nDiscuss, then vote using \`/insider vote @player\`. Everyone (even Insider) should vote! Tag a suspected player.`);
}

async function handleLose(interaction: ChatInputCommandInteraction) {
    const success = game.endQA(false, interaction.user.id);
    if (!success) {
        await interaction.reply({ content: 'Cannot do this right now. Are you the Master in QA phase?', ephemeral: true });
        return;
    }

    const state = game.getState(); // Fresh state references
    await interaction.reply(`❌ **Failed to guess!** The word was not guessed in time. Everyone loses.\n\nReturning to Lobby...`);
}

async function handleVote(interaction: ChatInputCommandInteraction) {
    const target = interaction.options.getUser('target', true);
    
    const res = game.vote(interaction.user.id, target.id);
    if (!res.success) {
        await interaction.reply({ content: res.reason || 'Cannot vote right now or invalid target.', ephemeral: true });
        return;
    }

    await interaction.reply(`🗳️ ${userMention(interaction.user.id)} cast their vote for ${userMention(target.id)}!`);

    if (res.finished) {
        if (interaction.channel && 'send' in interaction.channel) {
            if (res.tie) {
                const mentions = res.tiedPlayers?.map(id => userMention(id)).join(', ');
                await interaction.channel.send(`⚖️ **It's a TIE!**\n\nVoters, please use \`/insider vote @player\` again. You may ONLY vote between: ${mentions}`);
            } else {
                const winnerText = res.winner === 'MASTER_AND_COMMON' ? 'Master and Commons WIN!' : 'Insider WINS!';
                await interaction.channel.send(`🏆 **Voting Complete!**\n\n${winnerText}\n\nThe game history has been upated and we have returned to the Lobby. Use \`/insider history\` to see stats, or host can \`/insider start\` a new round.`);
            }
        }
    }
}
