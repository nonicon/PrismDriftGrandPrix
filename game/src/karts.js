// Racer state and movement: the player's kart physics (acceleration,
// steering, drift-charged boosts, off-road drag) and the seven rivals,
// who follow racing lines, dodge peels and use items of their own.
import { RACERS, MAX_SPEED, SEG_LEN, CENTRIFUGAL } from './config.js';
import { findSegment, wrapZ, clamp } from './track.js';

// Grid slots: two columns, staggered rows, player at the very back.
export function createRacers() {
  return RACERS.map((def, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    return {
      def, index: i, isPlayer: i === RACERS.length - 1,
      z: 0, startZ: 0, offset: col === 0 ? -0.42 : 0.42, gridRow: row,
      speed: 0, lap: 1, prevZ: 0, finished: false, finishTime: 0,
      spin: 0, shield: 0, comet: 0, boost: 0, invuln: 0,
      item: null, itemTimer: 4 + i * 2.3, wobble: i * 1.7, lane: col === 0 ? -0.4 : 0.4,
      total: 0, position: i + 1,
    };
  });
}

export function placeOnGrid(racers, track) {
  for (const r of racers) {
    // Rows queue just before the start line, gantry and checkers in view;
    // lap counting arms once a kart first crosses the line.
    r.z = wrapZ(track, -(2 + r.gridRow * 3.4) * SEG_LEN);
    r.offset = r.index % 2 === 0 ? -0.48 : 0.48;
    r.startZ = r.z; r.prevZ = r.z; r.lap = 1; r.armed = false;
    r.speed = 0; r.finished = false; r.spin = 0; r.shield = 0; r.comet = 0;
    r.boost = 0; r.item = null; r.total = -(2 + r.gridRow * 3.4) * SEG_LEN;
  }
}

// Total race distance, the one number positions are sorted by.
export function updateTotals(racers, track) {
  for (const r of racers) {
    if (!r.armed) {
      // Still approaching the line for the first time: negative distance.
      r.total = r.z > track.trackLength / 2 ? r.z - track.trackLength : r.z;
    } else {
      r.total = (r.lap - 1) * track.trackLength + r.z;
    }
  }
  const sorted = [...racers].sort((a, b) => b.total - a.total);
  sorted.forEach((r, i) => { r.position = i + 1; });
  return sorted;
}

// Advance lap counting when a kart wraps past the start line.
export function advanceLap(r, track, laps) {
  if (r.prevZ > track.trackLength * 0.75 && r.z < track.trackLength * 0.25) {
    if (!r.armed) { r.armed = true; }
    else if (!r.finished) {
      r.lap++;
      if (r.lap > laps) { r.finished = true; }
      return true;
    }
  }
  return false;
}

// --- Player physics -------------------------------------------------------
export function stepPlayer(state, input, dt) {
  const p = state.player, track = state.track;
  const seg = findSegment(track, state.position + 0); // camera segment
  const playerSeg = findSegment(track, wrapZ(track, state.position));
  const speedRatio = p.speed / MAX_SPEED;
  const onShortcut = playerSeg.shortcut !== 0 &&
    Math.sign(state.playerX) === playerSeg.shortcut &&
    Math.abs(state.playerX) > 0.95 && Math.abs(state.playerX) < 1.85;
  const offRoad = Math.abs(state.playerX) > 1 && !onShortcut;
  state.onShortcut = onShortcut;

  const boosted = p.boost > 0 || p.comet > 0;
  const topSpeed = MAX_SPEED * (p.comet > 0 ? 1.22 : p.boost > 0 ? 1.16 : 1);
  if (p.spin > 0) {
    p.speed = Math.max(0, p.speed - MAX_SPEED * 1.6 * dt);
  } else if (input.gas || boosted) {
    p.speed += MAX_SPEED * (boosted ? 0.85 : 0.42) * dt * (1 - speedRatio * 0.55);
  } else {
    p.speed -= MAX_SPEED * 0.22 * dt;
  }
  if (input.brake) p.speed -= MAX_SPEED * 0.95 * dt;
  if (offRoad && p.speed > MAX_SPEED * 0.34) p.speed -= MAX_SPEED * 1.15 * dt;
  if (playerSeg.pads && Math.abs(state.playerX) < 0.8 && p.spin <= 0) {
    if (p.boost < 0.9) { p.boost = 0.9; state.events.push('pad'); }
  }
  p.speed = clamp(p.speed, 0, topSpeed * 1.02);
  if (!boosted && p.speed > MAX_SPEED) p.speed = Math.max(MAX_SPEED, p.speed - MAX_SPEED * 0.5 * dt);

  // Steering: sharper at speed, and the bend itself throws you outward.
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dx = dt * 2.15 * Math.min(1, speedRatio * 2.2 + 0.12);
  state.steerVisual += ((steer) - state.steerVisual) * Math.min(1, dt * 10);

  // Drift: hold Shift while steering at speed to charge a release boost.
  const wantDrift = input.drift && steer !== 0 && speedRatio > 0.42 && p.spin <= 0;
  if (wantDrift) {
    if (!state.drifting) { state.drifting = true; state.driftDir = steer; state.driftCharge = 0; }
    state.driftCharge = Math.min(2.4, state.driftCharge + dt);
    state.playerX += dx * steer * 0.82;
  } else {
    if (state.drifting && state.driftCharge > 0.45) {
      const tier = state.driftCharge > 1.7 ? 3 : state.driftCharge > 1.0 ? 2 : 1;
      p.boost = Math.max(p.boost, 0.55 + tier * 0.45);
      state.events.push('driftBoost:' + tier);
    }
    state.drifting = false; state.driftCharge = 0;
    state.playerX += dx * steer;
  }
  state.playerX -= dx * speedRatio * playerSeg.curve * CENTRIFUGAL;
  state.playerX = clamp(state.playerX, -2.6, 2.6);

  const cutBonus = onShortcut ? 1.38 : 1;
  state.position = wrapZ(track, state.position + dt * p.speed * cutBonus);
  p.z = wrapZ(track, state.position);
  if (onShortcut && speedRatio > 0.3 && !state.shortcutMsgAt) {
    state.events.push('shortcut'); state.shortcutMsgAt = state.time;
  }
  if (!onShortcut) state.shortcutMsgAt = 0;
  return { seg, playerSeg, offRoad, speedRatio };
}

