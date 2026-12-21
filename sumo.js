/* Sumo: shove the other wrestler out of the ring. Best of three rounds, against the CPU or a friend.
   Move, Charge (a dash that slams whoever it hits) and Dodge (a quick sidestep that a charge passes straight through).
   If nobody gives, the ring starts shrinking. In a friend match the challenger's browser runs the ring and the
   other player sends their stick and button presses. */
(() => {
  const D = () => window.DFC;
  const $ = id => document.getElementById(id);
  const cv = $('smc'); if (!cv) return;
  const ctx = cv.getContext('2d');

  // CPU skill: speed, reaction time (s), how keen it is to charge and to dodge, aim error, how far out it lets itself go
  const LV = {
    easy: { m: 1.25, t: 'Easy', sp: .8, kg: .92, re: .45, ch: .25, dg: .2, aim: .45, edge: .6, cb: 0 },
    mid: { m: 1.75, t: 'Medium', sp: .95, kg: 1.05, re: .26, ch: .5, dg: .5, aim: .2, edge: .68, cb: .6 },
    hard: { m: 3.5, t: 'Hard', sp: 1, kg: 1.05, re: .23, ch: .55, dg: .52, aim: .16, edge: .7, cb: .7 }
  };
  const RR0 = 210, WR = 30, YS = .6, VMAX = 215, CH_V = 650, CH_T = .26, CH_CD = 1.15, DG_V = 560, DG_T = .2, DG_CD = .95, HIT = 400, WINS = 4;
  const SHRINK_AT = 16, SHRINK_TO = 92, SHRINK_T = 22, STEP = 1 / 120;
  const COL = [
    { belt: '#c6f42d', dark: '#5f7d0c', skin: '#f2c6a0', sh: '#c98f66', hi: '#ffe3c9' },
    { belt: '#ff5e9e', dark: '#9b2457', skin: '#d99c72', sh: '#a66a45', hi: '#f6c7a4' }
  ];
  const HAIR = '#1b1410';

  const G = {
    lv: 'mid', vs: 'bot', state: 'idle', bet: 0, host: true, opp: 'CPU', w: [], rr: RR0, ph: 'idle', pt: 0, rt: 0,
    sc: [0, 0], rd: 0, lo: -1, ban: '', banT: 0, banK: '', hits: 0, hx: 0, hy: 0, hk: 0, fx: [], shake: 0, end: null, sent: false
  };
  const AI = { t: 0, mx: 0, my: 0, c: 0, d: 0, ca: 0, seen: 0, rt: 0, will: 0 };
  const NET = { mx: 0, my: 0, c: 0, d: 0, pc: 0, pd: 0, rx: 0, got: 0 }; // host: the guest's input. guest: when the last state came
  const IN = { c: 0, d: 0, pc: 0, pd: 0 }; // my own presses
  try { const l = localStorage.getItem('dfc-sumo-lv'); if (LV[l]) G.lv = l; } catch (e) {}

  const okN = v => typeof v === 'number' && isFinite(v);
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const me = () => (G.vs === 'mp' && !G.host ? 1 : 0);
  const flip = () => me() === 1;
  const mk = (x, fa) => ({ x, y: 0, vx: 0, vy: 0, fa, dir: Math.cos(fa) >= 0 ? 1 : -1, ch: 0, cd: 0, dg: 0, dcd: 0, st: 0, out: 0, kg: 1, bob: Math.random() * 6, tr: [], tx: x, ty: 0, tvx: 0, tvy: 0 });
  const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const lerpA = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

  /* ---------- sounds ---------- */
  const snd = {
    beep: hi => D().tone(hi ? 880 : 520, hi ? .22 : .1, 'square', .04),
    whoosh: () => { D().tone(260, .08, 'triangle', .05); setTimeout(() => D().tone(380, .06, 'triangle', .03), 50); },
    dodge: () => D().tone(720, .06, 'sine', .04),
    slam: big => { D().tone(big ? 70 : 95, .3, 'sawtooth', .08); D().tone(big ? 140 : 190, .14, 'square', .05); },
    out: () => { D().tone(330, .12, 'triangle', .06); setTimeout(() => D().tone(220, .16, 'triangle', .06), 120); setTimeout(() => D().tone(140, .3, 'triangle', .06), 260); }
  };

  /* ---------- particles (world units) ---------- */
  function dust(x, y, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (.3 + Math.random() * .7) * (sp || 90); G.fx.push({ k: 'd', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: .45 + Math.random() * .4, s: 5 + Math.random() * 7 }); } }
  function hitFx(x, y, k) {
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 220; G.fx.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: .35 + Math.random() * .25, s: 3 + Math.random() * 3 }); }
    G.fx.push({ k: 't', x, y, t: 0, l: .8, txt: k === 2 ? 'CLASH!' : ['SLAM!', 'BOOM!', 'WHAM!'][Math.floor(Math.random() * 3)] });
    G.fx.push({ k: 'r', x, y, t: 0, l: .35 });
    dust(x, y, 8, 140); G.shake = k === 2 ? .5 : .38; snd.slam(k === 2);
  }

  /* ---------- the match ---------- */
  function newRound() {
    G.w = [mk(-88, 0), mk(88, Math.PI)];
    G.rr = RR0; G.ph = 'count'; G.pt = 2.4; G.rt = 0; G.rd++; G.lo = -1; G.fx = [];
    Object.assign(AI, { t: .3, mx: 0, my: 0, c: 0, d: 0, seen: 0, rt: 0, will: 0 });
    if (G.vs === 'bot') G.w[1].kg = LV[G.lv].kg; // the harder CPUs are heavier and harder to shift
    IN.pc = IN.pd = 0; NET.pc = NET.pd = 0; G.lastBeep = 4;
  }
  function begin(vs) {
    G.vs = vs; G.state = 'play'; G.sc = [0, 0]; G.rd = 0; G.end = null; G.sent = false; G.ban = ''; G.hits = 0;
    newRound(); kick(); ui();
  }
  function banner(t, s, k) { G.ban = t; G.banT = s; G.banK = k || ''; }

  function act(w, o, mx, my, c, d) {
    if (w.out || w.st > 0) return;
    if (c && w.cd <= 0 && w.ch <= 0 && w.dg <= 0) {
      const a = (mx || my) ? Math.atan2(my, mx) : angTo(w, o);
      w.fa = a; w.ch = CH_T; w.cd = CH_CD; w.vx = Math.cos(a) * CH_V; w.vy = Math.sin(a) * CH_V;
      dust(w.x, w.y, 5, 70); snd.whoosh();
    } else if (d && w.dcd <= 0 && w.dg <= 0 && w.ch <= 0) {
      const ta = angTo(w, o), px = -Math.sin(ta), py = Math.cos(ta);
      let side = (mx || my) ? (px * mx + py * my >= 0 ? 1 : -1) : (px * -w.x + py * -w.y >= 0 ? 1 : -1);
      w.dg = DG_T; w.dcd = DG_CD; w.vx = px * side * DG_V; w.vy = py * side * DG_V;
      snd.dodge();
    }
  }
  function move(w, o, mx, my, vmax, dt) {
    if (w.out) { w.out += dt; const f = Math.exp(-2.2 * dt); w.vx *= f; w.vy *= f; w.x += w.vx * dt; w.y += w.vy * dt; return; }
    if (w.ch > 0) { w.ch -= dt; if (w.ch <= 0) { w.vx *= .35; w.vy *= .35; } }
    else if (w.dg > 0) { w.dg -= dt; if (w.dg <= 0) { w.vx *= .3; w.vy *= .3; } }
    else if (w.st > 0) { w.st -= dt; const f = Math.exp(-3 * dt); w.vx *= f; w.vy *= f; }
    else { const k = Math.min(1, 9 * dt); w.vx += (mx * vmax - w.vx) * k; w.vy += (my * vmax - w.vy) * k; }
    w.cd = Math.max(0, w.cd - dt); w.dcd = Math.max(0, w.dcd - dt);
    w.x += w.vx * dt; w.y += w.vy * dt;
    if (w.ch <= 0 && w.dg <= 0) { const ta = (mx || my) && w.st <= 0 ? Math.atan2(my, mx) : angTo(w, o); w.fa = lerpA(w.fa, ta, Math.min(1, 10 * dt)); }
  }
  function collide(a, b) {
    if (a.out || b.out || a.dg > 0 || b.dg > 0) return; // a dodging wrestler slips right past
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= WR * 2) return;
    if (d < 1e-3) { dx = 1; dy = 0; d = 1; }
    const nx = dx / d, ny = dy / d, ov = WR * 2 - d, ka = b.kg / (a.kg + b.kg), kb = a.kg / (a.kg + b.kg);
    a.x -= nx * ov * ka; a.y -= ny * ov * ka; b.x += nx * ov * kb; b.y += ny * ov * kb;
    const ac = a.ch > 0, bc = b.ch > 0;
    if (ac && bc) {
      a.vx = -nx * HIT * .7; a.vy = -ny * HIT * .7; b.vx = nx * HIT * .7; b.vy = ny * HIT * .7; a.ch = b.ch = 0; a.st = b.st = .32;
      boom((a.x + b.x) / 2, (a.y + b.y) / 2, 2); return;
    }
    if (ac || bc) {
      const s = ac ? a : b, t = ac ? b : a, sg = ac ? 1 : -1, hx = nx * sg, hy = ny * sg;
      t.vx = hx * HIT / t.kg + t.vx * .2; t.vy = hy * HIT / t.kg + t.vy * .2; t.st = .42;
      s.ch = 0; s.vx *= .15; s.vy *= .15; s.cd = Math.max(s.cd, .5);
      boom(t.x - hx * WR, t.y - hy * WR, 1); return;
    }
    const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rv > 0) { const j = rv * 1.3; a.vx -= j * ka * nx; a.vy -= j * ka * ny; b.vx += j * kb * nx; b.vy += j * kb * ny; }
  }
  function boom(x, y, k) { G.hits++; G.hx = x; G.hy = y; G.hk = k; hitFx(x, y, k); }

  function aiThink(w, o, dt) {
    const L = LV[G.lv];
    // a charge coming in: after its reaction time, the CPU may sidestep it
    if (o.ch > 0 && !AI.seen) { AI.seen = 1; AI.rt = L.re * (.35 + Math.random() * .4); AI.will = Math.random() < L.dg; }
    if (o.ch <= 0) AI.seen = 0;
    if (AI.seen && AI.will && (AI.rt -= dt) <= 0) { AI.will = 0; const dd = Math.hypot(o.x - w.x, o.y - w.y) || 1, ov = Math.hypot(o.vx, o.vy) || 1; if (dd < 260 && ((w.x - o.x) * o.vx + (w.y - o.y) * o.vy) / (dd * ov) > .55 && w.dcd <= 0) AI.d = 1; }
    // their charge just missed: punish it
    if (w.cd <= 0 && o.ch <= 0 && o.cd > .5 && o.st <= 0 && Math.hypot(o.x, o.y) > G.rr * .5 && Math.hypot(o.x - w.x, o.y - w.y) < 200 && Math.random() < L.ch * dt * 6) { AI.c = 1; AI.ca = angTo(w, o) + (Math.random() - .5) * L.aim; }
    AI.t -= dt; if (AI.t > 0) return;
    AI.t = L.re * (.7 + Math.random() * .6);
    const dist = Math.hypot(o.x - w.x, o.y - w.y) || 1, dc = Math.hypot(w.x, w.y), oc = Math.hypot(o.x, o.y), rr = G.rr;
    let tx, ty;
    if (dc > rr * L.edge && dist > WR * 2.6) { tx = -w.x + (o.x - w.x) * .3; ty = -w.y + (o.y - w.y) * .3; } // near the rope with room to move: back to the middle
    else {
      const ux = oc > 1 ? o.x / oc : (w.x < 0 ? 1 : -1), uy = oc > 1 ? o.y / oc : 0, cb = L.cb * WR * 1.3;
      if (dist < WR * 2.6) { tx = o.x - w.x; ty = o.y - w.y; } else { tx = o.x - ux * cb - w.x; ty = o.y - uy * cb - w.y; } // come at them from the middle so pushes go outward
      if (w.cd <= 0 && dist < 195 && dist > WR * 1.6 && Math.random() < L.ch * (o.st > 0 || oc > rr * .55 ? 1.5 : 1)) { AI.c = 1; AI.ca = angTo(w, o) + (Math.random() - .5) * L.aim * 2; }
    }
    const l = Math.hypot(tx, ty) || 1, n = (1 - L.sp) * .9;
    AI.mx = tx / l + (Math.random() - .5) * n; AI.my = ty / l + (Math.random() - .5) * n;
    const m = Math.hypot(AI.mx, AI.my) || 1; AI.mx /= m; AI.my /= m;
  }

  // one fixed step of the ring (solo, or the host of a friend match)
  function sim(dt) {
    G.pt -= dt;
    if (G.ph === 'count') {
      for (const w of G.w) { w.bob += dt * 5; }
      const n = Math.ceil(G.pt / .8); if (n < G.lastBeep && n > 0) { G.lastBeep = n; snd.beep(false); }
      if (G.pt <= 0) { G.ph = 'fight'; G.rt = 0; banner('PUSH!', .8, 'go'); snd.beep(true); }
      return;
    }
    if (G.ph === 'fight') {
      G.rt += dt;
      G.rr = G.rt < SHRINK_AT ? RR0 : Math.max(SHRINK_TO, RR0 - (RR0 - SHRINK_TO) * (G.rt - SHRINK_AT) / SHRINK_T);
      if (G.rt >= SHRINK_AT && !G.shrunk) { G.shrunk = 1; banner('Ring shrinking!', 1.3, 'warn'); }
    }
    const [a, b] = G.w, live = G.ph === 'fight';
    const v = live ? myVec() : [0, 0];
    let am = v, bm = [0, 0], bv = VMAX;
    if (live) {
      act(a, b, v[0], v[1], IN.pc, IN.pd);
      if (G.vs === 'bot') {
        aiThink(b, a, dt); bm = [AI.mx, AI.my]; bv = VMAX * LV[G.lv].sp;
        act(b, a, AI.c ? Math.cos(AI.ca) : AI.mx, AI.c ? Math.sin(AI.ca) : AI.my, AI.c, AI.d);
      } else { bm = [NET.mx, NET.my]; act(b, a, NET.mx, NET.my, NET.pc, NET.pd); }
    }
    IN.pc = IN.pd = 0; NET.pc = NET.pd = 0; AI.c = AI.d = 0;
    move(a, b, am[0], am[1], VMAX, dt); move(b, a, bm[0], bm[1], bv, dt);
    collide(a, b);
    for (const w of G.w) { if (w.ch > 0 && Math.random() < .35) dust(w.x, w.y, 1, 40); w.bob += dt * (Math.hypot(w.vx, w.vy) > 40 ? 14 : 4); }
    if (G.ph === 'fight') {
      const oa = Math.hypot(a.x, a.y) > G.rr, ob = Math.hypot(b.x, b.y) > G.rr;
      if (oa || ob) {
        const lo = oa && ob ? (Math.hypot(a.x, a.y) > Math.hypot(b.x, b.y) ? 0 : 1) : oa ? 0 : 1;
        G.w[lo].out = .001; G.lo = lo; G.sc[1 - lo]++; G.ph = 'out'; G.pt = 1.9; G.shrunk = 0;
        const mine = lo !== me();
        banner(mine ? 'You win the round!' : (G.vs === 'bot' ? 'CPU' : G.opp) + ' wins the round', 1.9, mine ? 'w' : 'l');
        snd.out(); G.shake = .3; ui();
      }
    } else if (G.ph === 'out' && G.pt <= 0) {
      if (Math.max(G.sc[0], G.sc[1]) >= WINS) finish();
      else newRound();
    }
  }
  function finish() {
    const d = D(), won = G.sc[me()] > G.sc[1 - me()];
    G.ph = 'end'; G.pt = 0;
    if (G.vs === 'mp') { if (G.host) pub(); if (!G.sent) { G.sent = true; d.mpResult(won ? 1 : -1, 'sumo'); } return; }
    G.state = 'done';
    const m = won ? LV[G.lv].m : 0, w = d.pay(G.bet, m, 'sumo');
    const t1 = won ? 'You win!' : 'CPU wins', t2 = `${G.sc[0]}–${G.sc[1]} in rounds · ` + (won ? `${m}× paid ${d.fmt(w)} chips` : `lost ${d.fmt(G.bet)} chips`);
    G.end = { t1, t2, r: won ? 1 : -1 };
    d.addRecent('sumo', won ? m + '×' : '0×', won ? 'w' : 'l');
    if (won) { d.winSound(); confetti(); } else d.loseSound();
    d.say(t1 + ' ' + t2 + '.', won ? 'w' : 'l');
    ui();
  }
  function confetti() { const r = cv.getBoundingClientRect(); D().burst(r.left + r.width / 2, r.top + r.height * .4, 80, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 400); }

  /* ---------- input ---------- */
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'dn', s: 'dn', S: 'dn' };
  const KS = {};
  let joy = null, touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), on = false;
  function myVec() {
    let x = 0, y = 0;
    if (joy) { const dx = joy.x - joy.ax, dy = joy.y - joy.ay, l = Math.hypot(dx, dy); if (l > joy.R * .18) { const k = Math.min(1, l / joy.R); x = dx / l * k; y = dy / l * k; } }
    else { if (KS.l) x--; if (KS.r) x++; if (KS.u) y--; if (KS.dn) y++; const l = Math.hypot(x, y); if (l) { x /= l; y /= l; } }
    return flip() ? [-x, -y] : [x, y]; // the guest sees the ring turned around
  }
  function press(k) {
    if (G.state !== 'play') return;
    D().wake && D().wake();
    if (k === 'c') { IN.c++; IN.pc = 1; } else { IN.d++; IN.pd = 1; }
  }
  addEventListener('keydown', e => {
    if (!on || G.state !== 'play') return;
    const t = document.activeElement; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
    if (KEY[e.key]) { KS[KEY[e.key]] = 1; e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'j' || e.key === 'J') { e.preventDefault(); press('c'); }
    else if (e.key === 'Shift' || e.key === 'k' || e.key === 'K') { e.preventDefault(); press('d'); }
  });
  addEventListener('keyup', e => { if (KEY[e.key]) KS[KEY[e.key]] = 0; });
  addEventListener('blur', () => { for (const k in KS) KS[k] = 0; joy = null; });

  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement || ($('smWrap') && $('smWrap').classList.contains('gfull')));
  const loc = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  function btnAt(x, y) { if (!L.btn) return ''; for (const b of L.btn) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.15) return b.k; return ''; }
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && !touch) touch = true;
    if (G.state !== 'play') { if ((e.pointerType === 'touch' || isFull()) && !(D().MP.on && D().MP.g === 'sumo')) { e.preventDefault(); go(); } return; }
    e.preventDefault();
    const [x, y] = loc(e), b = btnAt(x, y);
    if (b) { press(b); L.flash[b] = .18; return; }
    if (!joy) { joy = { id: e.pointerId, ax: x, ay: y, x, y, R: 58 * L.dpr }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
  });
  cv.addEventListener('pointermove', e => {
    if (!joy || e.pointerId !== joy.id) return;
    const [x, y] = loc(e); joy.x = x; joy.y = y;
    const dx = x - joy.ax, dy = y - joy.ay, l = Math.hypot(dx, dy), R = joy.R * 1.25;
    if (l > R) { joy.ax = x - dx / l * R; joy.ay = y - dy / l * R; } // the stick follows a thumb that keeps going
  });
  const up = e => { if (joy && e.pointerId === joy.id) joy = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- drawing ---------- */
  const L = { dpr: 1, S: 1, CX: 0, CY: 0, W: 0, H: 0, btn: null, flash: { c: 0, d: 0 }, crowd: null, cw: 0 };
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; L.crowd = null; }
    L.dpr = dpr; L.W = w; L.H = h;
    const cs = touch ? Math.min(132 * dpr, h * .3) : 0, ah = h - cs;
    L.S = Math.min(w / (w < 900 * dpr && touch ? 525 : 600), ah / 500); L.CX = w / 2; L.CY = ah / 2 + 34 * L.S;
    if (touch) {
      const y = h - cs / 2, rC = Math.min(48 * dpr, cs * .38);
      L.btn = [{ k: 'c', x: w - rC - 18 * dpr, y, r: rC, t: 'CHARGE' }, { k: 'd', x: w - rC * 2 - 18 * dpr - rC * .85 - 16 * dpr, y: y + 6 * dpr, r: rC * .78, t: 'DODGE' }];
      L.ctlY = y; L.cs = cs;
    } else { L.btn = null; L.cs = 0; }
  }
  const P = (x, y) => { const f = flip() ? -1 : 1; return [L.CX + x * f * L.S, L.CY + y * f * YS * L.S]; };
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function crowd() {
    if (L.crowd && L.cw === L.W) return;
    const S = L.S, n = Math.ceil(L.W / (20 * S)) + 2, rows = [];
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) rows.push({ x: (i + (r % 2) * .5) * 20 * S - 10 * S, r, s: (.75 + rnd() * .4), c: ['#2a1f19', '#31241c', '#241b16', '#3a2a20'][Math.floor(rnd() * 4)], f: rnd() * 40, b: rnd() * 6 });
    L.crowd = rows; L.cw = L.W;
  }
  function drawBg(t) {
    const { W, H, S, CX, CY } = L;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#160f0b'); g.addColorStop(.5, '#0f0b09'); g.addColorStop(1, '#070605'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    crowd();
    const top = CY - (RR0 + 60) * YS * S - 120 * S;
    for (const p of L.crowd) {
      const y = top + p.r * 26 * S + Math.sin(t * 2 + p.b) * 1.2 * S, x = p.x;
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, 9 * S * p.s, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 11 * S * p.s, y + 6 * S * p.s, 22 * S * p.s, 22 * S);
      if (((t * .7 + p.f) % 40) < .07) { ctx.fillStyle = 'rgba(255,255,240,.9)'; ctx.beginPath(); ctx.arc(x + 4 * S, y + 4 * S, 3 * S, 0, Math.PI * 2); ctx.fill(); }
    }
    const sp = ctx.createRadialGradient(CX, CY, 20 * S, CX, CY, 360 * S); sp.addColorStop(0, 'rgba(255,214,150,.22)'); sp.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
  }
  function drawRing(t) {
    const { S, CX, CY } = L, E = RR0 + 46, top = CY - E * YS * S, bot = CY + E * YS * S, l = CX - E * S, r = CX + E * S, dep = 34 * S;
    // the raised clay platform
    ctx.fillStyle = '#6e4626'; ctx.beginPath(); ctx.moveTo(l, bot); ctx.lineTo(r, bot); ctx.lineTo(r - 8 * S, bot + dep); ctx.lineTo(l + 8 * S, bot + dep); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2 * S; for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(l + 4 * S, bot + dep * i / 3); ctx.lineTo(r - 4 * S, bot + dep * i / 3); ctx.stroke(); }
    const tg = ctx.createLinearGradient(0, top, 0, bot); tg.addColorStop(0, '#b98a55'); tg.addColorStop(1, '#cfa06a');
    ctx.fillStyle = tg; rrect(l, top, r - l, bot - top, 10 * S); ctx.fill();
    // ring floor
    const [cx, cy] = [CX, CY], rx = RR0 * S, ry = RR0 * YS * S;
    const fg = ctx.createRadialGradient(cx, cy - ry * .3, 10 * S, cx, cy, rx); fg.addColorStop(0, '#ecd2a2'); fg.addColorStop(1, '#d6b27b');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    // the closing ring: everything past the live edge glows red
    if (G.rr < RR0 - .5) {
      const k = G.rr / RR0, pulse = .55 + Math.sin(t * 8) * .2;
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2, true);
      ctx.fillStyle = `rgba(214,52,34,${.32 * pulse + .1})`; ctx.fill('evenodd'); ctx.restore();
      ctx.strokeStyle = `rgba(255,96,70,${pulse + .2})`; ctx.lineWidth = 3.5 * S; ctx.beginPath(); ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // straw rope edge
    ctx.lineWidth = 13 * S; ctx.strokeStyle = '#a98448'; ctx.beginPath(); ctx.ellipse(cx, cy + 2 * S, rx + 6 * S, ry + 6 * S * YS, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 9 * S; ctx.strokeStyle = '#e6cf93'; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 6 * S, ry + 6 * S * YS, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2 * S; ctx.strokeStyle = 'rgba(255,250,225,.7)'; ctx.beginPath(); ctx.ellipse(cx, cy - 2 * S, rx + 6 * S, ry + 6 * S * YS, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    // start lines
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3 * S; ctx.lineCap = 'round';
    for (const sx of [-42, 42]) { const [x1, y1] = P(sx, -22), [x2, y2] = P(sx, 22); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }

  function drawW(w, i, t) {
    const c = COL[i === me() ? 0 : 1], S = L.S; let [sx, sy] = P(w.x, w.y); // you are always the green belt
    const cf = Math.cos(w.fa); if (cf > .25) w.dir = 1; else if (cf < -.25) w.dir = -1;
    const dir = flip() ? -w.dir : w.dir;
    let rot = 0, drop = 0, alpha = 1;
    if (w.out) { const k = Math.min(1, w.out * 2.6), dx = Math.sign(sx - L.CX) || dir; rot = dx * k * 1.25; drop = Math.min(46, w.out * w.out * 260) * S; alpha = w.out > 1.1 ? Math.max(0, 1 - (w.out - 1.1) * 2) : 1; }
    if (alpha <= 0) return;
    // dodge ghosts
    if (w.dg > 0 || (w.tr.length && w.tr[0].t > t - .15)) {
      ctx.save(); ctx.globalAlpha = .22;
      for (const g of w.tr) { const [gx, gy] = P(g.x, g.y); ctx.fillStyle = c.belt; ctx.beginPath(); ctx.ellipse(gx, gy - 40 * S, 30 * S, 28 * S, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    // shadow
    if (!w.out) { ctx.fillStyle = 'rgba(40,20,5,.35)'; ctx.beginPath(); ctx.ellipse(sx, sy, 39 * S, 12 * S, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(sx, sy + drop); ctx.scale(S * 1.15, S * 1.15);
    const lean = w.out ? 0 : w.ch > 0 ? .3 * dir : w.st > 0 ? -.2 * dir + Math.sin(t * 40) * .06 : 0;
    ctx.rotate(rot + lean);
    const step = Math.sin(w.bob) * 3, breathe = Math.sin(t * 3 + i) * .8;
    const skin = (x, y, r) => { const g = ctx.createRadialGradient(x - r * .35 * dir, y - r * .4, r * .1, x, y, r); g.addColorStop(0, c.hi); g.addColorStop(.55, c.skin); g.addColorStop(1, c.sh); return g; };
    // back arm
    ctx.strokeStyle = c.sh; ctx.lineCap = 'round'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(-dir * 16, -50); ctx.lineTo(-dir * (w.ch > 0 ? 6 : 27), w.ch > 0 ? -48 : -38); ctx.stroke();
    // legs
    ctx.fillStyle = c.sh;
    rrect(-19, -22 - Math.max(0, step), 14, 22 + Math.max(0, step), 6); ctx.fill();
    rrect(5, -22 - Math.max(0, -step), 14, 22 + Math.max(0, -step), 6); ctx.fill();
    ctx.fillStyle = '#7a4c2f'; ctx.beginPath(); ctx.ellipse(-12, -1, 9, 3.5, 0, 0, Math.PI * 2); ctx.ellipse(12, -1, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = skin(0, -42, 31); ctx.beginPath(); ctx.ellipse(0, -42, 31 + breathe * .3, 28 + breathe, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,40,.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(dir * 8 - 7, -50, 7, .3, Math.PI - .3); ctx.stroke(); ctx.beginPath(); ctx.arc(dir * 8 + 7, -50, 7, .3, Math.PI - .3); ctx.stroke();
    ctx.beginPath(); ctx.arc(dir * 6, -36, 1.6, 0, Math.PI * 2); ctx.stroke();
    // belt
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, -42, 31.5 + breathe * .3, 28.5 + breathe, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = c.belt; ctx.fillRect(-34, -29, 68, 12); ctx.fillStyle = c.dark; ctx.fillRect(-34, -19, 68, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-34, -29, 68, 2);
    ctx.restore();
    ctx.fillStyle = c.dark; for (let k = -2; k <= 2; k++) { rrect(dir * 4 + k * 3.4 - 1.2, -18, 2.4, 12 + Math.abs(k) * -1.5, 1.2); ctx.fill(); }
    // front arm, thrust out on a charge
    const hx = dir * (w.ch > 0 ? 50 : w.st > 0 ? 22 : 30), hy = w.ch > 0 ? -48 : w.st > 0 ? -62 : -40;
    ctx.strokeStyle = c.skin; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(dir * 18, -52); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = skin(hx, hy, 8); ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
    // head
    const hdx = dir * 5, hdy = -74 + (w.ch > 0 ? 4 : 0);
    ctx.fillStyle = skin(hdx, hdy, 15); ctx.beginPath(); ctx.arc(hdx, hdy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = HAIR; ctx.beginPath(); ctx.arc(hdx, hdy, 15.4, Math.PI * (dir > 0 ? 1.02 : 1.0) + (dir > 0 ? -.35 : .35), Math.PI * 2 + (dir > 0 ? -.35 : .35)); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hdx - dir * 3, hdy - 18, 7.5, 4.2, -dir * .2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.belt; ctx.fillRect(hdx - dir * 3 - 2, hdy - 15, 4, 2.6);
    ctx.fillStyle = HAIR;
    if (w.st > 0 || w.out) { // dazed eyes
      ctx.strokeStyle = HAIR; ctx.lineWidth = 1.6; const ex = hdx + dir * 9, ey = hdy - 1;
      ctx.beginPath(); ctx.moveTo(ex - 2.4, ey - 2.4); ctx.lineTo(ex + 2.4, ey + 2.4); ctx.moveTo(ex + 2.4, ey - 2.4); ctx.lineTo(ex - 2.4, ey + 2.4); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(hdx + dir * 9, hdy + 7, 2.6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(hdx + dir * 9, hdy - 1, 2, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = HAIR; ctx.beginPath(); ctx.moveTo(hdx + dir * 5, hdy - 6.5); ctx.lineTo(hdx + dir * 12, hdy - (w.ch > 0 ? 4 : 6)); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hdx + dir * 7, hdy + 7); ctx.lineTo(hdx + dir * 12, hdy + (w.ch > 0 ? 8.5 : 6.5)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,110,110,.35)'; ctx.beginPath(); ctx.arc(hdx + dir * 6, hdy + 4, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // dizzy stars
    if (w.st > 0 && !w.out) { ctx.fillStyle = '#ffd84d'; for (let k = 0; k < 3; k++) { const a = t * 7 + k * 2.1; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 18 * S, sy - 108 * S + Math.sin(a) * 5 * S, 3 * S, 0, Math.PI * 2); ctx.fill(); } }
    // name tag
    if (!w.out) {
      const nm = i === me() ? 'You' : G.vs === 'mp' ? G.opp : 'CPU', fs = Math.max(10 * L.dpr, 12 * S);
      ctx.font = `400 ${fs}px "Russo One",Rubik,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(nm).width + 14 * S, ty = sy - 124 * S;
      ctx.fillStyle = 'rgba(8,10,8,.72)'; rrect(sx - tw / 2, ty - fs * .75, tw, fs * 1.5, fs * .75); ctx.fill();
      ctx.fillStyle = c.belt; ctx.fillText(nm, sx, ty + 1);
    }
  }
  function name(i) { if (i === me()) return 'You'; return G.vs === 'mp' ? G.opp : G.vs === 'bot' && G.state !== 'idle' ? 'CPU · ' + LV[G.lv].t : 'CPU'; }

  function drawFx(dt) {
    const S = L.S;
    G.fx = G.fx.filter(f => (f.t += dt) < f.l);
    for (const f of G.fx) {
      const k = f.t / f.l;
      if (f.k === 'd') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .92; f.vy *= .92; const [x, y] = P(f.x, f.y); ctx.fillStyle = `rgba(232,205,160,${.5 * (1 - k)})`; ctx.beginPath(); ctx.arc(x, y - 4 * S, f.s * S * (1 + k), 0, Math.PI * 2); ctx.fill(); }
      else if (f.k === 's') { f.x += f.vx * dt; f.y += f.vy * dt; const [x, y] = P(f.x, f.y); ctx.fillStyle = k < .5 ? '#fff6c8' : '#ffd84d'; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, y - 44 * S, f.s * S, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      else if (f.k === 'r') { const [x, y] = P(f.x, f.y); ctx.strokeStyle = `rgba(255,240,200,${1 - k})`; ctx.lineWidth = 4 * S * (1 - k); ctx.beginPath(); ctx.arc(x, y - 44 * S, (14 + k * 60) * S, 0, Math.PI * 2); ctx.stroke(); }
      else if (f.k === 't') {
        const [x, y] = P(f.x, f.y), sc = k < .15 ? .6 + k / .15 * .6 : 1.2 - (k - .15) * .25;
        ctx.save(); ctx.translate(x, y - 120 * S - k * 30 * S); ctx.rotate(-.12); ctx.scale(sc, sc); ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
        ctx.font = `400 ${30 * S}px "Russo One",Impact,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7 * S; ctx.strokeStyle = '#1a0d06'; ctx.strokeText(f.txt, 0, 0); ctx.fillStyle = '#ffd84d'; ctx.fillText(f.txt, 0, 0);
        ctx.restore();
      }
    }
  }
  function pips(x, y, n, col, alignR) {
    const S = L.S, r = 6.5 * S, gap = 18 * S;
    for (let k = 0; k < WINS; k++) { const px = alignR ? x - k * gap : x + k * gap; ctx.beginPath(); ctx.arc(px, y, r, 0, Math.PI * 2); ctx.fillStyle = k < n ? col : 'rgba(255,255,255,.1)'; ctx.fill(); ctx.lineWidth = 2 * S; ctx.strokeStyle = k < n ? '#0b0f0b' : 'rgba(255,255,255,.35)'; ctx.stroke(); }
  }
  function drawHud(t) {
    const { W, S } = L, pad = 16 * S, y = 24 * S, fs = Math.max(11 * L.dpr, 15 * S);
    ctx.font = `400 ${fs}px "Russo One",Rubik,sans-serif`; ctx.textBaseline = 'middle';
    const mi = me(), oi = 1 - mi;
    ctx.textAlign = 'left'; ctx.fillStyle = COL[0].belt; ctx.fillText(name(mi), pad, y); pips(pad + 8 * S, y + 22 * S, G.sc[mi], COL[0].belt, false);
    ctx.textAlign = 'right'; ctx.fillStyle = COL[1].belt; ctx.fillText(name(oi), W - pad, y); pips(W - pad - 8 * S, y + 22 * S, G.sc[oi], COL[1].belt, true);
    if (G.state === 'play' && G.rd) { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `400 ${fs * .8}px "Russo One",Rubik,sans-serif`; ctx.fillText('ROUND ' + G.rd, W / 2, y); }
    // centre banner: countdown, PUSH!, round result
    let txt = '', k = '', big = 1;
    if (G.state === 'play' && G.ph === 'count') { const n = Math.ceil(G.pt / .8); txt = n > 0 ? String(n) : ''; k = 'n'; big = 1.6; }
    else if (G.banT > 0 && G.ban) { txt = G.ban; k = G.banK; big = G.banK === 'go' ? 1.6 : 1; }
    if (txt) {
      const ph = G.ph === 'count' ? 1 - ((G.pt % .8) / .8) : 1 - Math.max(0, G.banT) / 2, sc = Math.min(1, .55 + ph * 3);
      ctx.save(); ctx.translate(L.W / 2, (L.H - L.cs) * .36); ctx.scale(sc, sc);
      const f = Math.min(34 * S * big, L.W / (txt.length * .62 + 1));
      ctx.font = `400 ${f}px "Russo One",Impact,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = f * .2; ctx.strokeStyle = '#0b0805'; ctx.lineJoin = 'round'; ctx.strokeText(txt, 0, 0);
      ctx.fillStyle = k === 'w' ? '#c6f42d' : k === 'l' ? '#ff7a6a' : k === 'warn' ? '#ff9a52' : '#fff4d6'; ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
    if (G.state !== 'play') overlay();
    else if (!touch) { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.font = `400 ${Math.max(10 * L.dpr, 11 * S)}px Rubik,sans-serif`; ctx.fillText('WASD or arrows to move  ·  Space to charge  ·  Shift to dodge', L.W / 2, L.H - 14 * S); }
  }
  function overlay() {
    const { W, S } = L, cy = L.CY + 88 * S;
    let t1, t2, col = '#fff4d6';
    if (G.state === 'done' && G.end) { t1 = G.end.t1; t2 = G.end.t2; col = G.end.r > 0 ? '#c6f42d' : G.end.r < 0 ? '#ff7a6a' : '#fff4d6'; }
    else { t1 = 'Sumo'; t2 = `Push them out of the ring. First to ${WINS} rounds pays ${LV[G.lv].m}× on ${LV[G.lv].t}.`; }
    if ((touch || isFull()) && !(D().MP.on && D().MP.g === 'sumo')) t2 += (touch ? ' Tap' : ' Click') + (G.state === 'done' ? ' the ring to play again.' : ' the ring to start.');
    ctx.fillStyle = 'rgba(6,5,4,.55)'; ctx.fillRect(0, cy - 56 * S, W, 116 * S);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const f = Math.min(40 * S, W / (t1.length * .62 + 1));
    ctx.font = `400 ${f}px "Russo One",Impact,sans-serif`; ctx.lineWidth = f * .18; ctx.strokeStyle = '#0b0805'; ctx.lineJoin = 'round'; ctx.strokeText(t1, W / 2, cy - 14 * S); ctx.fillStyle = col; ctx.fillText(t1, W / 2, cy - 14 * S);
    const fs = Math.max(11 * L.dpr, 14 * S); ctx.font = `500 ${fs}px Rubik,sans-serif`; ctx.fillStyle = 'rgba(255,248,230,.88)';
    const lines = [], words = t2.split(' '); let ln = '';
    for (const wd of words) { const tt = ln ? ln + ' ' + wd : wd; if (ctx.measureText(tt).width > W - 28 * L.dpr && ln) { lines.push(ln); ln = wd; } else ln = tt; }
    lines.push(ln); lines.slice(0, 3).forEach((l, k) => ctx.fillText(l, W / 2, cy + 22 * S + (k - (Math.min(3, lines.length) - 1) / 2) * fs * 1.3));
  }
  function drawCtl() {
    if (!L.btn) return;
    const dpr = L.dpr, w = G.w[me()];
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, L.H - L.cs, L.W, L.cs);
    // stick
    const bx = joy ? joy.ax : 76 * dpr, by = joy ? joy.ay : L.ctlY, R = 58 * dpr;
    ctx.globalAlpha = joy ? .9 : .5;
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    let kx = bx, ky = by; if (joy) { const dx = joy.x - joy.ax, dy = joy.y - joy.ay, l = Math.hypot(dx, dy), m = Math.min(l, R); if (l) { kx = bx + dx / l * m; ky = by + dy / l * m; } }
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(kx, ky, 22 * dpr, 0, Math.PI * 2); ctx.fill();
    if (!joy) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `500 ${11 * dpr}px Rubik,sans-serif`; ctx.textAlign = 'center'; ctx.fillText('drag to move', bx, by + R + 2 * dpr > L.H ? by - R - 8 * dpr : by + 34 * dpr); }
    ctx.globalAlpha = 1;
    for (const b of L.btn) {
      const cd = !w ? 0 : b.k === 'c' ? w.cd / CH_CD : w.dcd / DG_CD, ready = cd <= 0 && G.state === 'play', fl = L.flash[b.k] > 0;
      ctx.fillStyle = b.k === 'c' ? (ready ? '#ffd84d' : '#6b5a24') : (ready ? '#29d3ff' : '#22566a');
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (fl ? .92 : 1), 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#0b0805'; ctx.stroke();
      if (cd > 0) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd)); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#1a1206'; ctx.font = `400 ${b.r * .32}px "Russo One",Impact,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.t, b.x, b.y + 1);
    }
  }

  function draw(t, dt) {
    for (const k in L.flash) L.flash[k] = Math.max(0, L.flash[k] - dt);
    ctx.save();
    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); const m = G.shake * 18 * L.S; ctx.translate((Math.random() - .5) * m, (Math.random() - .5) * m); }
    drawBg(t); drawRing(t);
    if (!G.w.length) G.w = [mk(-88, 0), mk(88, Math.PI)];
    for (const w of G.w) { if (w.dg > 0) { w.tr.unshift({ x: w.x, y: w.y, t }); } w.tr = w.tr.filter(g => g.t > t - .15).slice(0, 5); }
    const order = G.w.map((w, i) => i).sort((a, b) => (G.w[a].y - G.w[b].y) * (flip() ? -1 : 1));
    for (const i of order) drawW(G.w[i], i, t);
    drawFx(dt);
    ctx.restore();
    drawHud(t); drawCtl();
  }

  /* ---------- friend matches ---------- */
  function pack() {
    return {
      w: G.w.map(w => [r1(w.x), r1(w.y), r1(w.vx), r1(w.vy), r2(w.fa), (w.ch > 0 ? 1 : 0) | (w.dg > 0 ? 2 : 0) | (w.st > 0 ? 4 : 0), r2(w.cd), r2(w.dcd), r2(w.out)]),
      rr: r1(G.rr), sc: G.sc, ph: G.ph, pt: r2(G.pt), b: G.banT > 0 ? G.ban : '', bk: G.banK, bt: r2(G.banT), h: G.hits, hx: r1(G.hx), hy: r1(G.hy), hk: G.hk, rd: G.rd, lo: G.lo
    };
  }
  function pub() { const MP = D().MP; if (MP.room) MP.room.presence({ sm: { s: pack() } }).catch(() => {}); }
  function mpBegin(host, nm) {
    G.host = !!host; G.opp = String(nm || 'Friend').slice(0, 16); G.bet = D().MP.bet;
    Object.assign(NET, { mx: 0, my: 0, c: 0, d: 0, pc: 0, pd: 0, got: 0 }); IN.c = IN.d = 0;
    begin('mp');
    D().say(`Match on vs ${G.opp}! First to win ${WINS} rounds takes ${D().fmt(G.bet * 2)} chips.`, 'w');
  }
  function mpTick(o) {
    const d = D(), MP = d.MP; if (G.vs !== 'mp' || !MP.room) return;
    const s = o && o.sm;
    if (G.host) {
      if (s && Array.isArray(s.i) && s.i.length === 2 && s.i.every(okN)) { let [x, y] = s.i; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } NET.mx = x; NET.my = y; }
      if (s && Number.isInteger(s.c) && s.c > NET.c) { NET.c = s.c; NET.pc = 1; }
      if (s && Number.isInteger(s.d) && s.d > NET.d) { NET.d = s.d; NET.pd = 1; }
      pub(); return;
    }
    const v = myVec(); MP.room.presence({ sm: { i: [r2(v[0]), r2(v[1])], c: IN.c, d: IN.d } }).catch(() => {});
    const q = s && s.s; if (!q || !Array.isArray(q.w) || q.w.length !== 2) return;
    if (!q.w.every(a => Array.isArray(a) && a.length >= 9 && a.every(okN) && Math.abs(a[0]) < 2000 && Math.abs(a[1]) < 2000)) return;
    if (!['count', 'fight', 'out', 'end'].includes(q.ph) || !Array.isArray(q.sc) || q.sc.length !== 2 || !q.sc.every(Number.isInteger)) return;
    NET.got = performance.now();
    if (Number.isInteger(q.rd) && q.rd !== G.rd) { // a new round: snap everyone back to the lines
      G.rd = q.rd; G.w = [mk(-88, 0), mk(88, Math.PI)]; G.fx = []; G.lastBeep = 4;
    }
    q.w.forEach((a, i) => {
      const w = G.w[i], fl = a[5] | 0, wasCh = w.ch > 0;
      w.tx = a[0]; w.ty = a[1]; w.tvx = a[2]; w.tvy = a[3]; w.vx = a[2]; w.vy = a[3]; w.fa = a[4];
      w.ch = fl & 1 ? .1 : 0; w.dg = fl & 2 ? .1 : 0; w.st = fl & 4 ? .1 : 0; w.cd = a[6]; w.dcd = a[7];
      if (a[8] > 0 && !w.out) { w.out = a[8]; snd.out(); G.shake = .3; } else if (a[8] > 0) w.out = Math.max(w.out, a[8]); else w.out = 0;
      if (w.ch > 0 && !wasCh) { dust(w.x, w.y, 5, 70); snd.whoosh(); }
    });
    if (okN(q.rr)) G.rr = q.rr;
    if (q.sc[0] !== G.sc[0] || q.sc[1] !== G.sc[1]) { G.sc = [q.sc[0], q.sc[1]]; ui(); }
    if (q.ph === 'count' && G.ph === 'count') { const n = Math.ceil(q.pt / .8); if (n < G.lastBeep && n > 0) { G.lastBeep = n; snd.beep(false); } }
    if (q.ph === 'fight' && G.ph === 'count') snd.beep(true);
    G.ph = q.ph; G.pt = okN(q.pt) ? q.pt : 0;
    if (typeof q.b === 'string' && q.b) { const tx = q.b.slice(0, 40); if (tx !== G.ban || (q.bt > G.banT + .3)) { G.ban = /wins the round/.test(tx) || /win the round/.test(tx) ? (q.lo === 0 ? 'You win the round!' : G.opp + ' wins the round') : tx; G.banK = /round/.test(tx) ? (q.lo === 0 ? 'w' : 'l') : ['go', 'warn'].includes(q.bk) ? q.bk : ''; } G.banT = okN(q.bt) ? q.bt : 0; }
    if (Number.isInteger(q.h) && q.h > G.hits) { G.hits = q.h; if (okN(q.hx) && okN(q.hy)) hitFx(q.hx, q.hy, q.hk === 2 ? 2 : 1); }
    if (q.ph === 'end' && !G.sent && MP.st === 'play') { G.sent = true; d.mpResult(G.sc[1] > G.sc[0] ? 1 : -1, 'sumo'); }
  }
  // the guest eases each wrestler toward where the host says it is, running it forward by the time since the update
  function guestStep(dt) {
    const age = Math.min(.15, (performance.now() - (NET.got || performance.now())) / 1000);
    for (const w of G.w) {
      const px = w.tx + w.tvx * age, py = w.ty + w.tvy * age, k = Math.min(1, 16 * dt);
      if (Math.hypot(px - w.x, py - w.y) > 120) { w.x = px; w.y = py; } else { w.x += (px - w.x) * k; w.y += (py - w.y) * k; }
      if (w.out) w.out += dt;
      w.bob += dt * (Math.hypot(w.vx, w.vy) > 40 ? 14 : 4);
      if (w.ch > 0 && Math.random() < .3) dust(w.x, w.y, 1, 40);
    }
    G.banT -= dt;
  }
  function mpEnd(r, t1, t2) {
    if (G.vs !== 'mp') return;
    G.state = 'done'; G.end = { t1, t2: `${G.sc[me()]}–${G.sc[1 - me()]} in rounds · ` + t2, r };
    if (r > 0) confetti();
    ui();
  }
  function mpAbort() { if (G.vs === 'mp' && G.state === 'play') { G.state = 'idle'; G.vs = 'bot'; ui(); } }

  /* ---------- solo flow ---------- */
  function go() {
    const d = D();
    if (G.state === 'play' || (d.MP.on && d.MP.g === 'sumo')) return;
    d.wake(); const b = d.readBet(); if (!b) return; d.take(b, 'sumo');
    G.bet = b; G.opp = 'CPU'; G.host = true; begin('bot');
    d.tone(440, .12, 'square', .04); setTimeout(() => d.tone(660, .18, 'square', .04), 180);
    d.say(`Push the CPU out of the ring! Win ${WINS} rounds and your bet pays ${LV[G.lv].m}×.`, 'w');
  }
  function forfeit() {
    if (G.state !== 'play') return;
    const d = D();
    if (G.vs === 'mp') { if (d.MP.on && d.MP.st === 'play') d.mpResult(-1, 'quit'); return; }
    const btn = $('smQuit');
    if (!btn.dataset.arm) { btn.dataset.arm = '1'; btn.textContent = 'Tap again to forfeit'; setTimeout(() => { delete btn.dataset.arm; ui(); }, 2500); return; }
    delete btn.dataset.arm;
    G.state = 'done'; d.pay(G.bet, 0, 'sumo');
    G.end = { t1: 'You forfeited', t2: `Lost ${d.fmt(G.bet)} chips`, r: -1 };
    d.addRecent('sumo', '0×', 'l'); d.loseSound(); d.say(`You forfeited. Lost ${d.fmt(G.bet)} chips.`, 'l'); ui();
  }
  function ui() {
    const d = D(); if (!d) return;
    const mp = d.MP.on && d.MP.g === 'sumo', play = G.state === 'play';
    document.querySelectorAll('#smDiff button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.lv)); b.disabled = play || mp; });
    $('smYou').textContent = G.sc[me()]; $('smOpp').textContent = G.sc[1 - me()];
    $('smOppL').textContent = G.vs === 'mp' ? 'Their rounds' : 'CPU rounds';
    const q = $('smQuit'); q.disabled = !play; if (!q.dataset.arm) q.textContent = G.vs === 'mp' && play ? 'Forfeit match' : 'Forfeit';
    if (d.view !== 'sumo') return;
    const g = $('go'); g.className = 'go';
    if (mp) { g.disabled = true; g.textContent = d.MP.st === 'join' ? 'Connecting…' : d.MP.st === 'done' ? 'Match over' : 'Match vs ' + d.MP.oppName; return; }
    if (play) { g.disabled = true; g.textContent = 'Match in progress'; }
    else { g.disabled = false; g.textContent = G.state === 'done' ? 'Play again' : 'Start match'; }
  }
  $('smDiff').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; G.lv = b.dataset.v;
    try { localStorage.setItem('dfc-sumo-lv', G.lv); } catch (_) {}
    if (G.state === 'done') { G.state = 'idle'; G.end = null; G.sc = [0, 0]; }
    ui();
  });
  $('smQuit').addEventListener('click', forfeit);

  /* ---------- screen size: drag the corner grip, or go full screen ---------- */
  const SZ = { w: 0, h: 0 }, wrap = $('smWrap');
  try { const z = JSON.parse(localStorage.getItem('dfc-sumo-size') || 'null'); if (z && z.w > 0 && z.h > 0) Object.assign(SZ, z); } catch (_) {}
  const heroOf = () => wrap.closest('.hero');
  function colLimit(hero) { const cs = getComputedStyle(hero), cols = cs.gridTemplateColumns.split(' ').length, gap = parseFloat(cs.columnGap) || 0; return cols > 1 ? (hero.clientWidth - gap) * 1.65 / 2.65 : hero.clientWidth; }
  function applySize(v) {
    const board = $('board'), hero = heroOf(); if (!board || !hero) return;
    if (!v || !SZ.w) { cv.style.height = ''; cv.style.aspectRatio = ''; cv.style.maxHeight = ''; if (board.dataset.sz === 'sm' || v) { board.style.width = ''; hero.classList.remove('gwide'); delete board.dataset.sz; } return; }
    board.dataset.sz = 'sm'; // the board is shared with other games: only undo a size set here
    hero.classList.remove('gwide'); const lim = colLimit(hero), wide = SZ.w > lim + 4;
    hero.classList.toggle('gwide', wide);
    const w = Math.max(Math.min(360, hero.clientWidth), Math.min(SZ.w, wide ? hero.clientWidth : lim)), h = Math.max(260, Math.min(SZ.h, innerHeight * .92));
    board.style.width = w + 'px'; cv.style.height = h + 'px'; cv.style.aspectRatio = 'auto'; cv.style.maxHeight = 'none';
  }
  (function grip() {
    const g = $('smGrip'); if (!g) return; let st = null;
    g.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); st = { x: e.clientX, y: e.clientY, w: $('board').offsetWidth, h: cv.offsetHeight, id: e.pointerId }; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
    g.addEventListener('pointermove', e => { if (!st || e.pointerId !== st.id) return; SZ.w = st.w + (e.clientX - st.x); SZ.h = st.h + (e.clientY - st.y); applySize(true); });
    const end = e => { if (!st || e.pointerId !== st.id) return; st = null; try { localStorage.setItem('dfc-sumo-size', JSON.stringify(SZ)); } catch (_) {} };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', () => { SZ.w = SZ.h = 0; try { localStorage.removeItem('dfc-sumo-size'); } catch (_) {} applySize(true); });
    g.addEventListener('keydown', e => {
      const d = { ArrowRight: [40, 0], ArrowLeft: [-40, 0], ArrowDown: [0, 30], ArrowUp: [0, -30] }[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); SZ.w = (SZ.w || $('board').offsetWidth) + d[0]; SZ.h = (SZ.h || cv.offsetHeight) + d[1]; applySize(true);
      try { localStorage.setItem('dfc-sumo-size', JSON.stringify(SZ)); } catch (_) {}
    });
  })();
  function fullscreen() {
    const fe = document.fullscreenElement || document.webkitFullscreenElement;
    if (fe || wrap.classList.contains('gfull')) { if (fe) (document.exitFullscreen || document.webkitExitFullscreen).call(document); wrap.classList.remove('gfull'); return; }
    const rq = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
    if (rq) Promise.resolve(rq.call(wrap)).catch(() => wrap.classList.add('gfull')); else wrap.classList.add('gfull');
  }
  $('smFull').addEventListener('click', e => { e.stopPropagation(); fullscreen(); });
  addEventListener('resize', () => { if (on && SZ.w) applySize(true); });

  /* ---------- loop ---------- */
  let raf = 0, last = 0, acc = 0;
  function frame(tm) {
    raf = 0;
    const dt = Math.min(.05, (tm - (last || tm)) / 1000); last = tm;
    if (G.state === 'play') {
      if (G.vs === 'mp' && !G.host) guestStep(dt);
      else { acc += dt; while (acc >= STEP) { sim(STEP); acc -= STEP; } G.banT -= dt; }
    } else { for (const w of G.w) { w.bob += dt * 2; if (w.out) { w.out += dt; w.x += w.vx * dt; w.y += w.vy * dt; w.vx *= .97; w.vy *= .97; } } G.banT -= dt; }
    if (on) { size(); draw(tm / 1000, dt); }
    if (on || G.state === 'play') raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function show(v) { on = v; applySize(v); if (v) { ui(); kick(); } else { joy = null; for (const k in KS) KS[k] = 0; wrap.classList.remove('gfull'); } }
  addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  window.SM = {
    show, go, ui, mpBegin, mpTick, mpEnd, mpAbort,
    get busy() { return G.state === 'play'; },
    _G: G, _AI: AI, _press: press, _KS: KS, _sim: sim, _begin: begin
  };
})();
