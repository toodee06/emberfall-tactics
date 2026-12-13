// Campaign and battle state: building units from the config tables,
// starting each of the four battles, turn upkeep (ember hazards, shrine
// mending, cooldowns, stun), boons between battles and win/lose checks.

import { BATTLES, CLASSES, ENEMIES, HERO_ORDER } from './config.js';
import { makeMap, terrainAt } from './board.js';

let nextId = 1;

export function makeHero(classId, x, y, growth = {}) {
  const base = CLASSES[classId];
  const maxHp = base.hp + (growth.hp || 0);
  return {
    id: nextId++, side: 'hero', cls: classId, name: base.hero, title: base.name,
    x, y, hp: maxHp, maxHp, atk: base.atk + (growth.atk || 0),
    def: base.def + (growth.def || 0), move: base.move + (growth.move || 0),
    range: base.range, color: base.color, accent: base.accent, weapon: base.weapon,
    ability: base.ability, ap: 2, cooldown: 0, stunned: false, alive: true,
    level: 1 + (growth.level || 0), face: 1, boss: false,
  };
}

export function makeEnemy(kind, x, y, battleIndex) {
  const base = ENEMIES[kind];
  const scale = battleIndex; // later battles hit a little harder
  return {
    id: nextId++, side: 'foe', cls: kind, name: base.name, title: base.name,
    x, y, hp: base.hp + scale, maxHp: base.hp + scale,
    atk: base.atk, def: base.def, move: base.move,
    range: base.range, color: base.color, accent: base.accent, weapon: base.weapon,
    ability: null, ap: 2, cooldown: 0, stunned: false, alive: true,
    level: 1 + battleIndex, face: -1, boss: Boolean(base.boss),
  };
}

export function newCampaign() {
  return { battleIndex: 0, growth: {}, boonsTaken: [], focus: 0, secondWind: false, wins: 0 };
}

export function startBattle(campaign) {
  const spec = BATTLES[campaign.battleIndex];
  const units = [
    ...HERO_ORDER.map((cls, i) => makeHero(cls, spec.heroes[i][0], spec.heroes[i][1], campaign.growth)),
    ...spec.foes.map(([kind, x, y]) => makeEnemy(kind, x, y, campaign.battleIndex)),
  ];
  return {
    map: makeMap(spec.map), units, spec, turn: 1, phase: 'hero',
    log: [spec.intro], battleIndex: campaign.battleIndex,
  };
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (!side || u.side === side));
}

export function battleOutcome(state) {
  if (livingUnits(state, 'foe').length === 0) return 'won';
  if (livingUnits(state, 'hero').length === 0) return 'lost';
  return null;
}

// Start-of-turn upkeep for one side. Returns events for floating text:
// ember burns, shrine mends, second-wind healing, stun clearing.
export function beginSideTurn(state, side, campaign) {
  const events = [];
  for (const unit of livingUnits(state, side)) {
    unit.ap = unit.stunned ? 0 : 2;
    if (unit.cooldown > 0) unit.cooldown -= 1;
    if (side === 'hero' && campaign && campaign.secondWind && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + 3);
      events.push({ unit, text: '+3', kind: 'heal' });
    }
  }
  return events;
}

export function endSideTurn(state, side) {
  const events = [];
  for (const unit of livingUnits(state, side)) {
    const terrain = terrainAt(state.map, unit.x, unit.y);
    if (terrain.hazard) {
      unit.hp -= terrain.hazard;
      events.push({ unit, text: `-${terrain.hazard} burn`, kind: 'burn' });
      if (unit.hp <= 0) { unit.hp = 0; unit.alive = false; events.push({ unit, text: 'KO', kind: 'ko' }); }
    }
    if (terrain.mend && unit.alive && unit.hp < unit.maxHp) {
      const healed = Math.min(terrain.mend, unit.maxHp - unit.hp);
      unit.hp += healed;
      events.push({ unit, text: `+${healed}`, kind: 'heal' });
    }
    if (unit.stunned) unit.stunned = false;
  }
  return events;
}

export function applyBoon(campaign, boonId) {
  campaign.boonsTaken.push(boonId);
  const g = campaign.growth;
  if (boonId === 'vigor') g.hp = (g.hp || 0) + 6;
  if (boonId === 'edge') g.atk = (g.atk || 0) + 2;
  if (boonId === 'boots') g.move = (g.move || 0) + 1;
  if (boonId === 'ward') g.def = (g.def || 0) + 1;
  if (boonId === 'focus') campaign.focus += 1;
  if (boonId === 'second') campaign.secondWind = true;
  g.level = (g.level || 0) + 1;
}

export function abilityCooldown(campaign, unit) {
  return Math.max(1, unit.ability.cooldown - (campaign ? campaign.focus : 0));
}
