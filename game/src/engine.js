// Ember Banner Tactics — battle rules. Pure logic, no DOM: movement
// ranges (Dijkstra over terrain costs), attack ranges, damage forecasts,
// combat resolution and the enemy AI's planning. main.js drives it.

import { COLS, ROWS, TERRAIN, CLASSES, CHAPTERS } from "./data.js";

// Deterministic RNG (mulberry32) so ?seed= screenshots and replays agree.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;

export function createBattle(chapterIndex, seed) {
  const chapter = CHAPTERS[chapterIndex];
  const units = chapter.units.map((spec) => {
    const cls = CLASSES[spec.cls];
    return {
      id: nextId++, cls: spec.cls, name: spec.name, side: spec.side,
      x: spec.x, y: spec.y, lord: !!spec.lord,
      hp: cls.hp, maxHp: cls.hp, acted: false, movedTiles: 0,
      px: spec.x, py: spec.y, // pixel-space position (in tiles) for animation
      flash: 0, dead: false,
    };
  });
  return {
    chapterIndex, chapter, units,
    grid: chapter.map.map((row) => row.split("")),
    turn: 1, phase: "player", over: false, result: null,
    rng: makeRng(seed), seed,
    stats: { kills: 0, losses: 0, damageDealt: 0, healing: 0 },
  };
}

export const terrainAt = (state, x, y) => TERRAIN[state.grid[y][x]];
export const unitAt = (state, x, y) =>
  state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const living = (state, side) =>
  state.units.filter((u) => !u.dead && (!side || u.side === side));
export const statsOf = (unit) => CLASSES[unit.cls];

// Dijkstra from the unit's tile. Enemies block passage entirely; allies may
// be passed through but not stopped on. Returns a Map key -> {x,y,cost,path}.
export function movementRange(state, unit) {
  const budget = statsOf(unit).move;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // foes block
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(k, node);
      queue.push(node);
    }
  }
  // You may pass through allies, but the tile you end on must be empty
  // (your own starting tile always counts as a legal "stay").
  for (const [k, node] of [...best]) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Every tile the unit could strike from a given tile (its weapon ring),
// regardless of who stands there. Used for the red range highlight.
export function attackTilesFrom(unit, x, y) {
  const [lo, hi] = statsOf(unit).range;
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
    }
  return tiles;
}

// The full threat picture for the highlight: blue = can move there,
// red = can attack there after moving (union over all reachable tiles).
export function rangePicture(state, unit) {
  const move = movementRange(state, unit);
  const attack = new Map();
  for (const node of move.values())
    for (const t of attackTilesFrom(unit, node.x, node.y))
      attack.set(key(t.x, t.y), t);
  for (const k of move.keys()) attack.delete(k);
  return { move, attack };
}

// Enemies (or, for a healer, wounded allies) the unit can act on right now.
export function targetsFrom(state, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = statsOf(unit).range;
  return living(state).filter((other) => {
    if (other.id === unit.id) return false;
    const d = Math.abs(other.x - x) + Math.abs(other.y - y);
    if (d < lo || d > hi) return false;
    if (statsOf(unit).heals) return other.side === unit.side && other.hp < other.maxHp;
    return other.side !== unit.side;
  });
}

function adjacentAllies(state, unit, cls) {
  return living(state, unit.side).some((ally) =>
    ally.id !== unit.id && ally.cls === cls && manhattan(ally, unit) === 1);
}

// Damage + hit chance for attacker -> defender, honouring every skill:
// rallying banner, shieldwall, high ground, charge, cinder, dread.
export function forecast(state, attacker, defender, fromTile = attacker) {
  const a = statsOf(attacker), d = statsOf(defender);
  const defTerrain = terrainAt(state, defender.x, defender.y);
  const atkTerrain = terrainAt(state, fromTile.x, fromTile.y);
  let atk = a.atk;
  if (attacker.side === "player" && adjacentAllies(state, attacker, "lord")) atk += 2;
  if (attacker.cls === "cavalry" && attacker.movedTiles >= 4) atk += 3;
  if (attacker.cls === "archer" &&
      (state.grid[fromTile.y][fromTile.x] === "F" || state.grid[fromTile.y][fromTile.x] === "M")) atk += 2;
  if (adjacentAllies(state, attacker, "warlord") && attacker.side !== defender.side) atk -= 2;
  let guard = d.def;
  if (defender.cls === "infantry" && attacker.cls === "cavalry") guard += 2;
  const ignoresTerrain = attacker.cls === "mage" || attacker.cls === "cultist";
  if (!ignoresTerrain) guard += defTerrain.def;
  const damage = Math.max(0, atk - guard);
  const hit = Math.max(35, Math.min(100, 92 - defTerrain.avoid));
  const crit = 10;
  const dist = manhattan(fromTile, defender);
  const canCounter = !d.heals && dist >= d.range[0] && dist <= d.range[1];
  return { damage, hit, crit, canCounter, atk, guard, terrain: defTerrain };
}

