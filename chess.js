/* Dead Fresh Carlton: 3D chess. Rules come from chess-engine.js, the casino hooks
   (bets, sounds, head-to-head rooms) from window.DFC, which the main script sets up.
   three.js is only downloaded the first time someone opens the chess table. */
(function () {
  'use strict';
  const E = window.ChessEngine;
  const $ = id => document.getElementById(id);
  const D = () => window.DFC;
  const MULT = { easy: 1.1, mid: 1.4, hard: 2 };
  const LVN = { easy: 'Easy', mid: 'Medium', hard: 'Hard' };
  const CLOCK = 5 * 60000, INC = 2000;

  const G = {
    s: E.start(), state: 'idle', vs: 'bot', level: 'mid', pref: 'w', white: true,
    moves: [], sans: [], bet: 0, last: null, sel: -1, thinking: false, ask: 0,
    over: null, opp: 'Bot', clk: [CLOCK, CLOCK], tick: 0, oppMoves: 0, flipped: false, capW: [], capB: []
  };
  const myTurn = () => G.state === 'play' && G.s.w === G.white && !G.thinking && !R.anim.length;

  /* ================= 3D ================= */
  const R = { ok: false, loading: null, on: false, dirty: true, anim: [], meshes: new Array(64).fill(null), tray: [], theta: 0, phi: .74, dist: 15, ptr: new Map(), pinch: 0 };
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
  function load3D() {
    if (R.loading) return R.loading;
    R.loading = (window.THREE ? Promise.resolve() : loadScript('vendor/three.min.js'))
      .then(() => window.THREE.RoomEnvironment ? 0 : loadScript('vendor/RoomEnvironment.js'))
      .then(build3D)
      .catch(e => { console.error(e); $('chLoad').textContent = 'The 3D board could not load here. Check your connection, or try a browser with WebGL switched on.'; R.loading = null; });
    return R.loading;
  }

  /* seeded random so every board gets the same grain */
  let seed = 7; const rr = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  function grain(g, x, y, w, h, c0, c1, c2, vert) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = c0; g.fillRect(x, y, w, h);
    const len = vert ? h : w, across = vert ? w : h, n = Math.max(8, Math.floor(across / 2.4));
    for (let i = 0; i < n; i++) {
      const p = (i + rr()) * across / n, f1 = .004 + rr() * .01, f2 = .02 + rr() * .03, a1 = 2 + rr() * 7, a2 = rr() * 1.5, ph = rr() * 7;
      g.strokeStyle = rr() < .6 ? c1 : c2; g.globalAlpha = .06 + rr() * .2; g.lineWidth = .5 + rr() * 2.4;
      g.beginPath();
      for (let t = -10; t <= len + 10; t += 6) {
        const o = Math.sin(t * f1 + ph) * a1 + Math.sin(t * f2 + ph * 2) * a2;
        const px = vert ? x + p + o : x + t, py = vert ? y + t : y + p + o;
        t < -4 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.stroke();
    }
    for (let i = 0; i < w * h / 900; i++) { g.globalAlpha = .08 + rr() * .12; g.fillStyle = c2; const px = x + rr() * w, py = y + rr() * h; vert ? g.fillRect(px, py, .8, 2 + rr() * 5) : g.fillRect(px, py, 2 + rr() * 5, .8); }
    const lg = g.createLinearGradient(x, y, x + w, y + h); lg.addColorStop(0, 'rgba(255,255,255,.05)'); lg.addColorStop(1, 'rgba(0,0,0,.08)');
    g.globalAlpha = 1; g.fillStyle = lg; g.fillRect(x, y, w, h);
    g.restore();
  }
  const BW = 9.6, BRD = (BW - 8) / 2; // board top width, border width (world units)
  function boardTexture(T) {
    const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'), u = T / BW, o = BRD * u;
    seed = 11;
    // border: four mitred walnut strips
    const dark = ['#3b2216', '#24130b', '#57331f'];
    const strips = [[0, 0, T, o, false], [0, T - o, T, o, false], [0, 0, o, T, true], [T - o, 0, o, T, true]];
    strips.forEach(([x, y, w, h, v], i) => {
      g.save(); g.beginPath();
      if (i === 0) { g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T - o, o); g.lineTo(o, o); }
      if (i === 1) { g.moveTo(0, T); g.lineTo(T, T); g.lineTo(T - o, T - o); g.lineTo(o, T - o); }
      if (i === 2) { g.moveTo(0, 0); g.lineTo(o, o); g.lineTo(o, T - o); g.lineTo(0, T); }
      if (i === 3) { g.moveTo(T, 0); g.lineTo(T - o, o); g.lineTo(T - o, T - o); g.lineTo(T, T); }
      g.closePath(); g.clip(); grain(g, x, y, w, h, dark[0], dark[1], dark[2], v); g.restore();
    });
    // squares: maple and walnut, grain alternating like parquet
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const light = (r + f) % 2 === 1, x = o + f * u, y = o + (7 - r) * u;
      if (light) grain(g, x, y, u, u, ['#e6cc9a', '#e9d1a2', '#e2c793'][(r * 3 + f) % 3], '#c49a5c', '#b08546', (r + f) % 4 === 1);
      else grain(g, x, y, u, u, ['#6e4428', '#6a4126', '#734829'][(r * 5 + f) % 3], '#3f2414', '#2f1a0d', (r + f) % 4 === 0);
    }
    // brass and green inlay lines
    g.strokeStyle = '#c9a45c'; g.lineWidth = u * .028; g.strokeRect(o - u * .05, o - u * .05, 8 * u + u * .1, 8 * u + u * .1);
    g.strokeStyle = 'rgba(61,255,162,.55)'; g.lineWidth = u * .014; g.strokeRect(o - u * .14, o - u * .14, 8 * u + u * .28, 8 * u + u * .28);
    g.strokeStyle = '#c9a45c'; g.lineWidth = u * .02; g.strokeRect(u * .12, u * .12, T - u * .24, T - u * .24);
    // coordinates
    g.fillStyle = 'rgba(236,216,168,.9)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `italic 600 ${Math.round(u * .34)}px "Playfair Display", Georgia, serif`;
    for (let i = 0; i < 8; i++) {
      const p = o + (i + .5) * u;
      g.fillText('abcdefgh'[i], p, T - o / 2);
      g.fillText(String(8 - i), o / 2, p);
      g.save(); g.translate(p, o / 2); g.rotate(Math.PI); g.fillText('abcdefgh'[i], 0, 0); g.restore();
      g.save(); g.translate(T - o / 2, p); g.rotate(Math.PI); g.fillText(String(8 - i), 0, 0); g.restore();
    }
    return c;
  }
  function sideTexture() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d'); seed = 23;
    grain(g, 0, 0, 1024, 64, '#3b2216', '#24130b', '#57331f', false);
    g.fillStyle = 'rgba(201,164,92,.85)'; g.fillRect(0, 6, 1024, 2);
    return c;
  }
  function feltTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#0f2e20'; g.fillRect(0, 0, 256, 256);
    const id = g.getImageData(0, 0, 256, 256), d = id.data; seed = 5;
    for (let i = 0; i < d.length; i += 4) { const n = (rr() - .5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0); return c;
  }
  function glowTexture(col) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, col); rg.addColorStop(.55, col.replace(/[\d.]+\)$/, '.35)')); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128); return c;
  }

  /* ---------- pieces: turned Staunton profiles ---------- */
  function arc(cx, cy, r, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([Math.max(0, cx + r * Math.cos(a)), cy + r * Math.sin(a)]); } return o; }
  function foot(r) {
    return [[0, 0], [r - .02, 0], ...arc(r - .02, .02, .02, -90, 0, 3), ...arc(r - .045, .065, .045, 0, 100, 5),
      [r - .07, .118], ...arc(r - .085, .15, .03, -80, 80, 5), [r - .12, .185]];
  }
  const PROF = {
    1: r => [...foot(.33), [.2, .2], [.155, .29], [.12, .41], [.105, .48], [.18, .5], [.195, .52], [.18, .545], [.1, .555], ...arc(0, .7, .155, -64, 90, 14)],
    4: r => [...foot(.36), [.25, .2], [.225, .3], [.205, .48], [.205, .6], [.24, .64], [.27, .665], [.27, .69], [.245, .71], [.255, .73], [.275, .76], [.275, .84], [.19, .84], [.19, .82], [0, .82]],
    2: r => [...foot(.36), [.26, .2], [.25, .25], [.27, .27], [.27, .3], [0, .3]],
    3: r => [...foot(.35), [.22, .2], [.17, .3], [.125, .48], [.105, .6], [.19, .63], [.205, .655], [.185, .68], [.1, .69], [.12, .71], [.155, .76], [.172, .82], [.166, .88], [.142, .95], [.105, 1.0], [.06, 1.04], [.035, 1.06], ...arc(0, 1.1, .048, -45, 90, 8)],
    5: r => [...foot(.38), [.25, .2], [.19, .32], [.135, .55], [.112, .71], [.2, .745], [.218, .77], [.195, .795], [.112, .81], [.13, .84], [.17, .95], [.215, 1.07], [.232, 1.1], [.2, 1.115], [.14, 1.135], [.09, 1.17], ...arc(0, 1.215, .065, -45, 90, 8)],
    6: r => [...foot(.39), [.26, .2], [.2, .32], [.142, .58], [.122, .78], [.212, .815], [.228, .84], [.205, .865], [.122, .88], [.14, .91], [.188, 1.04], [.21, 1.12], [.18, 1.15], [.12, 1.17], [.075, 1.2], [0, 1.215]]
  };
  const GEO = {};
  function geo(t) {
    if (GEO[t]) return GEO[t];
    const T = window.THREE, list = [];
    const lathe = new T.LatheGeometry(PROF[t]().map(p => new T.Vector2(p[0], p[1])), 48); list.push(lathe);
    if (t === 4) { // crenellations
      const shapes = [];
      for (let k = 0; k < 6; k++) { const a0 = k * Math.PI / 3 + .16, a1 = (k + 1) * Math.PI / 3 - .16, s = new T.Shape(); s.absarc(0, 0, .275, a0, a1, false); s.absarc(0, 0, .19, a1, a0, true); shapes.push(s); }
      list.push(new T.ExtrudeGeometry(shapes, { depth: .1, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 2, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, .83, 0));
    }
    if (t === 2) { // knight's head
      const s = new T.Shape(), pts = [[.26, 0], [.22, .12], [.16, .28], [.2, .4], [.36, .47], [.46, .55], [.475, .64], [.41, .705], [.24, .8], [.15, .88], [.11, .99], [.05, 1.05], [-.01, .93], [-.14, .87], [-.24, .71], [-.3, .5], [-.33, .28], [-.31, .08], [-.27, 0]];
      s.moveTo(-.27, 0); s.lineTo(.26, 0); s.splineThru(pts.slice(1).map(p => new T.Vector2(p[0], p[1]))); s.lineTo(-.27, 0);
      const e = new T.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelThickness: .07, bevelSize: .05, bevelSegments: 5, curveSegments: 40 });
      e.translate(0, 0, -.1); e.scale(.78, .78, .78); e.translate(-.02, .27, 0); list.push(e);
      const eye = new T.SphereGeometry(.03, 12, 8); list.push(eye.clone().translate(.15, .27 + .78 * .74, .135), eye.clone().translate(.15, .27 + .78 * .74, -.135));
    }
    if (t === 5) { const b = new T.SphereGeometry(.036, 14, 10); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; list.push(b.clone().translate(Math.cos(a) * .21, 1.125, Math.sin(a) * .21)); } }
    if (t === 6) {
      const s = new T.Shape(), w = .035, h = .035;
      s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, .13); s.lineTo(.1, .13); s.lineTo(.1, .2); s.lineTo(w, .2); s.lineTo(w, .29); s.lineTo(-w, .29); s.lineTo(-w, .2); s.lineTo(-.1, .2); s.lineTo(-.1, .13); s.lineTo(-w, .13); s.lineTo(-w, 0);
      list.push(new T.ExtrudeGeometry(s, { depth: h * 2, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 }).translate(0, 1.2, -h));
    }
    return GEO[t] = list;
  }
  function makePiece(p) {
    const T = window.THREE, t = Math.abs(p), white = p > 0, grp = new T.Group();
    for (const g of geo(t)) { const m = new T.Mesh(g, white ? R.matW : R.matB); m.castShadow = true; m.receiveShadow = true; grp.add(m); }
    grp.userData.p = p;
    if (t === 2) grp.rotation.y = white ? Math.PI / 2 + .5 : -Math.PI / 2 + .5;
    if (t === 3 || t === 6) grp.rotation.y = .4;
    return grp;
  }
  const sqX = s => (s & 7) - 3.5, sqZ = s => 3.5 - (s >> 3);

  function build3D() {
    const T = window.THREE, wrap = $('chs'), cv = $('chc');
    let rd;
    try { rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { $('chLoad').textContent = 'Your browser has 3D (WebGL) switched off, so the chess table can’t be drawn here.'; return; }
    rd.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = .92;
    rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap; rd.physicallyCorrectLights = false;
    const sc = new T.Scene(); sc.background = new T.Color(0x07130e); sc.fog = new T.Fog(0x07130e, 20, 42);
    const pm = new T.PMREMGenerator(rd); sc.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; pm.dispose();
    const cam = new T.PerspectiveCamera(36, 1, .1, 100);
    const aniso = rd.capabilities.getMaxAnisotropy();
    const small = Math.min(screen.width, screen.height) < 700;
    const tex = (c, rep) => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = aniso; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); } return t; };

    // table, board slab, top
    const felt = new T.Mesh(new T.CircleGeometry(30, 64), new T.MeshStandardMaterial({ map: tex(feltTexture(), 14), roughness: .95, metalness: 0, envMapIntensity: .4 }));
    felt.rotation.x = -Math.PI / 2; felt.position.y = -.42; felt.receiveShadow = true; sc.add(felt);
    // spotlight pool + brass and neon rings on the felt
    {
      const vc = document.createElement('canvas'); vc.width = vc.height = 512; const vg = vc.getContext('2d'), rg = vg.createRadialGradient(256, 256, 60, 256, 256, 256);
      rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(.42, 'rgba(0,0,0,0)'); rg.addColorStop(.6, 'rgba(2,8,5,.45)'); rg.addColorStop(.85, 'rgba(2,6,4,.85)'); rg.addColorStop(1, 'rgba(2,6,4,.97)'); vg.fillStyle = rg; vg.fillRect(0, 0, 512, 512);
      const vig = new T.Mesh(new T.CircleGeometry(16, 64), new T.MeshBasicMaterial({ map: new T.CanvasTexture(vc), transparent: true, depthWrite: false }));
      vig.rotation.x = -Math.PI / 2; vig.position.y = -.415; sc.add(vig);
      const brass = new T.Mesh(new T.RingGeometry(BW * .74, BW * .74 + .07, 128), new T.MeshStandardMaterial({ color: 0xc9a45c, metalness: 1, roughness: .3, envMapIntensity: 1 }));
      brass.rotation.x = -Math.PI / 2; brass.position.y = -.414; sc.add(brass);
      const neon = new T.Mesh(new T.RingGeometry(BW * .74 + .22, BW * .74 + .26, 128), new T.MeshBasicMaterial({ color: 0xc6f42d, transparent: true, opacity: .85 }));
      neon.rotation.x = -Math.PI / 2; neon.position.y = -.414; sc.add(neon);
      const gc = document.createElement('canvas'); gc.width = gc.height = 512; const gg = gc.getContext('2d'), r0 = 256 * (BW * .74 + .24) / (BW * .74 + 1.2), gr = gg.createRadialGradient(256, 256, r0 - 26, 256, 256, r0 + 26);
      gr.addColorStop(0, 'rgba(198,244,45,0)'); gr.addColorStop(.5, 'rgba(198,244,45,.45)'); gr.addColorStop(1, 'rgba(198,244,45,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 512, 512);
      const glow = new T.Mesh(new T.PlaneGeometry((BW * .74 + 1.2) * 2, (BW * .74 + 1.2) * 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = -.413; sc.add(glow);
    }
    const side = new T.MeshPhysicalMaterial({ map: tex(sideTexture()), roughness: .35, clearcoat: .8, clearcoatRoughness: .2, envMapIntensity: .7 });
    const top = new T.MeshPhysicalMaterial({ map: tex(boardTexture(small ? 1536 : 2048)), roughness: .45, clearcoat: .55, clearcoatRoughness: .32, envMapIntensity: .45 });
    const slab = new T.Mesh(new T.BoxGeometry(BW, .42, BW), [side, side, top, side, side, side]);
    slab.position.y = -.21; slab.receiveShadow = true; slab.castShadow = true; sc.add(slab);
    const plinth = new T.Mesh(new T.BoxGeometry(BW - .3, .06, BW - .3), new T.MeshStandardMaterial({ color: 0x1a0f08, roughness: .6 }));
    plinth.position.y = -.4; sc.add(plinth);

    // lights
    const sun = new T.DirectionalLight(0xfff1dc, 1.55); sun.position.set(-3.5, 13, 2.5); sun.castShadow = true;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 30 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sc.add(sun);
    const rim = new T.DirectionalLight(0x9effd0, .35); rim.position.set(6, 5, -7); sc.add(rim);
    sc.add(new T.HemisphereLight(0xfff5e6, 0x0b2a1c, .25));

    R.matW = new T.MeshPhysicalMaterial({ color: 0xe2d4b8, roughness: .34, metalness: 0, clearcoat: .55, clearcoatRoughness: .2, envMapIntensity: .55 });
    R.matB = new T.MeshPhysicalMaterial({ color: 0x0b0806, roughness: .32, metalness: 0, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: .35 });

    applySkin();
    // overlays
    const flat = (col, op) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false });
    R.fx = new T.Group(); sc.add(R.fx);
    R.g = { sq: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dot: new T.CircleGeometry(.19, 32).rotateX(-Math.PI / 2), ring: new T.RingGeometry(.38, .47, 48).rotateX(-Math.PI / 2) };
    R.m = { sel: flat(0x3dffa2, .5), last: flat(0xffd84d, .3), dot: flat(0x1fe08a, .85), ring: flat(0x1fe08a, .85), hov: flat(0x3dffa2, .22) };
    R.m.chk = new T.MeshBasicMaterial({ map: tex(glowTexture('rgba(255,70,60,.95)')), transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    R.pieces = new T.Group(); sc.add(R.pieces);
    R.ray = new T.Raycaster(); R.v2 = new T.Vector2(); R.plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    Object.assign(R, { T, rd, sc, cam, cv, wrap, ok: true });

    new ResizeObserver(resize).observe(wrap); resize();
    bindInput();
    sync(); highlights();
    $('chLoad').hidden = true; R.dirty = true;
    if (R.on) loop();
  }
  /* piece materials follow the chess skin equipped in the Casino Shop */
  /* glowing lava veins for the Mythic set: a crack texture used as the emissive map */
  let lava = null;
  function lavaTex() {
    if (lava) return lava;
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.lineCap = 'round'; c.lineJoin = 'round';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 34; k++) {
      let x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.28; const w = 2.6 + rnd() * 4.5;
      c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 9; j++) { a += (rnd() - .5) * 1.4; x += Math.cos(a) * 18; y += Math.sin(a) * 18; c.lineTo(x, y); }
      c.shadowColor = '#ffffff'; c.shadowBlur = 10; c.strokeStyle = `rgba(255,255,255,${.55 + rnd() * .45})`; c.lineWidth = w; c.stroke();
      c.shadowBlur = 0; c.strokeStyle = '#ffffff'; c.lineWidth = w * .4; c.stroke();
    }
    const T = window.THREE; lava = new T.CanvasTexture(cv); lava.wrapS = lava.wrapT = T.RepeatWrapping; lava.repeat.set(2, 1.5);
    if (T.sRGBEncoding) lava.encoding = T.sRGBEncoding;
    return lava;
  }
  function applySkin() {
    if (!R.matW || !window.SHOP) return; const s = window.SHOP.sk('chess'); R.pulse = [];
    for (const [m, p] of [[R.matW, s.w], [R.matB, s.b]]) {
      m.color.set(p.c); if (s.srgb) m.color.convertSRGBToLinear(); m.roughness = p.r; m.metalness = p.m || 0; m.clearcoat = p.cc == null ? .6 : p.cc; m.envMapIntensity = p.e == null ? .6 : p.e;
      m.transparent = !!p.o; m.opacity = p.o || 1; m.depthWrite = !p.o;
      m.emissive.set(p.em || '#000000'); if (s.srgb && p.em) m.emissive.convertSRGBToLinear(); m.emissiveIntensity = p.ei || 0; m.emissiveMap = p.lava ? lavaTex() : null;
      if (p.pulse) R.pulse.push([m, p.ei || 0, R.pulse.length * 1.7]);
      m.needsUpdate = true;
    }
    R.dirty = true;
  }
  function resize() {
    if (!R.ok) return; const w = R.wrap.clientWidth, h = R.wrap.clientHeight; if (!w || !h) return;
    R.rd.setSize(w, h, false); R.cam.aspect = w / h; R.cam.updateProjectionMatrix(); R.fit = Math.max(1, 1.02 / R.cam.aspect); R.dirty = true;
  }
  function placeCam() {
    const base = (G.white !== G.flipped) ? 0 : Math.PI, th = base + R.theta, d = R.dist * (R.fit || 1);
    R.cam.position.set(Math.sin(th) * Math.sin(R.phi) * d, Math.cos(R.phi) * d, Math.cos(th) * Math.sin(R.phi) * d);
    const tz = Math.cos(th) * .35, tx = Math.sin(th) * .35; R.cam.lookAt(tx, -.4, tz);
  }

  /* put every piece where the engine says it is */
  function sync() {
    if (!R.ok) return;
    R.anim.length = 0;
    while (R.pieces.children.length) R.pieces.remove(R.pieces.children[0]);
    R.meshes.fill(null); R.tray = [];
    for (let i = 0; i < 64; i++) { const p = G.s.b[i]; if (!p) continue; const m = makePiece(p); m.position.set(sqX(i), 0, sqZ(i)); R.pieces.add(m); R.meshes[i] = m; }
    R.dirty = true;
  }
  function capturedFromBoard() {
    const full = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1 }, have = {};
    for (const p of G.s.b) if (p && Math.abs(p) !== 6) have[p] = (have[p] || 0) + 1;
    const out = [];
    for (const sg of [-1, 1]) for (const t of [5, 4, 3, 2, 1]) { const n = full[t] - (have[sg * t] || 0); for (let i = 0; i < n; i++) out.push(sg * t); }
    return out;
  }
  /* a captured piece hops off the board and drops out of sight; the name badges list what each side took */
  function toTray(m) {
    const side = m.position.x < 0 ? -1 : 1;
    R.anim.push({ m, a: m.position.clone(), b: new R.T.Vector3(side * 7.5, -2.5, m.position.z * .6), t: 0, d: .6, h: 1.4, cb: () => R.pieces.remove(m) });
  }

  function highlights(hover) {
    if (!R.ok) return;
    const T = R.T, fx = R.fx; while (fx.children.length) fx.remove(fx.children[0]);
    const put = (g, m, s, y) => { const o = new T.Mesh(g, m); o.position.set(sqX(s), y || .004, sqZ(s)); o.renderOrder = 2; fx.add(o); return o; };
    if (G.last) { put(R.g.sq, R.m.last, G.last.f); put(R.g.sq, R.m.last, G.last.t); }
    if (G.state === 'play' || G.state === 'done') {
      const st = E.inCheck(G.s); if (st) { const k = G.s.w ? G.s.kw : G.s.kb, o = new T.Mesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), R.m.chk); o.position.set(sqX(k), .006, sqZ(k)); fx.add(o); }
    }
    R.meshes.forEach((m, i) => { if (m && !R.anim.some(a => a.m === m) && m.position.y < .3) m.position.y = i === G.sel ? .12 : 0; });
    if (G.sel >= 0) {
      put(R.g.sq, R.m.sel, G.sel, .005);
      const seen = new Set();
      for (const m of E.legal(G.s)) if (m.f === G.sel && !seen.has(m.t)) { seen.add(m.t); (m.cap ? put(R.g.ring, R.m.ring, m.t, .008) : put(R.g.dot, R.m.dot, m.t, .008)); }
    }
    if (hover >= 0 && hover !== G.sel) put(R.g.sq, R.m.hov, hover, .005);
    R.dirty = true;
  }

  /* ---------- render loop (only while the chess table is on screen) ---------- */
  let raf = 0, lastT = 0;
  function loop() { if (raf || !R.ok) return; lastT = performance.now(); raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0; if (!R.on || !R.ok) return;
    const dt = Math.min(.05, (t - lastT) / 1000); lastT = t;
    if (R.anim.length) {
      for (const a of R.anim) {
        a.t = Math.min(1, a.t + dt / a.d); const k = a.t < .5 ? 2 * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 2) / 2;
        a.m.position.lerpVectors(a.a, a.b, k); a.m.position.y += Math.sin(Math.PI * a.t) * a.h;
      }
      const done = R.anim.filter(a => a.t >= 1); R.anim = R.anim.filter(a => a.t < 1);
      done.forEach(a => a.cb && a.cb());
      R.dirty = true;
    }
    if (G.state === 'play' && G.vs === 'mp') hud();
    if (R.pulse && R.pulse.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const [m, e, ph] of R.pulse) m.emissiveIntensity = e * (.65 + .35 * Math.sin(t / 420 + ph)); R.dirty = true; }
    if (R.dirty) { placeCam(); R.rd.render(R.sc, R.cam); R.dirty = false; }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- input: tap or drag pieces, drag the table to look around ---------- */
  function rayAt(e) { const r = R.cv.getBoundingClientRect(); R.v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); R.ray.setFromCamera(R.v2, R.cam); }
  function sqAtRay() { const p = new R.T.Vector3(); if (!R.ray.ray.intersectPlane(R.plane, p)) return -1; const f = Math.floor(p.x + 4), r = Math.floor(4 - p.z); return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1; }
  function pieceAtRay() {
    const hits = R.ray.intersectObjects(R.pieces.children, true), out = [];
    for (const h of hits) { let o = h.object; while (o && o.parent !== R.pieces) o = o.parent; const i = R.meshes.indexOf(o); if (i >= 0 && !out.includes(i)) out.push(i); }
    return out;
  }
  /* pieces can hide the square behind them, so look through them for the square that makes sense */
  function pick() {
    const c = pieceAtRay(), g = sqAtRay(); if (g >= 0 && !c.includes(g)) c.push(g);
    if (!c.length) return -1;
    if (myTurn()) {
      if (G.sel >= 0) { const tg = new Set(E.legal(G.s).filter(m => m.f === G.sel).map(m => m.t)); const t = c.find(i => tg.has(i)); if (t !== undefined) return t; }
      const own = c.find(mine); if (own !== undefined) return own;
    }
    return c[0];
  }
  const mine = i => i >= 0 && G.s.b[i] && (G.s.b[i] > 0) === G.white;
  function bindInput() {
    const cv = R.cv; let down = null, drag = null;
    cv.addEventListener('pointerdown', e => {
      D().wake(); cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      R.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (R.ptr.size === 2) { const [a, b] = [...R.ptr.values()]; R.pinch = Math.hypot(a.x - b.x, a.y - b.y); down = null; drag = null; return; }
      rayAt(e); const i = pick();
      down = { x: e.clientX, y: e.clientY, sq: i, moved: false, piece: myTurn() && mine(i) };
      e.preventDefault();
    });
    cv.addEventListener('pointermove', e => {
      const p = R.ptr.get(e.pointerId);
      if (R.ptr.size === 2 && p) {
        p.x = e.clientX; p.y = e.clientY; const [a, b] = [...R.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (R.pinch) { R.dist = Math.max(8.5, Math.min(23, R.dist * R.pinch / d)); R.dirty = true; } R.pinch = d; return;
      }
      if (!down) {
        if (e.pointerType === 'mouse') { rayAt(e); const i = pick(); const can = myTurn() && (mine(i) || (G.sel >= 0 && E.legal(G.s).some(m => m.f === G.sel && m.t === i))); cv.style.cursor = can ? 'pointer' : 'grab'; if (can !== !!R.hov || i !== R.hovSq) { R.hov = can; R.hovSq = i; highlights(can ? i : -1); } }
        return;
      }
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) > 6) { down.moved = true; if (down.piece) { drag = { sq: down.sq, m: R.meshes[down.sq] }; G.sel = down.sq; highlights(); } }
      if (!down.moved) return;
      if (drag) { rayAt(e); const pt = new R.T.Vector3(); if (R.ray.ray.intersectPlane(new R.T.Plane(new R.T.Vector3(0, 1, 0), -.35), pt)) { drag.m.position.set(Math.max(-4.3, Math.min(4.3, pt.x)), .35, Math.max(-4.3, Math.min(4.3, pt.z))); R.dirty = true; } }
      else { R.theta -= (e.clientX - (down.lx ?? down.x)) * .0065; R.phi = Math.max(.2, Math.min(1.22, R.phi - (e.clientY - (down.ly ?? down.y)) * .005)); down.lx = e.clientX; down.ly = e.clientY; R.dirty = true; }
    });
    const up = e => {
      R.ptr.delete(e.pointerId); if (R.ptr.size < 2) R.pinch = 0;
      if (!down) return; const d = down; down = null;
      if (drag) {
        const dr = drag; drag = null; const q = dr.m.position, ff = Math.floor(q.x + 4), rk = Math.floor(4 - q.z), to = ff >= 0 && ff < 8 && rk >= 0 && rk < 8 ? rk * 8 + ff : -1;
        if (to >= 0 && to !== dr.sq && tryMove(dr.sq, to, true)) return;
        dr.m.position.set(sqX(dr.sq), 0, sqZ(dr.sq)); G.sel = dr.sq; highlights(); return;
      }
      if (d.moved) return;
      tap(d.sq);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { R.ptr.delete(e.pointerId); down = null; if (drag) { drag.m.position.set(sqX(drag.sq), 0, sqZ(drag.sq)); drag = null; R.dirty = true; } });
    cv.addEventListener('pointerleave', () => { if (R.hov) { R.hov = false; R.hovSq = -1; highlights(); } });
    cv.addEventListener('wheel', e => { e.preventDefault(); R.dist = Math.max(8.5, Math.min(23, R.dist * (1 + Math.sign(e.deltaY) * .08))); R.dirty = true; }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    $('chView').onclick = () => { R.theta = 0; R.phi = .74; R.dist = 15; R.dirty = true; };
  }
  function tap(i) {
    if (!myTurn()) { if (G.state === 'play' && !G.thinking) D().say(G.vs === 'mp' ? `Waiting for ${G.opp} to move.` : '', ''); return; }
    if (G.sel >= 0 && i !== G.sel && tryMove(G.sel, i, false)) return;
    G.sel = mine(i) && i !== G.sel ? i : -1; highlights();
    if (G.sel >= 0) D().tone(520, .04, 'triangle', .03);
  }

  /* ---------- moves ---------- */
  function tryMove(f, t, dropped) {
    const opts = E.legal(G.s).filter(m => m.f === f && m.t === t);
    if (!opts.length) return false;
    if (opts.length > 1) { askPromo(opts, dropped); return true; }
    commit(opts[0], dropped, true);
    return true;
  }
  function askPromo(opts, dropped) {
    const box = $('chProm'), white = G.white;
    box.innerHTML = '<p>Promote to</p><div>' + [[5, '♛', 'Queen'], [4, '♜', 'Rook'], [3, '♝', 'Bishop'], [2, '♞', 'Knight']].map(([v, g, n]) => `<button data-p="${v}" aria-label="${n}" class="${white ? 'w' : 'b'}">${g}</button>`).join('') + '</div>';
    box.hidden = false;
    box.onclick = e => {
      const b = e.target.closest('button');
      if (!b) { if (e.target === box) { box.hidden = true; box.onclick = null; const f = opts[0].f, m = R.meshes[f]; if (m) { m.position.set(sqX(f), 0, sqZ(f)); R.dirty = true; } G.sel = -1; highlights(); } return; } box.hidden = true; box.onclick = null;
      const m = opts.find(o => o.pr === Number(b.dataset.p)); if (m) commit(m, dropped, true);
    };
    if (dropped) { const m = R.meshes[opts[0].f]; m.position.set(sqX(opts[0].t), 0, sqZ(opts[0].t)); R.dirty = true; }
  }
  function commit(m, instant, byMe) {
    const san = E.san(G.s, m), u = E.uci(m), mover = G.s.b[m.f];
    // 3D: move the piece, send any capture to the tray, then the rook when castling
    if (R.ok) {
      const mesh = R.meshes[m.f], capSq = (m.fl & 1) ? m.t + (mover > 0 ? -8 : 8) : m.t, cm = R.meshes[capSq];
      R.meshes[m.f] = null; if (cm) { R.meshes[capSq] = null; toTray(cm); }
      R.meshes[m.t] = mesh;
      const dest = new R.T.Vector3(sqX(m.t), 0, sqZ(m.t));
      const fin = () => { if (m.pr && mesh) { const np = makePiece(mover > 0 ? m.pr : -m.pr); np.position.copy(dest); R.pieces.remove(mesh); R.pieces.add(np); R.meshes[m.t] = np; } R.dirty = true; };
      if (mesh) {
        if (instant) { mesh.position.copy(dest); fin(); }
        else R.anim.push({ m: mesh, a: mesh.position.clone(), b: dest, t: 0, d: Math.abs(mover) === 2 ? .45 : .36, h: Math.abs(mover) === 2 ? .7 : .25, cb: fin });
      }
      if (m.fl & 2) {
        const rf = m.t > m.f ? m.f + 3 : m.f - 4, rt = m.t > m.f ? m.f + 1 : m.f - 1, rm = R.meshes[rf];
        R.meshes[rf] = null; R.meshes[rt] = rm; if (rm) R.anim.push({ m: rm, a: rm.position.clone(), b: new R.T.Vector3(sqX(rt), 0, sqZ(rt)), t: 0, d: .42, h: .3 });
      }
      loop();
    }
    E.play(G.s, m);
    G.moves.push(u); G.sans.push(san); G.last = { f: m.f, t: m.t }; G.sel = -1;
    const st = E.status(G.s);
    D().tone(m.cap ? 190 : 260, .07, 'triangle', .07); setTimeout(() => D().tone(m.cap ? 140 : 200, .05, 'sine', .05), 40);
    if (st === 'check') setTimeout(() => D().tone(720, .12, 'square', .03), 120);
    if (G.vs === 'mp') {
      const side = mover > 0 ? 0 : 1;
      if (byMe) { G.clk[side] = Math.max(0, G.clk[side] - (performance.now() - G.tick)) + INC; G.tick = performance.now(); }
    }
    highlights(); movesUI(); hud();
    if (st && st !== 'check') { finish(st, mover > 0); return; }
    if (G.vs === 'bot' && G.s.w !== G.white) botMove();
    else if (G.vs === 'bot') D().say(st === 'check' ? 'Check! Your move.' : 'Your move.', st === 'check' ? 'l' : '');
    else D().say(G.s.w === G.white ? (st === 'check' ? 'Check! Your move.' : 'Your move.') : `${G.opp} to move…`, G.s.w === G.white ? 'w' : '');
  }

  /* ---------- the bot runs in a Web Worker so the table never freezes ---------- */
  let worker = null, wid = 0;
  function botMove() {
    G.thinking = true; ui(); hud(); D().say(`${G.opp} is thinking…`);
    const id = ++wid, t0 = performance.now(), lvl = G.level;
    const done = uci => {
      if (id !== wid || G.state !== 'play') return;
      const wait = Math.max(0, (lvl === 'easy' ? 500 : 650) - (performance.now() - t0));
      setTimeout(() => {
        if (id !== wid || G.state !== 'play') return;
        G.thinking = false; const m = E.find(G.s, uci) || E.legal(G.s)[0];
        if (m) commit(m, false, false); ui();
      }, wait);
    };
    try {
      if (!worker) { worker = new Worker('chess-engine.js'); worker.onmessage = e => worker._cb && worker._cb(e.data); worker.onerror = () => { worker = null; }; }
      worker._cb = d => { if (d && d.id === id) done(d.move); };
      worker.postMessage({ id, moves: G.moves, level: lvl });
    } catch (e) {
      setTimeout(() => { const m = E.think(E.fromMoves(G.moves), lvl); done(m ? E.uci(m) : null); }, 30);
    }
  }

  /* ---------- game flow ---------- */
  function newBoard() {
    G.s = E.start(); G.moves = []; G.sans = []; G.last = null; G.sel = -1; G.over = null; G.thinking = false; wid++;
    G.clk = [CLOCK, CLOCK]; G.flag = false; G.tick = performance.now(); G.oppMoves = 0; G.flipped = false; R.theta = 0;
    $('chBan').hidden = true; $('chProm').hidden = true;
    sync(); highlights(); movesUI(); hud();
  }
  function go() {
    const d = D();
    if (G.state === 'play' || (d.MP.on && d.MP.g === 'chess')) return;
    d.wake(); const b = d.readBet(); if (!b) return; d.take(b);
    G.vs = 'bot'; G.bet = b; G.opp = 'Bot · ' + LVN[G.level];
    G.white = G.pref === 'r' ? Math.random() < .5 : G.pref === 'w';
    newBoard(); G.state = 'play'; ui(); hud();
    d.tone(440, .12, 'square', .04); setTimeout(() => d.tone(660, .18, 'square', .04), 180);
    if (!G.white) botMove(); else d.say(`You play White. Your move. Win pays ${MULT[G.level]}×.`, 'w');
  }
  const REASON = { mate: 'Checkmate', stalemate: 'Stalemate', fifty: '50-move rule', repetition: 'Threefold repetition', material: 'Not enough pieces to mate', resign: 'Resigned', time: 'Out of time' };
  function finish(st, whiteMoved) {
    // r: +1 I win, 0 draw, -1 I lose
    let r = 0;
    if (st === 'mate') r = whiteMoved === G.white ? 1 : -1;
    if (G.vs === 'mp') { const d = D(); if (d.MP.on && d.MP.st === 'play') d.mpResult(r, 'chess:' + st); return; }
    endBot(r, st);
  }
  function endBot(r, st) {
    if (G.state !== 'play') return;
    const d = D(); G.state = 'done'; G.thinking = false; wid++;
    const mult = r > 0 ? MULT[G.level] : r === 0 ? 1 : 0, w = (d.tag(G.level), d.pay(G.bet, mult, 'chess'));
    if (r > 0 && G.level === 'hard') window.SHOP&&SHOP.title&&SHOP.title('gm');
    const t1 = r > 0 ? 'You win!' : r < 0 ? (st === 'resign' ? 'You resigned' : 'Bot wins') : 'Draw';
    const t2 = r > 0 ? `${REASON[st]} · +${d.fmt(w)} chips` : r < 0 ? `${REASON[st]} · lost ${d.fmt(G.bet)} chips` : `${REASON[st]} · bet returned`;
    banner(t1, t2, r);
    d.addRecent('chess', r > 0 ? mult + '×' : r < 0 ? '0×' : 'Draw', r > 0 ? 'w' : r < 0 ? 'l' : '');
    if (r > 0) { d.winSound(); confetti(); } else if (r < 0) d.loseSound();
    d.say(t1 + ' ' + t2 + '.', r > 0 ? 'w' : r < 0 ? 'l' : '');
    highlights(); ui(); hud();
  }
  function confetti() { const r = $('chs').getBoundingClientRect(); D().burst(r.left + r.width / 2, r.top + r.height * .45, 70, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 380); }
  function banner(t1, t2, r) { const b = $('chBan'); b.innerHTML = `<b>${t1}</b><span>${t2}</span>`; b.className = 'cban ' + (r > 0 ? 'w' : r < 0 ? 'l' : ''); b.hidden = false; }
  function resign() {
    if (G.state !== 'play') return;
    const d = D();
    if (G.vs === 'mp') { if (d.MP.on && d.MP.st === 'play') d.mpResult(-1, 'quit'); return; }
    const btn = $('chRes');
    if (!btn.dataset.arm) { btn.dataset.arm = '1'; btn.textContent = 'Tap again to resign'; setTimeout(() => { delete btn.dataset.arm; ui(); }, 2500); return; }
    delete btn.dataset.arm; endBot(-1, 'resign');
  }

  /* ---------- head-to-head (the room framework lives in the main script) ---------- */
  function mpBegin(host, name) {
    G.vs = 'mp'; G.white = !!host; G.opp = String(name || 'Friend').slice(0, 16); G.bet = D().MP.bet;
    newBoard(); G.state = 'play'; ui(); hud();
    D().say(`Match on! You play ${G.white ? 'White and move first' : 'Black; they move first'}. 5 minutes each, +2 seconds a move.`, 'w');
  }
  function mpTick(o) {
    const d = D(), MP = d.MP;
    if (G.vs !== 'mp') return;
    MP.room.presence({ c: { m: G.moves, k: G.clk.map(v => Math.round(v)), fl: G.flag ? 1 : 0 } }).catch(() => { });
    if (MP.st !== 'play' || G.state !== 'play') return;
    const c = o && o.c;
    if (c && Array.isArray(c.m) && c.m.length > G.moves.length && c.m.length <= 600) {
      // they made a move: apply it if their list continues ours
      const ok = G.moves.every((u, i) => c.m[i] === u);
      if (ok && G.s.w !== G.white && !R.anim.length) {
        const m = E.find(G.s, c.m[G.moves.length]);
        if (m) {
          const side = G.white ? 1 : 0;
          if (Array.isArray(c.k) && typeof c.k[side] === 'number' && isFinite(c.k[side])) G.clk[side] = Math.max(0, Math.min(CLOCK + 600 * INC, c.k[side]));
          G.tick = performance.now(); commit(m, false, false); return;
        }
      }
    }
    if (c && c.fl) { G.state = 'done'; d.mpResult(1, 'chess:time'); return; }
    // clocks
    const turn = G.s.w ? 0 : 1, left = G.clk[turn] - (performance.now() - G.tick);
    if ((turn === 0) === G.white) { if (left <= 0) { G.flag = true; G.clk[turn] = 0; d.mpResult(-1, 'chess:time'); } }
    else if (left < -4000) d.mpResult(1, 'chess:time');
  }
  function mpEnd(r, t1, t2) {
    if (G.vs !== 'mp') return;
    G.state = 'done'; G.thinking = false; banner(t1, t2, r); if (r > 0) confetti();
    highlights(); ui(); hud();
  }
  function mpAbort() { if (G.vs === 'mp' && G.state === 'play') { G.state = 'idle'; ui(); hud(); } G.flag = false; }

  /* ---------- panel & HUD ---------- */
  const fmtClock = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function material(white) { let v = 0; for (const p of G.s.b) if (p && Math.abs(p) !== 6) v += (p > 0 ? 1 : -1) * [0, 1, 3, 3, 5, 9][Math.abs(p)]; return white ? v : -v; }
  function hud() {
    const d = D(); if (!d) return;
    const live = G.state === 'play', you = d.UN ? '@' + d.UN : 'You', turnW = G.s.w;
    const lost = capturedFromBoard();
    const row = (el, name, white, clk) => {
      const adv = material(white), act = live && turnW === white, took = lost.filter(p => (p > 0) !== white).map(p => '♟♞♝♜♛'[Math.abs(p) - 1]).join('');
      const cls = 'chud ' + (el.id === 'chTop' ? 'top' : 'bot') + (act ? ' act' : ''), h = `<i class="${white ? 'w' : 'b'}"></i><b>${d.esc(name)}</b>${took ? `<u class="${white ? 'tb' : 'tw'}">${took}</u>` : ''}${adv > 0 ? `<small>+${adv}</small>` : ''}${clk != null ? `<em class="${clk < 30000 && act ? 'low' : ''}">${fmtClock(clk)}</em>` : act && G.thinking && el.id === 'chTop' ? '<em class="think">thinking</em>' : ''}`;
      if (el.className !== cls) el.className = cls; if (el._h !== h) { el._h = h; el.innerHTML = h; }
    };
    const now = performance.now(), turn = turnW ? 0 : 1, clk = i => G.vs === 'mp' ? (live && i === turn ? G.clk[i] - (now - G.tick) : G.clk[i]) : null;
    const top = G.state === 'idle' ? 'Opponent' : G.opp;
    row($('chTop'), top, !G.white, clk(G.white ? 1 : 0));
    row($('chBot'), you, G.white, clk(G.white ? 0 : 1));
  }
  function movesUI() {
    const box = $('chMoves'); let h = '';
    for (let i = 0; i < G.sans.length; i += 2) h += `<span><i>${i / 2 + 1}.</i>${G.sans[i]}${G.sans[i + 1] ? ' ' + G.sans[i + 1] : ''}</span>`;
    box.innerHTML = h || '<span class="mt">Moves show up here.</span>'; box.scrollTop = box.scrollHeight;
  }
  function ui() {
    const d = D(); if (!d) return;
    const mp = d.MP.on && d.MP.g === 'chess', play = G.state === 'play';
    document.querySelectorAll('#chDiff button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.level)); b.disabled = play || mp; });
    document.querySelectorAll('#chSide button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.pref)); b.disabled = play || mp; });
    const res = $('chRes'); res.disabled = !play; if (!res.dataset.arm) res.textContent = G.vs === 'mp' && play ? 'Resign match' : 'Resign';
    $('chs').classList.toggle('live', play);
    if (d.view !== 'chess') return;
    const g = $('go'); g.className = 'go';
    if (mp) { g.disabled = true; g.textContent = d.MP.st === 'join' ? 'Connecting…' : d.MP.st === 'done' ? 'Match over' : 'Match vs ' + d.MP.oppName; return; }
    if (play) { g.disabled = true; g.textContent = 'Game in progress'; }
    else { g.disabled = false; g.textContent = G.state === 'done' ? (G.vs === 'mp' ? 'Play the bot' : 'Rematch') : 'Start game'; }
  }
  $('chDiff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; G.level = b.dataset.v; try { localStorage.setItem('dfc-chess-lv', G.level); } catch (_) { } ui(); });
  $('chSide').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; G.pref = b.dataset.v; ui(); });
  $('chRes').addEventListener('click', resign);
  $('chFlip').addEventListener('click', () => { G.flipped = !G.flipped; R.dirty = true; loop(); });
  try { const l = localStorage.getItem('dfc-chess-lv'); if (MULT[l]) G.level = l; } catch (_) { }

  function show(on) {
    R.on = on;
    if (!on) return;
    ui(); hud(); movesUI();
    load3D(); if (R.ok) { resize(); R.dirty = true; loop(); }
  }
  addEventListener('visibilitychange', () => { if (!document.hidden && R.on) { R.dirty = true; loop(); } });

  const reason = k => REASON[k] || '';
  /* used by the automated checks: jump to a position given as a list of moves */
  const _load = list => { const st = E.start(), sans = []; for (const u of list) { const m = E.find(st, u); if (!m) return false; sans.push(E.san(st, m)); E.play(st, m); } wid++; G.thinking = false; G.s = st; G.moves = list.slice(); G.sans = sans; G.sel = -1; G.last = null; sync(); highlights(); movesUI(); hud(); return true; };
  window.CH = { show, go, ui, skin: applySkin, mpBegin, mpTick, mpEnd, mpAbort, reason, _load, get busy() { return G.state === 'play'; }, _G: G, _R: R };
})();
