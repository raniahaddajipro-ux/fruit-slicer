import { FRUITS } from "./constants";

function rand(a, b) {
  return a + Math.random() * (b - a);
}

/**
 * Creates a new fruit object launched from the bottom of the canvas.
 * @param {number} W - canvas width
 * @param {number} H - canvas height
 */
export function makeFruit(W, H) {
  const template = FRUITS[Math.floor(Math.random() * FRUITS.length)];
  const r = rand(32, 46);
  return {
    id: Math.random(),
    ...template,
    r,
    x: rand(r * 1.5, W - r * 1.5),
    y: H + r + 10,
    vx: rand(-3.5, 3.5),
    vy: -(rand(12, 17) + H * 0.004),
    rot: Math.random() * Math.PI * 2,
    rotV: rand(-0.06, 0.06),
    sliced: false,
    alive: true,
    halves: null,
  };
}