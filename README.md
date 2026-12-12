# ShootEm: Jetpack Skirmish

A full-screen, procedurally drawn 2D multiplayer pixel shooter. Start unarmed, collect a weapon and ammunition, and use fuel-limited rocket boots to fight soldiers and other players inside a bounded arena. The interface and game run as a static site; no build step or game server is needed to play.

## Play

Serve the repository root with a static server:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` for solo play or multiplayer testing on one computer. A deployed game must use HTTPS for WebRTC; GitHub Pages works.

A random soldier is generated when the page opens. Use the uniform, headgear and skin selectors or **Randomize Soldier** before starting. Your selected look appears to other players and remains with you on respawn. **Solo Mission** starts locally; **Create Room** hosts up to four players; share the displayed six-character code for others to **Join**. All players enter with empty hands and must find their own weapon and ammunition.

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Move | A/D or left/right | Left/right |
| Jump | W, up arrow or space | ↑ |
| Rocket boots | Hold Shift or E | Hold JET |
| Crouch | S or down arrow | — |
| Fire | J, K or mouse button | Fire |
| Reload | R | R |

Jet fuel is consumed while thrusting and refills when grounded. Arena walls and ceiling stop players from leaving the level. Multiplayer is an ongoing skirmish with shared pickups, enemies, PvP damage and respawns; the solo run ends on death.

## Multiplayer and limitations

The host runs the fixed-step simulation for acceleration, gravity, fuel, one-way platforms, world bounds, projectiles, AI, damage and pickups. Guests send inputs and receive snapshots around 15 Hz. The creating player must stay in the room: if the host leaves, guests return to the menu. There is no host migration, dedicated server, matchmaking, anti-cheat, spectator mode or persistent progression. Latency and snapshot stepping may be noticeable, and backgrounding the host may slow the simulation.

Peer connections use WebRTC and the bundled [Trystero](https://github.com/dmotz/trystero) torrent strategy. Public WebTorrent trackers provide signaling; STUN may be used to establish a connection. Connections depend on those services, WebRTC support and network/NAT conditions; restrictive networks can fail without a TURN relay. The room code is an identifier, not an access-controlled secret. The project hosts no game backend, but signaling services are external. Multiplayer browser tests currently use an in-memory transport; real-world WebRTC has not been verified in this environment.

## Source and tests

- `js/soldier.js`: configurable, procedural human soldiers and frame animations.
- `js/arena.js`: arena boundary constraints.
- `js/pixel/engine.js` and `js/pixel/generators.js`: pixel drawing, animation, weapons, effects and environmental generators.
- `js/platformer.js`: authoritative simulation, input, physics, effects and game UI.
- `js/multiplayer.js`: room protocol; `js/vendor/` contains the bundled Trystero torrent strategy and license.
- `assets/` contains the earlier generated asset pack. The in-game asset lab has been removed; its source and offline export scripts remain for development.

```sh
npm ci
npm test
# Optional: regenerate the earlier asset pack / rebuild the network bundle
npm run generate -- 42
npm run showcase
npm run bundle:network
```

The tests cover generated animation frames, avatar selection, bounds, fuel consumption and recharge, UI startup, pickups and multiplayer synchronization using a mock transport.

### Design references

The movement uses acceleration, gravity, velocity limits and collision bounds following concepts described in [Phaser's Arcade Physics body documentation](https://newdocs.phaser.io/docs/3.55.1/Phaser.Physics.Arcade.Body). Animation posing uses short, responsive jump transitions and follow-through inspired by [MoCap Online's platformer animation guide](https://mocaponline.com/blogs/mocap-news/platformer-animation-guide). No external sprites were used.

## GitHub Pages

Configure Pages to publish the repository root from `main`, or choose GitHub Actions as the source and use the included workflow. The game uses relative paths and works from a GitHub Pages project URL.