// Resolve one strike. Returns an event the UI animates and logs.
export function strike(state, attacker, defender, fromTile = attacker) {
  const f = forecast(state, attacker, defender, fromTile);
  const roll = state.rng() * 100;
  if (roll >= f.hit) return { type: "miss", attacker, defender, forecast: f };
  const crit = state.rng() * 100 < f.crit;
  const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 1;
  if (attacker.side === "player") state.stats.damageDealt += damage;
  const killed = defender.hp <= 0;
  if (killed) {
    defender.dead = true;
    if (defender.side === "enemy") state.stats.kills++;
    else state.stats.losses++;
  }
  return { type: crit ? "crit" : "hit", attacker, defender, damage, killed, forecast: f };
}

export function healAlly(state, healer, target) {
  const amount = Math.min(statsOf(healer).heals, target.maxHp - target.hp);
  target.hp += amount;
  if (healer.side === "player") state.stats.healing += amount;
  return { type: "heal", attacker: healer, defender: target, damage: amount };
}

// Win/lose after any death: rout the enemy to win; lose if Rowan falls
// or the whole banner is wiped out.
export function checkEnd(state) {
  if (state.over) return state.result;
  const lord = state.units.find((u) => u.lord);
  if (living(state, "enemy").length === 0) state.result = "win";
  else if ((lord && lord.dead) || living(state, "player").length === 0) state.result = "lose";
  if (state.result) state.over = true;
  return state.result;
}

// Start-of-phase upkeep: terrain healing (keep gates, villages), then
// everyone on the incoming side may act again.
export function beginPhase(state, side) {
  const events = [];
  for (const unit of living(state, side)) {
    unit.acted = false;
    unit.movedTiles = 0;
    const heal = terrainAt(state, unit.x, unit.y).heal;
    if (heal > 0 && unit.hp < unit.maxHp) {
      const amount = Math.min(heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      events.push({ type: "terrainHeal", unit, amount });
    }
  }
  state.phase = side;
  return events;
}

// ---- Enemy AI -----------------------------------------------------------
// For one enemy, plan its whole activation: consider every reachable tile
// and every foe strikeable from it; score by damage, kill bonus, target
// weakness and counterattack risk, with a small pull toward good terrain.
// If nothing is in reach, advance toward the nearest player unit instead.
export function planEnemy(state, unit) {
  const move = movementRange(state, unit);
  const foes = living(state, "player");
  let best = null;
  for (const node of move.values()) {
    const targets = targetsFrom(state, unit, node.x, node.y);
    for (const target of targets) {
      const probe = { ...unit, x: node.x, y: node.y, movedTiles: node.path.length - 1 };
      const f = forecast(state, probe, target, node);
      let score = f.damage * 3 + (f.hit / 100) * 4;
      if (f.damage >= target.hp) score += 60;                    // secure the kill
      score += (1 - target.hp / target.maxHp) * 14;              // hunt the wounded
      if (target.lord) score += 10;                              // the banner tempts
      if (f.canCounter && f.damage < target.hp) {
        const back = forecast(state, target, probe, target);
        score -= back.damage * 1.6;
        if (back.damage >= unit.hp) score -= 45;                 // don't suicide
      }
      score += terrainAt(state, node.x, node.y).def * 1.5;       // prefer cover
      score -= node.cost * 0.15;
      if (!best || score > best.score) best = { score, node, target };
    }
  }
  if (best) return { kind: "attack", node: best.node, target: best.target };
  // No strike available: close the distance to the nearest foe, ending on
  // the reachable tile that minimises remaining distance (cover breaks ties).
  let advance = null;
  for (const node of move.values()) {
    const nearest = Math.min(...foes.map((foe) =>
      Math.abs(foe.x - node.x) + Math.abs(foe.y - node.y)));
    const score = -nearest * 10 + terrainAt(state, node.x, node.y).def * 2 - node.cost * 0.1;
    if (!advance || score > advance.score) advance = { score, node };
  }
  return { kind: "advance", node: advance.node, target: null };
}
