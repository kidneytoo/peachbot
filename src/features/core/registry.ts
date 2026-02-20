import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client, Collection } from 'discord.js';
import { Command, Event } from '../../shared/types/types';

function getFilesRecursively(dir: string, fileList: string[] = []) {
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

export async function loadFeatures(client: Client) {
    client.commands = new Collection<string, Command>();

    const featuresPath = path.join(__dirname, '..', '..', 'features');
    if (!fs.existsSync(featuresPath)) {
        return;
    }

    const allFiles = getFilesRecursively(featuresPath).filter(f => f.endsWith('.ts') || f.endsWith('.js'));

    for (const filePath of allFiles) {
        // Convert strict Windows absolute path (C:\...) to file:///C:/... for ESM dynamic imports
        const fileUrl = pathToFileURL(filePath).href;

        if (filePath.includes(`${path.sep}commands${path.sep}`)) {
            const commandModule = await import(fileUrl);
            const command: Command = commandModule.default || commandModule.command;

            if (command && 'data' in command && 'execute' in command) {
                client.commands.set(command.data.name, command);
                console.log(`[Registry] Loaded command: ${command.data.name}`);
            } else {
                console.warn(`[Registry] WARNING: The command at ${filePath} is missing a required "data" or "execute" property.`);
            }
        } else if (filePath.includes(`${path.sep}events${path.sep}`)) {
            const eventModule = await import(fileUrl);
            const event: Event = eventModule.default || eventModule.event;

            if (event && event.name && event.execute) {
                if (event.once) {
                    client.once(event.name, (...args) => event.execute(...args));
                } else {
                    client.on(event.name, (...args) => event.execute(...args));
                }
                console.log(`[Registry] Loaded event: ${event.name}`);
            } else {
                console.warn(`[Registry] WARNING: The event at ${filePath} is missing a required "name" or "execute" property.`);
            }
        }
    }
}
