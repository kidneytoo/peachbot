import { Client, GatewayIntentBits } from 'discord.js';
import { config } from 'dotenv';
import { loadFeatures } from '@/features/core/registry';

// Load environment variables
config();

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        // Add more intents here if needed, e.g. for message content or members
    ],
});

async function main() {
    try {
        console.log('🔄 Loading features and registering commands/events...');
        await loadFeatures(client);

        console.log('🚀 Connecting to Discord...');
        await client.login(process.env.DISCORD_TOKEN);
    } catch (error) {
        console.error('❌ Error during startup:', error);
    }
}

main();
