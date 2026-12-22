# Prism Drift Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nonicon/PrismDriftGrandPrix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nonicon/PrismDriftGrandPrix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer that runs offline in a desktop browser.
Eight karts, three circuits, three laps each — drift to charge a boost,
grab prize cubes for comeback items, and hunt for the golden shortcut
apron hidden outside one bend of every track.

## Circuits

- **Sunset Harbor** — palm straights and a lighthouse hairpin at golden hour.
- **Pinecone Pass** — alpine switchbacks with a golden cut through the pines.
- **Prism Docks** — a neon night sprint between crystals and cranes.

## Items (weighted by position, so the back of the pack fights back)

- 🌶 **Turbo Pepper** — a fiery boost burst.
- 🌰 **Homing Acorn** — hunts the kart ahead and spins it exactly once.
- 🍌 **Slip Peel** — drop it behind you for the kart on your tail.
- 🫧 **Bubble Shield** — blocks one hit.
- ☄ **Comet Crown** — fast, glowing and untouchable; last place draws it.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ← → / A D | Steer |
| Shift + steer | Drift — release for a tiered boost (blue, gold, prism) |
| Space | Use item |
| ↓ / S | Brake |
| 1–3 | Pick a circuit on the menu |
| P / M / R / Esc | Pause / mute / restart / menu |

Mouse works too: click a circuit card, click START RACE, hold the left or
right side of the screen to steer, click the item slot to fire. The HUD
always shows your position, the lap counter, the standings, a minimap and
your held item, so the race state reads at a glance.

## Running it

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser — no build step, no network requests, no image or audio
files (every sprite is drawn with canvas paths and every sound is a
WebAudio oscillator).

To produce the make.fun hand-in output:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes
`out/dossier.json` with the vendored make.fun library.

## Source layout

- `game/src/config.js` — tuning, circuits, racers, item table.
- `game/src/track.js` — segment road building, projection, minimap outline.
- `game/src/karts.js` — player physics, drift boosts, rival AI.
- `game/src/items.js` — prize cubes, item effects, projectiles, peels.
- `game/src/sprites.js` — vector karts, scenery and item sprites.
- `game/src/render.js` — sky, road, HUD, menu, countdown, results.
- `game/src/audio.js` — synthesized engine, jingles and bassline.
- `game/src/input.js` — keyboard and mouse.
- `game/src/main.js` — state machine and main loop.

MIT licensed. Built for the make.fun "best kart racer game" bounty.
