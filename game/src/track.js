// Track building: a closed loop of road segments with curves, hills,
// roadside scenery, item-box rows, boost pads and one golden shortcut apron.
import { SEG_LEN, RUMBLE, ROAD_W, CAM_DEPTH, VIEW_W, VIEW_H } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Deterministic pseudo-random so a circuit looks the same on every load.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTrack(trackDef, seed = 7) {
  const rand = seeded(seed + trackDef.id.length * 131);
  const segments = [];
  let lastY = 0;

  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY, z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], boxes: [], pads: false, shortcut: 0, fog: 0, clip: 0, looped: false,
      band: Math.floor(n / RUMBLE) % 2,
    });
    lastY = y;
  };
  const addRoad = (enter, hold, leave, curve, dy) => {
    const startY = lastY, endY = startY + dy * SEG_LEN, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };

  // Pattern pieces are scaled up so a lap runs about thirty seconds.
  for (const [enter, hold, leave, curve, hill] of trackDef.pattern) {
    addRoad(Math.round(enter * 2.2), Math.round(hold * 2.2), Math.round(leave * 2.2), curve, hill);
  }
  // Close the loop smoothly back to the start height.
  const closing = 24;
  const startY = lastY;
  for (let n = 0; n < closing; n++) addSegment(easeInOut(0, 0, n / closing), easeInOut(startY, 0, n / closing));

  const total = segments.length;
  const trackLength = total * SEG_LEN;

  // Roadside scenery, denser on the outside of bends.
  for (let n = 8; n < total; n += 2) {
    const seg = segments[n];
    if (rand() < 0.72) {
      const side = rand() < 0.5 ? -1 : 1;
      const type = trackDef.scenery[Math.floor(rand() * trackDef.scenery.length)];
      seg.sprites.push({ type, offset: side * (2.1 + rand() * 2.6), scale: 0.8 + rand() * 0.7 });
    }
    if (rand() < 0.4) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({ type: trackDef.scenery[Math.floor(rand() * trackDef.scenery.length)], offset: side * (4.6 + rand() * 3.5), scale: 1.1 + rand() * 0.9 });
    }
  }
  // Start gantry furniture: grandstands and flags either side of the line.
  for (const n of [2, 5, 8]) {
    segments[n].sprites.push({ type: 'stand', offset: -3.4, scale: 1.6 });
    segments[n].sprites.push({ type: 'stand', offset: 3.4, scale: 1.6 });
  }
  segments[4].sprites.push({ type: 'gantry', offset: 0, scale: 1 });

  // Item-box rows: four floating cubes across the road, six rows per lap.
  const boxRows = [];
  for (let r = 0; r < 6; r++) {
    const idx = Math.floor(total * (0.1 + r * 0.155)) % total;
    boxRows.push(idx);
    for (const offset of [-0.72, -0.24, 0.24, 0.72]) {
      segments[idx].boxes.push({ offset, taken: 0 });
    }
    segments[idx].sprites.push({ type: 'itemSign', offset: -2.0, scale: 0.9 });
  }

  // Boost pads on two straights, chevrons painted on the tarmac.
  for (const frac of [0.3, 0.86]) {
    const base = Math.floor(total * frac);
    for (let n = 0; n < 4; n++) segments[(base + n) % total].pads = true;
  }

  // The golden shortcut: a striped apron outside one bend. Riding it is not
  // off-road and it carries you forward faster — find it by trying.
  const cutStart = Math.floor(total * trackDef.shortcutAt);
  const cutLen = 46;
  for (let n = 0; n < cutLen; n++) segments[(cutStart + n) % total].shortcut = trackDef.shortcutSide;
  segments[(cutStart - 3 + total) % total].sprites.push({ type: 'cutSign', offset: trackDef.shortcutSide * 2.0, scale: 1.05 });

  // Minimap outline: integrate heading around the loop once, scaling the
  // bend rate so the heading turns exactly one full circle per lap.
  const outline = [];
  let curveSum = 0;
  for (let n = 0; n < total; n += 4) curveSum += segments[n].curve * 4;
  const bendScale = curveSum !== 0 ? (Math.PI * 2) / curveSum : 0;
  let hx = 0, hy = 0, heading = -Math.PI / 2;
  for (let n = 0; n < total; n += 4) {
    heading += segments[n].curve * 4 * bendScale;
    hx += Math.cos(heading) * 4; hy += Math.sin(heading) * 4;
    outline.push({ x: hx, y: hy, seg: n });
  }

  return { def: trackDef, segments, total, trackLength, boxRows, outline, cutStart, cutLen };
}

export const findSegment = (track, z) =>
  track.segments[Math.floor(z / SEG_LEN) % track.total];

export function wrapZ(track, z) {
  const L = track.trackLength;
  return ((z % L) + L) % L;
}

// Project a world point into screen space for the chase camera.
export function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = (point.world.x || 0) - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = CAM_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(VIEW_W / 2 + point.screen.scale * point.camera.x * VIEW_W / 2);
  point.screen.y = Math.round(VIEW_H / 2 - point.screen.scale * point.camera.y * VIEW_H / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_W * VIEW_W / 2);
}

export { clamp, easeInOut };
