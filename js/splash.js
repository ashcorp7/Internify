// Full-screen animated splash screen matching SplashOverlay.kt
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const decel = (t, p = 1.4) => 1 - Math.pow(1 - t, p);

function drawPartialLine(ctx, x1, y1, x2, y2, p) {
  if (p <= 0) return;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p);
  ctx.stroke();
}

function drawPolyline(ctx, pts, p) {
  if (p <= 0) return;
  let total = 0;
  const lens = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lens.push(l);
    total += l;
  }
  let target = total * p;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < lens.length && target > 0; i++) {
    if (target >= lens[i]) {
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      target -= lens[i];
    } else {
      const f = target / lens[i];
      ctx.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f);
      break;
    }
  }
  ctx.stroke();
}

export function playSplash(onDone) {
  const overlay = document.getElementById("splash-overlay");
  const canvas = document.getElementById("splash-canvas");
  const tagline = document.getElementById("splash-tagline");
  const footer = document.getElementById("splash-footer");
  if (!overlay || !canvas) { onDone?.(); return; }

  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  let rafId = 0;
  let dismissed = false;

  overlay.classList.remove("hidden", "exit");
  tagline.classList.remove("show");
  footer.classList.remove("show");

  const start = performance.now();
  const duration = 1450;

  const t1 = setTimeout(() => tagline.classList.add("show"), 460);
  const t2 = setTimeout(() => footer.classList.add("show"), 620);
  const t3 = setTimeout(() => dismiss(), 2000);

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
    overlay.classList.add("exit");
    setTimeout(() => {
      overlay.classList.add("hidden");
      overlay.classList.remove("exit");
      onDone?.();
    }, 340);
  }

  overlay.onclick = dismiss;

  function drawFrame(now) {
    const progress = Math.min(1, (now - start) / duration);
    ctx.clearRect(0, 0, W, H);
    const strokeW = Math.min(W, H) * 0.115;
    const cx = W * 0.45;
    const topY = H * 0.14;
    const botY = H * 0.68;
    const halfSpan = W * 0.20;

    // Halo glow
    const haloA = seg(progress, 0.1, 0.55) * 0.18;
    if (haloA > 0) {
      const rg = ctx.createRadialGradient(cx + W * 0.04, (topY + botY) * 0.5, 4, cx + W * 0.04, (topY + botY) * 0.5, W * 0.46);
      rg.addColorStop(0, `rgba(190,236,255,${haloA})`);
      rg.addColorStop(1, "rgba(190,236,255,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx + W * 0.04, (topY + botY) * 0.5, W * 0.46, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Left glossy arm
    const pL = decel(seg(progress, 0, 0.36), 1.5);
    if (pL > 0) {
      const lg = ctx.createLinearGradient(cx - halfSpan, botY, cx, topY);
      lg.addColorStop(0, "rgba(255,255,255,0.68)");
      lg.addColorStop(1, "rgba(255,255,255,1)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = strokeW;
      drawPartialLine(ctx, cx - halfSpan, botY, cx, topY, pL);
    }

    // Right arm
    const pR = decel(seg(progress, 0.10, 0.46), 1.4);
    if (pR > 0) {
      const lg = ctx.createLinearGradient(cx, topY, cx + halfSpan, botY);
      lg.addColorStop(0, "rgba(255,255,255,1)");
      lg.addColorStop(1, "rgba(230,246,255,0.92)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = strokeW;
      drawPartialLine(ctx, cx, topY, cx + halfSpan, botY, pR);
    }

    // Vertical "I" bar
    const pB = decel(seg(progress, 0.22, 0.58), 1.4);
    if (pB > 0) {
      const bx = cx + halfSpan + W * 0.12;
      const lg = ctx.createLinearGradient(bx, topY, bx, botY);
      lg.addColorStop(0, "rgba(255,255,255,1)");
      lg.addColorStop(1, "rgba(224,244,255,0.75)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = strokeW * 0.92;
      drawPartialLine(ctx, bx, topY + H * 0.04, bx, botY, pB);
    }

    // Stethoscope loop + chest piece
    const pLoop = decel(seg(progress, 0.34, 0.68), 1.2);
    if (pLoop > 0) {
      const lx = cx + halfSpan;
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const x = Math.pow(1 - u, 3) * lx + 3 * Math.pow(1 - u, 2) * u * (lx + W * 0.01) + 3 * (1 - u) * u * u * (lx + W * 0.11) + u * u * u * (lx + W * 0.11);
        const y = Math.pow(1 - u, 3) * botY + 3 * Math.pow(1 - u, 2) * u * (botY + H * 0.16) + 3 * (1 - u) * u * u * (botY + H * 0.16) + u * u * u * (botY - H * 0.02);
        pts.push([x, y]);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = strokeW * 0.26;
      drawPolyline(ctx, pts, pLoop);
    }

    const pDot = seg(progress, 0.50, 0.78);
    if (pDot > 0) {
      const dx = cx + halfSpan + W * 0.11;
      const dy = botY - H * 0.03;
      const r = Math.max(3, strokeW * 0.52 * decel(pDot, 2));
      ctx.strokeStyle = `rgba(255,255,255,${pDot})`;
      ctx.lineWidth = strokeW * 0.20;
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${pDot})`;
      ctx.beginPath(); ctx.arc(dx, dy, r * 0.38, 0, Math.PI * 2); ctx.fill();
    }

    // ECG pulse sweep
    const pEcg = decel(seg(progress, 0.36, 0.90), 1.1);
    if (pEcg > 0) {
      const ey = H * 0.89;
      const x0 = W * 0.14;
      const span = W * 0.72;
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = strokeW * 0.16;
      drawPolyline(ctx, [
        [x0, ey],
        [x0 + span * 0.28, ey],
        [x0 + span * 0.34, ey - H * 0.05],
        [x0 + span * 0.40, ey + H * 0.03],
        [x0 + span * 0.45, ey - H * 0.12],
        [x0 + span * 0.51, ey + H * 0.08],
        [x0 + span * 0.56, ey],
        [x0 + span, ey]
      ], pEcg);
    }

    // Shimmer glint
    const pG = seg(progress, 0.58, 0.98);
    if (pG > 0.01 && pG < 0.99) {
      const gx = -W * 0.3 + W * 1.6 * pG;
      const gl = ctx.createLinearGradient(gx - W * 0.18, 0, gx + W * 0.18, H * 0.75);
      gl.addColorStop(0, "rgba(255,255,255,0)");
      gl.addColorStop(0.5, "rgba(255,255,255,0.48)");
      gl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = gl;
      ctx.lineWidth = strokeW * 0.5;
      drawPartialLine(ctx, gx - W * 0.08, H * 0.05, gx + W * 0.08, H * 0.72, 1);
    }

    if (progress < 1 && !dismissed) rafId = requestAnimationFrame(drawFrame);
  }

  rafId = requestAnimationFrame(drawFrame);
}
