// Emberfall — rendering: the valley, its creatures and the HUD, all drawn
// in one flat pixel-art style so the interface looks like the world it sits
// on. Day, dusk, night and dawn are painted as light itself: a dark veil
// with warm holes punched where firelight falls.
import { TILE, VIEW_W, VIEW_H, DAY_LENGTH, DAY_END, DUSK_END, NIGHT_END, CAMPFIRE_LIGHT, TORCH_LIGHT, LANTERN_LIGHT, WOLF_SAFE_RADIUS, COSTS } from './config.js';
import { dist } from './world.js';
import { costText } from './craft.js';

// 0 = high noon, 1 = the black of midnight. Drives the veil and the sky.
export function darknessAt(t) {
  if (t < DAY_END) return 0.08;
  if (t < DUSK_END) return 0.08 + ((t - DAY_END) / (DUSK_END - DAY_END)) * 0.55;
  if (t < NIGHT_END) return 0.63;
  return 0.63 - ((t - NIGHT_END) / (DAY_LENGTH - NIGHT_END)) * 0.55;
}
export function phaseName(t) {
  if (t < DAY_END) return 'Day';
  if (t < DUSK_END) return 'Dusk';
  if (t < NIGHT_END) return 'Night';
  return 'Dawn';
}

function px(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

export function drawWorld(ctx, state) {
  const cam = state.camera;
  const world = state.world;
  const t = state.time;
  const dark = darknessAt(t);
  // Meadow tiles, with a soft vignette of variety per tile.
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(world.cols - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(world.rows - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  const greens = ['#6fae4e', '#67a347', '#79b657', '#5f9c46'];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const v = world.tiles[ty][tx];
      ctx.fillStyle = greens[v];
      ctx.fillRect(tx * TILE - cam.x, ty * TILE - cam.y, TILE, TILE);
      if (v === 2) { ctx.fillStyle = '#86c768'; ctx.fillRect(tx * TILE + 14 - cam.x, ty * TILE + 20 - cam.y, 4, 10); ctx.fillRect(tx * TILE + 40 - cam.x, ty * TILE + 34 - cam.y, 4, 10); }
      if (v === 3) { ctx.fillStyle = '#ff8fb0'; ctx.fillRect(tx * TILE + 20 - cam.x, ty * TILE + 18 - cam.y, 5, 5); ctx.fillStyle = '#ffd76a'; ctx.fillRect(tx * TILE + 42 - cam.x, ty * TILE + 40 - cam.y, 5, 5); }
    }
  }
  // The pond, still and blue, with a pale shore.
  const pond = world.pond;
  ctx.fillStyle = '#c9b183';
  ctx.beginPath(); ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx + 10, pond.ry + 10, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#4f9ec4';
  ctx.beginPath(); ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.ellipse(pond.x - 60 - cam.x, pond.y - 30 - cam.y, 90, 16, -0.3, 0, 6.283); ctx.fill();

  // Flowers and fibre tufts lie flat on the grass.
  for (const f of world.flowers) {
    if (f.x < cam.x - 20 || f.x > cam.x + VIEW_W + 20 || f.y < cam.y - 20 || f.y > cam.y + VIEW_H + 20) continue;
    ctx.fillStyle = f.hue > 0.5 ? '#ff8fb0' : '#ffd76a';
    ctx.fillRect(f.x - cam.x - 2, f.y - cam.y - 2, 4, 4);
  }
  for (const u of world.tufts) {
    if (u.hp <= 0) continue;
    if (u.x < cam.x - 20 || u.x > cam.x + VIEW_W + 20 || u.y < cam.y - 20 || u.y > cam.y + VIEW_H + 20) continue;
    ctx.strokeStyle = '#b7e39a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(u.x - cam.x - 6, u.y - cam.y + 6); ctx.lineTo(u.x - cam.x - 8, u.y - cam.y - 8);
    ctx.moveTo(u.x - cam.x, u.y - cam.y + 6); ctx.lineTo(u.x - cam.x, u.y - cam.y - 10);
    ctx.moveTo(u.x + 6 - cam.x, u.y - cam.y + 6); ctx.lineTo(u.x + 8 - cam.x, u.y - cam.y - 8);
    ctx.stroke();
  }

  // Everything that stands up is drawn far-to-near so nearer things overlap.
  const drawables = [];
  for (const tr of world.trees) if (tr.hp > 0) drawables.push({ y: tr.y, f: () => drawTree(ctx, tr, cam) });
  for (const r of world.rocks) if (r.hp > 0) drawables.push({ y: r.y, f: () => drawRock(ctx, r, cam) });
  for (const b of world.bushes) if (b.hp > 0) drawables.push({ y: b.y, f: () => drawBush(ctx, b, cam) });
  for (const w of world.walls) drawables.push({ y: w.y, f: () => drawWall(ctx, w, cam) });
  for (const c of world.campfires) drawables.push({ y: c.y, f: () => drawCampfire(ctx, c, cam, t) });
  for (const d of state.creatures.deer) drawables.push({ y: d.y, f: () => drawDeer(ctx, d, cam) });
  for (const r of state.creatures.rabbits) drawables.push({ y: r.y, f: () => drawRabbit(ctx, r, cam) });
  for (const w of state.creatures.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, cam) });
  drawables.push({ y: state.player.y, f: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Axe-swing arc, so a hit reads the instant it lands.
  const p = state.player;
  if (p.swing > 0) {
    const a = Math.atan2(p.swingY - p.y, p.swingX - p.x);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, 34, a - 0.9, a + 0.9); ctx.stroke();
  }
  // Burst particles and floating score text.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    px(ctx, pt.x - cam.x - 2, pt.y - cam.y - 2, 4, 4, pt.color);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.6));
    ctx.fillStyle = '#00000088'; ctx.fillText(f.text, f.x - cam.x + 1, f.y - cam.y + 1);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  // Drifting cloud shadows and rain, the weather the world wears.
  drawWeather(ctx, state);
  // Night veil + firelight, painted last over the world but under the HUD.
  drawLighting(ctx, state);
  if (p.hurt > 0) { ctx.fillStyle = `rgba(255,40,40,${p.hurt * 0.35})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
}

function drawTree(ctx, tr, cam) {
  const x = tr.x - cam.x, y = tr.y - cam.y;
  const sway = Math.sin(Date.now() / 900 + tr.sway) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 14, 20, 7, 0, 0, 6.283); ctx.fill();
  px(ctx, x - 4, y - 6, 8, 20, '#6b4423');
  ctx.fillStyle = tr.hp < tr.maxHp ? '#2e6b34' : '#2f7a38';
  ctx.beginPath(); ctx.moveTo(x - 22 + sway, y - 4); ctx.lineTo(x + sway, y - 52); ctx.lineTo(x + 22 + sway, y - 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a8f42';
  ctx.beginPath(); ctx.moveTo(x - 16 + sway, y - 26); ctx.lineTo(x + sway, y - 62); ctx.lineTo(x + 16 + sway, y - 26); ctx.closePath(); ctx.fill();
  if (tr.hp < tr.maxHp) { ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText('×'.repeat(tr.hp), x, y - 66); }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x, y = r.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 22, 7, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#8d8d8d';
  ctx.beginPath(); ctx.moveTo(x - 22, y + 10); ctx.lineTo(x - 16, y - 14); ctx.lineTo(x + 4, y - 20); ctx.lineTo(x + 20, y - 6); ctx.lineTo(x + 18, y + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9a9a9';
  ctx.beginPath(); ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 4, y - 20); ctx.lineTo(x + 12, y - 8); ctx.lineTo(x - 4, y - 4); ctx.closePath(); ctx.fill();
  if (r.hp < r.maxHp) { ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText('×'.repeat(r.hp), x, y - 26); }
}

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x, y = b.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath(); ctx.ellipse(x, y + 10, 18, 6, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#3f7d33';
  ctx.beginPath(); ctx.arc(x - 8, y, 11, 0, 6.283); ctx.arc(x + 8, y, 11, 0, 6.283); ctx.arc(x, y - 8, 12, 0, 6.283); ctx.fill();
  if (b.berries) {
    ctx.fillStyle = '#ff6b81';
    ctx.fillRect(x - 12, y - 6, 5, 5); ctx.fillRect(x + 2, y - 12, 5, 5); ctx.fillRect(x + 8, y - 2, 5, 5);
  }
}

function drawWall(ctx, w, cam) {
  const x = w.x - cam.x, y = w.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x - 26, y + 8, 52, 6);
  px(ctx, x - 26, y - 18, 52, 10, '#8a5a2b');
  px(ctx, x - 26, y - 8, 52, 10, '#a06b33');
  px(ctx, x - 26, y + 2, 52, 8, '#7c4f24');
  ctx.fillStyle = '#5d3a17';
  px(ctx, x - 28, y - 20, 5, 32, '#5d3a17'); px(ctx, x + 23, y - 20, 5, 32, '#5d3a17');
}

function drawCampfire(ctx, c, cam, t) {
  const x = c.x - cam.x, y = c.y - cam.y;
  const flick = Math.sin(Date.now() / 90) * 2 + Math.sin(Date.now() / 47) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 26, 8, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#7a7a7a';
  ctx.beginPath(); ctx.arc(x - 16, y + 8, 6, 0, 6.283); ctx.arc(x + 16, y + 8, 6, 0, 6.283); ctx.arc(x, y + 12, 6, 0, 6.283); ctx.fill();
  px(ctx, x - 14, y + 2, 28, 5, '#6b4423');
  px(ctx, x - 14, y + 6, 28, 5, '#54341a');
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath(); ctx.moveTo(x - 10, y + 4); ctx.lineTo(x + flick, y - 22); ctx.lineTo(x + 10, y + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.moveTo(x - 6, y + 4); ctx.lineTo(x + flick * 0.6, y - 13); ctx.lineTo(x + 6, y + 4); ctx.closePath(); ctx.fill();
}

function drawWolf(ctx, w, cam) {
  const x = w.x - cam.x, y = w.y - cam.y;
  const run = Math.sin(Date.now() / 110) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 10, 18, 6, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#5a5f6b'; // grey coat, darker than the deer's tan
  ctx.fillRect(x - 18, y - 8, 36, 14); // body
  ctx.fillRect(x + 12, y - 16, 12, 12); // head
  ctx.fillStyle = '#4a4f5a';
  ctx.beginPath(); ctx.moveTo(x + 13, y - 16); ctx.lineTo(x + 16, y - 24); ctx.lineTo(x + 20, y - 16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 20, y - 16); ctx.lineTo(x + 23, y - 24); ctx.lineTo(x + 25, y - 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff3b30'; // red eyes — the threat reads at a glance
  ctx.fillRect(x + 17, y - 13, 3, 3); ctx.fillRect(x + 22, y - 13, 3, 3);
  ctx.fillStyle = '#3c4048';
  px(ctx, x - 16, y + 6 + run, 5, 8, '#3c4048'); px(ctx, x + 11, y + 6 - run, 5, 8, '#3c4048');
  if (w.hp < w.maxHp) { ctx.fillStyle = '#ff5a5a'; ctx.fillRect(x - 14, y - 30, 28 * (w.hp / w.maxHp), 4); }
}

function drawDeer(ctx, d, cam) {
  const x = d.x - cam.x, y = d.y - cam.y;
  const step = Math.sin(Date.now() / 160) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 10, 16, 5, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#c69a5e'; // warm tan, nothing like a wolf
  ctx.fillRect(x - 16, y - 10, 32, 14);
  ctx.fillRect(x + 10, y - 22, 10, 14);
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 12, y - 22); ctx.lineTo(x + 8, y - 32); ctx.moveTo(x + 18, y - 22); ctx.lineTo(x + 22, y - 32); ctx.stroke();
  ctx.fillStyle = '#8a6a35';
  px(ctx, x - 14, y + 4 + step, 4, 10, '#8a6a35'); px(ctx, x + 10, y + 4 - step, 4, 10, '#8a6a35');
}

function drawRabbit(ctx, r, cam) {
  const x = r.x - cam.x, y = r.y - cam.y;
  const hop = Math.abs(Math.sin(Date.now() / 200 + r.hop)) * -4;
  ctx.fillStyle = '#a9805a';
  ctx.beginPath(); ctx.ellipse(x, y + 6 + hop, 11, 8, 0, 0, 6.283); ctx.fill();
  ctx.fillRect(x - 2, y - 12 + hop, 4, 12);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + 1, y - 8 + hop, 2, 2);
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const cam = state.camera;
  const x = p.x - cam.x, y = p.y - cam.y;
  const bob = p.moving ? Math.sin(Date.now() / 130) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 14, 14, 5, 0, 0, 6.283); ctx.fill();
  // Hooded wanderer: teal cloak, warm face, a lantern swinging at the side.
  ctx.fillStyle = '#2e7f7a';
  ctx.fillRect(x - 9, y - 8 + bob, 18, 20); // cloak
  ctx.fillStyle = '#f2c79b';
  ctx.fillRect(x - 6, y - 20 + bob, 12, 11); // face
  ctx.fillStyle = '#2e7f7a';
  ctx.beginPath(); ctx.moveTo(x - 9, y - 18 + bob); ctx.lineTo(x, y - 30 + bob); ctx.lineTo(x + 9, y - 18 + bob); ctx.closePath(); ctx.fill(); // hood
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(x + p.face * 12 - 3, y - 4 + bob, 6, 8); // lantern
  ctx.fillStyle = '#ff9d2e';
  ctx.fillRect(x + p.face * 12 - 1, y - 2 + bob, 2, 4);
  // The axe, carried and swung.
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3;
  const ang = p.swing > 0 ? -1.2 + (0.28 - p.swing) * 8 : -0.5;
  ctx.beginPath(); ctx.moveTo(x - p.face * 10, y + 2); ctx.lineTo(x - p.face * 10 + Math.cos(ang) * 18, y + 2 + Math.sin(ang) * 18); ctx.stroke();
  ctx.fillStyle = '#c9c9c9';
  ctx.fillRect(x - p.face * 10 + Math.cos(ang) * 18 - 3, y + 2 + Math.sin(ang) * 18 - 3, 7, 7);
}

function drawWeather(ctx, state) {
  const cam = state.camera;
  if (state.raining) {
    ctx.strokeStyle = 'rgba(180,200,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of state.rain) {
      const x = (d.x - cam.x * 0.4) % (VIEW_W + 40); const sx = x < 0 ? x + VIEW_W + 40 : x;
      const y = (d.y + d.v) % (VIEW_H + 20);
      ctx.moveTo(sx, y); ctx.lineTo(sx - 3, y + 12);
    }
    ctx.stroke();
  }
  // Cloud shadows drift across the valley.
  ctx.fillStyle = 'rgba(40,60,90,0.10)';
  for (const c of state.clouds) {
    const x = ((c.x - cam.x * 0.3) % (VIEW_W + 400)) - 200;
    const sx = x < -200 ? x + VIEW_W + 400 : x;
    ctx.beginPath(); ctx.ellipse(sx, c.y, 150, 42, 0, 0, 6.283); ctx.fill();
  }
}

function drawLighting(ctx, state) {
  const dark = darknessAt(state.time);
  if (dark <= 0.09) return;
  // One scratch canvas for the night veil, reused every frame.
  if (!state.lightCanvas) {
    state.lightCanvas = document.createElement('canvas');
    state.lightCanvas.width = VIEW_W; state.lightCanvas.height = VIEW_H;
  }
  const light = state.lightCanvas;
  const lctx = light.getContext('2d');
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = `rgba(8,12,34,${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const cam = state.camera;
  const hole = (x, y, r) => {
    const g = lctx.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(x, y, r, 0, 6.283); lctx.fill();
  };
  const p = state.player;
  hole(p.x - cam.x, p.y - cam.y, LANTERN_LIGHT);
  if (p.torch) hole(p.x - cam.x, p.y - cam.y, TORCH_LIGHT);
  for (const c of state.world.campfires) hole(c.x - cam.x, c.y - cam.y, CAMPFIRE_LIGHT);
  for (const t of state.world.torches) hole(t.x - cam.x, t.y - cam.y, TORCH_LIGHT * 0.7);
  ctx.drawImage(light, 0, 0);
  // Warm tint where the fires burn, so the glow feels like firelight.
  ctx.globalCompositeOperation = 'lighter';
  for (const c of state.world.campfires) {
    const x = c.x - cam.x, y = c.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 130);
    g.addColorStop(0, 'rgba(255,157,46,0.20)');
    g.addColorStop(1, 'rgba(255,157,46,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 130, 0, 6.283); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ---- the HUD, drawn in the same flat pixel style as the world ----
export function drawHUD(ctx, state) {
  const p = state.player;
  const t = state.time;
  ctx.textAlign = 'left';
  // Top-left panel: health, hunger, day and time.
  panel(ctx, 12, 12, 300, 96);
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText('EMBERFALL', 24, 32);
  bar(ctx, 24, 40, 180, 12, p.hp / p.maxHp, '#e5484d', '#571e22');
  ctx.fillStyle = '#fff'; ctx.font = '12px monospace';
  ctx.fillText('♥ ' + Math.ceil(p.hp), 212, 51);
  bar(ctx, 24, 58, 180, 12, p.hunger / p.maxHunger, '#f5a623', '#5c3d12');
  ctx.fillText('🍖 ' + Math.ceil(p.hunger), 212, 69);
  const day = state.day;
  ctx.fillStyle = '#ffe9c9'; ctx.font = 'bold 13px monospace';
  ctx.fillText(`${phaseName(t)}  ·  Day ${day}`, 24, 92);
  // Sun / moon dial: a dot travelling an arc from dawn to dawn.
  const frac = t / DAY_LENGTH;
  const ax = 268, ay = 88, ar = 14;
  ctx.strokeStyle = '#ffe9c9'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, ar, Math.PI, 0); ctx.stroke();
  const ang = Math.PI + frac * Math.PI;
  const dx = ax + Math.cos(ang) * ar, dy = ay - Math.sin(ang) * ar;
  ctx.fillStyle = state.isNight ? '#e8ecff' : '#ffd76a';
  ctx.beginPath(); ctx.arc(dx, dy, 6, 0, 6.283); ctx.fill();

  // Top-right panel: the inventory — small, counted, always visible.
  panel(ctx, VIEW_W - 252, 12, 240, 96);
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText('PACK', VIEW_W - 240, 32);
  const inv = [
    ['🪵 Wood', p.inv.wood, '#d9a066'],
    ['🪨 Stone', p.inv.stone, '#c9c9c9'],
    ['🫐 Berries', p.inv.berries, '#ff6b81'],
    ['🌾 Fibre', p.inv.fibre, '#b7e39a'],
  ];
  ctx.font = '13px monospace';
  inv.forEach((row, i) => {
    const y = 52 + i * 14;
    ctx.fillStyle = row[2]; ctx.fillRect(VIEW_W - 240, y - 9, 10, 10);
    ctx.fillStyle = '#fff'; ctx.fillText(row[0], VIEW_W - 224, y);
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px monospace';
    ctx.fillText('×' + row[1], VIEW_W - 60, y);
    ctx.font = '13px monospace';
  });

  // Bottom bar: what to do next, and the craft keys with their costs.
  panel(ctx, 12, VIEW_H - 66, VIEW_W - 24, 54);
  ctx.font = '13px monospace'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText(state.hint, 24, VIEW_H - 44);
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`[1] Campfire (${costText('campfire')})   [2] Wall (${costText('wall')})   [3] Torch (${costText('torch')})   [E] Eat berry   [Space] Chop   [P] Pause`, 24, VIEW_H - 24);
  // Score, bottom-right above the bar.
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#ffd76a';
  ctx.fillText(`SCORE ${state.score}   ·   Days survived ${state.daysSurvived}`, VIEW_W - 24, VIEW_H - 78);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,26,20,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffe9c9'; ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(255,233,201,0.25)';
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, w * frac), h);
  ctx.strokeStyle = '#ffe9c9'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

// Title and game-over screens, same palette, same type.
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,16,10,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 72px monospace';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 250);
  ctx.fillStyle = '#ffe9c9'; ctx.font = 'bold 22px monospace';
  ctx.fillText('A tiny survival game — gather by day, endure the night', VIEW_W / 2, 300);
  ctx.font = '16px monospace'; ctx.fillStyle = '#fff';
  ctx.fillText('WASD / arrows to walk  ·  Click (or Space) to chop, mine and pick', VIEW_W / 2, 350);
  ctx.fillText('1 campfire  ·  2 log wall  ·  3 torch  ·  E eat a berry  ·  P pause  ·  M mute', VIEW_W / 2, 380);
  ctx.fillText('Wolves hunt after dark. Firelight keeps them away.', VIEW_W / 2, 410);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 20px monospace';
  ctx.fillText(state.blink ? '— CLICK TO BEGIN —' : '', VIEW_W / 2, 470);
  ctx.textAlign = 'left';
}

export function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,8,8,0.66)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a5a'; ctx.font = 'bold 56px monospace';
  ctx.fillText(state.overReason === 'starved' ? 'YOU STARVED' : 'THE WOLVES GOT YOU', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff'; ctx.font = '20px monospace';
  ctx.fillText(`Days survived: ${state.daysSurvived}   ·   Score: ${state.score}`, VIEW_W / 2, 350);
  ctx.fillText(`Gathered: ${state.player.gathered}   ·   Built: ${state.player.crafted}   ·   Wolves driven off: ${state.player.wolvesSlain}`, VIEW_W / 2, 385);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 20px monospace';
  ctx.fillText('Press R to try again', VIEW_W / 2, 440);
  ctx.textAlign = 'left';
}
