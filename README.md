# Lantern Cove

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/xieerbtanm-ship-it/lantern-cove-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/xieerbtanm-ship-it/lantern-cove-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

One day of fishing from a lantern-lit dock. Twenty casts from dawn to night,
three spots with different fish, and light that keeps changing what bites.
Land a cast in the sweet ring, read the nibbles, strike on the plunge, then
play the fish — hold to reel, ease off when it runs, and never let the
tension needle touch the red. Every catch goes in the log with its weight
and worth; coins buy a better rod, bait and line for the next cast.

## How to play

- **Cast:** hold `SPACE` or the mouse to charge the power meter, release to
  let fly. The ★ band lands in the spot's sweet ring for rarer fish.
- **Spots:** `1` Dock Shallows, `2` Reed Bed, `3` Deep Channel (or click).
  Each holds different species, and dawn / midday / dusk / night reshuffle
  the odds — the Lantern Koi only rises at dusk, the Moon Eel after dark.
- **Strike:** nibbles tease with "…"; striking then scares the fish. Wait
  for the bobber to plunge and the red `!`, then press `SPACE` / click fast.
- **Reel:** hold to win line, release to bleed tension. A running fish
  loads the line hard — mashing snaps it, and slack line shakes the hook.
- **Log & shop:** `L` / `B` shows the day's catch and its worth, and sells
  rod (reach + steady power), bait (bite rate + hook window) and line
  (tension tolerance) upgrades.
- **Wait:** `T` skips to the next light at the cost of the casts in between.
  `M` mutes, `R` starts a new day (gear and coins carry over).

Eight species — Glass Minnow to the Old Lantern Catfish — each drawn as
itself, with weight, length, rarity stars and a coin value that grows with
the fish. The day ends with a summary of what the catch was worth.

## Run it

Static files, no build step, no network requests, no external assets — all
art is canvas-drawn and all sound is synthesised with WebAudio.

```sh
node serve.ts        # then open http://localhost:8080
```

Hand-in check (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and canvas.
- `game/src/main.js` — game state, input, the cast → bite → fight loop.
- `game/src/cove.js` — painting the cove: sky by phase, water, dock,
  lanterns, angler, line and bobber.
- `game/src/species.js` — the eight fish, spot/phase odds, fish portraits.
- `game/src/mechanics.js` — gear tiers, cast landing, bite timing, the
  tension / run / stamina fight model.
- `game/src/logshop.js` — HUD, catch log, gear shop, meters, panels.
- `game/src/audio.js` — WebAudio sound effects, no audio files.
- `main.ts` / `serve.ts` — hand-in program and local static server.
- `screenshots/` — real renders of the game (cover first).

MIT licensed. An original game: its own cove, fish, names and art.
