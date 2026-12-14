// Ember Banner Tactics — game shell: input (mouse + keyboard), the phase
// machine, animated movement/combat, HUD panels, overlays and the
// deterministic ?shot= states used for screenshots.

import { COLS, ROWS, TILE, TERRAIN, CLASSES, CHAPTERS } from "./data.js";
import {
  createBattle, terrainAt, unitAt, living, statsOf, movementRange,
  rangePicture, targetsFrom, forecast, strike, healAlly, checkEnd,
  beginPhase, planEnemy, key,
} from "./engine.js";
import { drawBoard } from "./render.js";
import { sfx, unlockAudio, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SEED = Number(params.get("seed") || 7);
const SHOT = params.get("shot");

let state = null;
let view = freshView();
let busy = false;           // an animation or the enemy phase is running
let started = false;        // title dismissed
let inspect = null;         // unit shown in the side card
let hoverTile = null;

function freshView() {
  return { picture: null, path: null, targets: [], healing: false,
           selected: null, activeId: null, cursor: null, floaters: [] };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const playerUnits = () => living(state, "player");
const readyUnits = () => playerUnits().filter((u) => !u.acted);

// ---------------------------------------------------------------- setup
function loadChapter(index, { keepStats = false } = {}) {
  const stats = keepStats && state ? state.stats : null;
  state = createBattle(index, SEED + index * 101);
  if (stats) state.stats = stats;
  view = freshView();
  inspect = null;
  busy = false;
  $("chapter-line").textContent = state.chapter.title;
  $("objective").textContent = state.chapter.objective;
  $("log").innerHTML = "";
  log(state.chapter.intro, "good");
  log("Your move — click a blue unit to see where it can go.");
  refreshHud();
  showBanner("Player Phase", false);
}

function log(message, kind = "") {
  const li = document.createElement("li");
  li.textContent = message;
  if (kind) li.className = kind;
  const list = $("log");
  list.prepend(li);
  while (list.children.length > 9) list.lastChild.remove();
}

let bannerTimer = null;
function showBanner(text, enemy) {
  const banner = $("banner");
  $("banner-text").textContent = text;
  banner.classList.toggle("enemy", !!enemy);
  banner.classList.remove("hidden");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.add("hidden"), 1250);
}

// ------------------------------------------------------------------ HUD
function refreshHud() {
  const players = playerUnits(), foes = living(state, "enemy");
  $("phase-label").textContent = state.over ? "BATTLE OVER"
    : state.phase === "player" ? "PLAYER PHASE" : "ENEMY PHASE";
  $("phase-box").classList.toggle("enemy", state.phase === "enemy");
  $("turn-label").textContent = `Turn ${state.turn} · ${readyUnits().length}/${players.length} ready`;
  $("count-player").textContent = players.length;
  $("count-enemy").textContent = foes.length;
  const totalP = state.units.filter((u) => u.side === "player").length;
  const totalE = state.units.filter((u) => u.side === "enemy").length;
  $("bar-player").style.width = (players.length / totalP * 100) + "%";
  $("bar-enemy").style.width = (foes.length / totalE * 100) + "%";
  $("btn-end").disabled = busy || state.phase !== "player" || state.over || !started;
  renderTurnOrder();
  renderUnitCard();
}

function renderTurnOrder() {
  const order = [...living(state)].sort((a, b) =>
    (a.side === b.side ? a.id - b.id : a.side === "player" ? -1 : 1));
  $("turn-order").innerHTML = order.map((u) => {
    const cls = [u.side, u.acted ? "done" : "",
      view.selected && view.selected.id === u.id ? "active" : ""].join(" ");
    return `<li class="${cls}"><span class="dot">${CLASSES[u.cls].glyph}</span>` +
      `${u.name.split(" ").pop()} · ${u.hp}♥</li>`;
  }).join("");
}

function statCell(value, label) {
  return `<div><b>${value}</b><span>${label}</span></div>`;
}

function renderUnitCard() {
  const unit = inspect;
  const actions = $("unit-actions");
  actions.innerHTML = "";
  if (!unit || unit.dead) {
    $("unit-title").textContent = hoverTile ? terrainTitle() : "No unit selected";
    $("unit-body").innerHTML = hoverTile ? terrainBody()
      : `<p class="muted">Select a unit to inspect its class, movement, weapon range and skill. Hover any tile to read its terrain.</p>`;
    return;
  }
  const cls = statsOf(unit);
  const terrain = terrainAt(state, unit.x, unit.y);
  $("unit-title").textContent = unit.side === "player" ? "Your unit" : "Enemy unit";
  let forecastHtml = "";
  if (view.selected && view.targets.some((t) => t.id === unit.id)) {
    if (statsOf(view.selected).heals) {
      forecastHtml = `<div class="forecast">✚ <b>Mend</b> restores <b>${cls && Math.min(12, unit.maxHp - unit.hp)} HP</b> to ${unit.name}. Click her to heal.</div>`;
    } else {
      const f = forecast(state, view.selected, unit);
      forecastHtml = `<div class="forecast">Strike forecast — <b>${f.damage} dmg</b> at <b>${f.hit}%</b> to hit` +
        ` (${f.crit}% crit ×1.6). ${f.canCounter ? `${unit.name} will counterattack if she survives.` : "No counterattack — out of her range."}` +
        `<br>Click ${unit.name} to strike.</div>`;
    }
  }
  $("unit-body").innerHTML = `
    <div class="who">
      <div class="badge ${unit.side}">${cls.glyph}</div>
      <div><div class="name">${unit.lord ? "♛ " : ""}${unit.name}</div>
      <div class="cls">${cls.label} · ${cls.weapon}${unit.acted && unit.side === "player" ? " · already acted" : ""}</div></div>
    </div>
    <div class="hpbar"><i class="${unit.hp / unit.maxHp <= 0.3 ? "low" : ""}" style="width:${unit.hp / unit.maxHp * 100}%"></i></div>
    <div class="hplabel"><span>Hit points</span><span>${unit.hp} / ${unit.maxHp}</span></div>
    <div class="statgrid">
      ${statCell(cls.heals ? "✚" + cls.heals : cls.atk, cls.heals ? "Healing" : "Attack")}
      ${statCell(cls.def, "Defence")}
      ${statCell(cls.move, "Movement")}
      ${statCell(cls.range[0] === cls.range[1] ? cls.range[0] : cls.range[0] + "–" + cls.range[1], "Range")}
    </div>
    <div class="skill">${cls.skill}</div>
    <div class="terrain-line">Standing on <b>${terrain.name}</b> — ${terrain.blurb}</div>
    ${forecastHtml}`;
  if (view.selected && view.selected.id === unit.id && !unit.acted) {
    const wait = document.createElement("button");
    wait.textContent = "⏳ Wait here";
    wait.onclick = () => finishActivation(unit, `${unit.name} holds position.`);
    actions.appendChild(wait);
    const cancel = document.createElement("button");
    cancel.textContent = "✕ Cancel";
    cancel.onclick = () => select(null);
    actions.appendChild(cancel);
  }
}

function terrainTitle() {
  return terrainAt(state, hoverTile.x, hoverTile.y).name;
}
function terrainBody() {
  const t = terrainAt(state, hoverTile.x, hoverTile.y);
  const bits = [];
  if (isFinite(t.cost)) bits.push(`move cost ${t.cost}`); else bits.push("impassable");
  if (t.def) bits.push(`+${t.def} defence`);
  if (t.avoid) bits.push(`−${t.avoid}% to be hit`);
  if (t.heal) bits.push(`heals ${t.heal} HP/phase`);
  return `<p>${t.blurb}</p><p class="terrain-line">${bits.join(" · ")}</p>`;
}

// ------------------------------------------------------------ selection
function select(unit) {
  view.selected = unit;
  view.path = null;
  if (unit) {
    inspect = unit;
    view.picture = rangePicture(state, unit);
    view.targets = targetsFrom(state, unit);
    view.healing = !!statsOf(unit).heals;
    sfx("select");
  } else {
    view.picture = null;
    view.targets = [];
    view.healing = false;
  }
  refreshHud();
}

function canControl(unit) {
  return started && !busy && !state.over && state.phase === "player" &&
    unit && unit.side === "player" && !unit.acted;
}

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  sfx("move");
  unit.movedTiles = path.length - 1;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const frames = 7;
    for (let f = 1; f <= frames; f++) {
      unit.px = from.x + (to.x - from.x) * (f / frames);
      unit.py = from.y + (to.y - from.y) * (f / frames);
      await sleep(16);
    }
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
}

