// Entry: screens, fixed-step loop, HUD wiring.

import { Game } from './game.js';
import { Input } from './input.js';
import { STEP } from './physics.js';
import { roomCodeToSeed, randomRoomCode } from './rng.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);
const input = new Input(canvas);

const $ = (id) => document.getElementById(id);
const screens = { menu: $('screen-menu'), hud: $('hud'), over: $('screen-over'), pause: $('screen-pause') };

let raf = null;
let last = 0;
let acc = 0;
let paused = false;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  game.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 100));
resize();

// ---------- screen flow ----------
function show(name) {
  for (const [k, el] of Object.entries(screens)) {
    if (k === 'hud') continue;
    el.classList.toggle('hidden', k !== name);
  }
  screens.hud.classList.toggle('hidden', name !== 'menu' && name !== 'pause' ? false : name === 'menu');
  if (name === 'menu') screens.hud.classList.add('hidden');
}

function startLoop() {
  if (raf) return;
  last = performance.now();
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    if (!paused && game.state === 'playing') {
      acc += dt;
      input.update(game.camera);
      while (acc >= STEP) {
        game.update(STEP, input);
        acc -= STEP;
      }
      updateHud();
    }
    if (game.state === 'playing' || game.state === 'over') {
      game.render();
      input.drawJoysticks(game.ctx);
    }
  };
  raf = requestAnimationFrame(frame);
}

async function startMatch() {
  const name = ($('input-name').value || 'Player').trim().slice(0, 14) || 'Player';
  const mode = document.querySelector('input[name="mode"]:checked')?.value || 'solo';
  let roomCode = null;
  if (mode === 'create') roomCode = randomRoomCode();
  else if (mode === 'join') roomCode = ($('input-room').value || '').trim().toUpperCase() || randomRoomCode();
  const seed = roomCode ? roomCodeToSeed(roomCode) : (Math.random() * 1e9) >>> 0;

  $('btn-start').disabled = true;
  $('btn-start').textContent = roomCode ? 'Joining…' : 'Starting…';
  $('menu-status').textContent = roomCode ? `Room ${roomCode} — connecting (P2P)…` : 'Solo vs bots…';

  await game.startMatch({ name, roomCode, seed });

  $('btn-start').disabled = false;
  $('btn-start').textContent = '▶ Play';
  $('menu-status').textContent = game.net.online ? `Online — Room ${roomCode} (${game.net.peerCount} in lobby)` : 'Offline — bots only (check connection for P2P)';
  $('hud-room').textContent = roomCode ? `Room ${roomCode}` : 'SOLO';
  show('playing');
  screens.menu.classList.add('hidden');
  screens.over.classList.add('hidden');
  screens.pause.classList.add('hidden');
  screens.hud.classList.remove('hidden');
  startLoop();
}

game.onGameOver = (winner, board) => {
  const isWin = winner && winner.isLocal;
  $('over-title').textContent = isWin ? '🏆 You Win!' : `${winner ? winner.name : '—'} Wins`;
  $('over-sub').textContent = isWin ? 'Last one standing. Nice shooting!' : 'Better luck next round — loot fast!';
  $('over-board').innerHTML = board.map((p, i) =>
    `<div class="board-row ${p.isLocal ? 'me' : ''}"><span>#${i + 1} ${p.name}</span><span>${p.kills} kills · ${p.deaths} deaths</span></div>`
  ).join('');
  screens.over.classList.remove('hidden');
  screens.hud.classList.add('hidden');
};

game.onKillFeed = (feed) => {
  $('kill-feed').innerHTML = feed.map((f) => `<div>${f.text}</div>`).join('');
};

