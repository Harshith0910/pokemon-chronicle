/* ============================================================================
   POKÉCHRONICLE v2 — 60,000-PARTICLE 3D WEBGL2 TRANSFORM FEEDBACK POKÉ BALL
   Inspired by igloo.inc: dense solid volumetric sculpture at rest that peels
   into silky curl-noise fluid ribbons on mouse sweep, with additive bloom,
   floating pedestal rings, 5 authentic skins, density toggle (30K/60K/90K),
   click shockwave bursts, orbit mode, and automatic WebGL1 trail fallback.
   ============================================================================ */
(function () {
  'use strict';

  const frame = document.getElementById('ballFrame');
  const canvas = document.getElementById('pokeballCanvas');
  if (!frame || !canvas) return;

  const hudCount = document.getElementById('hudParticles');
  const hudFps = document.getElementById('hudFps');
  const hudEngine = document.getElementById('hudEngine');
  const skinBtns = document.querySelectorAll('.skin-btn[data-skin]');
  const densityBtns = document.querySelectorAll('[data-density]');
  const modeBtn = document.getElementById('ballModeBtn');
  const spinBtn = document.getElementById('ballSpinBtn');
  const burstBtn = document.getElementById('ballBurstBtn');

  const SKIN_INDEX = { poke: 0, great: 1, ultra: 2, master: 3, premier: 4 };
  const POP_WORDS = ['BAM!', 'SNAP!', 'POW!', 'ZAP!', 'CRACK!', 'BOOM!', 'WHOOSH!'];

  let currentSkin = 0;
  let prevSkin = 0;
  let skinBlend = 1.0;
  let particleCount = 60000;
  let orbitMode = false;
  let autoSpin = true;
  let lastPop = 0;

  function spawnPop(x, y) {
    const now = performance.now();
    if (now - lastPop < 360) return;
    lastPop = now;
    const el = document.createElement('div');
    el.className = 'comic-pop';
    el.textContent = POP_WORDS[Math.floor(Math.random() * POP_WORDS.length)];
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    frame.appendChild(el);
    setTimeout(() => el.remove(), 680);
  }

  /* --------------------------------------------------------------------------
     MATRIX HELPERS (Column-major 4x4 & 3x3 for WebGL)
  -------------------------------------------------------------------------- */
  function mat3FromEuler(pitch, yaw) {
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    // R = Rx(pitch) * Ry(yaw)
    return new Float32Array([
      cy,      sx * sy,   cx * sy,
      0,       cx,       -sx,
     -sy,      sx * cy,   cx * cy
    ]);
  }

  function perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad * 0.5);
    const nf = 1.0 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0
    ]);
  }

  function lookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }

  function mulMat4(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  /* --------------------------------------------------------------------------
     MULTI-LAYER 3D POKÉ BALL POINT CLOUD GENERATOR
     Regions:
       0 = Top Hemisphere Shell      4 = Center Glowing Button Dome
       1 = Bottom Hemisphere Shell   5 = Inner Crackling Energy Core
       2 = Equatorial / Bezel Groove 6 = Ambient Orbital Stardust
       3 = Button Chrome Collar      7 = Pedestal Hologram Ring Base
  -------------------------------------------------------------------------- */
  function generateGeometry(count) {
    const homePos = new Float32Array(count * 3);
    const homeNorm = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4);
    const initPos = new Float32Array(count * 3);
    const initVel = new Float32Array(count * 4);

    const nShell = Math.floor(count * 0.70);
    const nDetail = Math.floor(count * 0.08);
    const nCore = Math.floor(count * 0.09);
    const nDust = Math.floor(count * 0.07);
    const nPedestal = count - nShell - nDetail - nCore - nDust;

    const golden = Math.PI * (3 - Math.sqrt(5));
    let ptr = 0;

    function writeP(x, y, z, nx, ny, nz, region) {
      if (ptr >= count) return;
      const i3 = ptr * 3;
      const i4 = ptr * 4;
      homePos[i3] = x; homePos[i3 + 1] = y; homePos[i3 + 2] = z;
      homeNorm[i3] = nx; homeNorm[i3 + 1] = ny; homeNorm[i3 + 2] = nz;
      meta[i4] = region;
      meta[i4 + 1] = Math.random();
      meta[i4 + 2] = Math.random();
      meta[i4 + 3] = Math.random();

      initPos[i3] = x * 1.15 + (Math.random() - 0.5) * 0.14;
      initPos[i3 + 1] = y * 1.15 + (Math.random() - 0.5) * 0.14;
      initPos[i3 + 2] = z * 1.15 + (Math.random() - 0.5) * 0.14;
      initVel[i4] = 0; initVel[i4 + 1] = 0; initVel[i4 + 2] = 0; initVel[i4 + 3] = 0.25;
      ptr++;
    }

    // 1. High-density spherical shell (organic micro-jitter for frosted bead look)
    for (let i = 0; i < nShell; i++) {
      const yBase = 1 - (i / Math.max(1, nShell - 1)) * 2;
      const rSlice = Math.sqrt(Math.max(0, 1 - yBase * yBase));
      const theta = golden * i + (Math.random() - 0.5) * 0.015;
      const nx = Math.cos(theta) * rSlice;
      const ny = yBase;
      const nz = Math.sin(theta) * rSlice;

      const frontDist = nz > 0 ? Math.hypot(nx, ny) : 9.0;
      const grain = (Math.random() - 0.5) * 0.012;
      let r = 1.0 + grain;
      let reg = ny >= 0 ? 0.0 : 1.0;

      if (frontDist < 0.145) {
        r = 1.055 + Math.cos((frontDist / 0.145) * Math.PI * 0.5) * 0.032;
        reg = 4.0;
      } else if (frontDist < 0.178) {
        r = 1.022 + grain * 0.5;
        reg = 3.0;
      } else if (frontDist < 0.255) {
        r = 0.942 + grain * 0.5;
        reg = 2.0;
      } else if (Math.abs(ny) < 0.088) {
        r = 0.940 + grain * 0.5;
        reg = 2.0;
      }
      writeP(nx * r, ny * r, nz * r, nx, ny, nz, reg);
    }

    // 2. Extra razor-sharp detail ring around button dome, chrome collar & seam lips
    for (let i = 0; i < nDetail; i++) {
      const t = i / nDetail;
      if (t < 0.42) {
        const ang = Math.random() * Math.PI * 2;
        const ringR = (t < 0.20)
          ? (0.142 + Math.random() * 0.036)
          : (0.178 + Math.random() * 0.072);
        const nx = Math.cos(ang) * ringR;
        const ny = Math.sin(ang) * ringR;
        const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
        const r = t < 0.20 ? 1.026 : 0.946;
        writeP(nx * r, ny * r, nz * r, nx, ny, nz, t < 0.20 ? 3.0 : 2.0);
      } else if (t < 0.62) {
        const ang = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * 0.142;
        const nx = Math.cos(ang) * rr;
        const ny = Math.sin(ang) * rr;
        const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
        const r = 1.06 + Math.cos((rr / 0.142) * Math.PI * 0.5) * 0.036;
        writeP(nx * r, ny * r, nz * r, nx, ny, nz, 4.0);
      } else {
        const ang = Math.random() * Math.PI * 2;
        const ny = (Math.random() < 0.5 ? 1 : -1) * (0.088 + (Math.random() - 0.5) * 0.018);
        const rad = Math.sqrt(Math.max(0.01, 1 - ny * ny));
        const nx = Math.cos(ang) * rad;
        const nz = Math.sin(ang) * rad;
        if (nz > 0 && Math.hypot(nx, ny) < 0.255) {
          writeP(nx * 0.945, ny * 0.945, nz * 0.945, nx, ny, nz, 2.0);
        } else {
          writeP(nx * 0.996, ny * 0.996, nz * 0.996, nx, ny, nz, ny >= 0 ? 0.0 : 1.0);
        }
      }
    }

    // 3. Inner crackling energy core (visible peeking through seam & when shell peels!)
    for (let i = 0; i < nCore; i++) {
      const yBase = 1 - (i / Math.max(1, nCore - 1)) * 2;
      const rSlice = Math.sqrt(Math.max(0, 1 - yBase * yBase));
      const theta = golden * i * 1.13;
      const nx = Math.cos(theta) * rSlice;
      const ny = yBase;
      const nz = Math.sin(theta) * rSlice;
      const r = i % 5 === 0 ? (0.86 + Math.random() * 0.05) : (0.52 + Math.random() * 0.22);
      if (i % 5 === 0) {
        const ang = Math.random() * Math.PI * 2;
        writeP(Math.cos(ang) * 0.90, (Math.random() - 0.5) * 0.09, Math.sin(ang) * 0.90, Math.cos(ang), 0, Math.sin(ang), 5.0);
      } else {
        writeP(nx * r, ny * r, nz * r, nx, ny, nz, 5.0);
      }
    }

    // 4. Ambient orbital stardust / frost motes surrounding the ball
    for (let i = 0; i < nDust; i++) {
      const u = Math.random() * 2 - 1;
      const ang = Math.random() * Math.PI * 2;
      const sr = Math.sqrt(Math.max(0, 1 - u * u));
      const nx = Math.cos(ang) * sr;
      const ny = u;
      const nz = Math.sin(ang) * sr;
      const r = 1.28 + Math.pow(Math.max(1e-4, Math.random()), 0.72) * 1.25;
      writeP(nx * r, ny * r, nz * r, nx, ny, nz, 6.0);
    }

    // 5. Floating holographic circular pedestal turntable base below the Poké Ball
    for (let i = 0; i < nPedestal; i++) {
      const ang = Math.random() * Math.PI * 2;
      const pick = Math.random();
      let rr;
      if (pick < 0.34) rr = 0.62 + (Math.random() - 0.5) * 0.025;
      else if (pick < 0.70) rr = 1.06 + (Math.random() - 0.5) * 0.032;
      else if (pick < 0.90) rr = 1.48 + (Math.random() - 0.5) * 0.028;
      else rr = 0.35 + Math.random() * 1.15;
      const x = Math.cos(ang) * rr;
      const z = Math.sin(ang) * rr;
      const y = -1.24 + (Math.random() - 0.5) * 0.015;
      writeP(x, y, z, 0, 1, 0, 7.0);
    }

    return { homePos, homeNorm, meta, initPos, initVel };
  }

  /* --------------------------------------------------------------------------
     SHARED GLSL SKIN PALETTE + LIGHTING FUNCTION
  -------------------------------------------------------------------------- */
  const GLSL_SKIN_COLOR = `
    float sdSeg(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
      return length(pa - ba * h);
    }

    vec3 skinAccent(float skin) {
      if (skin < 0.5) return vec3(0.42, 0.85, 1.0);   // Poké: icy cyan glow
      if (skin < 1.5) return vec3(0.08, 0.86, 1.0);   // Great: electric aqua
      if (skin < 2.5) return vec3(1.0,  0.84, 0.14);  // Ultra: gleaming gold
      if (skin < 3.5) return vec3(1.0,  0.22, 0.66);  // Master: neon magenta
      return vec3(1.0, 0.32, 0.42);                   // Premier: crisp crimson
    }

    vec3 baseColorForSkin(vec3 n, float reg, float skin, float seed) {
      float grain = 0.93 + seed * 0.14;
      vec3 pearl = vec3(0.92, 0.94, 0.98) * grain;
      vec3 darkBand = vec3(0.11, 0.12, 0.17) * grain;

      if (reg > 6.5) {
        return mix(vec3(0.58, 0.84, 1.0), skinAccent(skin), 0.42);
      }
      if (reg > 5.5) {
        return mix(vec3(0.86, 0.94, 1.0), skinAccent(skin), 0.52);
      }
      if (reg > 4.5) {
        return mix(vec3(1.0, 0.95, 0.88), skinAccent(skin), 0.72);
      }
      if (reg > 3.5) {
        return vec3(0.98, 0.99, 1.0);
      }
      if (reg > 2.5) {
        if (skin > 3.5) return vec3(0.94, 0.18, 0.30); // Premier crimson collar
        return vec3(0.76, 0.82, 0.92) * grain;
      }
      if (reg > 1.5) {
        if (skin > 3.5) return vec3(0.92, 0.14, 0.25) * grain; // Premier crimson seam
        return darkBand;
      }
      if (reg > 0.5) {
        return pearl;
      }

      // Top Hemisphere Designs (reg == 0)
      if (skin < 0.5) {
        // Poké Ball
        return vec3(0.94, 0.13, 0.24) * grain;
      }
      if (skin < 1.5) {
        // Great Ball — Cobalt blue with twin tilted crimson stripes
        float stripe = abs(abs(n.x) - (0.48 - (n.y - 0.18) * 0.18));
        if (stripe < 0.115 && n.y > 0.15 && n.y < 0.76 && abs(n.z) > 0.08) {
          return vec3(0.96, 0.16, 0.26) * grain;
        }
        return vec3(0.06, 0.44, 0.98) * grain;
      }
      if (skin < 2.5) {
        // Ultra Ball — Obsidian slate with gleaming gold arches
        float arch = abs(abs(n.x) - 0.42);
        bool sideStripe = arch < 0.095 && n.y > 0.11;
        bool frontBar = n.z > 0.16 && n.y > 0.62 && n.y < 0.78 && abs(n.x) < 0.48;
        if (sideStripe || frontBar) {
          return vec3(1.0, 0.82, 0.08) * grain;
        }
        return vec3(0.14, 0.16, 0.23) * grain;
      }
      if (skin < 3.5) {
        // Master Ball — Royal violet, magenta side domes, crisp white 'M'
        float domeL = distance(n, normalize(vec3(-0.56, 0.50, 0.64)));
        float domeR = distance(n, normalize(vec3( 0.56, 0.50, 0.64)));
        float domeBL = distance(n, normalize(vec3(-0.56, 0.50, -0.64)));
        float domeBR = distance(n, normalize(vec3( 0.56, 0.50, -0.64)));
        if (min(min(domeL, domeR), min(domeBL, domeBR)) < 0.30 && n.y > 0.20) {
          return vec3(1.0, 0.12, 0.58) * grain;
        }
        if (n.z > 0.36 && abs(n.x) < 0.32 && n.y > 0.26 && n.y < 0.72) {
          vec2 p = vec2(n.x, n.y);
          float dM = min(
            min(sdSeg(p, vec2(-0.18, 0.31), vec2(-0.18, 0.63)),
                sdSeg(p, vec2( 0.18, 0.31), vec2( 0.18, 0.63))),
            min(sdSeg(p, vec2(-0.18, 0.62), vec2( 0.00, 0.42)),
                sdSeg(p, vec2( 0.18, 0.62), vec2( 0.00, 0.42)))
          );
          if (dM < 0.036) return vec3(0.99, 0.99, 1.0);
        }
        return vec3(0.49, 0.18, 0.80) * grain;
      }
      // Premier Ball — Clean pearl top with vivid crimson accent ring already on seam
      return vec3(0.96, 0.97, 1.0) * grain;
    }
  `;

  /* --------------------------------------------------------------------------
     SHARED INTERACTION STATE
  -------------------------------------------------------------------------- */
  const state = {
    W: 1, H: 1, dpr: 1,
    yaw: 0.22, pitch: 0.16,
    yawVel: 0, pitchVel: 0,
    tiltX: 0, tiltY: 0,
    pointerActive: false,
    pointerDown: false,
    pointerShift: false,
    rightDown: false,
    lastPx: 0, lastPy: 0,
    ndcX: 0, ndcY: 0,
    downX: 0, downY: 0,
    dragDist: 0,
    cursorWorld: [99, 99, 99],
    cursorPrev: [99, 99, 99],
    cursorVel: [0, 0, 0],
    burstOrigin: [0, 0, 0],
    burstStrength: 0,
    pulseWave: 0,
    lastTime: performance.now(),
    elapsed: 0,
    visible: true,
    fpsFrames: 0,
    fpsTimer: 0
  };

  function screenToBallWorld(px, py) {
    const nx = (px / Math.max(1, state.W)) * 2 - 1;
    const ny = -(py / Math.max(1, state.H)) * 2 + 1;
    const aspect = state.W / Math.max(1, state.H);
    const fov = (38 * Math.PI) / 180;
    const tanH = Math.tan(fov * 0.5);
    const camPos = [0, 0.18, 4.45];
    const target = [0, -0.10, 0];

    // Forward/Right/Up basis
    let fx = target[0] - camPos[0], fy = target[1] - camPos[1], fz = target[2] - camPos[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    const rx = 1, ry = 0, rz = 0; // camera has zero roll
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;

    let dx = fx + rx * nx * tanH * aspect + ux * ny * tanH;
    let dy = fy + ry * nx * tanH * aspect + uy * ny * tanH;
    let dz = fz + rz * nx * tanH * aspect + uz * ny * tanH;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;

    // Intersect sphere radius 1.03 for ultra-tactile front-shell peeling
    const R = 1.03;
    const b = camPos[0] * dx + camPos[1] * dy + camPos[2] * dz;
    const c = camPos[0] * camPos[0] + camPos[1] * camPos[1] + camPos[2] * camPos[2] - R * R;
    const disc = b * b - c;
    let t;
    if (disc >= 0) {
      t = -b - Math.sqrt(disc);
    } else {
      t = -camPos[2] / (Math.abs(dz) > 1e-4 ? dz : -1);
    }
    return [camPos[0] + dx * t, camPos[1] + dy * t, camPos[2] + dz * t];
  }

  function triggerBurst(ox, oy, oz, strength, px, py) {
    state.burstOrigin = [ox, oy, oz];
    state.burstStrength = strength;
    if (px !== undefined && py !== undefined) spawnPop(px, py);
  }

  /* --------------------------------------------------------------------------
     POINTER & CONTROLS WIRING
  -------------------------------------------------------------------------- */
  function attachControls(rebuildFn) {
    frame.addEventListener('contextmenu', e => e.preventDefault());

    frame.addEventListener('pointerenter', e => {
      const rect = frame.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      state.pointerActive = true;
      state.lastPx = px; state.lastPy = py;
      const w = screenToBallWorld(px, py);
      state.cursorWorld = w;
      state.cursorPrev = [...w];
      state.cursorVel = [0, 0, 0];
    });

    frame.addEventListener('pointermove', e => {
      const rect = frame.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      state.ndcX = (px / Math.max(1, state.W)) * 2 - 1;
      state.ndcY = (py / Math.max(1, state.H)) * 2 - 1;
      state.pointerShift = e.shiftKey;

      const dpx = px - state.lastPx, dpy = py - state.lastPy;
      state.lastPx = px; state.lastPy = py;

      if (state.rightDown || ((orbitMode || state.pointerShift) && state.pointerDown)) {
        state.yaw += dpx * 0.0085;
        state.pitch = Math.max(-1.05, Math.min(1.05, state.pitch + dpy * 0.0075));
        state.yawVel = dpx * 0.004;
        state.pitchVel = dpy * 0.003;
        state.dragDist += Math.hypot(dpx, dpy);
        state.pointerActive = false;
        return;
      }

      if (state.pointerDown) state.dragDist += Math.hypot(dpx, dpy);

      const w = screenToBallWorld(px, py);
      if (!state.pointerActive) {
        state.cursorPrev = [...w];
        state.pointerActive = true;
      } else {
        const vx = Math.max(-10, Math.min(10, (w[0] - state.cursorWorld[0]) * 38));
        const vy = Math.max(-10, Math.min(10, (w[1] - state.cursorWorld[1]) * 38));
        const vz = Math.max(-10, Math.min(10, (w[2] - state.cursorWorld[2]) * 38));
        state.cursorVel[0] = state.cursorVel[0] * 0.45 + vx * 0.55;
        state.cursorVel[1] = state.cursorVel[1] * 0.45 + vy * 0.55;
        state.cursorVel[2] = state.cursorVel[2] * 0.45 + vz * 0.55;
      }
      state.cursorPrev = [...state.cursorWorld];
      state.cursorWorld = w;

      if (Math.hypot(dpx, dpy) > 42 && Math.hypot(w[0], w[1]) < 1.1) {
        spawnPop(px, py);
      }
    });

    frame.addEventListener('pointerdown', e => {
      const rect = frame.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      state.lastPx = px; state.lastPy = py;
      state.downX = px; state.downY = py;
      state.dragDist = 0;
      state.pointerShift = e.shiftKey;
      if (e.button === 2) {
        state.rightDown = true;
      } else {
        state.pointerDown = true;
        const w = screenToBallWorld(px, py);
        state.cursorWorld = w;
        state.cursorPrev = [...w];
        if (!orbitMode && !e.shiftKey) {
          triggerBurst(w[0], w[1], w[2], 1.15, px, py);
        }
      }
      try { frame.setPointerCapture(e.pointerId); } catch (_) {}
    });

    const releasePointer = () => {
      state.pointerDown = false;
      state.rightDown = false;
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    frame.addEventListener('pointerleave', () => {
      if (!state.pointerDown && !state.rightDown) {
        state.pointerActive = false;
      }
    });

    // Skin switching with radial morph shockwave
    skinBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = SKIN_INDEX[btn.dataset.skin] ?? 0;
        if (idx === currentSkin) {
          state.pulseWave = 0.001;
          triggerBurst(0, 0, 0.9, 1.0, state.W * 0.5, state.H * 0.45);
          return;
        }
        skinBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        prevSkin = currentSkin;
        currentSkin = idx;
        skinBlend = 0.0;
        state.pulseWave = 0.001;
        triggerBurst(0, 0, 0.4, 0.95);
      });
    });

    // Density toggle (30K / 60K / 90K)
    densityBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.density);
        if (!target || target === particleCount) return;
        densityBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        particleCount = target;
        if (hudCount) hudCount.textContent = `${(target / 1000).toFixed(0)},000 GPU PARTICLES`;
        rebuildFn(target);
        state.pulseWave = 0.001;
      });
    });

    if (modeBtn) {
      modeBtn.addEventListener('click', () => {
        orbitMode = !orbitMode;
        modeBtn.classList.toggle('active', orbitMode);
        modeBtn.textContent = orbitMode ? 'MODE: ORBIT' : 'MODE: SWEEP';
        frame.style.cursor = orbitMode ? 'grab' : 'crosshair';
      });
    }

    if (spinBtn) {
      spinBtn.addEventListener('click', () => {
        autoSpin = !autoSpin;
        spinBtn.classList.toggle('active', !autoSpin);
        spinBtn.textContent = autoSpin ? 'SPIN: ON' : 'SPIN: PAUSED';
      });
    }

    if (burstBtn) {
      burstBtn.addEventListener('click', () => {
        state.pulseWave = 0.001;
        triggerBurst(0, 0, 0.65, 1.55, state.W * 0.5, state.H * 0.42);
      });
    }
  }

  /* --------------------------------------------------------------------------
     WEBGL2 TRANSFORM FEEDBACK ENGINE (PRIMARY — 60,000+ STATEFUL PARTICLES)
  -------------------------------------------------------------------------- */
  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Shader compile error: ${log}`);
    }
    return sh;
  }

  function linkProgram(gl, vsSrc, fsSrc, varyings) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    if (varyings && varyings.length) {
      gl.transformFeedbackVaryings(prog, varyings, gl.SEPARATE_ATTRIBS);
    }
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Program link error: ${log}`);
    }
    return prog;
  }

  function initWebGL2() {
    const gl = canvas.getContext('webgl2', {
      alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false
    });
    if (!gl) return null;

    const UPDATE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aVel;      // xyz = vel, w = energy
layout(location = 2) in vec3 aHomePos;
layout(location = 3) in vec3 aHomeNorm;
layout(location = 4) in vec4 aMeta;     // x=region, y=seed1, z=seed2, w=seed3

uniform float uDt;
uniform float uTime;
uniform mat3 uRotMat;
uniform vec3 uCursorWorld;
uniform vec3 uCursorPrev;
uniform vec3 uCursorVel;
uniform float uCursorActive;
uniform float uCursorDown;
uniform vec3 uBurstOrigin;
uniform float uBurstStrength;
uniform float uPulseWave;

out vec3 vNewPos;
out vec4 vNewVel;

vec3 curlField(vec3 p, float t) {
  float a = sin(p.y * 2.15 + t * 0.95) + cos(p.z * 1.95 - t * 0.72);
  float b = sin(p.z * 2.15 + t * 1.12) + cos(p.x * 1.95 + t * 0.65);
  float c = sin(p.x * 2.15 - t * 0.84) + cos(p.y * 1.95 + t * 1.05);
  return vec3(a, b, c) * 0.52;
}

float distToSegment(vec3 p, vec3 a, vec3 b) {
  vec3 ab = b - a;
  float denom = dot(ab, ab);
  float h = denom > 1e-6 ? clamp(dot(p - a, ab) / denom, 0.0, 1.0) : 0.0;
  return length(p - (a + ab * h));
}

void main() {
  float reg = aMeta.x;
  float s1 = aMeta.y;
  float s2 = aMeta.z;
  float s3 = aMeta.w;

  vec3 pos = aPos;
  vec3 vel = aVel.xyz;
  float energy = aVel.w;

  // Guard against any non-finite driver glitches
  if (!(pos.x == pos.x) || !(vel.x == vel.x)) {
    pos = uRotMat * aHomePos;
    vel = vec3(0.0);
    energy = 0.0;
  }

  vec3 target = uRotMat * aHomePos;
  vec3 worldNorm = normalize(uRotMat * aHomeNorm + vec3(0.0, 0.0, 1e-5));

  if (reg < 4.5) {
    // Outer Poké Ball sculpted shell + recessed groove + button dome
    float breathe = sin(uTime * 1.65 + s1 * 6.28318) * 0.0045;
    target += worldNorm * breathe;

    // Gentle orbital float bob
    target.y += sin(uTime * 1.35) * 0.032;

    // Cursor capsule sweep wake (silky continuous ribbon like igloo.inc!)
    if (uCursorActive > 0.5) {
      float dSeg = distToSegment(pos, uCursorPrev, uCursorWorld);
      float brushRad = mix(0.50, 0.72, uCursorDown);
      if (dSeg < brushRad) {
        float fall = 1.0 - dSeg / brushRad;
        float f2 = fall * fall;
        float cursorSpd = length(uCursorVel);
        vec3 away = normalize(pos - uCursorWorld + worldNorm * 0.45 + vec3(1e-5));
        float boost = mix(1.0, 1.85, uCursorDown);
        vec3 swirl = curlField(pos * 1.65 + vec3(s2 * 2.0), uTime * 1.4);

        vel += uCursorVel * (f2 * 1.85 * boost * uDt * 18.0);
        vel += (away * (0.45 + cursorSpd * 0.32) + swirl * 1.35) * (f2 * boost * uDt * 9.5);
        energy = max(energy, min(1.0, fall * (0.85 + cursorSpd * 0.14) * boost));
      }
    }

    // Radial click shockwave burst
    if (uBurstStrength > 0.01) {
      vec3 dB = pos - uBurstOrigin;
      float distB = length(dB) + 0.001;
      vec3 dirB = dB / distB;
      float fallB = smoothstep(2.1, 0.0, distB);
      vec3 cKick = curlField(pos * 2.1, uTime + s1 * 3.0);
      vel += (dirB * (4.5 + s3 * 5.0) + cKick * 2.4) * fallB * uBurstStrength * uDt * 11.0;
      energy = max(energy, fallB * min(1.0, uBurstStrength * 0.95));
    }

    // Skin change morph wave rippling south-to-north
    if (uPulseWave > 0.001 && uPulseWave < 1.0) {
      float waveY = mix(-1.2, 1.2, uPulseWave);
      float band = exp(-abs(pos.y - waveY) * 8.5);
      vel += worldNorm * band * 2.6 * uDt * 8.0;
      energy = max(energy, band * 0.85);
    }

    // Mid-air wispy curl-noise wake when peeled off the shell
    if (energy > 0.04) {
      vec3 curl = curlField(pos * 1.28, uTime * 1.35 + s1 * 0.5);
      vel += curl * energy * (2.6 + s2 * 1.5) * uDt;
    }

    // Spring return (slightly looser when hot/peeled so ribbons billow gracefully!)
    float springK = mix(15.5, 5.2, smoothstep(0.0, 0.85, energy));
    vec3 toHome = target - pos;
    vel += toHome * springK * uDt;

    float damp = pow(mix(0.84, 0.925, smoothstep(0.0, 0.9, energy)), uDt * 60.0);
    vel *= damp;
    pos += vel * uDt;

    energy = max(0.0, energy - uDt * mix(0.75, 0.52, s3));
    float disp = length(pos - target);
    energy = max(energy, clamp(disp * 0.85, 0.0, 1.0));
  } else if (reg < 5.5) {
    // Inner glowing energy core counter-rotates smoothly
    float ang = uTime * 0.55;
    float cs = cos(ang), sn = sin(ang);
    vec3 cp = vec3(aHomePos.x * cs + aHomePos.z * sn, aHomePos.y, -aHomePos.x * sn + aHomePos.z * cs);
    cp.y += sin(uTime * 1.35) * 0.032;
    cp += curlField(cp * 2.2, uTime * 1.7) * (0.04 + uBurstStrength * 0.14);
    pos = mix(pos, cp, min(1.0, uDt * 8.0));
    energy = 0.45 + 0.35 * sin(uTime * 3.1 + s1 * 6.28) + uBurstStrength * 0.4;
    vel = vec3(0.0);
  } else if (reg < 6.5) {
    // Ambient floating orbital dust / frost specks
    float ang = uTime * (0.08 + s2 * 0.08) * (s3 > 0.5 ? 1.0 : -1.0);
    float cs = cos(ang), sn = sin(ang);
    vec3 op = vec3(aHomePos.x * cs + aHomePos.z * sn, aHomePos.y, -aHomePos.x * sn + aHomePos.z * cs);
    op += curlField(op * 0.8, uTime * 0.55) * 0.16;
    if (uCursorActive > 0.5) {
      vec3 dc = pos - uCursorWorld;
      float d = length(dc) + 0.001;
      if (d < 0.75) vel += (dc / d) * (1.0 - d / 0.75) * 4.5 * uDt;
    }
    vel += (op - pos) * 1.8 * uDt;
    vel *= pow(0.92, uDt * 60.0);
    pos += vel * uDt;
    energy = 0.35 + 0.35 * sin(uTime * 2.2 + s1 * 6.28);
  } else {
    // Holographic pedestal floor turntable ring
    float ang = uTime * 0.22;
    float cs = cos(ang), sn = sin(ang);
    vec3 rp = vec3(aHomePos.x * cs + aHomePos.z * sn, aHomePos.y, -aHomePos.x * sn + aHomePos.z * cs);
    float rDist = length(rp.xz);
    rp.y += sin(rDist * 4.2 - uTime * 2.1) * 0.012;
    if (uBurstStrength > 0.01) {
      rp.y += sin(rDist * 7.0 - uTime * 8.0) * 0.075 * uBurstStrength;
    }
    pos = mix(pos, rp, min(1.0, uDt * 12.0));
    vel = vec3(0.0);
    energy = 0.3 + 0.2 * sin(rDist * 5.0 - uTime * 2.0);
  }

  // Clamp safety bounds
  float vLen = length(vel);
  if (vLen > 12.0) vel *= 12.0 / vLen;
  float pLen = length(pos);
  if (pLen > 6.5) pos *= 6.5 / pLen;

  vNewPos = pos;
  vNewVel = vec4(vel, clamp(energy, 0.0, 1.4));
}
`;

    const UPDATE_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() { fragColor = vec4(0.0); }
`;

    const RENDER_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aVel;
layout(location = 2) in vec3 aHomePos;
layout(location = 3) in vec3 aHomeNorm;
layout(location = 4) in vec4 aMeta;

uniform mat4 uViewProj;
uniform mat3 uRotMat;
uniform float uPixelRatio;
uniform float uPass;        // 0 = solid volumetric shell, 1 = soft additive glow
uniform float uSkin;
uniform float uSkinPrev;
uniform float uSkinBlend;
uniform float uTime;

out vec3 vColor;
out float vAlpha;
out float vIsGlow;

${GLSL_SKIN_COLOR}

void main() {
  float reg = aMeta.x;
  float s1 = aMeta.y;
  float s2 = aMeta.z;
  float s3 = aMeta.w;
  float energy = clamp(aVel.w, 0.0, 1.2);
  float spd = length(aVel.xyz);

  vec4 clip = uViewProj * vec4(aPos, 1.0);
  gl_Position = clip;
  float depthInv = 4.6 / max(1.1, clip.w);

  // Determine exact object-space color with smooth radial skin cross-fade
  vec3 nObj = normalize(aHomePos + vec3(0.0, 1e-5, 0.0));
  vec3 cNew = baseColorForSkin(nObj, reg, uSkin, s2);
  vec3 cOld = baseColorForSkin(nObj, reg, uSkinPrev, s2);
  float threshold = (nObj.y + 1.0) * 0.5;
  float morphMask = smoothstep(threshold - 0.14, threshold + 0.14, uSkinBlend * 1.28 - 0.14);
  vec3 baseCol = mix(cOld, cNew, morphMask);
  vec3 accent = mix(skinAccent(uSkinPrev), skinAccent(uSkin), morphMask);

  vec3 N = normalize(uRotMat * aHomeNorm + vec3(0.0, 0.0, 1e-5));
  vec3 L = normalize(vec3(-0.55, 0.72, 0.78));
  vec3 V = normalize(vec3(0.0, 0.1, 1.0));
  vec3 H = normalize(L + V);

  float diff = clamp((dot(N, L) + 0.42) / 1.42, 0.0, 1.0);
  float rim = pow(max(1e-4, 1.0 - max(dot(N, V), 0.0)), 2.5);
  float spec = pow(max(1e-4, dot(N, H)), 36.0);
  float bounce = max(0.0, dot(N, vec3(0.0, -1.0, 0.25))) * 0.20;

  if (uPass < 0.5) {
    // PASS 0: SOLID VOLUMETRIC 3D MICRO-BEAD SCULPTURE
    if (reg > 4.5 || energy > 0.62) {
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = baseCol;
      vIsGlow = 0.0;
      return;
    }

    vec3 lit = baseCol * (0.28 + 0.80 * diff) + accent * (rim * 0.42 + bounce * 0.75) + vec3(1.0) * spec * 0.55;
    if (reg > 3.5) {
      // Glowing white center button dome
      lit = mix(vec3(0.96, 0.99, 1.0), accent, 0.25) * (0.95 + 0.2 * sin(uTime * 3.0));
    }
    // Shift slightly hotter/brighter right as beads lift off surface
    lit = mix(lit, mix(accent, vec3(1.0), 0.78), smoothstep(0.06, 0.58, energy) * 0.68);
    // Subtle dark-fog depth falloff so back silhouette feels deep
    float fog = clamp(1.0 - max(0.0, clip.w - 4.4) * 0.24, 0.45, 1.0);
    vColor = lit * fog;
    vAlpha = 1.0;
    vIsGlow = 0.0;

    float baseSz = (reg > 1.5 && reg < 4.5) ? 3.05 : (2.45 + s3 * 0.85);
    gl_PointSize = clamp(baseSz * depthInv * uPixelRatio, 1.25, 6.5);
  } else {
    // PASS 1: ADDITIVE SILKY WAKE SPARKS, INNER CORE, DUST & PEDESTAL
    vIsGlow = 1.0;
    if (reg < 4.5) {
      float wake = smoothstep(0.04, 0.42, energy) + step(3.5, reg) * 0.55;
      if (wake < 0.03) {
        gl_PointSize = 0.0;
        vAlpha = 0.0;
        vColor = vec3(0.0);
        return;
      }
      vec3 glowCol = mix(baseCol, mix(accent, vec3(1.0), 0.76), clamp(energy * 1.15 + 0.25, 0.0, 1.0));
      vColor = glowCol;
      vAlpha = reg > 3.5 ? 0.34 : clamp((energy * 0.52 + spd * 0.065), 0.0, 0.62);
      float sz = reg > 3.5 ? 7.2 : (4.4 + energy * 6.5 + s3 * 2.2);
      gl_PointSize = clamp(sz * depthInv * uPixelRatio, 1.0, 18.0);
    } else if (reg < 5.5) {
      // Inner crackling energy core
      vColor = mix(accent, vec3(1.0, 0.98, 0.92), 0.42 + s2 * 0.35);
      vAlpha = 0.36 + energy * 0.24;
      gl_PointSize = clamp((3.6 + s3 * 2.8) * depthInv * uPixelRatio, 1.5, 11.0);
    } else if (reg < 6.5) {
      // Ambient floating frost/stardust specks
      float tw = 0.45 + 0.55 * sin(uTime * 2.4 + s1 * 6.28318);
      vColor = mix(vec3(0.86, 0.94, 1.0), accent, 0.35);
      vAlpha = (0.14 + s3 * 0.32) * tw;
      gl_PointSize = clamp((2.6 + s3 * 4.4) * depthInv * uPixelRatio, 1.2, 11.0);
    } else {
      // Holographic pedestal base rings
      float rr = length(aHomePos.xz);
      float ringGlow = 0.22 + 0.28 * abs(sin(rr * 5.2 - uTime * 1.2));
      vColor = mix(vec3(0.55, 0.80, 1.0), accent, 0.38);
      vAlpha = ringGlow * (0.45 + s2 * 0.55);
      gl_PointSize = clamp((2.6 + s3 * 2.2) * depthInv * uPixelRatio, 1.2, 7.5);
    }
  }
}
`;

    const RENDER_FS = `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha;
in float vIsGlow;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 c = gl_PointCoord - vec2(0.5);
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  float r = sqrt(r2);

  if (vIsGlow < 0.5) {
    // Crisp frosted ceramic micro-sphere shading per particle dot
    float dome = sqrt(max(0.0, 0.25 - r2)) * 2.0;
    vec3 col = vColor * (0.76 + 0.34 * dome);
    fragColor = vec4(col, 1.0);
  } else {
    // Silky glowing additive bloom spark
    float fall = max(0.0, 1.0 - r * 2.0);
    float soft = pow(max(1e-4, fall), 2.05);
    vec3 col = vColor * (1.0 + soft * 0.45);
    fragColor = vec4(col, soft * vAlpha);
  }
}
`;

    let updateProg, renderProg;
    try {
      updateProg = linkProgram(gl, UPDATE_VS, UPDATE_FS, ['vNewPos', 'vNewVel']);
      renderProg = linkProgram(gl, RENDER_VS, RENDER_FS, null);
    } catch (err) {
      console.warn('WebGL2 TF init failed, falling back to WebGL1:', err);
      return null;
    }

    const uLoc = {
      uDt: gl.getUniformLocation(updateProg, 'uDt'),
      uTime: gl.getUniformLocation(updateProg, 'uTime'),
      uRotMat: gl.getUniformLocation(updateProg, 'uRotMat'),
      uCursorWorld: gl.getUniformLocation(updateProg, 'uCursorWorld'),
      uCursorPrev: gl.getUniformLocation(updateProg, 'uCursorPrev'),
      uCursorVel: gl.getUniformLocation(updateProg, 'uCursorVel'),
      uCursorActive: gl.getUniformLocation(updateProg, 'uCursorActive'),
      uCursorDown: gl.getUniformLocation(updateProg, 'uCursorDown'),
      uBurstOrigin: gl.getUniformLocation(updateProg, 'uBurstOrigin'),
      uBurstStrength: gl.getUniformLocation(updateProg, 'uBurstStrength'),
      uPulseWave: gl.getUniformLocation(updateProg, 'uPulseWave')
    };

    const rLoc = {
      uViewProj: gl.getUniformLocation(renderProg, 'uViewProj'),
      uRotMat: gl.getUniformLocation(renderProg, 'uRotMat'),
      uPixelRatio: gl.getUniformLocation(renderProg, 'uPixelRatio'),
      uPass: gl.getUniformLocation(renderProg, 'uPass'),
      uSkin: gl.getUniformLocation(renderProg, 'uSkin'),
      uSkinPrev: gl.getUniformLocation(renderProg, 'uSkinPrev'),
      uSkinBlend: gl.getUniformLocation(renderProg, 'uSkinBlend'),
      uTime: gl.getUniformLocation(renderProg, 'uTime')
    };

    const tf = gl.createTransformFeedback();
    let homePosBuf = null, homeNormBuf = null, metaBuf = null;
    let posVBO = [null, null], velVBO = [null, null];
    let updateVAO = [null, null], renderVAO = [null, null];
    let readIdx = 0;

    function disposeBuffers() {
      [homePosBuf, homeNormBuf, metaBuf, posVBO[0], posVBO[1], velVBO[0], velVBO[1]].forEach(b => b && gl.deleteBuffer(b));
      [updateVAO[0], updateVAO[1], renderVAO[0], renderVAO[1]].forEach(v => v && gl.deleteVertexArray(v));
    }

    function bindAttrs(vao, pBuf, vBuf) {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, vBuf);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, homePosBuf);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, homeNormBuf);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, metaBuf);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    }

    function build(count) {
      disposeBuffers();
      const geo = generateGeometry(count);

      homePosBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, homePosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.homePos, gl.STATIC_DRAW);

      homeNormBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, homeNormBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.homeNorm, gl.STATIC_DRAW);

      metaBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, metaBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.meta, gl.STATIC_DRAW);

      for (let i = 0; i < 2; i++) {
        posVBO[i] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posVBO[i]);
        gl.bufferData(gl.ARRAY_BUFFER, geo.initPos, gl.DYNAMIC_COPY);

        velVBO[i] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, velVBO[i]);
        gl.bufferData(gl.ARRAY_BUFFER, geo.initVel, gl.DYNAMIC_COPY);
      }

      for (let i = 0; i < 2; i++) {
        updateVAO[i] = gl.createVertexArray();
        bindAttrs(updateVAO[i], posVBO[i], velVBO[i]);
        renderVAO[i] = gl.createVertexArray();
        bindAttrs(renderVAO[i], posVBO[i], velVBO[i]);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      readIdx = 0;
    }

    function resize() {
      const rect = frame.getBoundingClientRect();
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.W = Math.max(1, rect.width);
      state.H = Math.max(1, rect.height);
      canvas.width = Math.round(state.W * state.dpr);
      canvas.height = Math.round(state.H * state.dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    build(particleCount);
    resize();
    if (hudEngine) hudEngine.textContent = 'WebGL2 TF';
    if (hudCount) hudCount.textContent = `${(particleCount / 1000).toFixed(0)},000 GPU PARTICLES`;

    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(frame);
    if (window.IntersectionObserver) {
      new IntersectionObserver(entries => {
        state.visible = entries[0].isIntersecting;
      }, { threshold: 0.05 }).observe(frame);
    }

    attachControls(build);

    function renderLoop(now) {
      requestAnimationFrame(renderLoop);
      if (document.hidden || !state.visible) {
        state.lastTime = now;
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - state.lastTime) / 1000));
      state.lastTime = now;
      state.elapsed += dt;

      // FPS readout updated every 0.45s
      state.fpsFrames++;
      state.fpsTimer += dt;
      if (state.fpsTimer >= 0.45) {
        if (hudFps) hudFps.textContent = `${Math.round(state.fpsFrames / state.fpsTimer)} FPS`;
        state.fpsFrames = 0;
        state.fpsTimer = 0;
      }

      // Smooth orbit inertia + subtle cursor parallax tilt
      if (autoSpin && !state.rightDown && !((orbitMode || state.pointerShift) && state.pointerDown)) {
        state.yaw += dt * 0.42;
      }
      state.yaw += state.yawVel;
      state.pitch = Math.max(-1.05, Math.min(1.05, state.pitch + state.pitchVel));
      state.yawVel *= 0.92;
      state.pitchVel *= 0.92;

      state.tiltX += ((state.pointerActive ? state.ndcY * 0.14 : 0) - state.tiltX) * 0.08;
      state.tiltY += ((state.pointerActive ? state.ndcX * 0.16 : 0) - state.tiltY) * 0.08;

      if (skinBlend < 1.0) skinBlend = Math.min(1.0, skinBlend + dt * 2.4);
      if (state.pulseWave > 0.0) {
        state.pulseWave += dt * 1.45;
        if (state.pulseWave >= 1.0) state.pulseWave = 0.0;
      }

      const rotMat = mat3FromEuler(state.pitch + state.tiltX, state.yaw + state.tiltY);
      const aspect = state.W / Math.max(1, state.H);
      const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40.0);
      const view = lookAt([0, 0.18, 4.45], [0, -0.10, 0], [0, 1, 0]);
      const viewProj = mulMat4(proj, view);

      const writeIdx = 1 - readIdx;

      // 1. GPU PHYSICS UPDATE PASS (Transform Feedback)
      gl.useProgram(updateProg);
      gl.uniform1f(uLoc.uDt, dt);
      gl.uniform1f(uLoc.uTime, state.elapsed);
      gl.uniformMatrix3fv(uLoc.uRotMat, false, rotMat);
      gl.uniform3fv(uLoc.uCursorWorld, state.cursorWorld);
      gl.uniform3fv(uLoc.uCursorPrev, state.cursorPrev);
      gl.uniform3fv(uLoc.uCursorVel, state.cursorVel);
      gl.uniform1f(uLoc.uCursorActive, state.pointerActive && !orbitMode && !state.rightDown ? 1.0 : 0.0);
      gl.uniform1f(uLoc.uCursorDown, state.pointerDown ? 1.0 : 0.0);
      gl.uniform3fv(uLoc.uBurstOrigin, state.burstOrigin);
      gl.uniform1f(uLoc.uBurstStrength, state.burstStrength);
      gl.uniform1f(uLoc.uPulseWave, state.pulseWave);

      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindVertexArray(updateVAO[readIdx]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, posVBO[writeIdx]);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, velVBO[writeIdx]);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, particleCount);
      gl.endTransformFeedback();

      // Mandatory TF unbind before reading those buffers in render pass
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindVertexArray(null);
      gl.disable(gl.RASTERIZER_DISCARD);

      // Decay single-frame impulse & cursor velocity smoothly
      state.burstStrength *= Math.pow(0.06, dt);
      if (state.burstStrength < 0.008) state.burstStrength = 0;
      state.cursorPrev = [...state.cursorWorld];
      state.cursorVel[0] *= 0.78;
      state.cursorVel[1] *= 0.78;
      state.cursorVel[2] *= 0.78;

      // 2. RENDER PASSES
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(renderProg);
      gl.uniformMatrix4fv(rLoc.uViewProj, false, viewProj);
      gl.uniformMatrix3fv(rLoc.uRotMat, false, rotMat);
      gl.uniform1f(rLoc.uPixelRatio, state.dpr);
      gl.uniform1f(rLoc.uSkin, currentSkin);
      gl.uniform1f(rLoc.uSkinPrev, prevSkin);
      gl.uniform1f(rLoc.uSkinBlend, skinBlend);
      gl.uniform1f(rLoc.uTime, state.elapsed);

      gl.bindVertexArray(renderVAO[writeIdx]);

      // Pass 0: Solid depth-tested 3D micro-bead shell
      gl.uniform1f(rLoc.uPass, 0.0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.POINTS, 0, particleCount);

      // Pass 1: Soft additive luminous glow sparks, core energy, dust & pedestal
      gl.uniform1f(rLoc.uPass, 1.0);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, particleCount);

      gl.depthMask(true);
      gl.bindVertexArray(null);
      readIdx = writeIdx;
    }

    requestAnimationFrame(renderLoop);
    return true;
  }

  /* --------------------------------------------------------------------------
     WEBGL1 FALLBACK (32-NODE CURSOR TRAIL FIELD — FOR LEGACY BROWSERS)
  -------------------------------------------------------------------------- */
  function initWebGL1Fallback() {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return false;
    particleCount = 24000;
    const TRAIL = 24;
    const trailPos = new Float32Array(TRAIL * 3);
    const trailVel = new Float32Array(TRAIL * 3);
    const trailAge = new Float32Array(TRAIL);
    trailAge.fill(99.0);
    let trailHead = 0;

    const VS = `
