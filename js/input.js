// Input: keyboard/mouse (desktop) + dual virtual joysticks (mobile).
// Left joystick = move, right joystick = aim + fire. Dynamic origin.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };
    this.move = { x: 0, y: 0 };
    this.aim = { x: 0, y: 0, active: false, firing: false };
    this.touchMode = false;
    this.joysticks = {
      move: { id: null, ox: 0, oy: 0, dx: 0, dy: 0, active: false },
      aim: { id: null, ox: 0, oy: 0, dx: 0, dy: 0, active: false },
    };
    this.onReload = null;
    this.onSwitch = null;
    this.onPickup = null;
    this.onPause = null;
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR' && this.onReload) this.onReload();
      if (e.code === 'Digit1' && this.onSwitch) this.onSwitch(0);
      if (e.code === 'Digit2' && this.onSwitch) this.onSwitch(1);
      if (e.code === 'KeyQ' && this.onSwitch) this.onSwitch(-1);
      if (e.code === 'KeyE' && this.onPickup) this.onPickup();
      if (e.code === 'Escape' && this.onPause) this.onPause();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.canvas.addEventListener('mousemove', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    this.canvas.addEventListener('mousedown', (e) => { this.mouse.down = true; this.mouse.button = e.button; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch joysticks
    const opts = { passive: false };
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.touchMode = true;
      const r = this.canvas.getBoundingClientRect();
      for (const t of e.changedTouches) {
        const x = t.clientX - r.left, y = t.clientY - r.top;
        const joy = x < r.width / 2 ? this.joysticks.move : this.joysticks.aim;
        if (joy.id === null) {
          joy.id = t.identifier; joy.ox = x; joy.oy = y; joy.dx = 0; joy.dy = 0; joy.active = true;
        }
      }
    }, opts);
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const r = this.canvas.getBoundingClientRect();
      for (const t of e.changedTouches) {
        for (const joy of [this.joysticks.move, this.joysticks.aim]) {
          if (joy.id === t.identifier) {
            joy.dx = (t.clientX - r.left) - joy.ox;
            joy.dy = (t.clientY - r.top) - joy.oy;
            const len = Math.hypot(joy.dx, joy.dy);
            const max = 55;
            if (len > max) { joy.dx = (joy.dx / len) * max; joy.dy = (joy.dy / len) * max; }
          }
        }
      }
    }, opts);
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        for (const joy of [this.joysticks.move, this.joysticks.aim]) {
          if (joy.id === t.identifier) { joy.id = null; joy.dx = 0; joy.dy = 0; joy.active = false; }
        }
      }
    };
    this.canvas.addEventListener('touchend', endTouch);
    this.canvas.addEventListener('touchcancel', endTouch);
  }

  // Called each frame with camera so mouse can be converted to world coords.
  update(camera) {
    // keyboard move
    let mx = 0, my = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;

    // touch move joystick overrides/adds
    const jm = this.joysticks.move;
    if (jm.active) {
      const len = Math.hypot(jm.dx, jm.dy);
      if (len > 8) { mx = jm.dx / 55; my = jm.dy / 55; }
    }
    const mlen = Math.hypot(mx, my);
    if (mlen > 1) { mx /= mlen; my /= mlen; }
    this.move.x = mx; this.move.y = my;

    // aim
    const ja = this.joysticks.aim;
    if (ja.active && Math.hypot(ja.dx, ja.dy) > 10) {
      this.aim.active = true;
      this.aim.x = ja.dx; this.aim.y = ja.dy;
      this.aim.firing = Math.hypot(ja.dx, ja.dy) > 18;
    } else if (!this.touchMode) {
      this.mouse.worldX = camera.x + this.mouse.x / camera.zoom;
      this.mouse.worldY = camera.y + this.mouse.y / camera.zoom;
      this.aim.active = true;
      this.aim.x = this.mouse.worldX;
      this.aim.y = this.mouse.worldY;
      this.aim.firing = this.mouse.down;
    } else {
      this.aim.firing = false;
    }
  }

  drawJoysticks(ctx) {
    if (!this.touchMode) return;
    for (const [name, joy] of Object.entries(this.joysticks)) {
      if (!joy.active) continue;
      // base
      ctx.strokeStyle = name === 'move' ? 'rgba(255,255,255,0.5)' : 'rgba(255,80,80,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 55, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 55, 0, Math.PI * 2); ctx.fill();
      // knob
      ctx.fillStyle = name === 'move' ? 'rgba(255,255,255,0.55)' : 'rgba(255,80,80,0.55)';
      ctx.beginPath(); ctx.arc(joy.ox + joy.dx, joy.oy + joy.dy, 24, 0, Math.PI * 2); ctx.fill();
    }
  }
}