function floater(unit, text, color, big = false) {
  view.floaters.push({ x: unit.x, y: unit.y, text, color, big, born: performance.now() });
}

function strikeSound(unit) {
  if (unit.cls === "archer" || unit.cls === "crossbow") sfx("bow");
  else if (unit.cls === "mage" || unit.cls === "cultist") sfx("fire");
  else sfx("sword");
}

// One full exchange: attacker strikes, defender counters if able & alive.
async function resolveCombat(attacker, defender) {
  view.activeId = attacker.id;
  inspect = defender;
  strikeSound(attacker);
  await sleep(240);
  const first = strike(state, attacker, defender);
  reportStrike(first);
  refreshHud();
  await sleep(560);
  if (!defender.dead && first.forecast.canCounter && !statsOf(defender).heals) {
    strikeSound(defender);
    await sleep(220);
    const counter = strike(state, defender, attacker);
    reportStrike(counter, true);
    refreshHud();
    await sleep(560);
  }
  view.activeId = null;
}

function reportStrike(event, isCounter = false) {
  const { attacker, defender } = event;
  const verb = isCounter ? "counters" : "strikes";
  if (event.type === "miss") {
    floater(defender, "MISS", "#cfd8e3");
    sfx("miss");
    log(`${attacker.name} ${verb} ${defender.name} — and misses! (${event.forecast.hit}% to hit)`,
        attacker.side === "player" ? "bad" : "good");
    return;
  }
  floater(defender, (event.type === "crit" ? "CRIT " : "") + "−" + event.damage,
          event.type === "crit" ? "#ffd23e" : defender.side === "player" ? "#ff8a7a" : "#ffe9b0",
          event.type === "crit");
  sfx("hurt");
  log(`${attacker.name} ${verb} ${defender.name} for ${event.damage}` +
      `${event.type === "crit" ? " — a critical hit!" : ""}` +
      `${event.killed ? ` ${defender.name} falls!` : ` (${defender.hp} HP left)`}`,
      defender.side === "enemy" ? "good" : "bad");
  if (event.killed) sfx("death");
}

