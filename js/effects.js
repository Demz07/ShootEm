// Particles, tracers, muzzle flash, explosions, shell casings, screen shake.
// Pooled — no allocation in the hot loop.

export class Effects {
  constructor() {
    this.particles = [];
    this.tracers = [];
    this.floaters = []; // damage numbers / pickups
    this.shake = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.hitStop = 0;
    this.flash = 0; // red damage vignette 0..1
    this.quality = 'high';
    this.maxParticles = 600;
  }

  setQuality(q) {
    this.quality = q;
    this.maxParticles = q === 'low' ? 200 : q === 'medium' ? 400 : 600;
  }

  addShake(amount) { this.shake = Math.min(24, this.shake + amount); }

  spawn(x, y, opts = {}) {
    if (this.particles.length >= this.maxParticles) return;
    this.particles.push({
      x, y,
      vx: opts.vx ?? 0, vy: opts.vy ?? 0,
      life: opts.life ?? 0.5, maxLife: opts.life ?? 0.5,
      size: opts.size ?? 3,
      color: opts.color ?? '#fff',
      gravity: opts.gravity ?? 0,
      drag: opts.drag ?? 0.9,
      shape: opts.shape ?? 'circle',
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 10,
    });
  }

  burst(x, y, n, color, speed = 200, life = 0.5, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.7);
      this.spawn(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: life * (0.5 + Math.random()), size: size * (0.5 + Math.random()), color });
    }
  }

  muzzle(x, y, angle) {
    for (let i = 0; i < 5; i++) {
      const a = angle + (Math.random() - 0.5) * 0.5;
      const sp = 120 + Math.random() * 160;
      this.spawn(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.08 + Math.random() * 0.08, size: 4 + Math.random() * 5, color: Math.random() < 0.5 ? '#ffeb3b' : '#ff9800' });
    }
    this.spawn(x, y, { vx: 0, vy: 0, life: 0.06, size: 14, color: 'rgba(255,200,60,0.9)', shape: 'flash' });
  }

  casing(x, y, angle) {
    const a = angle + Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    this.spawn(x, y, { vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.6, size: 2.5, color: '#d4a017', gravity: 500, shape: 'rect' });
  }

  impact(x, y, angle) {
    this.burst(x, y, 6, '#ffd54f', 160, 0.3, 2.5);
    this.burst(x, y, 3, '#9e9e9e', 100, 0.4, 2);
  }

  blood(x, y, angle) {
    for (let i = 0; i < 8; i++) {
      const a = angle + (Math.random() - 0.5) * 1.2;
      const sp = 60 + Math.random() * 160;
      this.spawn(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.3, size: 2 + Math.random() * 3.5, color: Math.random() < 0.7 ? '#c62828' : '#8e0000' });
    }
  }

  explosion(x, y, radius = 120) {
    this.addShake(16);
    this.burst(x, y, 40, '#ff9800', 380, 0.6, 6);
    this.burst(x, y, 30, '#ff5722', 280, 0.7, 5);
    this.burst(x, y, 20, '#616161', 160, 0.9, 7);
    this.spawn(x, y, { vx: 0, vy: 0, life: 0.25, size: radius * 0.9, color: 'rgba(255,180,60,0.85)', shape: 'flash' });
    this.spawn(x, y, { vx: 0, vy: 0, life: 0.4, size: radius * 0.5, color: 'rgba(255,255,255,0.5)', shape: 'ring' });
    // debris with gravity
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 200 + Math.random() * 300;
      this.spawn(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 100, life: 0.8, size: 4 + Math.random() * 4, color: '#37474f', gravity: 700, shape: 'rect' });
    }
  }

  pickup(x, y) {
    this.burst(x, y, 12, '#69f0ae', 120, 0.4, 3);
    this.addFloater(x, y - 20, 'Picked up!', '#69f0ae');
  }

  death(x, y) {
    this.burst(x, y, 24, '#c62828', 260, 0.6, 4);
    this.burst(x, y, 12, '#37474f', 180, 0.7, 5);
    this.addShake(6);
  }

  tracer(x0, y0, x1, y1, color = '#ffeb3b') {
    this.tracers.push({ x0, y0, x1, y1, life: 0.07, maxLife: 0.07, color });
  }

  addFloater(x, y, text, color = '#fff') {
    this.floaters.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  update(dt) {
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.15; }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt; f.y -= 40 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - 60 * dt);
      this.shakeX = (Math.random() - 0.5) * this.shake;
      this.shakeY = (Math.random() - 0.5) * this.shake;
    } else { this.shakeX = 0; this.shakeY = 0; }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.5);
  }

  draw(ctx) {
    // tracers
    for (const t of this.tracers) {
      ctx.strokeStyle = t.color;
      ctx.globalAlpha = (t.life / t.maxLife) * 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(t.x0, t.y0); ctx.lineTo(t.x1, t.y1); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // particles
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.shape === 'flash') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a), 0, Math.PI * 2); ctx.fill();
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.8 - a * 0.8), 0, Math.PI * 2); ctx.stroke();
      } else if (p.shape === 'rect') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // floaters
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}

// Procedural WebAudio SFX — no assets.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no audio */ }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  play(type) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.connect(g); g.connect(this.ctx.destination);
    const set = (freq, dur, vol, wave = 'square', slideTo = null) => {
      o.type = wave; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.start(t); o.stop(t + dur);
    };
    if (type === 'shoot') set(220 + Math.random() * 80, 0.08, 0.12, 'square', 60);
    else if (type === 'shotgun') set(140, 0.18, 0.2, 'square', 40);
    else if (type === 'sniper') set(400, 0.25, 0.18, 'sawtooth', 50);
    else if (type === 'hit') set(180, 0.06, 0.1, 'triangle', 120);
    else if (type === 'hurt') set(120, 0.12, 0.15, 'sawtooth', 70);
    else if (type === 'pickup') set(660, 0.12, 0.12, 'sine', 990);
    else if (type === 'reload') set(300, 0.1, 0.08, 'square', 200);
    else if (type === 'explosion') set(80, 0.5, 0.3, 'sawtooth', 30);
    else if (type === 'death') set(200, 0.4, 0.15, 'sawtooth', 40);
    else if (type === 'ui') set(880, 0.06, 0.08, 'sine');
    else if (type === 'win') { set(523, 0.15, 0.12, 'sine'); setTimeout(() => this.play('ui'), 120); }
  }
}
