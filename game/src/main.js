// Emberfall Tactics — game controller. Owns the campaign, the battle
// state machine (title -> battle -> boon -> ... -> crown), player
// actions with animation, the enemy turn driven by ai.js, particles
// and floating combat text, and the render loop.

import { BOONS, VIEW } from './config.js';
import { areaTiles, attackTiles, manhattan, reachableTiles, terrainAt, tileKey, unitAt } from './board.js';
import { canAttack, forecastAttack, resolveAttack } from './combat.js';
import { chooseAction } from './ai.js';
import {
  abilityCooldown, applyBoon, battleOutcome, beginSideTurn, endSideTurn,
  livingUnits, newCampaign, startBattle,
} from './state.js';
import { drawBackdrop, drawBoard, drawUnitsAndFx, screenToTile, tileToScreen } from './render.js';
import {
  actionButtons, boonCardRects, drawBoons, drawEndScreen, drawHelp, drawHud,
  drawTitle, squadCardRects, START_BUTTON,
} from './ui.js';
import { SoundBank } from './audio.js';
import { attachInput, fitCanvas } from './input.js';
import { makeRng, seedFromUrl } from './rng.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let dpr = fitCanvas(canvas);

const params = new URLSearchParams(location.search);
const seed = seedFromUrl(location.search);
let rng = makeRng(seed);
const sound = new SoundBank();

const view = {
  screen: 'title', help: false, time: 0, busy: false, muted: false,
  campaign: newCampaign(), state: null, selected: null, inspect: null,
  hover: null, cursor: { x: 2, y: 4 }, mode: 'move',
  moveTiles: null, attackKeys: null, aoeTiles: null, forecast: null,
  particles: [], floaters: [], projectiles: [], banner: null,
  boonChoices: [], hoverCard: -1, shake: 0,
};
view.state = startBattle(view.campaign);
syncRenderPositions();

function syncRenderPositions() {
  for (const unit of view.state.units) { unit.fx = unit.x; unit.fy = unit.y; }
}

function log(line) {
  view.state.log.push(line);
  if (view.state.log.length > 24) view.state.log.shift();
  statusEl.textContent = line;
}

function showBanner(text, color = '#2e7fc2') {
  view.banner = { text, color, life: 1.6 };
}

function burst(x, y, colors, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    view.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      size: 2 + Math.random() * 4, life: 0.9 + Math.random() * 0.5,
      color: colors[i % colors.length],
    });
  }
}