async function finishActivation(unit, message) {
  unit.acted = true;
  if (message) log(message);
  select(null);
  inspect = unit.dead ? null : unit;
  refreshHud();
  if (checkEnd(state)) return endBattle();
  if (state.phase === "player" && readyUnits().length === 0 && !state.over) {
    log("Every unit has acted — the enemy phase begins.");
    await sleep(450);
    await enemyPhase();
  }
}

async function playerAttack(attacker, defender) {
  busy = true;
  view.picture = null; view.targets = []; view.path = null;
  refreshHud();
  if (statsOf(attacker).heals) {
    sfx("heal");
    const event = healAlly(state, attacker, defender);
    floater(defender, "+" + event.damage, "#7ed37e", true);
    log(`${attacker.name} mends ${defender.name} for ${event.damage} HP.`, "good");
    await sleep(620);
  } else {
    await resolveCombat(attacker, defender);
  }
  busy = false;
  await finishActivation(attacker);
}

// After moving, a unit may still strike/mend a target in range, or wait.
function offerPostMove(unit) {
  view.selected = unit;
  view.picture = null;
  view.path = null;
  view.targets = targetsFrom(state, unit);
  view.healing = !!statsOf(unit).heals;
  inspect = unit;
  refreshHud();
  if (view.targets.length === 0) {
    finishActivation(unit, `${unit.name} advances.`);
  } else {
    log(view.healing ? `${unit.name} can mend an ally — click a green-marked friend, or Wait.`
                     : `${unit.name} is in striking range — click a red-marked foe, or Wait.`);
  }
}

