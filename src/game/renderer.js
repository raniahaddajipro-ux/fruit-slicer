/**
 * renderer.js — all canvas 2D draw calls. Zero React.
 */

// ─── Background ────────────────────────────────────────────────────────────────

/**
 * Draws the game background.
 * If videoEl is provided and ready, renders the mirrored camera feed
 * with a dark overlay so fruits remain visible.
 * Falls back to the original dark grid when no camera is present.
 */
export function drawBackground(ctx, W, H, videoEl = null) {
  ctx.clearRect(0, 0, W, H);

  if (videoEl && videoEl.readyState >= 2) {
    // Mirror the video horizontally (so it acts like a mirror, not a window)
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(videoEl, 0, 0, W, H);
    ctx.restore();

    // Dark overlay to keep fruit colours punchy
    ctx.fillStyle = "rgba(0, 0, 10, 0.45)";
    ctx.fillRect(0, 0, W, H);
  } else {
    // Original dark background
    ctx.fillStyle = "#0a0a18";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,255,255,0.025)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 55) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 55) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
  }

  // Vignette — always
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, H * 0.8);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

// ─── Fruit ─────────────────────────────────────────────────────────────────────

export function drawFruit(ctx, fruit) {
  ctx.save();

  if (fruit.sliced && fruit.halves) {
    for (const h of fruit.halves) {
      if (h.alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha = h.alpha;
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);

      const sa = h.side === 1 ? 0 : Math.PI;
      const ea = h.side === 1 ? Math.PI : Math.PI * 2;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, fruit.r, sa, ea);
      ctx.closePath();
      ctx.fillStyle = fruit.color;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, fruit.r * 0.68, sa, ea);
      ctx.closePath();
      ctx.fillStyle = fruit.inner;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-fruit.r, 0);
      ctx.lineTo(fruit.r, 0);
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.restore();
    }
  } else if (!fruit.sliced) {
    ctx.translate(fruit.x, fruit.y);
    ctx.rotate(fruit.rot);

    ctx.shadowColor = fruit.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, fruit.r, 0, Math.PI * 2);
    ctx.fillStyle = fruit.color;
    ctx.fill();
    ctx.shadowBlur = 0;

    const g = ctx.createRadialGradient(-fruit.r * 0.3, -fruit.r * 0.3, 0, 0, 0, fruit.r);
    g.addColorStop(0, "rgba(255,255,255,0.36)");
    g.addColorStop(1, "rgba(0,0,0,0.15)");
    ctx.fillStyle = g;
    ctx.fill();

    ctx.font = `${fruit.r * 1.15}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fruit.emoji, 0, 2);
  }

  ctx.restore();
}

// ─── Particles ─────────────────────────────────────────────────────────────────

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ─── Blade trail ───────────────────────────────────────────────────────────────

export function drawTrail(ctx, trail) {
  if (trail.length < 2) return;
  const now = Date.now();
  for (let i = 1; i < trail.length; i++) {
    const p1 = trail[i - 1];
    const p2 = trail[i];
    const age = 1 - (now - p2.t) / 300;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = `rgba(255,200,60,${age * 0.9})`;
    ctx.lineWidth = age * 16 + 2;
    ctx.lineCap = "round";
    ctx.shadowColor = "#ff9900";
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

// ─── Fingertip / cursor glow ───────────────────────────────────────────────────

export function drawCursor(ctx, pointer) {
  if (!pointer) return;
  const gr = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 26);
  gr.addColorStop(0, "rgba(255,255,255,0.95)");
  gr.addColorStop(0.35, "rgba(255,160,30,0.6)");
  gr.addColorStop(1, "rgba(255,80,0,0)");
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 26, 0, Math.PI * 2);
  ctx.fill();

  // Extra ring to make the fingertip cursor obvious on camera feed
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 14, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,220,80,0.7)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ─── Score popups ──────────────────────────────────────────────────────────────

export function drawPopups(ctx, popups) {
  const now = Date.now();
  for (const p of popups) {
    const age = (now - p.t) / 1000;
    ctx.globalAlpha = 1 - age;
    ctx.font = `bold ${26 + p.pts * 0.6}px Impact, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = p.pts >= 20 ? "#ffe066" : "#fff";
    ctx.shadowColor = p.pts >= 20 ? "#ff9900" : "rgba(255,255,255,0.4)";
    ctx.shadowBlur = 10;
    ctx.fillText(`+${p.pts}`, p.x, p.y - age * 70);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

// ─── Danger flash ──────────────────────────────────────────────────────────────

export function drawDangerFlash(ctx, W, H, frame) {
  if (Math.sin(frame * 0.14) > 0.65) {
    ctx.fillStyle = "rgba(255,0,0,0.08)";
    ctx.fillRect(0, 0, W, H);
  }
}