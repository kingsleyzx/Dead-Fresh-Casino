/* Way of the Blade: the samurai event. A page above the other events with the Last Ronin button and a gacha
   machine. One token is one roll. Tokens only come from kills in Last Ronin, which pays chips too. Play money only.
   Wallet: S.bw = { tk: tokens, n: rolls, p: rolls since the last Legendary or better }. */
(function () {
  'use strict';
  const START = Date.UTC(2026, 11, 22, 5, 0, 0), END = Date.UTC(2027, 0, 6, 4, 59, 59); // ends Tue Jan 5, 11:59 PM ET
  const PITY = 50, LEG = 4, KILLS = [3, 6, 10, 15, 20], BOSS = 50, earn = k => k === 10 || k === 20 ? BOSS : 1; // each kill in KILLS earns a token, a boss earns BOSS
  const $ = id => document.getElementById(id), D = () => window.DFC, H = () => window.SHOP, TAU = Math.PI * 2;
  const on = () => { const n = Date.now(); return n >= START && n < END; };
  const SEC = 1 / 1500, TIER = [.5 - SEC, .255, .155, .065, .02, .005, SEC];
  const BACK = [0, 0, 1, 1, 3, 10, 50]; // tokens back for a repeat
  const CAP = ['#3ecf8e', '#f0b93c', '#4f8fd8', '#a874e8', '#ffd45a', '#ef3b4d', '#17191f'];
  const POOL = [
    { k: 'crate', id: 'skin', r: 0, w: 30, n: 'Lucky Crate' }, { k: 'pot', id: 1, r: 0, w: 20, n: 'Luck Potion' },
    { k: 'crate', id: 'charm', r: 1, w: 13, n: 'Charm Crate' }, { k: 'crate', id: 'weapon', r: 1, w: 12.5, n: 'Weapon Crate' },
    { k: 'pot', id: 2, r: 2, w: 5, n: 'Greater Luck Potion' }, { k: 'pot', id: 3, r: 3, w: .5, n: 'Supreme Luck Potion' }
  ];
  function pool() { // weapons, emotes and banners come from the shop lists, so adding one there adds it here
    if (pool.c) return pool.c; const l = POOL.slice();
    for (const w of H().WPN) if (w.ev === 2) l.push({ k: 'wp', id: w.id, r: w.r, w: [0, 0, 3.5, 2, .6, .25, .02][w.r], n: w.n });
    for (const e of window.EMOTE ? EMOTE.LIST : []) if (e.ev === 2) l.push({ k: 'em', id: e.id, r: 3, w: 1, n: e.n, src: EMOTE.src(e.id) });
    for (const s of H().PSTY || []) if (s.ev === 2) l.push({ k: 'ps', id: s.id, r: 4, w: .4, n: s.n });
    return pool.c = l;
  }
  function st() { const S = D().S, o = S.bw && typeof S.bw === 'object' ? S.bw : {}, n = (x, m) => Math.min(m, Math.max(0, Number(x) || 0)); S.bw = o; o.tk = Math.floor(n(o.tk, 1e6)); o.n = Math.floor(n(o.n, 1e9)); o.p = Math.floor(n(o.p, PITY - 1)); return o; } // same object every time, so a caller's copy never goes stale
  const tks = n => `${D().fmt(n)} token${n === 1 ? '' : 's'}`;
  const owned = p => { const v = H()._inv(); return p.k === 'wp' ? v.wp.includes(p.id) : p.k === 'ps' ? v.ps.includes(p.id) : p.k === 'em' ? window.EMOTE && EMOTE._get().own.includes(p.id) : false; };
  const uniq = p => p.k === 'wp' || p.k === 'ps' || p.k === 'em';

  /* ===== the roll: decided and saved before anything moves ===== */
  function roll() {
    const s = st(), v = H()._inv(); let r = 0, x = Math.random(); for (; r < 6 && (x -= TIER[r]) >= 0; r++);
    s.n++; if (s.p >= PITY - 1 && r < LEG) { r = Math.random() * (TIER[4] + TIER[5]) < TIER[4] ? 4 : 5; } // the guarantee never gives the Secret, so its odds stay exactly 1 in 1,500
    s.p = r >= LEG ? 0 : s.p + 1;
    let l = pool().filter(p => p.r === r); const fresh = l.filter(p => !owned(p)); let dup = false;
    if (fresh.length) l = fresh; else dup = true; // no repeats until you own everything in the tier
    let t = l.reduce((a, p) => a + p.w, 0) * Math.random(), p = l[0]; for (const q of l) { if ((t -= q.w) < 0) { p = q; break; } }
    let back = 0;
    if (dup) { back = BACK[r]; s.tk += back; }
    else if (p.k === 'crate') v.cr[p.id] = Math.min(9999, (v.cr[p.id] || 0) + 1);
    else if (p.k === 'pot') v.pt[p.id] = Math.min(9999, (v.pt[p.id] || 0) + 1);
    else if (p.k === 'wp') { v.wp = H().WPN.map(w => w.id).filter(id => id === p.id || v.wp.includes(id)); if (!v.we) v.we = p.id; }
    else if (p.k === 'ps') v.ps.push(p.id);
    else if (p.k === 'em') EMOTE.give(p.id);
    return { p, r, dup, back };
  }
  const POTC = { 1: '#3dffa2', 2: '#c77dff', 3: '#ff4dd8' };
  function art(p) {
    if (p.k === 'wp') return H().wpSvg(p.id);
    if (p.k === 'crate') return H().crateArt(p.id);
    if (p.k === 'pot') return H().potArt(p.id);
    if (p.k === 'ps') return `<i class="bwban" style="--bi:url(img/styles/${p.id === 'ink' ? 'samurai' : 'emperor'}.webp);--bc:${p.id === 'ink' ? '#e9e6dd' : '#e2b04a'}"></i>`;
    return `<img src="${p.src}" alt="">`;
  }
  const kind = p => p.k === 'wp' ? 'Weapon' : p.k === 'crate' ? 'Crate' : p.k === 'pot' ? 'Potion' : p.k === 'ps' ? 'Profile banner' : 'Emote';

  /* ===== the machine: lacquer, gold and glass on a canvas ===== */
  const W = 640, HH = 790, GX = 320, GY = 318, GR = 196; let cv, c, back, front, scale = 0, raf = 0, last = 0, acc = 0, awake = 0, crank = 0, turn = 0, drop = null, busy = false, lamp = 0;
  const caps = [];
  function seed() { let i = 0; const cols = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 0, 1, 2, 3]; for (const r of cols) { caps.push({ x: GX - 140 + (i % 7) * 46 + Math.random() * 6, y: GY + 30 - Math.floor(i / 7) * 52, vx: 0, vy: 0, a: Math.random() * TAU, va: 0, r }); i++; } }
  const CR = 29;
  function phys(dt) {
    for (const b of caps) { b.vy += 1500 * dt; b.vx *= .996; b.vy *= .998; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.va *= .985; }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < caps.length; i++) for (let j = i + 1; j < caps.length; j++) { const a = caps[i], b = caps[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, o = CR * 2 - d; if (o > 0) { const nx = dx / d, ny = dy / d; a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const q = v * .62; a.vx += nx * q; a.vy += ny * q; b.vx -= nx * q; b.vy -= ny * q; const tq = ((b.vx - a.vx) * -ny + (b.vy - a.vy) * nx) * .004; a.va += tq; b.va += tq; } } }
      for (const b of caps) { const dx = b.x - GX, dy = b.y - GY, d = Math.hypot(dx, dy), m = GR - CR - 7; if (d > m) { const nx = dx / d, ny = dy / d; b.x = GX + nx * m; b.y = GY + ny * m; const v = b.vx * nx + b.vy * ny; if (v > 0) { b.vx -= nx * v * 1.35; b.vy -= ny * v * 1.35; b.va = (b.vx * -ny + b.vy * nx) / CR * .7; } } if (b.y > GY + 158) { b.y = GY + 158; if (b.vy > 0) b.vy *= -.25; b.vx *= .96; } }
    }
  }
  const lg = (g, x0, y0, x1, y1, s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([o, k]) => q.addColorStop(o, k)); return q; };
  const rg = (g, x, y, r0, r1, s) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); s.forEach(([o, k]) => q.addColorStop(o, k)); return q; };
  const GOLD = [[0, '#fff3bf'], [.3, '#f4c652'], [.62, '#c58a24'], [1, '#6d410c']];
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  const spr = {};
  function capSprite(r) { // one capsule per colour, pre-drawn: white-tinted lid on top, colour below, gold seam
    if (spr[r]) return spr[r]; const k = document.createElement('canvas'), z = 2.4, R = CR; k.width = k.height = (R * 2 + 6) * z; const g = k.getContext('2d'); g.scale(z, z); g.translate(R + 3, R + 3); const col = CAP[r];
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = col; g.fill();
    g.save(); g.clip(); g.fillStyle = r === 6 ? '#8e1420' : '#fff6e2'; g.fillRect(-R, -R, R * 2, R); g.fillStyle = lg(g, 0, -R, 0, 0, [[0, 'rgba(255,255,255,.5)'], [1, 'rgba(0,0,0,.12)']]); g.fillRect(-R, -R, R * 2, R);
    g.fillStyle = rg(g, -R * .3, -R * .3, R * .2, R * 1.45, [[0, 'rgba(255,255,255,.12)'], [.55, 'rgba(0,0,0,.05)'], [1, 'rgba(0,0,0,.62)']]); g.fillRect(-R, -R, R * 2, R * 2);
    g.fillStyle = lg(g, -R, 0, R, 0, [[0, '#8a5a14'], [.35, '#fff0b8'], [.6, '#e0a83a'], [1, '#6d410c']]); g.fillRect(-R, -3.2, R * 2, 6.4); g.restore();
    g.fillStyle = '#c21c2a'; g.beginPath(); g.arc(0, 0, 7.5, 0, TAU); g.fill(); g.strokeStyle = '#ffe7a0'; g.lineWidth = 1.8; g.stroke(); g.fillStyle = '#ffe7a0'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(Math.sin(i * TAU / 5) * 2.7, -Math.cos(i * TAU / 5) * 2.7, 1.5, 2.2, i * TAU / 5, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.strokeStyle = 'rgba(8,10,12,.9)'; g.lineWidth = 2; g.stroke(); return spr[r] = k;
  }
  function drawCap(g, x, y, a, r, z = 1) { const s = capSprite(r), q = (CR * 2 + 6) * z; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(s, -q / 2, -q / 2, q, q); g.restore(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - CR * .36 * z, y - CR * .5 * z, CR * .3 * z, CR * .14 * z, -.6, 0, TAU); g.fill(); }
  function layers() {
    back = document.createElement('canvas'); front = document.createElement('canvas'); for (const k of [back, front]) { k.width = cv.width; k.height = cv.height; } let g = back.getContext('2d'); g.scale(scale, scale);
    // floor shadow, then the glass ball's inside
    g.fillStyle = rg(g, 320, 0, 10, 270, [[0, 'rgba(0,0,0,.7)'], [1, 'rgba(0,0,0,0)']]); g.save(); g.translate(0, 762); g.scale(1, .11); g.fillRect(0, -300, 640, 600); g.restore();
    g.beginPath(); g.arc(GX, GY, GR, 0, TAU); g.fillStyle = rg(g, GX, GY - 40, 10, GR * 1.15, [[0, '#1d6b4b'], [.55, '#0d3b2a'], [1, '#04140e']]); g.fill();
    g.save(); g.clip(); g.fillStyle = rg(g, GX + 44, GY - 70, 0, 92, [[0, '#fff8dc'], [.86, '#ffe29a'], [.9, 'rgba(255,217,119,.25)'], [1, 'rgba(255,217,119,0)']]); g.beginPath(); g.arc(GX + 44, GY - 70, 92, 0, TAU); g.fill();
    g.fillStyle = 'rgba(8,52,36,.95)'; for (const [x, w, h] of [[-150, 170, 90], [-10, 210, 118], [150, 190, 84]]) { g.beginPath(); g.moveTo(GX + x - w, GY + 130); g.quadraticCurveTo(GX + x - w * .3, GY + 120 - h * .5, GX + x, GY + 110 - h); g.quadraticCurveTo(GX + x + w * .3, GY + 120 - h * .5, GX + x + w, GY + 130); g.fill(); } g.restore();

    g = front.getContext('2d'); g.scale(scale, scale); g.lineJoin = 'round';
    // glass shine
    g.save(); g.beginPath(); g.arc(GX, GY, GR, 0, TAU); g.clip(); g.fillStyle = rg(g, GX - 14, GY - 18, GR * .7, GR * 1.16, [[0, 'rgba(255,255,255,0)'], [.72, 'rgba(180,255,220,.05)'], [1, 'rgba(210,255,235,.3)']]); g.fillRect(100, 90, 440, 440);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineCap = 'round'; g.lineWidth = 11; g.beginPath(); g.arc(GX, GY, GR - 24, 3.42, 4.02); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(GX, GY, GR - 24, 4.14, 4.27); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 16; g.beginPath(); g.arc(GX, GY, GR - 18, .25, 1.0); g.stroke(); g.restore();
    g.lineWidth = 12; g.strokeStyle = lg(g, GX - GR, GY - GR, GX + GR, GY + GR, GOLD); g.beginPath(); g.arc(GX, GY, GR + 3, 0, TAU); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(40,16,4,.9)'; g.beginPath(); g.arc(GX, GY, GR + 9.5, 0, TAU); g.stroke(); g.beginPath(); g.arc(GX, GY, GR - 3, 0, TAU); g.stroke();
    // cabinet
    const body = () => { g.beginPath(); g.moveTo(128, 476); g.quadraticCurveTo(320, 520, 512, 476); g.lineTo(540, 742); g.quadraticCurveTo(541, 756, 526, 756); g.lineTo(114, 756); g.quadraticCurveTo(99, 756, 100, 742); g.closePath(); };
    body(); g.fillStyle = lg(g, 100, 0, 540, 0, [[0, '#4a0710'], [.14, '#a3182a'], [.34, '#e23c4c'], [.5, '#c4243a'], [.8, '#8a1222'], [1, '#3c050d']]); g.fill();
    g.save(); body(); g.clip(); g.strokeStyle = 'rgba(255,205,120,.17)'; g.lineWidth = 1.8; for (let y = 520, k = 0; y < 790; y += 19, k++) for (let x = 90 + (k % 2) * 19; x < 580; x += 38) for (const q of [18, 12, 6]) { g.beginPath(); g.arc(x, y, q, Math.PI, TAU); g.stroke(); }
    g.fillStyle = lg(g, 0, 476, 0, 756, [[0, 'rgba(0,0,0,.42)'], [.16, 'rgba(255,255,255,.07)'], [.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]); g.fillRect(90, 470, 460, 300); g.restore();
    body(); g.lineWidth = 3; g.strokeStyle = '#1c0307'; g.stroke();
    // gold collar under the ball
    g.beginPath(); g.moveTo(150, 462); g.quadraticCurveTo(320, 530, 490, 462); g.lineTo(520, 486); g.quadraticCurveTo(320, 552, 120, 486); g.closePath(); g.fillStyle = lg(g, 120, 0, 520, 0, [[0, '#6d410c'], [.2, '#f4c652'], [.42, '#fff5cc'], [.62, '#e0a83a'], [1, '#6d410c']]); g.fill(); g.strokeStyle = '#2a1204'; g.lineWidth = 2.5; g.stroke();
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 158 + t * 324, y = 481 + Math.sin(t * Math.PI) * 26; g.fillStyle = '#7a1020'; g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); g.fillStyle = '#ff8f9a'; g.beginPath(); g.arc(x - 1.6, y - 1.8, 1.7, 0, TAU); g.fill(); }
    // gold corner brackets and base
    g.fillStyle = lg(g, 84, 0, 556, 0, [[0, '#6d410c'], [.2, '#f4c652'], [.42, '#fff5cc'], [.62, '#e0a83a'], [1, '#6d410c']]); rr(g, 84, 742, 472, 26, 8); g.fill(); g.stroke();
    // prize hatch
    rr(g, 356, 574, 138, 138, 18); g.fillStyle = lg(g, 356, 574, 494, 712, GOLD); g.fill(); g.stroke(); rr(g, 367, 585, 116, 116, 11); g.fillStyle = lg(g, 0, 585, 0, 701, [[0, '#050203'], [.7, '#22080c'], [1, '#3a0d13']]); g.fill();
    // crank plate
    g.beginPath(); g.arc(234, 643, 73, 0, TAU); g.fillStyle = rg(g, 214, 620, 6, 96, GOLD); g.fill(); g.stroke(); g.beginPath(); g.arc(234, 643, 60, 0, TAU); g.fillStyle = rg(g, 234, 630, 5, 66, [[0, '#7a1522'], [1, '#2a0408']]); g.fill(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,231,160,.6)'; g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.fillStyle = '#5a3208'; g.beginPath(); g.arc(234 + Math.cos(a) * 66.5, 643 + Math.sin(a) * 66.5, 2.6, 0, TAU); g.fill(); }
    // roof: like the gate in the game
    const roof = (y, h, e, f) => { g.beginPath(); g.moveTo(30 - e, y - 16); g.quadraticCurveTo(320, y + 30, 610 + e, y - 16); g.lineTo(590 + e, y + h - 12); g.quadraticCurveTo(320, y + h + 24, 50 - e, y + h - 12); g.closePath(); g.fillStyle = f; g.fill(); g.lineWidth = 3; g.strokeStyle = '#120305'; g.stroke(); };
    g.fillStyle = lg(g, 0, 100, 0, 160, [[0, '#7a0f1d'], [1, '#c4243a']]); for (const x of [152, 462]) { g.fillRect(x, 96, 26, 62); g.strokeStyle = '#120305'; g.lineWidth = 2.5; g.strokeRect(x, 96, 26, 62); }
    roof(80, 32, -16, lg(g, 0, 80, 0, 124, [[0, '#ef4d5c'], [.5, '#c4243a'], [1, '#7a0f1d']])); roof(48, 30, 0, lg(g, 0, 44, 0, 90, [[0, '#2f6b52'], [.35, '#123c2c'], [1, '#061912']]));
    g.beginPath(); g.moveTo(32, 33); g.quadraticCurveTo(320, 79, 608, 33); g.strokeStyle = '#ffdc84'; g.lineWidth = 3.5; g.stroke();
    // plaque with the clover from the game's gate
    rr(g, 282, 50, 76, 82, 9); g.fillStyle = lg(g, 282, 50, 358, 132, GOLD); g.fill(); g.strokeStyle = '#120305'; g.lineWidth = 3; g.stroke(); rr(g, 291, 59, 58, 64, 5); g.fillStyle = '#0a2a1e'; g.fill(); g.fillStyle = '#ffd977'; for (let i = 0; i < 4; i++) { g.save(); g.translate(320, 91); g.rotate(i * TAU / 4 + TAU / 8); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-15, -8, -12, -23, 0, -17); g.bezierCurveTo(12, -23, 15, -8, 0, 0); g.fill(); g.restore(); }
    // cherry blossom over one corner
    g.save(); g.translate(-22, 14); g.strokeStyle = '#3a2016'; g.lineCap = 'round'; for (const [a, b, q, e, f, h, w] of [[640, 20, 560, 30, 500, 76, 9], [560, 34, 530, 20, 476, 26, 5], [598, 26, 590, 80, 560, 116, 5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(q, e, f, h); g.stroke(); }
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const q = i % 3, t = rnd(), x = q === 0 ? 640 - t * 146 : q === 1 ? 560 - t * 90 : 600 - t * 44, y = q === 0 ? 20 + t * t * 58 : q === 1 ? 32 - t * 8 : 26 + t * 94; flower(g, x + (rnd() - .5) * 30, y + (rnd() - .5) * 26, 6 + rnd() * 5, rnd() * 6); }
    g.restore();
  }
  function flower(g, x, y, r, a) { g.save(); g.translate(x, y); g.rotate(a); for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); g.fillStyle = i % 2 ? '#ffc9dd' : '#ff9dc3'; g.beginPath(); g.ellipse(0, -r * .62, r * .42, r * .6, 0, 0, TAU); g.fill(); } g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(0, 0, r * .26, 0, TAU); g.fill(); g.restore(); }
  function lantern(g, x, y, a, k) { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#2a1204'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.stroke(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(g, 0, 68, 4, 58, [[0, `rgba(255,190,90,${.42 * k})`], [1, 'rgba(255,150,60,0)']]); g.fillRect(-60, 6, 120, 124); g.globalCompositeOperation = 'source-over';
    g.fillStyle = rg(g, 0, 66, 4, 46, [[0, '#fff1bd'], [.45, '#ff9a4d'], [1, '#c4243a']]); g.beginPath(); g.ellipse(0, 68, 30, 36, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(90,8,16,.65)'; g.lineWidth = 1.8; for (const y2 of [46, 57, 68, 79, 90]) { const w = 30 * Math.sqrt(1 - Math.pow((y2 - 68) / 36, 2)); g.beginPath(); g.ellipse(0, y2, w, 3.4, 0, 0, Math.PI); g.stroke(); } g.strokeStyle = '#1c0307'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(0, 68, 30, 36, 0, 0, TAU); g.stroke();
    g.fillStyle = '#17110a'; rr(g, -15, 27, 30, 9, 3); g.fill(); rr(g, -15, 100, 30, 9, 3); g.fill(); g.strokeStyle = '#f4c652'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 109); g.lineTo(0, 132); g.stroke(); g.restore(); }
  function draw(t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(back, 0, 0); c.setTransform(scale, 0, 0, scale, 0, 0);
    c.save(); c.beginPath(); c.arc(GX, GY, GR, 0, TAU); c.clip(); for (const b of caps) drawCap(c, b.x, b.y, b.a, b.r); c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(front, 0, 0); c.setTransform(scale, 0, 0, scale, 0, 0);
    lantern(c, 66, 72, Math.sin(t * 1.1) * .05, .85 + Math.sin(t * 5) * .06 + lamp); lantern(c, 574, 72, Math.sin(t * 1.1 + 1) * .05, .85 + Math.sin(t * 4.3) * .06 + lamp);
    // hatch: the capsule rolls in behind the frame
    c.save(); rr(c, 367, 585, 116, 116, 11); c.clip(); if (drop) { if (drop.r >= LEG) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, 425, 660, 4, 90, [[0, CAP[drop.r === 6 ? 5 : drop.r]], [1, 'rgba(0,0,0,0)']]); c.globalAlpha = .7; c.fillRect(360, 580, 130, 130); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } drawCap(c, drop.x, drop.y, drop.a, drop.r, 1.25); } c.fillStyle = lg(c, 0, 585, 0, 625, [[0, 'rgba(0,0,0,.85)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(360, 580, 130, 50); c.restore();
    // crank: a sword guard with a gold grip across it
    c.save(); c.translate(234, 643); c.rotate(crank); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 10 * scale; c.shadowOffsetY = 4 * scale; c.fillStyle = lg(c, -52, -14, 52, 14, [[0, '#8a5a14'], [.3, '#fff0b8'], [.55, '#e6ad3e'], [1, '#7a4a0c']]); rr(c, -53, -13, 106, 26, 13); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = '#2a1204'; c.lineWidth = 2.5; c.stroke();
    for (const x of [-38, -26, 26, 38]) { c.fillStyle = '#8e1420'; c.beginPath(); c.moveTo(x, -8); c.lineTo(x + 5, 0); c.lineTo(x, 8); c.lineTo(x - 5, 0); c.fill(); } c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.fillStyle = rg(c, -6, -7, 2, 27, [[0, '#ff8a94'], [.4, '#c4243a'], [1, '#5c0610']]); c.fill(); c.stroke(); flower(c, 0, 0, 13, 0); c.restore();
  }
  function size() { const w = cv.clientWidth; if (!w) return false; const s = Math.min(2, window.devicePixelRatio || 1) * w / W; if (Math.abs(s - scale) > .01) { scale = s; cv.width = Math.round(W * s); cv.height = Math.round(HH * s); layers(); } return true; }
  const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  function loop(now) {
    raf = 0; if (!cv || !cv.isConnected || D().view !== 'events' || document.hidden) return; const dt = Math.min(.05, (now - last) / 1000 || .016); 
    if (awake <= 0 && !busy && now - last < 48) { raf = requestAnimationFrame(loop); return; } // lanterns only: 20 frames a second is plenty
    last = now; if (!size()) { raf = requestAnimationFrame(loop); return; }
    if (awake > 0) { awake -= dt; acc += dt; while (acc > 1 / 120) { phys(1 / 120); acc -= 1 / 120; } }
    if (turn > 0) { const q = Math.min(turn, dt * 7.4); turn -= q; crank += q; for (const b of caps) if (Math.random() < .12) { b.vx += (Math.random() - .5) * 620; b.vy -= Math.random() * 560; b.va += (Math.random() - .5) * 9; } }
    if (drop) { drop.v += 1500 * dt; drop.y += drop.v * dt; if (drop.y > 664) { drop.y = 664; drop.v *= -.4; if (Math.abs(drop.v) < 40) drop.v = 0; else D().tone(240, .05, 'triangle', .05); } drop.a += dt * drop.v * .004; }
    lamp *= .94; draw(now / 1000); if (!reduced() || busy || awake > 0) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  /* ===== spinning ===== */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function spin(n) {
    const d = D(), s = st(); if (busy || !on() || !(n === 1 || n === 10)) return;
    if (s.tk < n) return say(s.tk ? `You have ${tks(s.tk)}. You need ${n}.` : 'You need a token to roll. Get kills in Last Ronin to earn them.', 'l');
    busy = true; s.tk -= n; const got = []; for (let i = 0; i < n; i++) got.push(roll()); st(); d.save(); H().refresh && H().refresh(); ui(); say('');
    const top = got.reduce((a, g) => g.r > a.r ? g : a, got[0]); awake = 5; turn = TAU * (n === 10 ? 1.5 : 1); lamp = .25; drop = null; kick();
    const T = Math.round(turn / 7.4 * 1000); for (let i = 0; i * 110 < T; i++) setTimeout(() => d.tone(150 + (i % 2) * 40, .035, 'square', .03), i * 110);
    await wait(T + 80); drop = { x: 425, y: 560, v: 120, a: .4, r: top.r }; await wait(n === 10 ? 520 : 700); try { reveal(got, n); } finally { busy = false; ui(); }
  }
  let ov = null, ot = [];
  function reveal(got, n) {
    const d = D(), top = Math.max(...got.map(g => g.r)); close(); ov = document.createElement('div'); ov.id = 'bwOv'; ov.className = `bwov r${top}${n > 1 ? ' ten' : ''}`; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Your prizes'); const R = H().RAR;
    ov.innerHTML = `<i class="bwrays"></i><div class="bwpt" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${5 + (i * 7) % 6};--s:${(i * 13) % 9};--z:${.6 + (i % 4) * .2}"></i>`).join('')}</div>
      <div class="bwgrid">${got.map((g, i) => `<div class="bwc r${g.r}" style="--rc:${R[g.r].c};--cc:${CAP[g.r]};--i:${i}"><div class="bwcap"><i class="h1"></i><i class="h2"></i></div><div class="bwcard"><small>${R[g.r].n}</small><div class="bwart k-${g.p.k}">${art(g.p)}</div><b>${g.p.n}</b><span>${g.dup ? `You own it · +${tks(g.back)}` : g.p.k === 'wp' ? H().WPID[g.p.id].s : kind(g.p)}</span></div></div>`).join('')}</div>
      <i class="bwslash" aria-hidden="true"></i><i class="bwfl" aria-hidden="true"></i><div class="bwact"><button type="button" class="go" data-bwagain="${n}">Roll ${n === 1 ? 'again' : '10 more'}</button><button type="button" class="vsb ghost" data-bwclose="1">Done</button></div>`;
    document.body.append(ov); const o = ov, at = (ms, f) => ot.push(setTimeout(() => { if (ov === o) f(); }, ms)); drop = null;
    const cut = () => { if (o.classList.contains('cut')) return; o.classList.add('cut'); d.tone(1900, .09, 'sawtooth', .035); d.tone(620, .2, 'triangle', .05);
      setTimeout(() => { if (ov !== o) return; o.classList.add('open'); const b = o.querySelector('.bwgrid').getBoundingClientRect(); d.burst(b.left + b.width / 2, b.top + b.height / 2, top >= 5 ? 200 : top === 4 ? 110 : 34, ['#ffb3d1', '#ffd977', '#ffffff', R[top].c], 'spark', top >= 4 ? 420 : 240); if (top >= 3) d.winSound(); else d.tone(880, .14, 'triangle', .05); }, 260); };
    at(top >= LEG ? 1500 : 900, cut); at(top >= LEG ? 2300 : 1600, () => { o.classList.add('done'); const b = o.querySelector('.go'); if (b) b.focus({ preventScroll: true }); });
    if (top >= LEG) [0, 220, 440, 660, 880, 1100].forEach((q, i) => at(q, () => d.tone(90 + i * 14, .16, 'sine', .11)));
    o.addEventListener('click', e => { const a = e.target.closest('[data-bwagain]'); if (a) { const k = Number(a.dataset.bwagain); close(); spin(k); return; } if (e.target.closest('[data-bwclose]')) return close(); if (!o.classList.contains('cut')) { cut(); at(500, () => o.classList.add('done')); } else if (o.classList.contains('done') && !e.target.closest('.bwc')) close(); });
  }
  function close() { ot.forEach(clearTimeout); ot = []; if (ov) ov.remove(); ov = null; }
  addEventListener('keydown', e => { if (ov && e.key === 'Escape') close(); });
  addEventListener('hashchange', close);

  /* ===== the page ===== */
  const left = () => { let m = Math.max(0, END - Date.now()); const p = v => String(v).padStart(2, '0'); return [[Math.floor(m / 864e5), 'days'], [Math.floor(m % 864e5 / 36e5), 'hrs'], [Math.floor(m % 36e5 / 6e4), 'min'], [Math.floor(m % 6e4 / 1e3), 'sec']].map(([v, l]) => `<span><b>${p(v)}</b><i>${l}</i></span>`).join(''); };
  const pct = v => { v *= 100; return (v >= 1 ? v.toFixed(1).replace(/\.0$/, '') : String(+v.toPrecision(2))) + '%'; };
  let sayT = 0; function say(t, k) { const m = $('bwMsg'); if (!m) return; m.textContent = t; m.className = 'bwmsg ' + (k || ''); clearTimeout(sayT); if (t) sayT = setTimeout(() => { m.textContent = ''; }, 9000); }
  const COIN = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2.500c9 0 14 7 14 17.500S29 37.500 20 37.500 6 30.500 6 20 11 2.500 20 2.500z" fill="#f4c652" stroke="#5a3208" stroke-width="2"/><path d="M20 6.500c6.500 0 10 5.500 10 13.500s-3.500 13.500-10 13.500S10 28 10 20 13.500 6.500 20 6.500z" fill="none" stroke="#fff3bf" stroke-width="1.300"/><path d="M20 12l1.900 4.600 5 .3-3.900 3.100 1.300 4.900L20 22.200l-4.300 2.700 1.300-4.900-3.900-3.100 5-.3z" fill="#a81c2a"/></svg>';
  const INFO = { skin: 'Opens a skin for one of your games', charm: 'Opens a game charm', weapon: 'Opens a regular weapon', 1: 'Better crate luck for a while', 2: 'Much better crate luck for a while', 3: 'The best crate luck there is, for a while' };
  function prizes() {
    const R = H().RAR, l = pool(), d = D(); return R.slice(0, 7).map((r, k) => { const p = l.filter(x => x.r === k), sum = p.reduce((a, x) => a + x.w, 0); if (!p.length) return ''; return `<section class="bwt r${k}" style="--rc:${r.c}"><header><b>${r.n}</b><em>${k === 6 ? '1 in 1,500' : pct(TIER[k])}</em></header><div>${p.map(x => { const w = x.k === 'wp' ? H().WPID[x.id] : null; return `<article class="bwp${owned(x) ? ' own' : ''}"><div class="bwart k-${x.k}">${art(x)}</div><b>${x.n}</b><span>${w ? d.esc(w.d) : INFO[x.id] || (x.k === 'em' ? 'Emote for friend matches and parties' : kind(x))}</span><small>${owned(x) ? 'Owned' : k === 6 && p.length === 1 ? '1 in 1,500' : pct(TIER[k] * x.w / sum)}</small></article>`; }).join('')}</div></section>`; }).reverse().join('');
  }
  function html() {
    return `<section class="bwhero"><div class="bwpt" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${7 + (i * 7) % 8};--s:${(i * 13) % 12};--z:${.5 + (i % 5) * .17}"></i>`).join('')}</div>
      <div class="bwht"><span class="bwtag"><i></i>Limited event</span><h1><svg viewBox="0 0 640 150" preserveAspectRatio="none" aria-hidden="true"><path d="M4 92C70 52 190 38 330 40C450 40 560 46 636 30C600 52 610 62 632 66C560 78 590 90 604 100C470 96 380 112 250 116C160 120 80 132 22 124C54 112 40 102 4 92Z" fill="#b3182a"/><path d="M30 104C160 74 360 66 610 60M60 118C200 100 380 92 560 88" stroke="#ef4d5c" stroke-width="3" fill="none" opacity=".5"/></svg><span>Way of the Blade</span></h1>
      <p>The full moon is up and the shrine gate is open. Fight your way through the bamboo in <b>Last Ronin</b>, earn chips and tokens, and feed the tokens to the shrine's old gacha machine for <b>ten samurai weapons</b> you can't get anywhere else.</p>
      <div class="bwgo"><a class="go" href="#ronin"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.500 3.500C14 6 9 11 6.500 15.500l2 2C13 15 18 10 20.500 3.500zM4.500 14l5.500 5.500M7 17l-3.500 3.500"/></svg>Play Last Ronin</a><button type="button" class="vsb" data-bwdown="1">Go to the gacha</button></div></div>
      <div class="bwcd"><small>Event ends in</small><div id="bwCd">${left()}</div></div></section>
    <section class="bwmain" id="bwMain"><div class="bwmach"><canvas id="bwCv" width="640" height="790" role="img" aria-label="A red and gold gacha machine full of capsules"></canvas></div>
      <div class="bwpanel"><h2>Samurai Gacha</h2><p class="bwlead">One token turns the crank once. Slice open whatever drops.</p>
        <div class="bwtk"><span>${COIN}</span><div><small>Your tokens</small><b id="bwTk"></b></div></div>
        <div class="bwspin"><button type="button" class="go" data-bwspin="1"><b>Roll</b><small>1 token</small></button><button type="button" class="go bwten" data-bwspin="10"><b>Roll 10</b><small>10 tokens</small></button></div>
        <div class="bwpity"><div><span>Guaranteed Legendary or better</span><b id="bwPn"></b></div><u><i id="bwPb"></i></u></div>
        <div class="bwway"><b>How to get tokens</b><p>Play Last Ronin. Cashing out pays chips like normal, and these kills drop a token too. <b>The bosses at kills 10 and 20 drop ${BOSS} each.</b> You keep the tokens even if you lose the run.</p>
          <ol class="bwks">${KILLS.map(k => `<li${k === 10 || k === 20 ? ' class="bs"' : ''}>${COIN}<b>${k === 10 ? 'Oni' : k === 20 ? 'Shogun' : 'Kill ' + k}</b>${k === 10 || k === 20 ? `<small>${BOSS} tokens</small>` : ''}</li>`).join('')}</ol><a class="vsb" href="#ronin">Play for chips and tokens</a></div>
        <p class="bwmsg" id="bwMsg" role="status"></p>
        <p class="bwnote">Tokens can't be bought and they expire when the event ends. You can't win the same weapon, emote or banner twice. Once you own a whole Legendary, Mythic or Secret tier, it pays tokens back.</p></div></section>
    <h2 class="bwh">What's inside <small>Every prize and its chance per roll</small></h2><div class="bwprz" id="bwPr"></div>`;
  }
  // Last Ronin calls this after every kill in a run against the house
  function kill(k) { const d = D(); if (!on() || !KILLS.includes(k)) return; const s = st(), n = earn(k); s.tk += n; d.save(); d.ctoast(n > 1 ? `${k === 10 ? 'Oni' : 'Shogun'} defeated! You earned ${n} gacha tokens (${d.fmt(s.tk)} total)` : `Kill ${k}! You earned a gacha token (${d.fmt(s.tk)} total)`, '#ffd977'); setTimeout(() => { d.tone(988, .1, 'triangle', .05); d.tone(1480, .2, 'triangle', .05); }, 350); note(k); ui(); }
  function note(k) { const e = $('rnTok'); if (!e) return; e.hidden = !on(); if (!on()) return; const x = KILLS.find(q => q > k); e.innerHTML = `${COIN}<span>${x ? (earn(x) > 1 ? `Beat the ${x === 10 ? 'Oni' : 'Shogun'} at kill <b>${x}</b> for <b>${BOSS}</b> gacha tokens` : `Next gacha token at kill <b>${x}</b>`) : 'Every token earned this run'}</span><a href="#events">${tks(st().tk)}</a>`; }
  function ui() { const r = $('bwRoot'); if (!r || !r.firstChild) return; const d = D(), s = st(); $('bwTk').textContent = d.fmt(Math.floor(s.tk)); const q = PITY - s.p; $('bwPn').textContent = q === 1 ? 'Next roll' : `In ${q} rolls`; $('bwPb').style.width = s.p / PITY * 100 + '%'; r.querySelectorAll('[data-bwspin]').forEach(b => { b.disabled = busy; b.classList.toggle('low', s.tk < Number(b.dataset.bwspin)); });
    const own = pool().filter(owned).map(p => p.id).join(); if (r.dataset.own !== own) { r.dataset.own = own; $('bwPr').innerHTML = prizes(); } }
  function show() { const r = $('bwRoot'); if (!r) return; if (!on()) { r.hidden = true; r.innerHTML = ''; close(); return; } r.hidden = false; if (!r.firstChild) { r.innerHTML = html(); delete r.dataset.own; cv = $('bwCv'); c = cv.getContext('2d'); scale = 0; if (!caps.length) { seed(); for (let i = 0; i < 420; i++) phys(1 / 120); caps.forEach(b => { b.vx = b.vy = b.va = 0; }); } } ui(); kick(); }
  document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('#bwRoot'); if (!r) return; const b = e.target.closest('[data-bwspin],[data-bwdown]'); if (!b) return; if (b.dataset.bwspin) spin(Number(b.dataset.bwspin)); else $('bwMain').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && D() && D().view === 'events') kick(); });
  setInterval(() => { if (D() && D().view === 'ronin' && $('rnTok') && window.RN) note(RN._G.state === 'play' && RN._G.vs !== 'mp' ? RN._G.k : 0); if (D() && D().view === 'events') ui(); const el = $('bwCd'); if (el && D() && D().view === 'events') { if (!on()) return show(); el.innerHTML = left(); } }, 1000);
  window.BLADE = { kill, on, show, ui, st, END, _roll: roll, _pool: pool, _spin: spin, _TIER: TIER, _reveal: reveal };
})();
