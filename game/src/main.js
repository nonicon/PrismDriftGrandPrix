// Prism Drift Grand Prix — game state machine and main loop.
// Menu (attract mode) → countdown on the grid → 3-lap race with items,
// drift boosts and a golden shortcut → finish, confetti and standings.
import { VIEW_W, VIEW_H, TRACKS, MAX_SPEED, SEG_LEN } from './config.js';
import { buildTrack, wrapZ, clamp } from './track.js';
import { createRacers, placeOnGrid, updateTotals, advanceLap, stepPlayer, stepRival, tickTimers } from './karts.js';
import { checkPlayerBoxes, tickBoxes, usePlayerItem, stepRivalItems, stepProjectiles, stepPeels, hitRacer } from './items.js';
import { installInput, driving, pressed, clearPressed, onCanvasClick } from './input.js';
import { initAudio, toggleMute, engineSound, sfx, musicTick } from './audio.js';
import { drawSky, drawRoad, drawPlayerKart, drawHud, drawCountdown, drawMenu, drawFinish, drawPaused } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  // Fill the window, keeping the 16:9 stage centred on wider or taller screens.
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  if (Math.abs(innerWidth / innerHeight - VIEW_W / VIEW_H) < 0.02) {
    canvas.style.width = '100vw'; canvas.style.height = '100vh';
    canvas.style.left = '0'; canvas.style.top = '0';
  } else {
    canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
    canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
    canvas.style.left = Math.floor((innerWidth - VIEW_W * scale) / 2) + 'px';
    canvas.style.top = Math.floor((innerHeight - VIEW_H * scale) / 2) + 'px';
  }
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas); fitCanvas();

const state = {
  mode: 'menu', time: 0, trackIndex: 0, track: null,
  racers: createRacers(), player: null, sorted: [],
  position: 0, playerX: 0, steerVisual: 0, skyOffset: 0,
  drifting: false, driftDir: 0, driftCharge: 0, onShortcut: false, shortcutMsgAt: 0,
  peels: [], projectiles: [], events: [], confetti: [],
  countdown: 0, raceTime: 0, lapStart: 0, bestLap: Infinity, lastLap: 0,
  banner: '', bannerUntil: 0, bannerColor: '#ffd166',
  menuCards: [], startButton: null, paused: false, finishedAt: 0,
};
state.player = state.racers[state.racers.length - 1];

function loadTrack(index) {
  state.trackIndex = index;
  state.track = buildTrack(TRACKS[index]);
  resetRace();
}

function resetRace() {
  placeOnGrid(state.racers, state.track);
  // Countdown camera sits centred behind the whole grid; at GO it settles
  // onto the player's kart (see stepCountdown).
  state.position = wrapZ(state.track, state.player.z - SEG_LEN * 3.2);
  state.playerX = 0;
  state.peels = []; state.projectiles = []; state.events = []; state.confetti = [];
  state.raceTime = 0; state.lapStart = 0; state.bestLap = Infinity; state.lastLap = 0;
  state.drifting = false; state.driftCharge = 0; state.steerVisual = 0;
  state.banner = ''; state.paused = false;
  state.sorted = updateTotals(state.racers, state.track);
}

function startRace() {
  initAudio();
  resetRace();
  state.mode = 'countdown';
  state.countdown = 3.6;
  state.lastCount = 4;
  statusEl.textContent = 'Race starting on ' + state.track.def.name;
}

function banner(text, color = '#ffd166', seconds = 2.2) {
  state.banner = text; state.bannerColor = color;
  state.bannerUntil = state.time + seconds;
}

