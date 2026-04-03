import { useRef, useCallback, useEffect } from "react";
import { MAX_LIVES } from "../game/constants";
import { makeFruit } from "../game/factory";
import {
  lineCircle,
  sliceFruit,
  stepFruit,
  stepHalf,
  stepParticle,
  missedParticles,
} from "../game/physics";
import {
  drawBackground,
  drawFruit,
  drawParticles,
  drawTrail,
  drawCursor,
  drawPopups,
  drawDangerFlash,
} from "../game/renderer";

/**
 * useGameLoop
 *
 * canvasRef comes from App (shared with useCamera — fixes camera never firing).
 * sendFrame comes from useCamera and is stored in a ref so the RAF tick always
 * calls the latest version without stale closures or re-renders.
 *
 * Returns { startGame, injectPointer }
 */
export function useGameLoop({ onScore, onLives, onGameOver, videoRef, canvasRef, sendFrame }) {
  const rafRef       = useRef(null);
  const tickRef      = useRef(null);
  const sendFrameRef = useRef(sendFrame);

  // Keep sendFrameRef current every render — same pattern as onPointerRef
  useEffect(() => {
    sendFrameRef.current = sendFrame;
  });

  // eslint-disable-next-line react-hooks/immutability
  const gs = useRef({
    fruits:        [],
    trail:         [],
    particles:     [],
    popups:        [],
    pointer:       null,
    prevPointer:   null,
    score:         0,
    lives:         MAX_LIVES,
    spawnTimer:    0,
    spawnInterval: 125,
    frame:         0,
    running:       false,
  });

  // ── Keep canvas pixel-perfect ──────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => {
      canvas.width  = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    });
    ro.observe(canvas);
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    return () => ro.disconnect();
  }, [canvasRef]);

  // ── Mouse / touch fallback ─────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const state = gs.current;

    const move = (x, y) => {
      if (!state.running) return;
      state.prevPointer = state.pointer;
      state.pointer     = { x, y };
      state.trail.push({ x, y, t: Date.now() });
    };

    const onMouse = (e) => move(e.offsetX, e.offsetY);
    const onTouch = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const t    = e.touches[0];
      move(t.clientX - rect.left, t.clientY - rect.top);
    };
    const onLeave = () => {
      state.prevPointer = null;
      state.pointer     = null;
    };

    canvas.addEventListener("mousemove",  onMouse);
    canvas.addEventListener("touchmove",  onTouch, { passive: false });
    canvas.addEventListener("mouseleave", onLeave);
    return () => {
      canvas.removeEventListener("mousemove",  onMouse);
      canvas.removeEventListener("touchmove",  onTouch);
      canvas.removeEventListener("mouseleave", onLeave);
    };
  }, [canvasRef]);

  // ── injectPointer — called by useCamera via onPointerRef ────────────────
  const injectPointer = useCallback(({ x, y }) => {
    const state = gs.current;
    if (!state.running) return;
    state.prevPointer = state.pointer;
    state.pointer     = { x, y };
    state.trail.push({ x, y, t: Date.now() });
  }, []);

  // ── End game ────────────────────────────────────────────────────────────
  const endGame = useCallback(() => {
    gs.current.running = false;
    cancelAnimationFrame(rafRef.current);
    onGameOver();
  }, [onGameOver]);

  // ── Main RAF tick ───────────────────────────────────────────────────────
  const tick = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx   = canvas.getContext("2d");
    const state = gs.current;
    if (!state.running) return;

    rafRef.current = requestAnimationFrame(tickRef.current);
    state.frame++;

    const CW  = canvas.width;
    const CH  = canvas.height;
    const now = Date.now();

    drawBackground(ctx, CW, CH, videoRef?.current ?? null);

    // Drive MediaPipe from our RAF — one loop, no competing animation frames
    // sendFrameRef.current is always fresh (updated each render via useEffect)
    sendFrameRef.current?.();

    // ── Spawn ────────────────────────────────────────────────────────────
    state.spawnTimer++;
    if (state.spawnTimer >= state.spawnInterval) {
      state.fruits.push(makeFruit(CW, CH));
      if (Math.random() < 0.26) {
        setTimeout(() => {
          if (state.running) state.fruits.push(makeFruit(CW, CH));
        }, 270);
      }
      state.spawnTimer    = 0;
      state.spawnInterval = Math.max(50, state.spawnInterval - 0.55);
    }

    // ── Trail — in-place cleanup, zero allocation ────────────────────────
    {
      let w = 0;
      for (let i = 0; i < state.trail.length; i++) {
        if (now - state.trail[i].t < 300) state.trail[w++] = state.trail[i];
      }
      state.trail.length = w;
    }

    // ── Slice detection ──────────────────────────────────────────────────
    if (state.pointer && state.prevPointer) {
      const { x: px, y: py } = state.prevPointer;
      const { x: cx, y: cy } = state.pointer;
      if (Math.hypot(cx - px, cy - py) > 7) {
        for (const fruit of state.fruits) {
          if (!fruit.sliced && lineCircle(px, py, cx, cy, fruit.x, fruit.y, fruit.r)) {
            // eslint-disable-next-line react-hooks/immutability
            fruit.sliced = true;
            const { halves, particles } = sliceFruit(fruit, state.prevPointer, state.pointer);
            // eslint-disable-next-line react-hooks/immutability
            fruit.halves = halves;
            state.particles.push(...particles);
            state.score += fruit.pts;
            onScore(state.score);
            state.popups.push({ x: fruit.x, y: fruit.y, pts: fruit.pts, t: now });
          }
        }
      }
    }

    // ── Physics update ───────────────────────────────────────────────────
    for (const fruit of state.fruits) {
      if (!fruit.sliced) {
        stepFruit(fruit);
        if (fruit.y > CH + fruit.r * 2 && fruit.alive) {
          fruit.alive = false;
          state.lives = Math.max(0, state.lives - 1);
          onLives(state.lives);
          state.particles.push(...missedParticles(fruit.x, CH - 20));
          if (state.lives <= 0) { endGame(); return; }
        }
      } else if (fruit.halves) {
        for (const half of fruit.halves) stepHalf(half);
        if (fruit.halves.every((h) => h.alpha <= 0)) fruit.alive = false;
      }
    }

    // ── In-place fruit cleanup — zero allocation ──────────────────────────
    {
      let w = 0;
      for (let i = 0; i < state.fruits.length; i++) {
        if (state.fruits[i].alive) state.fruits[w++] = state.fruits[i];
      }
      state.fruits.length = w;
    }

    // ── Particle step + in-place cleanup — zero allocation ────────────────
    for (const p of state.particles) stepParticle(p);
    {
      let w = 0;
      for (let i = 0; i < state.particles.length; i++) {
        if (state.particles[i].alpha > 0) state.particles[w++] = state.particles[i];
      }
      state.particles.length = w;
    }

    // Popups are few and short-lived — filter is fine
    state.popups = state.popups.filter((p) => now - p.t < 1000);

    // ── Draw ─────────────────────────────────────────────────────────────
    drawParticles(ctx, state.particles);
    for (const fruit of state.fruits) drawFruit(ctx, fruit);
    drawTrail(ctx, state.trail);
    drawCursor(ctx, state.pointer);
    drawPopups(ctx, state.popups);
    if (state.lives === 1) drawDangerFlash(ctx, CW, CH, state.frame);
  }, [canvasRef, endGame, onScore, onLives, videoRef]);

  tickRef.current = tick;

  // ── Start / restart ─────────────────────────────────────────────────────
  const startGame = useCallback(() => {
    const state         = gs.current;
    state.fruits        = [];
    state.trail         = [];
    state.particles     = [];
    state.popups        = [];
    state.pointer       = null;
    state.prevPointer   = null;
    state.score         = 0;
    state.lives         = MAX_LIVES;
    state.spawnTimer    = 80;
    state.spawnInterval = 125;
    state.frame         = 0;
    state.running       = true;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tickRef.current);
  }, []);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  return { startGame, injectPointer };
}