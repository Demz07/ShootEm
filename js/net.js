// Multiplayer via Trystero (WebRTC P2P) — works on GitHub Pages with NO server.
// Signaling uses public trackers; game data goes browser↔browser (encrypted by WebRTC).
// If the CDN/trackers are unreachable, the game falls back to bots-only (never a dead screen).

const APP_ID = 'shootem-v1';
const CDN_URLS = [
  'https://cdn.jsdelivr.net/npm/trystero@0.20.5/+esm',
  'https://esm.sh/trystero@0.20.5',
];

export class Net {
  constructor() {
    this.room = null;
    this.roomCode = null;
    this.peerId = null;
    this.peers = new Map(); // peerId -> {name, lastSeen}
    this.online = false;
    this.onPeerJoin = null;
    this.onPeerLeave = null;
    this.onState = null;   // (peerId, data)
    this.onEvent = null;   // (peerId, data)
    this.sendState = null;
    this.sendEvent = null;
    this._stateTimer = 0;
  }

  get isHost() {
    if (!this.online) return true;
    const ids = [this.peerId, ...this.peers.keys()].sort();
    return ids[0] === this.peerId;
  }

  get peerCount() { return this.online ? this.peers.size + 1 : 1; }

  async join(roomCode, playerName) {
    this.roomCode = roomCode.toUpperCase();
    const roomId = 'shootem-' + this.roomCode.toLowerCase();
    let mod = null, lastErr = null;
    for (const url of CDN_URLS) {
      try {
        mod = await import(/* @vite-ignore */ url);
        break;
      } catch (e) { lastErr = e; }
    }
    if (!mod || !mod.joinRoom) {
      console.warn('[net] Trystero unavailable, bots-only mode.', lastErr);
      return false;
    }
    try {
      this.room = mod.joinRoom({ appId: APP_ID }, roomId);
      this.peerId = this.room.selfId || ('p' + Math.random().toString(36).slice(2, 10));
      this.online = true;

      this.room.onPeerJoin((id) => {
        this.peers.set(id, { name: 'Player', lastSeen: Date.now() });
        if (this.onPeerJoin) this.onPeerJoin(id);
      });
      this.room.onPeerLeave((id) => {
        this.peers.delete(id);
        if (this.onPeerLeave) this.onPeerLeave(id);
      });

      const [sendState, getState] = this.room.makeAction('state');
      const [sendEvent, getEvent] = this.room.makeAction('event');
      this.sendState = sendState;
      this.sendEvent = sendEvent;
      getState((data, peerId) => {
        if (this.onState) this.onState(peerId, data);
      });
      getEvent((data, peerId) => {
        if (this.onEvent) this.onEvent(peerId, data);
      });
      // announce ourselves
      this.sendEvent({ t: 'hello', name: playerName });
      return true;
    } catch (e) {
      console.warn('[net] join failed, bots-only mode.', e);
      this.online = false;
      return false;
    }
  }

  leave() {
    try { if (this.room && this.room.leave) this.room.leave(); } catch { /* noop */ }
    this.room = null;
    this.online = false;
    this.peers.clear();
  }

  // Called every frame; throttles state broadcast to ~20 Hz.
  tick(dt, snapshot) {
    if (!this.online || !this.sendState) return;
    this._stateTimer -= dt;
    if (this._stateTimer <= 0) {
      this._stateTimer = 0.05;
      try { this.sendState(snapshot); } catch { /* peer gone */ }
    }
  }

  broadcastEvent(data) {
    if (!this.online || !this.sendEvent) return;
    try { this.sendEvent(data); } catch { /* noop */ }
  }
}