// --- Rival AI -------------------------------------------------------------
export function stepRival(r, state, dt) {
  const track = state.track;
  const seg = findSegment(track, r.z);
  // Rubber-banding stays gentle: trailing rivals find a little pace,
  // runaway leaders ease off, so comebacks stay possible but earned.
  const gap = state.player.total - r.total;
  const band = clamp(gap / (SEG_LEN * 260), -0.04, 0.055);
  let target = MAX_SPEED * r.def.skill * (1 + band);
  target *= 1 - Math.min(0.20, Math.abs(seg.curve) * 0.028) * (r.def.skill < 0.98 ? 1.12 : 0.88);
  if (r.boost > 0 || r.comet > 0) target = MAX_SPEED * 1.14;
  if (r.spin > 0) target = 0;
  const accel = r.spin > 0 ? MAX_SPEED * 1.8 : MAX_SPEED * 0.34;
  r.speed += clamp(target - r.speed, -accel * dt * 2.2, accel * dt);
  r.speed = clamp(r.speed, 0, MAX_SPEED * 1.18);

  // Racing line: drift toward the inside of the coming bend, wander a
  // little by temperament, and swerve around slip peels.
  r.wobble += dt * (0.5 + r.index * 0.07);
  let want = clamp(-seg.curve * 0.16, -0.62, 0.62) + Math.sin(r.wobble) * 0.22;
  for (const peel of state.peels) {
    const dz = wrapZ(track, peel.z - r.z);
    if (dz > 0 && dz < SEG_LEN * 7 && Math.abs(peel.offset - r.offset) < 0.5) {
      want = peel.offset + (r.offset >= peel.offset ? 0.85 : -0.85);
    }
  }
  // Avoid driving through the kart directly ahead.
  for (const other of state.racers) {
    if (other === r) continue;
    const dz = wrapZ(track, other.z - r.z);
    if (dz > 0 && dz < SEG_LEN * 2.4 && Math.abs(other.offset - r.offset) < 0.55 && r.speed > other.speed) {
      want = other.offset + (r.offset >= other.offset ? 0.8 : -0.8);
      if (r.comet <= 0) r.speed = Math.min(r.speed, other.speed + MAX_SPEED * 0.04);
    }
  }
  r.offset += clamp(want - r.offset, -dt * 1.5, dt * 1.5);
  r.offset = clamp(r.offset, -0.88, 0.88);
  r.z = wrapZ(track, r.z + dt * r.speed);
}

export function tickTimers(r, dt) {
  r.spin = Math.max(0, r.spin - dt);
  r.shield = Math.max(0, r.shield - dt);
  r.comet = Math.max(0, r.comet - dt);
  r.boost = Math.max(0, r.boost - dt);
  r.invuln = Math.max(0, r.invuln - dt);
}