async function handleTileClick(x, y) {
  if (!started || busy || state.over || state.phase !== "player") return;
  unlockAudio();
  const clicked = unitAt(state, x, y);
  const selected = view.selected;
  // Strike / mend a marked target.
  if (selected && clicked && view.targets.some((t) => t.id === clicked.id)) {
    await playerAttack(selected, clicked);
    return;
  }
  // Move the selected unit onto a highlighted tile.
  if (selected && view.picture && view.picture.move.has(key(x, y)) &&
      !(x === selected.x && y === selected.y)) {
    busy = true;
    const node = view.picture.move.get(key(x, y));
    view.picture = null; view.targets = []; view.path = null;
    refreshHud();
    await animateMove(selected, node.path);
    busy = false;
    offerPostMove(selected);
    return;
  }
  // Select one of your ready units; inspect anyone else.
  if (canControl(clicked)) { select(clicked); return; }
  if (clicked) { inspect = clicked; if (selected && !view.picture) select(null); refreshHud(); return; }
  if (selected && view.picture) select(null);
}

// ------------------------------------------------------------ enemy AI
async function enemyPhase() {
  if (state.over) return;
  state.phase = "enemy";
  select(null);
  showBanner("Enemy Phase", true);
  sfx("enemyTurn");
  refreshHud();
  await sleep(950);
  for (const unit of living(state, "enemy")) {
    if (state.over || unit.dead) continue;
    const plan = planEnemy(state, unit);
    view.activeId = unit.id;
    inspect = unit;
    refreshHud();
    await sleep(260);
    await animateMove(unit, plan.node.path);
    if (plan.kind === "attack" && !plan.target.dead) {
      await resolveCombat(unit, plan.target);
    } else {
      log(`${unit.name} advances on your banner.`, "bad");
    }
    unit.acted = true;
    view.activeId = null;
    refreshHud();
    if (checkEnd(state)) return endBattle();
    await sleep(300);
  }
  state.turn++;
  const healed = beginPhase(state, "player");
  for (const e of healed) {
    floater(e.unit, "+" + e.amount, "#7ed37e");
    log(`${e.unit.name} rests and recovers ${e.amount} HP.`, "good");
  }
  showBanner(`Turn ${state.turn} — Player Phase`, false);
  sfx("turn");
  log(`Turn ${state.turn}. Your move, commander.`);
  refreshHud();
}

async function endTurn() {
  if (busy || state.phase !== "player" || state.over || !started) return;
  unlockAudio();
  select(null);
  for (const u of playerUnits()) u.acted = true;
  refreshHud();
  await enemyPhase();
}

