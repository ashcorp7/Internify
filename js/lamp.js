// Interactive study desk lamp inspired by the login screen design (port of StudyLampView.kt)
const STARS = [
  [0.12, 0.14, 1.5], [0.28, 0.24, 1.1], [0.76, 0.16, 1.6], [0.86, 0.34, 1.1],
  [0.18, 0.68, 1.2], [0.82, 0.72, 1.3], [0.64, 0.09, 0.9], [0.36, 0.84, 1.1],
  [0.08, 0.42, 1.0], [0.91, 0.54, 1.2], [0.50, 0.20, 0.8], [0.24, 0.52, 0.9]
];

export function mountStudyLamp(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  let lampOn = true;
  let glow = 0.08;
  let targetGlow = 1;
  let rafId = 0;

  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width));
    const h = Math.max(160, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const beamToRight = window.matchMedia("(min-width: 760px), (orientation: landscape) and (min-width: 620px)").matches;
    const unit = Math.min(w, h);
    const baseCx = beamToRight ? w * 0.42 : w * 0.50;
    const baseY = beamToRight ? h * 0.82 : h * 0.88;
    const sc = beamToRight ? unit * 0.0037 : unit * 0.0044;
    const s = (v) => v * sc;
    const domeCx = baseCx + s(18);
    const domeCy = baseY - s(132);

    // Ambient specks
    STARS.forEach(([sx, sy, sr], idx) => {
      ctx.fillStyle = `rgba(180,240,250,${0.25 + (idx % 3) * 0.14})`;
      ctx.beginPath();
      ctx.arc(w * sx, h * sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });

    // Volumetric cyan light beam
    if (glow > 0.05) {
      ctx.beginPath();
      if (beamToRight) {
        ctx.moveTo(domeCx - s(24), domeCy + s(16));
        ctx.lineTo(domeCx + s(42), domeCy + s(2));
        ctx.lineTo(w * 1.06, baseY + s(44));
        ctx.lineTo(w * 0.62, baseY + s(76));
      } else {
        ctx.moveTo(domeCx - s(36), domeCy + s(14));
        ctx.lineTo(domeCx + s(36), domeCy + s(14));
        ctx.lineTo(domeCx + s(155), h * 1.05);
        ctx.lineTo(domeCx - s(155), h * 1.05);
      }
      ctx.closePath();
      const lg = ctx.createLinearGradient(
        domeCx, domeCy + s(10),
        beamToRight ? w : domeCx, beamToRight ? baseY + s(10) : h
      );
      lg.addColorStop(0, `rgba(26,224,245,${0.34 * glow})`);
      lg.addColorStop(1, "rgba(26,224,245,0)");
      ctx.fillStyle = lg;
      ctx.fill();

      const rg = ctx.createRadialGradient(domeCx + s(6), domeCy + s(4), 4, domeCx + s(6), domeCy + s(4), s(82));
      rg.addColorStop(0, `rgba(22,224,245,${0.44 * glow})`);
      rg.addColorStop(1, "rgba(22,224,245,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(domeCx + s(6), domeCy + s(4), s(82), 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow & Base
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.beginPath();
    ctx.ellipse(baseCx, baseY + s(3), s(52), s(9), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#18222b";
    ctx.strokeStyle = "#354856";
    ctx.lineWidth = s(2.2);
    ctx.beginPath();
    ctx.ellipse(baseCx, baseY, s(40), s(7.5), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Articulated arm
    const jmx = baseCx - s(24), jmy = baseY - s(72);
    const jtx = domeCx - s(10), jty = domeCy - s(24);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1b252f";
    ctx.lineWidth = s(8.5);
    ctx.beginPath(); ctx.moveTo(baseCx, baseY - s(2)); ctx.lineTo(jmx, jmy); ctx.lineTo(jtx, jty); ctx.stroke();

    ctx.strokeStyle = "#4b6375";
    ctx.lineWidth = s(1.8);
    ctx.beginPath(); ctx.moveTo(baseCx - s(2), baseY - s(4)); ctx.lineTo(jmx - s(2), jmy); ctx.lineTo(jtx - s(2), jty); ctx.stroke();

    // Brass joints
    [[baseCx, baseY - s(2), s(8.5)], [jmx, jmy, s(8.5)], [jtx, jty, s(6.5)]].forEach(([jx, jy, jr]) => {
      ctx.fillStyle = "#f5a623";
      ctx.beginPath(); ctx.arc(jx, jy, jr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath(); ctx.arc(jx - jr * 0.28, jy - jr * 0.28, jr * 0.3, 0, Math.PI * 2); ctx.fill();
    });

    // Pull cord
    const cordX = domeCx + s(12);
    ctx.strokeStyle = glow > 0.2 ? "#5af0ff" : "#4d6575";
    ctx.lineWidth = s(2.4);
    ctx.beginPath(); ctx.moveTo(cordX, domeCy + s(12)); ctx.lineTo(cordX, domeCy + s(62)); ctx.stroke();
    ctx.fillStyle = "#f5b041";
    ctx.beginPath(); ctx.arc(cordX, domeCy + s(65), s(5.2), 0, Math.PI * 2); ctx.fill();

    // Dome rotated slightly toward card in landscape
    ctx.save();
    ctx.translate(domeCx, domeCy);
    if (beamToRight) ctx.rotate(-0.28);

    if (glow > 0.1) {
      const ig = ctx.createRadialGradient(0, s(12), 2, 0, s(12), s(38));
      ig.addColorStop(0, `rgba(210,255,255,${glow})`);
      ig.addColorStop(1, `rgba(0,198,224,${0.8 * glow})`);
      ctx.fillStyle = ig;
    } else {
      ctx.fillStyle = "#1d2c36";
    }
    ctx.beginPath();
    ctx.ellipse(0, s(14), s(38), s(12), 0, 0, Math.PI * 2);
    ctx.fill();

    if (glow > 0.15) {
      ctx.fillStyle = `rgba(235,255,255,${0.95 * glow})`;
      ctx.beginPath(); ctx.arc(0, s(10), s(10), 0, Math.PI * 2); ctx.fill();
    }

    const dg = ctx.createLinearGradient(-s(30), -s(24), s(30), s(16));
    dg.addColorStop(0, "#384b59");
    dg.addColorStop(0.55, "#141c24");
    dg.addColorStop(1, "#0b1117");
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(-s(38), s(14));
    ctx.bezierCurveTo(-s(34), -s(38), s(34), -s(38), s(38), s(14));
    ctx.quadraticCurveTo(0, s(2), -s(38), s(14));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = glow > 0.2 ? `rgba(110,240,255,${0.75 * glow})` : "#3c5262";
    ctx.lineWidth = s(2.0);
    ctx.beginPath();
    ctx.ellipse(0, s(14), s(38), s(10), 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function step() {
    const diff = targetGlow - glow;
    if (Math.abs(diff) > 0.006) {
      glow += diff * 0.16;
      draw();
      rafId = requestAnimationFrame(step);
    } else {
      glow = targetGlow;
      draw();
    }
  }

  const onClick = () => {
    lampOn = !lampOn;
    targetGlow = lampOn ? 1 : 0.08;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(step);
  };
  const onResize = () => draw();

  canvas.addEventListener("click", onClick);
  window.addEventListener("resize", onResize);
  rafId = requestAnimationFrame(step);

  return () => {
    cancelAnimationFrame(rafId);
    canvas.removeEventListener("click", onClick);
    window.removeEventListener("resize", onResize);
  };
}
