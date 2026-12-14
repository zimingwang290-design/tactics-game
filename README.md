# Ember Banner Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zimingwang290-design/tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zimingwang290-design/tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original, offline **turn-based tactics game** for desktop Chrome:
command Lord Rowan's six-strong company through a three-chapter campaign on a
12×9 grid — river ford, pinewood toll-keep, and the Warlord's gate.

![Cover](screenshots/1-cover.jpg)

## How to play

Serve the `game/` folder with any static server and open `index.html`
(no build step, no network requests, no external assets):

```sh
npx serve game        # or: python3 -m http.server -d game
```

- **Click a blue unit** — blue tiles are its movement range (Dijkstra over
  terrain costs), red tiles are everywhere it could strike after moving.
  Hover shows the path; the side card shows a damage/hit forecast.
- **Move, then attack** (or Wait). Survivors counterattack when the attacker
  stands inside their weapon range — archers (range 2–3) can't counter
  adjacent foes, mages ignore terrain defence, the lancer's charge hits
  harder after moving 4+ tiles, the field sister mends allies instead.
- **Terrain matters:** pine forest +2 defence / −20% to be hit, high crag +3,
  keep gate +3 and heals 4 HP per phase, village heals, river is impassable.
- **Enemy AI** plans every activation: it pathfinds to strikeable tiles,
  scores damage, kill-securing, wounded-target hunting and counterattack
  risk, prefers cover, and advances on your banner when nothing is in reach.
- **Win** by routing every enemy in all three chapters; **lose** if Lord
  Rowan falls or the company is wiped out. Restart any chapter instantly.
- **Keyboard:** arrows/WASD cursor, Enter confirm, Tab next ready unit,
  E end turn, Esc cancel. Mouse does everything too.
- Synthesised WebAudio music and effects (mutable), floating damage numbers,
  HP bars, phase banners, turn-order strip, battle log, force meters.

## Layout

```
game/index.html        page shell + HUD panels
game/src/data.js       terrain, unit classes, three chapter maps
game/src/engine.js     rules: movement, ranges, forecasts, combat, enemy AI
game/src/render.js     canvas art — every tile and unit badge drawn in code
game/src/audio.js      WebAudio synth music + effects
game/src/main.js       input, phase machine, animation, overlays, ?shot= states
game/src/style.css     parchment-and-ember HUD styling
main.ts                hand-in: copies game/ + screenshots/, writes dossier.json
vendor/makefun-game.ts make.fun dossier library (kit copy, unchanged)
screenshots/           4 real renders (?shot=cover|battle|range|win&seed=7)
```

Deterministic screenshot states: `game/index.html?shot=cover&seed=7`
(also `battle`, `range`, `win`).

## License

MIT — see [LICENSE](LICENSE).
