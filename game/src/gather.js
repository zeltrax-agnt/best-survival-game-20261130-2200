// Emberfall — gathering: one click (or Space) swings the axe at whatever is
// nearest the cursor — a pine for wood, a boulder for stone, a bush for
// berries, a grass tuft for fibre. Every hit pays out at once and reads
// instantly: a floater, a particle burst and a sound, no waiting.
import { REACH, SWING_ARC } from './config.js';
import { dist, nearestNode } from './world.js';
import { hitWolfAt } from './creatures.js';

const YIELD = { tree: 'wood', rock: 'stone', bush: 'berries', tuft: 'fibre' };
const LABEL = { wood: 'Wood', stone: 'Stone', berries: 'Berries', fibre: 'Fibre' };
const COLOR = { wood: '#d9a066', stone: '#c9c9c9', berries: '#ff6b81', fibre: '#b7e39a' };

// Swing at the world point (wx, wy). Returns a short human-readable result
// for the hint line ('chopped', 'too-far', 'nothing', 'wolf', 'down').
export function swingAt(state, wx, wy) {
  const p = state.player;
  const dPlayer = dist(p.x, p.y, wx, wy);
  if (dPlayer > REACH + 120) return 'too-far';
  p.swing = 0.28; p.swingX = wx; p.swingY = wy;
  // A wolf in the swing's way takes the hit first.
  if (hitWolfAt(state, wx, wy, 46)) return 'wolf';
  const node = nearestNode(state.world, wx, wy, 64);
  if (!node) return 'nothing';
  if (dist(p.x, p.y, node.x, node.y) > REACH + 40) return 'too-far';
  node.hp -= 1;
  const kind = YIELD[node.kind];
  const gain = node.kind === 'bush' ? 2 : 1;
  p.inv[kind] += gain;
  p.gathered += gain;
  state.score += node.kind === 'bush' ? 6 : 4;
  state.addFloat(node.x, node.y - 26, `+${gain} ${LABEL[kind]}`, COLOR[kind]);
  state.burst(node.x, node.y, COLOR[kind], 10);
  state.audio.chop();
  if (node.hp <= 0) {
    if (node.kind === 'tree') { p.inv.wood += 2; p.gathered += 2; state.addFloat(node.x, node.y - 44, '+2 Wood  Timber!', '#d9a066'); }
    if (node.kind === 'bush') { node.berries = false; node.regrow = 40; }
    if (node.kind === 'rock') { p.inv.stone += 1; p.gathered += 1; state.addFloat(node.x, node.y - 44, '+1 Stone', '#c9c9c9'); }
    state.burst(node.x, node.y, COLOR[kind], 16);
    state.audio.fell();
    return 'down';
  }
  return 'hit';
}

// Space swings at the nearest node around the player, no aiming needed.
export function swingNear(state) {
  const p = state.player;
  const node = nearestNode(state.world, p.x, p.y, SWING_ARC + 30);
  if (node) return swingAt(state, node.x, node.y);
  const wolf = state.creatures.wolves.find((w) => dist(w.x, w.y, p.x, p.y) < SWING_ARC + 20);
  if (wolf) return swingAt(state, wolf.x, wolf.y);
  p.swing = 0.28; p.swingX = p.x + p.face * 40; p.swingY = p.y;
  return 'nothing';
}
