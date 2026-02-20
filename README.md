# 🍑 Peachbot

A feature-rich Discord bot built with **Discord.js**, **TypeScript**, and **Vertical-Slice Architecture**.
Peachbot currently hosts the **Insider Board Game** entirely within Discord, and is built to easily scale to support additional games, idol event trackers, and more!

## ✨ Features

### 🕵️‍♂️ Insider Game

Play the popular "Insider" party game directly in your server utilizing Discord's native Slash Commands.

- **Built-in State Machine**: Flawless game state transitions ensuring people can't vote early or skip phases.
- **Role Generation**: Automatically shuffles and secretly DMs players their role (Master, Insider, or Common).
- **Voting System**: Includes built-in voting and complex multi-player Tie-Breaker mechanics.

> 📖 **[Read the full Insider Game Rules & Command List Here](./src/features/game/insider/README.md)**

---

## 🏗️ Architecture

This project strictly adheres to **Vertical-Slice Architecture**. Rather than separating code horizontally by technical concern (e.g. all `commands` in one folder, all `events` in another), code is isolated vertically by _Feature_.

```text
peachbot/
├── src/
│   ├── features/
│   │   ├── game/
│   │   │   └── insider/        # Complete Insider Game Slice
│   │   │       ├── commands/   # Slash commands for Insider
│   │   │       ├── tests/      # Isolated unit tests
│   │   │       ├── logic.ts    # Game state machine
│   │   │       └── types.ts    # Game-specific schemas
│   │   │
│   │   └── core/               # Bot Plumbing Slice
│   │       ├── events/         # Global events (ready, interactionCreate)
│   │       └── registry.ts     # Command & Event dynamic loader
│   │
│   ├── shared/                 # Global Shared Utilities
│   │   └── types/
│   │       └── types.ts        # Global Discord interfaces
│   │
│   ├── index.ts                # Main application entry point
│   └── deploy-commands.ts      # Discord slash command registrar
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v16.9.0 or higher)
- A Discord Bot Token and Client ID from the [Discord Developer Portal](https://discord.com/developers/applications).

### 1. Installation

Clone the repository and install the dependencies:

```bash
git clone https://github.com/your-username/peachbot.git
cd peachbot
npm install
```

### 2. Environment Configuration

Create a `.env` file in the root directory and add your credentials:

```env
# Your secret bot token
DISCORD_TOKEN=your_bot_token_here

# Your bot's Client ID (Application ID)
CLIENT_ID=your_client_id_here

# (Optional) A specific server ID to deploy commands to instantly during testing
GUILD_ID=your_test_server_id_here
```

### 3. Deploy Commands

Before you can use the bot, you must tell Discord what slash commands it has. Run the deploy script:

```bash
npm run deploy
```

### 4. Run the Bot

**Development Mode:** (Runs directly via TypeScript using `tsx`)

```bash
npm run dev
```

**Production Mode:** (Compiles TS to JS with path overrides, then runs node)

```bash
npm run build
npm start
```

---

## 🧪 Testing

This project uses **Vitest** for robust, lightning-fast unit testing of the isolated core logic state machines.

To run the test suite:

```bash
npm run test
```

To run tests and generate a V8 coverage report:

```bash
npm run test:coverage
```

## 🛠️ Code Quality

Format and lint the codebase:

```bash
npm run format
npm run lint
```
