# You Will Spill

**A milk-holding game with an ulterior motive.** Built for the Presage SmartSpectra SDK Challenge: Round Two.

Puff out your cheeks as if they were full of milk, six seconds at a time. Absurd things happen. Laugh, and you spill.
Then the lights go out, and a detective explains why you are really here.

> Imaginary milk only. Real milk and laughing is a choking hazard.

## Run it

You need Windows x64, macOS on Apple Silicon or Linux, [Node.js](https://nodejs.org/) 20 or newer, a webcam, and a free API key from [physiology.presagetech.com](https://physiology.presagetech.com/).

```
npm install
npm start
```

Paste the key on the first screen. It is never written to the project. If you tick "Remember", it is stored outside the project folder, encrypted by the operating system.

| Command | What it does |
|---|---|
| `npm start` | The game, live from your camera |
| `npm run demo` | The same game on **simulated** signals: no camera, no key. The reaction is planted, so the detective is right on purpose |
| `npm run lab` | The signal test bench used while designing the game (Japanese) |
| `npm test` | Tests for the signal analysis |

For a readable signal: light on your face from the front, chest in view, lean back, keep your head still. Press **S** to show the live signals.

## The jokes

Every joke is a random sentence: when, where, who, did what (`src/chaos.js`). The words arrive one at a time and the punchline is acted out by assembling a background, a character, a prop and a movement on the spot. That gives 7,920 combinations, each with its own picture, with no waiting and no network. No part repeats within a game.

## How it uses SmartSpectra

| Signal | Used for |
|---|---|
| Facial expression (happy) | Deciding that you laughed, even with puffed cheeks |
| Breathing trace | The detective's main clue |
| Pulse waveform with its confidence | Beat-to-beat timing, the second clue. Left out when confidence is low |
| Validation status | "One suspect at a time, please" |

Five ordinary pictures fill the rests between the jokes, twice each. You secretly "stole" one of them. For each picture the game compares your heartbeat spacing before and after it, and how much your chest moved, with the other four pictures of the same round. The one that keeps standing apart in the same direction is the accusation. This is the idea behind the concealed information test, played for laughs.

A picture seen while you are laughing is thrown out. Gaps in the signal are never filled in. If there is not enough to go on, the detective says so.

## Consent and data

- The camera starts only after the consent screen, which says that everything measured will be shown at the end.
- The game does not show, record or upload video. SDK telemetry is turned off. The SDK does need a network connection to check the key.
- Numbers stay in memory and disappear when you quit, unless you press "Save my numbers", which writes them to `data/` on your computer.
- It is a joke with real signals. It is not a medical device and not a lie detector.

## Made with

Presage SmartSpectra SDK, Electron. Pictures generated with OpenAI Codex image generation from the author's own avatar and prompts (see `art/prompts`). Code written with Claude. The sound effects are synthesised in `src/sound.js`.
