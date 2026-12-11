// Core game: players, bullets, loot, rounds, scoring, win conditions.

import { Body, collideCircles, collideCircleRect, segmentCircle, segmentRect, dist, clamp } from './physics.js';
import { generateWorld, drawWorld, renderGround, randomSpawnPoint, WORLD_W, WORLD_H } from './world.js';
import { generateWeapon, fists, isFists, canFire, startReload, finishReload, weaponPickupLabel } from './weapons.js';
import { generateCharacter, drawCharacter, drawLootIcon } from './characters.js';
import { Effects, SoundFX } from './effects.js';
import { Bot } from './bots.js';
import { Net } from './net.js';

const PLAYER_R = 16;
const PLAYER_SPEED = 230;
const ROUND_TIME = 180; // 3 minutes
const MAX_PLAYERS = 8;

let _uid = 0;
function uid(prefix) { return prefix + (++_uid).toString(36) + Math.random().toString(36).slice(2, 6); }

export class Player {
  constructor(id, name, isLocal, isBot, seed) {
    this.id = id;
    this.name = name;
    this.isLocal = isLocal;
    this.isBot = isBot;
    this.look = generateCharacter(seed);
    this.body = new Body(0, 0, PLAYER_R, { mass: 1, friction: 0.80, maxSpeed: PLAYER_SPEED + 60 });
    this.vx = 0; this.vy = 0; // mirrored for net/bots convenience
    this.aimAngle = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;
    this.respawnTimer = 0;
    this.kills = 0;
    this.deaths = 0;
    this.weapons = [fists(), null]; // slot 0 primary, slot 1 sidearm
    this.weaponSlot = 0;
    this.ammo = { light: 0, heavy: 0, shells: 0, rockets: 0 };
    this.walkPhase = 0;
    this.hurtFlash = 0;
    this.recoil = 0;
    this.inputMove = { x: 0, y: 0 };
    this.inputFire = false;
    this.lastHitBy = null;
    // remote interpolation
    this.targetX = 0; this.targetY = 0; this.targetAim = 0;
    this.hasRemoteState = false;
  }
  currentWeapon() { return this.weapons[this.weaponSlot] || this.weapons[0]; }
  syncVel() { this.vx = this.body.vx; this.vy = this.body.vy; }
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.effects = new Effects();
    this.sfx = new SoundFX();
    this.net = new Net();
    this.players = [];
    this.bullets = [];
    this.loot = [];
    this.ragdolls = [];
    this.world = null;
    this.ground = null;
    this.camera = { x: 0, y: 0, w: 800, h: 600, zoom: 1 };
    this.localPlayer = null;
    this.state = 'menu'; // menu | playing | over
    this.roundTimer = ROUND_TIME;
    this.killFeed = [];
    this.mapSeed = 0;
    this.aimAssist = true;
    this.lootTimer = 0;
    this.onGameOver = null;
    this.onKillFeed = null;
    this.onHud = null;
    this._remoteByPeer = new Map();
  }

  // ---------- setup ----------
  async startMatch({ name, roomCode, seed }) {
    this.mapSeed = seed;
    this.world = generateWorld(seed);
    this.ground = renderGround(this.world);
    this.players = [];
    this.bullets = [];
    this.loot = [];
    this.ragdolls = [];
    this.killFeed = [];
    this.roundTimer = ROUND_TIME;
    this.state = 'playing';
    this.sfx.ensure();

    // local player
    const local = new Player('local', name || 'You', true, false, (seed ^ 0x1234) >>> 0);
    this.localPlayer = local;
    this.players.push(local);
    this._placePlayer(local);

    // net
    this.net.onPeerJoin = (peerId) => this._onPeerJoin(peerId);
    this.net.onPeerLeave = (peerId) => this._onPeerLeave(peerId);
    this.net.onState = (peerId, data) => this._onRemoteState(peerId, data);
    this.net.onEvent = (peerId, data) => this._onRemoteEvent(peerId, data);
    if (roomCode) {
      await this.net.join(roomCode, name);
    }

    // fill with bots so the lobby is always alive (bots are local-only)
    const botNames = ['Rex', 'Nova', 'Viper', 'Ghost', 'Blaze', 'Echo', 'Juno', 'Krait'];
    const target = Math.min(MAX_PLAYERS, 5);
    for (let i = 0; i < target - 1; i++) {
      const bot = new Player(uid('bot'), botNames[i % botNames.length], false, true, (seed ^ (0xabcd + i * 7919)) >>> 0);
      bot.bot = new Bot(bot, this);
      this.players.push(bot);
      this._placePlayer(bot);
    }

    this._seedLoot(14);
    this._pushFeed(`Room ${roomCode || 'SOLO'} — find a weapon!`);
  }

  _placePlayer(p) {
    const s = randomSpawnPoint(this.world);
    p.body.x = s.x; p.body.y = s.y;
    p.body.vx = 0; p.body.vy = 0;
    p.hp = p.maxHp; p.alive = true;
    p.weapons = [fists(), null];
    p.weaponSlot = 0;
    p.ammo = { light: 0, heavy: 0, shells: 0, rockets: 0 };
    p.targetX = s.x; p.targetY = s.y;
  }

  _seedLoot(n) {
    const pts = [...this.world.lootPoints].sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(n, pts.length); i++) {
      const pt = pts[i];
      if (i % 3 === 2) {
        this.loot.push({ id: uid('l'), kind: 'ammo', x: pt.x, y: pt.y, ammoClass: ['light', 'heavy', 'shells', 'rockets'][Math.floor(Math.random() * 4)], amount: 24 + Math.floor(Math.random() * 30), bob: Math.random() * 6 });
      } else {
        const seed = (this.mapSeed ^ (i * 2654435761)) >>> 0;
        this.loot.push({ id: uid('l'), kind: 'weapon', x: pt.x, y: pt.y, weapon: generateWeapon(seed), bob: Math.random() * 6 });
      }
    }
  }

  // ---------- net ----------
  _onPeerJoin(peerId) {
    if (this._remoteByPeer.has(peerId)) return;
    const p = new Player(peerId, 'Player', false, false, (peerId.length * 131 + 7) >>> 0);
    this._remoteByPeer.set(peerId, p);
    this.players.push(p);
    this._placePlayer(p);
    this._pushFeed(`${p.name} joined`);
    // remove one bot to keep lobby size sane
    const bot = this.players.find((x) => x.isBot);
    if (bot && this.players.length > MAX_PLAYERS) this.players.splice(this.players.indexOf(bot), 1);
  }

  _onPeerLeave(peerId) {
    const p = this._remoteByPeer.get(peerId);
    if (p) {
      this.players.splice(this.players.indexOf(p), 1);
      this._remoteByPeer.delete(peerId);
      this._pushFeed(`${p.name} left`);
    }
  }

  _onRemoteState(peerId, d) {
    const p = this._remoteByPeer.get(peerId);
    if (!p || !d) return;
    p.name = d.name || p.name;
    p.targetX = d.x; p.targetY = d.y;
    p.targetAim = d.aim;
    p.hp = d.hp; p.alive = d.alive;
    p.hasRemoteState = true;
    if (d.wname && p.currentWeapon() && p.currentWeapon().name !== d.wname) {
      // adopt remote weapon look (visual only)
      const w = generateWeapon(d.wseed || 1);
      w.name = d.wname;
      p.weapons[p.weaponSlot] = w;
    }
  }

  _onRemoteEvent(peerId, d) {
    if (!d) return;
    const p = this._remoteByPeer.get(peerId);
    if (d.t === 'hello' && p) p.name = d.name || p.name;
    if (d.t === 'shoot' && p) {
      this._spawnBullet(p, d.weaponSeed, d.aim, true);
    }
    if (d.t === 'hit' && this.localPlayer && this.localPlayer.alive) {
      this.damagePlayer(this.localPlayer, d.dmg, p, d.kx || 0, d.ky || 0);
    }
    if (d.t === 'explode') {
      this.effects.explosion(d.x, d.y, d.r || 120);
      if (this.localPlayer.alive && dist(this.localPlayer.body.x, this.localPlayer.body.y, d.x, d.y) < (d.r || 120)) {
        this.damagePlayer(this.localPlayer, d.dmg || 30, p, 0, 0);
      }
    }
  }

  // ---------- combat ----------
  tryReload(p) {
    const w = p.currentWeapon();
    if (w && startReload(w)) this.sfx.play('reload');
  }

  switchWeapon(p, slot) {
    if (slot === -1) {
      p.weaponSlot = p.weaponSlot === 0 ? 1 : 0;
      if (!p.weapons[p.weaponSlot]) p.weaponSlot = 0;
    } else if (p.weapons[slot]) {
      p.weaponSlot = slot;
    }
  }

  _spawnBullet(shooter, weaponSeed, aimAngle, isRemoteVisual = false) {
    const w = shooter.currentWeapon();
    if (!w) return;
    const mx = shooter.body.x + Math.cos(aimAngle) * 26;
    const my = shooter.body.y + Math.sin(aimAngle) * 26;
    for (let i = 0; i < w.pellets; i++) {
      const a = aimAngle + (Math.random() - 0.5) * 2 * w.spread;
      this.bullets.push({
        x: mx, y: my, px: mx, py: my,
        vx: Math.cos(a) * w.bulletSpeed, vy: Math.sin(a) * w.bulletSpeed,
        dmg: w.damage, range: w.range, traveled: 0,
        owner: shooter, knock: w.knockback, pierce: w.pierce, explosive: w.explosive,
        hitSet: new Set(),
      });
    }
    this.effects.muzzle(mx, my, aimAngle);
    this.effects.casing(shooter.body.x, shooter.body.y, aimAngle);
    shooter.recoil = 6;
    if (shooter.isLocal) {
      this.sfx.play(w.archetype === 'shotgun' ? 'shotgun' : w.archetype === 'sniper' ? 'sniper' : 'shoot');
      this.effects.addShake(w.archetype === 'shotgun' || w.archetype === 'sniper' ? 5 : 1.5);
      if (this.net.online) {
        this.net.broadcastEvent({ t: 'shoot', weaponSeed: w.seed, aim: aimAngle });
      }
    }
  }

  tryFire(p) {
    const w = p.currentWeapon();
    if (!w || !canFire(w)) return;
    if (!isFists(w)) {
      w.ammoInMag--;
      w.cooldown = 1 / w.fireRate;
      if (w.ammoInMag === 0 && w.reserve > 0) startReload(w);
    } else {
      w.cooldown = 1 / w.fireRate;
    }
    if (w.melee) {
      // melee arc: instant hit in front
      const hx = p.body.x + Math.cos(p.aimAngle) * 40;
      const hy = p.body.y + Math.sin(p.aimAngle) * 40;
      this.effects.burst(hx, hy, 4, '#ffffff', 80, 0.2, 2);
      for (const other of this.players) {
        if (other === p || !other.alive) continue;
        if (dist(hx, hy, other.body.x, other.body.y) < 34) {
          const a = Math.atan2(other.body.y - p.body.y, other.body.x - p.body.x);
          this.damagePlayer(other, w.damage, p, Math.cos(a) * w.knockback, Math.sin(a) * w.knockback);
        }
      }
      p.recoil = 4;
      if (p.isLocal) this.sfx.play('hit');
      return;
    }
    this._spawnBullet(p, w.seed, p.aimAngle);
  }

  damagePlayer(target, dmg, attacker, kx = 0, ky = 0) {
    if (!target.alive) return;
    target.hp -= dmg;
    target.hurtFlash = 0.15;
    target.body.applyImpulse(kx, ky);
    target.lastHitBy = attacker;
    const a = Math.atan2(ky, kx);
    this.effects.blood(target.body.x, target.body.y, a);
    this.effects.addFloater(target.body.x, target.body.y - 24, '-' + Math.round(dmg), '#ff5252');
    if (target.isLocal) {
      this.sfx.play('hurt');
      this.effects.flash = 0.5;
      this.effects.addShake(4);
    } else if (attacker && attacker.isLocal) {
      this.sfx.play('hit');
    }
    // notify attacker if remote (victim-authoritative)
    if (target.isLocal && attacker && !attacker.isLocal && !attacker.isBot && this.net.online) {
      this.net.broadcastEvent({ t: 'hit', dmg, kx, ky });
    }
    if (target.hp <= 0) this._killPlayer(target, attacker);
  }

  _killPlayer(target, attacker) {
    target.alive = false;
    target.hp = 0;
    target.deaths++;
    target.respawnTimer = 3;
    if (attacker && attacker !== target) attacker.kills++;
    this.effects.death(target.body.x, target.body.y);
    this.sfx.play('death');
    if (target.isLocal) this.effects.hitStop = 0.08;
    // ragdoll chunks
    for (let i = 0; i < 5; i++) {
      this.ragdolls.push({
        x: target.body.x, y: target.body.y,
        vx: target.body.vx * 0.6 + (Math.random() - 0.5) * 300,
        vy: target.body.vy * 0.6 + (Math.random() - 0.5) * 300,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        life: 1.6, color: i === 0 ? target.look.shirt : i === 1 ? target.look.skin : target.look.pants,
        size: 6 + Math.random() * 6,
      });
    }
    // drop weapon + ammo as loot
    const w = target.currentWeapon();
    if (w && !isFists(w)) {
      this.loot.push({ id: uid('l'), kind: 'weapon', x: target.body.x + 20, y: target.body.y + 10, weapon: w, bob: 0 });
    }
    this._pushFeed(`${attacker ? attacker.name : 'World'} ▸ ${target.name}`);
    if (target.isLocal) this._pushFeed('You died — respawning…');
    this._checkWin();
  }

  _explode(x, y, radius, dmg, owner) {
    this.effects.explosion(x, y, radius);
    this.sfx.play('explosion');
    for (const p of this.players) {
      if (!p.alive) continue;
      const d = dist(x, y, p.body.x, p.body.y);
      if (d < radius + p.body.radius) {
        const fall = 1 - (d / (radius + p.body.radius)) * 0.6;
        const a = Math.atan2(p.body.y - y, p.body.x - x);
        this.damagePlayer(p, dmg * fall, owner, Math.cos(a) * 320 * fall, Math.sin(a) * 320 * fall);
      }
    }
    // damage crates/barrels
    for (const c of this.world.crates) {
      if (c.alive && dist(x, y, c.x + c.w / 2, c.y + c.h / 2) < radius + 30) {
        c.hp -= dmg;
        if (c.hp <= 0) { c.alive = false; this.effects.burst(c.x + c.w / 2, c.y + c.h / 2, 14, '#8d6e3f', 200, 0.5, 4); }
      }
    }
    for (const b of this.world.barrels) {
      if (b.alive && dist(x, y, b.x, b.y) < radius + b.r) {
        b.alive = false;
        this._explode(b.x, b.y, 110, 45, owner);
      }
    }
    if (this.net.online && owner && owner.isLocal) {
      this.net.broadcastEvent({ t: 'explode', x, y, r: radius, dmg });
    }
  }

  _checkWin() {
    const alive = this.players.filter((p) => p.alive);
    if (alive.length === 1 && this.players.length > 1) {
      this._endMatch(alive[0]);
    }
  }

  _endMatch(winner) {
    this.state = 'over';
    this.sfx.play('win');
    if (this.onGameOver) this.onGameOver(winner, [...this.players].sort((a, b) => b.kills - a.kills));
  }

  _pushFeed(text) {
    this.killFeed.unshift({ text, life: 4 });
    if (this.killFeed.length > 5) this.killFeed.pop();
    if (this.onKillFeed) this.onKillFeed(this.killFeed);
  }

  // ---------- update ----------
  update(dt, input) {
    if (this.state !== 'playing') return;
    this.roundTimer -= dt;
    if (this.roundTimer <= 0) {
      const winner = [...this.players].sort((a, b) => b.kills - a.kills)[0];
      this._endMatch(winner);
      return;
    }

    // local input
    const lp = this.localPlayer;
    if (lp && lp.alive) {
      lp.inputMove.x = input.move.x;
      lp.inputMove.y = input.move.y;
      // aim
      if (input.touchMode) {
        if (input.aim.active) lp.aimAngle = Math.atan2(input.aim.y, input.aim.x);
      } else {
        lp.aimAngle = Math.atan2(input.mouse.worldY - lp.body.y, input.mouse.worldX - lp.body.x);
      }
      // aim assist (touch): snap toward nearest enemy within cone
      if (this.aimAssist && input.touchMode && input.aim.firing) {
        let best = null, bestScore = 0.35; // radians
        for (const o of this.players) {
          if (o === lp || !o.alive) continue;
          const d = dist(lp.body.x, lp.body.y, o.body.x, o.body.y);
          if (d > 600) continue;
          const a = Math.atan2(o.body.y - lp.body.y, o.body.x - lp.body.x);
          let diff = Math.abs(((a - lp.aimAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (diff < bestScore) { bestScore = diff; best = o; }
        }
        if (best) lp.aimAngle = Math.atan2(best.body.y - lp.body.y, best.body.x - lp.body.x);
      }
      lp.inputFire = input.aim.firing;
    }

    // bots
    for (const p of this.players) {
      if (p.isBot && p.bot) p.bot.update(dt);
    }

    // players physics + weapons
    for (const p of this.players) {
      if (!p.alive) {
        if (!p.isLocal && !p.isBot) { /* remote dead handled by state */ }
        else {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0 && p.isBot) this._placePlayer(p);
          else if (p.respawnTimer <= 0 && p.isLocal) this._placePlayer(p);
        }
        continue;
      }
      if (!p.isLocal && !p.isBot) {
        // remote: interpolate toward snapshot
        if (p.hasRemoteState) {
          p.body.x += (p.targetX - p.body.x) * Math.min(1, dt * 12);
          p.body.y += (p.targetY - p.body.y) * Math.min(1, dt * 12);
          p.aimAngle += (((p.targetAim - p.aimAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 12);
        }
      } else {
        // movement accel
        const speed = PLAYER_SPEED;
        p.body.ax = p.inputMove.x * speed * 6;
        p.body.ay = p.inputMove.y * speed * 6;
        p.body.integrate(dt);
        // walk anim
        const sp = Math.hypot(p.body.vx, p.body.vy);
        if (sp > 20) p.walkPhase += dt * sp * 0.06;
      }
      // wall collision
      for (const w of this.world.walls) collideCircleRect(p.body, w);
      // crates as soft walls
      for (const c of this.world.crates) {
        if (c.alive) collideCircleRect(p.body, c);
      }
      // world bounds
      p.body.x = clamp(p.body.x, 60, WORLD_W - 60);
      p.body.y = clamp(p.body.y, 60, WORLD_H - 60);
      p.syncVel();

      // weapon timers
      const w = p.currentWeapon();
      if (w) {
        if (w.cooldown > 0) w.cooldown -= dt;
        if (w.reloading > 0) {
          w.reloading -= dt;
          if (w.reloading <= 0) finishReload(w);
        }
        if (p.inputFire && canFire(w)) this.tryFire(p);
      }
      if (p.hurtFlash > 0) p.hurtFlash -= dt;
      if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 40);
    }

    // player vs player soft collision
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        if (a.alive && b.alive) collideCircles(a.body, b.body);
      }
    }

    // bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.traveled += Math.hypot(b.vx, b.vy) * dt;
      let dead = false;

      // walls
      for (const w of this.world.walls) {
        const t = segmentRect(b.px, b.py, b.x, b.y, w);
        if (t >= 0) {
          const hx = b.px + (b.x - b.px) * t, hy = b.py + (b.y - b.py) * t;
          this.effects.impact(hx, hy, Math.atan2(b.vy, b.vx));
          this.effects.tracer(b.px, b.py, hx, hy);
          dead = true;
          break;
        }
      }
      // crates
      if (!dead) {
        for (const c of this.world.crates) {
          if (!c.alive) continue;
          const t = segmentRect(b.px, b.py, b.x, b.y, c);
          if (t >= 0) {
            const hx = b.px + (b.x - b.px) * t, hy = b.py + (b.y - b.py) * t;
            this.effects.impact(hx, hy, Math.atan2(b.vy, b.vx));
            c.hp -= b.dmg;
            if (c.hp <= 0) {
              c.alive = false;
              this.effects.burst(c.x + c.w / 2, c.y + c.h / 2, 14, '#8d6e3f', 200, 0.5, 4);
              if (Math.random() < 0.4) {
                this.loot.push({ id: uid('l'), kind: 'ammo', x: c.x + c.w / 2, y: c.y + c.h / 2, ammoClass: ['light', 'heavy', 'shells'][Math.floor(Math.random() * 3)], amount: 20, bob: 0 });
              }
            }
            dead = true;
            break;
          }
        }
      }
      // barrels
      if (!dead) {
        for (const bar of this.world.barrels) {
          if (!bar.alive) continue;
          const t = segmentCircle(b.px, b.py, b.x, b.y, bar.x, bar.y, bar.r);
          if (t >= 0) {
            bar.alive = false;
            this._explode(bar.x, bar.y, 120, 50, b.owner);
            dead = true;
            break;
          }
        }
      }
      // players
      if (!dead) {
        for (const p of this.players) {
          if (p === b.owner || !p.alive) continue;
          if (b.hitSet.has(p.id)) continue;
          const t = segmentCircle(b.px, b.py, b.x, b.y, p.body.x, p.body.y, p.body.radius);
          if (t >= 0) {
            const hx = b.px + (b.x - b.px) * t, hy = b.py + (b.y - b.py) * t;
            this.effects.tracer(b.px, b.py, hx, hy);
            if (b.explosive) {
              this._explode(hx, hy, 110, b.dmg, b.owner);
            } else {
              // headshot-ish: center hits deal 1.4x
              const centerDist = dist(hx, hy, p.body.x, p.body.y);
              const dmg = centerDist < 7 ? b.dmg * 1.4 : b.dmg;
              const a = Math.atan2(b.vy, b.vx);
              this.damagePlayer(p, dmg, b.owner, Math.cos(a) * b.knock, Math.sin(a) * b.knock);
            }
            b.hitSet.add(p.id);
            if (!b.pierce) { dead = true; break; }
          }
        }
      }
      if (!dead && b.traveled > b.range) dead = true;
      if (!dead) this.effects.tracer(b.px, b.py, b.x, b.y, b.explosive ? '#ff9800' : '#ffeb3b');
      if (dead) this.bullets.splice(i, 1);
    }

    // loot pickup (walk-over)
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      l.bob += dt * 3;
      for (const p of this.players) {
        if (!p.alive || (!p.isLocal && !p.isBot)) continue;
        if (dist(p.body.x, p.body.y, l.x, l.y) < 34) {
          if (l.kind === 'weapon') {
            const w = l.weapon;
            const cur = p.currentWeapon();
            if (isFists(cur)) {
              p.weapons[0] = w;
              p.weaponSlot = 0;
              p.ammo[w.ammoClass] = (p.ammo[w.ammoClass] || 0) + w.reserve;
              w.reserve = p.ammo[w.ammoClass];
              this.loot.splice(i, 1);
              if (p.isLocal) { this.effects.pickup(l.x, l.y); this.sfx.play('pickup'); this._pushFeed(`Got ${weaponPickupLabel(w)}`); }
              break;
            } else if (p.weapons[1] === null) {
              p.weapons[1] = w;
              p.ammo[w.ammoClass] = (p.ammo[w.ammoClass] || 0) + w.reserve;
              w.reserve = p.ammo[w.ammoClass];
              this.loot.splice(i, 1);
              if (p.isLocal) { this.effects.pickup(l.x, l.y); this.sfx.play('pickup'); }
              break;
            } else {
              // swap primary
              const old = p.weapons[0];
              p.weapons[0] = w;
              p.ammo[w.ammoClass] = (p.ammo[w.ammoClass] || 0) + w.reserve;
              w.reserve = p.ammo[w.ammoClass];
              l.weapon = old;
              if (p.isLocal) { this.effects.pickup(l.x, l.y); this.sfx.play('pickup'); }
              break;
            }
          } else if (l.kind === 'ammo') {
            p.ammo[l.ammoClass] = (p.ammo[l.ammoClass] || 0) + l.amount;
            // sync to current weapon reserve if matching
            const w = p.currentWeapon();
            if (w && w.ammoClass === l.ammoClass) w.reserve = p.ammo[l.ammoClass];
            this.loot.splice(i, 1);
            if (p.isLocal) { this.effects.pickup(l.x, l.y); this.sfx.play('pickup'); this._pushFeed(`+${l.amount} ${l.ammoClass} ammo`); }
            break;
          }
        }
      }
    }

    // ragdolls
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const r = this.ragdolls[i];
      r.life -= dt;
      r.x += r.vx * dt; r.y += r.vy * dt;
      r.vx *= Math.pow(0.4, dt); r.vy *= Math.pow(0.4, dt);
      r.rot += r.vr * dt;
      if (r.life <= 0) this.ragdolls.splice(i, 1);
    }

    // loot respawn (host or solo)
    this.lootTimer -= dt;
    if (this.lootTimer <= 0) {
      this.lootTimer = 6;
      if (this.loot.length < 10 && (!this.net.online || this.net.isHost)) {
        const pts = this.world.lootPoints;
        const pt = pts[Math.floor(Math.random() * pts.length)];
        if (Math.random() < 0.5) {
          this.loot.push({ id: uid('l'), kind: 'weapon', x: pt.x, y: pt.y, weapon: generateWeapon((Math.random() * 1e9) >>> 0), bob: 0 });
        } else {
          this.loot.push({ id: uid('l'), kind: 'ammo', x: pt.x, y: pt.y, ammoClass: ['light', 'heavy', 'shells', 'rockets'][Math.floor(Math.random() * 4)], amount: 24, bob: 0 });
        }
      }
    }

    // kill feed timers
    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].life -= dt;
      if (this.killFeed[i].life <= 0) this.killFeed.splice(i, 1);
    }

    this.effects.update(dt);

    // net broadcast
    if (lp) {
      const w = lp.currentWeapon();
      this.net.tick(dt, {
        name: lp.name, x: lp.body.x, y: lp.body.y, aim: lp.aimAngle,
        hp: lp.hp, alive: lp.alive,
        wname: w ? w.name : '', wseed: w ? w.seed : 0,
      });
    }

    // camera follows local player
    if (lp) {
      const targetX = lp.body.x - this.camera.w / 2 / this.camera.zoom;
      const targetY = lp.body.y - this.camera.h / 2 / this.camera.zoom;
      this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 8);
      this.camera.y += (targetY - this.camera.y) * Math.min(1, dt * 8);
      this.camera.x = clamp(this.camera.x, 0, Math.max(0, WORLD_W - this.camera.w / this.camera.zoom));
      this.camera.y = clamp(this.camera.y, 0, Math.max(0, WORLD_H - this.camera.h / this.camera.zoom));
    }
  }

  // ---------- render ----------
  resize(w, h, dpr) {
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.camera.w = w;
    this.camera.h = h;
    // zoom: show more world on desktop, tighter on phone
    this.camera.zoom = w < 700 ? 0.85 : 1.0;
  }

  render() {
    const ctx = this.ctx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1a1e24';
    ctx.fillRect(0, 0, this.camera.w, this.camera.h);

    ctx.save();
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x + this.effects.shakeX, -this.camera.y + this.effects.shakeY);

    if (this.world && this.ground) {
      drawWorld(ctx, this.world, this.ground, this.camera);
    }

    // loot
    for (const l of this.loot) {
      const bobY = Math.sin(l.bob) * 3;
      ctx.save();
      ctx.translate(l.x, l.y + bobY);
      // glow ring
      ctx.strokeStyle = l.kind === 'weapon' ? 'rgba(255,235,59,0.5)' : 'rgba(105,240,174,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(l.bob * 2) * 3, 0, Math.PI * 2); ctx.stroke();
      drawLootIcon(ctx, l.kind, l.kind === 'weapon' ? l.weapon : l);
      ctx.restore();
      if (l.kind === 'weapon') {
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(l.weapon.name, l.x, l.y + 30 + bobY);
      }
    }

    // ragdolls
    for (const r of this.ragdolls) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, r.life);
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.fillStyle = r.color;
      ctx.fillRect(-r.size / 2, -r.size / 2, r.size, r.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // players (sorted by y for depth)
    const sorted = [...this.players].sort((a, b) => a.body.y - b.body.y);
    for (const p of sorted) {
      if (!p.alive) continue;
      ctx.save();
      ctx.translate(p.body.x, p.body.y);
      const moving = Math.hypot(p.body.vx, p.body.vy) > 20;
      drawCharacter(ctx, p.look, p.aimAngle, p.walkPhase, moving, p.hurtFlash, p.currentWeapon(), p.recoil);
      ctx.restore();

      // name + hp bar
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.isLocal ? '#69f0ae' : '#ffffff';
      ctx.fillText(p.name, p.body.x, p.body.y - 30);
      // hp bar
      const bw = 36;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.body.x - bw / 2, p.body.y - 26, bw, 5);
      ctx.fillStyle = p.hp > 50 ? '#69f0ae' : p.hp > 25 ? '#ffca28' : '#ff5252';
      ctx.fillRect(p.body.x - bw / 2, p.body.y - 26, bw * (p.hp / p.maxHp), 5);
      // reload indicator
      const w = p.currentWeapon();
      if (w && w.reloading > 0) {
        ctx.fillStyle = '#ffca28';
        ctx.fillRect(p.body.x - bw / 2, p.body.y - 20, bw * (1 - w.reloading / w.reloadTime), 3);
      }
    }

    // bullets
    ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 3;
    for (const b of this.bullets) {
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    this.effects.draw(ctx);
    ctx.restore();

    // damage vignette (screen space)
    if (this.effects.flash > 0) {
      const g = ctx.createRadialGradient(this.camera.w / 2, this.camera.h / 2, this.camera.h * 0.3, this.camera.w / 2, this.camera.h / 2, this.camera.h * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)');
      g.addColorStop(1, `rgba(255,0,0,${this.effects.flash * 0.5})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.camera.w, this.camera.h);
    }

    // minimap
    this._drawMinimap(ctx);
  }

  _drawMinimap(ctx) {
    const mw = 110, mh = 74;
    const mx = this.camera.w - mw - 10, my = 10;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.stroke();
    const sx = mw / WORLD_W, sy = mh / WORLD_H;
    // walls
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (const w of this.world ? this.world.walls : []) {
      ctx.fillRect(mx + w.x * sx, my + w.y * sy, Math.max(2, w.w * sx), Math.max(2, w.h * sy));
    }
    // loot
    ctx.fillStyle = '#ffeb3b';
    for (const l of this.loot) ctx.fillRect(mx + l.x * sx - 1, my + l.y * sy - 1, 2, 2);
    // players
    for (const p of this.players) {
      if (!p.alive) continue;
      ctx.fillStyle = p.isLocal ? '#69f0ae' : '#ff5252';
      ctx.beginPath(); ctx.arc(mx + p.body.x * sx, my + p.body.y * sy, p.isLocal ? 3 : 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  hudState() {
    const lp = this.localPlayer;
    if (!lp) return null;
    const w = lp.currentWeapon();
    return {
      hp: Math.ceil(lp.hp), maxHp: lp.maxHp, alive: lp.alive,
      weaponName: w ? w.name : 'Fists',
      weaponLabel: w ? w.label : '',
      ammoInMag: w && !isFists(w) ? w.ammoInMag : '∞',
      magSize: w && !isFists(w) ? w.magSize : '',
      reserve: w && !isFists(w) ? w.reserve : '',
      reloading: w ? w.reloading > 0 : false,
      reloadPct: w && w.reloading > 0 ? 1 - w.reloading / w.reloadTime : 0,
      slot: lp.weaponSlot,
      hasSidearm: !!lp.weapons[1],
      kills: lp.kills, deaths: lp.deaths,
      timer: Math.max(0, Math.ceil(this.roundTimer)),
      peers: this.net.peerCount,
      online: this.net.online,
      room: this.net.roomCode,
      scoreboard: [...this.players].sort((a, b) => b.kills - a.kills).map((p) => ({ name: p.name, kills: p.kills, deaths: p.deaths, alive: p.alive, isLocal: p.isLocal })),
    };
  }
}
