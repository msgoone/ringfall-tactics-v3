// FUSELINE — every raider is a walking bomb: lit fuse, 3x3 blast.
// State, fuse clock, combat previews, enemy phase, render, audio, sim.
import { BOARD, CLASSES, RAIDERS, YARDS, UPGRADES, BLAST_DMG, BARREL_DMG, CHAIN_CUT } from './data.js';
import { rr, panel, drawHero, drawRaider, drawTerrain, spark } from './art.js';

const W = 1280, H = 720, TILE = 76, BX = 12, BY = 96;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let seed = Number(params.get('seed') || 7);
function rng() { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const key = (x, y) => x + ',' + y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD && y < BOARD;

let S = null;
let nextId = 1;
function makeUnit(side, cls, x, y) {
  const base = side === 'hero' ? CLASSES[cls] : RAIDERS[cls];
  return {
    id: nextId++, side, cls, name: base.name, x, y,
    hp: base.hp, maxhp: base.hp, move: base.move, range: base.range,
    dmg: base.dmg, push: base.push || 0, fuse: base.fuse || 0,
    gold: base.gold || 0, color: base.color, dark: base.dark,
    seed: rng() * 10, moved: false, acted: false, alive: true,
  };
}

function newGame(mode = 'campaign', yardIdx = 0, keep = null) {
  const yard = YARDS[yardIdx];
  S = {
    mode, yardIdx, turn: 1, gold: keep ? keep.gold : yard.gold,
    terrain: yard.rows.map(r => r.split('')),
    heroes: yard.heroes.map(([c, x, y]) => makeUnit('hero', c, x, y)),
    raiders: yard.raiders.map(([c, x, y]) => makeUnit('raider', c, x, y)),
    selected: null, preview: null, phase: 'player', paused: false,
    upgrades: keep ? keep.upgrades : new Set(),
    stats: keep ? keep.stats : { defused: 0, blastKills: 0, heroHits: 0 },
    floaters: [], particles: [], shake: 0, log: [],
    draft: null, rank: '', message: 'Click a hero. Blue = move, red bracket = strike.',
  };
  applyUpgrades(true);
  S.selected = S.heroes[0].id;
  log(`Yard ${yardIdx + 1}: ${S.raiders.length} walking bombs. Defuse or detonate them.`);
  return S;
}

function applyUpgrades(fresh) {
  for (const h of S.heroes) {
    const base = CLASSES[h.cls];
    h.maxhp = base.hp + (S.upgrades.has('plating') ? 4 : 0);
    if (fresh) h.hp = h.maxhp;
    h.move = base.move + (S.upgrades.has('boots') ? 1 : 0);
    h.range = base.range + (S.upgrades.has('scope') && (h.cls === 'rifleman' || h.cls === 'hooker') ? 1 : 0);
    h.dmg = base.dmg + (S.upgrades.has('scope') && (h.cls === 'rifleman' || h.cls === 'hooker') ? 1 : 0);
    h.push = base.push === 0 ? 0 : base.push + Math.sign(base.push) * (S.upgrades.has('ram') ? 1 : 0);
  }
}

function log(line) { S.log.unshift(line); S.log = S.log.slice(0, 5); }
const allUnits = () => [...S.heroes, ...S.raiders].filter(u => u.alive);
const unitAt = (x, y) => allUnits().find(u => u.x === x && u.y === y);
const selected = () => S.heroes.find(h => h.id === S.selected && h.alive);
const terrainAt = (x, y) => (inBoard(x, y) ? S.terrain[y][x] : '#');
const blocked = (x, y, self) => !inBoard(x, y) || '#CB'.includes(terrainAt(x, y)) || (unitAt(x, y) && unitAt(x, y) !== self);

function reachable(u) {
  const seen = new Map([[key(u.x, u.y), 0]]);
  const queue = [[u.x, u.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = seen.get(key(x, y));
    if (d >= u.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (seen.has(key(nx, ny)) || blocked(nx, ny, u)) continue;
      seen.set(key(nx, ny), d + 1);
      queue.push([nx, ny]);
    }
  }
  seen.delete(key(u.x, u.y));
  return seen;
}

function coverOf(target, attacker) {
  if (attacker.range <= 1) return 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (terrainAt(target.x + dx, target.y + dy) === 'C') return 20;
  }
  return 0;
}

function pushDest(attacker, target) {
  if (!attacker.push) return { x: target.x, y: target.y, steps: 0, collision: false };
  const dir = Math.sign(attacker.push);
  let dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  if (Math.abs(target.x - attacker.x) >= Math.abs(target.y - attacker.y)) dy = 0; else dx = 0;
  if (dx === 0 && dy === 0) dx = 1;
  let x = target.x, y = target.y, steps = 0, collision = false;
  for (let i = 0; i < Math.abs(attacker.push); i++) {
    const nx = x + dx * dir, ny = y + dy * dir;
    if (blocked(nx, ny, target)) { collision = true; break; }
    x = nx; y = ny; steps++;
  }
  return { x, y, steps, collision };
}

function previewOf(attacker, target) {
  const cover = coverOf(target, attacker);
  const dest = pushDest(attacker, target);
  const total = attacker.dmg + (dest.collision ? 2 : 0);
  return {
    attacker, target, cover, hit: 90 - cover, dmg: attacker.dmg,
    total, kill: total >= target.hp, dest,
    gold: total >= target.hp ? target.gold + (S.upgrades.has('snips') ? 20 : 0) : 0,
  };
}

function floater(x, y, text, color) {
  S.floaters.push({ x, y, text, color, life: 1.6 });
}
function burst(x, y, color, n = 26) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = 40 + rng() * 190;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.5 + rng() * 0.7, color, r: 2 + rng() * 4 });
  }
}
const tileCx = x => BX + x * TILE + TILE / 2;
const tileCy = y => BY + y * TILE + TILE / 2;

