// Heads-up display and screens, drawn on the same canvas: top bar with
// battle name, turn and objective; turn-order chips; the right-hand
// unit card with stats, terrain and the attack forecast; action
// buttons; squad cards and battle log along the bottom; and the title,
// help, boon-choice and victory/defeat screens.

import { PALETTE, VIEW } from './config.js';
import { terrainAt } from './board.js';
import { drawUnit, roundRect } from './render.js';

export const PANEL = { x: 900, y: 74, w: 368, h: 714 };
export const START_BUTTON = { x: 490, y: 612, w: 300, h: 64 };

function panel(ctx, x, y, w, h, fill = 'rgba(255,246,227,0.94)') {
  ctx.fillStyle = 'rgba(18,40,52,0.35)';
  roundRect(ctx, x + 3, y + 5, w, h, 16); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(38,48,59,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = PALETTE.ink, weight = 700, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

function wrapText(ctx, str, x, y, maxWidth, size, color, weight = 500, lineHeight = null) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color, weight);
      line = word;
      cy += lineHeight || size * 1.3;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color, weight);
  return cy;
}

export function actionButtons(view) {
  const unit = view.selected;
  const heroTurn = view.state.phase === 'hero' && !view.busy && view.screen === 'battle';
  const canAct = heroTurn && unit && unit.side === 'hero' && unit.alive && unit.ap > 0;
  const abilityReady = canAct && unit.ability && unit.cooldown === 0;
  const x = PANEL.x + 18, w = (PANEL.w - 48) / 2, h = 52, y0 = 464;
  return [
    { id: 'move', label: 'Move', hotkey: '1', x, y: y0, w, h, enabled: canAct,
      active: view.mode === 'move' },
    { id: 'attack', label: 'Attack', hotkey: '2', x: x + w + 12, y: y0, w, h, enabled: canAct,
      active: view.mode === 'attack' },
    { id: 'ability', label: unit && unit.ability ? unit.ability.name : 'Ability', hotkey: '3',
      x, y: y0 + h + 10, w, h, enabled: abilityReady, active: view.mode === 'ability',
      note: unit && unit.cooldown > 0 ? `ready in ${unit.cooldown}` : '' },
    { id: 'wait', label: 'Wait', hotkey: '4', x: x + w + 12, y: y0 + h + 10, w, h,
      enabled: heroTurn && unit && unit.side === 'hero' && unit.ap > 0 },
    { id: 'end', label: 'END TURN', hotkey: 'E', x, y: y0 + (h + 10) * 2, w: PANEL.w - 36, h: 56,
      enabled: heroTurn, primary: true },
  ];
}

export function squadCardRects() {
  return Array.from({ length: 5 }, (_, i) => ({ x: 16 + i * 176, y: 584, w: 166, h: 96 }));
}

export function boonCardRects() {
  return Array.from({ length: 3 }, (_, i) => ({ x: 190 + i * 310, y: 300, w: 286, h: 300 }));
}

function drawTopBar(ctx, view) {
  ctx.fillStyle = 'rgba(18,48,64,0.88)';
  ctx.fillRect(0, 0, VIEW.width, 62);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, 62, VIEW.width, 3);
  text(ctx, 'EMBERFALL TACTICS', 18, 40, 25, '#ffd166', 900);
  text(ctx, view.state.spec.name, 330, 27, 17, '#ffffff', 800);
  text(ctx, view.state.spec.objective, 330, 50, 14.5, '#bfe3ea', 600);
  const phase = view.state.phase === 'hero' ? 'YOUR TURN' : 'ENEMY TURN';
  ctx.fillStyle = view.state.phase === 'hero' ? '#2e7fc2' : '#c7431f';
  roundRect(ctx, 1010, 10, 252, 42, 12); ctx.fill();
  text(ctx, `Turn ${view.state.turn} · ${phase}`, 1136, 38, 19, '#ffffff', 900, 'center');
}

