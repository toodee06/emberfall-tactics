// Enemy AI (and the simulator's hero AI): for one unit, score every
// reachable destination against every target it could hit from there.
// Expected damage, kill shots, fragile high-value targets, cover,
// high ground and not standing in fire all count; ending exposed to
// the whole enemy squad counts against. Deterministic given the seed.

import { manhattan, reachableTiles, terrainAt } from './board.js';
import { canAttack, forecastAttack } from './combat.js';

function targetValue(unit) {
  let value = 10;
  if (unit.cls === 'cleric') value += 8;
  if (unit.cls === 'mage' || unit.cls === 'hexer') value += 6;
  if (unit.boss) value += 10;
  value += Math.max(0, 14 - unit.hp) * 0.7; // finish the wounded
  return value;
}

function positionScore(state, unit, x, y) {
  const terrain = terrainAt(state.map, x, y);
  let score = terrain.cover * 0.12 + terrain.height * 4;
  if (terrain.hazard) score -= 9;
  if (terrain.mend && unit.hp < unit.maxHp) score += 4;
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  for (const foe of foes) {
    const d = Math.abs(foe.x - x) + Math.abs(foe.y - y);
    if (d <= foe.move + foe.range[1]) score -= 1.6; // likely to be hit back
    if (d === 1 && unit.range[0] > 1) score -= 6; // ranged unit cornered
  }
  return score;
}

export function chooseAction(state, unit, rng) {
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  const allies = state.units.filter((u) => u.alive && u.side === unit.side);
  if (!foes.length || unit.ap <= 0) return null;
  const origin = { x: unit.x, y: unit.y };
  const destinations = [...reachableTiles(state, unit).values()];
  let best = null;

  const consider = (plan) => {
    plan.score += rng.next() * 0.6; // seeded tie-break, never wild
    if (!best || plan.score > best.score) best = plan;
  };

  for (const dest of destinations) {
    unit.x = dest.x; unit.y = dest.y;
    const pos = positionScore(state, unit, dest.x, dest.y);
    const moved = dest.x !== origin.x || dest.y !== origin.y;

    // Healing first: a cleric who can mend a badly hurt ally does.
    if (unit.ability && unit.ability.heal && unit.cooldown === 0) {
      for (const ally of allies) {
        if (ally.hp <= ally.maxHp - 7 && canAttack(state, unit, ally, unit.ability)) {
          consider({ dest, path: dest.path, target: ally, ability: unit.ability,
            score: 30 + (ally.maxHp - ally.hp) + pos });
        }
      }
    }

    for (const foe of foes) {
      const options = [null];
      if (unit.ability && !unit.ability.heal && !unit.ability.teleport && unit.cooldown === 0) {
        // Area blasts only when no ally stands in the blast.
        const allyInBlast = unit.ability.aoe && allies.some((ally) =>
          Math.abs(ally.x - foe.x) <= 1 && Math.abs(ally.y - foe.y) <= 1);
        if (!allyInBlast) options.push(unit.ability);
      }
      for (const ability of options) {
        if (!canAttack(state, unit, foe, ability)) continue;
        const f = forecastAttack(state, unit, foe, ability);
        const expected = (f.hit / 100) * ((f.dmgMin + f.dmgMax) / 2);
        let score = expected * 2.2 + targetValue(foe) + pos + f.hit * 0.08;
        if (f.kills) score += 26;
        if (ability) score += 3; // spend the cooldown when it matters
        consider({ dest, path: dest.path, target: foe, ability, score });
      }
    }

    // No shot from here: value closing distance, so units advance.
    const nearest = Math.min(...foes.map((f) => manhattan(dest, f)));
    consider({ dest, path: dest.path, target: null, ability: null,
      score: -nearest * 2.4 + pos + (moved ? 0 : -4) });
  }

  unit.x = origin.x; unit.y = origin.y;
  if (!best) return null;
  best.moved = best.dest.x !== origin.x || best.dest.y !== origin.y;
  return best;
}