let audioCtx = null, muted = false;
function beep(freq, dur = 0.09, type = 'square', gain = 0.05) {
  if (muted || shot) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio is decoration */ }
}
const sfx = {
  select: () => beep(660, 0.05), move: () => beep(330, 0.06, 'triangle'),
  hit: () => beep(180, 0.12, 'sawtooth', 0.07), miss: () => beep(220, 0.1, 'sine'),
  boom: () => { beep(70, 0.4, 'sawtooth', 0.12); beep(48, 0.5, 'triangle', 0.12); },
  gold: () => { beep(880, 0.07); setTimeout(() => beep(1320, 0.09), 70); },
};

function hurt(u, dmg, source) {
  if (!u.alive || dmg <= 0) return;
  u.hp -= dmg;
  floater(tileCx(u.x), tileCy(u.y) - 34, `-${dmg}`, u.side === 'hero' ? '#ff8a7a' : '#ffd23e');
  if (u.hp > 0) return;
  u.alive = false;
  burst(tileCx(u.x), tileCy(u.y), u.color, 30);
  if (u.side === 'raider') {
    if (source === 'weapon') {
      const pay = u.gold + (S.upgrades.has('snips') ? 20 : 0);
      S.gold += pay; S.stats.defused++;
      floater(tileCx(u.x), tileCy(u.y) - 58, `DEFUSED +${pay} GOLD`, '#7ee06b');
      log(`${u.name} defused by weapon: +${pay} gold, no blast.`);
      sfx.gold();
    } else {
      S.gold += Math.floor(u.gold / 2); S.stats.blastKills++;
      floater(tileCx(u.x), tileCy(u.y) - 58, `+${Math.floor(u.gold / 2)} GOLD — BLAST KILL`, '#ffb02e');
      log(`${u.name} died in a blast: +${Math.floor(u.gold / 2)} gold.`);
    }
  } else {
    log(`${u.name} is down. The fuses do not care.`);
  }
}

function explodeAt(cx, cy, dmg, label) {
  S.shake = Math.max(S.shake, 9);
  sfx.boom();
  burst(tileCx(cx), tileCy(cy), '#ffb02e', 46);
  burst(tileCx(cx), tileCy(cy), '#ff5a3c', 34);
  floater(tileCx(cx), tileCy(cy) - 52, label, '#ffd23e');
  const barrels = [];
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (!inBoard(x, y) || terrainAt(x, y) === '#') continue;
    if (terrainAt(x, y) === 'B') barrels.push([x, y]);
    const u = unitAt(x, y);
    if (u) {
      // Bomb bellies are armoured: raiders take half blast damage,
      // heroes take it full (Powder Vest shaves 2). Chains still cut fuses.
      let d = u.side === 'raider' ? Math.ceil(dmg / 2) : dmg;
      if (u.side === 'hero' && S.upgrades.has('vest')) d = Math.max(1, d - 2);
      hurt(u, d, 'blast');
    }
  }
  for (const [x, y] of barrels) {
    if (S.terrain[y][x] !== 'B') continue;
    S.terrain[y][x] = '.';
    explodeAt(x, y, BARREL_DMG, 'BARREL!');
  }
}

function detonate(u) {
  if (!u.alive) return;
  u.alive = false;
  log(`${u.name} fuse hit 0 — 3x3 blast for ${BLAST_DMG}.`);
  // Chain: neighbouring raiders lose a fuse turn before the blast resolves.
  const chained = [];
  for (let y = u.y - 1; y <= u.y + 1; y++) for (let x = u.x - 1; x <= u.x + 1; x++) {
    const other = unitAt(x, y);
    if (other && other.side === 'raider' && other !== u && other.fuse > 1) {
      // Chain cuts a fuse turn but never below 1: no same-phase cascade,
      // the player always gets one turn to answer a fuse at 1.
      other.fuse = Math.max(1, other.fuse - CHAIN_CUT);
      floater(tileCx(x), tileCy(y) - 56, `FUSE -${CHAIN_CUT} → ${other.fuse}`, '#ff5a3c');
    }
  }
  explodeAt(u.x, u.y, BLAST_DMG, `${u.name.toUpperCase()} BLOWS UP!`);
  for (const other of chained) if (other.alive) detonate(other);
}