function handleEvents() {
  for (const ev of state.events) {
    if (ev === 'pickup') { sfx.pickup(); banner('Item ready — SPACE!', '#7df9ff', 1.1); }
    else if (ev === 'boost') { sfx.boost(); banner('TURBO PEPPER! 🌶', '#ffb703', 1.2); }
    else if (ev === 'comet') { sfx.boost(); banner('COMET CROWN! ☄', '#ffd166', 1.6); }
    else if (ev === 'shieldUp') banner('Bubble Shield up 🫧', '#7df9ff', 1.2);
    else if (ev === 'shieldPop') { sfx.shieldPop(); banner('Shield saved you!', '#7df9ff', 1.4); }
    else if (ev === 'launch') { sfx.launch(); banner('Homing Acorn away! 🌰', '#ffb703', 1.2); }
    else if (ev === 'dropPeel') banner('Slip Peel dropped 🍌', '#ffe066', 1.1);
    else if (ev === 'pad') { sfx.boost(); }
    else if (ev === 'shortcut') banner('Golden shortcut found! ★', '#f7c948', 1.8);
    else if (ev.startsWith('driftBoost:')) {
      const tier = Number(ev.split(':')[1]);
      sfx.driftBoost(tier);
      if (tier >= 2) banner(tier === 3 ? 'PRISM DRIFT BOOST!' : 'Drift boost!', tier === 3 ? '#ff5d8f' : '#ffd166', 1.0);
    }
    else if (ev.startsWith('playerHit:')) { sfx.hit(); banner('Spun out! 💫', '#ff5964', 1.5); }
    else if (ev.startsWith('rivalHit:')) banner(ev.split(':')[1] + ' spun out!', '#b8f1cc', 1.2);
  }
  state.events = [];
}

function checkKartCollisions() {
  const p = state.player;
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    const dz = wrapZ(state.track, r.z - p.z);
    const near = dz < SEG_LEN * 1.5 || dz > state.track.trackLength - SEG_LEN * 1.5;
    if (!near || Math.abs(r.offset - state.playerX) > 0.52) continue;
    if (p.comet > 0) { hitRacer(state, r, 'comet'); continue; }
    if (r.comet > 0) { hitRacer(state, p, 'comet'); continue; }
    // A friendly bump: both lose a little pace, nobody spins.
    if (p.speed > r.speed) { p.speed = Math.max(r.speed * 0.92, p.speed - MAX_SPEED * 0.10); r.speed += MAX_SPEED * 0.03; }
    state.playerX += (state.playerX >= r.offset ? 1 : -1) * 0.012;
  }
}

function stepRace(dt) {
  const input = driving();
  const prevPlayerZ = state.player.z;
  const prevLap = state.player.lap;
  stepPlayer(state, input, dt);
  for (const r of state.racers) {
    tickTimers(r, dt);
    if (!r.isPlayer) { stepRival(r, state, dt); stepRivalItems(r, state, dt); }
  }
  checkPlayerBoxes(state, prevPlayerZ);
  tickBoxes(state, dt);
  stepProjectiles(state, dt);
  stepPeels(state, dt);
  checkKartCollisions();
  if (pressed('Space') || pressed('Enter')) usePlayerItem(state);

  for (const r of state.racers) {
    const crossed = advanceLap(r, state.track, state.track.def.laps);
    if (crossed && r.finished && !r.finishTime) r.finishTime = state.raceTime;
    r.prevZ = r.z;
  }
  state.sorted = updateTotals(state.racers, state.track);

  const p = state.player;
  if (p.lap > prevLap && !p.finished) {
    const lapTime = state.raceTime - state.lapStart;
    if (state.lapStart > 0 || prevLap > 1) state.bestLap = Math.min(state.bestLap, lapTime);
    state.lastLap = lapTime; state.lapStart = state.raceTime;
    if (p.lap === state.track.def.laps) { banner('🏁 FINAL LAP!', '#ff5964', 2.4); sfx.lap(); }
    else { banner('Lap ' + p.lap + ' — ' + lapTime.toFixed(1) + 's', '#7df9ff', 1.8); sfx.lap(); }
  }
  if (p.finished && state.mode === 'race') {
    state.mode = 'finish';
    state.finishedAt = state.time;
    p.finishTime = state.raceTime;
    sfx.finish();
    const colors = ['#00e5ff', '#ff2e97', '#ffd166', '#2ee66b', '#b388ff', '#ffffff'];
    for (let i = 0; i < 160; i++) {
      state.confetti.push({
        x: Math.random() * VIEW_W, y: -30 - Math.random() * 320,
        vy: 90 + Math.random() * 160, vx: -40 + Math.random() * 80,
        rot: Math.random() * Math.PI, vr: -3 + Math.random() * 6,
        s: 7 + Math.random() * 9, color: colors[i % colors.length],
      });
    }
    statusEl.textContent = 'Finished in position ' + p.position + ' of 8';
  }
  state.raceTime += dt;
  handleEvents();
}

