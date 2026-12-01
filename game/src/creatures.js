// Emberfall — the creatures: wolves that hunt by night, deer and rabbits
// that flee by day. Each kind moves, reads and looks different on purpose:
// grey wolves with red eyes, tan deer with antlers, small brown rabbits.
import { WORLD_W, WORLD_H, WOLF_SPEED, WOLF_DAMAGE, WOLF_SAFE_RADIUS, CAMPFIRE_LIGHT } from './config.js';
import { blockedAt, clamp, dist, nearestCampfire } from './world.js';

export function makeCreatures() {
  return { wolves: [], deer: [], rabbits: [], spawnTimer: 0, spawnedTonight: 0 };
}

export function seedPeaceful(world, rnd) {
  const out = { wolves: [], deer: [], rabbits: [], spawnTimer: 0, spawnedTonight: 0 };
  for (let i = 0; i < 5; i++) {
    out.deer.push({ x: 300 + rnd() * (WORLD_W - 600), y: 300 + rnd() * (WORLD_H - 600), hp: 1, vx: 0, vy: 0, wander: 0, flee: 0 });
  }
  for (let i = 0; i < 7; i++) {
    out.rabbits.push({ x: 300 + rnd() * (WORLD_W - 600), y: 300 + rnd() * (WORLD_H - 600), vx: 0, vy: 0, wander: 0, hop: rnd() * 2 });
  }
  return out;
}

// A wolf appears at the world's edge, far from any campfire glow.
export function spawnWolf(state) {
  const p = state.player;
  const edge = Math.floor(Math.random() * 4);
  let x, y;
  if (edge === 0) { x = Math.random() * WORLD_W; y = 60; }
  else if (edge === 1) { x = Math.random() * WORLD_W; y = WORLD_H - 60; }
  else if (edge === 2) { x = 60; y = Math.random() * WORLD_H; }
  else { x = WORLD_W - 60; y = Math.random() * WORLD_H; }
  if (dist(x, y, p.x, p.y) < 500) { x = p.x + (x < p.x ? -520 : 520); y = clamp(y, 60, WORLD_H - 60); x = clamp(x, 60, WORLD_W - 60); }
  state.creatures.wolves.push({ x, y, hp: 3, maxHp: 3, cooldown: 0, bite: 0, howl: 0 });
  state.addFloat(p.x, p.y - 40, 'A howl in the dark…', '#ffb347');
}

// Wolves chase the player but will not step into a campfire's glow;
// deer and rabbits wander, and bolt when the player gets close.
export function updateCreatures(state, dt) {
  const p = state.player;
  const world = state.world;
  for (const w of state.creatures.wolves) {
    if (w.cooldown > 0) w.cooldown -= dt;
    if (w.bite > 0) w.bite -= dt;
    if (w.howl > 0) w.howl -= dt;
    const d = dist(w.x, w.y, p.x, p.y);
    const near = nearestCampfire(world, w.x, w.y);
    const inGlow = near && near.d < WOLF_SAFE_RADIUS;
    let mx = 0, my = 0;
    if (state.isNight && !inGlow && d < 900) {
      mx = (p.x - w.x) / (d || 1); my = (p.y - w.y) / (d || 1);
    } else if (inGlow || !state.isNight) {
      // Dawn breaks or firelight holds: the wolf backs away from the glow.
      const away = near ? near.d : 0;
      if (near && away < WOLF_SAFE_RADIUS + 60) {
        mx = (w.x - near.fire.x) / (away || 1); my = (w.y - near.fire.y) / (away || 1);
      } else if (!state.isNight) { mx = (w.x - p.x) / (d || 1); my = (w.y - p.y) / (d || 1); }
    }
    const sp = WOLF_SPEED * dt;
    const nx = w.x + mx * sp;
    if (!blockedAt(world, nx, w.y, 12)) w.x = nx;
    const ny = w.y + my * sp;
    if (!blockedAt(world, w.x, ny, 12)) w.y = ny;
    w.x = clamp(w.x, 20, WORLD_W - 20);
    w.y = clamp(w.y, 20, WORLD_H - 20);
    // A bite lands up close, with knockback and a red flash on the player.
    if (d < 34 && w.cooldown <= 0 && state.phase === 'play') {
      w.cooldown = 1.1; w.bite = 0.3;
      p.hp -= WOLF_DAMAGE; p.hurt = 0.45;
      const kb = 26;
      p.x = clamp(p.x + ((p.x - w.x) / (d || 1)) * kb, 24, WORLD_W - 24);
      p.y = clamp(p.y + ((p.y - w.y) / (d || 1)) * kb, 24, WORLD_H - 24);
      state.addFloat(p.x, p.y - 34, `-${WOLF_DAMAGE} HP`, '#ff5a5a');
      state.shake = 7;
      state.audio.hit();
      if (p.hp <= 0) { p.hp = 0; state.phase = 'over'; state.overReason = 'slain'; }
    }
  }
  // Dawn thins the pack: wolves that survived the night lope away.
  if (!state.isNight) {
    state.creatures.wolves = state.creatures.wolves.filter((w) => dist(w.x, w.y, p.x, p.y) < 1100);
  }
  for (const herd of [state.creatures.deer, state.creatures.rabbits]) {
    const speed = herd === state.creatures.deer ? 70 : 120;
    for (const a of herd) {
      a.wander -= dt;
      const d = dist(a.x, a.y, p.x, p.y);
      if (d < 130) {
        a.vx = (a.x - p.x) / (d || 1); a.vy = (a.y - p.y) / (d || 1);
      } else if (a.wander <= 0) {
        a.wander = 2 + Math.random() * 3;
        const ang = Math.random() * 6.283;
        a.vx = Math.cos(ang); a.vy = Math.sin(ang);
      }
      const sp = speed * dt * (d < 130 ? 1.6 : 0.5);
      const nx = a.x + a.vx * sp;
      if (!blockedAt(world, nx, a.y, 10)) a.x = nx;
      const ny = a.y + a.vy * sp;
      if (!blockedAt(world, a.x, ny, 10)) a.y = ny;
      a.x = clamp(a.x, 20, WORLD_W - 20);
      a.y = clamp(a.y, 20, WORLD_H - 20);
    }
  }
}

// The axe swing can also land on a wolf standing too close.
export function hitWolfAt(state, x, y, radius) {
  for (const w of state.creatures.wolves) {
    if (dist(w.x, w.y, x, y) < radius + 16) {
      w.hp -= 1; w.bite = 0.2;
      w.x += (w.x - x) / (dist(w.x, w.y, x, y) || 1) * 18;
      w.y += (w.y - y) / (dist(w.x, w.y, x, y) || 1) * 18;
      if (w.hp <= 0) {
        state.creatures.wolves = state.creatures.wolves.filter((o) => o !== w);
        state.player.wolvesSlain += 1;
        state.score += 50;
        state.addFloat(w.x, w.y - 20, '+50  Wolf driven off!', '#ffd76a');
        state.audio.wolfDown();
      } else {
        state.addFloat(w.x, w.y - 20, 'Hit!', '#ffffff');
        state.audio.chop();
      }
      return true;
    }
  }
  return false;
}
