import { REST, Routes } from 'discord.js';
import { config } from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

// Load environment variables
config();

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID; // Optional: Only for testing commands faster in a specific server

if (!token || !clientId) {
    console.error('Missing DISCORD_TOKEN or CLIENT_ID in .env');
    process.exit(1);
}

function getFilesRecursively(dir: string, fileList: string[] = []) {
    if (!fs.existsSync(dir)) return fileList;
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            getFilesRecursively(filePath, fileList);
        } else {
            fileList.push(filePath);
        }
    }
    return fileList;
}

const commands: any[] = [];
const featuresPath = path.join(__dirname, 'features');

const allFiles = getFilesRecursively(featuresPath).filter(f => f.endsWith('.ts') || f.endsWith('.js'));

for (const filePath of allFiles) {
    if (filePath.includes(`${path.sep}commands${path.sep}`)) {
        const commandModule = require(filePath);
        const command = commandModule.default || commandModule.command;

        if (command && 'data' in command && 'execute' in command) {
            commands.push(command.data.toJSON());
            console.log(`[Deploy] Found command: ${command.data.name}`);
        } else {
            console.log(`[Deploy] [WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`);
        }
    }
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
    try {
        console.log(`Started refreshing ${commands.length} application (/) commands.`);

        let data: any;

        // If a guild ID is provided, scope to that guild for instant updates during dev
        if (guildId) {
            data = await rest.put(
                Routes.applicationGuildCommands(clientId, guildId),
                { body: commands },
            );
            console.log(`Successfully reloaded ${data.length} guild application (/) commands for guild ${guildId}.`);
        } else {
            data = await rest.put(
                Routes.applicationCommands(clientId),
                { body: commands },
            );
            console.log(`Successfully reloaded ${data.length} global application (/) commands.`);
        }
    } catch (error) {
        console.error(error);
    }
})();
