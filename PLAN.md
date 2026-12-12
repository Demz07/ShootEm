# Jetpack Skirmish plan

- Replace the website-style UI and asset lab with a fullscreen pixel game menu and touch controls.
- Generate human soldiers with selectable uniforms, skin and headgear; start with a randomized look and synchronize it with the host and other players.
- Use fixed-step velocity, gravity, ground collision, world walls and a ceiling; add thrust, fuel depletion and grounded recharge for rocket boots.
- Give soldiers idle, run, jump, fall, jet, fire, reload, hurt and death poses; add muzzle flashes, thrust particles, damage flash and camera shake.
- Preserve static GitHub Pages hosting and host-authoritative multiplayer with shared pickups, enemies, damage and respawns.
- Test customization, sprite frames, bounds, fuel depletion and recharge, pickups and multiplayer synchronization with an in-memory transport. Test live WebRTC and mobile devices separately when available.

## Future work

- Add host migration, interpolation, anti-cheat and real-network multiplayer tests; tracker and NAT restrictions still apply.
- Improve character pose variety, aim directions, weapon balance, audio, destructible scenery and additional arena layouts.
