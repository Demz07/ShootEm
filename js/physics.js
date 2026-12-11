// Lightweight 2D physics: fixed-step bodies, impulses, circle/AABB collision.
// Top-down: no gravity on the ground plane; debris uses pseudo-3D gravity for feel.

export const STEP = 1 / 60;

export class Body {
  constructor(x, y, radius, opts = {}) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.ax = 0; this.ay = 0;
    this.radius = radius;
    this.mass = opts.mass ?? 1;
    this.invMass = this.mass > 0 ? 1 / this.mass : 0;
    this.friction = opts.friction ?? 0.86;   // velocity retained per second-ish factor
    this.restitution = opts.restitution ?? 0.2;
    this.maxSpeed = opts.maxSpeed ?? 9999;
    this.static = !!opts.static;
    if (this.static) this.invMass = 0;
  }
  applyImpulse(ix, iy) {
    if (this.invMass === 0) return;
    this.vx += ix * this.invMass;
    this.vy += iy * this.invMass;
  }
  integrate(dt) {
    if (this.static) return;
    this.vx += this.ax * dt;
    this.vy += this.ay * dt;
    // friction (frame-rate independent-ish)
    const f = Math.pow(this.friction, dt * 60);
    this.vx *= f; this.vy *= f;
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > this.maxSpeed && sp > 0) {
      this.vx = (this.vx / sp) * this.maxSpeed;
      this.vy = (this.vy / sp) * this.maxSpeed;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ax = 0; this.ay = 0;
  }
}

// Resolve circle vs circle. Returns true if collided.
export function collideCircles(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return false;
  const dist = Math.sqrt(d2);
  const nx = dx / dist, ny = dy / dist;
  const overlap = minDist - dist;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return true;
  const corr = overlap / totalInv;
  a.x -= nx * corr * a.invMass;
  a.y -= ny * corr * a.invMass;
  b.x += nx * corr * b.invMass;
  b.y += ny * corr * b.invMass;
  // impulse
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal < 0) {
    const e = Math.min(a.restitution, b.restitution);
    const j = -(1 + e) * velAlongNormal / totalInv;
    a.applyImpulse(-j * nx, -j * ny);
    b.applyImpulse(j * nx, j * ny);
  }
  return true;
}

// Circle vs AABB (rect: {x,y,w,h} top-left). Pushes circle out, returns normal or null.
export function collideCircleRect(body, rect) {
  const cx = Math.max(rect.x, Math.min(body.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(body.y, rect.y + rect.h));
  const dx = body.x - cx, dy = body.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= body.radius * body.radius) return null;
  let nx, ny;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    nx = dx / d; ny = dy / d;
    body.x = cx + nx * body.radius;
    body.y = cy + ny * body.radius;
  } else {
    // center inside rect: push out along smallest penetration axis
    const left = body.x - rect.x, right = rect.x + rect.w - body.x;
    const top = body.y - rect.y, bottom = rect.y + rect.h - body.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) { nx = -1; ny = 0; body.x = rect.x - body.radius; }
    else if (m === right) { nx = 1; ny = 0; body.x = rect.x + rect.w + body.radius; }
    else if (m === top) { nx = 0; ny = -1; body.y = rect.y - body.radius; }
    else { nx = 0; ny = 1; body.y = rect.y + rect.h + body.radius; }
  }
  // kill velocity into the surface (slide)
  const vn = body.vx * nx + body.vy * ny;
  if (vn < 0) {
    body.vx -= vn * nx * (1 + body.restitution);
    body.vy -= vn * ny * (1 + body.restitution);
  }
  return { nx, ny };
}

// Swept segment vs circle (for fast bullets). Returns t in [0,1] or -1.
export function segmentCircle(x0, y0, x1, y1, cx, cy, r) {
  const dx = x1 - x0, dy = y1 - y0;
  const fx = x0 - cx, fy = y0 - cy;
  const a = dx * dx + dy * dy;
  if (a === 0) return -1;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  disc = Math.sqrt(disc);
  let t = (-b - disc) / (2 * a);
  if (t < 0) t = (-b + disc) / (2 * a);
  if (t < 0 || t > 1) return -1;
  return t;
}

// Swept segment vs AABB. Returns t in [0,1] or -1.
export function segmentRect(x0, y0, x1, y1, rect) {
  const dx = x1 - x0, dy = y1 - y0;
  let tmin = 0, tmax = 1;
  // X slab
  if (Math.abs(dx) < 1e-9) {
    if (x0 < rect.x || x0 > rect.x + rect.w) return -1;
  } else {
    let t1 = (rect.x - x0) / dx, t2 = (rect.x + rect.w - x0) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  // Y slab
  if (Math.abs(dy) < 1e-9) {
    if (y0 < rect.y || y0 > rect.y + rect.h) return -1;
  } else {
    let t1 = (rect.y - y0) / dy, t2 = (rect.y + rect.h - y0) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmin;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function dist(x0, y0, x1, y1) { return Math.hypot(x1 - x0, y1 - y0); }
