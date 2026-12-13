// Emberfall Tactics — all tuning data in one place: palette, terrain,
// hero classes, enemy kinds, the four campaign battles and boons.
// Pure data, no DOM: the headless simulator imports this file too.

export const VIEW = { width: 1280, height: 800 };
export const BOARD = { tileW: 88, tileH: 44, originX: 432, originY: 96 };

export const PALETTE = {
  ink: '#26303b', cream: '#fff6e3', parchment: '#f7e8c8', gold: '#e8a33d',
  azure: '#2e7fc2', azureDark: '#1d5a8f', coral: '#e4572e', plum: '#7b2d5b',
  teal: '#177e89', sea: '#1b6f7d', seaDeep: '#123f52', leaf: '#2e8b6e',
  sand: '#eed9a4', meadowA: '#8fce6e', meadowB: '#7dc45f',
};

// Terrain: moveCost Infinity = impassable. cover lowers the chance to be
// hit, height raises the attacker's hit chance and damage, hazard burns
// a unit that ends its side's turn standing on it, mend heals instead.
export const TERRAIN = {
  '.': { name: 'Meadow', moveCost: 1, cover: 0, height: 0 },
  s: { name: 'Sand', moveCost: 1, cover: 0, height: 0 },
  f: { name: 'Palm grove', moveCost: 2, cover: 25, height: 0 },
  r: { name: 'Coral rock', moveCost: Infinity, cover: 0, height: 1, blocked: true },
  h: { name: 'Sun terrace', moveCost: 2, cover: 0, height: 1 },
  e: { name: 'Ember crack', moveCost: 1, cover: 0, height: 0, hazard: 3 },
  w: { name: 'Lagoon', moveCost: Infinity, cover: 0, height: 0, blocked: true },
  '*': { name: 'Tide shrine', moveCost: 1, cover: 10, height: 0, mend: 4 },
};

// Five heroes, five jobs. range is [min, max] in Manhattan tiles.
// Every unit gets 2 action points: moving costs 1, acting costs 1,
// so move-then-strike, strike-then-retreat and double-move all work.
export const CLASSES = {
  knight: {
    name: 'Knight', hero: 'Bram', hp: 34, atk: 10, def: 3, move: 4, range: [1, 1],
    color: '#2e7fc2', accent: '#ffd166', weapon: 'sword',
    ability: { id: 'slam', name: 'Shield Slam', cooldown: 3, range: [1, 1],
      text: 'Heavy blow: +4 damage and stuns the target for a turn.' },
    blurb: 'Armoured wall. Holds the line, stuns brutes.',
  },
  archer: {
    name: 'Archer', hero: 'Wren', hp: 23, atk: 9, def: 1, move: 4, range: [2, 3],
    color: '#2e8b6e', accent: '#f4e285', weapon: 'bow',
    ability: { id: 'pierce', name: 'Piercing Shot', cooldown: 3, range: [2, 4],
      text: 'Ignores cover and armour. Cannot miss from high ground.' },
    blurb: 'Long bow. Deadly from terraces, fragile up close.',
  },
  mage: {
    name: 'Ember Mage', hero: 'Sol', hp: 21, atk: 11, def: 0, move: 3, range: [1, 2],
    color: '#e4572e', accent: '#ffd166', weapon: 'staff',
    ability: { id: 'nova', name: 'Ember Nova', cooldown: 4, range: [1, 3], aoe: 1,
      text: 'Blasts a 3x3 area. Friendly fire is real. Aim carefully.' },
    blurb: 'Glass cannon. One nova can end a clustered fight.',
  },
  cleric: {
    name: 'Tide Cleric', hero: 'Mira', hp: 25, atk: 7, def: 1, move: 4, range: [1, 2],
    color: '#f2f0e6', accent: '#2e7fc2', weapon: 'mace',
    ability: { id: 'mend', name: 'Tide Mend', cooldown: 2, range: [0, 3], heal: 12,
      text: 'Heal an ally for 12 and clear stun.' },
    blurb: 'Keeps heroes standing. Her mend wins long fights.',
  },
  rogue: {
    name: 'Rogue', hero: 'Pip', hp: 24, atk: 9, def: 1, move: 6, range: [1, 1],
    color: '#5b4b8a', accent: '#7bf1d3', weapon: 'dagger',
    ability: { id: 'shadow', name: 'Shadowstep', cooldown: 3, range: [1, 4], teleport: true,
      text: 'Blink to any tile within 4. Then strike from the flank.' },
    blurb: 'Fastest feet on the island. Flanks are crits.',
  },
};

