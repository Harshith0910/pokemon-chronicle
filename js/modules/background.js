/* ============================================================================
   POKÉCHRONICLE v2 — DYNAMIC ANIME / COMIC SPARKLE BACKGROUND
   Vibrant flowing color ribbons, section-reactive palettes & shiny sparkles.
   ============================================================================ */
(function () {
  'use strict';

  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Vibrant anime-inspired palettes per section (warm, crisp, high-contrast with paper cards)
  const PALETTES = [
    { // 0: HOME — Electric Sky & Solar Pop
      bg: [255, 245, 214],
      orbs: [[255, 92, 118], [255, 214, 10], [0, 209, 255], [70, 145, 255], [255, 140, 200], [168, 235, 18]]
    },
    { // 1: CHRONICLE — Nostalgic Anime Sunset
      bg: [255, 239, 219],
      orbs: [[255, 128, 70], [255, 206, 62], [255, 78, 148], [64, 214, 224], [255, 180, 90], [165, 130, 255]]
    },
    { // 2: VAULT — Vivid Pop Manga
      bg: [242, 255, 232],
      orbs: [[168, 235, 18], [255, 45, 146], [0, 212, 255], [255, 216, 40], [140, 96, 255], [255, 115, 85]]
    },
    { // 3: POKÉDEX — Cosmic Holo Card
      bg: [236, 245, 255],
      orbs: [[0, 209, 255], [136, 86, 255], [255, 90, 180], [255, 214, 10], [60, 180, 255], [90, 245, 175]]
    }
  ];

  let W = 0, H = 0, dpr = 1;
  let activePal = 0;
  let curBg = [...PALETTES[0].bg];
  let curOrbs = PALETTES[0].orbs.map(c => [...c]);

  const mouse = { x: -1000, y: -1000, active: false, lx: -1000, ly: -1000 };
  const trailSparks = [];

  const ORB_SPECS = [
    { bx: 0.14, by: 0.22, r: 0.42, spx: 0.31, spy: 0.23, ph: 0.2, ax: 0.08, ay: 0.07, a: 0.30 },
    { bx: 0.85, by: 0.18, r: 0.40, spx: 0.24, spy: 0.33, ph: 1.8, ax: 0.09, ay: 0.08, a: 0.28 },
    { bx: 0.50, by: 0.55, r: 0.46, spx: 0.21, spy: 0.27, ph: 3.1, ax: 0.11, ay: 0.09, a: 0.24 },
    { bx: 0.18, by: 0.82, r: 0.41, spx: 0.28, spy: 0.22, ph: 4.5, ax: 0.09, ay: 0.07, a: 0.28 },
    { bx: 0.84, by: 0.78, r: 0.43, spx: 0.26, spy: 0.29, ph: 5.4, ax: 0.08, ay: 0.09, a: 0.27 },
    { bx: 0.52, by: 0.14, r: 0.34, spx: 0.35, spy: 0.20, ph: 2.3, ax: 0.12, ay: 0.06, a: 0.22 }
  ];

  const SPARK_COLORS = ['#FFFFFF', '#FFD60A', '#00D1FF', '#FF2E93', '#A8EB12', '#FF7B00'];
  const sparkles = Array.from({ length: 54 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.008,
    vy: -0.012 - Math.random() * 0.022,
    size: 3 + Math.random() * 9,
    rot: Math.random() * Math.PI,
    vrot: (Math.random() - 0.5) * 1.4,
    phase: Math.random() * Math.PI * 2,
    kind: i % 3 === 0 ? 'star' : (i % 5 === 0 ? 'diamond' : 'dot'),
    color: SPARK_COLORS[i % SPARK_COLORS.length]
  }));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function lerp(a, b, k) { return a + (b - a) * k; }

  function drawFourPointStar(x, y, r, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = r * 0.26;
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : inner;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPokeballWatermark(x, y, r, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#111116';
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(-r * 0.30, 0);
    ctx.moveTo(r * 0.30, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Expose palette updater to app.js scroll spy
  window.PC = window.PC || {};
  window.PC.setBackgroundTheme = function (idx) {
    if (idx >= 0 && idx < PALETTES.length) activePal = idx;
  };

  window.addEventListener('pointermove', e => {
    const dx = e.clientX - mouse.lx;
    const dy = e.clientY - mouse.ly;
    const spd = Math.hypot(dx, dy);
    mouse.lx = mouse.x = e.clientX;
    mouse.ly = mouse.y = e.clientY;
    mouse.active = true;
    if (!prefersReduced && spd > 18 && trailSparks.length < 38) {
      trailSparks.push({
        x: e.clientX + (Math.random() - 0.5) * 14,
        y: e.clientY + (Math.random() - 0.5) * 14,
        vx: dx * 0.05 + (Math.random() - 0.5) * 0.8,
        vy: dy * 0.05 - 0.5 - Math.random() * 0.8,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        life: 1,
        color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)]
      });
    }
  }, { passive: true });

  window.addEventListener('resize', resize);
  resize();

  let t = 0;
  let last = performance.now();
  let paused = false;

  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if (!paused) last = performance.now();
  });

  function frame(now) {
    requestAnimationFrame(frame);
    if (paused) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!prefersReduced) t += dt;

    const target = PALETTES[activePal];
    const smooth = Math.min(1, dt * 2.2);
    for (let c = 0; c < 3; c++) curBg[c] = lerp(curBg[c], target.bg[c], smooth);
    for (let i = 0; i < curOrbs.length; i++) {
      for (let c = 0; c < 3; c++) {
        curOrbs[i][c] = lerp(curOrbs[i][c], target.orbs[i][c], smooth);
      }
    }

    // Base vibrant comic paper fill
    ctx.fillStyle = `rgb(${Math.round(curBg[0])},${Math.round(curBg[1])},${Math.round(curBg[2])})`;
    ctx.fillRect(0, 0, W, H);

    const scrollRatio = window.scrollY / Math.max(1, document.body.scrollHeight - H);
    const maxDim = Math.max(W, H);

    // 1. Flowing luminous anime aura orbs
    for (let i = 0; i < ORB_SPECS.length; i++) {
      const o = ORB_SPECS[i];
      const ox = (o.bx + Math.sin(t * o.spx + o.ph) * o.ax) * W;
      const oy = (o.by + Math.cos(t * o.spy + o.ph) * o.ay + Math.sin(scrollRatio * Math.PI * 2 + i) * 0.04) * H;
      const rad = o.r * maxDim;
      const rgb = curOrbs[i];
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
      grad.addColorStop(0, `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${o.a})`);
      grad.addColorStop(0.55, `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${o.a * 0.35})`);
      grad.addColorStop(1, `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Sweeping translucent anime energy ribbon waves
    ctx.save();
    for (let w = 0; w < 2; w++) {
      const rgb = curOrbs[(w * 2) % curOrbs.length];
      ctx.beginPath();
      const baseY = H * (w === 0 ? 0.34 : 0.72);
      ctx.moveTo(-40, baseY);
      const steps = 12;
      for (let s = 0; s <= steps; s++) {
        const px = (s / steps) * (W + 80) - 40;
        const wave = Math.sin(s * 0.7 + t * (0.45 + w * 0.18) + w * 2.2) * (H * 0.07);
        ctx.lineTo(px, baseY + wave);
      }
      ctx.lineWidth = Math.max(26, H * 0.065);
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},0.095)`;
      ctx.stroke();
    }
    ctx.restore();

    // 3. Subtle rotating corner Poké Ball graphic watermarks
    drawPokeballWatermark(W * 0.08, H * 0.18, Math.min(W, H) * 0.22, t * 0.08 + scrollRatio * 1.4, 0.055);
    drawPokeballWatermark(W * 0.94, H * 0.84, Math.min(W, H) * 0.26, -t * 0.07 - scrollRatio * 1.2, 0.055);

    // 4. Floating shiny 4-point comic sparkles & drifting energy motes
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      if (!prefersReduced) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.vrot * dt;
        if (sp.y < -0.05) { sp.y = 1.05; sp.x = Math.random(); }
        if (sp.x < -0.05) sp.x = 1.05;
        if (sp.x > 1.05) sp.x = -0.05;
      }

      const sx = sp.x * W;
      const sy = sp.y * H;
      const twinkle = 0.36 + 0.64 * Math.abs(Math.sin(t * 2.0 + sp.phase));
      const sz = sp.size * (0.78 + 0.35 * twinkle);

      if (sp.kind === 'star') {
        drawFourPointStar(sx, sy, sz * 1.35, sp.rot, sp.color, 0.58 * twinkle);
      } else if (sp.kind === 'diamond') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4 + sp.rot * 0.4);
        ctx.globalAlpha = 0.42 * twinkle;
        ctx.fillStyle = sp.color;
        ctx.fillRect(-sz * 0.48, -sz * 0.48, sz * 0.96, sz * 0.96);
        ctx.restore();
      } else {
        ctx.globalAlpha = 0.48 * twinkle;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sx, sy, sz * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 5. Mouse sparkle trail stars
    for (let i = trailSparks.length - 1; i >= 0; i--) {
      const ts = trailSparks[i];
      ts.x += ts.vx;
      ts.y += ts.vy;
      ts.rot += 0.08;
      ts.life -= dt * 1.85;
      if (ts.life <= 0) {
        trailSparks.splice(i, 1);
        continue;
      }
      drawFourPointStar(ts.x, ts.y, ts.size * ts.life, ts.rot, ts.color, ts.life * 0.9);
    }
  }

  requestAnimationFrame(frame);
})();