function stepCountdown(dt) {
  state.countdown -= dt;
  const n = Math.ceil(state.countdown);
  if (n !== state.lastCount && n >= 0) { state.lastCount = n; sfx.countBeep(n === 0); }
  // Engines rev on the grid; karts jiggle but hold position.
  for (const r of state.racers) r.speed = 0;
  if (state.countdown <= -0.55) {
    state.mode = 'race';
    state.position = state.player.z;
    state.playerX = state.player.offset;
    state.raceTime = 0; state.lapStart = 0;
    banner('GO! GO! GO!', '#2ee66b', 1.2);
  }
}

function stepMenu(dt) {
  // Attract mode: the camera cruises the circuit behind the menu.
  state.player.speed = MAX_SPEED * 0.55;
  state.position = wrapZ(state.track, state.position + dt * state.player.speed);
  state.player.z = wrapZ(state.track, state.position);
  state.playerX = Math.sin(state.time * 0.35) * 0.35;
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    r.z = wrapZ(state.track, state.position + (r.index + 2) * SEG_LEN * 9);
    r.offset = Math.sin(state.time * 0.6 + r.index * 1.4) * 0.55;
  }
  state.sorted = updateTotals(state.racers, state.track);
}

function stepFinish(dt) {
  // Victory cruise: keep rolling under the confetti.
  state.player.speed = Math.max(MAX_SPEED * 0.35, state.player.speed - MAX_SPEED * 0.12 * dt);
  state.position = wrapZ(state.track, state.position + dt * state.player.speed);
  state.player.z = wrapZ(state.track, state.position);
  for (const r of state.racers) if (!r.isPlayer) stepRival(r, state, dt);
  for (const c of state.confetti) {
    c.y += c.vy * dt; c.x += c.vx * dt + Math.sin(state.time * 3 + c.rot) * 30 * dt; c.rot += c.vr * dt;
    if (c.y > VIEW_H + 30) { c.y = -30; c.x = Math.random() * VIEW_W; }
  }
  state.sorted = updateTotals(state.racers, state.track);
}

function handleKeys() {
  if (pressed('KeyM')) { initAudio(); banner(toggleMute() ? 'Sound off' : 'Sound on', '#b8c7ff', 1); }
  if (state.mode === 'menu') {
    for (let i = 0; i < TRACKS.length; i++) {
      if (pressed('Digit' + (i + 1))) { loadTrack(i); sfx.click(); }
    }
    if (pressed('Enter') || pressed('Space')) startRace();
  } else if (state.mode === 'race' || state.mode === 'countdown') {
    if (pressed('KeyP')) state.paused = !state.paused;
    if (pressed('KeyR')) startRace();
    if (pressed('Escape')) { state.mode = 'menu'; resetRace(); }
  } else if (state.mode === 'finish') {
    if (pressed('Enter') || pressed('Space')) startRace();
    if (pressed('Escape')) { state.mode = 'menu'; resetRace(); }
  }
  clearPressed();
}

onCanvasClick((x, y) => {
  initAudio();
  if (state.mode === 'menu') {
    for (const card of state.menuCards) {
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) {
        loadTrack(card.index); sfx.click(); return true;
      }
    }
    const b = state.startButton;
    if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { startRace(); return true; }
  } else if (state.mode === 'race') {
    if (x > VIEW_W - 250 && y < 130) { usePlayerItem(state); return true; }
  } else if (state.mode === 'finish') {
    startRace(); return true;
  }
  return false;
});

installInput(canvas, (e) => {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width * VIEW_W, y: (e.clientY - rect.top) / rect.height * VIEW_H };
});