// -------------------------------------------------------------- endings
function endBattle() {
  busy = false;
  view.picture = null; view.targets = [];
  refreshHud();
  const won = state.result === "win";
  sfx(won ? "win" : "lose");
  const lastChapter = state.chapterIndex >= CHAPTERS.length - 1;
  const stats = `
    <div class="stats">
      <div class="stat"><b>${state.turn}</b><span>Turns</span></div>
      <div class="stat"><b>${state.stats.kills}</b><span>Foes felled</span></div>
      <div class="stat"><b>${state.stats.losses}</b><span>Allies lost</span></div>
      <div class="stat"><b>${state.stats.damageDealt}</b><span>Damage dealt</span></div>
    </div>`;
  if (won && !lastChapter) {
    showOverlay(`
      <div class="panel"><div class="crest">⚑</div>
      <h2>Victory!</h2><h3>${state.chapter.title} — cleared</h3>
      <p>The field is yours and the banner still flies. Maren tends the wounded;
      ahead, the road darkens toward <b>${CHAPTERS[state.chapterIndex + 1].title}</b>.</p>
      ${stats}
      <div class="row"><button class="primary" id="ov-next">March on ▶</button>
      <button id="ov-replay">↻ Replay chapter</button></div></div>`);
    $("ov-next").onclick = () => { hideOverlay(); loadChapter(state.chapterIndex + 1, { keepStats: true }); };
    $("ov-replay").onclick = () => { hideOverlay(); loadChapter(state.chapterIndex); };
  } else if (won) {
    showOverlay(`
      <div class="panel"><div class="crest">♛</div>
      <h2>The Banner Endures</h2><h3>Campaign complete — all three chapters cleared</h3>
      <p>Cinderjaw's host is broken and the Ashwater road is free again.
      Rowan plants the ember banner on the gate as the sun comes up.</p>
      ${stats}
      <div class="row"><button class="primary" id="ov-again">↻ Play the campaign again</button></div></div>`);
    $("ov-again").onclick = () => { hideOverlay(); loadChapter(0); };
  } else {
    const lord = state.units.find((u) => u.lord);
    showOverlay(`
      <div class="panel"><div class="crest">✝</div>
      <h2>The Banner Falls</h2><h3>${state.chapter.title}</h3>
      <p>${lord && lord.dead ? "Lord Rowan has fallen, and with him the cause." :
        "Your whole company lies on the field."}
      Hold forests and crags for defence, keep Maren behind the line, and
      never let Wren be caught in melee.</p>
      ${stats}
      <div class="row"><button class="primary" id="ov-retry">↻ Try the chapter again</button></div></div>`);
    $("ov-retry").onclick = () => { hideOverlay(); loadChapter(state.chapterIndex); };
  }
}

function showOverlay(html) {
  const overlay = $("overlay");
  overlay.innerHTML = html;
  overlay.classList.remove("hidden");
}
function hideOverlay() { $("overlay").classList.add("hidden"); }

function showTitle() {
  showOverlay(`
    <div class="panel"><div class="crest">⚑</div>
    <h2>Ember Banner Tactics</h2>
    <h3>A three-chapter turn-based campaign on a living grid</h3>
    <p>Command Rowan's company — spearman, longbowman, lancer, pyromancer and
    field sister — across river, pinewood and crag. Every tile matters:
    forests and keeps grant defence, rivers block the march, and the enemy
    hunts your weakest soldier first.</p>
    <ul>
      <li>▸ Click a blue unit: <b>blue tiles</b> = movement, <b>red tiles</b> = attack range</li>
      <li>▸ Move, then strike — survivors counterattack if you are in their range</li>
      <li>✚ Maren mends allies; villages and keep gates heal each phase</li>
      <li>♛ If Lord Rowan falls, the battle is lost. Rout every enemy to win</li>
    </ul>
    <div class="row"><button class="primary" id="ov-start">▶ Begin Chapter 1</button></div></div>`);
  $("ov-start").onclick = () => {
    unlockAudio(); sfx("turn");
    started = true;
    hideOverlay();
    refreshHud();
  };
}

