// All art is drawn in code: a dawn sky over a teal lagoon, a floating
// isometric island with palm groves, coral rock, sun terraces and ember
// cracks, and chibi heroes and Ember Court foes with distinct silhouettes
// per class. No images, no fonts, no libraries.

import { BOARD, PALETTE, VIEW } from './config.js';
import { terrainAt, tileKey } from './board.js';

const { tileW, tileH, originX, originY } = BOARD;

export function tileToScreen(map, x, y) {
  const raised = map ? terrainAt(map, Math.round(x), Math.round(y)).height * 12 : 0;
  return {
    x: originX + (x - y) * (tileW / 2),
    y: originY + (x + y) * (tileH / 2) - raised,
  };
}

export function screenToTile(px, py) {
  const dx = (px - originX) / (tileW / 2);
  const dy = (py - originY) / (tileH / 2);
  return { x: Math.round((dx + dy) / 2), y: Math.round((dy - dx) / 2) };
}

const hash = (x, y, salt = 0) => {
  let h = Math.imul(x + 31, 374761393) ^ Math.imul(y + 17, 668265263) ^ Math.imul(salt + 7, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

export function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#ffd9a0');
  sky.addColorStop(0.34, '#ffb59e');
  sky.addColorStop(0.58, '#7fc8bc');
  sky.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Low sun with a halo, top-left where the heroes land.
  const sun = ctx.createRadialGradient(150, 108, 8, 150, 108, 190);
  sun.addColorStop(0, 'rgba(255,244,200,0.95)');
  sun.addColorStop(0.25, 'rgba(255,205,130,0.55)');
  sun.addColorStop(1, 'rgba(255,205,130,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 420, 340);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(150, 108, 40, 0, Math.PI * 2); ctx.fill();

  // Drifting dawn clouds.
  ctx.fillStyle = 'rgba(255,246,227,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((hash(i, 3) * 1400 + time * (4 + i)) % 1500) - 110;
    const cy = 36 + hash(i, 9) * 120;
    for (const [ox, oy, r] of [[0, 0, 30], [34, 4, 22], [-34, 6, 20], [12, -10, 20]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Lagoon sparkles below the island.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 21) * VIEW.width;
    const y = 470 + hash(i, 33) * 320;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.6 + i));
    ctx.globalAlpha = 0.16 + 0.3 * tw;
    ctx.fillRect(x, y, 10 + hash(i, 5) * 22, 2);
  }
  ctx.globalAlpha = 1;

  // Distant islets.
  for (const [x, y, s] of [[96, 560, 1], [1160, 520, 1.3], [1050, 660, 0.8]]) {
    ctx.fillStyle = 'rgba(18,63,82,0.55)';
    diamond(ctx, x, y, 170 * s, 52 * s); ctx.fill();
    ctx.fillStyle = 'rgba(46,139,110,0.7)';
    diamond(ctx, x, y - 8 * s, 130 * s, 40 * s); ctx.fill();
  }
}

const TILE_COLORS = {
  '.': ['#93d672', '#84c963'], s: ['#f2dfae', '#ecd49c'], f: ['#6fb877', '#62ab6c'],
  r: ['#b8a6c9', '#a894bd'], h: ['#f0c46b', '#e6b558'], e: ['#8a5a4a', '#7d5042'],
  w: ['#2a93a8', '#23879c'], '*': ['#a8dcc8', '#97d2ba'],
};