function drawTurnOrder(ctx, view) {
  // Initiative strip: heroes first, then foes, dead units faded out.
  const units = [...view.state.units].sort((a, b) =>
    (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  let x = 16;
  const y = 74;
  text(ctx, 'TURN ORDER', x, y + 13, 12, 'rgba(255,246,227,0.95)', 900);
  x += 104;
  for (const unit of units) {
    ctx.globalAlpha = unit.alive ? 1 : 0.32;
    ctx.fillStyle = unit.side === 'hero' ? '#2e7fc2' : '#c7431f';
    roundRect(ctx, x, y, 54, 34, 9); ctx.fill();
    if (view.selected === unit) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
      roundRect(ctx, x, y, 54, 34, 9); ctx.stroke();
    }
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(x + 16, y + 15, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath(); ctx.arc(x + 16, y + 13, 6.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${unit.hp}`, x + 30, y + 20, 14, '#ffffff', 900);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 5, y + 27, 44, 4);
    ctx.fillStyle = '#58cc7a';
    ctx.fillRect(x + 5, y + 27, 44 * Math.max(0, unit.hp / unit.maxHp), 4);
    ctx.globalAlpha = 1;
    x += 60;
  }
}

function drawUnitCard(ctx, view) {
  const unit = view.inspect || view.selected;
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  if (!unit) {
    text(ctx, 'Select a hero', PANEL.x + 20, PANEL.y + 44, 22, PALETTE.ink, 900);
    wrapText(ctx, 'Click a blue hero, or press Tab to cycle. Blue tiles are movement, red tiles are attack range. Cover, high ground and flanking change the odds — the forecast always shows why.',
      PANEL.x + 20, PANEL.y + 78, PANEL.w - 40, 16, '#4a5568', 500, 23);
    return;
  }
  const x = PANEL.x + 20;
  // Portrait disc + names.
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.arc(x + 30, PANEL.y + 42, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#2e7fc2' : '#c7431f';
  ctx.lineWidth = 4; ctx.stroke();
  const portrait = { ...unit, fx: 0, fy: 0, ap: 0, hp: unit.hp, flash: 0, swing: 0, drawScale: 0.8 };
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 30, PANEL.y + 42, 28, 0, Math.PI * 2); ctx.clip();
  drawUnit(ctx, portrait, x + 30, PANEL.y + 58, view.time);
  ctx.restore();
  text(ctx, unit.name, x + 74, PANEL.y + 38, 25, PALETTE.ink, 900);
  text(ctx, `${unit.title} · Lv ${unit.level}${unit.boss ? ' · BOSS' : ''}`,
    x + 74, PANEL.y + 62, 15.5, unit.side === 'hero' ? '#1d5a8f' : '#a8321f', 800);

  // HP bar.
  const barY = PANEL.y + 84;
  ctx.fillStyle = 'rgba(38,48,59,0.18)';
  roundRect(ctx, x, barY, PANEL.w - 40, 20, 8); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#3fae5f' : frac > 0.25 ? '#e8a33d' : '#e4572e';
  if (frac > 0) { roundRect(ctx, x, barY, (PANEL.w - 40) * frac, 20, 8); ctx.fill(); }
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, x + (PANEL.w - 40) / 2, barY + 15, 14.5, '#ffffff', 900, 'center');

  const terrain = terrainAt(view.state.map, unit.x, unit.y);
  const stats = [
    ['ATK', unit.atk], ['ARMOUR', unit.def], ['MOVE', unit.move],
    ['RANGE', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}-${unit.range[1]}`],
    ['AP', `${unit.ap} / 2`], ['TERRAIN', terrain.name],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + (i % 3) * 112, sy = barY + 46 + Math.floor(i / 3) * 52;
    ctx.fillStyle = 'rgba(232,163,61,0.16)';
    roundRect(ctx, sx, sy, 104, 44, 10); ctx.fill();
    text(ctx, label, sx + 52, sy + 17, 11.5, '#8a6a35', 900, 'center');
    text(ctx, `${value}`, sx + 52, sy + 37, 17, PALETTE.ink, 900, 'center');
  });

  let cy = barY + 162;
  if (terrain.cover) { text(ctx, `Cover: enemies hit at -${terrain.cover}%`, x, cy, 15, '#1f7a55', 800); cy += 22; }
  if (terrain.height) { text(ctx, 'High ground: +15% hit, +2 damage', x, cy, 15, '#a86a12', 800); cy += 22; }
  if (terrain.hazard) { text(ctx, `Ember crack: burns ${terrain.hazard} at turn end!`, x, cy, 15, '#c7431f', 800); cy += 22; }
  if (terrain.mend) { text(ctx, `Tide shrine: heals ${terrain.mend} at turn end`, x, cy, 15, '#177e89', 800); cy += 22; }
  if (unit.stunned) { text(ctx, 'STUNNED — loses its next turn', x, cy, 15, '#7b2d5b', 900); cy += 22; }

  if (unit.ability) {
    ctx.fillStyle = unit.cooldown === 0 ? 'rgba(46,127,194,0.14)' : 'rgba(38,48,59,0.08)';
    roundRect(ctx, x, 352, PANEL.w - 40, 92, 12); ctx.fill();
    text(ctx, `★ ${unit.ability.name}`, x + 14, 378, 18, '#1d5a8f', 900);
    text(ctx, unit.cooldown === 0 ? 'READY' : `cooldown ${unit.cooldown}`,
      x + PANEL.w - 54, 378, 13.5, unit.cooldown === 0 ? '#1f7a55' : '#8a6a35', 900, 'right');
    wrapText(ctx, unit.ability.text, x + 14, 402, PANEL.w - 68, 15, '#4a5568', 600, 20);
  } else if (unit.side === 'foe') {
    ctx.fillStyle = 'rgba(199,67,31,0.12)';
    roundRect(ctx, x, 352, PANEL.w - 40, 92, 12); ctx.fill();
    text(ctx, '⚠ Threat assessment', x + 14, 378, 18, '#a8321f', 900);
    wrapText(ctx, `Moves ${unit.move}, strikes at range ${unit.range[0]}-${unit.range[1]} for about ${unit.atk} damage. It will use cover and hunt your wounded — keep Mira and Sol out of reach.`,
      x + 14, 402, PANEL.w - 68, 15, '#4a5568', 600, 20);
  }
}

function drawForecast(ctx, view) {
  const f = view.forecast;
  if (!f) return;
  const x = PANEL.x + 20, y = 352;
  ctx.fillStyle = '#26303b';
  roundRect(ctx, x, y, PANEL.w - 40, 96, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
  if (f.heal) {
    text(ctx, `Mend ${f.target.name}: +${f.heal} HP`, x + 14, y + 32, 19, '#7bf1d3', 900);
    text(ctx, 'Click to confirm · Esc to cancel', x + 14, y + 62, 14.5, '#bfe3ea', 600);
    return;
  }
  text(ctx, `${f.attacker.name} → ${f.target.name}`, x + 14, y + 28, 18, '#ffffff', 900);
  text(ctx, `${f.hit}% hit`, x + 14, y + 58, 24, f.hit >= 75 ? '#58cc7a' : f.hit >= 50 ? '#ffd166' : '#ff8fa3', 900);
  text(ctx, `${f.dmgMin}-${f.dmgMax} dmg`, x + 128, y + 58, 21, '#ffffff', 900);
  if (f.crit > 5) text(ctx, `${f.crit}% crit`, x + 248, y + 58, 17, '#ffd166', 900);
  const mods = f.mods.map((m) => m.label).join(' · ');
  text(ctx, f.kills ? 'LETHAL — this can finish them!' : (mods || 'Clean shot'),
    x + 14, y + 84, 14.5, f.kills ? '#ff8fa3' : '#bfe3ea', 800);
}

function drawButtons(ctx, view) {
  for (const btn of actionButtons(view)) {
    ctx.globalAlpha = btn.enabled ? 1 : 0.42;
    ctx.fillStyle = btn.primary ? '#c7431f' : btn.active ? '#2e7fc2' : '#ffffff';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 13); ctx.fill();
    ctx.strokeStyle = btn.active || btn.primary ? 'rgba(0,0,0,0.25)' : 'rgba(38,48,59,0.35)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + (btn.note ? 24 : btn.h / 2 + 7),
      btn.primary ? 21 : 17.5, btn.primary || btn.active ? '#ffffff' : PALETTE.ink, 900, 'center');
    if (btn.note) text(ctx, btn.note, btn.x + btn.w / 2, btn.y + 42, 12.5, '#8a6a35', 700, 'center');
    ctx.fillStyle = btn.primary || btn.active ? 'rgba(255,255,255,0.28)' : 'rgba(38,48,59,0.12)';
    roundRect(ctx, btn.x + 7, btn.y + 7, 24, 20, 6); ctx.fill();
    text(ctx, btn.hotkey, btn.x + 19, btn.y + 22, 12.5,
      btn.primary || btn.active ? '#ffffff' : '#4a5568', 900, 'center');
    ctx.globalAlpha = 1;
  }
  // Terrain legend: the rules of position, always on screen.
  const lx = PANEL.x + 18, ly = 660;
  ctx.fillStyle = 'rgba(38,48,59,0.07)';
  roundRect(ctx, lx, ly, PANEL.w - 36, 92, 12); ctx.fill();
  const legend = [
    ['#2e8b6e', 'Palm grove: cover −25% hit'],
    ['#e6b558', 'Sun terrace: high ground +15% / +2'],
    ['#e4572e', 'Ember crack: burns 3 · Shrine heals 4'],
    ['#7b2d5b', 'Flank with an ally opposite: crits!'],
  ];
  legend.forEach(([color, label], i) => {
    ctx.fillStyle = color;
    roundRect(ctx, lx + 14, ly + 12 + i * 20, 14, 14, 4); ctx.fill();
    text(ctx, label, lx + 38, ly + 24 + i * 20, 14.5, '#33414f', 700);
  });
  text(ctx, view.muted ? 'Sound off (M)' : 'Sound on (M) · Help (H)',
    PANEL.x + PANEL.w / 2, 776, 13.5, '#6b7a89', 700, 'center');
}

