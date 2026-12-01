// Emberfall — the world: terrain, resource nodes and player-built structures.
// A seeded generator so the same valley appears every run, with a pond, a pine
// forest, boulder fields, berry thickets and fibre grass to gather from.
import { TILE, WORLD_W, WORLD_H } from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function makeWorld(seed = 20261130) {
  const rnd = mulberry32(seed);
  const cols = WORLD_W / TILE;
  const rows = WORLD_H / TILE;
  const tiles = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      // Patchy meadow: most tiles plain grass, some darker, some flowered.
      const r = rnd();
      row.push(r < 0.62 ? 0 : r < 0.85 ? 1 : r < 0.95 ? 2 : 3);
    }
    tiles.push(row);
  }
  // One still pond in the south-west, good to look at, bad to build on.
  const pond = { x: 420, y: 1420, rx: 260, ry: 150 };
  const inPond = (x, y) => {
    const dx = (x - pond.x) / pond.rx, dy = (y - pond.y) / pond.ry;
    return dx * dx + dy * dy < 1;
  };
  const clearOfSpawn = (x, y) => dist(x, y, WORLD_W / 2, WORLD_H / 2) > 260 && !inPond(x, y);

  const scatter = (count, minGap, place) => {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard++ < count * 40) {
      const x = 80 + rnd() * (WORLD_W - 160);
      const y = 80 + rnd() * (WORLD_H - 160);
      if (!clearOfSpawn(x, y)) continue;
      if (placed.some((p) => dist(p.x, p.y, x, y) < minGap)) continue;
      placed.push({ x, y });
      place(x, y);
    }
    return placed;
  };

  const trees = [];
  scatter(95, 74, (x, y) => trees.push({ kind: 'tree', x, y, hp: 3, maxHp: 3, r: 20, sway: rnd() * 6.28 }));
  const rocks = [];
  scatter(46, 90, (x, y) => rocks.push({ kind: 'rock', x, y, hp: 3, maxHp: 3, r: 22 }));
  const bushes = [];
  scatter(30, 110, (x, y) => bushes.push({ kind: 'bush', x, y, hp: 2, maxHp: 2, r: 18, berries: true, regrow: 0 }));
  const tufts = [];
  scatter(64, 55, (x, y) => tufts.push({ kind: 'tuft', x, y, hp: 1, maxHp: 1, r: 12 }));
  const flowers = [];
  scatter(120, 40, (x, y) => flowers.push({ x, y, hue: rnd() }));

  return {
    tiles, cols, rows, pond, inPond,
    trees, rocks, bushes, tufts, flowers,
    campfires: [], // {x, y, lit}
    walls: [],     // {x, y, hp}
    torches: [],   // {x, y} — a torch stuck in the ground, lights its patch
  };
}

// Every node the player can chop, mine or pick, in one list for the gather code.
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes, ...world.tufts];
}

// The nearest living node to a point, or null when nothing is close enough.
export function nearestNode(world, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const n of allNodes(world)) {
    if (n.hp <= 0) continue;
    if (n.kind === 'bush' && !n.berries) continue;
    const d = dist(n.x, n.y, x, y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

// True when a circle of radius r at (x, y) is blocked by terrain or a build.
export function blockedAt(world, x, y, r) {
  if (x < r + 8 || y < r + 8 || x > WORLD_W - r - 8 || y > WORLD_H - r - 8) return true;
  if (world.inPond(x, y)) return true;
  for (const t of world.trees) if (t.hp > 0 && dist(t.x, t.y, x, y) < t.r + r - 4) return true;
  for (const k of world.rocks) if (k.hp > 0 && dist(k.x, k.y, x, y) < k.r + r - 4) return true;
  for (const w of world.walls) if (dist(w.x, w.y, x, y) < 24 + r) return true;
  for (const c of world.campfires) if (dist(c.x, c.y, x, y) < 26 + r) return true;
  return false;
}

// The closest lit campfire to a point, with its distance, or null.
export function nearestCampfire(world, x, y) {
  let best = null, bestD = Infinity;
  for (const c of world.campfires) {
    const d = dist(c.x, c.y, x, y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best ? { fire: best, d: bestD } : null;
}

// Berry bushes refill a while after being picked bare.
export function updateBushes(world, dt) {
  for (const b of world.bushes) {
    if (!b.berries && b.hp > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) { b.berries = true; b.hp = b.maxHp; }
    }
  }
}