function strike(attacker, target) {
  const p = previewOf(attacker, target);
  attacker.acted = true;
  S.preview = null;
  if (rng() * 100 >= p.hit) {
    floater(tileCx(target.x), tileCy(target.y) - 52, p.cover ? `MISS — COVER -${p.cover}%` : 'MISS — DODGED 10%', '#d8dde3');
    log(`${attacker.name} missed ${target.name}${p.cover ? ' (crate cover -20%)' : ' (dodged)'}.`);
    sfx.miss();
    return;
  }
  sfx.hit();
  hurt(target, p.dmg, 'weapon');
  if (attacker.cls === 'sapper') {
    for (const other of [...S.raiders]) {
      if (other.alive && other !== target && Math.abs(other.x - target.x) <= 1 && Math.abs(other.y - target.y) <= 1) {
        hurt(other, 2, 'weapon');
        floater(tileCx(other.x), tileCy(other.y) - 52, 'SPLASH -2', '#c792ff');
      }
    }
    if (terrainAt(target.x + 1, target.y) === 'B') { S.terrain[target.y][target.x + 1] = '.'; explodeAt(target.x + 1, target.y, BARREL_DMG, 'BARREL!'); }
  }
  if (target.alive && attacker.push) {
    const dest = pushDest(attacker, target);
    target.x = dest.x; target.y = dest.y;
    if (dest.steps) floater(tileCx(target.x), tileCy(target.y) - 52, attacker.push > 0 ? `PUSHED ${dest.steps}` : `PULLED ${dest.steps}`, '#39d0c4');
    if (dest.collision) {
      hurt(target, 2, 'weapon');
      floater(tileCx(target.x), tileCy(target.y) - 74, 'SLAM +2', '#ffb02e');
    }
  }
  checkEnd();
}

function checkEnd() {
  if (S.phase !== 'player') return;
  if (S.heroes.every(h => !h.alive)) {
    S.phase = 'over';
    S.message = 'Squad wiped. Press R to retry the yard.';
    log('Squad wiped by fuse and claw.');
    return;
  }
  if (S.raiders.every(r => !r.alive)) {
    const standing = S.heroes.filter(h => h.alive).length;
    S.rank = S.turn <= 6 && standing === 4 ? 'S' : S.turn <= 9 ? 'A' : S.turn <= 13 ? 'B' : 'C';
    try {
      const best = JSON.parse(localStorage.getItem('fuseline-best') || '{}');
      if (!best[S.yardIdx] || S.turn < best[S.yardIdx]) best[S.yardIdx] = S.turn;
      localStorage.setItem('fuseline-best', JSON.stringify(best));
    } catch (e) { /* private mode */ }
    if (S.yardIdx >= YARDS.length - 1 || S.mode !== 'campaign') {
      S.phase = 'win';
      S.message = `Yard cleared in ${S.turn} turns — rank ${S.rank}. Press R to play again.`;
    } else {
      S.phase = 'draft';
      const pool = UPGRADES.filter(u => !S.upgrades.has(u.id));
      S.draft = [pool[0], pool[1], pool[2]].filter(Boolean);
      S.message = `Yard cleared — rank ${S.rank}. Pick 1 upgrade.`;
    }
    log(S.message);
  }
}

function primed(r) {
  // Proximity fuse: it only burns while a hero is within 2 tiles.
  // Kite a raider and its fuse holds; crowd it and the clock runs.
  return S.heroes.some(h => h.alive && dist(r, h) <= 2);
}

function enemyPhase() {
  // 1) Primed fuses burn first: fuse 1 explodes before it can move.
  for (const r of [...S.raiders]) if (r.alive && primed(r)) r.fuse -= 1;
  for (const r of [...S.raiders]) if (r.alive && r.fuse <= 0) detonate(r);
  checkEnd();
  if (S.phase !== 'player') return;
  // 2) Survivors hunt the nearest hero and strike in range.
  for (const r of S.raiders) {
    if (!r.alive) continue;
    const targets = S.heroes.filter(h => h.alive).sort((a, b) => dist(r, a) - dist(r, b));
    if (!targets.length) break;
    let guard = 0;
    while (dist(r, targets[0]) > r.range && guard++ < r.move) {
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [r.x + dx, r.y + dy])
        .filter(([x, y]) => !blocked(x, y, r))
        .sort((a, b) => (Math.abs(a[0] - targets[0].x) + Math.abs(a[1] - targets[0].y)) - (Math.abs(b[0] - targets[0].x) + Math.abs(b[1] - targets[0].y)));
      if (!options.length) break;
      const [nx, ny] = options[0];
      if (Math.abs(nx - targets[0].x) + Math.abs(ny - targets[0].y) >= dist(r, targets[0])) break;
      r.x = nx; r.y = ny;
    }
    const prey = S.heroes.filter(h => h.alive && dist(r, h) <= r.range).sort((a, b) => a.hp - b.hp)[0];
    if (prey) {
      S.stats.heroHits++;
      floater(tileCx(prey.x), tileCy(prey.y) - 52, `${r.name.toUpperCase()} HITS`, '#ff8a7a');
      hurt(prey, r.dmg, 'raider');
      sfx.hit();
    }
  }
  S.turn++;
  for (const h of S.heroes) { h.moved = false; h.acted = false; }
  const next = S.heroes.find(h => h.alive && !h.acted);
  if (next) S.selected = next.id;
  S.preview = null;
  const hot = S.raiders.filter(r => r.alive && r.fuse === 1).length;
  S.message = hot ? `${hot} fuse(s) at 1 — they explode at end of this turn!` : 'Your move. Blue = move, red bracket = strike.';
  checkEnd();
}

