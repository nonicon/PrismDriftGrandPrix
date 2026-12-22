// Vector sprites drawn with canvas paths: karts seen from behind, roadside
// scenery, prize cubes, peels and acorns. No image files anywhere.
const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A kart from behind: fat rear tyres, spoiler, seat, helmeted driver,
// exhaust flames when boosting, smoke and coloured sparks when drifting.
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.74;
  const def = racer.def;
  const spin = racer.spin > 0 ? Math.sin((1.15 - racer.spin) * 9) * 0.9 : 0;
  const tilt = (opts.tilt || 0) + spin;
  ctx.save();
  ctx.translate(x, y);
  // Ground shadow stays flat while the kart leans.
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.015, w * 0.52, h * 0.09, 0, 0, TAU); ctx.fill();
  ctx.rotate(tilt * 0.16);
  ctx.scale(1, 1 - Math.abs(tilt) * 0.05);

  if (racer.comet > 0) {
    const glow = ctx.createRadialGradient(0, -h * 0.45, w * 0.1, 0, -h * 0.45, w * 0.85);
    glow.addColorStop(0, 'rgba(255,230,120,0.75)');
    glow.addColorStop(1, 'rgba(255,140,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -h * 0.45, w * 0.85, 0, TAU); ctx.fill();
  }
  // Exhaust flames.
  if (opts.boosting) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.17, fy = -h * 0.16;
      const flame = h * (0.34 + 0.13 * Math.sin(opts.time * 42 + side));
      const grad = ctx.createLinearGradient(fx, fy, fx, fy + flame);
      grad.addColorStop(0, '#fff7ae'); grad.addColorStop(0.45, '#ffb703'); grad.addColorStop(1, 'rgba(251,85,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.055, fy); ctx.lineTo(fx + w * 0.055, fy); ctx.lineTo(fx, fy + flame);
      ctx.closePath(); ctx.fill();
    }
  }
  // Drift smoke and sparks at the rear tyres.
  if (opts.drifting) {
    const tier = opts.driftTier || 1;
    const spark = ['#7df9ff', '#ffd166', '#ff5d8f'][Math.min(2, tier - 1)];
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(240,240,245,0.5)';
      ctx.beginPath(); ctx.arc(side * w * 0.46, -h * 0.06, w * 0.13, 0, TAU); ctx.fill();
      ctx.fillStyle = spark;
      for (let i = 0; i < 5; i++) {
        const a = opts.time * 17 + i * 1.7 + side;
        ctx.fillRect(side * w * 0.46 + Math.cos(a) * w * 0.14, -h * 0.05 + Math.sin(a) * h * 0.07, w * 0.035, w * 0.035);
      }
    }
  }
  // Rear tyres with hubcaps.
  for (const side of [-1, 1]) {
    const tx = side * w * 0.40;
    ctx.fillStyle = '#15151c';
    roundRect(ctx, tx - w * 0.115, -h * 0.34, w * 0.23, h * 0.34, w * 0.07); ctx.fill();
    ctx.fillStyle = '#2c2c38';
    roundRect(ctx, tx - w * 0.085, -h * 0.30, w * 0.17, h * 0.26, w * 0.05); ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath(); ctx.arc(tx, -h * 0.17, w * 0.055, 0, TAU); ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.beginPath(); ctx.arc(tx, -h * 0.17, w * 0.028, 0, TAU); ctx.fill();
  }
  // Chassis and nose cone peeking ahead.
  ctx.fillStyle = def.body;
  roundRect(ctx, -w * 0.36, -h * 0.46, w * 0.72, h * 0.34, w * 0.11); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, -w * 0.36, -h * 0.46, w * 0.72, h * 0.11, w * 0.09); ctx.fill();
  ctx.fillStyle = def.trim;
  roundRect(ctx, -w * 0.10, -h * 0.46, w * 0.20, h * 0.34, w * 0.05); ctx.fill();
  // Number plate.
  ctx.fillStyle = '#fff8ec';
  roundRect(ctx, -w * 0.13, -h * 0.40, w * 0.26, h * 0.20, w * 0.04); ctx.fill();
  ctx.fillStyle = '#1b1b26';
  ctx.font = `900 ${Math.max(9, w * 0.17)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(def.num), 0, -h * 0.295);
  // Side pods and exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = def.body;
    roundRect(ctx, side * w * 0.30 - w * 0.09, -h * 0.30, w * 0.18, h * 0.17, w * 0.05); ctx.fill();
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.arc(side * w * 0.17, -h * 0.155, w * 0.045, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath(); ctx.arc(side * w * 0.17, -h * 0.155, w * 0.026, 0, TAU); ctx.fill();
  }
  // Seat back and driver torso.
  ctx.fillStyle = '#23232e';
  roundRect(ctx, -w * 0.20, -h * 0.78, w * 0.40, h * 0.40, w * 0.09); ctx.fill();
  ctx.fillStyle = def.trim;
  roundRect(ctx, -w * 0.155, -h * 0.82, w * 0.31, h * 0.34, w * 0.10); ctx.fill();
  // Arms reaching to the wheel.
  ctx.strokeStyle = def.trim; ctx.lineWidth = w * 0.075; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.14, -h * 0.72);
    ctx.quadraticCurveTo(side * w * 0.30, -h * 0.66, side * w * 0.20, -h * 0.55);
    ctx.stroke();
  }
  // Helmet with a racing stripe and visor shadow.
  ctx.fillStyle = def.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.165, 0, TAU); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.94, w * 0.05, w * 0.15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-w * 0.07, -h * 1.0, w * 0.05, w * 0.028, -0.6, 0, TAU); ctx.fill();
  // Spoiler on two struts, the widest line of the kart.
  ctx.fillStyle = '#1d1d28';
  ctx.fillRect(-w * 0.30, -h * 0.66, w * 0.045, h * 0.20);
  ctx.fillRect(w * 0.255, -h * 0.66, w * 0.045, h * 0.20);
  ctx.fillStyle = def.body;
  roundRect(ctx, -w * 0.47, -h * 0.72, w * 0.94, h * 0.085, w * 0.035); ctx.fill();
  ctx.fillStyle = def.trim;
  roundRect(ctx, -w * 0.47, -h * 0.72, w * 0.94, h * 0.032, w * 0.02); ctx.fill();
  // Bubble shield.
  if (racer.shield > 0) {
    ctx.strokeStyle = 'rgba(125,249,255,0.9)'; ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.fillStyle = 'rgba(125,249,255,0.13)';
    ctx.beginPath(); ctx.arc(0, -h * 0.52, w * 0.60, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-w * 0.26, -h * 0.86, w * 0.10, w * 0.045, -0.7, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// Floating prize cube: a spinning prism with a question mark.
export function drawItemBox(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3.2 + x * 0.01) * w * 0.10;
  const squish = 0.72 + Math.abs(Math.sin(time * 2.4 + x * 0.01)) * 0.28;
  ctx.save(); ctx.translate(x, y - w * 0.55 + bob); ctx.scale(squish, 1);
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, '#00e5ff'); grad.addColorStop(0.5, '#7c4dff'); grad.addColorStop(1, '#ff2e97');
  ctx.fillStyle = grad;
  roundRect(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${w * 0.68}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.04);
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, w * 0.10, 0, 0, TAU); ctx.fill();
}

export function drawPeel(ctx, x, y, w) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.5, w * 0.13, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd93b';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, -w * 0.34, w * 0.13, w * 0.38, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f4b400';
  ctx.beginPath(); ctx.arc(0, -w * 0.08, w * 0.17, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawAcorn(ctx, x, y, w, time) {
  ctx.save(); ctx.translate(x, y - w * 0.5 + Math.sin(time * 9) * w * 0.06);
  ctx.rotate(Math.sin(time * 7) * 0.25);
  ctx.fillStyle = '#b06a2c';
  ctx.beginPath(); ctx.ellipse(0, w * 0.12, w * 0.34, w * 0.42, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6d3f16';
  ctx.beginPath(); ctx.ellipse(0, -w * 0.24, w * 0.40, w * 0.22, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#4a2a0c'; ctx.lineWidth = w * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -w * 0.4); ctx.quadraticCurveTo(w * 0.14, -w * 0.62, w * 0.3, -w * 0.66); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-w * 0.12, w * 0.08, w * 0.07, 0, TAU); ctx.arc(w * 0.12, w * 0.08, w * 0.07, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1b1b26';
  ctx.beginPath(); ctx.arc(-w * 0.10, w * 0.10, w * 0.035, 0, TAU); ctx.arc(w * 0.14, w * 0.10, w * 0.035, 0, TAU); ctx.fill();
  ctx.restore();
}

// Roadside scenery, one painter per type, anchored at the ground point.
export function drawScenery(ctx, type, x, y, w, trackDef, time) {
  const h = w;
  ctx.save(); ctx.translate(x, y);
  if (type === 'pine') {
    ctx.fillStyle = '#5d3a1a'; ctx.fillRect(-w * 0.045, -h * 0.22, w * 0.09, h * 0.22);
    for (let i = 0; i < 3; i++) {
      const tw = w * (0.62 - i * 0.15), ty = -h * (0.18 + i * 0.27);
      ctx.fillStyle = ['#1e6b3a', '#27894c', '#2fa35a'][i];
      ctx.beginPath();
      ctx.moveTo(-tw / 2, ty); ctx.lineTo(tw / 2, ty); ctx.lineTo(0, ty - h * 0.42);
      ctx.closePath(); ctx.fill();
    }
  } else if (type === 'palm') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = w * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(w * 0.10, -h * 0.5, w * 0.22, -h * 0.82); ctx.stroke();
    ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = w * 0.055;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(w * 0.22, -h * 0.82);
      ctx.quadraticCurveTo(w * 0.22 + Math.cos(a) * w * 0.34, -h * 0.82 + Math.sin(a) * h * 0.30 - h * 0.10,
        w * 0.22 + Math.cos(a) * w * 0.55, -h * 0.82 + Math.sin(a) * h * 0.34 + h * 0.12);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(w * 0.18, -h * 0.78, w * 0.06, 0, TAU); ctx.arc(w * 0.27, -h * 0.76, w * 0.055, 0, TAU); ctx.fill();
  } else if (type === 'lamp') {
    ctx.fillStyle = '#2b2f3a'; ctx.fillRect(-w * 0.03, -h * 0.95, w * 0.06, h * 0.95);
    const glow = ctx.createRadialGradient(0, -h * 0.98, 2, 0, -h * 0.98, w * 0.34);
    glow.addColorStop(0, 'rgba(255,240,180,0.95)'); glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.34, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.075, 0, TAU); ctx.fill();
  } else if (type === 'crystal') {
    const hue = ['#00e5ff', '#ff2e97', '#7c4dff'][Math.abs(Math.round(x)) % 3];
    ctx.fillStyle = hue; ctx.globalAlpha = 0.88;
    for (const [ox, s, lean] of [[-0.16, 0.62, -0.16], [0.05, 1, 0.05], [0.24, 0.5, 0.2]]) {
      ctx.beginPath();
      ctx.moveTo(w * ox - w * 0.11 * s, 0);
      ctx.lineTo(w * ox + w * lean * s, -h * s);
      ctx.lineTo(w * ox + w * 0.13 * s, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(w * 0.05, -h); ctx.lineTo(w * 0.10, -h * 0.4); ctx.lineTo(w * 0.02, -h * 0.4); ctx.closePath(); ctx.fill();
  } else if (type === 'rock') {
    ctx.fillStyle = '#7d8590';
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, 0); ctx.lineTo(-w * 0.28, -h * 0.34); ctx.lineTo(w * 0.02, -h * 0.48);
    ctx.lineTo(w * 0.34, -h * 0.30); ctx.lineTo(w * 0.42, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.moveTo(-w * 0.28, -h * 0.34); ctx.lineTo(w * 0.02, -h * 0.48); ctx.lineTo(w * 0.10, -h * 0.2); ctx.lineTo(-w * 0.1, -h * 0.16); ctx.closePath(); ctx.fill();
  } else if (type === 'crate') {
    ctx.fillStyle = '#a9743f'; ctx.fillRect(-w * 0.3, -h * 0.52, w * 0.6, h * 0.52);
    ctx.strokeStyle = '#7c4f24'; ctx.lineWidth = w * 0.045;
    ctx.strokeRect(-w * 0.3, -h * 0.52, w * 0.6, h * 0.52);
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.52); ctx.lineTo(w * 0.3, 0);
    ctx.moveTo(w * 0.3, -h * 0.52); ctx.lineTo(-w * 0.3, 0);
    ctx.stroke();
  } else if (type === 'sign' || type === 'itemSign' || type === 'cutSign') {
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-w * 0.035, -h * 0.62, w * 0.07, h * 0.62);
    const label = type === 'itemSign' ? 'ITEMS →' : type === 'cutSign' ? 'SHORTCUT →' : trackDef.name.toUpperCase();
    const bg = type === 'cutSign' ? '#f4b400' : type === 'itemSign' ? '#7c4dff' : '#17365d';
    ctx.fillStyle = bg;
    roundRect(ctx, -w * 0.62, -h * 1.02, w * 1.24, h * 0.42, w * 0.06); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, w * 0.03); ctx.stroke();
    ctx.fillStyle = type === 'cutSign' ? '#3a2600' : '#fff';
    ctx.font = `900 ${Math.max(8, w * 0.17)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -h * 0.80, w * 1.14);
  } else if (type === 'stand') {
    ctx.fillStyle = '#2c3e63'; ctx.fillRect(-w * 0.85, -h * 0.78, w * 1.7, h * 0.78);
    ctx.fillStyle = '#ff5964'; ctx.fillRect(-w * 0.92, -h * 0.92, w * 1.84, h * 0.16);
    const crowd = ['#ffd166', '#7df9ff', '#ff8fab', '#b8f1cc', '#ffffff'];
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
        const bounce = Math.sin(time * 5 + i * 1.3 + row) * h * 0.012;
        ctx.beginPath(); ctx.arc(-w * 0.76 + i * w * 0.10, -h * (0.16 + row * 0.16) + bounce, w * 0.032, 0, TAU); ctx.fill();
      }
    }
  } else if (type === 'gantry') {
    // Drawn across the whole road by the renderer; nothing at ground level.
  }
  ctx.restore();
}

export { roundRect };