function floater(unit, text, color = '#ffffff', big = false) {
  const { x, y } = tileToScreen(view.state.map, unit.fx ?? unit.x, unit.fy ?? unit.y);
  view.floaters.push({ x, y: y - 86, text, color, big, life: 1.5 });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function tween(ms, update) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      update(k);
      if (k < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

async function animateMove(unit, path) {
  if (!path || path.length === 0) return;
  sound.move();
  let from = { x: unit.fx ?? unit.x, y: unit.fy ?? unit.y };
  for (const stepTile of path) {
    const to = { x: stepTile.x, y: stepTile.y };
    unit.face = to.x >= from.x ? 1 : -1;
    await tween(150, (k) => {
      unit.fx = from.x + (to.x - from.x) * k;
      unit.fy = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 0.16;
    });
    unit.fx = to.x; unit.fy = to.y;
    from = to;
  }
}

async function animateAttack(attacker, defender, ability) {
  const a = tileToScreen(view.state.map, attacker.fx, attacker.fy);
  const b = tileToScreen(view.state.map, defender.fx, defender.fy);
  attacker.face = defender.x >= attacker.x ? 1 : -1;
  sound.swing();
  if (manhattan(attacker, defender) > 1) {
    const color = attacker.weapon === 'bow' ? '#fff3b0' : attacker.accent;
    const projectile = { x: a.x, y: a.y - 44, vx: 0, vy: 0, color };
    view.projectiles.push(projectile);
    await tween(300, (k) => {
      projectile.x = a.x + (b.x - a.x) * k;
      projectile.y = a.y - 44 + (b.y - 44 - (a.y - 44)) * k - Math.sin(k * Math.PI) * 46;
      projectile.vx = (b.x - a.x) * 3;
      projectile.vy = (b.y - a.y) * 3;
    });
    view.projectiles = view.projectiles.filter((p) => p !== projectile);
  } else {
    const dx = Math.sign(b.x - a.x) * 20, dy = Math.sign(b.y - a.y) * 9;
    await tween(240, (k) => {
      const s = Math.sin(k * Math.PI);
      attacker.lungeX = dx * s;
      attacker.lungeY = dy * s;
      attacker.swing = s * 1.5;
    });
    attacker.lungeX = 0; attacker.lungeY = 0; attacker.swing = 0;
  }
}

function reportEvent(event, ability) {
  const { attacker, defender } = event;
  if (event.heal !== undefined && event.heal !== null && ability && ability.heal) {
    sound.heal();
    floater(defender, `+${event.heal}`, '#58cc7a', true);
    const p = tileToScreen(view.state.map, defender.fx, defender.fy);
    burst(p.x, p.y - 34, ['#58cc7a', '#b7f0c9', '#ffffff'], 18, 90);
    log(`${attacker.name} mends ${defender.name} for ${event.heal}.`);
    return;
  }
  if (!event.hit) {
    sound.miss();
    floater(defender, 'MISS', '#bfe3ea');
    log(`${attacker.name} misses ${defender.name}.`);
    return;
  }
  defender.flash = 0.22;
  const p = tileToScreen(view.state.map, defender.fx, defender.fy);
  burst(p.x, p.y - 36, ['#ffd166', '#e4572e', '#ffffff'], event.crit ? 26 : 15, 150);
  if (event.crit) sound.crit(); else sound.hit();
  floater(defender, event.crit ? `${event.damage} CRIT!` : `-${event.damage}`,
    event.crit ? '#ffd166' : '#ffffff', event.crit);
  log(`${attacker.name} hits ${defender.name} for ${event.damage}${event.crit ? ' (crit!)' : ''}.`);
  if (event.stunned) {
    floater(defender, 'STUNNED', '#c77dff', true);
    log(`${defender.name} is stunned and loses its next turn.`);
  }
  if (event.killed) {
    defender.dying = true;
    sound.ko();
    floater(defender, 'KO!', '#ff8fa3', true);
    burst(p.x, p.y - 30, [defender.color, defender.accent, '#ffffff'], 34, 190);
    log(`${defender.name} is down!`);
    setTimeout(() => { defender.dying = false; }, 900);
  }
}

function refreshOverlays() {
  view.moveTiles = null;
  view.attackKeys = null;
  view.aoeTiles = null;
  view.forecast = null;
  const unit = view.selected;
  if (view.screen !== 'battle' || view.state.phase !== 'hero' || view.busy) return;
  if (!unit || !unit.alive || unit.side !== 'hero' || unit.ap <= 0) return;
  if (view.mode === 'ability' && unit.ability) {
    if (unit.ability.aoe && view.hover) {
      view.aoeTiles = areaTiles(view.state.map, view.hover.x, view.hover.y, unit.ability.aoe);
    }
    const targets = view.state.units.filter((u) => u.alive &&
      (unit.ability.heal ? u.side === 'hero' : u.side === 'foe') &&
      canAttack(view.state, unit, u, unit.ability));
    view.attackKeys = new Set(targets.map((u) => tileKey(u.x, u.y)));
    if (unit.ability.teleport) {
      view.moveTiles = new Map();
      for (let y = 0; y < view.state.map.height; y++) {
        for (let x = 0; x < view.state.map.width; x++) {
          const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
          if (d >= 1 && d <= unit.ability.range[1] &&
              !terrainAt(view.state.map, x, y).blocked && !unitAt(view.state.units, x, y)) {
            view.moveTiles.set(tileKey(x, y), { x, y, cost: 1, path: [] });
          }
        }
      }
    }
  } else {
    view.moveTiles = reachableTiles(view.state, unit);
    view.attackKeys = new Set(attackTiles(view.state, unit, unit.range)
      .map((t) => tileKey(t.x, t.y)));
  }
  updateForecast();
}

function updateForecast() {
  view.forecast = null;
  const unit = view.selected;
  if (!unit || !view.hover || view.busy) return;
  const target = unitAt(view.state.units, view.hover.x, view.hover.y);
  if (!target || target === unit) return;
  const ability = view.mode === 'ability' ? unit.ability : null;
  if (ability && ability.aoe) return;
  if (canAttack(view.state, unit, target, ability)) {
    view.forecast = { ...forecastAttack(view.state, unit, target, ability), attacker: unit, target };
  }
}

function select(unit) {
  view.selected = unit;
  view.inspect = unit;
  view.mode = 'move';
  if (unit) {
    view.cursor = { x: unit.x, y: unit.y };
    sound.select();
  }
  refreshOverlays();
}

function nextHeroWithAp(after = null) {
  const heroes = livingUnits(view.state, 'hero').filter((u) => u.ap > 0);
  if (!heroes.length) return null;
  if (!after) return heroes[0];
  const idx = heroes.indexOf(after);
  return heroes[(idx + 1) % heroes.length] || heroes[0];
}

function afterHeroAction(unit) {
  refreshOverlays();
  if (checkBattleEnd()) return;
  if (unit && (!unit.alive || unit.ap <= 0)) {
    const next = nextHeroWithAp(unit);
    if (next && next !== unit) select(next);
    else refreshOverlays();
  }
}

function checkBattleEnd() {
  const outcome = battleOutcome(view.state);
  if (!outcome) return false;
  if (outcome === 'lost') {
    view.screen = 'lost';
    sound.lose();
    log('The squad has fallen.');
    return true;
  }
  view.campaign.wins += 1;
  sound.win();
  if (view.campaign.battleIndex >= 3) {
    view.screen = 'campaign-won';
    log('Queen Vexalia falls. The Sunken Crown is yours!');
  } else {
    view.boonChoices = rng.shuffle(BOONS).slice(0, 3);
    view.screen = 'boon';
    log('Victory! Choose a boon.');
  }
  return true;
}

async function playerMove(unit, node) {
  view.busy = true;
  refreshOverlays();
  unit.ap -= 1;
  await animateMove(unit, node.path);
  unit.x = node.x; unit.y = node.y; unit.fx = node.x; unit.fy = node.y;
  const terrain = terrainAt(view.state.map, unit.x, unit.y);
  log(`${unit.name} moves to ${terrain.name.toLowerCase()}.`);
  view.busy = false;
  afterHeroAction(unit);
}

async function playerAttack(unit, target, ability = null) {
  view.busy = true;
  refreshOverlays();
  unit.ap -= 1;
  if (ability) unit.cooldown = abilityCooldown(view.campaign, unit);
  await animateAttack(unit, target, ability);
  reportEvent(resolveAttack(view.state, unit, target, rng, ability), ability);
  view.busy = false;
  afterHeroAction(unit);
}

async function playerNova(unit, cx, cy) {
  view.busy = true;
  view.aoeTiles = null;
  unit.ap -= 1;
  unit.cooldown = abilityCooldown(view.campaign, unit);
  const centre = tileToScreen(view.state.map, cx, cy);
  const from = tileToScreen(view.state.map, unit.fx, unit.fy);
  const projectile = { x: from.x, y: from.y - 52, vx: 0, vy: 0, color: '#ff9e00' };
  view.projectiles.push(projectile);
  sound.swing();
  await tween(380, (k) => {
    projectile.x = from.x + (centre.x - from.x) * k;
    projectile.y = from.y - 52 + (centre.y - 20 - (from.y - 52)) * k - Math.sin(k * Math.PI) * 90;
    projectile.vx = (centre.x - from.x) * 3;
    projectile.vy = 240;
  });
  view.projectiles = view.projectiles.filter((p) => p !== projectile);
  sound.nova();
  view.shake = 9;
  burst(centre.x, centre.y - 24, ['#ff9e00', '#e4572e', '#ffd166', '#ffffff'], 64, 260);
  const victims = view.state.units.filter((u) => u.alive &&
    Math.abs(u.x - cx) <= 1 && Math.abs(u.y - cy) <= 1);
  log(`Sol's Ember Nova erupts!`);
  for (const victim of victims) {
    reportEvent(resolveAttack(view.state, unit, victim, rng, unit.ability), unit.ability);
    await wait(160);
  }
  if (!victims.length) log('The nova scorches empty ground.');
  view.busy = false;
  afterHeroAction(unit);
}

async function playerShadowstep(unit, x, y) {
  view.busy = true;
  refreshOverlays();
  unit.ap -= 1;
  unit.cooldown = abilityCooldown(view.campaign, unit);
  const from = tileToScreen(view.state.map, unit.fx, unit.fy);
  burst(from.x, from.y - 34, ['#7bf1d3', '#5b4b8a', '#ffffff'], 22, 120);
  sound.heal();
  await wait(180);
  unit.x = x; unit.y = y; unit.fx = x; unit.fy = y;
  const to = tileToScreen(view.state.map, x, y);
  burst(to.x, to.y - 34, ['#7bf1d3', '#5b4b8a', '#ffffff'], 22, 120);
  log(`Pip shadowsteps across the field.`);
  view.busy = false;
  afterHeroAction(unit);
}

function applyUpkeepEvents(events) {
  for (const event of events) {
    floater(event.unit, event.text,
      event.kind === 'heal' ? '#58cc7a' : event.kind === 'ko' ? '#ff8fa3' : '#ff9e00',
      event.kind === 'ko');
    if (event.kind === 'burn') log(`${event.unit.name} burns on the ember crack.`);
    if (event.kind === 'ko') { event.unit.dying = true; setTimeout(() => { event.unit.dying = false; }, 900); }
  }
}

async function endHeroTurn() {
  if (view.busy || view.state.phase !== 'hero' || view.screen !== 'battle') return;
  view.busy = true;
  view.moveTiles = null; view.attackKeys = null; view.forecast = null;
  applyUpkeepEvents(endSideTurn(view.state, 'hero'));
  await wait(420);
  if (checkBattleEnd()) { view.busy = false; return; }
  view.state.phase = 'foe';
  showBanner('ENEMY TURN', '#c7431f');
  sound.turn();
  beginSideTurn(view.state, 'foe', view.campaign);
  await wait(650);

  for (const foe of livingUnits(view.state, 'foe')) {
    if (!foe.alive) continue;
    if (foe.ap <= 0) { log(`${foe.name} is stunned and cannot act.`); continue; }
    view.inspect = foe;
    let guard = 0;
    while (foe.alive && foe.ap > 0 && guard++ < 3) {
      const plan = chooseAction(view.state, foe, rng);
      if (!plan) break;
      if (plan.moved) {
        foe.ap -= 1;
        await animateMove(foe, plan.path);
        foe.x = plan.dest.x; foe.y = plan.dest.y; foe.fx = foe.x; foe.fy = foe.y;
      }
      if (plan.target && foe.ap > 0 && plan.target.alive &&
          canAttack(view.state, foe, plan.target, plan.ability)) {
        foe.ap -= 1;
        await animateAttack(foe, plan.target, plan.ability);
        reportEvent(resolveAttack(view.state, foe, plan.target, rng, plan.ability), plan.ability);
        await wait(260);
      } else if (!plan.moved) {
        foe.ap = 0;
      }
      if (battleOutcome(view.state)) break;
    }
    if (battleOutcome(view.state)) break;
    await wait(140);
  }

  applyUpkeepEvents(endSideTurn(view.state, 'foe'));
  await wait(420);
  view.busy = false;
  if (checkBattleEnd()) return;
  view.state.turn += 1;
  view.state.phase = 'hero';
  applyUpkeepEvents(beginSideTurn(view.state, 'hero', view.campaign));
  showBanner(`YOUR TURN · ${view.state.turn}`, '#2e7fc2');
  sound.turn();
  log(`Turn ${view.state.turn}. Your move.`);
  select(nextHeroWithAp());
}

function startCampaign() {
  rng = makeRng(seed);
  view.campaign = newCampaign();
  view.state = startBattle(view.campaign);
  syncRenderPositions();
  view.screen = 'battle';
  view.particles = []; view.floaters = [];
  showBanner(view.state.spec.name.split('·')[1]?.trim().toUpperCase() || 'BATTLE 1', '#177e89');
  log(view.state.spec.intro);
  select(nextHeroWithAp());
}

function chooseBoon(index) {
  const boon = view.boonChoices[index];
  if (!boon) return;
  applyBoon(view.campaign, boon.id);
  view.campaign.battleIndex += 1;
  view.state = startBattle(view.campaign);
  syncRenderPositions();
  view.screen = 'battle';
  showBanner(view.state.spec.name.split('·')[1]?.trim().toUpperCase() || 'NEXT BATTLE', '#177e89');
  log(`Boon chosen: ${boon.name}. ${view.state.spec.intro}`);
  sound.turn();
  select(nextHeroWithAp());
}

function clickTile(tile) {
  const unit = view.selected;
  const occupant = unitAt(view.state.units, tile.x, tile.y);
  if (occupant && occupant.side === 'hero' && view.mode !== 'ability') {
    select(occupant);
    return;
  }
  if (!unit || unit.side !== 'hero' || unit.ap <= 0 || view.busy) {
    if (occupant) view.inspect = occupant;
    return;
  }
  if (view.mode === 'ability' && unit.ability) {
    const ability = unit.ability;
    if (ability.aoe) {
      const d = manhattan(unit, tile);
      if (d >= ability.range[0] && d <= ability.range[1]) playerNova(unit, tile.x, tile.y);
      return;
    }
    if (ability.teleport) {
      const d = manhattan(unit, tile);
      if (d >= 1 && d <= ability.range[1] && !terrainAt(view.state.map, tile.x, tile.y).blocked && !occupant) {
        playerShadowstep(unit, tile.x, tile.y);
      }
      return;
    }
    if (occupant && canAttack(view.state, unit, occupant, ability)) {
      playerAttack(unit, occupant, ability);
    }
    return;
  }
  if (occupant && occupant.side === 'foe' && canAttack(view.state, unit, occupant)) {
    playerAttack(unit, occupant);
    return;
  }
  const node = view.moveTiles && view.moveTiles.get(tileKey(tile.x, tile.y));
  if (node && node.cost > 0) playerMove(unit, node);
  else if (occupant) view.inspect = occupant;
}

const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function onClick(point) {
  sound.ensure();
  if (view.help) { view.help = false; return; }
  if (view.screen === 'title' || view.screen === 'lost' || view.screen === 'campaign-won') {
    if (inRect(point, START_BUTTON)) startCampaign();
    return;
  }
  if (view.screen === 'boon') {
    boonCardRects().forEach((rect, i) => { if (inRect(point, rect)) chooseBoon(i); });
    return;
  }
  if (view.busy) return;
  for (const btn of actionButtons(view)) {
    if (btn.enabled && inRect(point, btn)) { pressButton(btn.id); return; }
  }
  const heroes = view.state.units.filter((u) => u.side === 'hero');
  let handled = false;
  squadCardRects().forEach((rect, i) => {
    if (inRect(point, rect) && heroes[i] && heroes[i].alive) { select(heroes[i]); handled = true; }
  });
  if (handled) return;
  if (point.x < 900 && point.y > 62) {
    const tile = screenToTile(point.x, point.y + 10);
    if (tile.x >= 0 && tile.y >= 0 && tile.x < view.state.map.width && tile.y < view.state.map.height) {
      view.cursor = tile;
      clickTile(tile);
    }
  }
}

function pressButton(id) {
  const unit = view.selected;
  if (id === 'end') { endHeroTurn(); return; }
  if (!unit || unit.side !== 'hero') return;
  if (id === 'wait') {
    unit.ap = 0;
    log(`${unit.name} waits.`);
    afterHeroAction(unit);
    return;
  }
  view.mode = id;
  sound.select();
  refreshOverlays();
}

function onMove(point) {
  if (view.screen === 'boon') {
    view.hoverCard = boonCardRects().findIndex((rect) => inRect(point, rect));
    return;
  }
  if (view.screen !== 'battle') return;
  const tile = screenToTile(point.x, point.y + 10);
  if (tile.x >= 0 && tile.y >= 0 && tile.x < view.state.map.width && tile.y < view.state.map.height) {
    if (!view.hover || view.hover.x !== tile.x || view.hover.y !== tile.y) {
      view.hover = tile;
      const occupant = unitAt(view.state.units, tile.x, tile.y);
      if (occupant) view.inspect = occupant;
      else if (view.selected) view.inspect = view.selected;
      refreshOverlays();
    }
  } else if (view.hover) {
    view.hover = null;
    refreshOverlays();
  }
}

function onKey(code) {
  sound.ensure();
  if (code === 'KeyM') { view.muted = sound.toggleMute(); return; }
  if (code === 'KeyH') { view.help = !view.help; return; }
  if (view.help) { if (code === 'Escape') view.help = false; return; }
  if (view.screen === 'title' || view.screen === 'lost' || view.screen === 'campaign-won') {
    if (code === 'Enter' || code === 'Space') startCampaign();
    return;
  }
  if (view.screen === 'boon') {
    if (code === 'Digit1') chooseBoon(0);
    if (code === 'Digit2') chooseBoon(1);
    if (code === 'Digit3') chooseBoon(2);
    return;
  }
  if (view.busy) return;
  const moves = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  if (moves[code]) {
    const [dx, dy] = moves[code];
    view.cursor = {
      x: Math.max(0, Math.min(view.state.map.width - 1, view.cursor.x + dx)),
      y: Math.max(0, Math.min(view.state.map.height - 1, view.cursor.y + dy)),
    };
    view.hover = view.cursor;
    refreshOverlays();
    return;
  }
  if (code === 'Tab') { select(nextHeroWithAp(view.selected)); return; }
  if (code === 'Enter' || code === 'Space') { clickTile(view.cursor); return; }
  if (code === 'Digit1') pressButton('move');
  if (code === 'Digit2') pressButton('attack');
  if (code === 'Digit3') pressButton('ability');
  if (code === 'Digit4') pressButton('wait');
  if (code === 'KeyE') endHeroTurn();
  if (code === 'Escape') { view.mode = 'move'; refreshOverlays(); }
}

attachInput(canvas, {
  onClick, onMove, onKey,
  onResize: () => { dpr = fitCanvas(canvas); },
});

// Screenshot staging (?shot=cover|nova|campaign|boss) builds a real,
// playable mid-battle state through the same state functions.
if (params.get('shot')) {
  stageShot({
    view, rng, startCampaign, select, refreshOverlays, showBanner, log,
    burst, floater, syncRenderPositions,
    setBattle(index) {
      view.campaign.battleIndex = index;
      view.state = startBattle(view.campaign);
      syncRenderPositions();
      view.screen = 'battle';
    },
  }, params.get('shot'));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  view.time += dt;
  for (const unit of view.state.units) {
    if (unit.flash > 0) unit.flash -= dt;
  }
  view.particles = view.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    return p.life > 0;
  });
  view.floaters = view.floaters.filter((f) => {
    f.life -= dt;
    f.y -= 34 * dt;
    return f.life > 0;
  });
  if (view.banner) {
    view.banner.life -= dt;
    if (view.banner.life <= 0) view.banner = null;
  }
  if (Math.random() < dt * 2.2) { // drifting embers over the island
    view.particles.push({
      x: 120 + Math.random() * 740, y: 520, vx: 14 + Math.random() * 22,
      vy: -34 - Math.random() * 30, size: 1.6 + Math.random() * 2.4,
      life: 2.6, color: '#ffb703',
    });
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (view.shake > 0) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
    view.shake = Math.max(0, view.shake - dt * 26);
  }
  drawBackdrop(ctx, view.time);
  drawBoard(ctx, view);
  drawUnitsAndFx(ctx, view);
  if (view.screen === 'title') drawTitle(ctx, view);
  else if (view.screen === 'boon') { drawHud(ctx, view); drawBoons(ctx, view); }
  else if (view.screen === 'lost' || view.screen === 'campaign-won') {
    drawHud(ctx, view);
    drawEndScreen(ctx, view);
  } else drawHud(ctx, view);
  if (view.help) drawHelp(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