// ---------- HUD ----------
function updateHud() {
  const s = game.hudState();
  if (!s) return;
  $('hud-hp-fill').style.width = (s.hp / s.maxHp * 100) + '%';
  $('hud-hp-text').textContent = s.hp;
  $('hud-weapon').textContent = s.weaponName;
  $('hud-weapon-sub').textContent = s.weaponLabel;
  $('hud-ammo').textContent = s.ammoInMag === '∞' ? '∞' : `${s.ammoInMag} / ${s.reserve}`;
  $('hud-reload').classList.toggle('hidden', !s.reloading);
  if (s.reloading) $('hud-reload-fill').style.width = (s.reloadPct * 100) + '%';
  $('hud-timer').textContent = `${Math.floor(s.timer / 60)}:${String(s.timer % 60).padStart(2, '0')}`;
  $('hud-peers').textContent = s.online ? `👥 ${s.peers}` : '🤖 Bots';
  $('hud-score').textContent = `${s.kills}K / ${s.deaths}D`;
  $('slot-0').classList.toggle('active', s.slot === 0);
  $('slot-1').classList.toggle('active', s.slot === 1);
  $('slot-1').classList.toggle('empty', !s.hasSidearm);
  $('hud-dead').classList.toggle('hidden', s.alive);
  // scoreboard toggle content
  $('scoreboard-body').innerHTML = s.scoreboard.map((p) =>
    `<div class="board-row ${p.isLocal ? 'me' : ''} ${p.alive ? '' : 'dead'}"><span>${p.name}</span><span>${p.kills}K · ${p.deaths}D</span></div>`
  ).join('');
}

// ---------- buttons ----------
$('btn-start').addEventListener('click', startMatch);
$('btn-again').addEventListener('click', () => { screens.over.classList.add('hidden'); startMatch(); });
$('btn-menu').addEventListener('click', () => {
  game.net.leave();
  game.state = 'menu';
  screens.over.classList.add('hidden');
  screens.hud.classList.add('hidden');
  screens.menu.classList.remove('hidden');
});
$('btn-pause').addEventListener('click', () => { paused = true; screens.pause.classList.remove('hidden'); });
$('btn-resume').addEventListener('click', () => { paused = false; screens.pause.classList.add('hidden'); });
$('btn-quit').addEventListener('click', () => {
  paused = false;
  game.net.leave();
  game.state = 'menu';
  screens.pause.classList.add('hidden');
  screens.hud.classList.add('hidden');
  screens.menu.classList.remove('hidden');
});
$('btn-reload').addEventListener('click', () => game.tryReload(game.localPlayer));
$('btn-switch').addEventListener('click', () => game.switchWeapon(game.localPlayer, -1));
$('slot-0').addEventListener('click', () => game.switchWeapon(game.localPlayer, 0));
$('slot-1').addEventListener('click', () => game.switchWeapon(game.localPlayer, 1));
$('btn-scores').addEventListener('click', () => $('scoreboard').classList.toggle('hidden'));
$('btn-mute').addEventListener('click', (e) => {
  game.sfx.muted = !game.sfx.muted;
  e.target.textContent = game.sfx.muted ? '🔇' : '🔊';
});
$('btn-quality').addEventListener('click', (e) => {
  const order = ['high', 'medium', 'low'];
  const cur = game.effects.quality;
  const next = order[(order.indexOf(cur) + 1) % order.length];
  game.effects.setQuality(next);
  e.target.textContent = '✨ ' + next;
});
$('chk-assist').addEventListener('change', (e) => { game.aimAssist = e.target.checked; });

// mode toggle
document.querySelectorAll('input[name="mode"]').forEach((r) => {
  r.addEventListener('change', () => {
    const v = document.querySelector('input[name="mode"]:checked').value;
    $('join-row').classList.toggle('hidden', v !== 'join');
  });
});

input.onReload = () => game.tryReload(game.localPlayer);
input.onSwitch = (i) => game.switchWeapon(game.localPlayer, i);
input.onPause = () => { if (game.state === 'playing') { paused = !paused; screens.pause.classList.toggle('hidden', !paused); } };

// prevent page scroll on touch over canvas (input already preventDefaults)
document.addEventListener('touchmove', (e) => { if (e.target === canvas) e.preventDefault(); }, { passive: false });

// rotate hint for portrait phones
function checkOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  $('rotate-hint').classList.toggle('hidden', !(portrait && game.state === 'playing'));
}
window.addEventListener('resize', checkOrientation);
setInterval(checkOrientation, 1000);

show('menu');
