// Procedural landscape: seeded arena with walls, crates, barrels, decor, loot points.
// Ground is pre-rendered once to an offscreen canvas for performance.

import { makeRng } from './rng.js';

export const WORLD_W = 2400;
export const WORLD_H = 1600;

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const walls = [];   // {x,y,w,h, kind}
  const crates = [];  // destructible {x,y,w,h,hp, body}
  const barrels = []; // explosive {x,y,r,hp}
  const lootPoints = [];
  const decor = [];

  // outer border handled as 4 walls
  const T = 40;
  walls.push({ x: 0, y: 0, w: WORLD_W, h: T, kind: 'border' });
  walls.push({ x: 0, y: WORLD_H - T, w: WORLD_W, h: T, kind: 'border' });
  walls.push({ x: 0, y: 0, w: T, h: WORLD_H, kind: 'border' });
  walls.push({ x: WORLD_W - T, y: 0, w: T, h: WORLD_H, kind: 'border' });

  // building blocks (cover)
  const blocks = 13;
  for (let i = 0; i < blocks; i++) {
    const w = rng.range(140, 320);
    const h = rng.range(90, 220);
    const x = rng.range(120, WORLD_W - 120 - w);
    const y = rng.range(120, WORLD_H - 120 - h);
    // keep center spawn area clearer
    if (Math.abs(x + w / 2 - WORLD_W / 2) < 260 && Math.abs(y + h / 2 - WORLD_H / 2) < 200) continue;
    walls.push({ x, y, w, h, kind: rng.chance(0.5) ? 'building' : 'rock' });
  }

  // crates
  for (let i = 0; i < 26; i++) {
    const s = rng.range(34, 52);
    const x = rng.range(80, WORLD_W - 80 - s);
    const y = rng.range(80, WORLD_H - 80 - s);
    if (overlapsAny(x, y, s, s, walls, 30)) continue;
    crates.push({ x, y, w: s, h: s, hp: 30, alive: true });
  }

  // explosive barrels
  for (let i = 0; i < 7; i++) {
    const x = rng.range(120, WORLD_W - 120);
    const y = rng.range(120, WORLD_H - 120);
    if (overlapsAny(x - 14, y - 14, 28, 28, walls, 20)) continue;
    barrels.push({ x, y, r: 14, hp: 15, alive: true });
  }

  // loot points (open ground, away from walls)
  for (let i = 0; i < 40; i++) {
    const x = rng.range(100, WORLD_W - 100);
    const y = rng.range(100, WORLD_H - 100);
    if (overlapsAny(x - 20, y - 20, 40, 40, walls, 10)) continue;
    lootPoints.push({ x, y });
  }

  // decor
  for (let i = 0; i < 220; i++) {
    decor.push({
      x: rng.range(50, WORLD_W - 50),
      y: rng.range(50, WORLD_H - 50),
      kind: rng.pick(['grass', 'crack', 'puddle', 'pebble']),
      s: rng.range(4, 16),
      rot: rng.range(0, Math.PI * 2),
    });
  }

  return { seed, walls, crates, barrels, lootPoints, decor, rng };
}

function overlapsAny(x, y, w, h, rects, pad) {
  for (const r of rects) {
    if (x < r.x + r.w + pad && x + w + pad > r.x && y < r.y + r.h + pad && y + h + pad > r.y) return true;
  }
  return false;
}

// Pre-render ground + decor to offscreen canvas (world-sized, scaled down 0.5 for memory).
export function renderGround(world) {
  const scale = 0.5;
  const c = document.createElement('canvas');
  c.width = WORLD_W * scale;
  c.height = WORLD_H * scale;
  const ctx = c.getContext('2d');
  ctx.scale(scale, scale);

  // base
  const g = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  g.addColorStop(0, '#3d4a35');
  g.addColorStop(0.5, '#46543c');
  g.addColorStop(1, '#39462f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // subtle noise patches
  const rng = makeRng(world.seed ^ 0x9e3779b9);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.beginPath();
    ctx.ellipse(rng.range(0, WORLD_W), rng.range(0, WORLD_H), rng.range(20, 90), rng.range(10, 50), rng.range(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // decor
  for (const d of world.decor) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    if (d.kind === 'grass') {
      ctx.strokeStyle = 'rgba(120,160,90,0.7)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 4, 0); ctx.lineTo(i * 6, -d.s); ctx.stroke();
      }
    } else if (d.kind === 'crack') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-d.s, 0); ctx.lineTo(0, d.s * 0.4); ctx.lineTo(d.s, -d.s * 0.3); ctx.stroke();
    } else if (d.kind === 'puddle') {
      ctx.fillStyle = 'rgba(90,130,170,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 0, d.s * 1.6, d.s * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.arc(0, 0, d.s * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  return { canvas: c, scale };
}

export function drawWorld(ctx, world, ground, camera) {
  // ground
  const gs = ground.scale;
  ctx.drawImage(ground.canvas, camera.x * gs, camera.y * gs, camera.w * gs, camera.h * gs, camera.x, camera.y, camera.w, camera.h);

  // walls
  for (const w of world.walls) {
    if (w.kind === 'border') {
      ctx.fillStyle = '#2b2f36';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = '#454b57';
      ctx.fillRect(w.x, w.y, w.w, 6);
    } else if (w.kind === 'building') {
      ctx.fillStyle = '#5a5148';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = '#6e6459';
      ctx.fillRect(w.x, w.y, w.w, 8);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x + 4, w.y + 4, w.w - 8, w.h - 8);
      // windows
      ctx.fillStyle = 'rgba(180,220,255,0.25)';
      const cols = Math.max(1, Math.floor(w.w / 60));
      for (let i = 0; i < cols; i++) ctx.fillRect(w.x + 14 + i * 60, w.y + 14, 26, 18);
    } else {
      ctx.fillStyle = '#4a4f55';
      ctx.beginPath();
      ctx.roundRect(w.x, w.y, w.w, w.h, 12);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(w.x + 6, w.y + 6, w.w - 12, 10, 6);
      ctx.fill();
    }
  }

  // crates
  for (const c of world.crates) {
    if (!c.alive) continue;
    ctx.fillStyle = '#8d6e3f';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = '#5d4a26';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + c.w, c.y + c.h);
    ctx.moveTo(c.x + c.w, c.y); ctx.lineTo(c.x, c.y + c.h);
    ctx.stroke();
    if (c.hp < 30) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(c.x, c.y + c.h - 5, c.w * (c.hp / 30), 5);
    }
  }

  // barrels
  for (const b of world.barrels) {
    if (!b.alive) continue;
    ctx.fillStyle = '#c62828';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7f0000';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
  }
}

export function isInsideWall(world, x, y, r) {
  for (const w of world.walls) {
    if (x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h) return true;
  }
  return false;
}

export function randomSpawnPoint(world) {
  for (let tries = 0; tries < 60; tries++) {
    const x = 120 + Math.random() * (WORLD_W - 240);
    const y = 120 + Math.random() * (WORLD_H - 240);
    if (!isInsideWall(world, x, y, 30)) return { x, y };
  }
  return { x: WORLD_W / 2, y: WORLD_H / 2 };
}
