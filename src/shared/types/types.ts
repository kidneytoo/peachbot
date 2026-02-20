import {
    Client,
    Collection,
    ChatInputCommandInteraction,
    SlashCommandBuilder,
    SlashCommandSubcommandsOnlyBuilder,
    SlashCommandOptionsOnlyBuilder
} from 'discord.js';

export interface Command {
    data: Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'> | SlashCommandSubcommandsOnlyBuilder | SlashCommandOptionsOnlyBuilder;
    execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export interface Event<T extends keyof import('discord.js').ClientEvents = any> {
    name: T;
    once?: boolean;
    execute: (...args: import('discord.js').ClientEvents[T]) => Promise<void> | void;
}

// Extending Client to hold commands
declare module 'discord.js' {
    export interface Client {
        commands: Collection<string, Command>;
    }
}