function showHelp() {
  const wasStarted = started;
  showOverlay(`
    <div class="panel"><div class="crest">?</div>
    <h2>How to play</h2><h3>Ember Banner Tactics</h3>
    <ul>
      <li><b>Select</b> a blue unit to reveal its movement (blue) and attack range (red), with a path preview on hover.</li>
      <li><b>Move</b> by clicking a blue tile, then <b>attack</b> a red-marked foe or press Wait. Archers strike at range 2–3 and cannot counter adjacent foes; mages ignore terrain defence; Sella's charge hits harder after moving 4+ tiles.</li>
      <li><b>Terrain:</b> forest +2 defence/−20% to be hit, crag +3, keep gate +3 and heals, village heals, river is impassable.</li>
      <li><b>Enemy phase:</b> foes pathfind to your weakest units and focus fire — screen Maren and Wren behind Bram.</li>
      <li><b>Keys:</b> arrows/WASD move the cursor, Enter confirms, Tab cycles ready units, E ends the turn, Esc cancels.</li>
    </ul>
    <div class="row"><button class="primary" id="ov-close">Back to battle</button></div></div>`);
  $("ov-close").onclick = () => {
    hideOverlay();
    if (!wasStarted) showTitle();
  };
}

// ---------------------------------------------------------------- input
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * COLS);
  const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener("click", (event) => {
  const tile = tileFromEvent(event);
  if (tile) { view.cursor = tile; handleTileClick(tile.x, tile.y); }
});
canvas.addEventListener("mousemove", (event) => {
  const tile = tileFromEvent(event);
  if (!tile) return;
  const changed = !hoverTile || hoverTile.x !== tile.x || hoverTile.y !== tile.y;
  hoverTile = tile;
  view.cursor = tile;
  if (view.selected && view.picture) {
    const node = view.picture.move.get(key(tile.x, tile.y));
    view.path = node && node.path.length > 1 ? node.path : null;
  }
  if (changed) {
    const unit = unitAt(state, tile.x, tile.y);
    if (unit && (!view.selected || view.targets.some((t) => t.id === unit.id))) inspect = unit;
    else if (!unit && !view.selected) inspect = null;
    renderUnitCard();
  }
});
canvas.addEventListener("mouseleave", () => { hoverTile = null; view.path = null; });

document.addEventListener("keydown", (event) => {
  if (!started || state.over) return;
  unlockAudio();
  const cursor = view.cursor || { x: 5, y: 7 };
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
                  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  if (moves[event.key]) {
    const [dx, dy] = moves[event.key];
    view.cursor = { x: Math.max(0, Math.min(COLS - 1, cursor.x + dx)),
                    y: Math.max(0, Math.min(ROWS - 1, cursor.y + dy)) };
    hoverTile = view.cursor;
    if (view.selected && view.picture) {
      const node = view.picture.move.get(key(view.cursor.x, view.cursor.y));
      view.path = node && node.path.length > 1 ? node.path : null;
    }
    const unit = unitAt(state, view.cursor.x, view.cursor.y);
    if (unit) inspect = unit;
    renderUnitCard();
    event.preventDefault();
  } else if (event.key === "Enter" || event.key === " ") {
    handleTileClick(cursor.x, cursor.y);
    event.preventDefault();
  } else if (event.key === "Escape") {
    select(null);
  } else if (event.key === "Tab") {
    const ready = readyUnits();
    if (ready.length) {
      const idx = view.selected ? ready.findIndex((u) => u.id === view.selected.id) : -1;
      const next = ready[(idx + 1) % ready.length];
      view.cursor = { x: next.x, y: next.y };
      select(next);
    }
    event.preventDefault();
  } else if (event.key === "e" || event.key === "E") {
    endTurn();
  }
});

$("btn-end").onclick = endTurn;
$("btn-restart").onclick = () => {
  unlockAudio(); sfx("click");
  hideOverlay();
  started = true;
  loadChapter(state.chapterIndex);
};
$("btn-help").onclick = () => { unlockAudio(); showHelp(); };
$("btn-sound").onclick = () => {
  unlockAudio();
  setMuted(!isMuted());
  $("btn-sound").textContent = isMuted() ? "♪ Sound off" : "♪ Sound on";
};

