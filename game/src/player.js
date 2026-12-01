// Emberfall — the survivor: movement, hunger, health and eating.
// The player is a hooded wanderer with a lantern; hunger always ticks down,
// starvation bites health, and a campfire's glow slowly mends both.
import { PLAYER_SPEED, PLAYER_RADIUS, HUNGER_DRAIN_PER_SEC, STARVE_DAMAGE_PER_SEC, CAMPFIRE_HEAL_PER_SEC, BERRY_HUNGER, BERRY_HEAL, COOKED_BERRY_HUNGER, COOKED_BERRY_HEAL, WOLF_SAFE_RADIUS } from './config.js';
import { blockedAt, clamp, nearestCampfire } from './world.js';

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, moving: false,
    hp: 100, maxHp: 100, hunger: 100, maxHunger: 100,
    swing: 0, swingX: 0, swingY: 0, // axe-swing animation timer + aim
    hurt: 0, // red-flash timer after a wolf bite
    torch: false, // carrying a crafted torch lights the dark around you
    inv: { wood: 0, stone: 0, berries: 0, fibre: 0 },
    gathered: 0, crafted: 0, wolvesSlain: 0,
  };
}

// Move with WASD/arrows, sliding along anything solid. Returns nothing;
// the state object carries the player, the world and the clock.
export function updatePlayer(state, dt) {
  const p = state.player;
  const k = state.keys;
  let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  let my = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }
  p.moving = len > 0;
  if (mx !== 0) p.face = mx > 0 ? 1 : -1;

  const step = PLAYER_SPEED * dt;
  const nx = p.x + mx * step;
  if (!blockedAt(state.world, nx, p.y, PLAYER_RADIUS)) p.x = nx;
  const ny = p.y + my * step;
  if (!blockedAt(state.world, p.x, ny, PLAYER_RADIUS)) p.y = ny;
  p.x = clamp(p.x, 24, state.worldWidth - 24);
  p.y = clamp(p.y, 24, state.worldHeight - 24);

  if (p.swing > 0) p.swing -= dt;
  if (p.hurt > 0) p.hurt -= dt;

  // Hunger always drains; an empty belly eats your health instead.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SEC * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DAMAGE_PER_SEC * dt;
  // A campfire's warmth mends you, slowly, while you still have food in you.
  const near = nearestCampfire(state.world, p.x, p.y);
  if (near && near.d < WOLF_SAFE_RADIUS && p.hunger > 0 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + CAMPFIRE_HEAL_PER_SEC * dt);
  }
  if (p.hp <= 0) { p.hp = 0; state.phase = 'over'; state.overReason = p.hunger <= 0 ? 'starved' : 'slain'; }
}

// Eat a berry. By a campfire it counts as cooked: worth far more.
export function eatBerry(state) {
  const p = state.player;
  if (p.inv.berries <= 0) return 'none';
  const near = nearestCampfire(state.world, p.x, p.y);
  const cooked = near && near.d < WOLF_SAFE_RADIUS;
  p.inv.berries -= 1;
  p.hunger = Math.min(p.maxHunger, p.hunger + (cooked ? COOKED_BERRY_HUNGER : BERRY_HUNGER));
  p.hp = Math.min(p.maxHp, p.hp + (cooked ? COOKED_BERRY_HEAL : BERRY_HEAL));
  return cooked ? 'cooked' : 'raw';
}