function drawTileSide(ctx, cx, cy, depth, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - tileW / 2, cy);
  ctx.lineTo(cx, cy + tileH / 2);
  ctx.lineTo(cx, cy + tileH / 2 + depth);
  ctx.lineTo(cx - tileW / 2, cy + depth);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(color, -22);
  ctx.beginPath();
  ctx.moveTo(cx + tileW / 2, cy);
  ctx.lineTo(cx, cy + tileH / 2);
  ctx.lineTo(cx, cy + tileH / 2 + depth);
  ctx.lineTo(cx + tileW / 2, cy + depth);
  ctx.closePath(); ctx.fill();
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount), g = clamp(((n >> 8) & 255) + amount), b = clamp((n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}

function drawTerrainDecor(ctx, code, cx, cy, x, y, time) {
  const r1 = hash(x, y, 1), r2 = hash(x, y, 2);
  if (code === 'f') {
    // Two palms: curved trunk, frond star, coconuts. This is cover.
    for (const [ox, s] of [[-14, 1], [15, 0.78]]) {
      const bx = cx + ox, by = cy + 4;
      ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 6 * s, by - 22 * s, bx + 12 * s, by - 38 * s); ctx.stroke();
      const tx = bx + 12 * s, ty = by - 40 * s;
      ctx.strokeStyle = '#1f7a55'; ctx.lineWidth = 4 * s;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + r1;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * 18 * s, ty + Math.sin(a) * 8 * s - 8 * s,
          tx + Math.cos(a) * 27 * s, ty + Math.sin(a) * 12 * s + 4 * s);
        ctx.stroke();
      }
      ctx.fillStyle = '#6b4429';
      ctx.beginPath(); ctx.arc(tx - 4, ty + 5, 4 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(tx + 5, ty + 6, 3.4 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (code === 'r') {
    // Coral rock spires: blocked, and they break line of sight.
    for (const [ox, hgt, wdt] of [[-16, 34, 20], [2, 48, 26], [18, 28, 16]]) {
      ctx.fillStyle = '#9a86b8';
      ctx.beginPath();
      ctx.moveTo(cx + ox - wdt / 2, cy + 8);
      ctx.lineTo(cx + ox - 3, cy + 8 - hgt);
      ctx.lineTo(cx + ox + 5, cy + 8 - hgt + 8);
      ctx.lineTo(cx + ox + wdt / 2, cy + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9b8e0';
      ctx.beginPath();
      ctx.moveTo(cx + ox - 3, cy + 8 - hgt);
      ctx.lineTo(cx + ox + 5, cy + 8 - hgt + 8);
      ctx.lineTo(cx + ox + 2, cy + 8);
      ctx.lineTo(cx + ox - 6, cy + 8);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath(); ctx.arc(cx + 2, cy - 38, 4, 0, Math.PI * 2); ctx.fill();
  } else if (code === 'e') {
    // Ember cracks glow and breathe.
    const glow = 0.65 + 0.35 * Math.sin(time * 3 + x * 1.7 + y);
    ctx.strokeStyle = `rgba(255,${Math.round(120 + 60 * glow)},40,${0.75 * glow + 0.25})`;
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 4); ctx.lineTo(cx - 8, cy - 3); ctx.lineTo(cx + 6, cy + 5);
    ctx.lineTo(cx + 24, cy - 4); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 10); ctx.lineTo(cx + 2, cy + 2); ctx.lineTo(cx - 2, cy + 12); ctx.stroke();
    ctx.fillStyle = `rgba(255,190,80,${0.5 * glow})`;
    ctx.beginPath(); ctx.arc(cx + 4, cy + 2, 7 * glow, 0, Math.PI * 2); ctx.fill();
  } else if (code === '*') {
    // Tide shrine: two pillars and a floating teal gem.
    for (const ox of [-20, 20]) {
      ctx.fillStyle = '#e9e2cf';
      ctx.fillRect(cx + ox - 4, cy - 30, 8, 36);
      ctx.fillStyle = '#cbbd97';
      ctx.fillRect(cx + ox - 6, cy - 34, 12, 6);
      ctx.fillRect(cx + ox - 6, cy + 4, 12, 5);
    }
    const bob = Math.sin(time * 2 + x) * 3;
    ctx.fillStyle = '#37d5c4';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 38 + bob); ctx.lineTo(cx + 8, cy - 26 + bob);
    ctx.lineTo(cx, cy - 14 + bob); ctx.lineTo(cx - 8, cy - 26 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(cx - 2, cy - 29 + bob, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (code === 'h') {
    ctx.strokeStyle = 'rgba(146,96,32,0.55)'; ctx.lineWidth = 2;
    diamond(ctx, cx, cy, tileW - 18, tileH - 9); ctx.stroke();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath(); ctx.arc(cx + 18, cy - 6, 3, 0, Math.PI * 2); ctx.fill();
  } else if (code === 'w') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    const off = Math.sin(time * 2 + x * 2 + y) * 4;
    ctx.beginPath(); ctx.moveTo(cx - 18 + off, cy); ctx.lineTo(cx + 2 + off, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 4 - off, cy + 8); ctx.lineTo(cx + 16 - off, cy + 8); ctx.stroke();
  } else if (code === '.') {
    ctx.strokeStyle = 'rgba(38,110,60,0.6)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const gx = cx - 20 + hash(x, y, 10 + i) * 40;
      const gy = cy - 6 + hash(x, y, 20 + i) * 14;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 7);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 6); ctx.stroke();
    }
    if (r2 > 0.62) {
      ctx.fillStyle = r1 > 0.5 ? '#ff8fab' : '#fff3b0';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx + 14 + Math.cos(a) * 4, cy + 6 + Math.sin(a) * 3, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#e8a33d';
      ctx.beginPath(); ctx.arc(cx + 14, cy + 6, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (code === 's') {
    ctx.fillStyle = 'rgba(180,140,80,0.5)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(cx - 24 + hash(x, y, 30 + i) * 48, cy - 8 + hash(x, y, 40 + i) * 16, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (r1 > 0.7) { // a shell
      ctx.fillStyle = '#ffb3c6';
      ctx.beginPath(); ctx.arc(cx - 16, cy + 8, 5, Math.PI, 0); ctx.fill();
    }
  }
}

export function drawBoard(ctx, view) {
  const { state, time } = view;
  const { map } = state;
  // Island shadow on the lagoon.
  ctx.fillStyle = 'rgba(10,45,60,0.35)';
  ctx.beginPath();
  ctx.ellipse(originX + 6, originY + 430, 430, 66, 0, 0, Math.PI * 2);
  ctx.fill();

  const tiles = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) tiles.push({ x, y });
  tiles.sort((a, b) => (a.x + a.y) - (b.x + b.y));

  for (const { x, y } of tiles) {
    const code = map.rows[y][x];
    const { x: cx, y: cy } = tileToScreen(map, x, y);
    const edge = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
    const depth = code === 'w' ? 6 : (edge ? 30 : 12) + terrainAt(map, x, y).height * 12;
    drawTileSide(ctx, cx, cy, depth, code === 'w' ? '#1d7d94' : '#a9714b');
    const [a, b] = TILE_COLORS[code] || TILE_COLORS['.'];
    ctx.fillStyle = (x + y) % 2 === 0 ? a : b;
    diamond(ctx, cx, cy, tileW - 2, tileH - 1);
    ctx.fill();
    ctx.strokeStyle = 'rgba(38,48,59,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawTerrainDecor(ctx, code, cx, cy, x, y, time);
  }

  drawOverlays(ctx, view);
}

function overlayTile(ctx, map, x, y, fill, stroke) {
  const { x: cx, y: cy } = tileToScreen(map, x, y);
  ctx.fillStyle = fill;
  diamond(ctx, cx, cy, tileW - 6, tileH - 3);
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function drawOverlays(ctx, view) {
  const { state, moveTiles, attackKeys, aoeTiles, hover, selected, cursor, time } = view;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  if (moveTiles) {
    for (const node of moveTiles.values()) {
      if (node.cost === 0) continue;
      overlayTile(ctx, state.map, node.x, node.y,
        `rgba(30,110,220,${0.48 + pulse * 0.16})`, 'rgba(255,255,255,0.85)');
      const centre = tileToScreen(state.map, node.x, node.y);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(centre.x, centre.y, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (attackKeys) {
    for (const key of attackKeys) {
      const [x, y] = key.split(',').map(Number);
      overlayTile(ctx, state.map, x, y,
        `rgba(230,45,45,${0.5 + pulse * 0.18})`, 'rgba(255,235,220,0.95)');
    }
  }
  if (aoeTiles) {
    for (const t of aoeTiles) {
      overlayTile(ctx, state.map, t.x, t.y,
        `rgba(255,140,0,${0.5 + pulse * 0.2})`, '#fff3b0');
    }
  }
  const focus = hover || cursor;
  if (focus && focus.x >= 0 && focus.y >= 0 &&
      focus.x < state.map.width && focus.y < state.map.height) {
    overlayTile(ctx, state.map, focus.x, focus.y, 'rgba(255,255,255,0.22)', '#ffffff');
  }
  if (selected && selected.alive) {
    const { x: cx, y: cy } = tileToScreen(state.map, selected.fx ?? selected.x, selected.fy ?? selected.y);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 30 + pulse * 4, 14 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- Units ---------------------------------------------------------------

function drawWeapon(ctx, unit, x, y, swing) {
  const f = unit.face || 1;
  ctx.save();
  ctx.translate(x + f * 15, y - 22);
  ctx.rotate(f * (0.5 + swing));
  ctx.lineCap = 'round';
  if (unit.weapon === 'sword') {
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
    ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(6, -2); ctx.stroke();
  } else if (unit.weapon === 'bow') {
    ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, -6, 17, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,227,0.9)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(9, 8); ctx.stroke();
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(12, -6); ctx.stroke();
  } else if (unit.weapon === 'staff') {
    ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -26); ctx.stroke();
    ctx.fillStyle = unit.accent;
    ctx.beginPath(); ctx.arc(0, -31, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(-2, -33, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.weapon === 'mace') {
    ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -16); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -21, 7, 0, Math.PI * 2); ctx.fill();
  } else if (unit.weapon === 'club') {
    ctx.strokeStyle = '#6b4429'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(2, -20); ctx.stroke();
  } else { // dagger
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(3, -15); ctx.stroke();
  }
  ctx.restore();
}

function drawHeadgear(ctx, unit, x, y) {
  const f = unit.face || 1;
  if (unit.side === 'foe') {
    // Horned ember mask.
    ctx.strokeStyle = '#3a2438'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x + s * 9, y - 8);
      ctx.quadraticCurveTo(x + s * 17, y - 16, x + s * 15, y - 24); ctx.stroke();
    }
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(x, y - 4, 12.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = unit.accent;
    ctx.beginPath(); ctx.arc(x, y - 15, 3.4, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (unit.cls === 'knight') {
    ctx.fillStyle = '#c8d6e2';
    ctx.beginPath(); ctx.arc(x, y - 3, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 13, y - 5, 26, 4);
    ctx.fillStyle = '#e4572e'; // plume
    ctx.beginPath();
    ctx.moveTo(x - 2, y - 16);
    ctx.quadraticCurveTo(x - f * 16, y - 22, x - f * 20, y - 8);
    ctx.quadraticCurveTo(x - f * 8, y - 12, x + 3, y - 13);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'archer') {
    ctx.fillStyle = '#1f6b4c';
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 2); ctx.quadraticCurveTo(x, y - 22, x + 13, y + 2);
    ctx.quadraticCurveTo(x, y - 6, x - 13, y + 2); ctx.fill();
    ctx.fillStyle = '#f4e285';
    ctx.beginPath(); ctx.arc(x + f * 10, y - 10, 3, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'mage') {
    ctx.fillStyle = '#c7431f';
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 6); ctx.lineTo(x + f * 4, y - 34); ctx.lineTo(x + 15, y - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 17, y - 9, 34, 5);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x + f * 4, y - 34, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y - 4, 13, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 13, 8, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  } else { // rogue hood + mask
    ctx.fillStyle = '#43356e';
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 3); ctx.quadraticCurveTo(x, y - 22, x + 13, y + 3);
    ctx.quadraticCurveTo(x, y - 5, x - 13, y + 3); ctx.fill();
    ctx.fillStyle = '#7bf1d3';
    ctx.fillRect(x - 9, y - 1, 18, 4);
  }
}

export function drawUnit(ctx, unit, cx, cy, time) {
  const scale = (unit.boss ? 1.42 : 1.1) * (unit.drawScale || 1);
  const bob = unit.alive ? Math.sin(time * 2.4 + unit.id * 1.7) * 1.6 : 0;
  const flash = unit.flash > 0;
  ctx.save();
  ctx.translate(cx, cy + 10);
  ctx.scale(scale, scale);

  // Team ring + shadow.
  ctx.fillStyle = 'rgba(20,40,50,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 2, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#2e7fc2' : '#e4572e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 1, 21, 8, 0, 0, Math.PI * 2); ctx.stroke();

  ctx.translate(0, bob - 2);
  if (!unit.alive) ctx.globalAlpha = 0.35;

  // Cloak / body: a rounded trapezoid in class colours.
  ctx.fillStyle = flash ? '#ffffff' : unit.color;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.quadraticCurveTo(-15, -26, -7, -34);
  ctx.lineTo(7, -34);
  ctx.quadraticCurveTo(15, -26, 13, 0);
  ctx.quadraticCurveTo(0, 5, -13, 0);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : shade(unit.color.startsWith('#') ? unit.color : '#888888', -26);
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(7, -34);
  ctx.quadraticCurveTo(15, -26, 13, 0);
  ctx.quadraticCurveTo(6, 3, 0, 3);
  ctx.closePath(); ctx.fill();
  // Belt + accent trim.
  ctx.fillStyle = unit.accent;
  ctx.fillRect(-11, -14, 22, 4);
  ctx.beginPath(); ctx.arc(0, -12, 3.4, 0, Math.PI * 2); ctx.fill();

  if (unit.cls === 'knight' || unit.cls === 'brute') {
    // Shield on the off arm.
    const sx = -(unit.face || 1) * 16;
    ctx.fillStyle = unit.cls === 'knight' ? '#2e7fc2' : '#4a2c3d';
    ctx.beginPath();
    ctx.moveTo(sx - 8, -30); ctx.lineTo(sx + 8, -30); ctx.lineTo(sx + 8, -14);
    ctx.quadraticCurveTo(sx, -6, sx - 8, -14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(sx, -20, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  // Head.
  const headY = -44;
  ctx.fillStyle = flash ? '#ffffff' : (unit.side === 'foe' ? '#e8b4a0' : '#ffd9b3');
  ctx.beginPath(); ctx.arc(0, headY, 12, 0, Math.PI * 2); ctx.fill();
  drawHeadgear(ctx, unit, 0, headY);
  // Eyes look toward facing.
  const f = unit.face || 1;
  ctx.fillStyle = '#26303b';
  for (const ox of [-4.5, 4.5]) {
    ctx.beginPath(); ctx.arc(ox + f * 2.4, headY + 1, 1.9, 0, Math.PI * 2); ctx.fill();
  }
  if (unit.side === 'foe') {
    ctx.strokeStyle = '#26303b'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-4 + f * 2, headY + 7); ctx.lineTo(4 + f * 2, headY + 7); ctx.stroke();
  } else {
    ctx.strokeStyle = '#b56a45'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(f * 2, headY + 4, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,140,0.55)';
    ctx.beginPath(); ctx.arc(-8, headY + 5, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, headY + 5, 3, 0, Math.PI * 2); ctx.fill();
  }

  drawWeapon(ctx, unit, 0, -8, unit.swing || 0);

  if (unit.stunned && unit.alive) {
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i++) {
      const a = time * 3.4 + (i / 3) * Math.PI * 2;
      const sx = Math.cos(a) * 15, sy = headY - 16 + Math.sin(a) * 4;
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  if (!unit.alive) return;
  // HP bar + action pips above the head.
  const w = unit.boss ? 62 : 46;
  const bx = cx - w / 2, by = cy - (unit.boss ? 104 : 84);
  ctx.fillStyle = 'rgba(24,34,44,0.82)';
  roundRect(ctx, bx - 2, by - 2, w + 4, 13, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58cc7a' : frac > 0.25 ? '#ffb703' : '#ef476f';
  if (frac > 0) { roundRect(ctx, bx, by, w * frac, 6, 3); ctx.fill(); }
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = unit.ap > i ? '#ffd166' : 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.arc(bx + 6 + i * 11, by + 13, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${unit.hp}`, bx + w, by + 16);
  ctx.textAlign = 'left';
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawUnitsAndFx(ctx, view) {
  const { state, time, particles, floaters, projectiles } = view;
  const units = [...state.units].sort((a, b) =>
    ((a.fx ?? a.x) + (a.fy ?? a.y)) - ((b.fx ?? b.x) + (b.fy ?? b.y)));
  for (const unit of units) {
    if (!unit.alive && !unit.dying) continue;
    const { x, y } = tileToScreen(state.map, unit.fx ?? unit.x, unit.fy ?? unit.y);
    drawUnit(ctx, unit, x + (unit.lungeX || 0), y + (unit.lungeY || 0), time);
  }
  for (const p of projectiles || []) {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of particles || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of floaters || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = `900 ${f.big ? 34 : 24}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(24,34,44,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

export { tileKey };
