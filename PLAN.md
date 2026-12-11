# ShootEm — Mobile-First Multiplayer Shooter (GitHub Pages)

> Top-down 2D arena shooter. You spawn **unarmed**. Find a weapon. Find ammo. Survive.
> Procedural landscape, procedural weapons, procedural characters, real physics, particles & effects.
> Built to deploy on **GitHub Pages only** — no server, no build step, no backend.

---

## 1. The GitHub Pages Constraint (read this first)

GitHub Pages is **static hosting only**: it serves HTML/CSS/JS. It cannot run a game server,
WebSockets, or a database. So "multiplayer" on GH Pages must be **peer-to-peer**:

| Approach | Needs server? | Works on GH Pages? | Verdict |
|---|---|---|---|
| Node/Go game server + WebSocket | Yes | ❌ | Not possible |
| Firebase / Supabase realtime | External service + keys | ⚠️ Possible but adds accounts/keys | Optional later |
| **WebRTC P2P (Trystero)** | **No — public trackers for signaling only** | ✅ | **Chosen** |
| PeerJS cloud broker | No (public broker) | ✅ | Fallback option |

**Chosen: Trystero (WebRTC P2P).** Peers discover each other via public BitTorrent trackers /
MQTT brokers (signaling only — game traffic goes directly browser↔browser, encrypted by WebRTC).
Room = 4-letter code. No API key, no account, no backend to deploy.

**Consequences (by design):**
- No authoritative server → each client simulates *its own* player and broadcasts state at 20 Hz.
  The lowest peer-id acts as "host" for loot respawn + round timer only.
- If you are alone in a room (or offline), **AI bots fill the lobby** so the game is always playable.
- NAT traversal is handled by WebRTC/STUN. Most mobile networks work; strict symmetric NAT may fail — bots cover that case.
- For a future dedicated server, the netcode layer (`js/net.js`) is isolated so it can be swapped for WebSocket without touching gameplay.

---

## 2. Game Design

### Core loop (60–90 seconds per round)
```
Spawn UNARMED ──► explore procedural arena ──► find WEAPON on ground ──► find AMMO ──► fight ──► last alive / most kills wins
     ▲                                                                                                          │
     └──────────────────────────── respawn / next round ◄───────────────────────────────────────────────────────┘
```

1. **Spawn unarmed** — fists only (weak melee). You *must* loot.
2. **Loot** — weapons and ammo boxes spawn procedurally across the map (crates, open ground, near cover).
   Walk over to pick up. Weapon slots: primary + sidearm. Ammo is per-class.
3. **Fight** — bots + remote players. Health 100. Knockback, headshot bonus (closer to center = more damage), explosive barrels.
4. **Win** — last player standing, or highest kills when the 3-minute timer ends. Kill feed + scoreboard.
5. **Death** — drop your weapon + ammo as loot. Ragdoll burst. Respawn after 3 s (deathmatch) or spectate (last-man-standing).

### Controls (mobile-first)

| Action | Touch | Desktop |
|---|---|---|
| Move | Left virtual joystick | WASD / arrows |
| Aim + Fire | Right virtual joystick (push to fire) | Mouse aim, hold click |
| Reload | Reload button | R |
| Pick up | Auto on walk-over (or tap button) | E / auto |
| Switch weapon | Weapon slots (tap) | 1 / 2 / Q |
| Pause / menu | ☰ button | Esc |

- Landscape recommended; portrait shows a rotate hint but still playable.
- Aim assist: slight magnetism on touch (bullets within 6° snap toward nearest enemy) — toggleable.
- Big touch targets (≥44 px), `touch-action: none`, no page scroll/zoom, safe-area insets.

---

## 3. Technical Architecture

```
index.html                  — UI screens (menu / lobby / HUD / game over), canvas, touch controls
css/style.css               — mobile-first responsive UI, HUD, joysticks, menus
js/main.js                  — boot, screen flow, game loop (fixed-step physics + render)
js/game.js                  — game state, spawning, rounds, scoring, loot, win conditions
js/physics.js               — fixed-timestep physics: bodies, impulses, circle/AABB collision, bullets
js/world.js                 — procedural landscape: seeded map, walls, crates, barrels, decor, loot points
js/weapons.js               — procedural weapon generator + procedural weapon drawing
js/characters.js            — procedural character generator + top-down character drawing & animation
js/effects.js               — particles, tracers, muzzle flash, explosions, shell casings, screen shake
js/input.js                 — keyboard/mouse + dual virtual joysticks, aim assist
js/bots.js                  — AI: seek loot → seek enemy → strafe/cover → reload
js/net.js                   — Trystero WebRTC P2P: room codes, state sync, events, host election
js/rng.js                   — seeded RNG (mulberry32) so maps/weapons are reproducible
.github/workflows/pages.yml — GitHub Pages deploy (static, no build)
```

**No build step.** ES modules + CDN import for Trystero only. Everything else is vanilla.
Deploy = push to `main` → GitHub Actions publishes the repo root.

### Fixed-timestep loop
```
accumulator += frameDt
while (accumulator >= STEP) { physics.step(STEP); game.update(STEP); accumulator -= STEP }  // STEP = 1/60
render(interpolationAlpha)  // canvas draw, camera, effects
```
Physics is deterministic per-client for local entities; remote players are interpolated snapshots.

---

## 4. Real Physics (custom, no engine)

Top-down 2D — no gravity on the ground plane, but full rigid-body feel:

