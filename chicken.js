/* Chicken Dash: hop a chicken across golf-cart lanes. Every lane survived raises the payout; cash out any time. */
(() => {
  const D = () => window.DFC;
  const $ = id => document.getElementById(id);
  const cv = $('gxc'); if (!cv) return;
  const ctx = cv.getContext('2d');

  // difficulty: lanes to cross and the chance of surviving each one. Lane 1 is a free warm-up (always safe, pays 1×);
  // Easy, Medium and Hard pay fixed ladders (PAY), the same for everyone. Daredevil's payout for k lanes = the house edge / (product of the survival chances): 75% return (never above 100x), 70% for players holding 1B+ chips, slimmer on the first safe lanes.
  const LV = {
    // Easy gets riskier once it pays 1.27x: 93% a lane, sliding to 89.5%
    easy: { n: 21, s: .9385, ss: [.97, .97, .97, .97, .97], rs: [.97, .97, .97, .97, .97, .9385, .9385, .9385, .9385, .9385, .9385, .9385, .93, .925, .92, .915, .91, .905, .9, .895], t: 'Easy', fast: 1.15 },
    mid: { n: 19, s: .841, ss: [.93, .93, .93, .93], t: 'Medium', fast: 1.35 },
    hard: { n: 17, s: .762, ss: [.88, .88, .88], t: 'Hard', fast: 1.6 },
    // Daredevil: the payout ladder stays the same, but the real odds get worse the deeper you go (62% → 40% a lane)
    dare: { n: 16, s: .65, ss: [.5, .55, .6], rs: [.5, .55, .6, .62, .6, .58, .56, .54, .52, .5, .48, .46, .44, .42, .4], t: 'Daredevil', fast: 1.85 }
  };
  const PAY = {
    easy: [1, 1.01, 1.02, 1.03, 1.04, 1.05, 1.06, 1.08, 1.1, 1.12, 1.14, 1.19, 1.27, 1.32, 1.38, 1.44, 1.51, 1.58, 1.65, 1.72, 1.8],
    mid: [1, 1.01, 1.03, 1.06, 1.08, 1.14, 1.32, 1.57, 1.75, 1.95, 2.2, 2.5, 2.85, 3.25, 3.7, 4.2, 4.75, 5.35, 6],
    hard: [1, 1.03, 1.07, 1.11, 1.34, 1.76, 2.32, 2.8, 3.35, 4, 4.9, 6.1, 7.7, 9.9, 12.6, 16, 20]
  };
  const sAt = (lv, i) => !i ? 1 : (LV[lv].ss && LV[lv].ss[i - 1]) || LV[lv].s;
  const rAt = (lv, i) => !i ? 1 : (LV[lv].rs && LV[lv].rs[i - 1]) || sAt(lv, i); // the actual chance of surviving lane i
  const mult = (lv, k) => { if (k <= 1) return 1; if (PAY[lv]) return PAY[lv][Math.min(k, PAY[lv].length) - 1]; let p = 1; for (let i = 0; i < k; i++) p *= sAt(lv, i); return Math.floor((D() ? D().capx : p => Math.min(100, Math.max(.75, .25 + .75 * p) / p))(p) * 100) / 100; };
  const fx = m => (m >= 100 ? Math.round(m).toLocaleString() : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + '×';

  const H = 420, START = 190, LW = 124, FIN = 300, GY = 252, BAR = GY - 136;
  const STOP = BAR - 76, CLEAR = GY + 100, GAP = 128; // carts stop with their bumper just above the cones; queued carts keep a cart-length gap
  const CARTC = ['#f4f1ea', '#c6f42d', '#29d3ff', '#ff5e9e', '#ffd84d', '#f08e4c', '#b98cff'];
  const G = {
    lv: 'mid', state: 'idle', bet: 0, pos: -1, hop: null, dead: false, deadT: 0, won: false,
    cam: 0, shake: 0, carts: [], fx: [], spawn: {}, killer: null, t: 0, msgT: 0, fin: 0
  };
  try { const l = localStorage.getItem('dfc-chick-lv'); if (LV[l]) G.lv = l; } catch (e) {}

  const laneX = i => START + i * LW + LW / 2;
  const posX = p => p < 0 ? START / 2 + 10 : p >= LV[G.lv].n ? START + LV[G.lv].n * LW + 110 : laneX(p);

  /* ---------- game flow ---------- */
  function start() {
    const d = D(); d.wake(); const b = d.readBet(); if (!b) return;
    d.take(b, 'chicken');
    Object.assign(G, { state: 'play', bet: b, pos: -1, hop: null, dead: false, won: false, killer: null, fin: 0 });
    G.carts = G.carts.filter(c => c.y < H + 140 && !c.killer && !(G.dead && c.lane === G.pos));
    d.say('Hop across. Cash out before a cart gets you.');
    ui(); hopNext();
  }
  function hopNext() {
    if (G.state !== 'play' || G.hop) return;
    const d = D(), n = LV[G.lv].n, to = G.pos + 1; if (to >= n) return;
    d.wake();
    const lucky = d.A && d.A.lucky;
    const safe = lucky || Math.random() < rAt(G.lv, to);
    G.hop = { from: G.pos, to, t: 0, dur: .34, safe };
    d.tone(520 + to * 18, .07, 'triangle', .05);
    ui();
  }
  function land() {
    const h = G.hop; G.hop = null; G.pos = h.to;
    const d = D(), n = LV[G.lv].n;
    if (!h.safe) { // the cart that gets you
      G.state = 'hit';
      const near = G.carts.filter(c => c.lane === h.to && !c.gone && c.y - 48 < GY).sort((a, b) => b.y - a.y)[0];
      if (near) { G.killer = near; near.killer = true; near.v = Math.max(near.v, 1500 * LV[G.lv].fast); }
      else { G.killer = { lane: h.to, y: -OY - 140, v: 1650 * LV[G.lv].fast, col: CARTC[Math.floor(Math.random() * CARTC.length)], killer: true }; G.carts.push(G.killer); }
      ui(); return;
    }
    puff(posX(G.pos), GY + 20, ['#c6f42d', '#ffffff'], 8, 90);
    if (G.pos === n - 1 || mult(G.lv, G.pos + 1) >= D().CAPX) { cash(true); return; }
    ui();
  }
  function cash(all) {
    if (G.state !== 'play' || G.pos < (all ? 0 : 1) || G.hop) return;
    const d = D(), m = mult(G.lv, G.pos + 1), w = (d.tag(G.lv), d.pay(G.bet, m, 'chicken'));
    G.state = 'end'; G.won = true; d.winSound();
    d.say(all ? `Made it all the way! ${fx(m)} for ${d.fmt(w)} chips` : `Cashed out at ${fx(m)} for ${d.fmt(w)} chips`, 'w');
    d.addRecent('chicken', fx(m), m >= 10 ? 'b' : 'w');
    if (all && (G.lv === 'hard' || G.lv === 'dare')) window.SHOP&&SHOP.title&&SHOP.title('road');
    if (all) { G.fin = 1; G.hop = { from: G.pos, to: LV[G.lv].n, t: 0, dur: .5, safe: true, fin: true }; }
    const r = cv.getBoundingClientRect(), k = r.height / H;
    d.burst(r.left + (posX(G.pos) - G.cam) * k, r.top + GY * k, all ? 90 : 40, ['#c6f42d', '#ffd84d', '#3dffa2', '#ffffff'], 'spark', all ? 420 : 260);
    ui();
  }
  function splat() {
    const d = D(); G.dead = true; G.deadT = 0; G.state = 'end'; G.shake = 1;
    d.tag(G.lv); d.pay(G.bet, 0, 'chicken'); d.loseSound();
    d.tone(180, .16, 'square', .07); setTimeout(() => d.tone(140, .22, 'square', .07), 140);
    puff(posX(G.pos), GY, ['#ffffff', '#f4f1ea', '#e3ddd0'], 26, 260, 'f');
    puff(posX(G.pos), GY, ['#f08e4c', '#ffd84d'], 10, 200);
    d.say(`Bawk! A cart got the chicken. You lost ${d.fmt(G.bet)} chips.`, 'l');
    d.addRecent('chicken', '−' + d.fmt(G.bet), 'l');
    ui();
  }
  function puff(x, y, cols, n, sp, kind) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (.35 + Math.random() * .65);
      G.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'f' ? 60 : 0), r: Math.random() * 6.28, vr: (Math.random() - .5) * 8, life: kind === 'f' ? 1.6 : .7, t: 0, c: cols[i % cols.length], k: kind || 'p', s: kind === 'f' ? 7 + Math.random() * 6 : 2 + Math.random() * 3 });
    }
  }

  /* ---------- simulation ---------- */
  // lanes with a barrier up. The lane a cart is about to hit the chicken in never gets one: a barrier always means safe.
  const shut = i => G.state !== 'idle' && i <= G.pos && !((G.dead || G.state === 'hit') && i === G.pos);
  // where ordinary carts in lane i have to stop (Infinity = free road)
  function laneLim(i) {
    if (G.state === 'idle') return Infinity;
    if ((G.dead || G.state === 'hit') && i === G.pos) return GY - 150;   // the lane the chicken got hit in
    if (i <= G.pos) return STOP;                                         // lanes behind the chicken: cones are up
    if (G.hop && G.hop.safe && G.hop.to === i) return STOP;              // the lane being hopped into safely
    return Infinity;
  }
  // every cart follows the one ahead of it (never overlapping) and never rolls past a barricade
  function moveCarts(dt) {
    const lanes = {};
    for (const c of G.carts) (lanes[c.lane] = lanes[c.lane] || []).push(c);
    for (const k in lanes) {
      const i = +k, lim = laneLim(i), hitLane = lim === GY - 150;
      let cap = Infinity;
      for (const c of lanes[k].sort((a, b) => b.y - a.y)) {
        c.stopped = false;
        if (c.killer) {
          c.y += c.v * dt;
          if (!G.dead && c.y + 50 >= GY - 26) splat();
          if (G.dead) c.y = Math.min(c.y, GY + 150);
          c.stopped = G.dead && c.y >= GY + 149;
          cap = c.y - GAP; continue;
        }
        let to = Math.min(cap, c.y > lim + 1 ? Infinity : lim);
        if (c.y > lim + 1 && lim < Infinity) {
          if (hitLane && c.y < GY) to = c.y;                       // freeze where it is behind the splat
          else if (c.y - 50 < GY + 60) c.v = Math.max(c.v, 1900);  // already past the line: clear the lane. The chicken waits for it (see step)
        }
        if (to === Infinity) c.y += c.v * dt;
        else if (c.y < to) c.y = Math.min(to, c.y + c.v * dt * Math.max(.18, Math.min(1, (to - c.y) / 170)));
        c.stopped = to !== Infinity && c.y >= to - 1;
        if (c.stopped && lim === STOP && c.y >= STOP - 1 && G.state !== 'hit') { c.wait = (c.wait || 0) + dt; if (c.wait > 1.4) c.gone = (c.gone || 0) + dt; }
        cap = c.y - GAP;
      }
    }
  }
  function step(dt) {
    G.t += dt;
    const n = LV[G.lv].n;
    // a safe hop waits until every cart already past the barrier line has left the lane, so nothing can ever touch a protected chicken
    const hold = G.hop && G.hop.safe && !G.hop.fin && G.hop.t === 0 && G.carts.some(c => c.lane === G.hop.to && !c.gone && c.y > STOP + 1 && c.y < CLEAR);
    if (G.hop && !hold) { G.hop.t += dt; if (G.hop.t >= G.hop.dur) { if (G.hop.fin) { G.pos = n; G.hop = null; } else land(); } }
    // traffic in the lanes the chicken has not reached yet
    const first = G.state === 'idle' ? 0 : Math.max(0, G.pos + 1), viewL = Math.ceil((G.cam + vw() - START) / LW) + 1;
    for (let i = first; i < Math.min(n, viewL); i++) {
      if (G.state === 'hit' && i === G.pos) continue;
      if (G.hop && G.hop.to === i) continue;
      G.spawn[i] = (G.spawn[i] == null ? Math.random() * 2.5 : G.spawn[i]) - dt;
      if (G.spawn[i] <= 0) {
        G.spawn[i] = 1.1 + Math.random() * 2.2;
        if (!G.carts.some(c => c.lane === i && c.y < 160 - OY)) G.carts.push({ lane: i, y: -OY - 130, v: (760 + Math.random() * 420) * LV[G.lv].fast * (G.lv === 'dare' ? 1 + i * .05 : 1), col: CARTC[Math.floor(Math.random() * CARTC.length)] });
      }
    }
    moveCarts(dt);
    G.carts = G.carts.filter(c => c.y < H + OY + 160 && !(c.gone > .5));
    for (const p of G.fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= p.k === 'f' ? .94 : .9; p.vy = p.vy * (p.k === 'f' ? .94 : .9) + (p.k === 'f' ? 30 : 0) * dt; p.r += p.vr * dt; }
    G.fx = G.fx.filter(p => p.t < p.life);
    if (G.dead) G.deadT += dt;
    G.shake = Math.max(0, G.shake - dt * 2.4);
    // camera keeps the chicken a third of the way in
    const gx = chickenPos().x, target = Math.max(0, Math.min(gx - vw() * .34, START + n * LW + FIN - vw()));
    G.cam += (target - G.cam) * Math.min(1, dt * 5);
  }
  function chickenPos() {
    if (!G.hop) return { x: posX(G.pos), y: GY, lift: 0, sq: 1 };
    const h = G.hop, u = Math.min(1, h.t / h.dur), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const x = posX(h.from) + (posX(h.to) - posX(h.from)) * e, lift = Math.sin(u * Math.PI) * (h.fin ? 70 : 46);
    return { x, y: GY, lift, sq: 1 + Math.sin(u * Math.PI) * .12 };
  }

  /* ---------- drawing ---------- */
  let K = 1, W = 960, OY = 0;
  const vw = () => W;
  const O = '#101b16';
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function draw() {
    const n = LV[G.lv].n;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const sx = G.shake ? (Math.random() - .5) * 16 * G.shake : 0, sy = G.shake ? (Math.random() - .5) * 12 * G.shake : 0;
    ctx.setTransform(K, 0, 0, K, (-G.cam + sx) * K, (OY + sy) * K);
    const x0 = G.cam - 20, x1 = G.cam + W + 20;
    // start tee box
    const g1 = ctx.createLinearGradient(0, 0, 0, H); g1.addColorStop(0, '#3f9a4a'); g1.addColorStop(1, '#2f7c3c');
    ctx.fillStyle = g1; ctx.fillRect(Math.min(x0, 0) - 40, -OY, START + 40, H + OY * 2);
    stripes(0, START, '#47a853');
    ctx.fillStyle = '#58b964'; rr(28, GY - 56, START - 66, 112, 18); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = O; ctx.stroke();
    teeMarker(46, GY - 30, '#ffd84d'); teeMarker(46, GY + 34, '#ffd84d');
    // road
    const roadX = START, roadW = n * LW;
    const g2 = ctx.createLinearGradient(0, 0, 0, H); g2.addColorStop(0, '#2c3a35'); g2.addColorStop(.5, '#232f2b'); g2.addColorStop(1, '#1c2622');
    ctx.fillStyle = g2; ctx.fillRect(roadX, -OY, roadW, H + OY * 2);
    // halftone grit
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (let x = Math.max(roadX, Math.floor(x0 / 14) * 14); x < Math.min(roadX + roadW, x1); x += 14) for (let y = (x / 14 % 2) * 7 - Math.ceil(OY / 14) * 14; y < H + OY; y += 14) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.28); ctx.fill(); }
    // speckled asphalt + tyre wear in each lane
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (let x = Math.max(roadX, Math.floor(x0 / 9) * 9); x < Math.min(roadX + roadW, x1); x += 9) for (let y = -Math.ceil(OY / 9) * 9; y < H + OY; y += 9) { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, f = h - Math.floor(h); if (f < .35) ctx.fillRect(x + f * 8, y + (f * 13 % 8), 1.6, 1.6); }
    for (let i = 0; i < n; i++) { const cx = laneX(i); if (cx < x0 - LW || cx > x1 + LW) continue; const tg = ctx.createLinearGradient(cx - LW / 2, 0, cx + LW / 2, 0); tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(.28, 'rgba(0,0,0,.12)'); tg.addColorStop(.36, 'rgba(0,0,0,0)'); tg.addColorStop(.64, 'rgba(0,0,0,0)'); tg.addColorStop(.72, 'rgba(0,0,0,.12)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(cx - LW / 2, -OY, LW, H + OY * 2); }
    // curbs: rumble strips with a white edge line
    for (const ex of [roadX, roadX + roadW]) {
      ctx.fillStyle = O; ctx.fillRect(ex - 7, -OY, 14, H + OY * 2);
      for (let y = -Math.ceil(OY / 24) * 24; y < H + OY; y += 24) { ctx.fillStyle = (y / 24) % 2 ? '#f4f1ea' : '#e0402f'; ctx.fillRect(ex - 5, y, 10, 12); }
      ctx.fillStyle = 'rgba(244,241,234,.85)'; ctx.fillRect(ex + (ex === roadX ? 9 : -12), -OY, 3, H + OY * 2);
    }
    // lane lines
    ctx.setLineDash([26, 22]); ctx.lineDashOffset = 0;
    for (let i = 1; i < n; i++) { const x = roadX + i * LW; if (x < x0 || x > x1) continue; ctx.beginPath(); ctx.moveTo(x, -OY - 10); ctx.lineTo(x, H + OY + 10); ctx.strokeStyle = 'rgba(198,244,45,.16)'; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = 'rgba(250,248,238,.9)'; ctx.lineWidth = 4; ctx.stroke(); }
    ctx.setLineDash([]);
    // lanes: plates, cones
    for (let i = 0; i < n; i++) {
      const cx = laneX(i); if (cx < x0 - LW || cx > x1 + LW) continue;
      const passed = shut(i);
      plate(cx, GY, mult(G.lv, i + 1), passed, i === G.pos + 1 && G.state === 'play');
      if (passed || (G.hop && G.hop.safe && G.hop.to === i && G.hop.t > G.hop.dur * .5)) cones(cx, BAR);
    }
    // finish green
    const fx0 = roadX + roadW;
    const g3 = ctx.createLinearGradient(0, 0, 0, H); g3.addColorStop(0, '#45a851'); g3.addColorStop(1, '#2f7c3c');
    ctx.fillStyle = g3; ctx.fillRect(fx0, -OY, FIN + 60, H + OY * 2); stripes(fx0, FIN + 60, '#4fb35b');
    ctx.fillStyle = '#6fd07a'; ctx.beginPath(); ctx.ellipse(fx0 + 150, GY, 120, 84, 0, 0, 6.28); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = O; ctx.stroke();
    flag(fx0 + 190, GY - 6, mult(G.lv, n));
    // carts
    for (const c of G.carts) cart(laneX(c.lane), c.y, c.col, c.stopped, c.gone ? Math.max(0, 1 - c.gone * 2) : 1);
    // chicken
    const p = chickenPos();
    if (G.dead) flatChicken(p.x, GY); else chicken(p.x, p.y - p.lift, p.sq, p.lift);
    // particles
    for (const q of G.fx) {
      const a = 1 - q.t / q.life; ctx.globalAlpha = Math.max(0, a);
      if (q.k === 'f') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.fillStyle = q.c; ctx.strokeStyle = 'rgba(16,27,22,.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, 0, q.s, q.s * .38, 0, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.restore(); }
      else { ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, 6.28); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (G.dead && G.deadT < 1.4) { // HONK
      const u = Math.min(1, G.deadT / .18), s = .6 + u * .5;
      ctx.save(); ctx.translate(posX(G.pos), GY - 120); ctx.rotate(-.12); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, (1.4 - G.deadT) * 2);
      ctx.font = '400 54px "Russo One",Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 10; ctx.strokeStyle = O; ctx.lineJoin = 'round'; ctx.strokeText('BAWK!', 0, 0); ctx.fillStyle = '#ffd84d'; ctx.fillText('BAWK!', 0, 0); ctx.restore(); ctx.globalAlpha = 1;
    }
    // vignette
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * .35, cv.width / 2, cv.height / 2, cv.width * .7);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, cv.width, cv.height);
    if (G.state === 'idle') banner('Place a bet to start crossing');
  }
  function banner(t) {
    ctx.save(); let fs = Math.round(26 * K); ctx.font = `400 ${fs}px "Russo One",Impact,sans-serif`; const tw = ctx.measureText(t).width; if (tw > cv.width * .8) { fs = Math.floor(fs * cv.width * .8 / tw); ctx.font = `400 ${fs}px "Russo One",Impact,sans-serif`; } ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(t).width + 40 * K, x = cv.width / 2, y = 54 * K, bh = fs * 1.85;
    ctx.fillStyle = 'rgba(10,20,16,.78)'; rr(x - w / 2, y - bh / 2, w, bh, bh / 2); ctx.fill(); ctx.strokeStyle = 'rgba(198,244,45,.6)'; ctx.lineWidth = 2 * K; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(t, x, y + 1); ctx.restore();
  }
  function stripes(x, w, c) { ctx.fillStyle = c; for (let y = -Math.ceil(OY / 72) * 72; y < H + OY; y += 72) ctx.fillRect(x, y, w, 36); }
  function teeMarker(x, y, c) { ctx.fillStyle = c; ctx.strokeStyle = O; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - 3, y - 3, 3, 0, 6.28); ctx.fill(); }
  function plate(x, y, m, passed, next) {
    const w = 92, h = 64;
    ctx.save(); ctx.translate(x, y + 14);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(-w / 2 + 3, -h / 2 + 5, w, h, 14); ctx.fill();
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    if (passed) { g.addColorStop(0, '#ffe680'); g.addColorStop(1, '#d9a72a'); }
    else if (next) { g.addColorStop(0, '#d9f86e'); g.addColorStop(1, '#7fcf3d'); }
    else { g.addColorStop(0, '#41564e'); g.addColorStop(1, '#2f413a'); }
    ctx.fillStyle = g; rr(-w / 2, -h / 2, w, h, 14); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = O; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; rr(-w / 2 + 3, h / 2 - 10, w - 6, 7, 4); ctx.fill();
    ctx.fillStyle = passed || next ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.1)'; rr(-w / 2 + 6, -h / 2 + 4, w - 12, 6, 3); ctx.fill();
    // grate slots
    ctx.strokeStyle = passed || next ? 'rgba(16,27,22,.22)' : 'rgba(255,255,255,.08)'; ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 12 - 6, -h / 2 + 8); ctx.lineTo(i * 12 + 6, h / 2 - 8); ctx.stroke(); }
    if (passed) { const tw = (Math.sin(G.t * 3 + x * .05) + 1) / 2; ctx.fillStyle = `rgba(255,255,255,${.4 + .6 * tw})`; const sx2 = w / 2 - 12, sy2 = -h / 2 + 10, r2 = 3 + 3 * tw; ctx.beginPath(); ctx.moveTo(sx2, sy2 - r2); ctx.lineTo(sx2 + r2 * .3, sy2 - r2 * .3); ctx.lineTo(sx2 + r2, sy2); ctx.lineTo(sx2 + r2 * .3, sy2 + r2 * .3); ctx.lineTo(sx2, sy2 + r2); ctx.lineTo(sx2 - r2 * .3, sy2 + r2 * .3); ctx.lineTo(sx2 - r2, sy2); ctx.lineTo(sx2 - r2 * .3, sy2 - r2 * .3); ctx.fill(); }
    if (next) { ctx.shadowColor = '#c6f42d'; ctx.shadowBlur = 18 + Math.sin(G.t * 6) * 8; ctx.strokeStyle = 'rgba(198,244,45,.8)'; ctx.lineWidth = 2; rr(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 17); ctx.stroke(); ctx.shadowBlur = 0; }
    ctx.font = `400 ${m >= 1000 ? 17 : 20}px "Russo One",Impact,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = passed || next ? 'rgba(255,255,255,.55)' : O; const lab = m === 1 ? 'SAFE' : fx(m); ctx.strokeText(lab, 0, 1);
    ctx.fillStyle = passed || next ? O : '#e9f5ef'; ctx.fillText(lab, 0, 1);
    ctx.restore();
  }
  function cones(x, y) {
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 46, y + 14, 92, 6);
    ctx.fillStyle = '#ffd84d'; ctx.strokeStyle = O; ctx.lineWidth = 3; rr(x - 44, y - 6, 88, 16, 5); ctx.fill(); ctx.stroke();
    ctx.save(); rr(x - 44, y - 6, 88, 16, 5); ctx.clip(); ctx.fillStyle = O; for (let i = -60; i < 60; i += 18) { ctx.beginPath(); ctx.moveTo(x + i, y + 10); ctx.lineTo(x + i + 8, y + 10); ctx.lineTo(x + i + 18, y - 6); ctx.lineTo(x + i + 10, y - 6); ctx.fill(); } ctx.restore();
    for (const dx of [-36, 36]) {
      ctx.fillStyle = '#f08e4c'; ctx.beginPath(); ctx.moveTo(x + dx - 11, y + 18); ctx.lineTo(x + dx - 3, y - 22); ctx.lineTo(x + dx + 3, y - 22); ctx.lineTo(x + dx + 11, y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(x + dx - 6, y - 6, 12, 6);
      ctx.beginPath(); ctx.arc(x + dx, y - 24, 4, 0, 6.28); ctx.fillStyle = '#ff5e5e'; ctx.fill(); ctx.stroke();
    }
  }
  function flag(x, y, m) {
    ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(x, y + 4, 14, 6, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = O; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x, y - 140); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.stroke();
    const wv = Math.sin(G.t * 4) * 5;
    ctx.fillStyle = '#c6f42d'; ctx.strokeStyle = O; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 2, y - 140); ctx.quadraticCurveTo(x + 40, y - 132 + wv, x + 76, y - 122); ctx.quadraticCurveTo(x + 40, y - 112 - wv, x + 2, y - 104); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.font = '400 22px "Russo One",Impact,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = O; ctx.lineJoin = 'round';
    ctx.strokeText(fx(m), x, y - 156); ctx.fillStyle = '#ffd84d'; ctx.fillText(fx(m), x, y - 156);
  }
  function cart(x, y, col, stopped, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
    const w = 60, h = 100;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(-w / 2 + 5, -h / 2 + 8, w, h, 14); ctx.fill();
    if (!stopped) { // headlight beams (driving down the screen)
      const g = ctx.createLinearGradient(0, h / 2, 0, h / 2 + 90); g.addColorStop(0, 'rgba(255,246,180,.35)'); g.addColorStop(1, 'rgba(255,246,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-22, h / 2 - 4); ctx.lineTo(-40, h / 2 + 90); ctx.lineTo(40, h / 2 + 90); ctx.lineTo(22, h / 2 - 4); ctx.fill();
    }
    ctx.fillStyle = O; for (const [wx, wy] of [[-w / 2 - 3, -h / 2 + 14], [w / 2 - 7, -h / 2 + 14], [-w / 2 - 3, h / 2 - 34], [w / 2 - 7, h / 2 - 34]]) rr(wx, wy, 10, 22, 4), ctx.fill();
    { const bg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); bg.addColorStop(0, col); bg.addColorStop(.55, col); bg.addColorStop(1, 'rgba(0,0,0,.0)'); ctx.fillStyle = col; ctx.strokeStyle = O; ctx.lineWidth = 3; rr(-w / 2, -h / 2, w, h, 14); ctx.fill(); const sh = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(.4, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = sh; ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(-w / 2 + 6, -h / 2 + 6, 10, h - 12, 5); ctx.fill();
    // canopy roof
    ctx.fillStyle = '#f4f1ea'; rr(-w / 2 + 6, -h / 2 + 10, w - 12, 52, 10); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(16,27,22,.18)'; ctx.lineWidth = 2; for (let i = -12; i <= 12; i += 12) { ctx.beginPath(); ctx.moveTo(i, -h / 2 + 14); ctx.lineTo(i, -h / 2 + 58); ctx.stroke(); }
    // windshield + hood
    ctx.fillStyle = '#9fe3ff'; ctx.strokeStyle = O; ctx.lineWidth = 2.5; rr(-w / 2 + 9, h / 2 - 34, w - 18, 12, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe680'; for (const hx of [-17, 17]) { ctx.beginPath(); ctx.arc(hx, h / 2 - 7, 5, 0, 6.28); ctx.fill(); ctx.stroke(); }
    // golf bag on the back
    ctx.fillStyle = '#3b2a1c'; rr(-9, -h / 2 - 8, 18, 14, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 2; for (const bx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(bx, -h / 2 - 8); ctx.lineTo(bx, -h / 2 - 16); ctx.stroke(); }
    if (stopped) { ctx.fillStyle = '#ff5e5e'; for (const hx of [-20, 20]) { ctx.beginPath(); ctx.arc(hx, -h / 2 + 3, 4, 0, 6.28); ctx.fill(); } }
    ctx.restore();
  }
  function chicken(x, y, sq, lift) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, GY + 32, 38 - lift * .24, 10 - lift * .07, 0, 0, 6.28); ctx.fill();
    ctx.translate(x, y + 6); ctx.scale(1.42 / sq, 1.42 * sq);
    const hop = !!G.hop, walk = hop ? 0 : Math.sin(G.t * 9), bob = hop ? 0 : Math.abs(Math.sin(G.t * 4.5)) * -2;
    const peck = !hop && (G.t % 4.2) > 3.7 ? Math.sin(((G.t % 4.2) - 3.7) / .5 * Math.PI) : 0;
    const blink = (G.t % 3.1) > 2.95, flap = hop ? Math.sin(G.hop.t / G.hop.dur * Math.PI * 4) : 0;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = O; ctx.lineWidth = 3;
    // legs + feet
    for (const [lx, ph] of [[-6, walk], [7, -walk]]) {
      const fx0 = lx + ph * 3 + (hop ? -3 : 0), fy = hop ? 18 : 22;
      ctx.strokeStyle = O; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(fx0, fy); ctx.stroke();
      ctx.strokeStyle = '#ff9a2e'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.strokeStyle = O; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(fx0 - 6, fy + 2); ctx.lineTo(fx0, fy); ctx.lineTo(fx0 + 8, fy + 2); ctx.moveTo(fx0, fy); ctx.lineTo(fx0 + 3, fy + 4); ctx.stroke();
      ctx.strokeStyle = '#ff9a2e'; ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.translate(0, bob); ctx.strokeStyle = O; ctx.lineWidth = 3;
    // tail feathers
    const tg = ctx.createLinearGradient(-44, -30, -20, 0); tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#efe2c4');
    ctx.fillStyle = tg;
    for (const [ang, len] of [[-.95, 26], [-.55, 30], [-.2, 24]]) { ctx.save(); ctx.translate(-20, -8); ctx.rotate(Math.PI + ang + flap * .05); ctx.beginPath(); ctx.ellipse(len / 2, 0, len / 2, 7, 0, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.restore(); }
    // body (plump teardrop leaning into the head)
    const bg = ctx.createRadialGradient(-2, -16, 4, 0, -4, 34); bg.addColorStop(0, '#ffffff'); bg.addColorStop(.7, '#fbf4e4'); bg.addColorStop(1, '#ecdcb8');
    ctx.fillStyle = bg; ctx.beginPath();
    ctx.moveTo(-26, -4); ctx.bezierCurveTo(-28, 14, 18, 20, 24, 2); ctx.bezierCurveTo(28, -10, 24, -24, 16, -34); ctx.bezierCurveTo(8, -20, -6, -18, -14, -18); ctx.bezierCurveTo(-22, -18, -25, -12, -26, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    // head (with peck)
    ctx.save(); ctx.translate(18 + peck * 6, -38 + peck * 10); ctx.rotate(peck * .5);
    // comb
    const cg = ctx.createLinearGradient(0, -26, 0, -10); cg.addColorStop(0, '#ff5a5a'); cg.addColorStop(1, '#d5202c');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-10, -9); ctx.arc(-7, -14, 5, Math.PI * .9, Math.PI * 1.9); ctx.arc(0, -18, 6, Math.PI * 1.05, Math.PI * 1.95); ctx.arc(7.5, -14, 5, Math.PI * 1.15, Math.PI * 2.1); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, 6.28); ctx.fill(); ctx.stroke();
    // wattle
    ctx.fillStyle = '#e5303a'; ctx.beginPath(); ctx.moveTo(9, 6); ctx.quadraticCurveTo(16, 10, 12, 17); ctx.quadraticCurveTo(7, 16, 7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    // beak
    ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.moveTo(11, -4); ctx.lineTo(24, 0); ctx.lineTo(11, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(16,27,22,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(21, 0); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 3;
    // blush + eye
    ctx.fillStyle = 'rgba(255,120,140,.45)'; ctx.beginPath(); ctx.ellipse(1, 6, 4.5, 3, 0, 0, 6.28); ctx.fill();
    if (blink) { ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(1, -3); ctx.quadraticCurveTo(5, -1, 9, -3); ctx.stroke(); }
    else { ctx.fillStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(5, -3, 5, 5.6, 0, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.fillStyle = O; ctx.beginPath(); ctx.arc(6.4, -2.6, 2.8, 0, 6.28); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7.4, -3.8, 1.1, 0, 6.28); ctx.fill(); }
    ctx.restore();
    // lime bandana
    ctx.lineWidth = 2.6; ctx.fillStyle = '#c6f42d';
    ctx.beginPath(); ctx.moveTo(7, -30); ctx.quadraticCurveTo(18, -22, 27, -28); ctx.lineTo(25, -22); ctx.quadraticCurveTo(16, -16, 6, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -22); ctx.lineTo(19, -10); ctx.lineTo(23, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(16,27,22,.35)'; for (const [dx, dy] of [[16, -18], [19, -14], [13, -25]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.2, 0, 6.28); ctx.fill(); }
    // wing
    ctx.save(); ctx.translate(-4, -6); ctx.rotate(-.15 - flap * .55);
    const wg = ctx.createLinearGradient(0, -10, 0, 12); wg.addColorStop(0, '#fffaf0'); wg.addColorStop(1, '#e6d3a8');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(2, -14, 14, -4); ctx.quadraticCurveTo(12, 4, 6, 8); ctx.quadraticCurveTo(2, 12, -2, 8); ctx.quadraticCurveTo(-6, 12, -10, 7); ctx.quadraticCurveTo(-16, 6, -14, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(16,27,22,.3)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8, -1); ctx.quadraticCurveTo(0, -3, 8, -1); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  function flatChicken(x, y) {
    const u = Math.min(1, G.deadT / .15);
    ctx.save(); ctx.translate(x, y + 20); ctx.scale(1 + .55 * u, 1 - .74 * u);
    ctx.lineWidth = 3; ctx.strokeStyle = O; ctx.lineJoin = 'round';
    ctx.fillStyle = '#fbf4e4'; ctx.beginPath(); ctx.ellipse(-2, 0, 34, 22, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e5303a'; ctx.beginPath(); ctx.arc(26, -14, 6, 0, 6.28); ctx.arc(34, -12, 5, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.moveTo(32, -2); ctx.lineTo(50, 2); ctx.lineTo(32, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c6f42d'; ctx.beginPath(); ctx.moveTo(14, -10); ctx.lineTo(26, -4); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (u >= 1) {
      ctx.save(); ctx.strokeStyle = O; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (const ex of [x + 20, x + 32]) { ctx.beginPath(); ctx.moveTo(ex - 3, y + 16); ctx.lineTo(ex + 3, y + 22); ctx.moveTo(ex + 3, y + 16); ctx.lineTo(ex - 3, y + 22); ctx.stroke(); }
      // little stars circling
      for (let i = 0; i < 3; i++) { const a = G.deadT * 3 + i * 2.09, sx = x + 10 + Math.cos(a) * 26, sy = y - 4 + Math.sin(a) * 7; star(sx, sy, 5); }
      ctx.restore();
    }
  }
  function star(x, y, r) { ctx.fillStyle = '#ffd84d'; ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); ctx.stroke(); }

  /* ---------- UI ---------- */
  function ui() {
    const d = D(); if (!d || d.view !== 'chicken') return;
    const play = G.state === 'play', n = LV[G.lv].n, k = G.pos + 1;
    $('gxNow').textContent = play && k ? fx(mult(G.lv, k)) : '1.00×';
    $('gxNext').textContent = play && k < n ? fx(mult(G.lv, k + 1)) : '–';
    $('gxLane').textContent = `${G.state === 'idle' ? 0 : G.state === 'end' && G.dead ? G.pos : Math.min(n, Math.max(0, k))} / ${n}`;
    document.querySelectorAll('#gxDiff button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.lv)); b.disabled = play || G.state === 'hit'; });
    const g = $('go'), a = $('alt');
    if (play) { g.textContent = G.hop ? 'Hopping…' : `Hop · ${fx(mult(G.lv, k + 1))}`; g.className = 'go'; g.disabled = !!G.hop; a.hidden = false; a.disabled = k < 2 || !!G.hop; a.textContent = k > 1 ? `Cash out ${d.fmt(Math.floor(G.bet * mult(G.lv, k) * 100) / 100)}` : 'Cash out'; a.classList.add('gxcash'); }
    else if (G.state === 'hit') { g.textContent = 'Watch out…'; g.disabled = true; a.hidden = true; }
    else { g.textContent = 'Start crossing'; g.className = 'go'; g.disabled = false; a.hidden = true; }
  }
  function seg() {
    $('gxDiff').innerHTML = Object.entries(LV).map(([k, v]) => `<button data-v="${k}">${v.t}<small>${v.n} lanes · up to ${fx(mult(k, v.n))}</small></button>`).join('');
  }

  /* ---------- loop ---------- */
  let on = false, raf = 0, last = 0;
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    K = Math.min(cv.height / H, cv.width / 560); W = cv.width / K; OY = (cv.height / K - H) / 2;
  }
  function frame(t) {
    if (!on) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    size(); step(dt); draw();
    if (G.hop === null && G._wasHop) ui(); G._wasHop = !!G.hop;
  }
  function show(v) {
    on = v; cancelAnimationFrame(raf); last = 0;
    if (v) { if (G.state === 'idle') G.cam = 0; ui(); raf = requestAnimationFrame(frame); }
    else { const a = $('alt'); if (a) a.classList.remove('gxcash'); }
  }

  seg();
  $('gxDiff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; G.lv = b.dataset.v; G.carts = []; G.spawn = {}; G.dead = false; G.fx = []; if (G.state !== 'play') { G.state = 'idle'; G.pos = -1; } try { localStorage.setItem('dfc-chick-lv', G.lv); } catch (e) {} ui(); });
  cv.addEventListener('pointerdown', e => { if (G.state === 'play') { e.preventDefault(); hopNext(); } });
  addEventListener('keydown', e => { if (!on || e.target.closest && e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight' && G.state === 'play') { e.preventDefault(); hopNext(); } else if ((e.key === 'c' || e.key === 'C') && G.state === 'play') cash(); });

  window.GX = { _G: G, _step: step, _pos: chickenPos, _shut: shut, _K: { STOP, BAR, GY },
    show, ui,
    go() { if (G.state === 'play') hopNext(); else if (G.state !== 'hit') start(); },
    alt() { cash(); },
    get busy() { return G.state === 'play' || G.state === 'hit'; },
    _G: G, mult
  };
})();
