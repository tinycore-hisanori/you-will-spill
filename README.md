# You Will Spill

**A milk-holding game with an ulterior motive.** Built for the Presage SmartSpectra SDK Challenge: Round Two.

It looks like a try-not-to-laugh game: puff out your cheeks, hold your breath as if your mouth were full of milk, and do not laugh. Then the lights go out, and a detective explains what the milk was really for.

**The milk is a noise filter.** A camera sees your pulse as a tiny change, and your breathing moves everything around it. Hold your breath and the breathing goes away, so the heartbeat is what is left. Nobody likes being told to hold still and stop breathing for a measurement. Everybody will do it for milk.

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

For a readable signal: light on your face from the front, chest in view, lean back, keep your head still. Breathe whenever you need to. Press **S** to show the live signals. The game opens in full screen: **F11** switches it, **Esc** leaves it.

## How it uses SmartSpectra

| Signal | Used for |
|---|---|
| Pulse waveform with its confidence | The detective's main clue: the time between heartbeats while the breath is held |
| Breathing trace | Checking that you really held your breath, and a small vote in the accusation |
| Facial expression (happy) | Deciding that you laughed, even with puffed cheeks |
| Validation status | "One suspect at a time, please" |

You secretly "steal" one of five things. Ten times you fill your cheeks for about seven seconds, and in the middle of each quiet window one of the five things turns up in a joke. For each window the game compares the spacing of your heartbeats before and after the thing appeared, then compares the five things with each other. The one that stands apart is the accusation, whether the heart sped up or slowed down. This borrows from the concealed information test, played for laughs.

At the end the game shows whether the milk worked on you: pulse confidence with your cheeks full against the rests. In the first test on the author it went from 26 to 46 on average over three held breaths (`npm run lab`).

**Did you really hold it?** `src/breathhold.js` follows a recipe the author used as a graduate student: take out the wander of the baseline, full-wave rectify, take the envelope, and look at its peak. In the lab an IIR filter removed the very low frequencies of the baseline and the breath was held for about 30 seconds. Seven seconds is too short for that filter to settle, so here the average of each stretch is its baseline. The peak is compared with your ordinary breathing before the first joke. On the one real recording made so far it told three held breaths from three normal stretches; adding the envelope widened the closest gap from 1.2 to 1.8 times. In this game it catches people who sneak some air. It is not a health check.

**Your heart, before and after.** The evidence page draws the pulse waveform from the moment the accused thing appeared, twice: as SmartSpectra delivered it, and after an IIR high-pass filter at 0.7 Hz has taken out the slow wander (`src/filters.js`, run forwards and backwards so the beats do not shift).

**The paradox:** a laugh shakes the signal, so windows with a laugh in them are thrown out. The best evidence comes from the worst jokes. Whoever obeys the rules and keeps a straight face gets caught; whoever laughs at everything commits the perfect crime. Gaps in the signal are never filled in. If there is not enough to go on, the detective says so. Expect him to be wrong often: a few heartbeats per picture is very little evidence, and the game is built so that a wrong accusation is a good ending too.

## The jokes

Every joke is a random sentence: when, where, who, did what (`src/chaos.js`). The words arrive one at a time and the punchline is acted out by assembling a background, a character, one of the five things and a movement on the spot. That gives 36,000 combinations, each with its own picture, with no waiting and no network.

## Consent and data

- The camera starts only after the consent screen, which says that everything measured will be shown at the end.
- The game does not show, record or upload video. SDK telemetry is turned off. The SDK does need a network connection to check the key.
- Numbers stay in memory and disappear when you quit, unless you press "Save my numbers", which writes them to `data/` on your computer.
- It is a joke with real signals. It is not a medical device and not a lie detector.

## Made with

Presage SmartSpectra SDK, Electron. Pictures generated with OpenAI Codex image generation from the author's own avatar and prompts (see `art/prompts`). Code written with Claude. The sound effects are synthesised in `src/sound.js`.
