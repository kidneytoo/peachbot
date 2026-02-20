# 🕵️‍♂️ Insider Board Game

A complete, automated Discord adaptation of the popular "Insider" party game.

## 📝 Rules Overview

The game consists of three roles:

1. **Master (1 Player)**: Knows the secret word. Answers all Q&A questions with Yes/No/Don't Know.
2. **Insider (1 Player)**: Secretly knows the word. Trying to steer the Commoners towards guessing it before time runs out, without being too obvious.
3. **Commoners (Everyone Else)**: Do not know the word. Must guess the word within the time limit, and then deduce who the Insider is.

## 🛠️ Slash Commands

Use the `/insider` root command followed by these subcommands to play:

| Command                    | Description                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `/insider create`          | Starts a new lobby in the current channel.                                              |
| `/insider join`            | Joins an open lobby.                                                                    |
| `/insider leave`           | Leaves an open lobby.                                                                   |
| `/insider start`           | The Host starts the game. This randomly assigns roles to everyone.                      |
| `/insider word <word>`     | The Master secretly sets the word for the game.                                         |
| `/insider check`           | All players must use this to privately check their assigned role via ephemeral message. |
| `/insider timer <minutes>` | Starts an on-screen visual countdown for the Q&A phase.                                 |
| `/insider correct`         | The Master uses this when someone correctly guesses the secret word.                    |
| `/insider lose`            | The Master uses this if the timer runs out before the word is guessed.                  |
| `/insider vote <target>`   | Vote for who you think the Insider is (used after the word is guessed).                 |
| `/insider end`             | The Host forces the lobby to close entirely.                                            |
| `/insider history`         | View past game results in this server.                                                  |
