// Procedural characters: seeded look (skin, shirt, pants, hair, hat, size).
// Top-down canvas drawing with walk-cycle animation. No image assets.

import { makeRng } from './rng.js';
import { drawWeapon } from './weapons.js';

const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0663a'];
const SHIRTS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1', '#fdd835', '#f5f5f5', '#3949ab', '#d81b60'];
const PANTS = ['#37474f', '#4e342e', '#263238', '#5d4037', '#212121', '#3e2723'];
const HAIRS = ['#212121', '#4e342e', '#f9a825', '#b0bec5', '#6d4c41', '#e0e0e0', '#c62828'];

export function generateCharacter(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    skin: rng.pick(SKINS),
    shirt: rng.pick(SHIRTS),
    pants: rng.pick(PANTS),
    hair: rng.pick(HAIRS),
    hat: rng.chance(0.45) ? rng.pick(['cap', 'beanie', 'band']) : 'none',
    hatColor: rng.pick(SHIRTS),
    scale: rng.range(0.92, 1.08),
    sleeve: rng.pick(SHIRTS),
  };
}

// Draw top-down character at (0,0) facing aimAngle. walkPhase drives leg swing.
export function drawCharacter(ctx, look, aimAngle, walkPhase, moving, hurtFlash, weapon, recoil) {
  const s = look.scale;
  ctx.save();
  ctx.scale(s, s);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs (walk cycle)
  const swing = moving ? Math.sin(walkPhase) * 7 : 0;
  ctx.fillStyle = look.pants;
  ctx.fillRect(-7 + swing * 0.4, 6, 6, 10);
  ctx.fillRect(1 - swing * 0.4, 6, 6, 10);
  // shoes
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-7 + swing * 0.4, 14, 6, 3);
  ctx.fillRect(1 - swing * 0.4, 14, 6, 3);

  // torso
  ctx.fillStyle = hurtFlash > 0 ? '#ffffff' : look.shirt;
  ctx.beginPath();
  ctx.roundRect(-11, -9, 22, 18, 6);
  ctx.fill();
  // vest stripe
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-11, -2, 22, 4);

  // gun arm + weapon (rotated to aim)
  ctx.save();
  ctx.rotate(aimAngle);
  ctx.translate(-(recoil || 0), 0);
  // arm
  ctx.fillStyle = look.sleeve;
  ctx.fillRect(4, -3, 12, 6);
  ctx.fillStyle = look.skin;
  ctx.fillRect(14, -2.5, 5, 5);
  drawWeapon(ctx, weapon, 0.9);
  ctx.restore();

  // head
  ctx.fillStyle = hurtFlash > 0 ? '#ffffff' : look.skin;
  ctx.beginPath();
  ctx.arc(0, -2, 8, 0, Math.PI * 2);
  ctx.fill();
  // hair / hat
  if (look.hat === 'cap') {
    ctx.fillStyle = look.hatColor;
    ctx.beginPath();
    ctx.arc(0, -3.5, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-2, -12, 12, 3); // brim toward aim-ish (top-down approx)
  } else if (look.hat === 'beanie') {
    ctx.fillStyle = look.hatColor;
    ctx.beginPath();
    ctx.arc(0, -2, 8.2, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
  } else if (look.hat === 'band') {
    ctx.fillStyle = look.hatColor;
    ctx.fillRect(-8, -6, 16, 3.5);
  } else {
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.arc(0, -3, 7.5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  }

  ctx.restore();
}

// Small loot icon drawing for weapons/ammo on the ground.
export function drawLootIcon(ctx, kind, data) {
  ctx.save();
  if (kind === 'weapon') {
    ctx.rotate(-0.5);
    drawWeapon(ctx, data, 1.1);
  } else if (kind === 'ammo') {
    // ammo box
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-9, -7, 18, 14);
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(-9, -7, 18, 5);
    ctx.fillStyle = '#ffca28';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMMO', 0, 3);
  }
  ctx.restore();
}