function endTurn() {
  if (S.phase !== 'player' || S.paused) return;
  enemyPhase();
}

function blastTiles() {
  const set = new Set();
  for (const r of S.raiders) {
    if (!r.alive || r.fuse !== 1) continue;
    for (let y = r.y - 1; y <= r.y + 1; y++) for (let x = r.x - 1; x <= r.x + 1; x++) {
      if (inBoard(x, y) && terrainAt(x, y) !== '#') set.add(key(x, y));
    }
  }
  return set;
}

function heroesInBlast() {
  const set = blastTiles();
  return S.heroes.filter(h => h.alive && set.has(key(h.x, h.y))).length;
}

// ---------- shot staging (real state, arranged mid-fight) ----------
function stageShot(name) {
  newGame('campaign', 1, { gold: 170, upgrades: new Set(['boots']), stats: { defused: 5, blastKills: 2, heroHits: 3 } });
  S.turn = 5;
  const place = (u, x, y, hp, fuse) => { u.x = x; u.y = y; if (hp) u.hp = hp; if (fuse) u.fuse = fuse; };
  place(S.heroes[0], 3, 4, 11);            // Rammer
  place(S.heroes[1], 2, 6, 11);            // Hooker
  place(S.heroes[2], 1, 3, 9);             // Rifleman
  place(S.heroes[3], 3, 6, 10);            // Sapper
  const spots = [[4, 4, 8, 1], [6, 5, 6, 2], [5, 3, 8, 1], [6, 4, 13, 3], [6, 2, 6, 2], [7, 3, 8, 3], [5, 5, 6, 1], [7, 5, 11, 4], [4, 2, 8, 2]];
  S.raiders.forEach((r, i) => { if (spots[i]) place(r, spots[i][0], spots[i][1], spots[i][2], spots[i][3]); else r.alive = false; });
  S.log = [
    'Runner fuse at 1 — push it into the pack, or run.',
    'Brute defused by weapon: +50 gold, no blast.',
    'Chain cut: Spitter fuse 3 → 2 inside a blast.',
    'Rifleman missed Spitter (crate cover -20%).',
  ];
  if (name === 'hero') {
    S.selected = S.heroes[0].id;
    S.preview = previewOf(S.heroes[0], S.raiders[0]);
    S.message = 'Rammer: PUSH the fuse-1 Runner into its own pack!';
  } else if (name === 'preview') {
    S.selected = S.heroes[2].id;
    place(S.raiders[2], 4, 5, 8, 1);
    S.terrain[5][3] = 'C';
    S.preview = previewOf(S.heroes[2], S.raiders[2]);
    S.message = 'Rifleman preview: crate cover cuts the hit chance.';
  } else if (name === 'blast') {
    S.selected = S.heroes[3].id;
    S.stats.blastKills = 4; S.gold = 235;
    burst(tileCx(5), tileCy(4), '#ffb02e', 60);
    burst(tileCx(5), tileCy(4), '#ff5a3c', 44);
    S.floaters.push({ x: tileCx(3), y: tileCy(4) - 64, text: 'BLOWS UP ITS PACK!', color: '#ffd23e', life: 2 });
    S.floaters.push({ x: tileCx(6), y: tileCy(4) - 64, text: 'FUSE -1 → 2', color: '#ff5a3c', life: 2 });
    S.floaters.push({ x: tileCx(5), y: tileCy(3) - 64, text: '+25 GOLD — BLAST KILL', color: '#ffb02e', life: 2 });
    S.log = ['Runner fuse hit 0 — 3x3 blast for 5.', 'Chain cut: Brute fuse 3 → 2.', 'Spitter died in a blast: +20 gold.'];
    S.message = 'One fuse, three raiders hurt. That is the whole game.';
  } else if (name === 'draft') {
    S.phase = 'draft'; S.rank = 'A'; S.gold = 290;
    S.draft = [UPGRADES[0], UPGRADES[3], UPGRADES[5]];
    S.message = 'Yard 2 cleared — rank A. Pick 1 upgrade.';
  }
}

