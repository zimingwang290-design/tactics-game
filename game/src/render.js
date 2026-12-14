// Ember Banner Tactics — canvas renderer. Every tile, tree, crag and unit
// badge is drawn with paths and gradients; no image assets ship with the
// game. Deterministic per-tile decoration (hashed from coordinates) keeps
// screenshots identical between runs.

import { COLS, ROWS, TILE, CLASSES } from "./data.js";
import { key } from "./engine.js";

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGrass(ctx, x, y, px, py, dark) {
  ctx.fillStyle = dark ? "#49682f" : "#54763a";
  ctx.fillRect(px, py, TILE, TILE);
  // Mown patches and individual blades, stable per tile.
  ctx.fillStyle = dark ? "#527438" : "#5d8142";
  for (let i = 0; i < 3; i++) {
    const gx = px + 6 + hash(x, y, i) * 50, gy = py + 6 + hash(x, y, i + 9) * 50;
    ctx.beginPath(); ctx.ellipse(gx, gy, 9 + hash(x, y, i + 3) * 8, 5, hash(x, y, i) * 3, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "#6b9249"; ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const gx = px + 5 + hash(x, y, i + 20) * 54, gy = py + 10 + hash(x, y, i + 30) * 48;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
  }
}

function drawRoad(ctx, x, y, px, py, time, grid) {
  drawGrass(ctx, x, y, px, py, (x + y) % 2 === 0);
  // Arms reach toward road neighbours so bends and fords join up cleanly.
  const road = (nx, ny) => grid && grid[ny] && grid[ny][nx] === "=";
  const arms = [[0, -1, road(x, y - 1)], [0, 1, road(x, y + 1)],
                [-1, 0, road(x - 1, y)], [1, 0, road(x + 1, y)]];
  ctx.fillStyle = "#b99a68";
  ctx.fillRect(px + 9, py + 9, TILE - 18, TILE - 18);
  for (const [dx, dy, on] of arms) {
    if (!on) continue;
    if (dx === 0) ctx.fillRect(px + 9, dy < 0 ? py : py + TILE / 2, TILE - 18, TILE / 2);
    else ctx.fillRect(dx < 0 ? px : px + TILE / 2, py + 9, TILE / 2, TILE - 18);
  }
  ctx.fillStyle = "#c7aa76";
  ctx.fillRect(px + 16, py + 16, TILE - 32, TILE - 32);
  for (const [dx, dy, on] of arms) {
    if (!on) continue;
    if (dx === 0) ctx.fillRect(px + 16, dy < 0 ? py : py + TILE / 2, TILE - 32, TILE / 2);
    else ctx.fillRect(dx < 0 ? px : px + TILE / 2, py + 16, TILE / 2, TILE - 32);
  }
  ctx.fillStyle = "#a5875a";
  for (let i = 0; i < 6; i++) {
    const sx = px + 13 + hash(x, y, i + 40) * 38, sy = py + 8 + hash(x, y, i + 50) * 48;
    ctx.beginPath(); ctx.ellipse(sx, sy, 3.4, 2.2, hash(x, y, i) * 3, 0, 7); ctx.fill();
  }
  void time;
}

function drawPine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = "#5a3d22";
  ctx.fillRect(cx - 2.2 * s, cy + 8 * s, 4.4 * s, 8 * s);
  const greens = tone ? ["#1e4d2a", "#276336", "#2f7a42"] : ["#245a30", "#2d6e3c", "#37904e"];
  for (let layer = 0; layer < 3; layer++) {
    const w = (17 - layer * 4.4) * s, top = cy - (20 - layer * 9) * s, base = cy + (12 - layer * 9) * s;
    ctx.fillStyle = greens[layer];
    ctx.beginPath();
    ctx.moveTo(cx, top); ctx.lineTo(cx + w, base); ctx.lineTo(cx - w, base);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#ffffff2e";
  ctx.beginPath(); ctx.moveTo(cx, cy - 20 * s); ctx.lineTo(cx + 5 * s, cy - 11 * s); ctx.lineTo(cx, cy - 11 * s); ctx.fill();
}

function drawForest(ctx, x, y, px, py) {
  drawGrass(ctx, x, y, px, py, true);
  ctx.fillStyle = "#3c5a2c";
  ctx.beginPath(); ctx.ellipse(px + 32, py + 40, 27, 17, 0, 0, 7); ctx.fill();
  drawPine(ctx, px + 18 + hash(x, y, 1) * 6, py + 30, 0.95, false);
  drawPine(ctx, px + 44, py + 26 + hash(x, y, 2) * 6, 0.8, true);
  drawPine(ctx, px + 31, py + 42, 1.08, false);
}

function drawCrag(ctx, x, y, px, py) {
  drawGrass(ctx, x, y, px, py, (x + y) % 2 === 0);
  const peak = (cx, base, h, w, shade) => {
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(cx - w, base); ctx.lineTo(cx, base - h); ctx.lineTo(cx + w, base);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#00000026";
    ctx.beginPath();
    ctx.moveTo(cx, base - h); ctx.lineTo(cx + w, base); ctx.lineTo(cx + w * 0.25, base);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4f7fa";
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, base - h * 0.66); ctx.lineTo(cx, base - h);
    ctx.lineTo(cx + w * 0.34, base - h * 0.66);
    ctx.lineTo(cx + w * 0.14, base - h * 0.56); ctx.lineTo(cx, base - h * 0.68);
    ctx.lineTo(cx - w * 0.16, base - h * 0.55); ctx.closePath(); ctx.fill();
  };
  peak(px + 20, py + 56, 34, 19, "#7d7a72");
  peak(px + 42, py + 58, 46, 23, "#8d8a80");
  ctx.fillStyle = "#6e6b62";
  for (let i = 0; i < 4; i++) {
    const sx = px + 8 + hash(x, y, i + 60) * 48, sy = py + 50 + hash(x, y, i + 70) * 10;
    ctx.beginPath(); ctx.ellipse(sx, sy, 4, 2.6, 0, 0, 7); ctx.fill();
  }
}

