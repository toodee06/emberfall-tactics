// Headless balance simulation: the same AI that plays the Ember Court
// also plays the heroes, across many seeded campaigns. Reports win
// rate per battle, average battle length and hero survival, and
// validates every map (dimensions, spawns on passable unique tiles).
// Run: node tools/simulate.mjs [campaigns]

import { BATTLES, BOONS } from '../game/src/config.js';
import { terrainAt } from '../game/src/board.js';
import { canAttack, resolveAttack } from '../game/src/combat.js';
import { chooseAction } from '../game/src/ai.js';
import {
  abilityCooldown, applyBoon, battleOutcome, beginSideTurn, endSideTurn,
  livingUnits, newCampaign, startBattle,
} from '../game/src/state.js';
import { makeRng } from '../game/src/rng.js';

function validateMaps() {
  const problems = [];
  BATTLES.forEach((spec, i) => {
    const width = spec.map[0].length;
    spec.map.forEach((row, y) => {
      if (row.length !== width) problems.push(`battle ${i + 1} row ${y} width ${row.length} != ${width}`);
    });
    const seen = new Set();
    const spawns = [...spec.heroes, ...spec.foes.map((f) => [f[1], f[2]])];
    for (const [x, y] of spawns) {
      const key = `${x},${y}`;
      if (seen.has(key)) problems.push(`battle ${i + 1} duplicate spawn ${key}`);
      seen.add(key);
      if (terrainAt({ width, height: spec.map.length, rows: spec.map }, x, y).blocked) {
        problems.push(`battle ${i + 1} spawn on blocked tile ${key}`);
      }
    }
  });
  return problems;
}

function playSide(state, side, campaign, rng) {
  beginSideTurn(state, side, campaign);
  for (const unit of livingUnits(state, side)) {
    let guard = 0;
    while (unit.alive && unit.ap > 0 && guard++ < 3) {
      const plan = chooseAction(state, unit, rng);
      if (!plan) break;
      if (plan.moved) {
        unit.ap -= 1;
        unit.x = plan.dest.x;
        unit.y = plan.dest.y;
      }
      if (plan.target && unit.ap > 0 && plan.target.alive &&
          canAttack(state, unit, plan.target, plan.ability)) {
        unit.ap -= 1;
        if (plan.ability && unit.ability) {
          unit.cooldown = abilityCooldown(campaign, unit);
        }
        if (plan.ability && plan.ability.aoe) {
          const victims = state.units.filter((u) => u.alive &&
            Math.abs(u.x - plan.target.x) <= 1 && Math.abs(u.y - plan.target.y) <= 1);
          for (const victim of victims) resolveAttack(state, unit, victim, rng, plan.ability);
        } else {
          resolveAttack(state, unit, plan.target, rng, plan.ability);
        }
      } else if (!plan.moved) {
        unit.ap = 0;
      }
      if (battleOutcome(state)) return;
    }
    if (battleOutcome(state)) return;
  }
  endSideTurn(state, side);
}

function playCampaign(seed, stats) {
  const rng = makeRng(seed);
  const campaign = newCampaign();
  for (let battle = 0; battle < BATTLES.length; battle++) {
    campaign.battleIndex = battle;
    const state = startBattle(campaign);
    let turns = 0;
    while (!battleOutcome(state) && turns < 40) {
      turns += 1;
      playSide(state, 'hero', campaign, rng);
      if (!battleOutcome(state)) playSide(state, 'foe', campaign, rng);
    }
    const outcome = battleOutcome(state) || 'draw';
    stats[battle].played += 1;
    stats[battle].turns += turns;
    if (outcome === 'won') stats[battle].won += 1;
    stats[battle].heroesAlive += livingUnits(state, 'hero').length;
    if (outcome !== 'won') return battle;
    applyBoon(campaign, rng.pick(BOONS).id);
  }
  return BATTLES.length;
}

const problems = validateMaps();
if (problems.length) {
  console.error('MAP PROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('maps: 4 battles valid (dimensions, spawns passable and unique)');

const campaigns = Number(process.argv[2]) || 300;
const stats = BATTLES.map(() => ({ played: 0, won: 0, turns: 0, heroesAlive: 0 }));
let crowns = 0;
for (let seed = 1; seed <= campaigns; seed++) {
  if (playCampaign(seed * 7919, stats) === BATTLES.length) crowns += 1;
}
stats.forEach((s, i) => {
  console.log(
    `${BATTLES[i].name}: reached ${s.played}/${campaigns}, ` +
    `hero win rate ${s.played ? Math.round((s.won / s.played) * 100) : 0}%, ` +
    `avg ${s.played ? (s.turns / s.played).toFixed(1) : 0} turns, ` +
    `avg heroes standing ${s.played ? (s.heroesAlive / s.played).toFixed(1) : 0}/5`);
});
console.log(`full campaigns won by hero AI: ${crowns}/${campaigns} (${Math.round((crowns / campaigns) * 100)}%)`);