// ------------------------------------------------- deterministic shots
// ?shot=cover|battle|range|win&seed=7 renders a fixed, readable state for
// screenshots: no title click, no animation timing, same board every run.
function setupShot(shot) {
  started = true;
  hideOverlay();
  $("banner").classList.add("hidden");
  const byName = (name) => state.units.find((u) => u.name === name);
  const place = (name, x, y, hp) => {
    const u = byName(name);
    u.x = x; u.y = y; u.px = x; u.py = y;
    if (hp) u.hp = hp;
    return u;
  };
  if (shot === "cover") {
    // A composed mid-battle tableau behind the title panel.
    place("Rowan", 5, 5); place("Bram", 4, 5, 22); place("Wren", 3, 6);
    place("Sella", 7, 5); place("Odile", 6, 6); place("Maren", 5, 6);
    place("Garr", 5, 2, 18); place("Hob", 7, 2); place("Vex", 8, 1);
    place("Kett", 9, 2); place("Moss", 3, 2, 14); place("Sibil", 6, 1);
    state.turn = 3;
    log("Sella charges across the ford — Garr reels from the blow!", "good");
    log("Vex looses from the pines; Bram's shield turns the bolt.", "bad");
    showTitle();
    started = false;
    $("ov-start").textContent = "▶ Begin Chapter 1";
  } else if (shot === "battle") {
    place("Rowan", 5, 5); place("Bram", 4, 5, 19); place("Wren", 3, 6);
    place("Sella", 7, 5, 21); place("Odile", 6, 6); place("Maren", 5, 7);
    place("Garr", 5, 2, 13); place("Hob", 6, 2, 20); place("Vex", 8, 1);
    place("Kett", 8, 2, 17); place("Moss", 3, 2, 9); place("Sibil", 6, 1, 15);
    state.turn = 4;
    byName("Bram").acted = true;
    inspect = byName("Sella");
    view.cursor = { x: 7, y: 5 };
    log("Odile's cinder tome scorches Hob for 8 — terrain cannot save him.", "good");
    log("Kett rides down Sella for 6. Maren, be ready to mend!", "bad");
    log("Turn 4. Your move, commander.");
  } else if (shot === "range") {
    place("Rowan", 5, 6); place("Bram", 4, 6, 24); place("Wren", 4, 5);
    place("Sella", 6, 6); place("Odile", 6, 7); place("Maren", 5, 7);
    place("Garr", 5, 3); place("Hob", 7, 2, 18); place("Vex", 8, 1);
    place("Kett", 9, 2); place("Moss", 3, 2); place("Sibil", 6, 2, 12);
    state.turn = 2;
    const wren = byName("Wren");
    select(wren);
    // Show the path preview toward the ford as well.
    const node = view.picture.move.get(key(5, 5));
    if (node) view.path = node.path;
    view.cursor = { x: 5, y: 5 };
    inspect = byName("Garr");
    log("Wren selected — blue is movement, red is her longbow's reach.");
    log("Garr stands in range on the ford: forecast in the unit card.");
  } else if (shot === "win") {
    place("Rowan", 6, 2); place("Bram", 5, 2, 17); place("Wren", 4, 3);
    place("Sella", 7, 2, 20); place("Odile", 6, 3); place("Maren", 5, 3);
    for (const foe of living(state, "enemy")) { foe.dead = true; foe.hp = 0; }
    state.turn = 6;
    state.stats = { kills: 6, losses: 0, damageDealt: 118, healing: 24 };
    state.result = "win"; state.over = true;
    log("Sibil falls. The ford is yours!", "good");
    endBattle();
  }
  refreshHud();
  if (shot === "range") renderUnitCard();
}

// ----------------------------------------------------------------- loop
function frame(time) {
  for (const unit of state.units) if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.045);
  view.floaters = view.floaters.filter((f) => time - f.born < 1200);
  drawBoard(ctx, state, view, time);
  requestAnimationFrame(frame);
}

loadChapter(0);
if (SHOT) { document.body.classList.add("shot"); setupShot(SHOT); }
else showTitle();
requestAnimationFrame(frame);
