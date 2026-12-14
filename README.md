# FUSELINE — 12 walking bombs, 3-turn fuses, 3x3 blasts, 4 heroes, 4 classes, 3 yards

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/msgoone/ringfall-tactics-v3/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/msgoone/ringfall-tactics-v3/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Every raider is a walking bomb. Each enemy carries a proximity fuse —
2, 3 or 4 turns, and it only burns while a hero is within 2 tiles.
When it hits zero the raider explodes in a 3x3 blast that hurts heroes
full and armoured raiders half, and shortens every neighbouring fuse.
Kill a raider with a weapon and it is defused for gold. Push it into its
own pack, step back, and let the fuse do your killing.

## Play

Open `game/index.html` in a desktop browser. No build step, no network.

- Click a hero, click a blue tile to move, click a raider for a damage
  preview (damage, hit %, kill or not, push destination), click again
  to strike. Space ends the turn. Tab cycles heroes.
- 4 classes: Rammer (push 2), Hooker (pull 2), Rifleman (range 4),
  Sapper (splash + shove). Crates give cover (-20% hit, and a miss says
  so), barrels explode, walls block movement and blasts.
- 3 yards in campaign, an upgrade draft between yards, daily seed and
  skirmish modes, S-C rank, best result saved, procedural audio, mute
  (M), pause (P), restart (R).

## Layout

- `game/src/data.js` — classes, raiders, yards, upgrades
- `game/src/art.js` — chunky unit silhouettes and panel drawing
- `game/src/main.js` — state, fuses, combat, enemy phase, render, audio
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library

MIT licensed. Original names, art and sounds.
