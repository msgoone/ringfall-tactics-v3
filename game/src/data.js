// FUSELINE data: hero classes, raider types, yards and draft upgrades.
// Every number here is shown on screen: fuses, blasts, ranges, gold.

export const BOARD = 8;

export const CLASSES = {
  rammer:   { name: 'Rammer',   hp: 16, move: 3, range: 1, dmg: 5, push: 2,  color: '#ffb02e', dark: '#8a5410', verb: 'PUSH 2' },
  hooker:   { name: 'Hooker',   hp: 13, move: 3, range: 3, dmg: 3, push: -2, color: '#39d0c4', dark: '#14665f', verb: 'PULL 2' },
  rifleman: { name: 'Rifleman', hp: 11, move: 2, range: 4, dmg: 4, push: 0,  color: '#7ee06b', dark: '#2f6b22', verb: 'RANGE 4' },
  sapper:   { name: 'Sapper',   hp: 14, move: 3, range: 2, dmg: 4, push: 1,  color: '#c792ff', dark: '#5b348c', verb: 'SPLASH+SHOVE' },
};

export const RAIDERS = {
  runner:  { name: 'Runner',  hp: 8,  move: 3, range: 1, dmg: 3, fuse: 2, gold: 30, color: '#ff5a3c', dark: '#7d1f0e' },
  brute:   { name: 'Brute',   hp: 16, move: 2, range: 1, dmg: 5, fuse: 4, gold: 50, color: '#e63b6e', dark: '#70142f' },
  spitter: { name: 'Spitter', hp: 10, move: 2, range: 3, dmg: 3, fuse: 3, gold: 40, color: '#ff8a2a', dark: '#7d3c08' },
};

// Terrain codes: . floor, # wall (blocks move + blast), C crate (cover -20%),
// B barrel (explodes 3x3 for 4 when hit or caught in a blast).
export const YARDS = [
  {
    name: 'Yard 1 — Powder Dock', gold: 0,
    rows: [
      '........',
      '.C....C.',
      '...BB...',
      '.#....#.',
      '.#....#.',
      '...BB...',
      '.C....C.',
      '........',
    ],
    heroes: [['rammer', 1, 6], ['hooker', 2, 7], ['rifleman', 0, 7], ['sapper', 1, 7]],
    raiders: [
      ['runner', 5, 1], ['runner', 6, 2], ['spitter', 7, 1], ['brute', 6, 0],
      ['runner', 4, 0], ['spitter', 7, 3], ['runner', 5, 3], ['brute', 7, 0],
    ],
  },
  {
    name: 'Yard 2 — Fuseworks', gold: 120,
    rows: [
      '..C..C..',
      '.#....#.',
      '..B..B..',
      'C..##..C',
      'C..##..C',
      '..B..B..',
      '.#....#.',
      '..C..C..',
    ],
    heroes: [['rammer', 0, 6], ['hooker', 1, 7], ['rifleman', 0, 7], ['sapper', 2, 7]],
    raiders: [
      ['runner', 4, 1], ['runner', 5, 2], ['spitter', 6, 1], ['brute', 7, 2],
      ['runner', 6, 3], ['spitter', 7, 4], ['brute', 5, 0], ['runner', 7, 0],
      ['spitter', 4, 0], ['runner', 6, 5],
    ],
  },
  {
    name: 'Yard 3 — The Magazine', gold: 260,
    rows: [
      '.C.BB.C.',
      '..#..#..',
      'B......B',
      '.C.##.C.',
      '.C.##.C.',
      'B......B',
      '..#..#..',
      '.C.BB.C.',
    ],
    heroes: [['rammer', 0, 6], ['hooker', 1, 7], ['rifleman', 0, 7], ['sapper', 2, 6]],
    raiders: [
      ['runner', 4, 1], ['runner', 5, 2], ['spitter', 6, 1], ['brute', 7, 2],
      ['runner', 6, 3], ['spitter', 7, 4], ['brute', 5, 0], ['runner', 7, 0],
      ['spitter', 4, 0], ['runner', 6, 5], ['brute', 7, 6], ['runner', 5, 6],
    ],
  },
];

export const UPGRADES = [
  { id: 'plating', name: 'Blast Plating', text: 'All heroes +4 max HP, heal 4', tag: '+4 HP' },
  { id: 'boots', name: 'Long Boots', text: 'All heroes +1 move every turn', tag: '+1 MOVE' },
  { id: 'snips', name: 'Fuse Snips', text: 'Weapon kills pay +20 gold, defuse splash heals 2', tag: '+20 GOLD' },
  { id: 'ram', name: 'Heavy Ram', text: 'Push and pull move raiders 1 tile farther', tag: 'PUSH +1' },
  { id: 'scope', name: 'Brass Scope', text: 'Rifleman and Hooker +1 range, +1 damage', tag: 'RANGE +1' },
  { id: 'vest', name: 'Powder Vest', text: 'Blasts deal 2 less damage to heroes', tag: 'BLAST -2' },
];

export const BLAST_DMG = 5;
export const BARREL_DMG = 4;
export const CHAIN_CUT = 1;
