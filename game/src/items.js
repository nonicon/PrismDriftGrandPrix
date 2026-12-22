// Items: floating prize cubes on the racing line, position-weighted rolls,
// and the five tools themselves — boost, homing acorn, slip peel, bubble
// shield and the comet crown. A hit spins a kart exactly once.
import { rollItem, MAX_SPEED, SEG_LEN } from './config.js';
import { findSegment, wrapZ } from './track.js';

// Check whether the player crossed an item-box row this frame.
export function checkPlayerBoxes(state, prevZ) {
  const track = state.track;
  const seg = findSegment(track, state.player.z);
  for (const box of seg.boxes) {
    if (box.taken > 0) continue;
    if (Math.abs(state.playerX - box.offset) < 0.40 && !state.player.item) {
      box.taken = 6; // respawns after six seconds
      state.player.item = rollItem(state.player.position, Math.random);
      state.events.push('pickup');
      return;
    }
  }
  void prevZ;
}

export function tickBoxes(state, dt) {
  for (const seg of state.track.segments) {
    for (const box of seg.boxes) if (box.taken > 0) box.taken -= dt;
  }
}

// Spin a racer once, unless a shield eats the hit or they are untouchable.
export function hitRacer(state, r, cause) {
  if (r.spin > 0 || r.invuln > 0 || r.comet > 0) return false;
  if (r.shield > 0) {
    r.shield = 0; r.invuln = 1.2;
    if (r.isPlayer) state.events.push('shieldPop');
    return false;
  }
  r.spin = 1.15; r.invuln = 2.4; r.boost = 0;
  r.speed = Math.min(r.speed, MAX_SPEED * 0.12);
  state.events.push(r.isPlayer ? 'playerHit:' + cause : 'rivalHit:' + r.def.name);
  return true;
}

export function usePlayerItem(state) {
  const p = state.player;
  if (!p.item || p.spin > 0) return;
  const item = p.item; p.item = null;
  if (item === 'pepper') { p.boost = Math.max(p.boost, 1.7); state.events.push('boost'); }
  else if (item === 'bubble') { p.shield = 14; state.events.push('shieldUp'); }
  else if (item === 'comet') { p.comet = 6; p.boost = Math.max(p.boost, 6); state.events.push('comet'); }
  else if (item === 'peel') {
    state.peels.push({ z: wrapZ(state.track, p.z - SEG_LEN * 2.2), offset: state.playerX, age: 0 });
    state.events.push('dropPeel');
  } else if (item === 'acorn') {
    state.projectiles.push({ z: wrapZ(state.track, p.z + SEG_LEN * 1.5), offset: state.playerX, speed: MAX_SPEED * 1.45, life: 5, fromPlayer: true });
    state.events.push('launch');
  }
}

// Rivals pick up and spend items too, so the pack stays dangerous.
export function stepRivalItems(r, state, dt) {
  const seg = findSegment(state.track, r.z);
  if (!r.item) {
    for (const box of seg.boxes) {
      if (box.taken <= 0 && Math.abs(r.offset - box.offset) < 0.34) {
        box.taken = 6;
        r.item = rollItem(r.position, Math.random);
        r.itemTimer = 2.5 + Math.random() * 4;
        break;
      }
    }
    return;
  }
  r.itemTimer -= dt;
  if (r.itemTimer > 0 || r.spin > 0) return;
  const item = r.item; r.item = null;
  if (item === 'pepper' || item === 'comet') r.boost = Math.max(r.boost, item === 'comet' ? 4 : 1.6);
  else if (item === 'bubble') r.shield = 12;
  else if (item === 'peel') state.peels.push({ z: wrapZ(state.track, r.z - SEG_LEN * 2.2), offset: r.offset, age: 0 });
  else if (item === 'acorn') {
    state.projectiles.push({ z: wrapZ(state.track, r.z + SEG_LEN * 1.5), offset: r.offset, speed: MAX_SPEED * 1.42, life: 5, fromPlayer: false, owner: r });
  }
}

// Homing acorns chase the nearest kart ahead of them along the track.
export function stepProjectiles(state, dt) {
  const track = state.track;
  for (const proj of state.projectiles) {
    proj.life -= dt;
    let best = null, bestDz = Infinity;
    for (const r of state.racers) {
      if (!proj.fromPlayer && r === proj.owner) continue;
      if (proj.fromPlayer && r.isPlayer) continue;
      const dz = wrapZ(track, r.z - proj.z);
      if (dz > 0 && dz < SEG_LEN * 60 && dz < bestDz) { best = r; bestDz = dz; }
    }
    if (best) {
      proj.offset += Math.max(-dt * 2.4, Math.min(dt * 2.4, best.offset - proj.offset));
      if (bestDz < SEG_LEN * 1.1 && Math.abs(best.offset - proj.offset) < 0.55) {
        hitRacer(state, best, 'acorn');
        proj.life = 0;
      }
    }
    proj.z = wrapZ(track, proj.z + dt * proj.speed);
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);
}

// Slip peels sit on the tarmac until someone meets them.
export function stepPeels(state, dt) {
  const track = state.track;
  for (const peel of state.peels) {
    peel.age += dt;
    if (peel.age < 0.5) continue;
    for (const r of state.racers) {
      const offset = r.isPlayer ? state.playerX : r.offset;
      const dz = Math.abs(wrapZ(track, r.z - peel.z + track.trackLength / 2) - track.trackLength / 2);
      if (dz < SEG_LEN * 0.8 && Math.abs(offset - peel.offset) < 0.34 && r.speed > MAX_SPEED * 0.1) {
        if (hitRacer(state, r, 'peel') || r.shield === 0) peel.age = 999;
        else peel.age = 999;
        break;
      }
    }
  }
  state.peels = state.peels.filter((p) => p.age < 40);
}