- **Bodies:** `pos, vel, accel, mass, radius, friction, restitution`. Velocity Verlet integration.
- **Collision:** circle↔circle (impulse + positional correction), circle↔AABB (walls/crates), swept bullet↔circle/AABB (no tunneling at high bullet speed).
- **Knockback:** bullets apply impulse ∝ damage/mass; explosions apply radial impulse + damage falloff.
- **Friction/drag:** ground friction slows players; bullets have air drag; debris/particles have gravity (for gibs/casings drawn in pseudo-3D).
- **Ragdoll death:** on death the body splits into physics chunks (torso, head, limbs) with velocity + spin, bouncing off walls, fading out.
- **Recoil & feel:** gun kickback on shooter, camera shake ∝ explosion/damage, hit-stop (2–3 frame freeze on kill), muzzle flash light.

### Procedural Landscape (`js/world.js`)
- Seeded RNG → same seed = same map (share seed in room code for fairness; host broadcasts seed).
- Map 2400×1600 world units. Outer wall + ~14 building blocks (AABB cover), ~30 crates (destructible, may drop ammo), 6 explosive barrels, scattered decor (grass tufts, cracks, puddles) drawn to an offscreen canvas once.
- Loot spawn points chosen away from walls; crates/barrels are physics bodies (bullets damage them).

### Procedural Weapons (`js/weapons.js`)
Generator picks an archetype, then randomizes stats + name + look:

| Archetype | Damage | Fire rate | Spread | Pellets | Mag | Notes |
|---|---|---|---|---|---|---|
| Pistol | 12–20 | 4/s | low | 1 | 12 | starter sidearm |
| SMG | 8–13 | 12/s | med | 1 | 30 | run-and-gun |
| Rifle | 16–26 | 7/s | low | 1 | 24 | balanced |
| Shotgun | 8×6 | 1.2/s | high | 6–8 | 6 | close range |
| Sniper | 60–90 | 0.8/s | ~0 | 1 | 5 | pierces, tracer |
| LMG | 10–16 | 10/s | med | 1 | 60 | slow reload |
| Launcher | 50+ AoE | 1/s | low | 1 | 4 | explosive |

- Name generator: `["VX","Krait","Nova",…] + ["-9","R","X",…]` e.g. `Krait-9R`, `Nova X`.
- Drawn procedurally: body, barrel, grip, magazine, sight — colors from seed. Rotates to aim.
- Ammo classes: `light / heavy / shells / rockets` — ammo boxes give that class.

### Procedural Characters (`js/characters.js`)
- Seed → skin tone, shirt, pants, hair style/color, hat (cap/beanie/none), body scale, sleeve color.
- Top-down draw: shadow, legs (walk-cycle swing via `sin(walkPhase)`), torso, head, hair/hat, gun arm.
- Aim lean, recoil kick, hurt flash, name tag + health bar. No image assets — pure canvas.

### Effects (`js/effects.js`)
Muzzle flash, tracers, impact sparks, blood puffs (stylized), shell casings, explosion shockwave + debris,
pickup sparkle, damage vignette, kill feed, floating damage numbers. Pooled particles (zero alloc in loop).

---

## 5. Multiplayer Netcode (`js/net.js`)

```
Room code (4 letters) ──► Trystero roomId = "shootem-" + code
joinRoom({appId:"shootem-v1"}, roomId)
  ├─ onPeerJoin / onPeerLeave  → roster, spawn remote player
  ├─ makeAction("state")       → 20 Hz: {id,x,y,vx,vy,aim,hp,weapon,ammo,alive}  (unreliable)
  ├─ makeAction("event")       → reliable: shoot, hit, pickup, death, explosion, lootSpawn
  └─ host = min(peerId)        → broadcasts map seed, loot respawns, round timer
```

- Remote players: snapshot interpolation (lerp + extrapolate by velocity), never simulated locally.
- Bullets: simulated by the shooter; hits sent as events and applied by the victim's client (victim-authoritative health).
- Bots are local-only and never broadcast (each client runs its own bots; remote clients see only real players).
- **Offline fallback:** if Trystero CDN/trackers fail, game runs solo vs bots with a clear "OFFLINE — bots only" badge. Never a dead screen.

---

## 6. Mobile-First UI/UX

- `viewport` meta, `100dvh`, safe-area padding, `touch-action:none`, prevent double-tap zoom.
- Dual virtual joysticks (dynamic origin — touch anywhere on left/right half).
- HUD: health bar, ammo counter, weapon slots, minimap (canvas), kill feed, timer, peer count.
- Menus: big buttons, room code entry, name entry, settings (aim assist, quality, sound).
- Performance: object pooling, offscreen ground canvas, DPR cap (2), particle budget by quality setting.
- Sound: WebAudio procedural SFX (no assets) — shoot, hit, pickup, explosion, UI. Mute toggle.

---

## 7. Deployment — GitHub Pages Only

1. Push to `main` (or run the workflow manually).
2. `.github/workflows/pages.yml` uploads the repo root as a Pages artifact (no build).
3. Settings → Pages → Source: **GitHub Actions**.
4. URL: `https://<user>.github.io/ShootEm/` — share the room code with friends; open the same URL on phones.

> ⚠️ WebRTC requires HTTPS or localhost — GitHub Pages is HTTPS, so P2P works. `file://` will not.

---

## 8. Roadmap

- [x] v1 — Playable prototype: procedural map/weapons/characters, physics, bots, P2P rooms, touch controls
- [ ] v2 — Sound pack, more weapon archetypes (burst, rail), kill streaks, team mode
- [ ] v3 — Optional Firebase/Supabase for accounts/leaderboards (still static-frontend compatible)
- [ ] v4 — Dedicated server option (WebSocket) for competitive play — netcode layer already isolated

---

## 9. File Map & How to Run Locally

```bash
# Any static server works (ES modules need http, not file://)
python3 -m http.server 8000
# open http://localhost:8000  (desktop) or http://<your-lan-ip>:8000 (phone, same Wi-Fi)
```

See `README.md` for controls and room-code multiplayer instructions.
