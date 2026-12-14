# Ember Banner Tactics — build notes

Entry for make.fun `best-turn-based-tactics-game-20261213-1600` ($100).
Static files under `game/`, no build step, fully offline; all art is canvas
paths/gradients and all sound is WebAudio synthesis — zero external assets.

## Design choices

- **Grid & terrain:** 12×9 tiles; grassland, road, pine forest (cost 2,
  +2 def, −20% hit), high crag (cost 3, +3 def), river (impassable, shot
  over), keep gate (+3 def, heals), village (heals). Movement range is a
  Dijkstra over terrain costs; foes block passage, allies can be passed
  through but not stopped on.
- **Six player classes**, each with a distinct job and skill: Banner Lord
  (rally aura, death = defeat), Spearman (shieldwall vs cavalry),
  Longbowman (range 2–3, high-ground bonus, no adjacent counter), Lancer
  (move 7, charge bonus after 4+ tiles), Pyromancer (range 1–2, ignores
  terrain defence), Field Sister (mends 12 HP). Enemies mirror with
  brigands, raiders, crossbowmen, ash cultists and a final warlord.
- **Combat:** forecast card before committing (damage / hit% / crit /
  counterattack warning), hit rolls and 10% crits (×1.6) from a seeded RNG,
  floating damage numbers, HP bars, battle log.
- **Enemy AI:** per activation it enumerates every reachable tile × every
  strikeable target and scores damage, kill-securing, wounded/lord hunting,
  counterattack risk (including suicide avoidance) and cover; otherwise it
  advances toward the nearest player unit. Sequential animated phase.
- **Campaign:** three hand-authored chapters with escalating hosts (6 → 7 →
  8 enemies), victory/defeat overlays with campaign stats, chapter replay,
  instant restart. Title screen, help panel, phase banners, turn-order
  strip, force meters, keyboard cursor + Tab cycling + E to end turn.
- **Screenshots:** `?shot=cover|battle|range|win&seed=7` renders fixed,
  readable states (title over a composed battlefield, mid-battle, selected
  archer with blue movement + red attack range + forecast, victory panel).
  Captured headless at 1280×800, each under 256 KiB.

## Files

`game/src/data.js` (terrain/classes/maps) · `engine.js` (rules + AI) ·
`render.js` (canvas art) · `audio.js` (synth) · `main.js` (shell/input) ·
`style.css` · `index.html`. `main.ts` hands in via `vendor/makefun-game.ts`.
