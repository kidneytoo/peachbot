import { Events, Client } from 'discord.js';
import { Event } from '../../../shared/types/types';

export const event: Event<Events.ClientReady> = {
    name: Events.ClientReady,
    once: true,
    execute(client: Client) {
        console.log(`[Core] Ready! Logged in as ${client.user?.tag}`);
    },
};
