// Procedural weapons: archetype + seeded randomization => unique stats, name, and look.
// No image assets — every gun is drawn from its spec on canvas.

import { makeRng } from './rng.js';

export const AMMO_CLASSES = ['light', 'heavy', 'shells', 'rockets'];

const ARCHETYPES = {
  pistol:   { label: 'Pistol',   ammo: 'light',   dmg: [12, 20], rate: [3.5, 5],   spread: [0.02, 0.05], pellets: [1],     mag: [12, 15], reload: [0.9, 1.2], speed: [620, 720], range: [520, 640],  knock: [60, 90],   auto: false, barrel: 14 },
  smg:      { label: 'SMG',      ammo: 'light',   dmg: [8, 13],  rate: [11, 14],  spread: [0.06, 0.11], pellets: [1],     mag: [28, 36], reload: [1.3, 1.7], speed: [640, 760], range: [480, 600],  knock: [45, 70],   auto: true,  barrel: 16 },
  rifle:    { label: 'Rifle',    ammo: 'heavy',   dmg: [16, 26], rate: [6, 8],    spread: [0.015, 0.04], pellets: [1],    mag: [22, 30], reload: [1.5, 2.0], speed: [780, 920], range: [700, 900],  knock: [80, 120],  auto: true,  barrel: 24 },
  shotgun:  { label: 'Shotgun',  ammo: 'shells',  dmg: [7, 11],  rate: [1.1, 1.5], spread: [0.16, 0.26], pellets: [6, 8],  mag: [5, 7],   reload: [1.8, 2.4], speed: [560, 680], range: [300, 420],  knock: [140, 200], auto: false, barrel: 22 },
  sniper:   { label: 'Sniper',   ammo: 'heavy',   dmg: [60, 95], rate: [0.7, 1.0], spread: [0.001, 0.008], pellets: [1], mag: [4, 6],   reload: [2.2, 2.8], speed: [1100, 1400], range: [1000, 1300], knock: [220, 300], auto: false, barrel: 34, pierce: true },
  lmg:      { label: 'LMG',      ammo: 'heavy',   dmg: [10, 16], rate: [9, 12],   spread: [0.05, 0.09], pellets: [1],     mag: [50, 70], reload: [2.6, 3.4], speed: [700, 820], range: [600, 800],  knock: [55, 85],   auto: true,  barrel: 26 },
  launcher: { label: 'Launcher', ammo: 'rockets', dmg: [45, 70], rate: [0.9, 1.3], spread: [0.01, 0.03], pellets: [1],    mag: [3, 5],   reload: [2.0, 2.6], speed: [420, 540], range: [560, 720],  knock: [260, 340], auto: false, barrel: 28, explosive: true },
};

const NAME_A = ['Krait', 'Nova', 'Vex', 'Havoc', 'Raptor', 'Talon', 'Mamba', 'Cobra', 'Viper', 'Falcon', 'Hydra', 'Onyx', 'Zephyr', 'Rogue', 'Titan', 'Echo', 'Juno', 'Kestrel', 'Lynx', 'Orca'];
const NAME_B = ['-9', 'R', 'X', 'Mk.II', 'S', '7', 'K', 'Prime', 'One', 'Z', 'V', 'H', ''];
const COLORS = ['#2b2f36', '#3a3f4a', '#4a4238', '#333a33', '#40343a', '#2e3a44', '#54422a', '#3d3d3d'];

