// The battlefield grid: terrain lookup, movement ranges (Dijkstra over
// terrain costs), pathfinding, line of sight and the cover / height /
// flanking modifiers that make position matter. Pure functions over a
// plain state object, shared by the game, the AI and the simulator.

import { TERRAIN } from './config.js';

export const tileKey = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function makeMap(rows) {
  return { width: rows[0].length, height: rows.length, rows };
}

export function inBounds(map, x, y) {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function terrainAt(map, x, y) {
  if (!inBounds(map, x, y)) return TERRAIN.r;
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile a unit can reach with its movement points, with the
// cheapest cost and the path to get there. Enemies block passage,
// allies can be passed through but not stopped on.
export function reachableTiles(state, unit) {
  const { map, units } = state;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [] };
  best.set(tileKey(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(tileKey(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of DIRS) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(map, x, y)) continue;
      const terrain = terrainAt(map, x, y);
      if (terrain.blocked) continue;
      const occupant = unitAt(units, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const key = tileKey(x, y);
      if (best.has(key) && best.get(key).cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(key, node);
      queue.push(node);
    }
  }
  // Cannot stop on an occupied tile (except staying put).
  for (const [key, node] of best) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

export function findPath(state, unit, tx, ty) {
  const node = reachableTiles(state, unit).get(tileKey(tx, ty));
  return node ? node.path : null;
}

// Bresenham line between tile centres; coral rock and lagoon block
// ranged shots, groves do not (they grant cover instead).
export function hasLineOfSight(map, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === b.x && y === b.y) return true;
    if (!(x === a.x && y === a.y) && terrainAt(map, x, y).blocked) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

export function inRange(unit, target, range) {
  const d = manhattan(unit, target);
  return d >= range[0] && d <= range[1];
}

// Tiles a unit could attack from where it stands (for the red overlay).
export function attackTiles(state, unit, range) {
  const tiles = [];
  for (let y = 0; y < state.map.height; y++) {
    for (let x = 0; x < state.map.width; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= range[0] && d <= range[1] && hasLineOfSight(state.map, unit, { x, y })) {
        tiles.push({ x, y });
      }
    }
  }
  return tiles;
}

// A defender is flanked when an ally of the attacker stands on the
// opposite side of the defender from the attacker.
export function isFlanking(state, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  const behind = unitAt(state.units, defender.x + dx, defender.y + dy);
  if (behind && behind.side === attacker.side && behind !== attacker) return true;
  // Also count a pincer: allies on two opposite sides of the defender.
  const sides = DIRS.map(([ox, oy]) => unitAt(state.units, defender.x + ox, defender.y + oy))
    .filter((u) => u && u.side === attacker.side);
  return sides.length >= 2 && manhattan(attacker, defender) === 1;
}

// Positional modifiers for one attack, listed for the forecast panel so
// the player always sees WHY a shot is good or bad.
export function positionalModifiers(state, attacker, defender) {
  const mods = [];
  const atkTerrain = terrainAt(state.map, attacker.x, attacker.y);
  const defTerrain = terrainAt(state.map, defender.x, defender.y);
  if (defTerrain.cover > 0) {
    mods.push({ label: `${defTerrain.name} cover`, hit: -defTerrain.cover, dmg: 0 });
  }
  if (atkTerrain.height > defTerrain.height) {
    mods.push({ label: 'High ground', hit: 15, dmg: 2 });
  } else if (atkTerrain.height < defTerrain.height) {
    mods.push({ label: 'Shooting uphill', hit: -10, dmg: 0 });
  }
  if (isFlanking(state, attacker, defender)) {
    mods.push({ label: 'Flanking!', hit: 20, dmg: 3, crit: 35 });
  }
  if (defender.stunned) mods.push({ label: 'Target stunned', hit: 25, dmg: 0 });
  return mods;
}

export function areaTiles(map, cx, cy, radius) {
  const tiles = [];
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (inBounds(map, x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}