function drawSquadAndLog(ctx, view) {
  const heroes = view.state.units.filter((u) => u.side === 'hero');
  squadCardRects().forEach((rect, i) => {
    const unit = heroes[i];
    if (!unit) return;
    ctx.globalAlpha = unit.alive ? 1 : 0.45;
    panel(ctx, rect.x, rect.y, rect.w, rect.h,
      view.selected === unit ? 'rgba(255,236,190,0.97)' : 'rgba(255,246,227,0.92)');
    if (view.selected === unit) {
      ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 3.5;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.stroke();
    }
    ctx.fillStyle = unit.cls === 'cleric' ? unit.accent : unit.color;
    ctx.beginPath(); ctx.arc(rect.x + 26, rect.y + 28, 19, 0, Math.PI * 2); ctx.fill();
    text(ctx, unit.name[0], rect.x + 26, rect.y + 35, 19, '#ffffff', 900, 'center');
    text(ctx, unit.name, rect.x + 52, rect.y + 26, 18, PALETTE.ink, 900);
    text(ctx, unit.title, rect.x + 52, rect.y + 46, 13, '#6b7a89', 700);
    ctx.fillStyle = 'rgba(38,48,59,0.18)';
    roundRect(ctx, rect.x + 12, rect.y + 58, rect.w - 24, 12, 6); ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#3fae5f' : frac > 0.25 ? '#e8a33d' : '#e4572e';
    if (frac > 0) { roundRect(ctx, rect.x + 12, rect.y + 58, (rect.w - 24) * frac, 12, 6); ctx.fill(); }
    text(ctx, `${unit.hp}/${unit.maxHp}`, rect.x + 12, rect.y + 88, 13.5, '#4a5568', 800);
    for (let p = 0; p < 2; p++) {
      ctx.fillStyle = unit.ap > p ? '#e8a33d' : 'rgba(38,48,59,0.2)';
      ctx.beginPath(); ctx.arc(rect.x + rect.w - 34 + p * 18, rect.y + 84, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  const lines = view.state.log.slice(-3);
  lines.forEach((line, i) => {
    text(ctx, line, 18, 706 + i * 24, 15.5, 'rgba(255,246,227,0.96)', 650);
  });
  text(ctx, 'Click hero → blue tile moves · red tile attacks · Tab cycle · E end turn · Arrows + Enter work too',
    18, 782, 14, 'rgba(191,227,234,0.95)', 700);
}

export function drawHud(ctx, view) {
  drawTopBar(ctx, view);
  drawTurnOrder(ctx, view);
  drawUnitCard(ctx, view);
  drawForecast(ctx, view);
  drawButtons(ctx, view);
  drawSquadAndLog(ctx, view);
  if (view.banner) {
    const alpha = Math.max(0, Math.min(1, view.banner.life));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = view.banner.color;
    roundRect(ctx, 250, 492, 420, 68, 18); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5; ctx.stroke();
    text(ctx, view.banner.text, 460, 537, 34, '#ffffff', 900, 'center');
    ctx.globalAlpha = 1;
  }
}

// --- Screens -------------------------------------------------------------

export function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(12,38,52,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'EMBERFALL', VIEW.width / 2, 168, 92, '#fff6e3', 900, 'center');
  text(ctx, 'T A C T I C S', VIEW.width / 2, 226, 44, '#ffd166', 900, 'center');
  text(ctx, 'The Sunken Crown · four battles · five heroes · one burning island',
    VIEW.width / 2, 268, 21, '#dff3f5', 700, 'center');
  // Hero line-up.
  const heroes = view.state.units.filter((u) => u.side === 'hero');
  heroes.forEach((unit, i) => {
    const x = 400 + i * 122;
    drawUnit(ctx, { ...unit, ap: 2 }, x, 420, view.time + i * 0.4);
    text(ctx, unit.name, x, 478, 17, '#ffffff', 900, 'center');
    text(ctx, unit.title, x, 500, 13.5, '#bfe3ea', 700, 'center');
  });
  panel(ctx, 330, 522, 620, 72);
  wrapText(ctx, 'Move on blue tiles, strike red ones. Palm groves give cover, terraces give high ground, ember cracks burn, flanks crit. Every hero has 2 action points — spend them wisely.',
    356, 548, 568, 16.5, '#4a5568', 600, 23);
  ctx.fillStyle = '#c7431f';
  roundRect(ctx, START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '▶  BEGIN THE CAMPAIGN', VIEW.width / 2, START_BUTTON.y + 41, 23, '#ffffff', 900, 'center');
  text(ctx, 'Mouse + keyboard · M sound · H help', VIEW.width / 2, 716, 15, '#bfe3ea', 700, 'center');
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(12,38,52,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 110, 680, 580);
  text(ctx, 'How to play', 340, 168, 34, PALETTE.ink, 900);
  const rows = [
    ['Select', 'Click a hero, a squad card, or press Tab.'],
    ['Move (1)', 'Blue tiles. Groves and terraces cost 2 movement.'],
    ['Attack (2)', 'Red tiles. The forecast shows hit %, damage and why.'],
    ['Ability (3)', 'Slam stuns, Pierce ignores cover, Nova blasts 3x3,'],
    ['', 'Mend heals, Shadowstep teleports. Watch cooldowns.'],
    ['Action points', '2 per hero: move + act, act + move, or move twice.'],
    ['Cover', 'Palm grove -25% to be hit. Shrine -10% and heals.'],
    ['High ground', 'Sun terrace: +15% hit and +2 damage downward.'],
    ['Flanking', 'Attack with an ally opposite: +20% hit, crits, +3 dmg.'],
    ['Ember cracks', 'Burn for 3 if you end your turn standing on one.'],
    ['End turn (E)', 'Then the Ember Court moves. Survive, adapt, win.'],
    ['Campaign', 'Four battles. Pick a boon after each victory.'],
  ];
  rows.forEach(([key, value], i) => {
    text(ctx, key, 340, 214 + i * 36, 17, '#a8321f', 900);
    text(ctx, value, 510, 214 + i * 36, 16.5, '#33414f', 600);
  });
  text(ctx, 'Press H or Esc to close', VIEW.width / 2, 664, 16, '#6b7a89', 800, 'center');
}

const BOON_ICONS = { heart: '♥', sword: '⚔', boot: '➤', shield: '⛨', star: '★', wind: '≋' };

export function drawBoons(ctx, view) {
  ctx.fillStyle = 'rgba(12,38,52,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'VICTORY!', VIEW.width / 2, 150, 64, '#ffd166', 900, 'center');
  text(ctx, `${view.state.spec.name} is yours. Choose a boon before the next battle.`,
    VIEW.width / 2, 196, 21, '#ffffff', 700, 'center');
  text(ctx, 'The squad levels up either way.', VIEW.width / 2, 228, 16.5, '#bfe3ea', 600, 'center');
  boonCardRects().forEach((rect, i) => {
    const boon = view.boonChoices[i];
    if (!boon) return;
    const hovered = view.hoverCard === i;
    panel(ctx, rect.x, rect.y - (hovered ? 10 : 0), rect.w, rect.h,
      hovered ? 'rgba(255,236,190,0.98)' : 'rgba(255,246,227,0.95)');
    if (hovered) {
      ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 4;
      roundRect(ctx, rect.x, rect.y - 10, rect.w, rect.h, 16); ctx.stroke();
    }
    const cy = rect.y - (hovered ? 10 : 0);
    ctx.fillStyle = '#c7431f';
    ctx.beginPath(); ctx.arc(rect.x + rect.w / 2, cy + 84, 46, 0, Math.PI * 2); ctx.fill();
    text(ctx, BOON_ICONS[boon.icon] || '★', rect.x + rect.w / 2, cy + 102, 52, '#ffffff', 900, 'center');
    text(ctx, boon.name, rect.x + rect.w / 2, cy + 178, 26, PALETTE.ink, 900, 'center');
    ctx.font = '600 17px system-ui, sans-serif';
    const words = boon.text.split(' ');
    let line = '', ly = cy + 214;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > rect.w - 52 && line) {
        text(ctx, line, rect.x + rect.w / 2, ly, 17, '#4a5568', 600, 'center');
        line = word; ly += 25;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) text(ctx, line, rect.x + rect.w / 2, ly, 17, '#4a5568', 600, 'center');
    text(ctx, `Press ${i + 1}`, rect.x + rect.w / 2, cy + rect.h - 24, 14.5, '#8a6a35', 800, 'center');
  });
}

export function drawEndScreen(ctx, view) {
  ctx.fillStyle = 'rgba(12,38,52,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const won = view.screen === 'campaign-won';
  text(ctx, won ? 'THE CROWN IS YOURS' : 'THE EMBER COURT PREVAILS',
    VIEW.width / 2, 250, won ? 62 : 54, won ? '#ffd166' : '#ff8fa3', 900, 'center');
  text(ctx, won
    ? 'Queen Vexalia falls, the harbour bells ring, and Emberfall is free.'
    : `Your squad fell in ${view.state.spec.name} on turn ${view.state.turn}. The island remembers.`,
    VIEW.width / 2, 306, 21, '#ffffff', 700, 'center');
  const heroes = view.state.units.filter((u) => u.side === 'hero');
  heroes.forEach((unit, i) => {
    const x = 400 + i * 122;
    drawUnit(ctx, { ...unit, ap: 0 }, x, 470, view.time + i * 0.4);
    text(ctx, unit.alive ? `${unit.name} · ${unit.hp} HP` : `${unit.name} · fallen`,
      x, 528, 15.5, '#ffffff', 800, 'center');
  });
  ctx.fillStyle = '#c7431f';
  roundRect(ctx, START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, won ? '▶  PLAY AGAIN' : '▶  RETRY THE CAMPAIGN',
    VIEW.width / 2, START_BUTTON.y + 41, 22, '#ffffff', 900, 'center');
}
