// Rendering: parallax sky and hills, the pseudo-3D road with rumble strips,
// boost pads, the golden shortcut apron and checkered start line, then all
// karts and items far-to-near, and finally the HUD and menu screens.
import { VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAM_H, DRAW_DIST, PLAYER_Z, MAX_SPEED, ITEMS, ordinal, formatTime, TRACKS } from './config.js';
import { findSegment, wrapZ, project, clamp } from './track.js';
import { drawKart, drawItemBox, drawPeel, drawAcorn, drawScenery, roundRect } from './sprites.js';

const W = VIEW_W, H = VIEW_H;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export function drawSky(ctx, state) {
  const def = state.track.def;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  def.sky.forEach((c, i) => grad.addColorStop(i / (def.sky.length - 1), c));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  const night = def.id === 'prism';
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173 + 41) % W, sy = (i * 97 + 13) % Math.floor(H * 0.42);
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  // Sun or moon, drifting slowly against the steering.
  const sunX = W * 0.72 - state.skyOffset * 0.4, sunY = H * def.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, def.sun); glow.addColorStop(0.35, def.sun + '88'); glow.addColorStop(1, def.sun + '00');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 150, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.sun; ctx.beginPath(); ctx.arc(sunX, sunY, night ? 34 : 46, 0, Math.PI * 2); ctx.fill();
  if (night) { ctx.fillStyle = def.sky[1]; ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 30, 0, Math.PI * 2); ctx.fill(); }
  if (!night) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 263 + 80 - state.skyOffset * (0.6 + i * 0.08)) % (W + 260) + W + 260) % (W + 260) - 130;
      const cy = 46 + (i % 3) * 44;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 58, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 36, cy + 5, 42, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 38, cy + 6, 40, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Two parallax ridge lines.
  for (const [color, base, amp, par, seed] of [[def.far, H * 0.52, 86, 0.25, 3], [def.near, H * 0.585, 58, 0.55, 11]]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, H * 0.62);
    for (let x = 0; x <= W; x += 32) {
      const t = (x + state.skyOffset * par) * 0.004 + seed;
      const y = base - Math.abs(Math.sin(t * 1.7) * amp * 0.6 + Math.sin(t * 4.3) * amp * 0.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.62); ctx.closePath(); ctx.fill();
  }
}