export function generateWeapon(seed, forceArchetype = null) {
  const rng = makeRng(seed);
  const keys = Object.keys(ARCHETYPES);
  const archKey = forceArchetype || rng.pick(keys);
  const a = ARCHETYPES[archKey];
  const name = rng.pick(NAME_A) + rng.pick(NAME_B);
  const weapon = {
    id: 'w' + seed.toString(36),
    seed,
    archetype: archKey,
    label: a.label,
    name,
    ammoClass: a.ammo,
    damage: rng.range(a.dmg[0], a.dmg[1]),
    fireRate: rng.range(a.rate[0], a.rate[1]),       // shots per second
    spread: rng.range(a.spread[0], a.spread[1]),     // radians
    pellets: rng.int(a.pellets[0], a.pellets[0] === a.pellets[1] ? a.pellets[1] : a.pellets[1]),
    magSize: rng.int(a.mag[0], a.mag[1]),
    reloadTime: rng.range(a.reload[0], a.reload[1]),
    bulletSpeed: rng.range(a.speed[0], a.speed[1]),
    range: rng.range(a.range[0], a.range[1]),
    knockback: rng.range(a.knock[0], a.knock[1]),
    auto: a.auto,
    barrel: a.barrel + rng.range(-3, 5),
    pierce: !!a.pierce,
    explosive: !!a.explosive,
    color: rng.pick(COLORS),
    accent: rng.pick(['#e8b93c', '#4fc3f7', '#ef5350', '#9ccc65', '#ba68c8', '#ffffff']),
    // runtime state
    ammoInMag: 0,
    reserve: 0,
    cooldown: 0,
    reloading: 0,
  };
  weapon.ammoInMag = weapon.magSize;
  weapon.reserve = weapon.magSize * 3;
  return weapon;
}

// Fists — the "weapon" you spawn with. Must find a real gun.
export function fists() {
  return {
    id: 'fists', seed: 0, archetype: 'fists', label: 'Fists', name: 'Fists',
    ammoClass: null, damage: 8, fireRate: 2.2, spread: 0.3, pellets: 1,
    magSize: Infinity, reloadTime: 0, bulletSpeed: 0, range: 46,
    knockback: 160, auto: true, barrel: 6, pierce: false, explosive: false,
    color: '#c98d64', accent: '#ffffff', ammoInMag: Infinity, reserve: Infinity,
    cooldown: 0, reloading: 0, melee: true,
  };
}

export function isFists(w) { return w && w.archetype === 'fists'; }

export function canFire(w) {
  return w && w.cooldown <= 0 && w.reloading <= 0 && (isFists(w) || w.ammoInMag > 0);
}

export function startReload(w) {
  if (isFists(w) || w.reloading > 0 || w.reserve <= 0 || w.ammoInMag >= w.magSize) return false;
  w.reloading = w.reloadTime;
  return true;
}

export function finishReload(w) {
  const need = w.magSize - w.ammoInMag;
  const take = Math.min(need, w.reserve);
  w.ammoInMag += take;
  w.reserve -= take;
  w.reloading = 0;
}

// Draw a procedural gun pointing +X (caller rotates). Length ~ barrel+18.
export function drawWeapon(ctx, w, scale = 1) {
  if (!w || isFists(w)) return;
  const L = (w.barrel + 16) * scale;
  ctx.save();
  // body
  ctx.fillStyle = w.color;
  ctx.fillRect(-6 * scale, -3.5 * scale, L * 0.62, 7 * scale);
  // barrel
  ctx.fillStyle = '#1c1e22';
  ctx.fillRect(L * 0.55, -2 * scale, L * 0.45, 4 * scale);
  // muzzle tip
  ctx.fillStyle = w.accent;
  ctx.fillRect(L * 0.97, -2.4 * scale, 3 * scale, 4.8 * scale);
  // grip
  ctx.fillStyle = '#23262b';
  ctx.fillRect(-4 * scale, 2 * scale, 5 * scale, 8 * scale);
  // magazine
  ctx.fillStyle = w.color;
  ctx.fillRect(4 * scale, 2 * scale, 5 * scale, 7 * scale);
  // sight
  ctx.fillStyle = '#111';
  ctx.fillRect(10 * scale, -5.5 * scale, 4 * scale, 2.5 * scale);
  ctx.restore();
}

export function weaponPickupLabel(w) {
  return `${w.name} ${w.label}`;
}