// Deterministic screenshot scenes (?shot=race|grid|final|finish), used to
// take the entry's screenshots of the real game in a browser.
function setupShot(name) {
  const params = new URLSearchParams(location.search);
  const trackIdx = clamp(Number(params.get('track') || 0), 0, TRACKS.length - 1);
  loadTrack(trackIdx);
  state.time = 12.4;
  if (name === 'grid') {
    state.mode = 'countdown'; state.countdown = 2.4;
    state.player.item = null;
  } else if (name === 'race' || name === 'final') {
    state.mode = 'race';
    state.raceTime = name === 'final' ? 148.6 : 74.2;
    state.bestLap = 49.8; state.lapStart = state.raceTime - 24;
    const frac = name === 'final' ? 0.55 : 0.34;
    state.position = state.track.trackLength * frac;
    state.player.z = wrapZ(state.track, state.position);
    state.playerX = -0.28;
    state.player.speed = MAX_SPEED * 0.92;
    state.player.lap = name === 'final' ? 3 : 2;
    state.player.armed = true;
    state.player.item = name === 'final' ? 'acorn' : 'pepper';
    state.drifting = name === 'race';
    state.driftCharge = 1.9; state.steerVisual = 0.9;
    if (name === 'final') state.player.boost = 1.2;
    const gaps = [30, 23, 17, 12, 8, -9, -18];
    state.racers.forEach((r, i) => {
      r.startZ = 0;
      if (r.isPlayer) return;
      r.z = wrapZ(state.track, state.player.z + gaps[i] * SEG_LEN);
      r.offset = [-0.45, 0.4, -0.15, 0.55, -0.55, 0.3, -0.3][i];
      r.speed = MAX_SPEED * 0.9; r.lap = state.player.lap; r.armed = true;
      if (i === 3) r.shield = 5;
      if (i === 1) r.boost = 1;
    });
    state.peels = [{ z: wrapZ(state.track, state.player.z + SEG_LEN * 16), offset: 0.35, age: 2 }];
    state.projectiles = name === 'final'
      ? [{ z: wrapZ(state.track, state.player.z + SEG_LEN * 11), offset: -0.2, speed: 0, life: 5, fromPlayer: true }] : [];
    banner(name === 'final' ? '🏁 FINAL LAP!' : 'Drift boost!', name === 'final' ? '#ff5964' : '#ffd166', 99);
    state.sorted = updateTotals(state.racers, state.track);
  } else if (name === 'finish') {
    state.mode = 'finish';
    state.raceTime = 152.4; state.bestLap = 48.9;
    state.position = state.track.trackLength * 0.012;
    state.player.z = wrapZ(state.track, state.position);
    state.playerX = 0.1; state.player.speed = MAX_SPEED * 0.6;
    state.player.lap = 4; state.player.armed = true; state.player.finished = true;
    state.player.finishTime = 152.4; state.player.boost = 1;
    state.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      r.z = wrapZ(state.track, state.player.z - (i + 1) * SEG_LEN * 7);
      r.offset = [-0.45, 0.4, -0.15, 0.55, -0.55, 0.3, -0.3][i];
      r.speed = MAX_SPEED * 0.85; r.lap = 3; r.armed = true;
    });
    const colors = ['#00e5ff', '#ff2e97', '#ffd166', '#2ee66b', '#b388ff', '#ffffff'];
    for (let i = 0; i < 150; i++) {
      state.confetti.push({
        x: (i * 173) % VIEW_W, y: (i * 97) % VIEW_H, vy: 0, vx: 0,
        rot: i * 0.7, vr: 0, s: 8 + (i % 5) * 2, color: colors[i % colors.length],
      });
    }
    state.sorted = updateTotals(state.racers, state.track);
    // The player crossed first: pin the standings for the podium shot.
    state.sorted = [state.player, ...state.racers.filter((r) => !r.isPlayer)];
    state.sorted.forEach((r, i) => { r.position = i + 1; });
  }
}

loadTrack(0);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shot) dt = 0; // screenshot scenes hold still
  state.time += dt;
  handleKeys();
  if (!state.paused) {
    if (state.mode === 'menu') stepMenu(dt);
    else if (state.mode === 'countdown') stepCountdown(dt);
    else if (state.mode === 'race') stepRace(dt);
    else if (state.mode === 'finish') stepFinish(dt);
  }
  engineSound(state.player.speed / MAX_SPEED, state.mode === 'race');
  musicTick(state.mode === 'race' && !state.paused);

  drawSky(ctx, state);
  drawRoad(ctx, state);
  drawPlayerKart(ctx, state);
  if (state.mode === 'menu') drawMenu(ctx, state);
  else if (state.mode === 'countdown') { drawHud(ctx, state); drawCountdown(ctx, state); }
  else if (state.mode === 'race') drawHud(ctx, state);
  else if (state.mode === 'finish') drawFinish(ctx, state);
  if (state.paused) drawPaused(ctx);
}
requestAnimationFrame(frame);
