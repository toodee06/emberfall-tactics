// Combat resolution: the forecast the player sees before committing,
// and the roll that settles it. Hit chance starts at 85, positional
// modifiers move it, armour soaks damage, flanks crit. Abilities bend
// these rules in named ways (pierce ignores cover, nova hits an area).

import { hasLineOfSight, inRange, positionalModifiers } from './board.js';

export function canAttack(state, attacker, defender, ability = null) {
  if (!defender || !defender.alive || attacker === defender) return false;
  const range = ability ? ability.range : attacker.range;
  if (ability && ability.heal) return defender.side === attacker.side;
  if (defender.side === attacker.side) return false;
  if (!inRange(attacker, defender, range)) return false;
  if (range[1] > 1 && !hasLineOfSight(state.map, attacker, defender)) return false;
  return true;
}

export function forecastAttack(state, attacker, defender, ability = null) {
  if (ability && ability.heal) {
    return { heal: ability.heal, hit: 100, mods: [{ label: 'Tide Mend', hit: 0, dmg: 0 }] };
  }
  let mods = positionalModifiers(state, attacker, defender);
  let bonusDamage = 0;
  if (ability && ability.id === 'pierce') {
    mods = mods.filter((m) => !m.label.includes('cover'));
    mods.push({ label: 'Piercing: ignores cover + armour', hit: 10, dmg: 0 });
  }
  if (ability && ability.id === 'slam') {
    bonusDamage = 4;
    mods.push({ label: 'Shield Slam + stun', hit: 5, dmg: 4 });
  }
  if (ability && ability.id === 'nova') {
    mods.push({ label: 'Ember Nova area blast', hit: 5, dmg: 2 });
    bonusDamage = 2;
  }
  const hit = clamp(85 + sum(mods, 'hit'), 5, 100);
  const crit = clamp(5 + sum(mods, 'crit'), 0, 80);
  const armour = ability && ability.id === 'pierce' ? 0 : defender.def;
  const base = attacker.atk + bonusDamage + sum(mods, 'dmg') - armour;
  return {
    hit, crit, mods,
    dmgMin: Math.max(1, base - 2),
    dmgMax: Math.max(1, base + 2),
    kills: Math.max(1, base - 2) >= defender.hp,
  };
}

// Settle one attack. Returns an event the renderer animates:
// { attacker, defender, hit, crit, damage, killed, stunned }.
export function resolveAttack(state, attacker, defender, rng, ability = null) {
  const forecast = forecastAttack(state, attacker, defender, ability);
  if (ability && ability.heal) {
    const healed = Math.min(ability.heal, defender.maxHp - defender.hp);
    defender.hp += healed;
    defender.stunned = false;
    return { attacker, defender, hit: true, heal: healed, damage: 0, killed: false };
  }
  const hit = rng.chance(forecast.hit);
  if (!hit) return { attacker, defender, hit: false, damage: 0, killed: false, forecast };
  const crit = rng.chance(forecast.crit);
  let damage = rng.int(forecast.dmgMin, forecast.dmgMax);
  if (crit) damage = Math.round(damage * 1.6);
  defender.hp -= damage;
  const killed = defender.hp <= 0;
  if (killed) { defender.hp = 0; defender.alive = false; }
  let stunned = false;
  if (!killed && ability && ability.id === 'slam') { defender.stunned = true; stunned = true; }
  return { attacker, defender, hit: true, crit, damage, killed, stunned, forecast };
}

const sum = (mods, key) => mods.reduce((total, m) => total + (m[key] || 0), 0);
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
