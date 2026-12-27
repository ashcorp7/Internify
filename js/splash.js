// Full-screen animated splash screen featuring the real Internify logo (matching SplashOverlay.kt)
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const decel = (t, p = 1.6) => 1 - Math.pow(1 - t, p);
const overshoot = (t, s = 1.35) => {
  const x = t - 1;
  return 1 + x * x * ((s + 1) * x + s);
};

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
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

const logoImg = new Image();
logoImg.src = "assets/icon.png";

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

  const t1 = setTimeout(() => tagline.classList.add("show"), 420);
  const t2 = setTimeout(() => footer.classList.add("show"), 580);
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

    const cx = W * 0.5;
    const cy = H * 0.43;
    const baseSize = Math.min(W, H) * 0.56;

    // Soft radial halo behind logo
    const haloA = decel(seg(progress, 0.05, 0.48)) * 0.30;
    if (haloA > 0) {
      const rg = ctx.createRadialGradient(cx, cy, baseSize * 0.15, cx, cy, baseSize * 0.98);
      rg.addColorStop(0, `rgba(140,226,255,${haloA})`);
      rg.addColorStop(1, "rgba(140,226,255,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, baseSize * 0.98, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expanding subtle pulse ring
    const pRing = seg(progress, 0.16, 0.78);
    if (pRing > 0 && pRing < 1) {
      const rr = baseSize * (0.50 + 0.36 * decel(pRing, 1.5));
      const ra = (1 - pRing) * 0.48;
      ctx.strokeStyle = `rgba(210,242,255,${ra})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Real Internify logo spring-in + rounded mask + shadow + glass border + shimmer glint
    const pLogo = seg(progress, 0.0, 0.42);
    const scale = 0.72 + 0.28 * overshoot(pLogo, 1.3);
    const alpha = Math.min(1, seg(progress, 0.0, 0.24) * 1.15);
    if (alpha > 0) {
      const sz = baseSize * scale;
      const x = cx - sz * 0.5;
      const y = cy - sz * 0.5;
      const rad = sz * 0.24;

      ctx.save();
      ctx.globalAlpha = alpha;
      // Drop shadow
      ctx.shadowColor = "rgba(4,16,44,0.48)";
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = "#1F2FA8";
      roundRectPath(ctx, x, y, sz, sz, rad);
      ctx.fill();
      ctx.restore();

      // Clipped logo image + shimmer sweep
      ctx.save();
      ctx.globalAlpha = alpha;
      roundRectPath(ctx, x, y, sz, sz, rad);
      ctx.clip();
      if (logoImg.complete && logoImg.naturalWidth > 0) {
        ctx.drawImage(logoImg, x, y, sz, sz);
      } else {
        const bg = ctx.createLinearGradient(x, y, x + sz, y + sz);
        bg.addColorStop(0, "#4B7CFE");
        bg.addColorStop(1, "#1F2FA8");
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, sz, sz);
      }

      // Diagonal light shimmer glint across the logo
      const pG = seg(progress, 0.38, 0.86);
      if (pG > 0.01 && pG < 0.99) {
        const gx = x - sz * 0.5 + sz * 2.0 * pG;
        const gl = ctx.createLinearGradient(gx - sz * 0.28, y, gx + sz * 0.28, y + sz);
        gl.addColorStop(0, "rgba(255,255,255,0)");
        gl.addColorStop(0.5, "rgba(255,255,255,0.42)");
        gl.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gl;
        ctx.fillRect(x, y, sz, sz);
      }
      ctx.restore();

      // Subtle glossy edge stroke
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "rgba(255,255,255,0.34)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, x + 1, y + 1, sz - 2, sz - 2, rad - 1);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp ECG pulse sweep underneath the logo
    const pEcg = decel(seg(progress, 0.28, 0.88), 1.15);
    if (pEcg > 0) {
      const ey = H * 0.87;
      const x0 = W * 0.16;
      const span = W * 0.68;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(220,245,255,0.88)";
      ctx.lineWidth = 3.2;
      drawPolyline(ctx, [
        [x0, ey],
        [x0 + span * 0.28, ey],
        [x0 + span * 0.34, ey - H * 0.045],
        [x0 + span * 0.40, ey + H * 0.025],
        [x0 + span * 0.45, ey - H * 0.10],
        [x0 + span * 0.51, ey + H * 0.07],
        [x0 + span * 0.56, ey],
        [x0 + span, ey]
      ], pEcg);
      ctx.restore();
    }

    if (progress < 1 && !dismissed) rafId = requestAnimationFrame(drawFrame);
  }

  rafId = requestAnimationFrame(drawFrame);
}