function drawSegment(ctx, state, seg) {
  const def = state.track.def;
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const band = seg.band;
  // Ground.
  ctx.fillStyle = band ? def.groundA : def.groundB;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w * 0.11, r2 = p2.w * 0.11;
  const l1 = p1.w * 0.018, l2 = p2.w * 0.018;
  // Golden shortcut apron outside the bend.
  if (seg.shortcut !== 0) {
    const s = seg.shortcut;
    const ax1 = p1.x + s * p1.w, ax2 = p2.x + s * p2.w;
    polygon(ctx, ax1, p1.y, ax1 + s * p1.w * 0.85, p1.y, ax2 + s * p2.w * 0.85, p2.y, ax2, p2.y,
      band ? '#e8a812' : '#f7c948');
    polygon(ctx, ax1 + s * p1.w * 0.80, p1.y, ax1 + s * p1.w * 0.85, p1.y, ax2 + s * p2.w * 0.85, p2.y, ax2 + s * p2.w * 0.80, p2.y, '#fff3c4');
  }
  // Rumble strips and road.
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, band ? def.rumbleA : def.rumbleB);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, band ? def.rumbleA : def.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, band ? def.roadA : def.roadB);
  // Boost pad chevrons.
  if (seg.pads) {
    ctx.fillStyle = 'rgba(0,229,255,0.85)';
    for (const lane of [-0.45, 0.45]) {
      polygon(ctx,
        p1.x + lane * p1.w - p1.w * 0.16, p1.y, p1.x + lane * p1.w, p1.y - (p1.y - p2.y) * 0.7,
        p1.x + lane * p1.w + p1.w * 0.16, p1.y, p1.x + lane * p1.w, p1.y - (p1.y - p2.y) * 0.25,
        'rgba(0,229,255,0.85)');
    }
  }
  // Lane lines.
  if (band) {
    for (const lane of [-0.5, 0, 0.5]) {
      polygon(ctx, p1.x + lane * p1.w - l1, p1.y, p1.x + lane * p1.w + l1, p1.y,
        p2.x + lane * p2.w + l2, p2.y, p2.x + lane * p2.w - l2, p2.y, def.lane);
    }
  }
  // Checkered start line across segments 0-1.
  if (seg.index < 2) {
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      const f1 = -1 + (c / cols) * 2, f2 = -1 + ((c + 1) / cols) * 2;
      polygon(ctx, p1.x + f1 * p1.w, p1.y, p1.x + f2 * p1.w, p1.y,
        p2.x + f2 * p2.w, p2.y, p2.x + f1 * p2.w, p2.y,
        (c + seg.index) % 2 ? '#14141c' : '#ffffff');
    }
  }
  // Fog toward the horizon.
  if (seg.fog > 0.02) {
    ctx.globalAlpha = seg.fog * 0.72;
    ctx.fillStyle = def.sky[def.sky.length - 1];
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

export function drawRoad(ctx, state) {
  const track = state.track;
  const baseSeg = findSegment(track, state.position);
  const basePct = (state.position % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(track, wrapZ(track, state.position + PLAYER_Z));
  const playerPct = ((state.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = H;
  // Ground base under the nearest segment, so no sky shows at the bottom.
  ctx.fillStyle = track.def.groundB;
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  let x = 0, dx = -(baseSeg.curve * basePct);
  state.skyOffset += baseSeg.curve * (state.player.speed / MAX_SPEED) * 1.6;

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.total];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2.1);
    seg.clip = maxY;
    const camZ = state.position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, state.playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, state.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_H || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, state, seg);
    maxY = seg.p1.screen.y;
  }

  // Sprites, karts and items, far to near.
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = track.segments[(baseSeg.index + n) % track.total];
    const scale = seg.p1.screen.scale;
    if (!scale || seg.p1.camera.z <= 0) continue;
    const clipH = seg.clip;
    const drawClipped = (fn) => {
      if (clipH >= H) { fn(); return; }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, clipH); ctx.clip(); fn(); ctx.restore();
    };
    for (const spr of seg.sprites) {
      if (spr.type === 'gantry') {
        drawClipped(() => drawGantry(ctx, seg, state));
        continue;
      }
      const destX = seg.p1.screen.x + scale * spr.offset * ROAD_W * W / 2;
      const destY = seg.p1.screen.y;
      const destW = (spr.type === 'stand' ? 1500 : spr.type.endsWith('Sign') || spr.type === 'sign' ? 620 : 980) * scale * W / 2 * spr.scale;
      if (destW < 3 || destX < -destW * 2 || destX > W + destW * 2) continue;
      drawClipped(() => drawScenery(ctx, spr.type, destX, destY, destW, track.def, state.time));
    }
    for (const box of seg.boxes) {
      if (box.taken > 0) continue;
      const destX = seg.p1.screen.x + scale * box.offset * ROAD_W * W / 2;
      const destW = 235 * scale * W / 2;
      if (destW < 4) continue;
      drawClipped(() => drawItemBox(ctx, destX, seg.p1.screen.y, destW, state.time));
    }
    for (const peel of state.peels) {
      if (findSegment(track, peel.z) !== seg) continue;
      const destX = seg.p1.screen.x + scale * peel.offset * ROAD_W * W / 2;
      const destW = 260 * scale * W / 2;
      if (destW >= 4) drawClipped(() => drawPeel(ctx, destX, seg.p1.screen.y, destW));
    }
    for (const proj of state.projectiles) {
      if (findSegment(track, proj.z) !== seg) continue;
      const destX = seg.p1.screen.x + scale * proj.offset * ROAD_W * W / 2;
      const destW = 240 * scale * W / 2;
      if (destW >= 4) drawClipped(() => drawAcorn(ctx, destX, seg.p1.screen.y, destW, state.time));
    }
    for (const r of state.racers) {
      if (r.isPlayer) continue;
      if (findSegment(track, r.z) !== seg) continue;
      const pct = (r.z % SEG_LEN) / SEG_LEN;
      const sx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct;
      const sy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
      const sScale = scale + (seg.p2.screen.scale - scale) * pct;
      const destX = sx + sScale * r.offset * ROAD_W * W / 2;
      const destW = 430 * sScale * W / 2;
      if (destW < 5 || destX < -destW || destX > W + destW) continue;
      drawClipped(() => {
        drawKart(ctx, destX, sy, destW, r, {
          tilt: clamp(-seg.curve * 0.14, -0.7, 0.7),
          boosting: r.boost > 0 || r.comet > 0, time: state.time,
        });
        if (destW > 52) {
          ctx.font = `800 ${Math.min(19, destW * 0.16)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          const label = `${r.position} · ${r.def.name}`;
          const tw = ctx.measureText(label).width + 14;
          ctx.fillStyle = 'rgba(10,10,24,0.62)';
          roundRect(ctx, destX - tw / 2, sy - destW * 0.98, tw, Math.min(24, destW * 0.22), 7); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(label, destX, sy - destW * 0.98 + Math.min(17, destW * 0.155));
        }
      });
    }
  }
}

function drawGantry(ctx, seg, state) {
  const p = seg.p1.screen;
  const w = p.w * 2.35, top = p.y - p.w * 1.05;
  if (w < 40) return;
  ctx.fillStyle = '#23232e';
  ctx.fillRect(p.x - w / 2, top, Math.max(3, w * 0.025), p.y - top);
  ctx.fillRect(p.x + w / 2 - Math.max(3, w * 0.025), top, Math.max(3, w * 0.025), p.y - top);
  const grad = ctx.createLinearGradient(p.x - w / 2, 0, p.x + w / 2, 0);
  grad.addColorStop(0, '#00b8d9'); grad.addColorStop(0.5, '#7c4dff'); grad.addColorStop(1, '#ff2e97');
  ctx.fillStyle = grad;
  roundRect(ctx, p.x - w / 2, top, w, w * 0.11, w * 0.02); ctx.fill();
  // Checkered trim under the banner.
  const cols = 24, cw = w / cols;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 ? '#14141c' : '#fff';
    ctx.fillRect(p.x - w / 2 + c * cw, top + w * 0.11, cw, w * 0.028);
  }
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.max(10, w * 0.062)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PRISM DRIFT GRAND PRIX', p.x, top + w * 0.057);
  void state;
}

export function drawPlayerKart(ctx, state) {
  const p = state.player;
  const bounce = Math.abs(Math.sin(state.time * 26)) * (p.speed / MAX_SPEED) * 4;
  const driftTier = state.driftCharge > 1.7 ? 3 : state.driftCharge > 1.0 ? 2 : 1;
  drawKart(ctx, W / 2, H - 26 - bounce, 258, p, {
    tilt: state.steerVisual * (state.drifting ? 1.25 : 0.65),
    boosting: p.boost > 0 || p.comet > 0,
    drifting: state.drifting, driftTier, time: state.time,
  });
  // Speed streaks at the screen edges while boosting.
  if (p.boost > 0 || p.comet > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const y = ((i * 137 + state.time * 900) % H);
      const x = side < 0 ? (i * 53) % 150 : W - (i * 53) % 150;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - side * 46, y + 26); ctx.stroke();
    }
  }
}

// --- HUD ------------------------------------------------------------------
function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,10,32,0.66)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5; ctx.stroke();
}

// Item icons are drawn shapes, readable at a glance in the HUD slot.
export function drawItemIcon(ctx, item, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  if (item === 'pepper') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.55, -s * 0.2, s * 0.28, s * 0.42);
    ctx.quadraticCurveTo(s * 0.05, s * 0.18, -s * 0.28, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.42, -s * 0.1, -s * 0.1, -s * 0.42);
    ctx.fill();
    ctx.strokeStyle = '#2a9d4a'; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.05, -s * 0.68, s * 0.3, -s * 0.66); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-s * 0.12, -s * 0.05, s * 0.09, s * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'acorn') {
    drawAcorn(ctx, 0, s * 0.45, s * 1.15, 0);
  } else if (item === 'peel') {
    drawPeel(ctx, 0, s * 0.42, s * 1.1);
  } else if (item === 'bubble') {
    ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = s * 0.07;
    ctx.fillStyle = 'rgba(125,249,255,0.18)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-s * 0.17, -s * 0.2, s * 0.13, s * 0.07, -0.7, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'comet') {
    const grad = ctx.createLinearGradient(-s * 0.6, s * 0.5, s * 0.3, -s * 0.3);
    grad.addColorStop(0, 'rgba(255,140,0,0)'); grad.addColorStop(1, '#ffb703');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s * 0.32, -s * 0.32); ctx.lineTo(-s * 0.62, s * 0.55); ctx.lineTo(-s * 0.05, s * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(s * 0.24, -s * 0.24, s * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(s * 0.16, -s * 0.32, s * 0.13, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  const p = state.player;
  // Position, big at top-left.
  hudPanel(ctx, 22, 18, 196, 92);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px system-ui, sans-serif';
  const posLabel = ordinal(p.position);
  ctx.fillText(posLabel, 40, 76);
  const posWidth = ctx.measureText(posLabel).width;
  ctx.fillStyle = '#fff'; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('/ 8 racers', 40 + posWidth + 10, 76);
  ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = '#b8c7ff';
  ctx.fillText(state.sorted[0].isPlayer ? 'You lead the pack!' : 'Leader: ' + state.sorted[0].def.name, 40, 100);

  // Lap counter, top-centre — the number the whole race turns on.
  hudPanel(ctx, W / 2 - 118, 16, 236, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7df9ff'; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(state.track.def.name.toUpperCase(), W / 2, 40);
  ctx.fillStyle = '#fff'; ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, state.track.def.laps)}/${state.track.def.laps}`, W / 2, 80);

  // Item slot, top-right.
  hudPanel(ctx, W - 238, 18, 216, 92);
  ctx.textAlign = 'center';
  if (p.item) {
    const item = ITEMS[p.item];
    drawItemIcon(ctx, p.item, W - 182, 64, 62);
    ctx.fillStyle = '#fff'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(item.name, W - 118, 58);
    ctx.fillStyle = '#ffd166'; ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('SPACE to use', W - 118, 82);
  } else if (p.shield > 0) {
    drawItemIcon(ctx, 'bubble', W - 182, 64, 62);
    ctx.fillStyle = '#7df9ff'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText('Shield up', W - 118, 58);
    ctx.fillStyle = '#b8c7ff'; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('One hit blocked', W - 118, 82);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    roundRect(ctx, W - 208, 34, 56, 56, 12); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#b8c7ff'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText('Grab a ? cube', W - 104, 60);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('Items favour the back', W - 104, 82);
  }

  // Speedometer, bottom-right.
  const kmh = Math.round(p.speed / MAX_SPEED * 148);
  hudPanel(ctx, W - 208, H - 112, 186, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.boost > 0 || p.comet > 0 ? '#ffb703' : '#fff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(String(kmh), W - 86, H - 52);
  ctx.font = '800 16px system-ui, sans-serif'; ctx.fillStyle = '#b8c7ff';
  ctx.fillText('km/h', W - 38, H - 52);
  // Drift charge meter.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W - 190, H - 40, 150, 10, 5); ctx.fill();
  if (state.drifting || state.driftCharge > 0) {
    const tier = state.driftCharge > 1.7 ? 3 : state.driftCharge > 1.0 ? 2 : 1;
    ctx.fillStyle = ['#7df9ff', '#ffd166', '#ff5d8f'][tier - 1];
    roundRect(ctx, W - 190, H - 40, 150 * Math.min(1, state.driftCharge / 2.4), 10, 5); ctx.fill();
  }
  ctx.textAlign = 'left'; ctx.fillStyle = '#b8c7ff'; ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('DRIFT BOOST', W - 190, H - 46);

  // Race clock and best lap, bottom-left above the minimap.
  hudPanel(ctx, 22, H - 196, 196, 66);
  ctx.fillStyle = '#fff'; ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(formatTime(state.raceTime), 40, H - 158);
  ctx.fillStyle = '#b8c7ff'; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('Best lap ' + formatTime(state.bestLap), 40, H - 138);

  drawMinimap(ctx, state);
  drawStandings(ctx, state);

  // Centre banner messages: Final Lap, Shortcut, item hits.
  if (state.banner && state.time < state.bannerUntil) {
    const a = clamp((state.bannerUntil - state.time) / 0.4, 0, 1);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(12,10,32,0.8)';
    ctx.strokeText(state.banner, W / 2, 168);
    ctx.fillStyle = state.bannerColor || '#ffd166';
    ctx.fillText(state.banner, W / 2, 168);
    ctx.globalAlpha = 1;
  }
  if (state.onShortcut) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#f7c948';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('★ GOLDEN SHORTCUT ★', W / 2, 206);
  }
}

function drawMinimap(ctx, state) {
  const outline = state.track.outline;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const pt of outline) {
    minX = Math.min(minX, pt.x); maxX = Math.max(maxX, pt.x);
    minY = Math.min(minY, pt.y); maxY = Math.max(maxY, pt.y);
  }
  const boxX = 22, boxY = H - 122, boxW = 150, boxH = 102;
  hudPanel(ctx, boxX, boxY, boxW, boxH);
  const sx = (boxW - 24) / Math.max(1, maxX - minX), sy = (boxH - 24) / Math.max(1, maxY - minY);
  const s = Math.min(sx, sy);
  const ox = boxX + boxW / 2 - (minX + maxX) / 2 * s, oy = boxY + boxH / 2 - (minY + maxY) / 2 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.forEach((pt, i) => { const px = ox + pt.x * s, py = oy + pt.y * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.closePath(); ctx.stroke();
  const dotAt = (z) => {
    const segIdx = Math.floor(wrapZ(state.track, z) / SEG_LEN);
    let best = outline[0], bd = 1e9;
    for (const pt of outline) { const d = Math.abs(pt.seg - segIdx); if (d < bd) { bd = d; best = pt; } }
    return { x: ox + best.x * s, y: oy + best.y * s };
  };
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    const d = dotAt(r.z);
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(d.x, d.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  const pd = dotAt(state.player.z);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(pd.x, pd.y, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff2e97';
  ctx.beginPath(); ctx.arc(pd.x, pd.y, 4.2, 0, Math.PI * 2); ctx.fill();
}

function drawStandings(ctx, state) {
  const x = 22, y = 126;
  hudPanel(ctx, x, y, 196, 8 * 21 + 14);
  ctx.textAlign = 'left'; ctx.font = '800 14px system-ui, sans-serif';
  state.sorted.forEach((r, i) => {
    const ry = y + 24 + i * 21;
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(x + 18, ry - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffd166' : '#e8ecff';
    ctx.fillText(`${i + 1}. ${r.def.name}`, x + 32, ry);
    if (r.finished) { ctx.fillStyle = '#7df9ff'; ctx.fillText('🏁', x + 168, ry); }
  });
}

// --- Screens --------------------------------------------------------------
export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12,10,32,0.35)'; ctx.fillRect(0, 0, W, H);
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(12,10,32,0.85)';
  const label = state.countdown > 0 ? String(n) : 'GO!';
  ctx.strokeText(label, W / 2, H * 0.46);
  ctx.fillStyle = state.countdown > 0 ? '#ffd166' : '#2ee66b';
  ctx.fillText(label, W / 2, H * 0.46);
  ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText(`${state.track.def.name} — ${state.track.def.laps} laps · 8 karts · items on`, W / 2, H * 0.56);
  ctx.font = '700 20px system-ui, sans-serif'; ctx.fillStyle = '#dfe6ff';
  ctx.fillText('Hold ↑ to launch · Shift + steer drifts · Space uses your item', W / 2, H * 0.56 + 34);
}

export function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,30,0.42)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const grad = ctx.createLinearGradient(W / 2 - 420, 0, W / 2 + 420, 0);
  grad.addColorStop(0, '#00e5ff'); grad.addColorStop(0.5, '#b388ff'); grad.addColorStop(1, '#ff2e97');
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,6,30,0.9)';
  ctx.strokeText('PRISM DRIFT', W / 2, 118);
  ctx.fillStyle = grad; ctx.fillText('PRISM DRIFT', W / 2, 118);
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.strokeText('G R A N D   P R I X', W / 2, 168);
  ctx.fillText('G R A N D   P R I X', W / 2, 168);
  ctx.font = '700 20px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText('8 karts · 3 laps · drift boosts · comeback items · one golden shortcut per track', W / 2, 204);

  // Track cards.
  state.menuCards = TRACKS.map((def, i) => {
    const cw = 356, ch = 196, x = W / 2 - cw * 1.5 - 24 + i * (cw + 24), y = 238;
    const selected = state.trackIndex === i;
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.94)' : 'rgba(16,12,44,0.82)';
    roundRect(ctx, x, y, cw, ch, 18); ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 4 : 2; ctx.stroke();
    // Mini sky swatch.
    const sky = ctx.createLinearGradient(x, y + 14, x, y + 92);
    def.sky.forEach((c, j) => sky.addColorStop(j / (def.sky.length - 1), c));
    ctx.fillStyle = sky; roundRect(ctx, x + 14, y + 14, cw - 28, 78, 12); ctx.fill();
    ctx.fillStyle = def.groundA; ctx.fillRect(x + 14, y + 68, cw - 28, 24);
    ctx.fillStyle = def.roadA;
    ctx.beginPath();
    ctx.moveTo(x + cw / 2 - 16, y + 92); ctx.lineTo(x + cw / 2 + 16, y + 92);
    ctx.lineTo(x + cw / 2 + 74, y + 68 + 24); ctx.lineTo(x + cw / 2 - 74, y + 92);
    ctx.closePath(); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = selected ? '#241547' : '#fff';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(def.name, x + cw / 2, y + 128);
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#4a3577' : '#b8c7ff';
    ctx.fillText(def.tag, x + cw / 2, y + 152);
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#8a5a00' : '#ffd166';
    ctx.fillText(`${def.difficulty} · ${def.laps} laps · press ${i + 1}`, x + cw / 2, y + 178);
    return { x, y, w: cw, h: ch, index: i };
  });

  // Start button and controls.
  const bw = 420, bh = 68, bx = W / 2 - bw / 2, by = 472;
  state.startButton = { x: bx, y: by, w: bw, h: bh };
  const pulse = 1 + Math.sin(state.time * 4) * 0.02;
  ctx.save(); ctx.translate(W / 2, by + bh / 2); ctx.scale(pulse, pulse); ctx.translate(-W / 2, -(by + bh / 2));
  const btn = ctx.createLinearGradient(bx, by, bx + bw, by);
  btn.addColorStop(0, '#00b8d9'); btn.addColorStop(1, '#ff2e97');
  ctx.fillStyle = btn; roundRect(ctx, bx, by, bw, bh, 34); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 32px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('🏁  START RACE', W / 2, by + 45);
  ctx.restore();

  ctx.font = '700 18px system-ui, sans-serif'; ctx.fillStyle = '#e8ecff';
  ctx.fillText('↑ / W accelerate · ← → steer · Shift drift for a boost · Space item · ↓ brake', W / 2, 592);
  ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = '#b8c7ff';
  ctx.fillText('Items favour the back of the pack — last place draws the Comet Crown. P pause · M mute · R restart', W / 2, 622);
}

