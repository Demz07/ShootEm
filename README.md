# 🔫 ShootEm — Mobile-First Multiplayer Shooter

Top-down 2D arena shooter. **You spawn unarmed — find a weapon, find ammo, survive.**
Procedural landscape, procedural weapons, procedural characters, real physics, particles & effects.
**Deploys on GitHub Pages only** — no server, no build step.

> 📐 Full design, physics, netcode & deployment plan: see **[PLAN.md](PLAN.md)**.

---

## ▶ Play

**Live (after deploy):** `https://<your-username>.github.io/ShootEm/`

**Locally:**
```bash
python3 -m http.server 8000
# desktop: http://localhost:8000
# phone (same Wi-Fi): http://<your-computer-lan-ip>:8000
```
> ES modules need `http://` — opening `index.html` as a file won't work. WebRTC multiplayer needs HTTPS (GitHub Pages ✅) or localhost.

## 🎮 How to play

1. Enter your name → **Solo vs Bots**, **Create Room**, or **Join Room** (4-letter code).
2. You spawn with **fists only**. Walk over a glowing weapon to pick it up, then grab ammo boxes.
3. Fight bots + friends. Last one standing (or most kills at 3:00) wins.
4. Dead players drop their weapon as loot. Crates break, red barrels explode 💥.

| Action | 📱 Touch | 🖥️ Desktop |
|---|---|---|
| Move | Left thumb joystick | WASD / arrows |
| Aim + fire | Right thumb joystick (push out to fire) | Mouse + hold click |
| Reload | ⟳ button | R |
| Switch weapon | ⇄ button / slots | 1 / 2 / Q |
| Pause | ☰ | Esc |

## 👥 Multiplayer (no server!)

GitHub Pages can't run a game server, so ShootEm uses **WebRTC peer-to-peer** (via [Trystero](https://github.com/dmtrKovalenko/Trystero) — public trackers handle signaling, game data goes directly between browsers).

- **Create Room** → share the 4-letter code.
- Friends open the same link → **Join Room** → enter the code.
- Alone or offline? Bots fill the lobby — the game is always playable.

## ⚙️ What's inside

| System | File | Highlights |
|---|---|---|
| Physics | `js/physics.js` | Fixed 60 Hz step, impulses, circle/AABB, swept bullets, knockback, ragdolls |
| Landscape | `js/world.js` | Seeded procedural arena: buildings, rocks, crates, explosive barrels, decor |
| Weapons | `js/weapons.js` | 7 procedural archetypes (SMG→Launcher), unique names/stats/looks |
| Characters | `js/characters.js` | Seeded top-down sprites: skin, shirt, hair, hats, walk cycle |
| Effects | `js/effects.js` | Muzzle flash, tracers, casings, explosions, shake, hit-stop, procedural SFX |
| Bots | `js/bots.js` | Loot-seeking → combat AI with strafing, range control, reloads |
| Netcode | `js/net.js` | Trystero P2P rooms, 20 Hz state sync, host election, bots-only fallback |
| Input | `js/input.js` | Dual virtual joysticks + keyboard/mouse, touch aim assist |

## 🚀 Deploy to GitHub Pages

1. Push to `main` (the included workflow `.github/workflows/pages.yml` deploys automatically).
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. Open `https://<your-username>.github.io/ShootEm/` and share your room code! 🎉

No build step — the repo root *is* the site.