// ---------- render ----------
function text(str, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function pill(x, y, label, value, accent) {
  const w = 168;
  panel(ctx, x, y, w, 30, '#2a1e14', accent);
  text(label, x + 10, y + 16, 13, '#c9b18c', 'left', 800);
  text(value, x + w - 10, y + 16, 17, '#fff3d6', 'right', 900);
  return w;
}

function drawTop(t) {
  ctx.fillStyle = '#17110d'; ctx.fillRect(0, 0, W, H);
  const grad = ctx.createRadialGradient(340, 380, 80, 340, 380, 760);
  grad.addColorStop(0, '#3a2817'); grad.addColorStop(1, '#17110d');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  text('FUSELINE', 14, 26, 36, '#ffd23e', 'left', 900);
  panel(ctx, 212, 6, 674, 40, '#ffd23e', '#8a5410');
  text('EVERY RAIDER IS A WALKING BOMB — PUSH INTO THE PACK!', 549, 27, 18, '#2a1a05', 'center', 900);
  const modes = ['CAMPAIGN', 'DAILY', 'SKIRMISH'];
  modes.forEach((m, i) => {
    const x = 900 + i * 122;
    panel(ctx, x, 6, 114, 40, S.mode === m.toLowerCase() ? '#39d0c4' : '#2a1e14', '#14665f');
    text(m, x + 57, 27, 15, S.mode === m.toLowerCase() ? '#06231f' : '#c9b18c', 'center', 900);
  });
  const hot = S.raiders.filter(r => r.alive && r.fuse === 1).length;
  const items = [
    ['YARD', `${S.yardIdx + 1}/3`, '#ffb02e'],
    ['TURN', String(S.turn), '#ffb02e'],
    ['FUSES AT 1', String(hot), hot ? '#ff5a3c' : '#7ee06b'],
    ['HEROES', `${S.heroes.filter(h => h.alive).length}/4`, '#39d0c4'],
    ['BOMBERS', String(S.raiders.filter(r => r.alive).length), '#ff5a3c'],
    ['GOLD', String(S.gold), '#ffd23e'],
    ['BLAST TILES', String(blastTiles().size), '#ff8a2a'],
  ];
  let x = 12;
  for (const [label, value, accent] of items) { x += pill(x, 54, label, value, accent) + 8; }
  void hot; void t;
}

function drawBoard(t) {
  const sel = selected();
  const moves = sel && !sel.moved && S.phase === 'player' ? reachable(sel) : new Map();
  const blasts = blastTiles();
  ctx.save();
  if (S.shake > 0) ctx.translate((rng() - 0.5) * S.shake, (rng() - 0.5) * S.shake);
  panel(ctx, BX - 6, BY - 6, BOARD * TILE + 12, BOARD * TILE + 12, '#241811', '#8a5410');
  for (let y = 0; y < BOARD; y++) for (let x = 0; x < BOARD; x++) {
    const px = BX + x * TILE, py = BY + y * TILE;
    ctx.fillStyle = (x + y) % 2 ? '#5a4630' : '#6b543a';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
    if (blasts.has(key(x, y))) {
      ctx.fillStyle = `rgba(255,60,30,${0.30 + 0.14 * Math.sin(t * 7)})`;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(255,210,62,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 6, py + TILE - 6); ctx.lineTo(px + TILE - 6, py + 6); ctx.stroke();
    }
    if (moves.has(key(x, y))) {
      ctx.fillStyle = 'rgba(70,160,255,0.38)';
      rr(ctx, px + 5, py + 5, TILE - 10, TILE - 10, 10); ctx.fill();
      ctx.fillStyle = '#dff1ff';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2); ctx.fill();
    }
    drawTerrain(ctx, S.terrain[y][x], px, py, TILE);
  }
  // attack-range brackets on raiders the selected hero can strike
  if (sel && !sel.acted && S.phase === 'player') {
    for (const r of S.raiders) {
      if (!r.alive || dist(sel, r) > sel.range) continue;
      const px = BX + r.x * TILE, py = BY + r.y * TILE;
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      const c = 18;
      for (const [cx, cy, sx, sy] of [[px + 4, py + 4, 1, 1], [px + TILE - 4, py + 4, -1, 1], [px + 4, py + TILE - 4, 1, -1], [px + TILE - 4, py + TILE - 4, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + sx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * c); ctx.stroke();
      }
    }
  }
  // preview push arrow
  if (S.preview && S.preview.dest.steps > 0) {
    const a = S.preview.target, b = S.preview.dest;
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tileCx(a.x), tileCy(a.y)); ctx.lineTo(tileCx(b.x), tileCy(b.y)); ctx.stroke();
    const ang = Math.atan2(tileCy(b.y) - tileCy(a.y), tileCx(b.x) - tileCx(a.x));
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(tileCx(b.x) + Math.cos(ang) * 20, tileCy(b.y) + Math.sin(ang) * 20);
    ctx.lineTo(tileCx(b.x) + Math.cos(ang + 2.5) * 18, tileCy(b.y) + Math.sin(ang + 2.5) * 18);
    ctx.lineTo(tileCx(b.x) + Math.cos(ang - 2.5) * 18, tileCy(b.y) + Math.sin(ang - 2.5) * 18);
    ctx.closePath(); ctx.fill();
  }
  for (const u of allUnits()) {
    const cx = tileCx(u.x), cy = tileCy(u.y);
    if (u.side === 'hero') drawHero(ctx, u, cx, cy, TILE, t);
    else drawRaider(ctx, u, cx, cy, TILE, t);
    // HP bar
    const w = TILE - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    rr(ctx, cx - w / 2, cy + TILE / 2 - 13, w, 9, 4); ctx.fill();
    ctx.fillStyle = u.side === 'hero' ? '#39d0c4' : '#ff5a3c';
    rr(ctx, cx - w / 2 + 1.5, cy + TILE / 2 - 11.5, (w - 3) * Math.max(0, u.hp / u.maxhp), 6, 3); ctx.fill();
    text(`${u.hp}`, cx + w / 2 - 3, cy + TILE / 2 - 8.5, 10, '#fff', 'right', 900);
    if (u.side === 'raider' && u.fuse === 1) {
      const pulse = 1 + 0.18 * Math.sin(t * 9);
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(cx + TILE / 2 - 13, cy - TILE / 2 + 13, 14 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx + TILE / 2 - 13, cy - TILE / 2 + 13, 14 * pulse, 0, Math.PI * 2); ctx.stroke();
      text('1', cx + TILE / 2 - 13, cy - TILE / 2 + 14, 18, '#fff', 'center', 900);
    }
    if (sel && u.id === sel.id) {
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
      rr(ctx, BX + u.x * TILE + 3, BY + u.y * TILE + 3, TILE - 6, TILE - 6, 12); ctx.stroke();
    }
    if (u.side === 'hero' && (u.moved && u.acted)) {
      ctx.fillStyle = 'rgba(10,8,6,0.45)';
      rr(ctx, BX + u.x * TILE + 3, BY + u.y * TILE + 3, TILE - 6, TILE - 6, 12); ctx.fill();
      text('DONE', cx, cy - TILE / 2 + 14, 13, '#d8dde3', 'center', 900);
    }
  }
  if (S.preview && S.preview.dest.steps > 0) {
    const b = S.preview.dest;
    panel(ctx, tileCx(b.x) - 66, tileCy(b.y) - TILE / 2 - 34, 132, 28, '#ffd23e', '#8a5410');
    text(S.preview.attacker.push > 0 ? 'INTO THE PACK!' : 'PULLED OUT!', tileCx(b.x), tileCy(b.y) - TILE / 2 - 19, 15, '#2a1a05', 'center', 900);
  }
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of S.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 4;
    ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(f.text, f.x, f.y);
    text(f.text, f.x, f.y, 17, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawSide(t) {
  const X = 632, W2 = 636;
  panel(ctx, X, BY - 6, W2, BOARD * TILE + 12, '#241811', '#8a5410');
  let y = BY + 14;
  text('TURN ORDER — heroes, then fuses burn', X + 16, y, 18, '#ffd23e', 'left', 900);
  y += 26;
  const order = [...S.heroes.filter(h => h.alive), ...S.raiders.filter(r => r.alive).sort((a, b) => a.fuse - b.fuse)];
  order.slice(0, 13).forEach((u, i) => {
    const cx = X + 34 + i * 47;
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(cx, y + 16, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = S.selected === u.id ? '#ffd23e' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = S.selected === u.id ? 4 : 2;
    ctx.beginPath(); ctx.arc(cx, y + 16, 19, 0, Math.PI * 2); ctx.stroke();
    text(u.side === 'hero' ? u.name[0] : String(u.fuse), cx, y + 17, 17, '#1a120b', 'center', 900);
    text(u.side === 'hero' ? u.name.slice(0, 4) : u.name.slice(0, 4), cx, y + 44, 11, '#c9b18c', 'center', 800);
  });
  y += 56;
  const sel = selected();
  panel(ctx, X + 14, y, W2 - 28, 88, '#17110d', sel ? sel.color : '#8a5410');
  if (sel) {
    text(`${sel.name.toUpperCase()} — ${CLASSES[sel.cls].verb}`, X + 30, y + 24, 22, sel.color, 'left', 900);
    text(`HP ${sel.hp}/${sel.maxhp}   MOVE ${sel.move}   RANGE ${sel.range}   DMG ${sel.dmg}`, X + 30, y + 54, 18, '#fff3d6', 'left', 800);
    text(sel.acted ? 'Strike spent — pick another hero or end turn.' : sel.moved ? 'Moved. Now strike a red-bracket raider.' : 'Click a blue tile to move, or strike now.', X + 30, y + 80, 16, '#c9b18c', 'left', 700);
  }
  y += 98;
  panel(ctx, X + 14, y, W2 - 28, 108, S.preview ? '#3a1408' : '#17110d', S.preview ? '#ff5a3c' : '#5a4630');
  if (S.preview) {
    const p = S.preview;
    text(`PREVIEW: ${p.attacker.name} → ${p.target.name} (fuse ${p.target.fuse})`, X + 30, y + 21, 20, '#ffb02e', 'left', 900);
    text(`${p.total} DMG · ${p.hit}% HIT${p.cover ? ` · COVER -${p.cover}%` : ''} · ${p.kill ? `KILL = DEFUSED +${p.gold} GOLD` : `leaves ${p.target.hp - p.total} HP`}`, X + 30, y + 47, 18, '#fff3d6', 'left', 800);
    text(p.dest.steps ? `${p.attacker.push > 0 ? 'Push' : 'Pull'} ${p.dest.steps} tile(s)${p.dest.collision ? ' + SLAM 2' : ''} — blast zone moves with it.` : p.attacker.push ? 'Blocked push: slam only. Weapon kill defuses.' : 'No push. A weapon kill defuses: no blast, full gold.', X + 30, y + 71, 16, '#c9b18c', 'left', 700);
    text('Click the raider again to strike.', X + 30, y + 93, 15, '#7ee06b', 'left', 800);
  } else {
    text('DAMAGE PREVIEW', X + 30, y + 21, 20, '#c9b18c', 'left', 900);
    text('Click a red-bracket raider: damage, hit %,', X + 30, y + 47, 17, '#fff3d6', 'left', 700);
    text('kill-or-defuse gold and push destination show here.', X + 30, y + 71, 17, '#fff3d6', 'left', 700);
    text('Weapon kill = defused. Fuse kill = 3x3 blast for 5.', X + 30, y + 93, 15, '#ffb02e', 'left', 800);
  }
  y += 118;
  const hot = S.raiders.filter(r => r.alive && r.fuse === 1);
  panel(ctx, X + 14, y, W2 - 28, 108, hot.length ? '#3a1408' : '#14240f', hot.length ? '#ff3b30' : '#2f6b22');
  text(`FUSE LEDGER — fuse burns only with a hero within 2 · ${heroesInBlast()} in blast`, X + 30, y + 21, 16, hot.length ? '#ff8a7a' : '#7ee06b', 'left', 900);
  const lines = hot.length
    ? hot.slice(0, 2).map(r => `${r.name} at ${String.fromCharCode(65 + r.x)}${r.y + 1}: fuse 1, blast 3x3 for ${BLAST_DMG}, chain cuts neighbours`)
    : ['No fuse at 1. Set up pushes into the pack.'];
  lines.forEach((line, i) => text(line, X + 30, y + 47 + i * 23, 16, '#fff3d6', 'left', 700));
  text(`Defused ${S.stats.defused} · blast kills ${S.stats.blastKills} · gold ${S.gold}`, X + 30, y + 93, 15, '#ffd23e', 'left', 800);
  y += 118;
  text('LOG', X + 16, y + 6, 16, '#ffd23e', 'left', 900);
  S.log.slice(0, 3).forEach((line, i) => text('• ' + line, X + 16, y + 30 + i * 22, 15, '#e8dcc2', 'left', 600));
  y += 100;
  panel(ctx, X + 14, y, 300, 50, '#ffd23e', '#8a5410');
  text('END TURN  [Space]', X + 164, y + 26, 21, '#2a1a05', 'center', 900);
  text('Tab hero · M mute · P pause · R retry', X + 330, y + 14, 15, '#c9b18c', 'left', 700);
  text('Crate = cover -20% · Barrel = 3x3 for 4', X + 330, y + 38, 15, '#c9b18c', 'left', 700);
  text(S.message, X + 16, y + 68, 16, '#7ee06b', 'left', 800);
}

function drawOverlay(t) {
  if (S.phase === 'draft' && S.draft) {
    ctx.fillStyle = 'rgba(10,6,4,0.88)'; ctx.fillRect(0, 0, W, H);
    text(`YARD ${S.yardIdx + 1} CLEARED — RANK ${S.rank}`, W / 2, 120, 44, '#ffd23e', 'center', 900);
    text(`Campaign ${S.yardIdx + 1}/3 · gold ${S.gold} · defused ${S.stats.defused} · blast kills ${S.stats.blastKills} · pick 1 upgrade`, W / 2, 164, 20, '#fff3d6', 'center', 800);
    S.draft.forEach((u, i) => {
      const x = 190 + i * 310, y = 220;
      panel(ctx, x, y, 280, 300, '#2a1e14', '#ffb02e');
      text(u.tag, x + 140, y + 52, 30, '#7ee06b', 'center', 900);
      text(u.name, x + 140, y + 110, 26, '#ffd23e', 'center', 900);
      const words = u.text.split(' ');
      let line = '', ly = y + 160;
      for (const word of words) {
        if ((line + ' ' + word).length > 24) { text(line, x + 140, ly, 19, '#fff3d6', 'center', 700); ly += 28; line = word; }
        else line = line ? line + ' ' + word : word;
      }
      if (line) text(line, x + 140, ly, 19, '#fff3d6', 'center', 700);
      panel(ctx, x + 60, y + 236, 160, 44, '#ffd23e', '#8a5410');
      text('TAKE IT', x + 140, y + 259, 20, '#2a1a05', 'center', 900);
    });
    text('Next yard: more bombs, shorter fuses. Heroes heal to full.', W / 2, 590, 19, '#c9b18c', 'center', 700);
  } else if (S.phase === 'win' || S.phase === 'over') {
    ctx.fillStyle = 'rgba(10,6,4,0.72)'; ctx.fillRect(0, 0, W, H);
    text(S.phase === 'win' ? `ALL YARDS CLEAR — RANK ${S.rank}` : 'SQUAD WIPED', W / 2, 280, 52, S.phase === 'win' ? '#7ee06b' : '#ff5a3c', 'center', 900);
    text(`${S.turn} turns · gold ${S.gold} · defused ${S.stats.defused} · blast kills ${S.stats.blastKills}`, W / 2, 340, 24, '#fff3d6', 'center', 800);
    text('Press R to play again', W / 2, 400, 22, '#ffd23e', 'center', 900);
  } else if (S.paused) {
    ctx.fillStyle = 'rgba(10,6,4,0.6)'; ctx.fillRect(0, 0, W, H);
    text('PAUSED — P to resume', W / 2, 360, 44, '#ffd23e', 'center', 900);
  }
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const f of S.floaters) { f.y -= 26 * dt; f.life -= dt; }
  S.floaters = S.floaters.filter(f => f.life > 0);
  S.shake = Math.max(0, S.shake - dt * 26);
  drawTop(t);
  drawBoard(t);
  drawSide(t);
  drawOverlay(t);
  requestAnimationFrame(frame);
}

// ---------- input ----------
function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return [(ev.clientX - rect.left) * W / rect.width, (ev.clientY - rect.top) * H / rect.height];
}

canvas.addEventListener('click', ev => {
  const [mx, my] = canvasPos(ev);
  if (S.phase === 'draft' && S.draft) {
    S.draft.forEach((u, i) => {
      const x = 190 + i * 310;
      if (mx >= x && mx <= x + 280 && my >= 220 && my <= 520) {
        S.upgrades.add(u.id);
        const keep = { gold: S.gold, upgrades: S.upgrades, stats: S.stats };
        newGame('campaign', S.yardIdx + 1, keep);
        sfx.gold();
      }
    });
    return;
  }
  if (my < 50 && mx >= 900) {
    const mode = ['campaign', 'daily', 'skirmish'][Math.min(2, Math.floor((mx - 900) / 122))];
    if (mode === 'daily') seed = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
    newGame(mode, mode === 'skirmish' ? 2 : 0);
    return;
  }
  if (S.phase !== 'player' || S.paused) return;
  if (mx >= 646 && mx <= 946 && my >= 626 && my <= 680) { endTurn(); return; }
  const tx = Math.floor((mx - BX) / TILE), ty = Math.floor((my - BY) / TILE);
  if (!inBoard(tx, ty)) return;
  const clicked = unitAt(tx, ty);
  const sel = selected();
  if (clicked && clicked.side === 'hero') {
    S.selected = clicked.id; S.preview = null; sfx.select();
    return;
  }
  if (!sel) return;
  if (clicked && clicked.side === 'raider' && dist(sel, clicked) <= sel.range && !sel.acted) {
    if (S.preview && S.preview.target.id === clicked.id) strike(sel, clicked);
    else { S.preview = previewOf(sel, clicked); sfx.select(); }
    return;
  }
  if (!sel.moved && reachable(sel).has(key(tx, ty))) {
    sel.x = tx; sel.y = ty; sel.moved = true; S.preview = null;
    sfx.move();
    S.message = `${sel.name} moved. Strike a red-bracket raider, or end turn.`;
  }
});

window.addEventListener('keydown', ev => {
  if (ev.code === 'Space') { ev.preventDefault(); endTurn(); }
  else if (ev.key === 'Tab') {
    ev.preventDefault();
    const ready = S.heroes.filter(h => h.alive && !h.acted);
    if (ready.length) {
      const i = ready.findIndex(h => h.id === S.selected);
      S.selected = ready[(i + 1) % ready.length].id;
      S.preview = null;
    }
  }
  else if (ev.key === 'm' || ev.key === 'M') muted = !muted;
  else if (ev.key === 'p' || ev.key === 'P') S.paused = !S.paused;
  else if (ev.key === 'r' || ev.key === 'R') newGame(S.mode, S.phase === 'win' ? 0 : S.yardIdx);
});

// ---------- fuzz sim: greedy heroes vs the fuse clock ----------
function runSim(games) {
  let wins = 0, losses = 0, stuck = 0, blastKills = 0, defused = 0, turns = 0;
  for (let g = 0; g < games; g++) {
    seed = 1000 + g * 37;
    newGame('campaign', g % 3);
    let guard = 0;
    while (S.phase === 'player' && guard++ < 60) {
      for (const h of S.heroes) {
        if (!h.alive || S.phase !== 'player') continue;
        S.selected = h.id;
        let target = S.raiders.filter(r => r.alive && dist(h, r) <= h.range).sort((a, b) => a.fuse - b.fuse || a.hp - b.hp)[0];
        if (!target && !h.moved) {
          const near = S.raiders.filter(r => r.alive).sort((a, b) => dist(h, a) - dist(h, b))[0];
          if (near) {
            const options = [...reachable(h).keys()].map(k => k.split(',').map(Number))
              .sort((a, b) => (Math.abs(a[0] - near.x) + Math.abs(a[1] - near.y)) - (Math.abs(b[0] - near.x) + Math.abs(b[1] - near.y)));
            if (options.length) { h.x = options[0][0]; h.y = options[0][1]; h.moved = true; }
          }
          target = S.raiders.filter(r => r.alive && dist(h, r) <= h.range).sort((a, b) => a.fuse - b.fuse || a.hp - b.hp)[0];
        }
        if (target && !h.acted) strike(h, target);
      }
      if (S.phase === 'player') enemyPhase();
    }
    turns += S.turn;
    blastKills += S.stats.blastKills;
    defused += S.stats.defused;
    if (S.phase === 'draft' || S.phase === 'win') wins++;
    else if (S.phase === 'over') losses++;
    else stuck++;
  }
  return { games, wins, losses, stuck, blastKills, defused, avgTurns: Math.round(turns / games * 10) / 10 };
}

if (params.get('sim')) {
  const result = runSim(Number(params.get('sim')));
  document.title = 'SIM ' + JSON.stringify(result);
  document.getElementById('status').textContent = document.title;
  newGame('campaign', 0);
} else if (shot) {
  stageShot(shot);
} else {
  newGame('campaign', 0);
}
requestAnimationFrame(frame);