export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,30,0.45)'; ctx.fillRect(0, 0, W, H);
  // Confetti.
  for (const c of state.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,6,30,0.9)';
  const title = state.player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(state.player.position).toUpperCase()}`;
  ctx.strokeText(title, W / 2, 128);
  ctx.fillStyle = state.player.position === 1 ? '#ffd166' : '#fff';
  ctx.fillText(title, W / 2, 128);
  ctx.font = '800 22px system-ui, sans-serif'; ctx.fillStyle = '#dfe6ff';
  ctx.fillText(`${state.track.def.name} · race time ${formatTime(state.raceTime)} · best lap ${formatTime(state.bestLap)}`, W / 2, 166);

  // Results table.
  const tx = W / 2 - 280, ty = 196, tw = 560;
  hudPanel(ctx, tx, ty, tw, 8 * 40 + 58);
  ctx.textAlign = 'left'; ctx.font = '900 19px system-ui, sans-serif'; ctx.fillStyle = '#7df9ff';
  ctx.fillText('FINAL STANDINGS', tx + 28, ty + 36);
  state.sorted.forEach((r, i) => {
    const ry = ty + 76 + i * 40;
    if (r.isPlayer) { ctx.fillStyle = 'rgba(255,209,102,0.22)'; roundRect(ctx, tx + 14, ry - 27, tw - 28, 36, 10); ctx.fill(); }
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(tx + 44, ry - 8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(r.def.num), tx + 44, ry - 3);
    ctx.textAlign = 'left'; ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillStyle = r.isPlayer ? '#ffd166' : '#fff';
    ctx.fillText(`${ordinal(i + 1)}   ${r.def.name}`, tx + 72, ry);
    ctx.textAlign = 'right'; ctx.font = '700 17px system-ui, sans-serif'; ctx.fillStyle = '#b8c7ff';
    ctx.fillText(r.finished ? formatTime(r.finishTime || state.raceTime) : 'Lap ' + Math.min(r.lap, state.track.def.laps), tx + tw - 28, ry);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center'; ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText('Press Enter to race again · Esc for the track menu', W / 2, ty + 8 * 40 + 96);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,6,30,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '700 20px system-ui, sans-serif'; ctx.fillStyle = '#b8c7ff';
  ctx.fillText('P to resume · R to restart · Esc for menu', W / 2, H / 2 + 34);
}
