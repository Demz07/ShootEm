# ShootEm: Pixel Frontier

A side-scrolling, procedurally illustrated multiplayer sci-fi shooter and pixel-art asset lab. The site runs as static HTML, CSS and JavaScript; gameplay and asset generation do not require a build step or a game server. All sprites are drawn in code, not loaded from external artwork.

## Play

Serve the repository root with any static server, for example:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` for solo play or multiplayer testing on the same computer. On a deployed site use HTTPS (GitHub Pages works); WebRTC requires a secure context.

- Select **Start Mission** for solo, or **Create Room** to host a match for up to four players.
- Share the six-character room code shown on screen. Friends enter it and select **Join**. The room-code badge can be tapped to copy it.
- Everyone spawns unarmed. Walk right to find a weapon and separate ammunition. The gun starts empty; finding ammo reloads it. Fight AI enemies and other players; multiplayer players respawn and drop gear on death. Pickups and enemies are shared.
- The creating player must stay in the room. If the host leaves, guests return to the menu. Multiplayer is an ongoing skirmish; it does not yet have a round timer or win screen.

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Move | A/D or left/right arrows | Left/right buttons |
| Jump | W, up arrow or space | Up button |
| Crouch | S or down arrow | — |
| Fire | J, K or mouse button | Fire button |
| Reload | R | R button |

### How multiplayer works and limitations

The host runs the authoritative fixed-step simulation for movement, gravity, one-way platforms, projectiles, AI, damage, pickups and respawns. Guests send controls and receive snapshots at approximately 15 Hz. Weapons include distinct rifle, shotgun and laser behavior; there is basic knockback and swept horizontal collision for projectiles. Latency and snapshot stepping may be noticeable, and backgrounding the host can pause or slow the simulation. There is no host migration, dedicated server, matchmaking, anti-cheat, spectator mode or persisted state. Solo mode retains its original mission ending.

Peer connections use WebRTC and the bundled [Trystero](https://github.com/dmotz/trystero) torrent strategy. Third-party public WebTorrent trackers provide signaling, and public STUN services may be used to establish a connection. Connections depend on those services, browser WebRTC support and network/NAT conditions; restrictive networks can fail without a TURN relay. The code is a room identifier, not an access-controlled secret; anyone with it can join. The project hosts no game backend, but signaling services are still external. The former top-down networking code is not used.

The boss and several weapon types are available in the asset lab but are not yet used as gameplay encounters. Some animations and effects are still simple.

## Asset lab

Select **Asset Lab** to browse every generated asset set and animated frame sequence. Enter a seed and select **Generate** to regenerate the preview. **Export Pack** downloads a ZIP containing transparent frame PNGs, horizontally arranged sprite sheets and `spritesheets/metadata.json`. All export work happens in the browser. `assets/` contains a pre-generated pack for seed 42, and [`assets/showcase.png`](assets/showcase.png) is a static overview. The lab shows all frames as animations.

The library contains player, soldier, heavy, fast, robot, drone and boss designs; ten weapon designs; projectiles; effects; and modular environments. Character sheets use 48×48 canvases (96×96 for the boss) to leave room for a consistent animation origin. The `CharacterGenerator` accepts palette overrides by character type, each as an array of dark, base, highlight and visor colors. `PixelCanvas` accepts custom dimensions and a canvas factory.

## Source

- `js/pixel/engine.js`: pixel canvas, palette manager and frame animation state machine.
- `js/pixel/generators.js`: character, weapon, projectile/effect and environment generators.
- `js/pixel/library.js`: asset inventory, sprite sheets, metadata and browser ZIP export.
- `js/platformer.js`: host-authoritative platformer simulation, input, physics, HUD and interactive asset lab.
- `js/multiplayer.js`: room protocol and WebRTC transport adapter; `js/vendor/` contains the bundled Trystero torrent strategy and its license.
- `scripts/generate-assets.js`: reproducible PNG and metadata export using Node canvas.
- `scripts/showcase.js`: generates the static asset overview.
- `scripts/test-assets.js`, `scripts/test-ui.js` and `scripts/test-multiplayer.js`: generator, simulated UI, and two-player integration smoke tests. The multiplayer test uses an in-memory transport, not live trackers or real WebRTC.

To regenerate the committed pack or run the tests (Node.js required):

```sh
npm ci
npm run generate -- 42
npm run showcase
npm test
# Optional: rebuild the checked-in WebRTC bundle after changing dependencies
npm run bundle:network
```

To use a custom palette in code, for example:

```js
const library = new AssetLibrary(42, undefined, {
  player: ['#3d426b', '#6d7aa5', '#b3c7dc', '#42c8ff']
});
```

The older top-down prototype modules remain in `js/` for reference; they are not loaded by the current page.

## GitHub Pages

The site uses relative paths and works from a GitHub Pages project URL. Configure Pages to publish the repository root from `main`, or select GitHub Actions as the source and use the included workflow. Merge the branch to `main` to deploy changes; a local preview or branch update alone does not update the live site. The optional UI web fonts fall back to system fonts if unavailable.