export const ENEMIES = {
  skirmisher: { name: 'Ember Skirmisher', hp: 15, atk: 6, def: 0, move: 5, range: [1, 1],
    color: '#b83a5e', accent: '#ffb3c6', weapon: 'dagger' },
  brute: { name: 'Cinder Brute', hp: 30, atk: 9, def: 2, move: 3, range: [1, 1],
    color: '#7b2d5b', accent: '#ff8fa3', weapon: 'club' },
  spitter: { name: 'Ash Spitter', hp: 16, atk: 7, def: 0, move: 3, range: [2, 3],
    color: '#c75b39', accent: '#ffd166', weapon: 'staff' },
  hexer: { name: 'Court Hexer', hp: 18, atk: 8, def: 1, move: 4, range: [1, 2],
    color: '#4a2c6d', accent: '#c77dff', weapon: 'staff' },
  boss: { name: 'Queen Vexalia', hp: 42, atk: 11, def: 3, move: 4, range: [1, 2],
    color: '#8e1f4f', accent: '#ffd166', weapon: 'staff', boss: true },
};

// Four hand-built battles. Map legend: . meadow  s sand  f palm grove
// (cover)  r coral rock (blocked)  h sun terrace (high)  e ember crack
// (hazard)  w lagoon (blocked)  * tide shrine (heals).
export const BATTLES = [
  {
    name: 'Battle 1 · Landing at Dawn',
    objective: 'Defeat the Ember Court patrol',
    intro: 'The Court burned the harbour at dawn. Take the beach back.',
    map: [
      'ss..f...f..',
      's....rr..f.',
      '..f....h...',
      '....e......',
      's.*...rr.f.',
      '....e......',
      '..f....h...',
      's....rr..f.',
      'ss..f...f..',
    ],
    heroes: [[0, 2], [0, 4], [1, 6], [0, 6], [1, 2]],
    foes: [['skirmisher', 9, 2], ['skirmisher', 10, 5], ['spitter', 9, 6], ['brute', 8, 4]],
  },
  {
    name: 'Battle 2 · The Palm Ambush',
    objective: 'Survive the ambush — rout every attacker',
    intro: 'Groves hide more than shade. Watch the cover, use it first.',
    map: [
      '.ff...f.ff.',
      'f...rr...f.',
      '..h....h...',
      '.f..ee...f.',
      '....**.....',
      '.f..ee...f.',
      '..h....h...',
      'f...rr...f.',
      '.ff...f.ff.',
    ],
    heroes: [[0, 3], [1, 4], [0, 5], [1, 3], [1, 5]],
    foes: [['skirmisher', 9, 1], ['skirmisher', 9, 7], ['spitter', 10, 4],
      ['hexer', 8, 4], ['brute', 7, 4], ['skirmisher', 10, 2]],
  },
  {
    name: 'Battle 3 · Ember Terraces',
    objective: 'Climb the terraces and break the Court line',
    intro: 'High ground wins wars. The cracks between will burn anyone.',
    map: [
      '..hh..ee.h.',
      '.h..rr..h..',
      '..f....f...',
      'w...ee...w.',
      'w..h**h..w.',
      'w...ee...w.',
      '..f....f...',
      '.h..rr..h..',
      '..hh..ee.h.',
    ],
    heroes: [[1, 3], [1, 4], [2, 6], [1, 5], [2, 2]],
    foes: [['brute', 8, 3], ['brute', 8, 5], ['spitter', 9, 1], ['spitter', 9, 7],
      ['hexer', 10, 4], ['skirmisher', 7, 4]],
  },
  {
    name: 'Final Battle · The Sunken Crown',
    objective: 'Defeat Queen Vexalia and her court',
    intro: 'She wears the crown your island drowned for. Take it back.',
    map: [
      'f...hh...f.',
      '..r....r...',
      '.f..ee..f..',
      '...h..h....',
      's.*.ee.*.s.',
      '...h..h....',
      '.f..ee..f..',
      '..r....r...',
      'f...hh...f.',
    ],
    heroes: [[0, 2], [0, 4], [1, 6], [0, 6], [1, 2]],
    foes: [['boss', 9, 4], ['hexer', 8, 2], ['hexer', 8, 6], ['brute', 7, 4],
      ['skirmisher', 9, 1], ['spitter', 10, 4]],
  },
];

export const HERO_ORDER = ['knight', 'archer', 'mage', 'cleric', 'rogue'];

// Between battles the party picks one boon. Effects are applied in
// state.js; ids here are the contract.
export const BOONS = [
  { id: 'vigor', name: 'Island Vigor', icon: 'heart', text: 'Every hero +6 max HP and fully healed.' },
  { id: 'edge', name: 'Sharpened Edge', icon: 'sword', text: 'Every hero +2 attack, forever.' },
  { id: 'boots', name: 'Tide Boots', icon: 'boot', text: 'Every hero +1 movement.' },
  { id: 'ward', name: 'Coral Ward', icon: 'shield', text: 'Every hero +1 armour.' },
  { id: 'focus', name: 'Ember Focus', icon: 'star', text: 'Abilities cool down 1 turn faster (min 1).' },
  { id: 'second', name: 'Second Wind', icon: 'wind', text: 'Heroes heal 3 HP at the start of your turn.' },
];
