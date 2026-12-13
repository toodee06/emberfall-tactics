// Screenshot staging (?shot=cover|nova|campaign|boss). Each shot is a
// real playable state built with the game's own state functions —
// units moved, wounded and selected mid-battle — never a mock-up.
// The cover is a mid-battle flank with movement and attack overlays,
// a forecast, damage numbers and the turn banner all on screen.

import { BOONS } from './config.js';
import { tileToScreen } from './render.js';

function place(game, unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.fx = x; unit.fy = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function hero(game, cls) {
  return game.view.state.units.find((u) => u.side === 'hero' && u.cls === cls);
}

function foes(game) {
  return game.view.state.units.filter((u) => u.side === 'foe');
}

function stickyFloater(game, unit, text, color, big = false) {
  const { x, y } = tileToScreen(game.view.state.map, unit.x, unit.y);
  game.view.floaters.push({ x, y: y - 92, text, color, big, life: 99 });
}

function stageCover(game) {
  game.setBattle(2); // Ember Terraces: terraces, shrines, ember cracks
  const view = game.view;
  view.state.turn = 3;
  const knight = place(game, hero(game, 'knight'), 6, 4, 24);
  place(game, hero(game, 'archer'), 3, 4, 20);
  place(game, hero(game, 'mage'), 3, 3, 15);
  place(game, hero(game, 'cleric'), 4, 4, 22);
  place(game, hero(game, 'rogue'), 7, 5, 17);
  const [brute, , spitter, , hexer, skirmisher] = foes(game);
  place(game, brute, 7, 4, 16);
  place(game, spitter, 8, 2, 17);
  place(game, hexer, 8, 4, 19);
  place(game, skirmisher, 7, 6, 11);
  hero(game, 'archer').ap = 1;
  hero(game, 'mage').cooldown = 2;
  view.state.log = [
    'Wren takes the sun terrace. High ground!',
    'Pip slips behind the Cinder Brute — flanking!',
    'Bram, strike now: the forecast is in your favour.',
  ];
  game.select(knight);
  view.hover = { x: 7, y: 4 };
  view.inspect = brute;
  game.refreshOverlays();
  game.showBanner('YOUR TURN · 3', '#2e7fc2');
  view.banner.life = 99;
  stickyFloater(game, brute, '-9', '#ffffff');
  stickyFloater(game, knight, 'MISS', '#bfe3ea');
  const p = tileToScreen(view.state.map, brute.x, brute.y);
  game.burst(p.x, p.y - 36, ['#ffd166', '#e4572e', '#ffffff'], 22, 150);
  view.particles.forEach((particle) => { particle.life = 99; particle.vy = 0; particle.vx *= 0.2; });
}

function stageNova(game) {
  game.setBattle(1); // The Palm Ambush
  const view = game.view;
  view.state.turn = 2;
  place(game, hero(game, 'knight'), 5, 4, 26);
  place(game, hero(game, 'archer'), 3, 3, 18);
  const mage = place(game, hero(game, 'mage'), 4, 4, 18);
  place(game, hero(game, 'cleric'), 3, 5, 22);
  place(game, hero(game, 'rogue'), 6, 6, 21);
  const [skirmisher, , spitter, hexer, brute] = foes(game);
  place(game, brute, 7, 4, 21);
  place(game, hexer, 8, 4, 14);
  place(game, skirmisher, 7, 3, 16);
  place(game, spitter, 8, 5, 12);
  view.state.log = [
    'The Court clusters around the shrine. Perfect.',
    'Sol raises the Ember Nova — 3x3, friendly fire and all.',
  ];
  game.select(mage);
  view.mode = 'ability';
  view.hover = { x: 7, y: 4 };
  view.inspect = brute;
  game.refreshOverlays();
  game.showBanner('EMBER NOVA!', '#c7431f');
  view.banner.life = 99;
  const centre = tileToScreen(view.state.map, 7, 4);
  game.burst(centre.x, centre.y - 26, ['#ff9e00', '#e4572e', '#ffd166', '#ffffff'], 54, 240);
  view.particles.forEach((particle) => { particle.life = 99; particle.vy = 0; particle.vx *= 0.25; });
  stickyFloater(game, brute, '-12', '#ffd166', true);
  stickyFloater(game, hexer, '-10', '#ffffff');
}

function stageCampaign(game) {
  game.setBattle(0);
  const view = game.view;
  view.state.turn = 5;
  place(game, hero(game, 'knight'), 7, 4, 19);
  place(game, hero(game, 'archer'), 6, 3, 14);
  place(game, hero(game, 'mage'), 5, 5, 18);
  place(game, hero(game, 'cleric'), 5, 4, 22);
  place(game, hero(game, 'rogue'), 8, 5, 9);
  for (const foe of foes(game)) { foe.hp = 0; foe.alive = false; }
  view.boonChoices = [BOONS[0], BOONS[1], BOONS[4]];
  view.hoverCard = 1;
  view.screen = 'boon';
  view.state.log = ['Victory at Landing at Dawn!', 'Choose a boon for the road ahead.'];
}

function stageBoss(game) {
  game.setBattle(3); // The Sunken Crown
  const view = game.view;
  view.state.turn = 4;
  view.campaign.growth = { hp: 6, atk: 2, level: 3 };
  place(game, hero(game, 'knight'), 7, 3, 28);
  place(game, hero(game, 'archer'), 3, 2, 20);
  place(game, hero(game, 'mage'), 3, 6, 13);
  place(game, hero(game, 'cleric'), 2, 4, 22);
  const rogue = place(game, hero(game, 'rogue'), 7, 5, 15);
  const [boss, hexerA, hexerB, brute, skirmisher] = foes(game);
  place(game, boss, 9, 4, 41);
  place(game, brute, 7, 4, 19);
  place(game, hexerA, 8, 2, 19);
  place(game, hexerB, 8, 6, 12);
  place(game, skirmisher, 9, 6, 16);
  hero(game, 'mage').cooldown = 1;
  view.state.log = [
    'Queen Vexalia wears the Sunken Crown.',
    'Pip and Bram pincer her brute — flanking!',
    'Mira, keep Sol standing. The nova decides this.',
  ];
  game.select(rogue);
  view.hover = { x: 7, y: 4 };
  view.inspect = boss;
  game.refreshOverlays();
  game.showBanner('FINAL BATTLE', '#7b2d5b');
  view.banner.life = 99;
  stickyFloater(game, brute, '-11 CRIT!', '#ffd166', true);
  stickyFloater(game, hero(game, 'cleric'), '+12', '#58cc7a');
}

export function stageShot(game, name) {
  if (name === 'cover') stageCover(game);
  else if (name === 'nova') stageNova(game);
  else if (name === 'campaign') stageCampaign(game);
  else if (name === 'boss') stageBoss(game);
  else game.startCampaign();
}
