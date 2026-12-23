/* Dead Fresh Carlton: 3D mini golf. Five holes on sloped greens with real rolling-ball physics.
   Bets, sounds and head-to-head rooms come from window.DFC, which the main script sets up.
   three.js is only downloaded the first time someone opens the course. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const D = () => window.DFC;
  const MULT = { easy: 1.1, mid: 1.3, hard: 1.6 };
  const LVN = { easy: 'Easy', mid: 'Medium', hard: 'Hard' };
  // the bot's score on a hole is par plus one of these, picked at random
  const BOT = { easy: [-1, -1, -1, 0, 0, 1], mid: [-1, -1, 0, 0, 0, 1], hard: [-1, -1, 0, 0, 0, 1] };
  const BR = .17, CUP = .28, MAXS = 8, VMAX = 11, GRAV = 7, MU = 1.05, KD = .24, STEP = 1 / 240;
  const WT = .32, WH = .36, CELL = .125;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');

  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const gs = (x, z, cx, cz, s) => Math.exp(-((x - cx) * (x - cx) + (z - cz) * (z - cz)) / s);
  const pip = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const segD = (px, pz, ax, az, bx, bz) => { const abx = bx - ax, abz = bz - az, L = abx * abx + abz * abz; let t = L ? ((px - ax) * abx + (pz - az) * abz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - ax - abx * t, pz - az - abz * t); };
  const polyD = (P, x, z) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; m = Math.min(m, segD(x, z, a[0], a[1], b[0], b[1])); } return m; };
  const sum = a => a.reduce((s, v) => s + (v || 0), 0);
  const angLerp = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

  /* ================= the courses =================
     One course per difficulty: Easy is short and simple, Medium is the classic five,
     Hard is long, with bends, ramps to jump, boost pads and a warp tube.
     A hole is an outline (poly) or a centre line (path + width, built into an outline below). */
  const P2 = Math.PI / 2;
  const EASY = [
    { n: 'Clubhouse Green', par: 2, th: 'day', path: [[0, 4.4], [0, -4.4]], w: 2.6, tee: [0, 3.5], cup: [.3, -3.2],
      h: (x, z) => .1 * gs(x, z, -.2, .4, 2.5) - .08 * gs(x, z, .3, -3.2, 1.6) },
    { n: 'The Windmill', par: 3, th: 'gold', path: [[0, 5.2, 2.6], [0, 2.4, 2.6], [0, 1.1, 1], [0, -1.1, 1], [0, -2.4, 2.6], [0, -5.2, 2.6]], tee: [0, 4.3], cup: [.2, -4],
      h: (x, z) => -.07 * gs(x, z, .2, -4, 1.6), mill: { x: 0, z: 0, half: .7 } },
    { n: 'Lagoon', par: 2, th: 'tropic', path: [[0, 4.8], [0, -4.8]], w: 3.4, tee: [.7, 3.9], cup: [-.6, -3.8],
      h: (x, z) => -.08 * gs(x, z, -.6, -3.8, 1.6), water: [[[-1.75, 1.1], [-.35, 1.1], [-.35, -.9], [-1.75, -.9]]] },
    { n: 'Canyon Run', par: 2, th: 'sunset', path: [[0, 5.2], [0, -5.2]], w: 2.8, tee: [0, 4.3], cup: [0, -4.1],
      h: (x, z) => .22 * Math.exp(-(z - 2) * (z - 2) / 1.4) - .1 * gs(x, z, 0, -4.1, 1.8),
      sliders: [{ z: -1.2, w: 1, d: .4, x0: -.8, x1: .8, T: 3, ph: 0 }] },
    { n: 'Dead Fresh Neon', par: 3, th: 'night', path: [[1.8, 4.4], [1.8, -.8], [-3.1, -.8]], w: 2.6, tee: [1.8, 3.5], cup: [-2.2, -.8],
      h: (x, z) => -.07 * gs(x, z, -2.2, -.8, 1.6), bumpers: [[2.55, -1.55, .25]] }
  ];
  const MID = [
    { n: 'Clubhouse Green', par: 2, th: 'day',
      poly: [[-1.5, 7.2], [1.5, 7.2], [1.5, -3.6], [2.3, -5.4], [1.6, -7.4], [0, -8], [-1.6, -7.4], [-2.3, -5.4], [-1.5, -3.6]],
      tee: [0, 6.2], cup: [.45, -6.1],
      h: (x, z) => .3 * gs(x, z, -.35, .8, 4.5) - .12 * gs(x, z, .45, -6.1, 3) + .025 * x,
      posts: [[-.78, 2.6, .17], [.82, -1.5, .17]] },
    { n: 'The Windmill', par: 3, th: 'gold',
      poly: [[-1.6, 8], [1.6, 8], [1.6, 2.3], [.5, 1.1], [.5, -1.1], [2.5, -2.6], [2.5, -6.6], [1.7, -7.8], [-2.1, -7.8], [-2.9, -6.6], [-2.9, -2.6], [-.5, -1.1], [-.5, 1.1], [-1.6, 2.3]],
      tee: [0, 7], cup: [-1.15, -6.2],
      h: (x, z) => -.28 * sstep(-1.2, -6.6, z) + .07 * gs(x, z, 1.2, -4.6, 2) - .06 * gs(x, z, -1.15, -6.2, 2.2),
      mill: { x: 0, z: 0, half: .7 },
      blocks: [{ x: 1.05, z: -4.2, w: .95, d: .32, a: .55 }] },
    { n: 'Lagoon', par: 3, th: 'tropic',
      poly: [[-3, 8], [3, 8], [3.4, 4], [3.2, -6], [2.2, -8.4], [-2.2, -8.4], [-3.2, -6], [-3.4, 4]],
      tee: [-1.6, 6.6], cup: [-.5, -6.4],
      h: (x, z) => -.1 * gs(x, z, -.5, -6.4, 2.5),
      water: [[[-3.45, 1.6], [-.7, 1.6], [-.55, -1.9], [-3.45, -1.9]], [[.9, 1.6], [3.5, 1.6], [3.5, -1.9], [.75, -1.9]]],
      sand: [[[.4, -3.9], [1.6, -3.6], [2.3, -4.6], [1.7, -5.6], [.6, -5.2]]],
      posts: [[-1.6, 3.5, .2], [1.95, -6.7, .2]] },
    { n: 'Canyon Run', par: 3, th: 'sunset',
      poly: [[-1.6, 9], [1.6, 9], [1.6, 3.4], [2.3, 1.4], [2.3, -6], [1.5, -8.8], [-1.5, -8.8], [-2.3, -6], [-2.3, 1.4], [-1.6, 3.4]],
      tee: [0, 8], cup: [0, -7.2],
      h: (x, z) => .6 * Math.exp(-(z - 3.4) * (z - 3.4) / 3.2) - .22 * gs(x, z, 0, -7.2, 2.4),
      sliders: [{ z: -1.6, w: 1.2, d: .42, x0: -1.3, x1: 1.3, T: 3.4, ph: 0 }, { z: -4.2, w: 1.2, d: .42, x0: -1.3, x1: 1.3, T: 3.4, ph: .5 }] },
    { n: 'Dead Fresh Neon', par: 4, th: 'night',
      poly: [[1, 9], [3.4, 9], [3.4, 1.4], [2.6, .6], [-1, .6], [-1, -3.8], [2.6, -3.8], [3.4, -4.6], [3.4, -10], [1, -10], [1, -6.2], [-2.6, -6.2], [-3.4, -5.4], [-3.4, 2.2], [-2.6, 3], [1, 3]],
      tee: [2.2, 8], cup: [2.2, -9],
      h: (x, z) => .38 * sstep(-6.5, -8.1, z),
      bumpers: [[-.15, 1.85, .3], [-2.55, 1.5, .26], [.25, -5.05, .3], [-2.45, -5.1, .26]],
      spinners: [{ x: -2.2, z: -1.6, len: 1.05, w: 1.5 }] }
  ];
  const HARD = [
    { n: 'Clubhouse Switchback', par: 4, th: 'day', path: [[0, 11.5], [0, -3], [5.6, -3], [5.6, 9.6]], w: 2.4, tee: [0, 10.5], cup: [5.6, 8.2],
      h: (x, z) => .28 * gs(x, z, 0, 1.6, 3) - .1 * gs(x, z, 5.6, 8.2, 1.8),
      posts: [[-.5, 6.6, .18], [.55, 3.6, .18], [-.45, -.6, .18]],
      boosts: [{ x: 5.6, z: -1.3, a: P2, len: 1.5, w: 1.7 }],
      jumps: [{ x: 5.6, z: 3.2, a: P2, L: 1.6, rise: .4, gap: 1.3, w: 2.5 }] },
    { n: 'Windmill Valley', par: 4, th: 'gold',
      path: [[-4.5, 12.5, 2.6], [-4.5, 6.5, 2.6], [0, 6.5, 2.6], [0, 2.4, 2.6], [0, 1.1, 1], [0, -1.1, 1], [0, -2.4, 2.6], [0, -7, 2.6], [5, -7, 2.6], [5, -11.6, 2.6]],
      tee: [-4.5, 11.5], cup: [5, -10.3],
      h: (x, z) => .26 * gs(x, z, -4.5, 9.4, 2.5) - .34 * sstep(-7.7, -10.6, z) - .08 * gs(x, z, 5, -10.3, 1.6),
      mill: { x: 0, z: 0, half: .7 },
      sliders: [{ z: -4.6, w: 1, d: .4, x0: -.85, x1: .85, T: 3.2, ph: 0 }],
      posts: [[-4, 8.6, .18], [-1.6, 6.9, .18]],
      bumpers: [[1.0, -7.8, .24]] },
    { n: 'Lagoon Leap', par: 4, th: 'tropic', path: [[0, 14.2], [0, 4], [3.6, .4], [3.6, -9.6]], w: 2.8, tee: [0, 13.2], cup: [3.6, -8.3],
      h: (x, z) => -.1 * gs(x, z, 3.6, -8.3, 1.8),
      jumps: [{ x: 0, z: 8.4, a: -P2, L: 1.6, rise: .38, gap: 1.4, w: 2.9 }, { x: 3.6, z: -2.6, a: -P2, L: 1.6, rise: .4, gap: 1.5, w: 2.9 }],
      sand: [[[2.5, -5.8], [3.6, -5.4], [4.6, -6.1], [4.1, -6.9], [3.0, -6.8]]],
      posts: [[.7, 5.6, .18], [4.4, -4.9, .18]] },
    { n: 'Canyon Gauntlet', par: 5, th: 'sunset', path: [[0, 15.4], [0, -1], [-4.6, -5.6], [-4.6, -13]], w: 2.8, tee: [0, 14.4], cup: [-4.6, -11.6],
      h: (x, z) => .5 * Math.exp(-(z - 11.6) * (z - 11.6) / 2) - .14 * gs(x, z, -4.6, -11.6, 2),
      sliders: [{ z: 8.2, w: 1, d: .4, x0: -.85, x1: .85, T: 3, ph: 0 }, { z: 5, w: 1, d: .4, x0: -.85, x1: .85, T: 2.6, ph: .33 }, { z: 1.8, w: 1, d: .4, x0: -.85, x1: .85, T: 3.4, ph: .66 }],
      jumps: [{ x: -2.76, z: -3.76, a: -3 * Math.PI / 4, L: 1.4, rise: .38, gap: 1.3, w: 2.9 }],
      spinners: [{ x: -4.6, z: -8.4, len: 1, w: 1.6 }] },
    { n: 'Neon Serpent', par: 5, th: 'night', path: [[4.5, 12.8], [4.5, 6], [-4.5, 6], [-4.5, -1], [4.5, -1], [4.5, -9.4]], w: 2.6, tee: [4.5, 11.8], cup: [4.5, -7.8],
      h: (x, z) => -.08 * gs(x, z, 4.5, -7.8, 1.6),
      boosts: [{ x: 2, z: 6, a: Math.PI, len: 1.6, w: 1.8 }, { x: -1.8, z: -1, a: 0, len: 1.6, w: 1.8 }],
      bumpers: [[-1.4, 6.65, .26], [-3.0, 5.35, .26], [1.2, -.35, .26], [2.6, -1.6, .26]],
      spinners: [{ x: -4.5, z: 2.5, len: 1, w: 1.5 }],
      tubes: [{ a: [-5.2, 6.75], b: [-3.6, -1.1], o: 0 }],
      jumps: [{ x: 4.5, z: -4.1, a: -P2, L: 1.5, rise: .38, gap: 1.3, w: 2.7 }] }
  ];
  const COURSES = { easy: EASY, mid: MID, hard: HARD };
  const CNAME = { easy: 'Short course', mid: 'Classic course', hard: 'Long course' };
  /* a centre line with widths becomes an outline (mitred corners) */
  function lane(P, W) {
    const L = [], Rt = [], n = P.length;
    for (let i = 0; i < n; i++) {
      const w = (P[i][2] || W) / 2, dir = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; };
      const d0 = i > 0 ? dir(P[i - 1], P[i]) : null, d1 = i < n - 1 ? dir(P[i], P[i + 1]) : null;
      let nx, nz, k = 1;
      if (!d0) { nx = -d1[1]; nz = d1[0]; } else if (!d1) { nx = -d0[1]; nz = d0[0]; }
      else { const ax = -d0[1] - d1[1], az = d0[0] + d1[0], al = Math.hypot(ax, az); nx = ax / al; nz = az / al; k = 1 / (nx * -d0[1] + nz * d0[0]); }
      L.push([P[i][0] + nx * w * k, P[i][1] + nz * w * k]); Rt.push([P[i][0] - nx * w * k, P[i][1] - nz * w * k]);
    }
    return L.concat(Rt.reverse());
  }
  /* a jump: the kicker ramp rises toward the lip, then there's a gap to clear */
  const jloc = (j, x, z) => { const dx = x - j.x, dz = z - j.z, c = Math.cos(j.a), s = Math.sin(j.a); return [dx * c + dz * s, -dx * s + dz * c]; };
  const jworld = (j, u, v) => { const c = Math.cos(j.a), s = Math.sin(j.a); return [j.x + u * c - v * s, j.z + u * s + v * c]; };
  function rampH(j, x, z) { const [u, v] = jloc(j, x, z); return u > -j.L && u < 0 && Math.abs(v) < j.w / 2 ? j.rise * Math.pow((u + j.L) / j.L, 1.5) : 0; }
  Object.values(COURSES).forEach(list => list.forEach(H => {
    if (H.path && !H.poly) H.poly = lane(H.path, H.w || 2.6);
    if (H.spinner) H.spinners = [H.spinner];
    if (H.mill) { H.mill.z = H.mill.z || 0; if (H.mill.zf == null) H.mill.zf = H.mill.z + 1.27; }
    if (H.jumps) {
      const base = H.h; H.h = (x, z) => { let y = base(x, z); for (const j of H.jumps) y += rampH(j, x, z); return y; };
      H.water = (H.water || []).concat(H.jumps.map(j => [jworld(j, 0, -j.w / 2), jworld(j, j.gap, -j.w / 2), jworld(j, j.gap, j.w / 2), jworld(j, 0, j.w / 2)]));
    }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of H.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    H.bb = { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 };
  }));
  let HOLES = MID, PAR = HOLES.map(H => H.par), PARS = sum(PAR), COURSE = 'mid';
  function setCourse(lv) { if (!COURSES[lv]) lv = 'mid'; COURSE = lv; HOLES = COURSES[lv]; PAR = HOLES.map(H => H.par); PARS = sum(PAR); }
  /* where to look from a spot: a few steps further along the hole's centre line, or the cup */
  function aimPoint(H, x, z, ahead) {
    if (!H.path) return H.cup;
    const P = H.path, proj = (px, pz) => { let best = 1e9, bs = 0, s = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / (L * L); t = Math.max(0, Math.min(1, t)); const d = Math.hypot(a[0] + dx * t - px, a[1] + dz * t - pz); if (d < best - 1e-6) { best = d; bs = s + t * L; } s += L; } return bs; };
    const s0 = proj(x, z) + (ahead || 3.2), sc = proj(H.cup[0], H.cup[1]);
    if (s0 >= sc - .5) return H.cup;
    let s = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s + L >= s0) { const t = (s0 - s) / L; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } s += L; }
    return H.cup;
  }

  const TH = {
    day: { sky: [0x2f9bff, 0xa8e4ff, 0xd8f4ff], ground: ['#62c95a', '#58bd50'], turf: ['#6fdc5f', '#5ccc52'], wall: 0xff4d5e, cap: 0xffffff, post: 0xffffff, knob: 0xffd23f, flag: '#ff3d6e',
      sun: [0xfff6e0, .55], sunDir: [-.5, .8, .4], hemi: [0xffffff, 0x9fc28a, .6], ink: '#1d1636', fogN: 50, fogF: 160 },
    gold: { sky: [0x55b4ff, 0xffd9a8, 0xfff0d8], ground: ['#a6d95a', '#98cc4e'], turf: ['#6bd85f', '#5ac956'], wall: 0xff9b3d, cap: 0xfff3dc, post: 0xfff3dc, knob: 0xff4d5e, flag: '#ffb020',
      sun: [0xffe6c0, .58], sunDir: [.7, .5, .45], hemi: [0xfff4e0, 0xb0b070, .58], ink: '#2a1838', fogN: 50, fogF: 160 },
    tropic: { sky: [0x18aaff, 0x8ff0ff, 0xd8fbff], ground: ['#ffe08a', '#ffd46b'], turf: ['#4fe08a', '#3ccf7a'], wall: 0x2ec4d6, cap: 0xffffff, post: 0xffffff, knob: 0xff6fa8, flag: '#ff4f9a', water: '#22d3ee',
      sun: [0xffffff, .55], sunDir: [-.3, .85, -.3], hemi: [0xffffff, 0xd8c890, .6], ink: '#14304a', fogN: 50, fogF: 170 },
    sunset: { sky: [0x6a4cff, 0xff9aa8, 0xffc08a], ground: ['#ffa463', '#f29458'], turf: ['#6fd95a', '#5ec94e'], wall: 0xe8583a, cap: 0xffd27a, post: 0xffd27a, knob: 0x7a46ff, flag: '#7a46ff', water: '#ff6a1f', wl: '#ffe14d', hz: 'lava', rim: 0x5a2a1e,
      sun: [0xffe0c0, .6], sunDir: [.7, .45, -.6], hemi: [0xffe8f0, 0xc08060, .55], ink: '#2a1236', fogN: 50, fogF: 160 },
    night: { sky: [0x140a36, 0x5a3aa8, 0x2a1660], ground: ['#2f8a5a', '#2a7d52'], turf: ['#4fd27a', '#42c26e'], wall: 0x6b3cff, cap: 0xffffff, post: 0x8a5cff, knob: 0xffffff, flag: '#3dffa2', neon: 1, water: '#2b1466', wl: '#b48cff', hz: 'void', rim: 0x8a5cff,
      sun: [0xc8c0ff, .4], sunDir: [-.4, .85, .3], hemi: [0xd8d0ff, 0x6a5aa0, .62], ink: '#0d0820', fogN: 40, fogF: 120 }
  };

  /* ================= game state ================= */
  const G = { state: 'idle', vs: 'bot', level: 'mid', bet: 0, hole: 0, strokes: 0, me: [], op: [], plan: [], opp: 'Bot', tok: 0, done: false, odone: false, oh: -1, on: 0, ob: null, shown: -1, hint: true, msg: '', k: 0, ok: 0, om: 0, first: 'me', host: true, adv: false, turnT: 0, otT: 0, otAt: 0, scPin: false, scAuto: false, wasMine: null };
  const O = { x: 0, z: 0, tx: 0, tz: 0, on: false, t: 0 };   // the other player's ball
  const B = { x: 0, z: 0, vx: 0, vz: 0, st: 'rest', t: 0, lx: 0, lz: 0, lip: 0, y: 0 };
  const AN = 200; // pieces in the aim line
  const A = { on: false, dx: 0, dz: -1, p: 0 };      // pointer aim
  const K = { on: false, a: 0, p: .4 };              // keyboard aim
  const C = { yaw: 0, pitch: .5, dist: 6, tx: 0, ty: 0, tz: 0, gyaw: 0, gp: .5, gd: 6, gx: 0, gy: 0, gz: 0, mode: 'follow', t: 0, k: 5 };
  const R = { ok: false, loading: null, on: false, hole: -1 };
  let simT = 0;

  /* ================= three.js setup ================= */
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
  function load3D() {
    if (R.loading) return R.loading;
    R.loading = (window.THREE ? Promise.resolve() : (window.DFC3 || (window.DFC3 = loadScript('vendor/three.min.js'))))
      .then(() => window.THREE.RoomEnvironment ? 0 : loadScript('vendor/RoomEnvironment.js'))
      .then(build3D)
      .catch(e => { console.error(e); $('gfLoad').textContent = 'The course could not load here. Check your connection, or try a browser with WebGL switched on.'; R.loading = null; });
    return R.loading;
  }

  let seed = 1; const rr = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  const TX = {};
  function tex(key, make, srgb) {
    if (TX[key]) return TX[key];
    const T = R.T, t = new T.CanvasTexture(make()); t.wrapS = t.wrapT = T.RepeatWrapping;
    if (srgb !== false) t.encoding = T.sRGBEncoding; t.anisotropy = R.aniso; return (TX[key] = t);
  }
  /* ---------- cartoon textures, drawn once ---------- */
  function wrapDraw(g, S, x, y, r, fn) { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox + r > 0 && x + ox - r < S && y + oy + r > 0 && y + oy - r < S) fn(x + ox, y + oy); }
  function tuft(g, x, y, s, col) {
    g.strokeStyle = col; g.lineWidth = s * .28; g.lineCap = 'round'; g.beginPath();
    g.moveTo(x - s * .5, y); g.quadraticCurveTo(x - s * .45, y - s * .5, x - s * .7, y - s * .9);
    g.moveTo(x, y); g.lineTo(x, y - s * 1.1);
    g.moveTo(x + s * .5, y); g.quadraticCurveTo(x + s * .45, y - s * .5, x + s * .7, y - s * .9); g.stroke();
  }
  function turfCanvas(a, b) {
    seed = 5; const S = 512, c = cnv(S), g = c.getContext('2d');
    for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? b : a; g.fillRect(k * S / 4, 0, S / 4, S); }
    for (let i = 0; i < 70; i++) { const x = rr() * S, y = rr() * S, s = 7 + rr() * 6; wrapDraw(g, S, x, y, s, (px, py) => tuft(g, px, py, s, shade(rr() < .5 ? a : b, -26))); }
    for (let i = 0; i < 40; i++) { const x = rr() * S, y = rr() * S; g.fillStyle = shade(a, 34); g.beginPath(); g.arc(x, y, 1.8 + rr() * 1.5, 0, 7); g.fill(); }
    return c;
  }
  function groundCanvas(a, b) {
    seed = 21; const S = 512, c = cnv(S), g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) { const x = rr() * S, y = rr() * S, r = 22 + rr() * 50; wrapDraw(g, S, x, y, r, (px, py) => { g.fillStyle = b; g.beginPath(); g.ellipse(px, py, r, r * .6, 0, 0, 7); g.fill(); }); }
    for (let i = 0; i < 70; i++) { const x = rr() * S, y = rr() * S, s = 8 + rr() * 7; wrapDraw(g, S, x, y, s, (px, py) => tuft(g, px, py, s, shade(a, -30))); }
    return c;
  }
  function sandCanvas() {
    seed = 23; const S = 256, c = cnv(S), g = c.getContext('2d'); g.fillStyle = '#ffd86b'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 110; i++) { g.fillStyle = rr() < .7 ? '#f0bf45' : '#fff1b0'; g.beginPath(); g.arc(rr() * S, rr() * S, 2 + rr() * 2.5, 0, 7); g.fill(); }
    return c;
  }
  function waterCanvas(base, lightCol) {
    seed = 27; const S = 512, c = cnv(S), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, S, S);
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = rr() * S, y = rr() * S, w = 26 + rr() * 34, light = rr() < .7;
      wrapDraw(g, S, x, y, w, (px, py) => {
        g.strokeStyle = light ? (lightCol || 'rgba(255,255,255,.75)') : shade(base, -30); g.lineWidth = light ? 5 : 4; g.beginPath();
        g.moveTo(px - w / 2, py); g.quadraticCurveTo(px - w / 4, py - 9, px, py); g.quadraticCurveTo(px + w / 4, py + 9, px + w / 2, py); g.stroke();
      });
    }
    return c;
  }
  function ballCanvas(band, dot) {
    const c = cnv(256, 128), g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = band || '#ff3d7f'; g.fillRect(0, 56, 256, 16);
    g.fillStyle = dot || '#ffd23f'; for (let x = 16; x < 256; x += 64) { g.beginPath(); g.arc(x, 30, 7, 0, 7); g.fill(); g.beginPath(); g.arc(x + 32, 98, 7, 0, 7); g.fill(); }
    return c;
  }
  function hazardCanvas() {
    const c = cnv(256, 64), g = c.getContext('2d'); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#2a1d4a';
    for (let x = -64; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); }
    return c;
  }
  function chevronCanvas() {
    const c = cnv(128, 64), g = c.getContext('2d'); g.clearRect(0, 0, 128, 64);
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(20, 8); g.lineTo(78, 32); g.lineTo(20, 56); g.lineTo(40, 32); g.closePath();
    g.strokeStyle = '#1d1636'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#fff'; g.fill();
    return c;
  }
  function glowCanvas(col) { const c = cnv(128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(.35, col.replace(/[\d.]+\)$/, '.35)')); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; }
  function sunCanvas(col, rim) {
    const c = cnv(256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 40, 128, 128, 128);
    gr.addColorStop(0, rim); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = col; g.beginPath(); g.arc(128, 128, 54, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(110, 108, 16, 0, 7); g.fill();
    return c;
  }
  function cloudCanvas(k) {
    seed = k; const c = cnv(512, 256), g = c.getContext('2d'), B = [];
    for (let i = 0; i < 7; i++) { const t = i / 6; B.push([90 + t * 330, 150 - Math.sin(t * Math.PI) * (40 + rr() * 30), 38 + Math.sin(t * Math.PI) * 40 + rr() * 14]); }
    const blob = (dy, grow, col) => { g.fillStyle = col; for (const [x, y, r] of B) { g.beginPath(); g.arc(x, y + dy, r + grow, 0, 7); g.fill(); } g.fillRect(90, 150 + dy - grow, 330, 40 + grow * 2); };
    blob(0, 5, 'rgba(120,170,230,.55)'); blob(10, 0, '#d7ebff'); blob(0, 0, '#ffffff');
    return c;
  }
  function flagCanvas(col, n) {
    const c = cnv(256, 160), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 74, 50, 0, 7); g.fill();
    g.fillStyle = '#1d1636'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 76px Rubik, Arial, sans-serif'; g.fillText(String(n), 128, 78);
    g.strokeStyle = '#1d1636'; g.lineWidth = 10; g.strokeRect(0, 0, 256, 160); return c;
  }
  function windowsCanvas(k) {
    seed = k; const c = cnv(128, 256), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
    for (let y = 12; y < 250; y += 22) for (let x = 10; x < 120; x += 22) if (rr() < .5) { g.fillStyle = ['#ffd23f', '#ff8ad8', '#7cf7ff', '#ffe9a8'][rr() * 4 | 0]; rrect(g, x, y, 12, 14, 3); g.fill(); }
    return c;
  }
  function signCanvas() {
    const c = cnv(1024, 256), g = c.getContext('2d'); g.clearRect(0, 0, 1024, 256);
    g.font = '900 150px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = '#1d1636'; g.lineWidth = 26; g.strokeText('Dead Fresh', 512, 128);
    g.shadowColor = '#3dffa2'; g.shadowBlur = 30; g.fillStyle = '#c6f42d'; g.fillText('Dead Fresh', 512, 128);
    g.shadowBlur = 0; g.fillStyle = '#f4ffd0'; g.fillText('Dead Fresh', 512, 122);
    return c;
  }
  function labelCanvas(t) {
    const c = cnv(256, 64), g = c.getContext('2d'); g.font = 'bold 30px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#1d1636'; rrect(g, 6, 6, 244, 52, 26); g.fill(); g.fillStyle = '#ff9ad5'; g.fillText(t.slice(0, 14), 128, 33); return c;
  }
  function kickCanvas() {
    const c = cnv(128, 64), g = c.getContext('2d'); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ff4fa3'; g.beginPath(); g.moveTo(24, 6); g.lineTo(70, 32); g.lineTo(24, 58); g.lineTo(46, 32); g.closePath(); g.fill();
    g.fillStyle = 'rgba(29,22,54,.25)'; g.fillRect(0, 0, 128, 4); g.fillRect(0, 60, 128, 4); return c;
  }
  function boostCanvas() {
    const c = cnv(128, 64), g = c.getContext('2d'); g.fillStyle = '#132a4a'; g.fillRect(0, 0, 128, 64);
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(26, 8); g.lineTo(74, 32); g.lineTo(26, 56); g.lineTo(44, 32); g.closePath();
    g.shadowColor = '#7cf7ff'; g.shadowBlur = 12; g.fillStyle = '#7cf7ff'; g.fill(); g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(32, 16); g.lineTo(64, 32); g.lineTo(32, 48); g.lineTo(42, 32); g.closePath(); g.fill();
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 59, 128, 5); return c;
  }
  function tubeTag(t, col) {
    const c = cnv(256, 86), g = c.getContext('2d'); g.fillStyle = '#1d1636'; rrect(g, 6, 6, 244, 74, 30); g.fill();
    g.fillStyle = col; g.font = '900 46px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 46); return c;
  }
  function gradCanvas() {
    const c = cnv(4, 1), g = c.getContext('2d');
    ['#8c8c8c', '#8c8c8c', '#cfcfcf', '#ffffff'].forEach((v, k) => { g.fillStyle = v; g.fillRect(k, 0, 1, 1); });
    return c;
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function shade(hex, v) { const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, c + v | 0)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }

  /* toon material: flat colour bands instead of realistic shading */
  const Mt = o => new R.T.MeshToonMaterial(Object.assign({ gradientMap: R.grad }, o));
  /* ink outlines: a slightly bigger copy of each solid, drawn inside-out in dark ink */
  const inkT = s => Math.min(.026 + .011 * s, Math.max(.012, .3 * s));
  function inkMat(T) { return R.inkMats[R.inkCol] || (R.inkMats[R.inkCol] = new T.MeshBasicMaterial({ color: new T.Color(R.inkCol).convertSRGBToLinear(), side: T.BackSide })); }
  function inkMesh(o, t) {
    const T = R.T, g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const sz = g.boundingBox.getSize(new T.Vector3()), c = g.boundingBox.getCenter(new T.Vector3());
    const ws = Math.max(sz.x * o.scale.x, sz.y * o.scale.y, sz.z * o.scale.z), th = t || inkT(ws);
    const m = new T.Mesh(g, inkMat(T)); m.userData.ink = 1;
    const k = (s, sc) => s * sc > 1e-4 ? (s * sc + 2 * th) / (s * sc) : 1;
    m.scale.set(k(sz.x, o.scale.x), k(sz.y, o.scale.y), k(sz.z, o.scale.z));
    m.position.set(c.x * (1 - m.scale.x), c.y * (1 - m.scale.y), c.z * (1 - m.scale.z));
    o.add(m); return m;
  }
  function inkInst(o, t) {
    const T = R.T, g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const sz = g.boundingBox.getSize(new T.Vector3()), c = g.boundingBox.getCenter(new T.Vector3());
    const m = new T.InstancedMesh(g, inkMat(T), o.count); m.userData.ink = 1;
    const M = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), s2 = new T.Vector3(), d = new T.Vector3();
    for (let k = 0; k < o.count; k++) {
      o.getMatrixAt(k, M); M.decompose(p, q, s);
      const w = [sz.x * s.x, sz.y * s.y, sz.z * s.z], th = t || inkT(Math.max(...w)), f = (a, b) => b > 1e-4 ? (b + 2 * th) / b : 1;
      s2.set(s.x * f(0, w[0]), s.y * f(0, w[1]), s.z * f(0, w[2]));
      d.set((s.x - s2.x) * c.x, (s.y - s2.y) * c.y, (s.z - s2.z) * c.z).applyQuaternion(q);
      M.compose(p.add(d), q, s2); m.setMatrixAt(k, M);
    }
    o.parent.add(m); return m;
  }
  function inkAll(root) {
    const list = [];
    root.traverse(o => {
      if (!o.isMesh || o.userData.ink || o.userData.noInk) return;
      const m = o.material; if (Array.isArray(m) ? false : (m.transparent || m.side === R.T.DoubleSide || m.isShaderMaterial)) return;
      list.push(o);
    });
    for (const o of list) o.isInstancedMesh ? inkInst(o) : inkMesh(o);
  }
  const noInk = (...a) => a.forEach(o => { o.userData.noInk = 1; });

  function build3D() {
    const T = window.THREE, wrap = $('gfs'), cv = $('gfc');
    let rd;
    try { rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { $('gfLoad').textContent = 'Your browser has 3D (WebGL) switched off, so the course can’t be drawn here.'; return; }
    const small = Math.min(screen.width, screen.height) < 700;
    R.pr = small ? Math.min(2, devicePixelRatio || 1) : Math.min(2, Math.max(1.5, devicePixelRatio || 1));
    rd.setPixelRatio(R.pr);
    rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.NoToneMapping;
    rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
    const sc = new T.Scene();
    const cam = new T.PerspectiveCamera(45, 1, .05, 400);
    Object.assign(R, { T, rd, sc, cam, cv, wrap, small, aniso: rd.capabilities.getMaxAnisotropy(), ok: true, ray: new T.Raycaster(), v2: new T.Vector2(), m4: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), v3: new T.Vector3(), s3: new T.Vector3(), inkMats: {}, inkCol: '#1d1636' });
    const gm = new T.CanvasTexture(gradCanvas()); gm.minFilter = gm.magFilter = T.NearestFilter; gm.generateMipmaps = false; R.grad = gm;

    // the ball, the aim arrow and the effects live across holes
    R.ball = new T.Mesh(new T.SphereGeometry(BR, 40, 28), Mt({ color: 0xffffff, map: tex('ball', () => ballCanvas()) }));
    R.ball.castShadow = true; sc.add(R.ball); inkMesh(R.ball, .024);
    R.ring = new T.Mesh(new T.RingGeometry(BR * 1.7, BR * 2.15, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false }));
    R.ring.renderOrder = 3; sc.add(R.ring);
    const chev = tex('chev', chevronCanvas); chev.wrapT = T.ClampToEdgeWrapping;
    // a ribbon that lies on the green, so the aim line follows hills and ramps all the way to the cup
    const ag = new T.BufferGeometry(), ai = []; for (let k = 0; k < AN; k++) ai.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    ag.setAttribute('position', new T.BufferAttribute(new Float32Array((AN + 1) * 6), 3)); ag.setAttribute('uv', new T.BufferAttribute(new Float32Array((AN + 1) * 4), 2)); ag.setIndex(ai);
    R.arrow = new T.Mesh(ag, new T.MeshBasicMaterial({ map: chev, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, color: 0x3dffa2 })); R.arrow.frustumCulled = false; R.aimKey = '';
    const band = new T.Mesh(ag, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .34, depthTest: false, depthWrite: false, side: T.DoubleSide })); band.renderOrder = 9; band.frustumCulled = false; R.arrow.add(band); // a pale strip under the arrows so they stand out on the grass
    R.arrow.renderOrder = 10; R.arrow.visible = false; sc.add(R.arrow);
    R.ghost = new T.Mesh(new T.SphereGeometry(BR, 40, 28), Mt({ color: 0xffffff, map: tex('ball2', () => ballCanvas('#2d9bff', '#ff4fa3')) }));
    R.ghost.visible = false; R.ghost.castShadow = true; sc.add(R.ghost); inkMesh(R.ghost, .024);
    R.ghostTag = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false })); R.ghostTag.scale.set(.9, .225, 1); R.ghostTag.renderOrder = 11; R.ghostTag.visible = false; sc.add(R.ghostTag);
    // particles: splashes and confetti
    const N = 420, pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 3), 3));
    R.parts = new T.Points(pg, new T.PointsMaterial({ size: .11, vertexColors: true, transparent: true, depthWrite: false, map: tex('dot', () => glowCanvas('rgba(255,255,255,1)')) }));
    R.parts.frustumCulled = false; sc.add(R.parts); R.pv = []; R.pN = N;
    linearize(sc);

    new ResizeObserver(resize).observe(wrap); resize();
    bindInput();
    loadHole(G.state === 'idle' ? 0 : G.hole);
    $('gfLoad').hidden = true;
    if (G.state === 'play' && R.hole === G.hole) camIntro();
    else { C.mode = 'idle'; }
    if (R.on) loop();
  }
  /* material colours are written as sRGB hex; the renderer works in linear light */
  const LIN = new WeakSet();
  function linearize(root) {
    root.traverse(o => {
      if (o.isInstancedMesh && o.instanceColor && !LIN.has(o.instanceColor)) { LIN.add(o.instanceColor); const a = o.instanceColor.array; for (let k = 0; k < a.length; k++) a[k] = a[k] < .04045 ? a[k] / 12.92 : Math.pow((a[k] + .055) / 1.055, 2.4); o.instanceColor.needsUpdate = true; }
      for (const m of [].concat(o.material || [])) {
        if (LIN.has(m) || o.userData.ink) continue; LIN.add(m);
        if (m.color && !m.isShaderMaterial && !m.isPointsMaterial && !m.isSpriteMaterial) m.color.convertSRGBToLinear();
        if (m.emissive) m.emissive.convertSRGBToLinear();
      }
    });
  }
  function resize() {
    if (!R.ok) return; const w = R.wrap.clientWidth, h = R.wrap.clientHeight; if (!w || !h) return;
    R.rd.setSize(w, h, false); R.cam.aspect = w / h; R.cam.updateProjectionMatrix();
  }

  /* ---------- building a hole ---------- */
  function loadHole(i) {
    if (!R.ok) return;
    if (R.grp) {
      const keep = new Set(Object.values(TX)), inkM = new Set(Object.values(R.inkMats));
      R.sc.remove(R.grp); R.grp.traverse(o => { if (o.geometry && !o.userData.ink) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (inkM.has(m)) return; for (const k of ['map', 'emissiveMap']) if (m[k] && !keep.has(m[k]) && m[k] !== R.wnorm) m[k].dispose(); m.dispose(); }); });
      if (R.wnorm) { R.wnorm.dispose(); R.wnorm = null; }
    }
    R.hole = i; const T = R.T, H = HOLES[i], th = TH[H.th], grp = new T.Group(); R.grp = grp; R.sc.add(grp);
    const h = H.h, bb = H.bb, M = R.m4, Q = R.q, E = R.e, P3 = R.v3, S3 = R.s3, lin = c => new T.Color(c).convertSRGBToLinear();
    R.inkCol = th.ink;
    CO.segs = []; CO.circ = []; CO.water = H.water || []; CO.sand = H.sand || []; R.anim = [];

    // sky, fog, light
    const sky = new T.Mesh(new T.SphereGeometry(300, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new T.Color(th.sky[0]) }, b: { value: new T.Color(th.sky[1]) }, c: { value: new T.Color(th.sky[2]) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 vP; void main(){ float y = vP.y; vec3 col = y > 0.0 ? mix(b, a, pow(min(1.0, y * 1.6), 0.7)) : mix(b, c, min(1.0, -y * 3.0)); gl_FragColor = vec4(col, 1.0); }'
    }));
    sky.renderOrder = -10; grp.add(sky);
    R.sc.fog = new T.Fog(lin(th.sky[1]), th.fogN || 45, th.fogF || 150);
    const sd = new T.Vector3(...th.sunDir).normalize();
    const sun = new T.DirectionalLight(lin(th.sun[0]), th.sun[1]);
    sun.position.set(bb.cx + sd.x * 40, sd.y * 40, bb.cz + sd.z * 40); sun.target.position.set(bb.cx, 0, bb.cz);
    sun.castShadow = true; const ss = R.small ? 1024 : 2048; sun.shadow.mapSize.set(ss, ss);
    const sr = bb.r + 4; Object.assign(sun.shadow.camera, { left: -sr, right: sr, top: sr, bottom: -sr, near: 5, far: 90 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 2; grp.add(sun, sun.target);
    grp.add(new T.HemisphereLight(lin(th.hemi[0]), lin(th.hemi[1]), th.hemi[2]));
    const sunS = new T.Sprite(new T.SpriteMaterial({ map: tex('sun' + H.th, () => H.th === 'night' ? sunCanvas('#fff6d0', 'rgba(200,190,255,.45)') : sunCanvas(H.th === 'sunset' ? '#ffd07a' : '#fff27a', 'rgba(255,250,200,.6)')), transparent: true, depthWrite: false, fog: false }));
    sunS.position.set(bb.cx + sd.x * 200, Math.max(24, sd.y * 120), bb.cz + sd.z * 200); sunS.scale.set(46, 46, 1); grp.add(sunS);

    // the green: a fine grid cut to the course outline, with a real cup cut out of it
    let mnh = 1e9;
    const gx0 = Math.floor((bb.x0 - .5) / CELL) * CELL, gz0 = Math.floor((bb.z0 - .5) / CELL) * CELL;
    const nx = Math.ceil((bb.x1 + .5 - gx0) / CELL), nz = Math.ceil((bb.z1 + .5 - gz0) / CELL);
    const pos = [], uv = [], idx = [], vid = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const addV = (x, z) => { const k = pos.length / 3, y = h(x, z); mnh = Math.min(mnh, y); pos.push(x, y, z); uv.push(x / 4, z / 4); return k; };
    const V = (i, j) => { const k = j * (nx + 1) + i; if (vid[k] < 0) vid[k] = addV(gx0 + i * CELL, gz0 + j * CELL); return vid[k]; };
    const tri = (a, b, c) => {
      const cr = (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2]);
      if (cr >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    const CR = 4, [cx, cz] = H.cup, ci = Math.floor((cx - gx0) / CELL), cj = Math.floor((cz - gz0) / CELL);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (i >= ci - CR && i <= ci + CR && j >= cj - CR && j <= cj + CR) continue;
      const mx = gx0 + (i + .5) * CELL, mz = gz0 + (j + .5) * CELL;
      if (!pip(H.poly, mx, mz) && polyD(H.poly, mx, mz) > .22) continue;
      const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1);
      if ((i + j) % 2) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
    }
    const ring = [];
    for (let i = ci - CR; i <= ci + CR; i++) ring.push([i, cj - CR]);
    for (let j = cj - CR; j <= cj + CR; j++) ring.push([ci + CR + 1, j]);
    for (let i = ci + CR + 1; i >= ci - CR + 1; i--) ring.push([i, cj + CR + 1]);
    for (let j = cj + CR + 1; j >= cj - CR + 1; j--) ring.push([ci - CR, j]);
    const outer = ring.map(([i, j]) => V(i, j)), inner = ring.map(([i, j]) => { const a = Math.atan2(gz0 + j * CELL - cz, gx0 + i * CELL - cx); return addV(cx + Math.cos(a) * CUP, cz + Math.sin(a) * CUP); });
    for (let k = 0; k < ring.length; k++) { const k1 = (k + 1) % ring.length; tri(outer[k], outer[k1], inner[k1]); tri(outer[k], inner[k1], inner[k]); }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); gg.setIndex(idx); gg.computeVertexNormals();
    const green = new T.Mesh(gg, Mt({ map: tex('turf' + H.th, () => turfCanvas(th.turf[0], th.turf[1])) })); green.receiveShadow = true; grp.add(green);
    R.gy = mnh - .16;
    // a white chalk ring round the cup
    const cupRing = new T.Mesh(new T.RingGeometry(CUP, CUP + .05, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const cyc = h(cx, cz); cupRing.position.set(cx, cyc + .004, cz); grp.add(cupRing);

    // the ground around the course
    const gt = tex('gnd' + H.th, () => groundCanvas(th.ground[0], th.ground[1])).clone(); gt.needsUpdate = true; gt.repeat.set(30, 30);
    const ground = new T.Mesh(new T.CircleGeometry(160, 64).rotateX(-Math.PI / 2), Mt({ map: gt }));
    ground.position.set(bb.cx, R.gy, bb.cz); ground.receiveShadow = true; grp.add(ground);
    noInk(sky, green, ground, cupRing);

    // walls: short pieces that follow the slope, with a cap rail and corner posts
    const neon = th.neon, pieces = [], corners = [];
    const edgeN = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let nxx = dz / L, nzz = -dx / L; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (pip(H.poly, mx + nxx * .05, mz + nzz * .05)) { nxx = -nxx; nzz = -nzz; } return [nxx, nzz, dx / L, dz / L, L]; };
    const N = H.poly.map((a, k) => edgeN(a, H.poly[(k + 1) % H.poly.length]));
    H.poly.forEach((a, k) => {
      const b = H.poly[(k + 1) % H.poly.length], [nxx, nzz, ux, uz, L] = N[k];
      CO.segs.push([a[0], a[1], b[0], b[1], .7]);
      const n = Math.ceil(L / .55), l = L / n;
      for (let s = 0; s < n; s++) {
        const x0 = a[0] + ux * l * s, z0 = a[1] + uz * l * s, x1 = x0 + ux * l, z1 = z0 + uz * l, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        pieces.push({ x: mx + nxx * WT / 2, z: mz + nzz * WT / 2, top: h(mx, mz) + WH, yaw: Math.atan2(-uz, ux), pitch: Math.atan2(h(x1, z1) - h(x0, z0), l), l });
      }
      const pn = N[(k + N.length - 1) % N.length], ax = pn[0] + nxx, az = pn[1] + nzz, al = Math.hypot(ax, az) || 1;
      corners.push({ x: a[0] + ax / al * WT * .5, z: a[1] + az / al * WT * .5, top: h(a[0], a[1]) + WH + .06 });
    });
    const wallMat = Mt({ color: th.wall }); R.wallMat = wallMat;
    const box = new T.BoxGeometry(1, 1, 1);
    const wall = new T.InstancedMesh(box, wallMat, pieces.length), cap = new T.InstancedMesh(box, neon ? new T.MeshBasicMaterial({ color: 0xffffff }) : Mt({ color: th.cap }), pieces.length);
    const neonCols = [0x3dffa2, 0x2de2e6, 0xff4fa3, 0xffd23f].map(c => new T.Color(c));
    pieces.forEach((p, k) => {
      const hgt = p.top - R.gy;
      E.set(0, p.yaw, p.pitch, 'YZX'); Q.setFromEuler(E);
      M.compose(P3.set(p.x, R.gy + hgt / 2, p.z), Q, S3.set(p.l + .03, hgt, WT)); wall.setMatrixAt(k, M);
      M.compose(P3.set(p.x, p.top + .035, p.z), Q, S3.set(p.l + .03, .07, WT + .07)); cap.setMatrixAt(k, M);
      if (neon) cap.setColorAt(k, neonCols[Math.floor(k / 6) % neonCols.length]);
    });
    wall.castShadow = wall.receiveShadow = true; cap.castShadow = !neon; cap.receiveShadow = true; grp.add(wall, cap);
    if (neon) {
      const halo = new T.InstancedMesh(box, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false }), pieces.length);
      pieces.forEach((p, k) => { E.set(0, p.yaw, p.pitch, 'YZX'); Q.setFromEuler(E); M.compose(P3.set(p.x, p.top + .04, p.z), Q, S3.set(p.l + .06, .2, WT + .24)); halo.setMatrixAt(k, M); halo.setColorAt(k, neonCols[Math.floor(k / 6) % neonCols.length]); });
      grp.add(halo);
    }
    const post = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 20), Mt({ color: th.post }), corners.length);
    const knob = new T.InstancedMesh(new T.SphereGeometry(1, 20, 14), neon ? new T.MeshBasicMaterial({ color: 0xffffff }) : Mt({ color: th.knob }), corners.length);
    corners.forEach((c, k) => {
      const hgt = c.top - R.gy, r = WT * .66;
      M.compose(P3.set(c.x, R.gy + hgt / 2, c.z), Q.identity(), S3.set(r, hgt, r)); post.setMatrixAt(k, M);
      M.compose(P3.set(c.x, c.top + .07, c.z), Q.identity(), S3.set(r * .85, r * .85, r * .85)); knob.setMatrixAt(k, M);
      if (neon) knob.setColorAt(k, neonCols[k % neonCols.length]);
    });
    post.castShadow = knob.castShadow = true; grp.add(post, knob);

    // cup, liner and flag
    const cy = cyc;
    const liner = new T.Mesh(new T.CylinderGeometry(CUP, CUP, .42, 40, 1, true), Mt({ color: 0xffffff, side: T.BackSide }));
    liner.position.set(cx, cy - .2, cz); grp.add(liner);
    const pit = new T.Mesh(new T.CylinderGeometry(CUP * .99, CUP * .99, .22, 40, 1, true), new T.MeshBasicMaterial({ color: 0x1d1636, side: T.BackSide }));
    pit.position.set(cx, cy - .3, cz); grp.add(pit);
    const floor = new T.Mesh(new T.CircleGeometry(CUP, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x120c24 })); floor.position.set(cx, cy - .41, cz); grp.add(floor);
    noInk(liner, pit, floor);
    const flag = new T.Group(); flag.position.set(cx, cy - .3, cz);
    const pole = new T.Mesh(new T.CylinderGeometry(.035, .035, 2.05, 12), Mt({ color: 0xffffff }));
    pole.position.y = 1.02; pole.castShadow = true; flag.add(pole);
    const topBall = new T.Mesh(new T.SphereGeometry(.075, 16, 12), Mt({ color: 0xffd23f })); topBall.position.y = 2.08; flag.add(topBall);
    const clothG = new T.PlaneGeometry(.8, .52, 16, 6).translate(.4, 0, 0);
    const cloth = new T.Mesh(clothG, Mt({ map: tex('flag' + i, () => flagCanvas(th.flag, i + 1)), side: T.DoubleSide }));
    cloth.position.y = 1.76; cloth.castShadow = true; flag.add(cloth);
    clothG.userData.base = Float32Array.from(clothG.attributes.position.array);
    grp.add(flag); R.flag = flag; R.cloth = cloth; R.flagUp = 0;

    // water and sand
    const shapeMesh = (P, mat, lift) => {
      const s = new T.Shape(P.map(([x, z]) => new T.Vector2(x, -z))), g = new T.ShapeGeometry(s, 16).rotateX(-Math.PI / 2);
      const p = g.attributes.position, uvs = g.attributes.uv; for (let k = 0; k < p.count; k++) { p.setY(k, h(p.getX(k), p.getZ(k)) + lift); uvs.setXY(k, p.getX(k) / 4, p.getZ(k) / 4); }
      g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.receiveShadow = true; m.userData.noInk = 1; grp.add(m); return m;
    };
    R.wnorm = null;
    if (CO.water.length || H.th === 'tropic') { const wt = tex('water' + H.th, () => waterCanvas(th.water || '#1fd2e8', th.wl)).clone(); wt.needsUpdate = true; R.wnorm = wt; }
    if (CO.water.length) {
      const wm = th.hz && th.hz !== 'water' ? new T.MeshBasicMaterial({ map: R.wnorm, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) : Mt({ map: R.wnorm, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      for (const P of CO.water) {
        shapeMesh(P, wm, .012);
        const rim = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); rim.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), L }); }
        const rm = new T.InstancedMesh(box, Mt({ color: th.rim || 0xffffff }), rim.length);
        rim.forEach((r, k) => { E.set(0, r.yaw, 0); Q.setFromEuler(E); M.compose(P3.set(r.x, h(r.x, r.z) + .025, r.z), Q, S3.set(r.L + .18, .05, .18)); rm.setMatrixAt(k, M); });
        rm.receiveShadow = true; grp.add(rm);
      }
    }
    for (const P of CO.sand) shapeMesh(P, Mt({ map: tex('sand', sandCanvas), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), .008);

    // obstacles
    for (const [px, pz, r] of H.posts || []) {
      CO.circ.push([px, pz, r, .7, 0]);
      const y = h(px, pz), m = new T.Mesh(new T.CylinderGeometry(r, r * 1.04, .55, 28), Mt({ color: th.cap }));
      m.position.set(px, y + .2, pz); m.castShadow = m.receiveShadow = true; grp.add(m);
      const stripe = new T.Mesh(new T.CylinderGeometry(r * 1.01, r * 1.01, .12, 28), Mt({ color: th.wall })); stripe.position.set(px, y + .26, pz); stripe.userData.noInk = 1; grp.add(stripe);
      const top = new T.Mesh(new T.SphereGeometry(r * .8, 20, 12), Mt({ color: th.knob })); top.position.set(px, y + .5, pz); top.castShadow = true; grp.add(top);
    }
    for (const b of H.blocks || []) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a), hw = b.w / 2, hd = b.d / 2, pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [b.x + u * ca - v * sa, b.z + u * sa + v * ca]);
      for (let k = 0; k < 4; k++) CO.segs.push([pts[k][0], pts[k][1], pts[(k + 1) % 4][0], pts[(k + 1) % 4][1], .6]);
      const m = new T.Mesh(new T.BoxGeometry(b.w, .6, b.d), wallMat); m.position.set(b.x, h(b.x, b.z) + .16, b.z); m.rotation.y = -b.a; m.castShadow = m.receiveShadow = true; grp.add(m);
      const c2 = new T.Mesh(new T.BoxGeometry(b.w + .07, .07, b.d + .07), Mt({ color: th.cap })); c2.position.set(b.x, h(b.x, b.z) + .49, b.z); c2.rotation.y = -b.a; grp.add(c2);
    }
    R.bumpers = [];
    for (const [px, pz, r] of H.bumpers || []) {
      CO.circ.push([px, pz, r, 1.25, 1]);
      const y = h(px, pz), m = new T.Mesh(new T.CylinderGeometry(r, r, .34, 32), Mt({ color: 0xffffff }));
      m.position.set(px, y + .13, pz); m.castShadow = true; grp.add(m);
      const dome = new T.Mesh(new T.SphereGeometry(r * .62, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), Mt({ color: 0xffd23f })); dome.position.set(px, y + .3, pz); grp.add(dome);
      const tor = new T.Mesh(new T.TorusGeometry(r, .075, 14, 40).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff4fa3 }));
      tor.position.set(px, y + .2, pz); tor.userData.noInk = 1; grp.add(tor);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: tex('pglow', () => glowCanvas('rgba(255,79,163,1)')), transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      halo.position.set(px, y + .25, pz); halo.scale.set(r * 4, r * 4, 1); grp.add(halo);
      R.bumpers.push({ tor, halo, t: 0, x: px, z: pz, r });
    }
    R.sliders = [];
    for (const s of H.sliders || []) {
      const hz = Mt({ map: tex('haz', hazardCanvas) });
      const m = new T.Mesh(new T.BoxGeometry(s.w, .44, s.d), [wallMat, wallMat, Mt({ color: th.cap }), wallMat, hz, hz]);
      m.castShadow = m.receiveShadow = true; grp.add(m); R.sliders.push({ s, m });
    }
    R.spins = [];
    for (const sp of H.spinners || []) {
      const y = h(sp.x, sp.z), g = new T.Group(); g.position.set(sp.x, y, sp.z);
      const hub = new T.Mesh(new T.CylinderGeometry(.2, .24, .38, 24), Mt({ color: 0xffd23f })); hub.position.y = .17; hub.castShadow = true; g.add(hub);
      const bar = new T.Mesh(new T.BoxGeometry(sp.len * 2, .16, .16), Mt({ color: 0xff4fa3 })); bar.position.y = .15; bar.castShadow = true; g.add(bar);
      const glow = new T.Mesh(new T.BoxGeometry(sp.len * 2 + .02, .04, .18), new T.MeshBasicMaterial({ color: 0x7cf7ff })); glow.position.y = .25; glow.userData.noInk = 1; g.add(glow);
      grp.add(g); R.spins.push({ s: sp, g });
    }
    R.mill = null;
    if (H.mill) {
      const m = H.mill, y = h(m.x, m.z), g = new T.Group(); g.position.set(m.x, y, m.z);
      const wm = Mt({ color: 0xfff3dc }), red = Mt({ color: 0xff4d5e });
      const lb = new T.Mesh(new T.BoxGeometry(.8, 2.1, 2.2), wm); lb.position.set(-.9, .85, 0);
      const rb = lb.clone(); rb.position.x = .9;
      const top = new T.Mesh(new T.BoxGeometry(1.01, 1.55, 2.2), wm); top.position.set(0, 1.12, 0);
      const roof = new T.Mesh(new T.ConeGeometry(1.95, 1.5, 4), red); roof.rotation.y = Math.PI / 4; roof.position.y = 2.65;
      const arch = new T.Mesh(new T.BoxGeometry(1.15, .12, .08), Mt({ color: 0x7a4a2a })); arch.position.set(0, .4, 1.12);
      [lb, rb, top, roof].forEach(o => { o.castShadow = o.receiveShadow = true; g.add(o); }); g.add(arch);
      const win = Mt({ color: 0x7cd8ff, emissive: 0x2a6a9a, emissiveIntensity: .4 });
      for (const [wx, wy] of [[-.9, 1.25], [.9, 1.25]]) { const w = new T.Mesh(new T.BoxGeometry(.34, .42, .05), win); w.position.set(wx, wy, 1.11); g.add(w); }
      const blades = new T.Group(); blades.position.set(0, 1.95, 1.27);
      const hub = new T.Mesh(new T.CylinderGeometry(.17, .17, .18, 20).rotateX(Math.PI / 2), Mt({ color: 0xffd23f })); blades.add(hub);
      const bladeMat = Mt({ color: 0xffffff }), sparM = Mt({ color: 0x8a5532 });
      for (let k = 0; k < 4; k++) {
        const arm = new T.Group(); arm.rotation.z = k * Math.PI / 2;
        const spar = new T.Mesh(new T.BoxGeometry(.08, 1.75, .06), sparM); spar.position.y = -1.05; arm.add(spar);
        const sail = new T.Mesh(new T.BoxGeometry(.36, 1.5, .04), k % 2 ? bladeMat : red); sail.position.set(.15, -1.1, .03); arm.add(sail);
        [spar, sail].forEach(o => o.castShadow = true); blades.add(arm);
      }
      g.add(blades); grp.add(g); R.mill = { m, blades, y };
    }

    // a strip that lies on the ground: u along the direction a, v across it
    const draped = (o, u0, u1, w, segs, lift, ru) => {
      const pos = [], uv = [], idx = [];
      for (let k = 0; k <= segs; k++) { const u = u0 + (u1 - u0) * k / segs; for (const sd of [-1, 1]) { const [x, z] = jworld(o, u, sd * w / 2); pos.push(x, h(x, z) + lift, z); uv.push(k / segs * ru, sd > 0 ? 1 : 0); } }
      for (let k = 0; k < segs; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const fixUp = g => { const n = g.attributes.normal; let up = 0; for (let k = 0; k < n.count; k++) up += n.getY(k); if (up < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t2 = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t2; } g.computeVertexNormals(); } return g; };
    for (const j of H.jumps || []) {
      const kt = tex('kick', kickCanvas);
      const m = new T.Mesh(fixUp(draped(j, -j.L, -.001, j.w - .1, 16, .012, j.L / .55)), Mt({ map: kt, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.receiveShadow = true; m.userData.noInk = 1; grp.add(m);
      // the lip: a bright edge so you can see where it drops away
      const [lx, lz] = jworld(j, -.04, 0), lip = new T.Mesh(new T.BoxGeometry(.08, .06, j.w - .1), Mt({ color: 0xffffff }));
      lip.position.set(lx, h(lx, lz) + .01, lz); lip.rotation.y = -j.a; grp.add(lip);
      // a face under the lip, down to the gap
      const [fx, fz] = jworld(j, .02, 0), face = new T.Mesh(new T.BoxGeometry(.04, j.rise + .2, j.w - .1), Mt({ color: th.wall }));
      face.position.set(fx, h(fx, fz) + j.rise / 2 - .1, fz); face.rotation.y = -j.a; grp.add(face);
    }
    R.boostTex = null;
    for (const b of H.boosts || []) {
      const bt = R.boostTex || (R.boostTex = tex('boost', boostCanvas));
      const m = new T.Mesh(fixUp(draped(b, 0, b.len, b.w, 6, .014, b.len / .5)), new T.MeshBasicMaterial({ map: bt, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.userData.noInk = 1; grp.add(m);
    }
    for (const tb of H.tubes || []) {
      for (const [p, c, out] of [[tb.a, 0xff4fa3, 0], [tb.b, 0x3dffa2, 1]]) {
        const y = h(p[0], p[1]);
        const hole = new T.Mesh(new T.CircleGeometry(.34, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x120c24, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        hole.position.set(p[0], y + .006, p[1]); hole.userData.noInk = 1; grp.add(hole);
        const rim = new T.Mesh(new T.TorusGeometry(.37, .07, 12, 36).rotateX(Math.PI / 2), Mt({ color: c })); rim.position.set(p[0], y + .03, p[1]); grp.add(rim);
        const tag = new T.Sprite(new T.SpriteMaterial({ map: tex('tube' + out, () => tubeTag(out ? 'EXIT' : 'WARP', out ? '#3dffa2' : '#ff4fa3')), transparent: true, depthWrite: false }));
        tag.position.set(p[0], y + .62, p[1]); tag.scale.set(.9, .3, 1); grp.add(tag);
      }
    }

    deco(H, th, grp, i);
    linearize(grp);
    inkAll(grp);
    seed = 99 + i;
  }

  /* ---------- scenery around each hole ---------- */
  function scatter(H, n, r0, r1, margin, k, avoidTee) {
    seed = k; const out = [], bb = H.bb; let tries = 0;
    while (out.length < n && tries++ < n * 60) {
      const a = rr() * Math.PI * 2, r = r0 + rr() * (r1 - r0), x = bb.cx + Math.cos(a) * (bb.rx + r), z = bb.cz + Math.sin(a) * (bb.rz + r);
      if (pip(H.poly, x, z) || polyD(H.poly, x, z) < margin) continue;
      if (avoidTee && Math.hypot(x - H.tee[0], z - (H.tee[1] + 3)) < 6.5) continue;
      out.push([x, z, rr()]);
    }
    return out;
  }
  function fill(H, n, margin, k) {
    seed = k; const out = [], bb = H.bb; let tries = 0;
    while (out.length < n && tries++ < n * 80) {
      const x = bb.x0 - 1 + rr() * (bb.rx * 2 + 2), z = bb.z0 - 1 + rr() * (bb.rz * 2 + 2);
      if (pip(H.poly, x, z) || polyD(H.poly, x, z) < margin) continue;
      out.push([x, z, rr()]);
    }
    return out;
  }
  function deco(H, th, grp, hi) {
    const T = R.T, M = R.m4, Q = R.q, E = R.e, P3 = R.v3, S3 = R.s3, gy = R.gy, col = new T.Color();
    // lollipop trees: a trunk and one or two round canopies
    const trees = (pts, leaves, trunk, tall) => {
      if (!pts.length) return;
      const tg = new T.CylinderGeometry(.1, .16, 1, 10).translate(0, .5, 0), tr = new T.InstancedMesh(tg, Mt({ color: trunk }), pts.length);
      const cn = new T.InstancedMesh(new T.SphereGeometry(1, 24, 16), Mt({}), pts.length * 2);
      pts.forEach(([x, z, r], k) => {
        const s = .8 + r * .8, th2 = (1 + r * .6) * (tall || 1) * s;
        M.compose(P3.set(x, gy, z), Q.identity(), S3.set(s, th2 + .3, s)); tr.setMatrixAt(k, M);
        const big = s * (tall ? .85 : 1.05);
        M.compose(P3.set(x, gy + th2 + big * .7, z), Q.identity(), S3.set(big, big * (tall ? 1.5 : 1), big)); cn.setMatrixAt(k * 2, M);
        cn.setColorAt(k * 2, col.set(leaves[k % leaves.length]));
        const sm = big * .62, a = r * 9;
        M.compose(P3.set(x + Math.cos(a) * big * .7, gy + th2 + big * (tall ? 1.5 : 1.25), z + Math.sin(a) * big * .7), Q.identity(), S3.set(sm, sm * (tall ? 1.4 : 1), sm)); cn.setMatrixAt(k * 2 + 1, M);
        cn.setColorAt(k * 2 + 1, col.set(leaves[(k + 1) % leaves.length]));
      });
      tr.castShadow = cn.castShadow = true; cn.receiveShadow = true; grp.add(tr, cn);
    };
    const bushes = (pts, cols) => {
      if (!pts.length) return;
      const im = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), Mt({}), pts.length * 3);
      pts.forEach(([x, z, r], k) => { for (let j = 0; j < 3; j++) { const s = (.38 + r * .3) * (j ? .75 : 1), o = [[0, 0], [.42, .15], [-.38, .2]][j]; M.compose(P3.set(x + o[0], gy + s * .55, z + o[1]), Q.identity(), S3.set(s, s * .8, s)); im.setMatrixAt(k * 3 + j, M); im.setColorAt(k * 3 + j, col.set(cols[(k + j) % cols.length])); } });
      im.castShadow = true; grp.add(im);
    };
    const blooms = (pts, cols, size) => {
      if (!pts.length) return;
      const F = 12, im = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), Mt({}), pts.length * F);
      const bed = new T.InstancedMesh(new T.CylinderGeometry(1, 1.06, .14, 24), Mt({ color: 0x8a5532 }), pts.length);
      const leaf = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), Mt({ color: 0x2fae46 }), pts.length * 5);
      pts.forEach(([x, z, r], k) => {
        seed = k + 7; const br = .45 + r * .35, c = cols[k % cols.length], c2 = cols[(k + 1) % cols.length];
        M.compose(P3.set(x, gy + .03, z), Q.identity(), S3.set(br, 1, br)); bed.setMatrixAt(k, M);
        for (let j = 0; j < 5; j++) { const a = rr() * 6.3, d = rr() * br * .7, s = .12 + rr() * .06; M.compose(P3.set(x + Math.cos(a) * d, gy + .12 + s * .4, z + Math.sin(a) * d), Q.identity(), S3.set(s * 1.3, s * .8, s * 1.3)); leaf.setMatrixAt(k * 5 + j, M); }
        for (let j = 0; j < F; j++) { const a = rr() * 6.3, d = Math.sqrt(rr()) * br * .82, s = size * (.85 + rr() * .4); M.compose(P3.set(x + Math.cos(a) * d, gy + .2 + rr() * .1, z + Math.sin(a) * d), Q.identity(), S3.set(s, s * .85, s)); im.setMatrixAt(k * F + j, M); im.setColorAt(k * F + j, col.set(rr() < .7 ? c : c2)); }
      });
      leaf.castShadow = true; im.userData.noInk = 1; leaf.userData.noInk = 1; grp.add(bed, leaf, im);
    };
    const rocks = (pts, c, big) => {
      if (!pts.length) return;
      const im = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), Mt({ color: c }), pts.length);
      pts.forEach(([x, z, r], k) => { const s = (big || .5) * (.4 + r); E.set(r * 6, r * 9, r * 2); Q.setFromEuler(E); M.compose(P3.set(x, gy + s * .3, z), Q, S3.set(s * 1.3, s * .8, s)); im.setMatrixAt(k, M); });
      im.castShadow = im.receiveShadow = true; grp.add(im);
    };
    const clouds = n => {
      for (let k = 0; k < n; k++) {
        seed = 40 + k + hi * 9; const a = rr() * Math.PI * 2, d = 110 + rr() * 60;
        const sp = new T.Sprite(new T.SpriteMaterial({ map: tex('cloud' + (k % 3), () => cloudCanvas(5 + k % 3)), transparent: true, depthWrite: false, fog: false }));
        sp.position.set(H.bb.cx + Math.cos(a) * d, 22 + rr() * 30, H.bb.cz + Math.sin(a) * d); sp.scale.set(44 + rr() * 26, 22 + rr() * 12, 1); grp.add(sp);
      }
    };
    const house = (x, z, w, d, hh, wallC, roofC, yaw) => {
      const g = new T.Group(); g.position.set(x, gy, z); g.rotation.y = yaw || 0;
      const body = new T.Mesh(new T.BoxGeometry(w, hh, d), Mt({ color: wallC })); body.position.y = hh / 2;
      const roof = new T.Mesh(new T.ConeGeometry(Math.hypot(w, d) * .56, hh * .8, 4), Mt({ color: roofC })); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.45, 1, d / Math.hypot(w, d) * 1.45); roof.position.y = hh + hh * .4;
      const winM = Mt({ color: 0x7cd8ff });
      for (let k = -2; k <= 2; k++) { if (!k) continue; const wdw = new T.Mesh(new T.BoxGeometry(w * .11, hh * .34, .06), winM); wdw.position.set(k * w * .19, hh * .58, d / 2 + .01); g.add(wdw); }
      const door = new T.Mesh(new T.BoxGeometry(w * .12, hh * .55, .06), Mt({ color: 0x8a5532 })); door.position.set(0, hh * .275, d / 2 + .01); g.add(door);
      [body, roof].forEach(o => { o.castShadow = o.receiveShadow = true; g.add(o); }); grp.add(g);
    };
    if (H.th === 'day') {
      trees(scatter(H, 24, 2.5, 20, 2.6, 11 + hi, true), ['#3fc64a', '#5fd84e', '#2fae46', '#8be05a'], 0x8a5532);
      bushes(scatter(H, 14, 1, 6, 1.3, 21, true).concat(fill(H, H.path ? 10 : 0, 1.2, 23)), ['#2fae46', '#47c650']);
      blooms(scatter(H, 10, 1, 5, 1.3, 31, true), ['#ff4f7b', '#ffd23f', '#ffffff', '#b05cff'], .08);
      rocks(scatter(H, 8, 1.5, 10, 1.4, 51, true), 0xc9c3d8);
      house(H.bb.cx - 3, H.bb.z0 - 13, 9, 5, 3.2, 0xfff3dc, 0xff4d5e, 0);
      clouds(9);
    } else if (H.th === 'gold') {
      trees(scatter(H, 22, 2.5, 20, 2.6, 12 + hi, true), ['#ff9b3d', '#ffc93d', '#ff6a3d', '#9bd24a'], 0x8a5532);
      const rows = []; for (let k = 0; k < 4; k++) for (let j = 0; j < 9; j++) rows.push([H.bb.x1 + 3.4 + k * 1.9, H.bb.z0 + 1 + j * 1.9, (k + j) % 3 / 3]);
      blooms(rows.concat(fill(H, H.path ? 8 : 0, 1.3, 24)), ['#ff3d6e', '#ffd23f', '#ff8a3d', '#c77dff'], .095);
      const hay = Mt({ color: 0xffd36b });
      for (const [x, z] of scatter(H, 5, 3, 9, 3, 61, true)) { const b = new T.Mesh(new T.CylinderGeometry(.55, .55, .9, 24).rotateZ(Math.PI / 2), hay); b.position.set(x, gy + .55, z); b.castShadow = true; grp.add(b); }
      clouds(7);
    } else if (H.th === 'tropic') {
      const om = Mt({ map: R.wnorm }); const ocean = new T.Mesh(new T.RingGeometry(24, 260, 64).rotateX(-Math.PI / 2), om);
      const ou = ocean.geometry.attributes.uv, op = ocean.geometry.attributes.position; for (let k = 0; k < op.count; k++) ou.setXY(k, op.getX(k) / 4, op.getZ(k) / 4);
      ocean.position.set(H.bb.cx, gy + .05, H.bb.cz); ocean.userData.noInk = 1; grp.add(ocean);
      const foam = new T.Mesh(new T.RingGeometry(23.2, 24.2, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff })); foam.position.set(H.bb.cx, gy + .07, H.bb.cz); foam.userData.noInk = 1; grp.add(foam);
      const leafM = Mt({ color: 0x3ed67a, side: T.DoubleSide }), trunkM = Mt({ color: 0xc08a50 }), nutM = Mt({ color: 0x7a4a2a });
      for (const [x, z, r] of scatter(H, 11, 2.6, 16, 2.6, 71, true)) {
        const ht = 3 + r * 2.2, lean = (r - .5) * 1.6, curve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(lean * .3, ht * .4, 0), new T.Vector3(lean * .8, ht * .8, 0), new T.Vector3(lean, ht, 0)]);
        const g = new T.Group(); g.position.set(x, gy, z); g.rotation.y = r * 7;
        const tr = new T.Mesh(new T.TubeGeometry(curve, 12, .14, 10), trunkM); tr.castShadow = true; tr.userData.noInk = 1; g.add(tr);
        for (let k = 0; k < 7; k++) {
          const lg = new T.PlaneGeometry(1.9, .5, 8, 1).translate(.95, 0, 0), p = lg.attributes.position;
          for (let j = 0; j < p.count; j++) { const lx = p.getX(j); p.setY(j, -lx * lx * .2); p.setZ(j, p.getZ(j) * (1 - lx / 2.1)); }
          lg.computeVertexNormals(); const lf = new T.Mesh(lg, leafM); lf.position.set(lean, ht, 0); lf.rotation.set(0, k * Math.PI * 2 / 7 + r, .25); lf.castShadow = true; g.add(lf);
        }
        for (let k = 0; k < 3; k++) { const n = new T.Mesh(new T.SphereGeometry(.13, 12, 8), nutM); n.position.set(lean + Math.cos(k * 2.1) * .18, ht - .12, Math.sin(k * 2.1) * .18); g.add(n); }
        grp.add(g);
      }
      blooms(scatter(H, 9, 1, 5, 1.3, 33, true).concat(fill(H, H.path ? 8 : 0, 1.3, 25)), ['#ff3f6e', '#ffd23f', '#ff7ad1'], .08);
      clouds(8);
    } else if (H.th === 'sunset') {
      const mc = ['#e8583a', '#ff8a4c', '#d9462e'];
      for (const [x, z, r] of scatter(H, 9, 16, 60, 10, 81, true)) {
        const s = 3 + r * 6, hh = s * (1.2 + r), g = new T.Group(); g.position.set(x, gy, z);
        const a = new T.Mesh(new T.CylinderGeometry(s * .8, s, hh, 10), Mt({ color: mc[Math.floor(r * 3) % 3] })); a.position.y = hh / 2; a.castShadow = true; g.add(a);
        const b = new T.Mesh(new T.CylinderGeometry(s * .82, s * .82, hh * .1, 10), Mt({ color: 0xffd07a })); b.position.y = hh * .62; b.userData.noInk = 1; g.add(b);
        grp.add(g);
      }
      rocks(scatter(H, 14, 1.5, 12, 1.6, 83, true).concat(fill(H, H.path ? 8 : 0, 1.3, 26)), 0xff8a4c, .8);
      const cm = Mt({ color: 0x3ec45a }), fl = Mt({ color: 0xff4fa3 });
      for (const [x, z, r] of scatter(H, 9, 2.5, 12, 2.6, 85, true)) {
        const g = new T.Group(); g.position.set(x, gy, z); const hh = 1.2 + r * 1.2;
        const main = new T.Mesh(new T.CylinderGeometry(.22, .22, hh, 14), cm); main.position.y = hh / 2; g.add(main);
        const tip = new T.Mesh(new T.SphereGeometry(.22, 14, 10), cm); tip.position.y = hh; g.add(tip);
        const flower = new T.Mesh(new T.SphereGeometry(.1, 10, 8), fl); flower.position.y = hh + .22; g.add(flower);
        for (const sgn of [-1, 1]) { const arm = new T.Mesh(new T.CylinderGeometry(.15, .15, .6, 12), cm); arm.position.set(sgn * .42, hh * .55 + .22, 0); g.add(arm); const el = new T.Mesh(new T.CylinderGeometry(.15, .15, .34, 12).rotateZ(Math.PI / 2), cm); el.position.set(sgn * .27, hh * .55, 0); g.add(el); const at = new T.Mesh(new T.SphereGeometry(.15, 12, 8), cm); at.position.set(sgn * .42, hh * .55 + .52, 0); g.add(at); }
        g.traverse(o => { if (o.isMesh) o.castShadow = true; }); grp.add(g);
      }
      clouds(5);
    } else if (H.th === 'night') {
      // stars, a skyline, lamps and a neon sign
      const sp = [], sn = 700; seed = 91;
      for (let k = 0; k < sn; k++) { const a = rr() * Math.PI * 2, e = .1 + rr() * 1.4, r = 250; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
      const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xfff6d0, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: .9 })); stars.position.set(H.bb.cx, 0, H.bb.cz); grp.add(stars);
      seed = 93; const bc = [0x3b2a8a, 0x4a2c9a, 0x2e2070, 0x5a3aa8];
      for (let k = 0; k < 30; k++) {
        const a = rr() * Math.PI * 2, d = 45 + rr() * 30, w = 4 + rr() * 6, hh = 8 + rr() * 22;
        const wt = tex('win' + (k % 4), () => windowsCanvas(k % 4)).clone(); wt.needsUpdate = true; wt.repeat.set(Math.round(w / 3), Math.round(hh / 7));
        const b = new T.Mesh(new T.BoxGeometry(w, hh, w), Mt({ color: bc[k % 4], emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 1 }));
        b.position.set(H.bb.cx + Math.cos(a) * d, gy + hh / 2, H.bb.cz + Math.sin(a) * d); b.rotation.y = rr() * 3; grp.add(b);
      }
      const lampM = Mt({ color: 0x2e2070 });
      const lamps = [[H.bb.x1 + 1.4, 5], [H.bb.x0 - 1.4, -1], [H.bb.x1 + 1.4, -7]];
      lamps.forEach(([x, z], k) => {
        const p = new T.Mesh(new T.CylinderGeometry(.08, .1, 3.2, 12), lampM); p.position.set(x, gy + 1.6, z); p.castShadow = true; grp.add(p);
        const c = [0x3dffa2, 0x7cf7ff, 0xff4fa3][k];
        const bulb = new T.Mesh(new T.SphereGeometry(.2, 16, 12), new T.MeshBasicMaterial({ color: c })); bulb.position.set(x, gy + 3.28, z); grp.add(bulb);
        const gl = new T.Sprite(new T.SpriteMaterial({ map: tex('lg' + k, () => glowCanvas(['rgba(61,255,162,1)', 'rgba(124,247,255,1)', 'rgba(255,79,163,1)'][k])), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); gl.position.copy(bulb.position); gl.scale.set(2.4, 2.4, 1); grp.add(gl);
        const L = new T.PointLight(c, 1.2, 11, 1.6); L.position.set(x, gy + 3, z); grp.add(L);
      });
      const sign = new T.Mesh(new T.PlaneGeometry(9, 2.25), new T.MeshBasicMaterial({ map: tex('sign', signCanvas), transparent: true, depthWrite: false, fog: false }));
      sign.position.set(H.bb.cx + 1, gy + 4.6, H.bb.z0 - 6); grp.add(sign);
      trees(scatter(H, 14, 3, 18, 3, 95, true), ['#2fae6a', '#24946a', '#3fc07a'], 0x5a3a28, 1.2);
      bushes(scatter(H, 10, 1, 6, 1.3, 97, true).concat(fill(H, H.path ? 10 : 0, 1.2, 27)), ['#24946a', '#2fae6a']);
    }
  }

  /* ================= physics ================= */
  const CO = { segs: [], circ: [], water: [], sand: [] };
  let lastHit = 0;
  function knock(imp, bump) {
    const now = performance.now(); if (now - lastHit < 60 || imp < .5) return; lastHit = now;
    const d = D(); if (bump) { d.tone(880, .07, 'square', .03); d.tone(1320, .09, 'triangle', .03); } else d.tone(160 + Math.min(imp, 9) * 30, .035, 'triangle', Math.min(.07, .015 + imp * .007));
  }
  function hitSeg(ax, az, bx, bz, e, vbx, vbz, th) {
    const abx = bx - ax, abz = bz - az, L = abx * abx + abz * abz;
    let t = L ? ((B.x - ax) * abx + (B.z - az) * abz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + abx * t, qz = az + abz * t; let nx = B.x - qx, nz = B.z - qz; const d = Math.hypot(nx, nz), r = BR + (th || 0);
    if (d >= r || d < 1e-9) return 0;
    nx /= d; nz /= d; B.x = qx + nx * r; B.z = qz + nz * r;
    const vn = (B.vx - vbx) * nx + (B.vz - vbz) * nz;
    if (vn < 0) { B.vx -= (1 + e) * vn * nx; B.vz -= (1 + e) * vn * nz; const tx = -nz, tz = nx, vt = (B.vx - vbx) * tx + (B.vz - vbz) * tz; B.vx -= vt * .05 * tx; B.vz -= vt * .05 * tz; return -vn; }
    return .001;
  }
  function hitCirc(c) {
    const [cx, cz, r, e, bump] = c; let nx = B.x - cx, nz = B.z - cz; const d = Math.hypot(nx, nz), R0 = BR + r;
    if (d >= R0 || d < 1e-9) return 0;
    nx /= d; nz /= d; B.x = cx + nx * R0; B.z = cz + nz * R0;
    const vn = B.vx * nx + B.vz * nz;
    if (vn < 0) {
      B.vx -= (1 + e) * vn * nx; B.vz -= (1 + e) * vn * nz;
      if (bump) { const out = B.vx * nx + B.vz * nz; if (out < 2.6) { B.vx += (2.6 - out) * nx; B.vz += (2.6 - out) * nz; } const bp = R.bumpers && R.bumpers.find(b => b.x === cx && b.z === cz); if (bp) bp.t = 1; }
      knock(-vn, bump); return -vn;
    }
    return .001;
  }
  /* moving parts: returns true when one of them touched the ball */
  function moving(t) {
    const H = HOLES[G.hole]; let hit = 0;
    for (const s of H.sliders || []) {
      const mid = (s.x0 + s.x1) / 2, amp = (s.x1 - s.x0) / 2, w = Math.PI * 2 / s.T, ph = (t / s.T + s.ph) * Math.PI * 2, x = mid + amp * Math.sin(ph), vx = amp * w * Math.cos(ph);
      const hw = s.w / 2, hd = s.d / 2, P = [[x - hw, s.z - hd], [x + hw, s.z - hd], [x + hw, s.z + hd], [x - hw, s.z + hd]];
      for (let k = 0; k < 4; k++) { const im = hitSeg(P[k][0], P[k][1], P[(k + 1) % 4][0], P[(k + 1) % 4][1], .55, vx, 0, 0); if (im) { hit = 1; knock(im); } }
    }
    for (const s of H.spinners || []) {
      const a = s.w * t, ux = Math.cos(a), uz = Math.sin(a), ax = s.x - ux * s.len, az = s.z - uz * s.len, bx = s.x + ux * s.len, bz = s.z + uz * s.len;
      const abx = bx - ax, abz = bz - az; let tt = ((B.x - ax) * abx + (B.z - az) * abz) / (abx * abx + abz * abz); tt = Math.max(0, Math.min(1, tt));
      const rx = ax + abx * tt - s.x, rz = az + abz * tt - s.z, im = hitSeg(ax, az, bx, bz, .6, -s.w * rz, s.w * rx, .06);
      if (im) { hit = 1; knock(im); }
      if (hitCirc([s.x, s.z, .2, .6, 0])) hit = 1;
    }
    if (H.mill && millClosed(t)) { const m = H.mill, im = hitSeg(m.x - m.half, m.zf, m.x + m.half, m.zf, .5, 0, 0, .04); if (im) { hit = 1; knock(im); } }
    return hit;
  }
  const MILLW = 1.1;
  function millClosed(t) { const q = Math.PI / 2; let a = (MILLW * t) % q; if (a > q / 2) a -= q; return Math.abs(a) < .2; }
  function slope(x, z) { const H = HOLES[G.hole], e = .02; return [(H.h(x + e, z) - H.h(x - e, z)) / (2 * e), (H.h(x, z + e) - H.h(x, z - e)) / (2 * e)]; }
  const GAIR = 9.8;
  function physStep(dt) {
    const H = HOLES[G.hole];
    if (B.st === 'rest') { if (G.state === 'play' && moving(simT)) { B.st = 'roll'; B.t = 0; } return; }
    // flying off a ramp: real gravity, the walls still hold it in
    if (B.st === 'air') {
      B.t += dt; B.vy -= GAIR * dt; B.x += B.vx * dt; B.z += B.vz * dt; B.y += B.vy * dt;
      for (const s of CO.segs) hitSeg(s[0], s[1], s[2], s[3], s[4], 0, 0, 0);
      for (const c of CO.circ) hitCirc(c);
      const g = H.h(B.x, B.z) + BR;
      if (B.y <= g || B.t > 6) { B.y = g; B.st = 'roll'; const k = .86; B.vx *= k; B.vz *= k; knock(Math.min(6, -B.vy * 1.4)); if (R.ok) emit(B.x, g - BR, B.z, 10, [[1, 1, 1], [.9, .95, 1]], .9, 1); }
      return;
    }
    // inside a warp tube: it pops out of the other end
    if (B.st === 'tube') {
      B.t += dt;
      if (B.t > .75) { const tb = B.tube, sp = Math.max(2.6, B.tsp); Object.assign(B, { x: tb.b[0], z: tb.b[1], vx: Math.cos(tb.o) * sp, vz: Math.sin(tb.o) * sp, st: 'roll', t: 0 }); D().tone(520, .06, 'triangle', .05); D().tone(780, .09, 'triangle', .05); }
      return;
    }
    if (B.st !== 'roll') return;
    B.t += dt;
    const [gx, gz] = slope(B.x, B.z), f = CO.sand.some(P => pip(P, B.x, B.z)) ? 3.4 : 1, ax = -GRAV * gx, az = -GRAV * gz;
    B.vx += ax * dt; B.vz += az * dt;
    let sp = Math.hypot(B.vx, B.vz); const dec = (MU + KD * sp) * f * dt;
    if (sp > dec) { const k = (sp - dec) / sp; B.vx *= k; B.vz *= k; sp -= dec; } else { B.vx = B.vz = 0; sp = 0; }
    // boost pads push the ball along their arrows
    let onPad = 0;
    for (const b of H.boosts || []) { const [u, v] = jloc(b, B.x, B.z); if (u > 0 && u < b.len && Math.abs(v) < b.w / 2) { onPad = 1; B.vx += Math.cos(b.a) * 19 * dt; B.vz += Math.sin(b.a) * 19 * dt; const s2 = Math.hypot(B.vx, B.vz); if (s2 > 10.5) { B.vx *= 10.5 / s2; B.vz *= 10.5 / s2; } if (!B.boost) { B.boost = 1; D().tone(600, .12, 'sawtooth', .025); setTimeout(() => D().tone(900, .14, 'sawtooth', .025), 70); } } }
    if (!onPad) B.boost = 0;
    const pre = H.jumps ? H.jumps.map(j => jloc(j, B.x, B.z)[0]) : null;
    B.x += B.vx * dt; B.z += B.vz * dt;
    // over the lip of a ramp: take off
    if (pre) for (let k = 0; k < H.jumps.length; k++) {
      const j = H.jumps[k], [u, v] = jloc(j, B.x, B.z);
      if (pre[k] < 0 && u >= 0 && Math.abs(v) < j.w / 2) {
        const along = B.vx * Math.cos(j.a) + B.vz * Math.sin(j.a);
        B.st = 'air'; B.t = 0; B.y = H.h(B.x, B.z) + j.rise + BR; B.vy = Math.max(0, along) * 1.5 * j.rise / j.L;
        D().tone(300, .08, 'triangle', .05); D().tone(480, .12, 'triangle', .04); return;
      }
    }
    // warp tubes
    for (const tb of H.tubes || []) if (Math.hypot(B.x - tb.a[0], B.z - tb.a[1]) < .3) { Object.assign(B, { st: 'tube', t: 0, tube: tb, tsp: Math.hypot(B.vx, B.vz) * .85, x: tb.a[0], z: tb.a[1] }); D().tone(240, .1, 'sine', .07); setTimeout(() => D().tone(160, .14, 'sine', .07), 90); return; }
    for (const s of CO.segs) { const im = hitSeg(s[0], s[1], s[2], s[3], s[4], 0, 0, 0); if (im) knock(im); }
    for (const c of CO.circ) hitCirc(c);
    moving(simT);
    sp = Math.hypot(B.vx, B.vz);
    // the cup: slow enough and it drops; too fast and it lips out
    const cdx = B.x - H.cup[0], cdz = B.z - H.cup[1], cd = Math.hypot(cdx, cdz);
    if (cd < CUP) {
      if (sp < 2.6) { if (cd < CUP - .06 || sp < .5) { B.st = 'drop'; B.t = 0; B.dx = B.x; B.dz = B.z; cupSound(); return; } B.vx -= cdx / cd * 9 * dt; B.vz -= cdz / cd * 9 * dt; }
      else if (!B.lip) { B.lip = 1; const a = (Math.random() - .5) * .7 * (1 - cd / CUP), c = Math.cos(a), s = Math.sin(a), vx = B.vx; B.vx = (vx * c - B.vz * s) * .84; B.vz = (vx * s + B.vz * c) * .84; D().tone(1500, .03, 'triangle', .03); }
    } else B.lip = 0;
    if (CO.water.some(P => pip(P, B.x, B.z))) { B.st = 'sink'; B.t = 0; splash(); return; }
    if (!pip(H.poly, B.x, B.z) && polyD(H.poly, B.x, B.z) > .3) { B.x = B.lx; B.z = B.lz; B.vx = B.vz = 0; }
    if ((sp < .045 && Math.hypot(ax, az) < MU * f * .9 && B.t > .12) || B.t > 30) { B.vx = B.vz = 0; B.st = 'rest'; onRest(); }
  }
  function cupSound() { const d = D(); d.tone(330, .05, 'triangle', .06); setTimeout(() => d.tone(220, .08, 'sine', .06), 90); }
  function splash() {
    const d = D(), H = HOLES[G.hole]; d.tone(140, .25, 'sawtooth', .03); d.tone(90, .35, 'sine', .05);
    const hc = TH[H.th].hz === 'lava' ? [[1, .55, .1], [1, .85, .2], [1, .3, .05]] : TH[H.th].hz === 'void' ? [[.7, .5, 1], [1, 1, 1], [.4, .9, 1]] : [[.75, .92, 1], [1, 1, 1], [.45, .8, .95]];
    emit(B.x, H.h(B.x, B.z), B.z, 60, hc, 2.2, 2.4);
    const th = TH[H.th], hz = th.hz || 'water';
    say((hz === 'lava' ? 'Into the lava!' : hz === 'void' ? 'Lost in the void!' : 'Splash!') + ' That costs a stroke. The ball goes back to where you hit it from.', 'l');
  }
  function emit(x, y, z, n, cols, sp, up) {
    for (let k = 0; k < n && R.pv.length < R.pN; k++) { const a = Math.random() * Math.PI * 2, v = (.3 + Math.random() * .7) * sp, c = cols[k % cols.length]; R.pv.push({ x, y, z, vx: Math.cos(a) * v, vy: up * (.5 + Math.random() * .8), vz: Math.sin(a) * v, t: 0, life: .8 + Math.random() * .9, c }); }
  }

  /* ================= game flow ================= */
  function say(t, k) { G.msg = t; const d = D(); if (d && d.view === 'golf') d.say(t, k); }
  function canShoot() { return R.ok && G.state === 'play' && B.st === 'rest' && !G.done && R.hole === G.hole && myTurn(); }
  /* against a friend you take turns: the one with fewer hits on this hole goes next, ties go to whoever tees off first */
  function myTurn() {
    if (G.vs === 'pt') return PT.turn === PT.me && PT.hole === G.hole && !G.me[G.hole];
    if (G.vs !== 'mp') return true;
    if (G.me[G.hole] || G.oh !== G.hole || (G.olv && G.olv !== COURSE)) return false;
    if (G.op[G.hole]) return true;
    if (G.om !== 0) return false;
    return G.k < G.ok || (G.k === G.ok && G.first === 'me');
  }
  const spd = p => Math.max(.35, VMAX * Math.pow(Math.max(0, Math.min(1, p)), 1.25)); // how fast the ball leaves at a given power
  const rollLen = p => { const v = spd(p); return v / KD - MU / (KD * KD) * Math.log(1 + KD * v / MU); }; // how far that rolls on flat grass
  // how far the aim line runs: as far as the shot would roll, but never past the cup, a warp tube or the first thing in the way
  function aimLen(dx, dz, max) {
    const H = HOLES[G.hole], into = (qx, qz, x, z, r) => { const nx = x - qx, nz = z - qz, d = Math.hypot(nx, nz); return d < r && dx * nx + dz * nz < -.03 * d; };
    for (let s = .05; s < max; s += .05) {
      const x = B.x + dx * s, z = B.z + dz * s;
      if (Math.hypot(x - H.cup[0], z - H.cup[1]) < CUP - .06) return s;
      for (const tb of H.tubes || []) if (Math.hypot(x - tb.a[0], z - tb.a[1]) < .3) return s;
      for (const g of CO.segs) { const ax = g[2] - g[0], az = g[3] - g[1], L = ax * ax + az * az, t = L ? Math.max(0, Math.min(1, ((x - g[0]) * ax + (z - g[1]) * az) / L)) : 0; if (into(g[0] + ax * t, g[1] + az * t, x, z, BR)) return s; }
      for (const c of CO.circ) if (into(c[0], c[1], x, z, BR + c[2])) return s;
    }
    return max;
  }
  function shoot(dx, dz, p) {
    if (!canShoot()) return;
    const l = Math.hypot(dx, dz) || 1, sp = spd(p);
    B.vx = dx / l * sp; B.vz = dz / l * sp; B.lx = B.x; B.lz = B.z; B.st = 'roll'; B.t = 0; B.lip = 0;
    G.strokes++; G.k++; G.turnT = 0; G.hint = false; A.on = false; K.on = false;
    const d = D(); d.tone(520 + p * 200, .04, 'triangle', .07); d.tone(240, .07, 'sine', .05);
    if (C.mode === 'over') C.mode = 'follow';
    hud(); say('');
  }
  function onRest() {
    if (G.state !== 'play') return;
    if (G.strokes >= MAXS) { holeDone(MAXS, true); return; }
    aimCam(); hud();
  }
  function aimCam() { const H = HOLES[G.hole], t = aimPoint(H, B.x, B.z); C.gyaw = Math.atan2(B.x - t[0], B.z - t[1]); C.mode = 'follow'; C.k = 3.2; }
  function newRound() {
    G.tok++; G.hole = 0; G.me = []; G.op = []; G.done = false; G.odone = false; G.oh = -1; G.ob = null; G.state = 'play'; G.shown = -1; G.ok = 0; G.om = 0; G.otAt = 0;
    if (G.vs === 'bot') G.plan = HOLES.map(H => { const o = BOT[G.level]; return Math.max(1, Math.min(MAXS, H.par + o[Math.floor(Math.random() * o.length)])); });
    startHole(0);
  }
  function startHole(i) {
    G.hole = i; G.strokes = 0; G.k = 0; G.adv = false; G.turnT = 0; G.scAuto = false; G.wasMine = null; O.on = false; const H = HOLES[i];
    if (G.vs === 'mp') { if (i === 0) G.first = G.host ? 'me' : 'op'; else { const a = G.me[i - 1], b = G.op[i - 1]; if (a < b) G.first = 'me'; else if (b < a) G.first = 'op'; } }
    Object.assign(B, { x: H.tee[0], z: H.tee[1], vx: 0, vz: 0, st: 'rest', t: 0, lx: H.tee[0], lz: H.tee[1], lip: 0 });
    A.on = false; K.on = false;
    if (R.ok) { loadHole(i); camIntro(); }
    titleCard(); hud(); card(); ui();
  }
  function holeDone(s, picked) {
    const H = HOLES[G.hole], tok = G.tok, d = D();
    G.me[G.hole] = s; B.st = 'gone';
    if (G.vs === 'bot') G.op[G.hole] = G.plan[G.hole];
    const t = picked ? 'Picked up' : term(s, H.par), good = !picked && s <= H.par;
    banner(t, picked ? `${MAXS} strokes is the most a hole can cost` : `${s} ${s === 1 ? 'stroke' : 'strokes'} · par ${H.par}`, good ? 'w' : '', s === 1 && !picked ? 'ace' : '');
    if (s === 1 && !picked) { window.SHOP&&SHOP.title&&SHOP.title('ace'); d.winSound(); const r = R.wrap.getBoundingClientRect(); d.burst(r.left + r.width / 2, r.top + r.height * .4, 90, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 420); }
    else if (good) d.winSound(); else d.tone(300, .12, 'triangle', .04);
    if (R.ok) emit(H.cup[0], H.h(H.cup[0], H.cup[1]) + .05, H.cup[1], s <= H.par ? 70 : 24, [[.78, .96, .18], [.24, 1, .64], [1, .85, .3], [1, 1, 1]], 1.4, 3.2);
    G.scAuto = G.vs !== 'mp' && G.vs !== 'pt'; card(); hud();
    if (G.vs === 'mp') { mpAdvance(); return; }
    if (G.vs === 'pt') return;
    setTimeout(() => {
      if (G.tok !== tok || G.state !== 'play') return;
      if (G.hole < HOLES.length - 1) startHole(G.hole + 1); else roundDone();
    }, s === 1 ? 3400 : 3000);
  }
  function term(s, par) { if (s === 1) return 'Hole in one!'; const d = s - par; return d <= -3 ? 'Albatross!' : d === -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : d === 3 ? 'Triple bogey' : `${d} over par`; }
  function roundDone() {
    if (G.vs === 'bot') { endBot(); return; }
    G.done = true; G.scAuto = true; ui(); hud(); card();
    if (!G.odone) banner('Round complete', `You took ${sum(G.me)} strokes. Waiting for ${G.opp} to finish…`, '', 'wait');
  }
  function endBot(forfeit) {
    if (G.state !== 'play') return;
    const d = D(), me = sum(G.me), op = sum(G.op), r = forfeit ? -1 : me < op ? 1 : me > op ? -1 : 0;
    G.state = 'done'; G.tok++;
    const mult = r > 0 ? MULT[G.level] : r === 0 ? 1 : 0, w = (d.tag(G.level), d.pay(G.bet, mult, 'golf'));
    recAdd(r, G.me.filter(v => v).length === 5 ? me : 0, G.op.filter(v => v).length === 5 ? op : 0); G.scAuto = true;
    const t1 = forfeit ? 'You forfeited' : r > 0 ? 'You win!' : r < 0 ? 'Bot wins' : 'Tie';
    const t2 = forfeit ? `Lost ${d.fmt(G.bet)} chips` : `You ${me} · Bot ${op} strokes · ` + (r > 0 ? `+${d.fmt(w)} chips` : r < 0 ? `lost ${d.fmt(G.bet)} chips` : 'bet returned');
    banner(t1, t2, r > 0 ? 'w' : r < 0 ? 'l' : '', 'end');
    d.addRecent('golf', r > 0 ? mult + '×' : r < 0 ? '0×' : 'Tie', r > 0 ? 'w' : r < 0 ? 'l' : '');
    if (r > 0) { d.winSound(); const rc = R.wrap.getBoundingClientRect(); d.burst(rc.left + rc.width / 2, rc.top + rc.height * .45, 80, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 400); } else if (r < 0) d.loseSound();
    say(t1 + '. ' + t2 + '.', r > 0 ? 'w' : r < 0 ? 'l' : '');
    ui(); hud(); card();
  }
  function go() {
    const d = D();
    if (G.state === 'play' || (d.MP.on && d.MP.g === 'golf')) return;
    d.wake(); const b = d.readBet(); if (!b) return; d.take(b);
    G.vs = 'bot'; G.bet = b; G.opp = 'Bot · ' + LVN[G.level]; setCourse(G.level);
    newRound();
    d.tone(440, .12, 'square', .04); setTimeout(() => d.tone(660, .18, 'square', .04), 180);
    say(`Tee off on the ${CNAME[G.level].toLowerCase()} (par ${PARS})! Fewer strokes than the bot over 5 holes pays ${MULT[G.level]}×. A tie gives your bet back.`, 'w');
  }
  function forfeit() {
    if (G.state !== 'play') return;
    const d = D();
    if (G.vs === 'mp') { if (d.MP.on && d.MP.st === 'play') d.mpResult(-1, 'quit'); return; }
    const btn = $('gfQuit');
    if (!btn.dataset.arm) { btn.dataset.arm = '1'; btn.textContent = 'Tap again to forfeit'; setTimeout(() => { delete btn.dataset.arm; ui(); }, 2500); return; }
    delete btn.dataset.arm; endBot(true);
  }

  /* ---------- head-to-head: both players take turns on the same hole ---------- */
  function mpBegin(host, name) {
    G.vs = 'mp'; G.host = !!host; G.opp = String(name || 'Friend').slice(0, 16); G.bet = D().MP.bet; G.olv = null; setCourse(G.level);
    newRound();
    say(`Match on vs ${G.opp}! You take turns putting on the same holes. Fewest strokes takes ${D().fmt(G.bet * 2)} chips.`, 'w');
  }
  function mpAdvance() {
    if (G.vs !== 'mp' || G.adv || G.state !== 'play' || !G.me[G.hole] || !G.op[G.hole]) return;
    G.adv = true; G.scAuto = true; card(); const tok = G.tok;
    setTimeout(() => { if (G.tok !== tok || G.state !== 'play') return; if (G.hole < HOLES.length - 1) startHole(G.hole + 1); else roundDone(); }, 3200);
  }
  const r2 = v => Math.round(v * 100) / 100;
  function mpTick(o) {
    const d = D(), MP = d.MP; if (G.vs !== 'mp' || !MP.room) return;
    const bc = B.st === 'rest' ? 0 : B.st === 'roll' ? 1 : B.st === 'sink' ? 2 : B.st === 'tube' ? 4 : B.st === 'air' ? 5 : 3;
    MP.room.presence({ gf: { v: 2, s: HOLES.map((_, i) => G.me[i] || 0), h: G.hole, n: G.strokes, k: G.k, b: B.st === 'gone' || G.done ? null : B.st === 'air' ? [r2(B.x), r2(B.z), r2(B.y)] : [r2(B.x), r2(B.z)], m: bc, t: r2(simT), d: G.done ? 1 : 0, lv: COURSE } }).catch(() => { });
    if (MP.st !== 'play' || G.state !== 'play') return;
    const f = o && o.gf; if (!f || typeof f !== 'object') return;
    // both players play the course the challenger picked
    if (COURSES[f.lv]) { G.olv = f.lv; if (!G.host && f.lv !== COURSE && G.hole === 0 && G.k === 0 && !G.me[0]) { setCourse(f.lv); startHole(0); say(`${G.opp} picked the ${CNAME[f.lv].toLowerCase()} (${LVN[f.lv]}).`, 'w'); } }
    if (Array.isArray(f.s) && f.s.length <= 5 && f.s.every(v => v == null || (Number.isInteger(v) && v >= 0 && v <= MAXS))) {
      const ns = f.s.map(v => v || undefined); if (ns.join() !== G.op.join()) { G.op = ns; card(); hud(); }
    }
    G.oh = Number.isInteger(f.h) && f.h >= 0 && f.h < 5 ? f.h : -1;
    G.on = G.oh === G.hole && Number.isInteger(f.n) ? f.n : 0;
    G.ok = G.oh === G.hole && Number.isInteger(f.k) && f.k >= 0 ? f.k : 0;
    const m = [0, 1, 2, 3, 4, 5].includes(f.m) ? f.m : 0;
    const b = Array.isArray(f.b) && (f.b.length === 2 || f.b.length === 3) && f.b.every(v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 40) ? f.b : null;
    if (G.oh === G.hole && b) { if (!O.on || m === 4 || G.om === 4) { O.on = true; O.x = b[0]; O.z = b[1]; } O.tx = b[0]; O.tz = b[1]; O.ty = b.length === 3 ? b[2] : null; } else O.on = false;
    if (O.on && m === 2 && G.om !== 2 && R.ok) { const H = HOLES[G.hole]; D().tone(140, .25, 'sawtooth', .03); emit(O.x, H.h(O.x, O.z), O.z, 50, [[.75, .92, 1], [1, 1, 1], [.45, .8, .95]], 2.2, 2.4); }
    if (m === 3 && G.om !== 3 && G.oh === G.hole) cupSound();
    G.om = m;
    if (typeof f.t === 'number' && isFinite(f.t) && (m === 1 || m === 5)) { G.otT = f.t; G.otAt = performance.now(); }
    const was = G.odone; G.odone = !!f.d && G.op.length === 5 && G.op.every(v => v);
    const key = [G.oh, G.on, G.odone].join(); if (G.odone !== was || key !== G.shown) { G.shown = key; card(); hud(); }
    mpAdvance();
    if (G.done && G.odone) { const me = sum(G.me), op = sum(G.op); d.mpResult(me < op ? 1 : me > op ? -1 : 0, 'golf'); }
  }
  /* each frame: whose turn it is, where the camera looks, and the shot clock */
  const SHOT_CLOCK = 45;
  function turnTick(now) {
    if ((G.vs !== 'mp' && G.vs !== 'pt') || G.state !== 'play' || R.hole !== G.hole) { C.watch = false; return; }
    const mine = myTurn(), busy = B.st === 'roll' || B.st === 'drop' || B.st === 'sink';
    const watch = !mine && !busy && O.on && !G.op[G.hole];
    if (watch !== C.watch) { C.watch = watch; if (watch) faceCup(O.x, O.z); }
    if (watch && G.om === 0 && C.lastOm) faceCup(O.x, O.z);
    C.lastOm = G.om;
    // the moving obstacles follow the clock of whoever is putting
    if (watch && G.otAt && (G.om === 1 || G.om === 5)) { const tgt = G.otT + (now - G.otAt) / 1000; if (Math.abs(tgt - simT) > .6) simT = tgt; else simT += (tgt - simT) * .15; }
    const can = canShoot();
    if (can !== G.wasMine) { G.wasMine = can; if (can && G.k + G.ok > 0) { aimCam(); D().tone(660, .08, 'triangle', .05); setTimeout(() => D().tone(880, .1, 'triangle', .05), 90); } }
    if (can) { if (!G.turnT) G.turnT = now; if (now - G.turnT > (G.vs === 'pt' ? PT_CLOCK : SHOT_CLOCK) * 1000) { const t = aimPoint(HOLES[G.hole], B.x, B.z); shoot(t[0] - B.x, t[1] - B.z, .3); say('Shot clock ran out, so a soft putt was played for you.', 'l'); } }
    else G.turnT = 0;
  }
  function faceCup(x, z) { const H = HOLES[G.hole], t = aimPoint(H, x, z); C.gyaw = Math.atan2(x - t[0], z - t[1]); C.mode = 'follow'; C.k = 3.2; }
  function mpEnd(r, t1, t2) {
    if (G.vs !== 'mp') return;
    G.state = 'done'; G.tok++; const me = sum(G.me), op = sum(G.op);
    recAdd(r, G.done && G.odone ? me : 0, G.done && G.odone ? op : 0); G.scAuto = true; C.watch = false;
    banner(t1, (G.done && G.odone ? `You ${me} · ${G.opp} ${op} strokes · ` : '') + t2, r > 0 ? 'w' : r < 0 ? 'l' : '', 'end');
    if (r > 0) { const rc = R.wrap.getBoundingClientRect(); D().burst(rc.left + rc.width / 2, rc.top + rc.height * .45, 80, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 400); }
    ui(); hud(); card();
  }
  function mpAbort() { if (G.vs === 'mp' && G.state === 'play') { G.state = 'idle'; G.tok++; ui(); hud(); } }

  /* ---------- party: up to 8 players take turns on the same holes, one putt each ---------- */
  const PT = { me: '', turn: '', hole: 0, act: null, rows: [], key: '', hend: false };
  const PT_CLOCK = 30;
  function ptBegin(o) {
    G.vs = 'pt'; G.host = false; G.bet = o.bet; G.opp = ''; G.olv = null; G.scPin = false;
    Object.assign(PT, { me: o.me, turn: '', hole: 0, act: null, rows: [], key: '', hend: false });
    setCourse(o.lv); newRound(); ui();
  }
  // what my game tells the party: my scores, this hole's strokes and where my ball is
  function ptMine() {
    if (G.vs !== 'pt' || G.state !== 'play') return null;
    const bc = B.st === 'rest' ? 0 : B.st === 'roll' ? 1 : B.st === 'sink' ? 2 : B.st === 'tube' ? 4 : B.st === 'air' ? 5 : 3;
    return { s: HOLES.map((_, i) => G.me[i] || 0), h: G.hole, k: G.k, b: B.st === 'gone' ? null : B.st === 'air' ? [r2(B.x), r2(B.z), r2(B.y)] : [r2(B.x), r2(B.z)], m: bc, t: r2(simT) };
  }
  // the table as the host sees it: whose turn it is, the hole, and every other player's ball
  function ptSync(o) {
    if (G.vs !== 'pt' || G.state !== 'play' || !o) return;
    if (Number.isInteger(o.hole) && o.hole > G.hole && o.hole < HOLES.length) startHole(o.hole);
    PT.turn = o.turn || ''; PT.hole = o.hole; PT.rows = Array.isArray(o.pl) ? o.pl : [];
    if (!!o.hend !== PT.hend) { PT.hend = !!o.hend; if (PT.hend) { G.scAuto = true; card(); } }
    const a = PT.rows.find(p => p.id === PT.turn && p.id !== PT.me);
    if (a && a.b && o.hole === G.hole && R.hole === G.hole) {
      const b = a.b, m = [0, 1, 2, 3, 4, 5].includes(a.m) ? a.m : 0;
      if (!O.on || PT.act !== a.id || m === 4 || G.om === 4) { O.on = true; O.x = b[0]; O.z = b[1]; }
      O.tx = b[0]; O.tz = b[1]; O.ty = b.length === 3 ? b[2] : null;
      if (m === 2 && G.om !== 2 && R.ok) { const H = HOLES[G.hole]; D().tone(140, .25, 'sawtooth', .03); emit(O.x, H.h(O.x, O.z), O.z, 50, [[.75, .92, 1], [1, 1, 1], [.45, .8, .95]], 2.2, 2.4); }
      if (m === 3 && G.om !== 3) cupSound();
      if ((m === 1 || m === 5) && typeof a.t === 'number' && isFinite(a.t)) { G.otT = a.t; G.otAt = performance.now(); }
      G.om = m; G.oh = G.hole; G.opp = String(a.n || '').slice(0, 16); PT.act = a.id;
    } else { O.on = false; G.om = 0; G.oh = G.hole; PT.act = null; G.otAt = 0; }
    const key = PT.turn + ':' + o.hole + ':' + PT.rows.map(p => (p.s || []).join('.') + '/' + p.k).join('|');
    if (key !== PT.key) { PT.key = key; hudKey = ''; card(); hud(); }
  }
  function ptEnd(t1, t2, win) {
    if (G.vs !== 'pt') return;
    G.state = 'done'; G.tok++; G.scAuto = true; C.watch = false; O.on = false;
    banner(t1, t2, win ? 'w' : 'l', 'end');
    if (win && R.ok) { const rc = R.wrap.getBoundingClientRect(); D().burst(rc.left + rc.width / 2, rc.top + rc.height * .45, 80, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 400); }
    ui(); hud(); card();
  }
  function ptTurnTxt() { const a = PT.rows.find(p => p.id === PT.turn); return a ? (a.id === PT.me ? 'Your turn' : D().esc(a.n) + "'s turn") : ''; }
  function ptLead() {
    const t = PT.rows.map(p => ({ n: p.id === PT.me ? 'You' : D().esc(p.n), v: sum(p.id === PT.me ? G.me : (p.s || [])), h: (p.id === PT.me ? G.me : (p.s || [])).filter(v => v).length })).filter(x => x.h);
    if (!t.length) return ''; t.sort((a, b) => a.v / a.h - b.v / b.h); return `${t[0].n} ${t[0].n === 'You' ? 'lead' : 'leads'}`;
  }
  // the other players' balls that are waiting for their turn
  function ptGhosts(dt, H) {
    const T = R.T; R.pg = R.pg || [];
    const list = G.state === 'play' && R.hole === G.hole && !PT.hend ? PT.rows.filter(p => p.id !== PT.me && p.id !== PT.act && Array.isArray(p.b) && p.h === G.hole && !(p.s && p.s[G.hole])) : [];
    while (R.pg.length < list.length) {
      const m = new T.Mesh(R.ghost.geometry, R.ghost.material.clone()); m.castShadow = true; R.sc.add(m);
      const tag = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false })); tag.scale.set(.9, .225, 1); tag.renderOrder = 11; R.sc.add(tag);
      R.pg.push({ m, tag, n: '', x: 0, z: 0, id: '' });
    }
    R.pg.forEach((g, i) => {
      const p = list[i]; g.m.visible = g.tag.visible = !!p; if (!p) return;
      if (g.id !== p.id) { g.id = p.id; g.x = p.b[0]; g.z = p.b[1]; g.m.material.color.set(p.c || '#ffffff'); }
      const a = 1 - Math.exp(-dt * 10); g.x += (p.b[0] - g.x) * a; g.z += (p.b[1] - g.z) * a;
      const y = H.h(g.x, g.z) + BR; g.m.position.set(g.x, y, g.z); g.tag.position.set(g.x, y + .48, g.z);
      if (g.n !== p.n) { g.n = p.n; if (g.tag.material.map) g.tag.material.map.dispose(); g.tag.material.map = new T.CanvasTexture(labelCanvas(String(p.n).slice(0, 14))); g.tag.material.needsUpdate = true; }
    });
  }
  // AI players in a party: how many strokes each hole takes them, and where each stroke leaves the ball
  function ptPlan(lv) { const o = BOT[COURSES[lv] ? lv : 'mid']; return (COURSES[lv] || MID).map(H => Math.max(1, Math.min(MAXS, H.par + o[Math.floor(Math.random() * o.length)]))); }
  function ptTee(i) { const H = HOLES[i]; return H ? [r2(H.tee[0]), r2(H.tee[1])] : [0, 0]; }
  function ptBotStep(i, x, z, left) {
    const H = HOLES[i]; if (!H) return [x, z];
    if (left <= 1) return [r2(H.cup[0]), r2(H.cup[1])];
    const walk = (px, pz, max) => { let d = 0; for (let n = 0; n < 400 && d < max; n++) { const t = aimPoint(H, px, pz, .8), dx = t[0] - px, dz = t[1] - pz, l = Math.hypot(dx, dz); if (l < .25) break; const st = Math.min(.25, l); px += dx / l * st; pz += dz / l * st; d += st; } return [px, pz, d]; };
    const total = walk(x, z, 1e9)[2], f = Math.min(.92, (1 / left) * (1.25 + Math.random() * .5));
    const p = walk(x, z, total * f); return [r2(p[0]), r2(p[1])];
  }

  /* ================= camera ================= */
  function camIntro() {
    const H = HOLES[G.hole], bb = H.bb;
    const ap = aimPoint(H, H.tee[0], H.tee[1]); C.gyaw = C.yaw = Math.atan2(H.tee[0] - ap[0], H.tee[1] - ap[1]);
    C.mode = 'intro'; C.t = 0; C.k = 2.2;
    const od = Math.max(bb.rx * 1.6, bb.rz) * 1.55 + 3;
    Object.assign(C, { tx: bb.cx, ty: 0, tz: bb.cz, dist: od, pitch: 1.05, gp: .4, gd: 5.4 });
  }
  function camUpdate(dt) {
    const H = HOLES[R.hole], bb = H.bb;
    let gx, gy, gz, gd = C.gd, gp = C.gp, gyaw = C.gyaw, k = C.k;
    if (C.mode === 'idle') { C.gyaw += dt * .12; gyaw = C.gyaw; gx = bb.cx; gz = bb.cz; gy = 0; gd = Math.max(bb.rx * 1.6, bb.rz) * 1.5 + 4; gp = .78; k = 2; }
    else if (C.mode === 'over' || (C.mode === 'intro' && C.t < 1.3)) { gx = bb.cx; gz = bb.cz; gy = 0; gd = Math.max(bb.rx * 1.6, bb.rz) * 1.55 + 3; gp = 1.05; if (C.mode === 'intro') { C.t += dt; k = 3; } }
    else {
      if (C.mode === 'intro') { C.t += dt; if (C.t > 3.2) { C.mode = 'follow'; C.k = 5; } }
      const W = C.watch && O.on, fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), bx = W ? O.x : B.st === 'gone' ? H.cup[0] : B.x, bz = W ? O.z : B.st === 'gone' ? H.cup[1] : B.z;
      gx = bx + fx * 1.05; gz = bz + fz * 1.05; gy = H.h(bx, bz) + .1;
    }
    const a = 1 - Math.exp(-dt * k), ay = 1 - Math.exp(-dt * Math.min(k, 4));
    C.tx += (gx - C.tx) * a; C.ty += (gy - C.ty) * a; C.tz += (gz - C.tz) * a;
    C.dist += (gd - C.dist) * a; C.pitch += (gp - C.pitch) * a; C.yaw = angLerp(C.yaw, gyaw, ay);
    const cp = Math.cos(C.pitch), cx = C.tx + Math.sin(C.yaw) * cp * C.dist, cz = C.tz + Math.cos(C.yaw) * cp * C.dist;
    let cy = C.ty + Math.sin(C.pitch) * C.dist; const floor = (pip(H.poly, cx, cz) ? H.h(cx, cz) : R.gy) + .35; if (cy < floor) cy = floor;
    R.cam.position.set(cx, cy, cz); R.cam.lookAt(C.tx, C.ty + .15, C.tz);
  }

  /* ================= input ================= */
  function ballScreen() { const v = R.v3.set(B.x, B.y, B.z).project(R.cam), r = R.cv.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, r]; }
  function groundAt(e) {
    const r = R.cv.getBoundingClientRect(); R.v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); R.ray.setFromCamera(R.v2, R.cam);
    const o = R.ray.ray.origin, d = R.ray.ray.direction; if (Math.abs(d.y) < 1e-4) return null; const t = (B.y - o.y) / d.y; if (t <= 0) return null; return [o.x + d.x * t, o.z + d.z * t];
  }
  function aimAt(e) {
    const [sx, sy, r] = ballScreen(), px = Math.hypot(e.clientX - sx, e.clientY - sy), p = Math.max(0, Math.min(1, (px - 10) / (.34 * Math.min(r.width, r.height))));
    const g = groundAt(e); if (g) { const dx = B.x - g[0], dz = B.z - g[1], l = Math.hypot(dx, dz); if (l > .02) { A.dx = dx / l; A.dz = dz / l; } }
    else { const dx = sx - e.clientX, dy = sy - e.clientY, l = Math.hypot(dx, dy) || 1, fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw); A.dx = fx * (-dy / l) + -fz * (dx / l); A.dz = fz * (-dy / l) + fx * (dx / l); }
    A.p = p;
  }
  function bindInput() {
    const cv = R.cv, ptr = new Map(); let mode = null, sx = 0, sy = 0, syaw = 0, sp = 0, p0 = 0, d0 = 0;
    cv.addEventListener('pointerdown', e => {
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (C.mode === 'intro' && C.t < 3) { C.mode = 'follow'; C.k = 5; }
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; p0 = Math.hypot(a[0] - b[0], a[1] - b[1]); d0 = C.gd; mode = 'pinch'; A.on = false; return; }
      if (canShoot() && e.button === 0) { const [bx, by] = ballScreen(); if (Math.hypot(e.clientX - bx, e.clientY - by) < (e.pointerType === 'mouse' ? 60 : 84)) { mode = 'aim'; A.on = true; K.on = false; A.p = 0; aimAt(e); try { cv.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); return; } }
      mode = 'orbit'; sx = e.clientX; sy = e.clientY; syaw = C.gyaw; sp = C.gp; if (C.mode === 'idle') C.mode = G.state === 'play' ? 'follow' : 'idle';
      try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    });
    cv.addEventListener('pointermove', e => {
      if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (mode === 'pinch' && ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (p0 > 0) C.gd = Math.max(2.2, Math.min(30, d0 * p0 / d)); return; }
      if (mode === 'aim') { aimAt(e); return; }
      if (mode === 'orbit') { C.gyaw = syaw - (e.clientX - sx) * .008; C.yaw = angLerp(C.yaw, C.gyaw, .6); C.gp = Math.max(.12, Math.min(1.4, sp + (e.clientY - sy) * .005)); if (C.mode === 'over' && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 6) C.mode = 'follow'; }
      if (!mode && e.pointerType === 'mouse' && canShoot()) { const [bx, by] = ballScreen(); cv.style.cursor = Math.hypot(e.clientX - bx, e.clientY - by) < 60 ? 'grab' : 'move'; }
    });
    const up = e => {
      ptr.delete(e.pointerId);
      if (mode === 'aim' && e.type === 'pointerup' && A.on && A.p > .04) shoot(A.dx, A.dz, A.p);
      if (mode === 'aim') A.on = false;
      if (!ptr.size) mode = null; else if (mode === 'pinch') mode = 'orbit';
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); C.gd = Math.max(2.2, Math.min(30, C.gd * (1 + Math.sign(e.deltaY) * .12))); }, { passive: false });
  }
  addEventListener('keydown', e => {
    const d = D(); if (!d || d.view !== 'golf' || G.state !== 'play') return;
    const t = document.activeElement; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
    const k = e.key;
    if (/^Arrow/.test(k)) {
      e.preventDefault(); if (!canShoot()) return; const H = HOLES[G.hole];
      if (!K.on) { const t = aimPoint(H, B.x, B.z); K.on = true; K.a = Math.atan2(t[1] - B.z, t[0] - B.x); K.p = Math.min(1, Math.max(.15, Math.hypot(t[0] - B.x, t[1] - B.z) / 22)); }
      if (k === 'ArrowLeft') K.a -= e.shiftKey ? .01 : .035; if (k === 'ArrowRight') K.a += e.shiftKey ? .01 : .035;
      if (k === 'ArrowUp') K.p = Math.min(1, K.p + .03); if (k === 'ArrowDown') K.p = Math.max(.02, K.p - .03);
      C.gyaw = Math.atan2(-Math.cos(K.a), -Math.sin(K.a)); C.mode = 'follow';
    } else if ((k === ' ' || k === 'Enter') && K.on && canShoot() && (!t || t === document.body || t === R.cv)) { e.preventDefault(); e.stopImmediatePropagation(); shoot(Math.cos(K.a), Math.sin(K.a), K.p); }
  }, true);

  /* ================= frame ================= */
  let raf = 0, last = 0, acc = 0;
  function loop() { if (!raf && R.ok && R.on) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; if (!R.on || !R.ok || document.hidden) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    if (R.hole === G.hole || G.state !== 'play') {
      acc += dt; let n = 0;
      while (acc >= STEP && n++ < 40) { simT += STEP; physStep(STEP); acc -= STEP; }
    }
    animate(dt);
    camUpdate(dt);
    R.rd.render(R.sc, R.cam);
    raf = requestAnimationFrame(frame);
  }
  function animate(dt) {
    const T = R.T, H = HOLES[R.hole], t = simT, rm = RM.matches;
    // ball
    let by = H.h(B.x, B.z) + BR;
    if (B.st === 'drop') {
      B.t += dt; const k = Math.min(1, B.t / .38);
      B.x = B.dx + (H.cup[0] - B.dx) * k; B.z = B.dz + (H.cup[1] - B.dz) * k; by = H.h(H.cup[0], H.cup[1]) + BR - k * k * .3;
      if (B.t >= .38 && G.state === 'play' && R.hole === G.hole) { B.st = 'in'; holeDone(G.strokes); }
    } else if (B.st === 'in' || B.st === 'gone') by = H.h(H.cup[0], H.cup[1]) - .2;
    else if (B.st === 'air') by = B.y;
    else if (B.st === 'tube') by = H.h(B.x, B.z) + BR - Math.min(.5, B.t * 2.2);
    else if (B.st === 'sink') {
      B.t += dt; by -= Math.min(.3, B.t * .5);
      if (B.t > .9) {
        G.strokes++; Object.assign(B, { x: B.lx, z: B.lz, vx: 0, vz: 0, st: 'rest', t: 0 }); by = H.h(B.x, B.z) + BR;
        if (G.strokes >= MAXS && G.state === 'play') holeDone(MAXS, true); else { aimCam(); hud(); }
      }
    }
    if (G.state === 'idle' || R.hole !== G.hole) by = -50;
    B.y = by;
    const sp = Math.hypot(B.vx, B.vz);
    if (sp > .001 && B.st === 'roll') { R.v3.set(B.vz / sp, 0, -B.vx / sp); R.q.setFromAxisAngle(R.v3, sp * dt / BR); R.ball.quaternion.premultiply(R.q); }
    R.ball.position.set(B.x, by, B.z); R.ball.visible = by > -40 && B.st !== 'gone' && (G.vs !== 'mp' || G.k > 0 || G.ok > 0 || G.first === 'me' || G.state !== 'play');
    // ring under a ball that is ready to hit
    const ready = canShoot();
    R.ring.visible = ready && !A.on; if (R.ring.visible) { R.ring.position.set(B.x, by - BR + .015, B.z); const s = 1 + (rm ? 0 : Math.sin(performance.now() / 260) * .12); R.ring.scale.set(s, 1, s); }
    // aim arrow
    const aiming = ready && ((A.on && A.p > .02) || K.on), p = A.on ? A.p : K.p;
    R.arrow.visible = aiming;
    if (aiming) {
      const dx = A.on ? A.dx : Math.cos(K.a), dz = A.on ? A.dz : Math.sin(K.a), key = [dx, dz, p, B.x, B.z, G.hole, COURSE].join();
      if (key !== R.aimKey) {
        R.aimKey = key; const P = R.arrow.geometry.attributes.position, U = R.arrow.geometry.attributes.uv, s0 = BR + .05, L = Math.max(.3, aimLen(dx, dz, rollLen(p)) - s0), w = .22;
        for (let k = 0; k <= AN; k++) {
          const s = s0 + L * k / AN, x = B.x + dx * s, z = B.z + dz * s, y = H.h(x, z) + .03;
          P.setXYZ(k * 2, x + dz * w, y, z - dx * w); P.setXYZ(k * 2 + 1, x - dz * w, y, z + dx * w); U.setXY(k * 2, s / .5, 1); U.setXY(k * 2 + 1, s / .5, 0);
        }
        P.needsUpdate = U.needsUpdate = true; R.aimL = L;
      }
      R.arrow.material.map.offset.x = rm ? 0 : -(performance.now() / 600 % 1);
      R.arrow.material.color.setHSL(.15 - p * .15, 1, .58);
    }
    const pw = $('gfPow'); if (pw) { pw.hidden = !aiming; if (aiming) pw.firstChild.style.width = Math.round(p * 100) + '%'; }
    // flag lifts out when the ball gets close, and waves
    const near = Math.hypot(B.x - H.cup[0], B.z - H.cup[1]) < 1.6 && (B.st === 'roll' || B.st === 'drop' || B.st === 'in');
    R.flagUp += ((near ? 1 : 0) - R.flagUp) * (1 - Math.exp(-dt * 6)); R.flag.position.y = H.h(H.cup[0], H.cup[1]) - .3 + R.flagUp * 1.4;
    if (!rm) { const g = R.cloth.geometry, p0 = g.attributes.position, base = g.userData.base, tt = performance.now() / 1000; for (let k = 0; k < p0.count; k++) { const x = base[k * 3]; p0.setZ(k, Math.sin(x * 7 - tt * 5) * .06 * x + Math.sin(x * 13 - tt * 8) * .015 * x); } p0.needsUpdate = true; g.computeVertexNormals(); }
    // moving parts
    for (const { s, m } of R.sliders) { const mid = (s.x0 + s.x1) / 2, amp = (s.x1 - s.x0) / 2, x = mid + amp * Math.sin((t / s.T + s.ph) * Math.PI * 2); m.position.set(x, H.h(x, s.z) + .14, s.z); }
    for (const sp of R.spins) sp.g.rotation.y = -sp.s.w * t;
    if (R.boostTex) R.boostTex.offset.x = rm ? 0 : -((performance.now() / 500) % 1);
    if (R.mill) R.mill.blades.rotation.z = MILLW * t;
    for (const b of R.bumpers) { b.t = Math.max(0, b.t - dt * 3); const k = 1 + b.t * .6; b.halo.scale.setScalar(b.r * 4 * k); b.tor.material.color.setHSL(.9 - b.t * .4, 1, .55 + b.t * .3); }
    if (R.wnorm) { R.wnorm.offset.x = (t * .02) % 1; R.wnorm.offset.y = (t * .013) % 1; }
    // the other player's ball
    turnTick(performance.now());
    const showO = (G.vs === 'mp' || G.vs === 'pt') && G.state === 'play' && O.on && G.om !== 4 && G.oh === G.hole && R.hole === G.hole && (G.vs === 'pt' || G.ok > 0 || G.k > 0 || G.first === 'op');
    R.ghost.visible = R.ghostTag.visible = !!showO;
    if (showO) {
      const a = 1 - Math.exp(-dt * 14), px = O.x, pz = O.z;
      O.x += (O.tx - O.x) * a; O.z += (O.tz - O.z) * a;
      let y = H.h(O.x, O.z) + BR;
      if (G.om === 5 && O.ty != null) { O.y = O.y == null ? O.ty : O.y + (O.ty - O.y) * a; y = O.y; } else O.y = null;
      if (G.om === 3) { const cd = Math.hypot(O.x - H.cup[0], O.z - H.cup[1]); y -= .32 * Math.max(0, 1 - cd / CUP); }
      if (G.om === 2) { O.t += dt; y -= Math.min(.3, O.t * .5); } else O.t = 0;
      const mv = Math.hypot(O.x - px, O.z - pz); if (mv > 1e-4) { R.v3.set((O.z - pz) / mv, 0, -(O.x - px) / mv); R.q.setFromAxisAngle(R.v3, mv / BR); R.ghost.quaternion.premultiply(R.q); }
      R.ghost.position.set(O.x, y, O.z); R.ghostTag.position.set(O.x, y + .48, O.z);
      if (R.ghostTag.userData.n !== G.opp) { R.ghostTag.userData.n = G.opp; if (R.ghostTag.material.map) R.ghostTag.material.map.dispose(); R.ghostTag.material.map = new T.CanvasTexture(labelCanvas(G.opp)); R.ghostTag.material.needsUpdate = true; }
    }
    if (G.vs === 'pt') ptGhosts(dt, H);
    // particles
    const pa = R.parts.geometry.attributes.position, pc = R.parts.geometry.attributes.color;
    R.pv = R.pv.filter(q => (q.t += dt) < q.life);
    R.pv.forEach((q, k) => { q.vy -= 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; pa.setXYZ(k, q.x, q.y, q.z); const f = 1 - q.t / q.life; pc.setXYZ(k, q.c[0] * f, q.c[1] * f, q.c[2] * f); });
    for (let k = R.pv.length; k < R.pN; k++) pa.setXYZ(k, 0, -99, 0);
    pa.needsUpdate = pc.needsUpdate = true;
    hudTick();
  }

  /* ================= HUD & panel ================= */
  function titleCard() {
    const H = HOLES[G.hole], el = $('gfTitle'); if (!el) return;
    el.innerHTML = `<small>Hole ${G.hole + 1} of ${HOLES.length}</small><b>${H.n}</b><span>Par ${H.par}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    $('gfBan').hidden = true;
  }
  function banner(t1, t2, cls, kind) { const b = $('gfBan'); b.innerHTML = `<b>${t1}</b><span>${t2}</span>`; b.className = 'gban ' + (cls || '') + ' ' + (kind || ''); b.hidden = false; if (kind !== 'end' && kind !== 'wait') { clearTimeout(banner.t); banner.t = setTimeout(() => { if (b.className.indexOf('end') < 0 && b.className.indexOf('wait') < 0) b.hidden = true; }, 2000); } }
  let hudKey = '';
  function hud() {
    const d = D(); if (!d) return; const H = HOLES[G.hole], live = G.state === 'play';
    const opTot = sum(G.op), opThru = G.op.filter(v => v).length;
    const oppTxt = G.state === 'idle' ? '' : G.vs === 'pt' ? ptTurnTxt() : G.vs === 'bot' ? `${G.opp}: ${opThru ? opTot + ' thru ' + opThru : '–'}` : `${d.esc(G.opp)}: ${opThru ? opTot + ' thru ' + opThru : '–'}`;
    const key = [G.state, G.hole, G.strokes, sum(G.me), oppTxt, G.done, COURSE].join('|'); if (key === hudKey) return; hudKey = key; if (G.scPin || G.scAuto) card();
    $('gfTop').innerHTML = G.state === 'idle' ? '<b>Mini Golf</b><span>' + CNAME[COURSE] + ' · 5 holes · par ' + PARS + '</span>' : `<b>Hole ${G.hole + 1}/${HOLES.length}</b><span>${H.n} · Par ${H.par}</span>`;
    $('gfSt').innerHTML = G.state === 'idle' ? '<span>Place a bet and tee off</span>' : `<b>${live && !G.done ? 'Strokes ' + G.strokes : 'Total ' + sum(G.me)}</b><span>You ${sum(G.me) || 0}${G.me.length ? ' thru ' + G.me.filter(v => v).length : ''}${oppTxt ? ' · ' + oppTxt : ''}</span>`;
  }
  function hudTick() {
    const hint = $('gfHint'); if (!hint) return; let t = '', cls = '';
    if (G.vs === 'pt' && G.state === 'play' && R.hole === G.hole) {
      const a = PT.rows.find(p => p.id === PT.turn && p.id !== PT.me), n = a ? D().esc(a.n) : '';
      if (canShoot()) { if (!A.on) { const left = Math.max(0, Math.ceil(PT_CLOCK - (performance.now() - G.turnT) / 1000)); t = 'Your turn! Drag back from the ball to putt' + (G.turnT && left <= 15 ? ` · ${left}s` : ''); cls = 'go'; } }
      else if (B.st === 'roll' || B.st === 'drop' || B.st === 'sink' || B.st === 'air' || B.st === 'tube') t = '';
      else if (PT.hend) t = '';
      else if (G.me[G.hole]) t = a ? `You're in! ${n} is putting` : `You're in!`;
      else t = a ? `${n}'s turn${a.bot ? '' : '. Watch their putt'}` : '';
      cls = cls || 'wt';
    } else if (G.vs === 'mp' && G.state === 'play' && !G.done && R.hole === G.hole) {
      const n = D().esc(G.opp);
      if (canShoot()) { if (!A.on) { const left = Math.max(0, Math.ceil(SHOT_CLOCK - (performance.now() - G.turnT) / 1000)); t = 'Your turn! Drag back from the ball to putt' + (G.turnT && left <= 15 ? ` · ${left}s` : ''); cls = 'go'; } }
      else if (B.st === 'roll' || B.st === 'drop' || B.st === 'sink') t = '';
      else if (G.oh !== G.hole) t = G.me[G.hole] ? '' : `Waiting for ${n} to reach this hole…`;
      else if (G.me[G.hole] && G.op[G.hole]) t = '';
      else if (G.me[G.hole]) t = `You're in! Watching ${n} finish the hole`;
      else t = `${n}'s turn. Watch their putt`;
      cls = cls || 'wt';
    } else if (canShoot() && G.hint && !A.on) t = 'Drag back from the ball, aim the arrow and let go';
    if (hint.textContent !== t) hint.textContent = t;
    if (hint.hidden !== !t) hint.hidden = !t;
    if (hint.dataset.k !== cls) { hint.dataset.k = cls; hint.className = 'ghint ' + cls; }
  }
  /* head-to-head record against each opponent, kept on this device */
  const recKey = () => G.vs === 'bot' ? 'Bot · ' + LVN[G.level] : G.opp;
  function recGet() { try { const o = JSON.parse(localStorage.getItem('dfc-golf-rec') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } }
  function recAdd(r, me, op) {
    const all = recGet(), k = recKey(), e = all[k] || { n: 0, w: 0, l: 0, t: 0, me: 0, op: 0, c: 0 };
    e.n++; if (r > 0) e.w++; else if (r < 0) e.l++; else e.t++;
    if (me && op) { e.me += me; e.op += op; e.c++; }
    all[k] = e; try { localStorage.setItem('dfc-golf-rec', JSON.stringify(all)); } catch (_) { }
  }
  function recLine(esc) {
    const e = recGet()[recKey()], who = esc(G.vs === 'bot' ? 'Bot' : G.opp);
    if (!e || !e.n) return `<p class="grec">First round against ${esc(recKey())}. Your record against them builds up here.</p>`;
    const avg = e.c ? ` · Avg strokes: <b>You ${(e.me / e.c).toFixed(1)}</b> vs ${who} ${(e.op / e.c).toFixed(1)}` : '';
    return `<p class="grec">Overall vs ${esc(recKey())}: <b>${e.n}</b> ${e.n === 1 ? 'round' : 'rounds'} · <b class="w">${e.w}W</b> <b class="l">${e.l}L</b> ${e.t}T${avg}</p>`;
  }
  function scTable(esc, live) {
    const cur = i => i === G.hole && G.state === 'play';
    const cell = (v, i, run) => {
      if (!v) return `<td class="${cur(i) ? 'cur' : ''}">${live && cur(i) && run ? `<i>${run}</i>` : '–'}</td>`;
      const df = v - PAR[i]; return `<td class="${df < 0 ? 'un' : df > 0 ? 'ov' : 'pr'}${cur(i) ? ' cur' : ''}">${v}</td>`;
    };
    const vp = arr => { const n = arr.filter(v => v).length; if (!n) return '–'; const d = arr.reduce((t, v, i) => t + (v ? v - PAR[i] : 0), 0); return d === 0 ? 'E' : (d > 0 ? '+' : '') + d; };
    if (G.vs === 'pt' && PT.rows.length) {
      const rows = PT.rows.map(p => { const me = p.id === PT.me, sc = me ? G.me : (p.s || []).map(v => v || undefined); return `<tr class="${me ? 'me' : 'op'}"><td style="--pc:${p.c}"><i class="gdot"></i>${me ? 'You' : esc(String(p.n).slice(0, 10))}</td>${HOLES.map((_, i) => cell(sc[i], i, me ? G.strokes : p.h === G.hole ? p.k : 0)).join('')}<td><b>${sum(sc) || '–'}</b></td>${live ? `<td>${vp(sc)}</td>` : ''}</tr>`; }).join('');
      return `<table class="gpt"><thead><tr><th>Hole</th>${HOLES.map((_, i) => `<th class="${cur(i) ? 'cur' : ''}">${i + 1}</th>`).join('')}<th>Tot</th>${live ? '<th>±Par</th>' : ''}</tr></thead><tbody>
      <tr class="par"><td>Par</td>${PAR.map(p => `<td>${p}</td>`).join('')}<td>${PARS}</td>${live ? '<td></td>' : ''}</tr>${rows}</tbody></table>`;
    }
    const opName = G.state === 'idle' ? (G.vs === 'mp' ? 'Them' : 'Bot') : G.vs === 'bot' ? 'Bot' : esc(G.opp.slice(0, 10));
    const opRun = G.vs === 'mp' && G.oh === G.hole ? G.on : 0;
    return `<table><thead><tr><th>Hole</th>${HOLES.map((_, i) => `<th class="${cur(i) ? 'cur' : ''}">${i + 1}</th>`).join('')}<th>Tot</th>${live ? '<th>±Par</th>' : ''}</tr></thead><tbody>
      <tr class="par"><td>Par</td>${PAR.map(p => `<td>${p}</td>`).join('')}<td>${PARS}</td>${live ? '<td></td>' : ''}</tr>
      <tr class="me"><td>You</td>${HOLES.map((_, i) => cell(G.me[i], i, G.strokes)).join('')}<td><b>${sum(G.me) || '–'}</b></td>${live ? `<td>${vp(G.me)}</td>` : ''}</tr>
      <tr class="op"><td>${opName}</td>${HOLES.map((_, i) => cell(G.op[i], i, opRun)).join('')}<td><b>${sum(G.op) || '–'}</b></td>${live ? `<td>${vp(G.op)}</td>` : ''}</tr></tbody></table>`;
  }
  function card() {
    const d = D(), el = $('gfCard'); if (!el || !d) return;
    el.innerHTML = scTable(d.esc, false) + (G.state === 'idle' ? '' : recLine(d.esc));
    const ov = $('gfSc'); if (!ov) return;
    const on = G.state !== 'idle' && (G.scPin || G.scAuto);
    ov.hidden = !on; R.wrap && R.wrap.classList.toggle('scon', on);
    const vb = document.querySelector('#gfView [data-a="s"]'); if (vb) vb.setAttribute('aria-pressed', String(on));
    if (on) {
      const me = sum(G.me), op = sum(G.op), lead = G.vs === 'pt' ? ptLead() : !me && !op ? '' : me < op ? `You lead by ${op - me}` : op < me ? `${G.vs === 'bot' ? 'Bot' : d.esc(G.opp)} leads by ${me - op}` : 'All square';
      ov.innerHTML = `<div class="gsch"><b>Scorecard</b><span>${G.state === 'play' ? lead : 'Final'}</span><button data-a="x" aria-label="Close scorecard">✕</button></div>` + scTable(d.esc, true) + (G.vs === 'pt' ? '' : recLine(d.esc));
    }
  }
  function ui() {
    const d = D(); if (!d) return;
    const mp = d.MP.on && d.MP.g === 'golf', play = G.state === 'play';
    document.querySelectorAll('#gfDiff button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.level)); b.disabled = play || mp; });
    const q = $('gfQuit'); q.disabled = !play; if (!q.dataset.arm) q.textContent = G.vs === 'mp' && play ? 'Forfeit match' : 'Forfeit round';
    if (d.view !== 'golf') return;
    const g = $('go'); g.className = 'go';
    if (mp) { g.disabled = true; g.textContent = d.MP.st === 'join' ? 'Connecting…' : d.MP.st === 'done' ? 'Match over' : 'Match vs ' + d.MP.oppName; return; }
    if (play) { g.disabled = true; g.textContent = 'Round in progress'; }
    else { g.disabled = false; g.textContent = G.state === 'done' ? 'Play again' : 'Tee off'; }
  }
  $('gfDiff').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; G.level = b.dataset.v; try { localStorage.setItem('dfc-golf-lv', G.level); } catch (_) { }
    if (G.state !== 'play') { setCourse(G.level); G.me = []; G.op = []; G.hole = 0; if (G.state === 'done') G.state = 'idle'; $('gfBan').hidden = true; if (R.ok) { loadHole(0); C.mode = 'idle'; } hud(); card(); }
    ui();
  });
  $('gfQuit').addEventListener('click', forfeit);
  $('gfView').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a === 'l') { C.gyaw += Math.PI / 4; if (C.mode === 'idle' || C.mode === 'over') C.mode = G.state === 'play' ? 'follow' : C.mode; }
    else if (a === 'r') { C.gyaw -= Math.PI / 4; if (C.mode === 'over') C.mode = 'follow'; }
    else if (a === 'o') { C.mode = C.mode === 'over' ? 'follow' : 'over'; if (G.state !== 'play' && C.mode === 'follow') C.mode = 'idle'; }
    else if (a === 'c') { if (G.state === 'play') { aimCam(); C.gd = 5.4; C.gp = .4; } else C.mode = 'idle'; }
    else if (a === 's') { const on = !$('gfSc').hidden; G.scPin = !on; if (on) G.scAuto = false; card(); }
    else if (a === 'f') fullscreen();
  });
  $('gfSc').addEventListener('click', e => { if (e.target.closest('[data-a="x"]')) { G.scPin = false; G.scAuto = false; card(); } });

  /* ---------- screen size: drag the corner grip, or go full screen ---------- */
  const SZ = { w: 0, h: 0 };
  try { const z = JSON.parse(localStorage.getItem('dfc-golf-size') || 'null'); if (z && z.w > 0 && z.h > 0) Object.assign(SZ, z); } catch (_) { }
  function heroOf() { return $('gfs').closest('.hero'); }
  function colLimit(hero) { const cs = getComputedStyle(hero), cols = cs.gridTemplateColumns.split(' ').length, gap = parseFloat(cs.columnGap) || 0; return cols > 1 ? (hero.clientWidth - gap) * 1.65 / 2.65 : hero.clientWidth; }
  function applySize(on) {
    const s = $('gfs'), board = $('board'), hero = heroOf(); if (!s || !board || !hero) return;
    if (!on || !SZ.w) { s.style.height = ''; s.style.aspectRatio = ''; s.style.maxHeight = ''; if (board.dataset.sz === 'gf' || on) { board.style.width = ''; hero.classList.remove('gwide'); delete board.dataset.sz; } return; }
    board.dataset.sz = 'gf'; // Sumo shares the board, so only undo a size Golf set
    hero.classList.remove('gwide'); const lim = colLimit(hero), wide = SZ.w > lim + 4;
    hero.classList.toggle('gwide', wide);
    const w = Math.max(Math.min(420, hero.clientWidth), Math.min(SZ.w, wide ? hero.clientWidth : lim)), h = Math.max(260, Math.min(SZ.h, innerHeight * .92));
    board.style.width = w + 'px'; s.style.height = h + 'px'; s.style.aspectRatio = 'auto'; s.style.maxHeight = 'none';
  }
  (function grip() {
    const g = $('gfGrip'); if (!g) return; let st = null;
    g.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const b = $('board'); st = { x: e.clientX, y: e.clientY, w: b.offsetWidth, h: $('gfs').offsetHeight, id: e.pointerId }; try { g.setPointerCapture(e.pointerId); } catch (_) { } });
    g.addEventListener('pointermove', e => { if (!st || e.pointerId !== st.id) return; SZ.w = st.w + (e.clientX - st.x); SZ.h = st.h + (e.clientY - st.y); applySize(true); });
    const end = e => { if (!st || e.pointerId !== st.id) return; st = null; try { localStorage.setItem('dfc-golf-size', JSON.stringify(SZ)); } catch (_) { } };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', () => { SZ.w = SZ.h = 0; try { localStorage.removeItem('dfc-golf-size'); } catch (_) { } applySize(false); });
    g.addEventListener('keydown', e => { const st2 = { ArrowRight: [40, 0], ArrowLeft: [-40, 0], ArrowDown: [0, 30], ArrowUp: [0, -30] }[e.key]; if (!st2) return; e.preventDefault(); e.stopPropagation(); const b = $('board'); SZ.w = (SZ.w || b.offsetWidth) + st2[0]; SZ.h = (SZ.h || $('gfs').offsetHeight) + st2[1]; applySize(true); try { localStorage.setItem('dfc-golf-size', JSON.stringify(SZ)); } catch (_) { } });
  })();
  function fullscreen() {
    const s = $('gfs'), fe = document.fullscreenElement || document.webkitFullscreenElement;
    if (fe || s.classList.contains('gfull')) { if (fe) (document.exitFullscreen || document.webkitExitFullscreen).call(document); s.classList.remove('gfull'); return; }
    const rq = s.requestFullscreen || s.webkitRequestFullscreen;
    if (rq) Promise.resolve(rq.call(s)).catch(() => s.classList.add('gfull')); else s.classList.add('gfull');
  }
  addEventListener('resize', () => { if (R.on && SZ.w) applySize(true); });
  // no browser right-click menu over the course; right-drag turns the camera instead
  $('gfs').addEventListener('contextmenu', e => e.preventDefault());
  try { const l = localStorage.getItem('dfc-golf-lv'); if (MULT[l]) G.level = l; } catch (_) { }
  setCourse(G.level);

  function show(on) {
    R.on = on; applySize(on); if (!on) { const s = $('gfs'); if (s) s.classList.remove('gfull'); return; }
    ui(); hud(); card();
    load3D(); if (R.ok) { resize(); loop(); }
  }
  addEventListener('visibilitychange', () => { if (!document.hidden && R.on) loop(); });

  window.GF = {
    show, go, ui, mpBegin, mpTick, mpEnd, mpAbort, ptBegin, ptMine, ptSync, ptEnd, ptPlan, ptTee, ptBotStep, MAXS, get busy() { return G.state === 'play'; },
    _G: G, _B: B, _R: R, _C: C, get _H() { return HOLES; }, _O: O, _course: lv => { setCourse(lv); }, _turn: () => canShoot(), _shoot: (a, p) => shoot(Math.cos(a), Math.sin(a), p), _hole: i => startHole(i)
  };
})();
