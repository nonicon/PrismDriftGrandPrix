// Keyboard and mouse input. Keys are read as held state each frame; menu
// clicks are reported through a small callback the main loop installs.
export const keys = {};
export let mouseSteer = 0;
let clickHandler = null;

export function onCanvasClick(fn) { clickHandler = fn; }

export function installInput(canvas, toGameCoords) {
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    keys['pressed:' + e.code] = true;
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseSteer = 0; });

  canvas.addEventListener('pointerdown', (e) => {
    const p = toGameCoords(e);
    if (clickHandler && clickHandler(p.x, p.y)) return;
    mouseSteer = p.x < 426 ? -1 : p.x > 854 ? 1 : 0;
    keys.MouseGas = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!keys.MouseGas) return;
    const p = toGameCoords(e);
    mouseSteer = p.x < 426 ? -1 : p.x > 854 ? 1 : 0;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const release = () => { mouseSteer = 0; keys.MouseGas = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', release);
}

export const driving = () => ({
  gas: !!(keys.ArrowUp || keys.KeyW || keys.MouseGas),
  brake: !!(keys.ArrowDown || keys.KeyS),
  left: !!(keys.ArrowLeft || keys.KeyA) || mouseSteer < 0,
  right: !!(keys.ArrowRight || keys.KeyD) || mouseSteer > 0,
  drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyX),
});

export function pressed(code) {
  if (keys['pressed:' + code]) { keys['pressed:' + code] = false; return true; }
  return false;
}
export function clearPressed() {
  for (const k in keys) if (k.startsWith('pressed:')) keys[k] = false;
}
