// Prism Drift Grand Prix — shared tuning, tracks, racers and items.
// Every name, colour and circuit here is original to this game.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per rumble-strip band
export const ROAD_W = 2050;          // half-width of the road in world units
export const CAM_H = 1120;           // camera height above the road
export const CAM_DEPTH = 0.84;       // camera depth (field of view)
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 190;        // segments drawn ahead
export const MAX_SPEED = SEG_LEN * 62;
export const LAPS = 3;
export const CENTRIFUGAL = 0.31;

// A track pattern is a list of [enter, hold, leave, curve, hill] road pieces.
// curve > 0 bends right, hill is the height gained over the piece.
export const TRACKS = [
  {
    id: 'harbor', name: 'Sunset Harbor', tag: 'Palm straights, a lighthouse hairpin',
    difficulty: '★☆☆  Gentle', laps: 3,
    sky: ['#2b1a5e', '#7b2d8b', '#e85d75', '#ffb36b'], sun: '#ffd98a', sunY: 0.34,
    far: '#4a2566', near: '#2e1a4a', groundA: '#2f9e6e', groundB: '#2a8f63',
    roadA: '#4b4f63', roadB: '#45495c', rumbleA: '#ff5964', rumbleB: '#fff3e2',
    lane: '#ffe9b8', scenery: ['palm', 'lamp', 'sign', 'palm', 'crate'],
    pattern: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 8], [25, 25, 25, 0, -6],
      [35, 35, 35, -3, 14], [20, 20, 20, 0, 0], [30, 30, 30, 4, -10],
      [25, 25, 25, -2, 6], [40, 40, 40, 0, -12], [30, 30, 30, -4, 0],
      [25, 25, 25, 2, 0],
    ],
    shortcutAt: 0.62, shortcutSide: 1,
  },
  {
    id: 'pine', name: 'Pinecone Pass', tag: 'Alpine switchbacks and a golden cut',
    difficulty: '★★☆  Tricky', laps: 3,
    sky: ['#7ec8e3', '#a8ddf0', '#dff3e4', '#fff6d8'], sun: '#fff3b0', sunY: 0.16,
    far: '#5b84a8', near: '#33604a', groundA: '#3d9950', groundB: '#358547',
    roadA: '#565a66', roadB: '#4f535f', rumbleA: '#e63946', rumbleB: '#f8f9fa',
    lane: '#ffffff', scenery: ['pine', 'pine', 'rock', 'sign', 'pine'],
    pattern: [
      [20, 20, 20, 0, 18], [30, 30, 30, 4, 22], [25, 25, 25, -5, 10],
      [30, 30, 30, 3, -26], [20, 20, 20, 0, -8], [35, 35, 35, -4, 16],
      [25, 25, 25, 5, -18], [30, 30, 30, -3, 6], [20, 20, 20, 0, -14],
      [30, 30, 30, 2, -6],
    ],
    shortcutAt: 0.38, shortcutSide: -1,
  },
  {
    id: 'prism', name: 'Prism Docks', tag: 'Neon night sprint between the cranes',
    difficulty: '★★★  Wild', laps: 3,
    sky: ['#05031a', '#160b3d', '#341060', '#5b1a7a'], sun: '#e8f6ff', sunY: 0.15,
    far: '#1c0f42', near: '#12082e', groundA: '#1d2a52', groundB: '#182344',
    roadA: '#2c2f4a', roadB: '#272a42', rumbleA: '#00e5ff', rumbleB: '#ff2e97',
    lane: '#7df9ff', scenery: ['crystal', 'lamp', 'crate', 'sign', 'crystal'],
    pattern: [
      [22, 22, 22, 0, 0], [28, 28, 28, -4, 10], [22, 22, 22, 5, -8],
      [32, 32, 32, -5, 18], [20, 20, 20, 0, -14], [28, 28, 28, 4, 8],
      [24, 24, 24, -3, -6], [34, 34, 34, 3, 12], [22, 22, 22, -2, -10],
      [26, 26, 26, 0, 0],
    ],
    shortcutAt: 0.78, shortcutSide: 1,
  },
];

// The eight racers. The player is always Prism (index 7, back of the grid);
// the seven rivals each keep a distinct colour, number and driving temper.
export const RACERS = [
  { name: 'Vex',    body: '#8e44ad', trim: '#f1c40f', helmet: '#5b2c6f', num: 3, skill: 0.995 },
  { name: 'Marlo',  body: '#e67e22', trim: '#2c3e50', helmet: '#f39c12', num: 7, skill: 0.978 },
  { name: 'Juniper',body: '#27ae60', trim: '#ecf0f1', helmet: '#145a32', num: 5, skill: 0.988 },
  { name: 'Bibi',   body: '#fd79a8', trim: '#6c3483', helmet: '#e84393', num: 9, skill: 0.970 },
  { name: 'Cobalt', body: '#2471a3', trim: '#aed6f1', helmet: '#1a5276', num: 2, skill: 0.998 },
  { name: 'Sable',  body: '#2e4053', trim: '#f39c12', helmet: '#17202a', num: 6, skill: 0.974 },
  { name: 'Pepper', body: '#c0392b', trim: '#f9e79f', helmet: '#922b21', num: 4, skill: 0.984 },
  { name: 'You · Prism', body: '#00b8d9', trim: '#ff2e97', helmet: '#fff3e2', num: 1, skill: 1 },
];

// Items are weighted by race position: leaders draw defence, the back of the
// pack draws the comeback tools. That rubber-band is the heart of the fun.
export const ITEMS = {
  pepper: { name: 'Turbo Pepper', icon: '🌶', blurb: 'A fiery boost burst' },
  acorn:  { name: 'Homing Acorn', icon: '🌰', blurb: 'Hunts the kart ahead' },
  peel:   { name: 'Slip Peel',    icon: '🍌', blurb: 'Drop it behind you' },
  bubble: { name: 'Bubble Shield',icon: '🫧', blurb: 'Blocks one hit' },
  comet:  { name: 'Comet Crown',  icon: '☄',  blurb: 'Fast, glowing, untouchable' },
};

export function rollItem(position, rand) {
  const r = rand();
  if (position <= 2) return r < 0.45 ? 'peel' : r < 0.8 ? 'bubble' : 'pepper';
  if (position <= 5) return r < 0.35 ? 'pepper' : r < 0.65 ? 'acorn' : r < 0.85 ? 'bubble' : 'peel';
  return r < 0.34 ? 'comet' : r < 0.66 ? 'pepper' : r < 0.9 ? 'acorn' : 'bubble';
}

export const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