function drawWater(ctx, x, y, px, py, time) {
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, "#2e6ea8"); grad.addColorStop(1, "#1f4f7e");
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "#9fd0f2aa"; ctx.lineWidth = 2; ctx.lineCap = "round";
  for (let row = 0; row < 3; row++) {
    const wy = py + 14 + row * 19, phase = Math.sin(time / 700 + x * 1.7 + row * 2.1) * 4;
    for (let seg = 0; seg < 2; seg++) {
      const wx = px + 8 + seg * 30 + phase + hash(x, y, row * 3 + seg) * 6;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 7, wy - 4, wx + 14, wy);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#ffffff22";
  ctx.fillRect(px, py, TILE, 5);
}

function drawKeep(ctx, x, y, px, py) {
  drawGrass(ctx, x, y, px, py, false);
  ctx.fillStyle = "#9a958c";
  ctx.fillRect(px + 7, py + 18, 50, 40);
  ctx.fillStyle = "#7e7a72";
  for (let i = 0; i < 5; i++) ctx.fillRect(px + 7 + i * 11, py + 10, 8, 10);
  ctx.strokeStyle = "#66625b"; ctx.lineWidth = 1.2;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath(); ctx.moveTo(px + 7, py + 28 + row * 9); ctx.lineTo(px + 57, py + 28 + row * 9); ctx.stroke();
  }
  // Arched gate and a banner in the chapter's colours.
  ctx.fillStyle = "#3a2a1c";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 58); ctx.lineTo(px + 24, py + 40);
  ctx.arc(px + 32, py + 40, 8, Math.PI, 0);
  ctx.lineTo(px + 40, py + 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b03a30";
  ctx.beginPath();
  ctx.moveTo(px + 30, py + 12); ctx.lineTo(px + 44, py + 16); ctx.lineTo(px + 30, py + 24);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#4a3826"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + 30, py + 6); ctx.lineTo(px + 30, py + 26); ctx.stroke();
  void x; void y;
}

