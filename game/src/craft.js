// Emberfall — crafting: spend what you gathered to answer the night.
// A campfire (wood + stone) is light, warmth and safety; a log wall (wood)
// blocks a wolf's path; a torch (wood + fibre) is light you carry with you.
// Every craft spends one resource to save another: wood for safety, stone
// for warmth, fibre for light — the choices the dark forces on you.
import { COSTS, CAMPFIRE_LIGHT } from './config.js';
import { blockedAt, dist } from './world.js';

function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}
function pay(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

// Try to build `kind` beside the player, in the direction they face.
// Returns 'built', 'poor' (cannot afford), 'blocked' (no clear ground)
// or 'unknown'.
export function tryCraft(state, kind) {
  const p = state.player;
  const cost = COSTS[kind];
  if (!cost) return 'unknown';
  if (kind === 'torch' && p.torch) return 'have-torch';
  if (!canAfford(p.inv, cost)) return 'poor';
  if (kind === 'torch') {
    pay(p.inv, cost);
    p.torch = true;
    p.crafted += 1; state.score += 25;
    state.addFloat(p.x, p.y - 40, 'Torch crafted — light follows you', '#ffd76a');
    state.audio.craft();
    return 'built';
  }
  // Campfires and walls sit on the ground, a step ahead of the player.
  const px = p.x + p.face * 52, py = p.y + 8;
  if (blockedAt(state.world, px, py, 26)) return 'blocked';
  if (kind === 'campfire') {
    for (const c of state.world.campfires) {
      if (dist(c.x, c.y, px, py) < CAMPFIRE_LIGHT * 0.6) return 'blocked';
    }
    pay(p.inv, cost);
    state.world.campfires.push({ x: px, y: py, lit: true });
    p.crafted += 1; state.score += 30;
    state.addFloat(px, py - 34, 'Campfire built — the night fears it', '#ffb347');
    state.burst(px, py, '#ffb347', 18);
    state.audio.craft();
    return 'built';
  }
  if (kind === 'wall') {
    pay(p.inv, cost);
    state.world.walls.push({ x: px, y: py, hp: 3 });
    p.crafted += 1; state.score += 15;
    state.addFloat(px, py - 34, 'Log wall raised', '#d9a066');
    state.audio.craft();
    return 'built';
  }
  return 'unknown';
}

export function costText(kind) {
  return Object.entries(COSTS[kind] || {}).map(([k, v]) => `${v} ${k}`).join(' + ');
}
