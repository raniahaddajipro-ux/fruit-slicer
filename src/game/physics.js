import { GRAVITY } from "./constants";

/**
 * Returns true if the line segment (x1,y1)→(x2,y2) intersects circle (cx,cy,r).
 */
export function lineCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(x1 - cx, y1 - cy) <= r;
  const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / len2));
  return Math.hypot(x1 + t * dx - cx, y1 + t * dy - cy) <= r;
}

/**
 * Slices a fruit: sets sliced=true, creates two half objects, returns juice particles.
 * @param {object} fruit
 * @param {{ x:number, y:number }} prev  - previous pointer position
 * @param {{ x:number, y:number }} curr  - current pointer position
 * @returns {{ halves: object[], particles: object[] }}
 */
export function sliceFruit(fruit, prev, curr) {
  const fdx = curr.x - prev.x;
  const fdy = curr.y - prev.y;
  const len = Math.hypot(fdx, fdy) || 1;
  const nx = -fdy / len;
  const ny = fdx / len;

  const halves = [
    {
      x: fruit.x + nx * 5,
      y: fruit.y + ny * 5,
      vx: fruit.vx + nx * 2.5 + fdx * 0.07,
      vy: fruit.vy + ny * 2 + fdy * 0.07 - 2,
      rot: fruit.rot,
      rotV: -0.12,
      alpha: 1,
      side: 1,
    },
    {
      x: fruit.x - nx * 5,
      y: fruit.y - ny * 5,
      vx: fruit.vx - nx * 2.5 + fdx * 0.07,
      vy: fruit.vy - ny * 2 + fdy * 0.07 - 2,
      rot: fruit.rot,
      rotV: 0.12,
      alpha: 1,
      side: -1,
    },
  ];

  const particles = Array.from({ length: 16 }, () => {
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 5;
    return {
      x: fruit.x,
      y: fruit.y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 2.5,
      alpha: 0.9,
      r: 2.5 + Math.random() * 4.5,
      color: fruit.color,
    };
  });

  return { halves, particles };
}

/**
 * Advances a single unsliced fruit one tick.
 */
export function stepFruit(fruit) {
  fruit.x += fruit.vx;
  fruit.y += fruit.vy;
  fruit.vy += GRAVITY;
  fruit.rot += fruit.rotV;
}

/**
 * Advances a single half one tick.
 */
export function stepHalf(half) {
  half.x += half.vx;
  half.y += half.vy;
  half.vy += GRAVITY * 0.9;
  half.rot += half.rotV;
  half.alpha = Math.max(0, half.alpha - 0.018);
}

/**
 * Advances a single particle one tick.
 */
export function stepParticle(p) {
  p.x += p.vx;
  p.y += p.vy;
  p.vy += GRAVITY * 0.3;
  p.vx *= 0.97;
  p.alpha = Math.max(0, p.alpha - 0.028);
  p.r *= 0.975;
}

/**
 * Returns the red-dust burst particles emitted when a fruit is missed.
 */
export function missedParticles(x, floorY) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = ((Math.PI * 2) / 8) * i;
    return {
      x,
      y: floorY,
      vx: Math.cos(a) * 3,
      vy: Math.sin(a) * 3 - 2,
      alpha: 0.8,
      r: 4,
      color: "#ff2222",
    };
  });
}