function drawVillage(ctx, x, y, px, py) {
  drawGrass(ctx, x, y, px, py, (x + y) % 2 === 1);
  const house = (hx, hy, s) => {
    ctx.fillStyle = "#e3d3ae";
    ctx.fillRect(hx, hy, 26 * s, 18 * s);
    ctx.fillStyle = "#9c4a2e";
    ctx.beginPath();
    ctx.moveTo(hx - 3 * s, hy); ctx.lineTo(hx + 13 * s, hy - 13 * s); ctx.lineTo(hx + 29 * s, hy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5a3d22";
    ctx.fillRect(hx + 10 * s, hy + 7 * s, 6 * s, 11 * s);
    ctx.fillStyle = "#ffd977";
    ctx.fillRect(hx + 3 * s, hy + 5 * s, 5 * s, 5 * s);
    ctx.fillRect(hx + 18 * s, hy + 5 * s, 5 * s, 5 * s);
  };
  house(px + 8, py + 30, 1);
  house(px + 34, py + 16, 0.78);
  ctx.fillStyle = "#00000022";
  ctx.beginPath(); ctx.ellipse(px + 32, py + 54, 24, 5, 0, 0, 7); ctx.fill();
}

const TERRAIN_DRAW = {
  ".": (c, x, y, px, py) => drawGrass(c, x, y, px, py, (x + y) % 2 === 0),
  "=": drawRoad, "F": drawForest, "M": drawCrag,
  "W": drawWater, "C": drawKeep, "V": drawVillage,
};

export function drawBoard(ctx, state, view, time) {
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      TERRAIN_DRAW[state.grid[y][x]](ctx, x, y, x * TILE, y * TILE, time, state.grid);

  // Movement (blue) and attack (red) highlights under the units.
  if (view.picture) {
    for (const node of view.picture.attack.values()) {
      ctx.fillStyle = "#e83a2a9e";
      ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = "#ff7a6a88"; ctx.lineWidth = 1;
      ctx.strokeRect(node.x * TILE + 1.5, node.y * TILE + 1.5, TILE - 3, TILE - 3);
    }
    for (const node of view.picture.move.values()) {
      ctx.fillStyle = "#2f7bff66";
      ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = "#bcdcff";
      ctx.beginPath();
      ctx.arc(node.x * TILE + TILE / 2, node.y * TILE + TILE / 2, 3.4, 0, 7);
      ctx.fill();
    }
  }
  // Path preview to the hovered destination.
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Target markers on strikeable foes / mendable allies.
  for (const target of view.targets || []) {
    const cx = target.x * TILE + TILE / 2, cy = target.y * TILE + TILE / 2;
    const pulse = 24 + Math.sin(time / 180) * 2.5;
    ctx.strokeStyle = view.healing ? "#7ed37e" : "#ff5040";
    ctx.lineWidth = 3.4;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * pulse, cy + sy * pulse - sy * 11);
      ctx.lineTo(cx + sx * pulse, cy + sy * pulse);
      ctx.lineTo(cx + sx * pulse - sx * 11, cy + sy * pulse);
      ctx.stroke();
    }
  }
  // Grid lines + hover / keyboard cursor.
  ctx.strokeStyle = "#00000030"; ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * TILE); ctx.lineTo(COLS * TILE, y * TILE); ctx.stroke(); }
  if (view.cursor) {
    ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 3;
    roundRect(ctx, view.cursor.x * TILE + 2, view.cursor.y * TILE + 2, TILE - 4, TILE - 4, 7);
    ctx.stroke();
  }

  const sorted = [...state.units].filter((u) => !u.dead).sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit, view, time);

  // Floating damage / heal numbers.
  for (const floater of view.floaters) {
    const age = (time - floater.born) / 1150;
    if (age < 0 || age > 1) continue;
    const fx = floater.x * TILE + TILE / 2;
    const fy = floater.y * TILE + 8 - age * 34;
    ctx.globalAlpha = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3;
    ctx.font = `bold ${floater.big ? 30 : 23}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "#140d06";
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  // Vignette to seat the board in its frame.
  const vg = ctx.createRadialGradient(384, 288, 300, 384, 288, 560);
  vg.addColorStop(0, "#00000000"); vg.addColorStop(1, "#00000038");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

function drawUnit(ctx, unit, view, time) {
  const cx = unit.px * TILE + TILE / 2;
  const bob = unit.acted ? 0 : Math.sin(time / 420 + unit.id * 1.7) * 1.6;
  const cy = unit.py * TILE + TILE / 2 - 3 + bob;
  const player = unit.side === "player";
  const selected = view.selected && view.selected.id === unit.id;
  const active = view.activeId === unit.id;

  // Ground shadow + selection ring.
  ctx.fillStyle = "#00000045";
  ctx.beginPath(); ctx.ellipse(cx, unit.py * TILE + 54, 19, 6, 0, 0, 7); ctx.fill();
  if (selected || active) {
    ctx.strokeStyle = selected ? "#ffe9b0" : "#ffb37a";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(cx, unit.py * TILE + 53, 24 + Math.sin(time / 200) * 2, 8.5, 0, 0, 7);
    ctx.stroke();
  }

  // Shield-badge body: blue banner vs red host, greyed once it has acted.
  const r = unit.lord || unit.cls === "warlord" ? 23 : 20.5;
  const grad = ctx.createRadialGradient(cx - 7, cy - 9, 4, cx, cy, r + 4);
  if (unit.acted && unit.side === "player") { grad.addColorStop(0, "#8b93a0"); grad.addColorStop(1, "#4c525c"); }
  else if (player) { grad.addColorStop(0, "#8fc2ff"); grad.addColorStop(0.55, "#2f6fd0"); grad.addColorStop(1, "#173f7d"); }
  else { grad.addColorStop(0, "#ffa08f"); grad.addColorStop(0.55, "#c23b2e"); grad.addColorStop(1, "#6e1a12"); }
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r + 5);
  ctx.quadraticCurveTo(cx - r, cy - r - 3, cx, cy - r - 3);
  ctx.quadraticCurveTo(cx + r, cy - r - 3, cx + r, cy - r + 5);
  ctx.quadraticCurveTo(cx + r, cy + r * 0.55, cx, cy + r + 5);
  ctx.quadraticCurveTo(cx - r, cy + r * 0.55, cx - r, cy - r + 5);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = unit.lord || unit.cls === "warlord" ? "#e8b64c" : "#f3e9d2";
  ctx.stroke();
  // Inner rim + hit flash.
  ctx.beginPath(); ctx.arc(cx, cy - 1, r - 5, 0, 7);
  ctx.strokeStyle = "#ffffff55"; ctx.lineWidth = 1.6; ctx.stroke();
  if (unit.flash > 0) {
    ctx.beginPath(); ctx.arc(cx, cy - 1, r, 0, 7);
    ctx.fillStyle = `rgba(255,240,220,${unit.flash * 0.75})`; ctx.fill();
  }
  // Class glyph.
  ctx.font = `${unit.lord ? 27 : 24}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#00000066";
  ctx.fillText(CLASSES[unit.cls].glyph, cx + 1.4, cy + 1.4);
  ctx.fillStyle = "#fff7e0";
  ctx.fillText(CLASSES[unit.cls].glyph, cx, cy);
  ctx.textBaseline = "alphabetic";
  if (unit.lord) {
    ctx.font = "15px Georgia, serif"; ctx.fillStyle = "#e8b64c";
    ctx.fillText("♛", cx, cy - r - 6);
  }
  // Name plate.
  ctx.font = "bold 11.5px Georgia, serif";
  const label = unit.name.split(" ").pop();
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = "#140d06c9";
  roundRect(ctx, cx - w / 2, unit.py * TILE + 1, w, 15, 7); ctx.fill();
  ctx.fillStyle = player ? "#bcdcff" : "#ffc4ba";
  ctx.fillText(label, cx, unit.py * TILE + 12.5);
  // HP bar with number.
  const bw = 46, bx = cx - bw / 2, by = unit.py * TILE + TILE - 9;
  ctx.fillStyle = "#140d06d9";
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#69c24e" : frac > 0.25 ? "#e8b64c" : "#e04a38";
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 6, 3); ctx.fill(); }
  ctx.font = "bold 10px Georgia, serif"; ctx.fillStyle = "#fff7e0";
  ctx.fillText(String(unit.hp), cx, by + 6.5);
}

export { key };