precision highp float;
attribute vec3 aHomePos;
attribute vec3 aHomeNorm;
attribute vec4 aMeta;
uniform mat4 uViewProj;
uniform mat3 uRotMat;
uniform float uPixelRatio;
uniform float uTime;
uniform float uSkin;
uniform float uBurst;
uniform vec3 uTrailPos[${TRAIL}];
uniform vec3 uTrailVel[${TRAIL}];
uniform float uTrailAge[${TRAIL}];
varying vec3 vColor;
varying float vAlpha;
${GLSL_SKIN_COLOR}
void main() {
  float reg = aMeta.x;
  vec3 pos = uRotMat * aHomePos;
  vec3 N = normalize(uRotMat * aHomeNorm + vec3(0.0, 0.0, 1e-5));
  float energy = 0.0;
  if (reg < 4.5) {
    vec3 disp = vec3(0.0);
    for (int i = 0; i < ${TRAIL}; i++) {
      float age = uTrailAge[i];
      if (age < 1.6) {
        float d = length(pos - uTrailPos[i]);
        if (d < 0.62) {
          float f = (1.0 - d / 0.62);
          float life = exp(-age * 2.2) * sin(age * 4.5 + 0.35);
          vec3 curl = vec3(sin(pos.y * 2.2 + uTime + age), cos(pos.x * 2.2 - age), sin(pos.z * 2.1 + uTime)) * 0.35;
          disp += (uTrailVel[i] * 0.14 + N * 0.42 + curl) * f * f * max(0.0, life);
          energy += f * exp(-age * 1.9);
        }
      }
    }
    pos += disp + N * uBurst * (0.28 + aMeta.w * 0.5);
    pos.y += sin(uTime * 1.35) * 0.03;
  } else {
    float ang = uTime * 0.25;
    float cs = cos(ang), sn = sin(ang);
    pos = vec3(aHomePos.x * cs + aHomePos.z * sn, aHomePos.y, -aHomePos.x * sn + aHomePos.z * cs);
  }
  vec4 clip = uViewProj * vec4(pos, 1.0);
  gl_Position = clip;
  vec3 base = baseColorForSkin(normalize(aHomePos), reg, uSkin, aMeta.z);
  vec3 acc = skinAccent(uSkin);
  float diff = clamp((dot(N, normalize(vec3(-0.5, 0.7, 0.8))) + 0.4) / 1.4, 0.0, 1.0);
  vColor = mix(base * (0.3 + 0.8 * diff), mix(acc, vec3(1.0), 0.7), clamp(energy, 0.0, 1.0));
  vAlpha = reg > 5.5 ? 0.45 : 0.95;
  gl_PointSize = clamp((2.6 + energy * 3.0) * (4.5 / max(1.0, clip.w)) * uPixelRatio, 1.4, 8.0);
}`;
    const FS = `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  if (dot(c, c) > 0.25) discard;
  gl_FragColor = vec4(vColor, vAlpha);
}`;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    let geo = generateGeometry(particleCount);
    const makeBuf = data => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    const bPos = makeBuf(geo.homePos), bNorm = makeBuf(geo.homeNorm), bMeta = makeBuf(geo.meta);
    const bind = (name, buf, sz) => {
      const loc = gl.getAttribLocation(prog, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 0, 0);
    };
    bind('aHomePos', bPos, 3); bind('aHomeNorm', bNorm, 3); bind('aMeta', bMeta, 4);

    const resize = () => {
      const r = frame.getBoundingClientRect();
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.W = Math.max(1, r.width); state.H = Math.max(1, r.height);
      canvas.width = Math.round(state.W * state.dpr);
      canvas.height = Math.round(state.H * state.dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);
    if (hudEngine) hudEngine.textContent = 'WebGL1';
    if (hudCount) hudCount.textContent = `${(particleCount / 1000).toFixed(0)},000 GPU PARTICLES`;
    attachControls(() => {});

    const loc = n => gl.getUniformLocation(prog, n);
    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || !state.visible) { state.lastTime = now; return; }
      const dt = Math.min(0.033, (now - state.lastTime) / 1000);
      state.lastTime = now; state.elapsed += dt;
      if (autoSpin) state.yaw += dt * 0.4;
      for (let i = 0; i < TRAIL; i++) trailAge[i] += dt;
      if (state.pointerActive) {
        const i3 = trailHead * 3;
        trailPos[i3] = state.cursorWorld[0]; trailPos[i3 + 1] = state.cursorWorld[1]; trailPos[i3 + 2] = state.cursorWorld[2];
        trailVel[i3] = state.cursorVel[0]; trailVel[i3 + 1] = state.cursorVel[1]; trailVel[i3 + 2] = state.cursorVel[2];
        trailAge[trailHead] = 0;
        trailHead = (trailHead + 1) % TRAIL;
      }
      state.burstStrength *= Math.pow(0.05, dt);
      const vp = mulMat4(perspective((38 * Math.PI) / 180, state.W / Math.max(1, state.H), 0.1, 40), lookAt([0, 0.18, 4.45], [0, -0.1, 0], [0, 1, 0]));
      gl.uniformMatrix4fv(loc('uViewProj'), false, vp);
      gl.uniformMatrix3fv(loc('uRotMat'), false, mat3FromEuler(state.pitch, state.yaw));
      gl.uniform1f(loc('uPixelRatio'), state.dpr);
      gl.uniform1f(loc('uTime'), state.elapsed);
      gl.uniform1f(loc('uSkin'), currentSkin);
      gl.uniform1f(loc('uBurst'), state.burstStrength);
      gl.uniform3fv(loc('uTrailPos'), trailPos);
      gl.uniform3fv(loc('uTrailVel'), trailVel);
      gl.uniform1fv(loc('uTrailAge'), trailAge);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.drawArrays(gl.POINTS, 0, particleCount);
    }
    requestAnimationFrame(tick);
    return true;
  }

  // Boot WebGL2 TF first; graceful WebGL1 fallback if unsupported
  if (!initWebGL2()) {
    if (!initWebGL1Fallback() && hudEngine) {
      hudEngine.textContent = 'UNSUPPORTED';
    }
  }
})();
