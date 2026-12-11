// Bot AI: seek loot when unarmed → seek enemies → strafe, keep distance, reload, grab ammo.

import { dist } from './physics.js';

export class Bot {
  constructor(player, game) {
    this.p = player;
    this.game = game;
    this.thinkTimer = Math.random() * 0.3;
    this.moveTarget = null;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = 0;
    this.reaction = 0.25 + Math.random() * 0.35; // aim delay
    this.aimError = 0.05 + Math.random() * 0.12;
  }

  update(dt) {
    const p = this.p;
    if (!p.alive) return;
    this.thinkTimer -= dt;
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeTimer = 0.8 + Math.random() * 1.2;
    }

    // find nearest enemy
    let enemy = null, enemyDist = Infinity;
    for (const other of this.game.players) {
      if (other === p || !other.alive) continue;
      const d = dist(p.body.x, p.body.y, other.body.x, other.body.y);
      if (d < enemyDist) { enemyDist = d; enemy = other; }
    }

    const weapon = p.currentWeapon();
    const unarmed = !weapon || weapon.archetype === 'fists';
    const lowAmmo = weapon && weapon.archetype !== 'fists' && (weapon.ammoInMag === 0 || weapon.reserve === 0);

    let tx = p.body.x, ty = p.body.y;
    let wantFire = false;
    let aimX = p.body.x + Math.cos(p.aimAngle) * 100;
    let aimY = p.body.y + Math.sin(p.aimAngle) * 100;

    if (enemy && enemyDist < 620 && !unarmed && !lowAmmo) {
      // combat: keep preferred range, strafe
      const pref = weapon.archetype === 'shotgun' ? 140 : weapon.archetype === 'sniper' ? 420 : 260;
      const dx = p.body.x - enemy.body.x, dy = p.body.y - enemy.body.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / d, ny = dy / d;
      // strafe perpendicular
      const sx = -ny * this.strafeDir, sy = nx * this.strafeDir;
      let mx = nx * 0.6 + sx * 0.8, my = ny * 0.6 + sy * 0.8;
      if (enemyDist < pref - 40) { mx = nx; my = ny; }
      else if (enemyDist > pref + 60) { mx = -nx * 0.7 + sx * 0.5; my = -ny * 0.7 + sy * 0.5; }
      tx = p.body.x + mx * 100; ty = p.body.y + my * 100;
      // aim with error + reaction
      this.reaction -= dt;
      aimX = enemy.body.x + enemy.body.vx * 0.15;
      aimY = enemy.body.y + enemy.body.vy * 0.15;
      if (this.reaction <= 0) {
        wantFire = enemyDist < (weapon.range || 500);
        // add aim error
        const err = this.aimError * enemyDist;
        aimX += (Math.random() - 0.5) * err;
        aimY += (Math.random() - 0.5) * err;
        if (Math.random() < dt * 2) this.reaction = 0.1 + Math.random() * 0.2;
      }
    } else {
      // seek loot: weapon first, then ammo, then wander toward center/enemy
      let target = null, best = Infinity;
      for (const loot of this.game.loot) {
        if (loot.kind === 'weapon' && unarmed) {
          const d = dist(p.body.x, p.body.y, loot.x, loot.y);
          if (d < best) { best = d; target = loot; }
        }
      }
      if (!target) {
        for (const loot of this.game.loot) {
          if (loot.kind === 'ammo') {
            const d = dist(p.body.x, p.body.y, loot.x, loot.y);
            if (d < best) { best = d; target = loot; }
          }
        }
      }
      if (target) { tx = target.x; ty = target.y; }
      else if (enemy) { tx = enemy.body.x; ty = enemy.body.y; }
      else { tx = 1200 + Math.sin(p.id.length * 7 + this.thinkTimer) * 400; ty = 800 + Math.cos(p.id.length * 5) * 300; }
      // face movement
      aimX = tx; aimY = ty;
      // reload if needed
      if (weapon && weapon.archetype !== 'fists' && weapon.ammoInMag === 0 && weapon.reserve > 0) {
        this.game.tryReload(p);
      }
    }

    // move toward target
    const dx = tx - p.body.x, dy = ty - p.body.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      p.inputMove.x = dx / d; p.inputMove.y = dy / d;
    } else { p.inputMove.x = 0; p.inputMove.y = 0; }

    // aim angle
    const adx = aimX - p.body.x, ady = aimY - p.body.y;
    if (Math.hypot(adx, ady) > 4) p.aimAngle = Math.atan2(ady, adx);
    p.inputFire = wantFire;
  }
}
