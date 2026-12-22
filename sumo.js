/* Sumo: shove the other wrestler out of the ring. First to four rounds, against the CPU or a friend.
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
    easy: { m: 1.1, t: 'Easy', sp: .8, kg: .92, re: .45, ch: .25, dg: .2, aim: .45, edge: .6, cb: 0 },
    mid: { m: 1.3, t: 'Medium', sp: .94, kg: 1.04, re: .28, ch: .44, dg: .38, aim: .25, edge: .67, cb: .55 },
    hard: { m: 1.7, t: 'Hard', sp: 1, kg: 1.05, re: .23, ch: .55, dg: .52, aim: .16, edge: .7, cb: .7 }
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
  // a drum hit and filtered noise (body slaps, crowd roar); quiet if the browser has not unlocked sound yet
  let nb = null;
  function drum(f0, f1, d, v) { const a = D().AC; if (!a) return; try { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * .6); g.gain.setValueAtTime(v * .5, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(a.destination); o.start(); o.stop(t + d); } catch (e) {} }
  function noise(d, f, q, v, rise) {
    const a = D().AC; if (!a) return;
    try {
      if (!nb) { nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const c = nb.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
      const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
      g.gain.setValueAtTime(rise ? .001 : v, t); if (rise) g.gain.exponentialRampToValueAtTime(v, t + rise); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(a.destination); s.start(); s.stop(t + d);
    } catch (e) {}
  }
  const snd = {
    beep: hi => D().tone(hi ? 880 : 520, hi ? .22 : .1, 'square', .04),
    whoosh: () => { D().tone(260, .08, 'triangle', .05); setTimeout(() => D().tone(380, .06, 'triangle', .03), 50); },
    dodge: () => D().tone(720, .06, 'sine', .04),
    slam: big => { noise(.16, 900, .5, .22); drum(big ? 150 : 180, 42, .34, .5); D().tone(big ? 140 : 190, .1, 'square', .035); },
    thud: k => { drum(120, 38, .4, .45 * k); noise(.12, 300, .4, .12 * k); },
    cheer: d => { noise(d, 1100, .35, .075, .25); noise(d * .8, 2100, .5, .035, .4); },
    out: () => { D().tone(330, .12, 'triangle', .06); setTimeout(() => D().tone(220, .16, 'triangle', .06), 120); setTimeout(() => D().tone(140, .3, 'triangle', .06), 260); }
  };

  /* ---------- particles (world units) ---------- */
  function dust(x, y, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (.3 + Math.random() * .7) * (sp || 90); G.fx.push({ k: 'd', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: .45 + Math.random() * .4, s: 5 + Math.random() * 7 }); } }
  function hitFx(x, y, k) {
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 220; G.fx.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: .35 + Math.random() * .25, s: 3 + Math.random() * 3 }); }
    G.fx.push({ k: 't', x, y, t: 0, l: .75, txt: k === 2 ? 'CLASH!' : ['SLAM!', 'BOOM!', 'WHAM!'][Math.floor(Math.random() * 3)] });
    G.fx.push({ k: 'r', x, y, t: 0, l: .4 });
    for (let i = 0; i < 9; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 130; G.fx.push({ k: 'w', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, t: 0, l: .4 + Math.random() * .3, s: 2 + Math.random() * 2.4 }); }
    dust(x, y, 10, 150); G.shake = k === 2 ? .55 : .42; snd.slam(k === 2);
    VW.flash = 1; VW.hype = Math.max(VW.hype, .5); if (G.vs === 'bot' && !RM) VW.stop = k === 2 ? .1 : .075; // a friend match never pauses, so both screens stay in step
    for (const w of G.w) w.sq = 1;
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
    const m = won ? LV[G.lv].m : 0, w = (d.tag(G.lv), d.pay(G.bet, m, 'sumo'));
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
  const L = { dpr: 1, S: 1, CX: 0, CY: 0, W: 0, H: 0, btn: null, flash: { c: 0, d: 0 }, key: '' };
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // things only the picture cares about: camera, crowd noise, freeze frames, flying cushions
  const VW = { z: 1.03, x: 0, y: 0, hype: 0, stop: 0, slow: 0, flash: 0, ph: '', rd: -1, thud: 0, cush: [], motes: [] };
  const INK = '#2a1409';
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(2.2e6 / Math.max(1, r.width * r.height)))); // big screens draw a little softer so the fight stays smooth
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    L.dpr = dpr; L.W = w; L.H = h;
    const cs = touch ? Math.min(132 * dpr, h * .3) : 0, ah = h - cs;
    L.S = Math.min(w / (w < 900 * dpr && touch ? 540 : 600), ah / 500); L.CX = w / 2; L.CY = ah / 2 + 34 * L.S;
    if (touch) {
      const y = h - cs / 2, rC = Math.min(48 * dpr, cs * .38);
      L.btn = [{ k: 'c', x: w - rC - 18 * dpr, y, r: rC, t: 'CHARGE' }, { k: 'd', x: w - rC * 2 - 18 * dpr - rC * .85 - 16 * dpr, y: y + 6 * dpr, r: rC * .78, t: 'DODGE' }];
      L.ctlY = y; L.cs = cs;
    } else { L.btn = null; L.cs = 0; }
    const key = w + 'x' + h + 'x' + cs; if (key !== L.key) { L.key = key; layers(); }
  }
  const P = (x, y) => { const f = flip() ? -1 : 1; return [L.CX + x * f * L.S, L.CY + y * f * YS * L.S]; };
  function path(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const rrect = (x, y, w, h, r) => path(ctx, x, y, w, h, r);
  const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const seeded = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const FONT = '"Russo One",Impact,sans-serif';
  const EDGE = RR0 + 46, DEP = 40;

  /* the parts that never move are painted once per size: hall, spectators (as stamps), platform */
  function layers() {
    const { W, H, S, CX, CY } = L, ah = H - L.cs;
    // hall
    const hall = layer(W, H), a = hall.getContext('2d');
    let g = a.createLinearGradient(0, 0, 0, ah); g.addColorStop(0, '#2b1220'); g.addColorStop(.45, '#38182099'); g.addColorStop(1, '#150a10'); a.fillStyle = '#1a0c12'; a.fillRect(0, 0, W, H); a.fillStyle = g; a.fillRect(0, 0, W, H);
    L.hall = hall;
    // spectators
    const rnd = seeded(41), SH = ['#b8473f', '#d08a3c', '#3f6f8f', '#7a4f8c', '#4d8063', '#c9b48a', '#8c3a56', '#3d4a78', '#c26a4a', '#59708a'], SK = ['#f0c49c', '#d9a077', '#a86f4a', '#7d4f33', '#e7b48c'], HR = ['#1d1411', '#3b2417', '#0f0d10', '#5a3a22', '#8a8078'];
    const u = S * 1.2, sw = 46 * u, sh = 62 * u; L.sw = sw; L.sh = sh; L.fan = [];
    for (let k = 0; k < 20; k++) {
      const sh1 = SH[k % 10], sk = SK[Math.floor(rnd() * 5)], hr = HR[Math.floor(rnd() * 5)], hs = Math.floor(rnd() * 4), set = [];
      for (let pose = 0; pose < 3; pose++) { // 0 sitting, 1 cheering, 2 from behind
        const c = layer(sw, sh), p = c.getContext('2d'); p.scale(u, u); p.translate(23, 34); p.lineCap = 'round';
        const up = pose === 1;
        if (up) { p.strokeStyle = sh1; p.lineWidth = 6; p.beginPath(); p.moveTo(-10, 6); p.lineTo(-15, -12); p.moveTo(10, 6); p.lineTo(15, -14); p.stroke(); p.fillStyle = sk; p.beginPath(); p.arc(-15.5, -16, 3.6, 0, 7); p.arc(15.5, -18, 3.6, 0, 7); p.fill(); }
        p.fillStyle = sh1; path(p, -14, 2, 28, 30, 9); p.fill();
        p.fillStyle = 'rgba(0,0,0,.18)'; path(p, -14, 14, 28, 18, 8); p.fill();
        if (pose !== 2) { p.fillStyle = 'rgba(255,255,255,.28)'; p.beginPath(); p.moveTo(-5, 2); p.lineTo(0, 11); p.lineTo(5, 2); p.fill(); }
        p.fillStyle = sk; p.fillRect(-3.5, -3, 7, 7); p.beginPath(); p.arc(0, -8, 9, 0, 7); p.fill();
        p.fillStyle = hr;
        if (pose === 2) { p.beginPath(); p.arc(0, -9, 9.6, 0, 7); p.fill(); if (hs === 1) { p.beginPath(); p.arc(0, -19, 4.5, 0, 7); p.fill(); } if (hs === 2) { path(p, -9.6, -10, 19.2, 14, 5); p.fill(); } }
        else {
          if (hs === 2) { path(p, -10.5, -13, 5, 16, 2.5); p.fill(); path(p, 5.5, -13, 5, 16, 2.5); p.fill(); }
          p.beginPath(); p.arc(0, -10, 9.6, Math.PI * 1.02, Math.PI * 1.98); p.quadraticCurveTo(0, hs === 3 ? -8 : -14, -9.4, -10); p.fill(); if (hs === 1) { p.beginPath(); p.arc(0, -20, 4.5, 0, 7); p.fill(); }
          p.fillStyle = '#24140e'; p.beginPath(); p.arc(-3.3, -7.5, 1.2, 0, 7); p.arc(3.3, -7.5, 1.2, 0, 7); p.fill();
          if (up) { p.fillStyle = '#5a1f1a'; p.beginPath(); p.ellipse(0, -3, 2.8, 3, 0, 0, 7); p.fill(); } else { p.strokeStyle = '#6b3a2a'; p.lineWidth = 1.2; p.beginPath(); p.arc(0, -4.6, 2.2, .3, Math.PI - .3); p.stroke(); }
        }
        if (up && k % 5 === 0) { p.fillStyle = k % 10 ? '#ff5e9e' : '#c6f42d'; p.beginPath(); p.moveTo(15, -18); p.arc(15, -18, 13, -Math.PI * .95, -Math.PI * .25); p.closePath(); p.fill(); p.strokeStyle = 'rgba(0,0,0,.25)'; p.lineWidth = 1; for (let q = 0; q < 3; q++) { const z = -Math.PI * (.8 - q * .2); p.beginPath(); p.moveTo(15, -18); p.lineTo(15 + Math.cos(z) * 12, -18 + Math.sin(z) * 12); p.stroke(); } }
        set.push(c);
      }
      L.fan.push(set);
    }
    // where they sit: rows filling the hall around the platform
    L.seats = []; const pl = CX - EDGE * S, pr = CX + EDGE * S, pt = CY - EDGE * YS * S, pb = CY + EDGE * YS * S + DEP * S, r2n = seeded(17);
    const dy = 27 * S, dx = 31 * S; let row = 0;
    for (let y = 8 * S; y < ah + 30 * S; y += dy, row++) {
      const n = Math.ceil(W / dx) + 2, off = (row % 2) * dx / 2 + ((W / 2) % dx) - dx;
      for (let i = 0; i < n; i++) {
        const x = off + i * dx + (r2n() - .5) * 6 * S, v = Math.floor(r2n() * 20), b = r2n() * 6, e = r2n(), fl = r2n() * 50;
        if (x > pl - 34 * S && x < pr + 34 * S && y > pt - 30 * S && y < pb + 34 * S) continue;
        if (Math.abs(Math.abs(x - CX) - (EDGE + 150) * S) < 17 * S) continue; // aisles
        const far = Math.hypot((x - CX) / S / 1.25, (y - CY) / S) / 330;
        L.seats.push({ x, y, v, b, e, fl, back: y > pb - 10 * S, s: .86 + .2 * Math.min(1, Math.max(0, y / ah)), far });
      }
    }
    // the dimness over the seats, and the light pooled on the ring
    const dim = layer(W, H), d = dim.getContext('2d');
    g = d.createRadialGradient(CX, CY, 200 * S, CX, CY, Math.max(420 * S, Math.hypot(W, ah) * .56)); g.addColorStop(0, 'rgba(20,8,14,.30)'); g.addColorStop(.45, 'rgba(18,7,13,.62)'); g.addColorStop(1, 'rgba(12,5,9,.9)'); d.fillStyle = g; d.fillRect(0, 0, W, H);
    g = d.createLinearGradient(0, 0, 0, 92 * S); g.addColorStop(0, 'rgba(12,5,9,.75)'); g.addColorStop(1, 'rgba(12,5,9,0)'); d.fillStyle = g; d.fillRect(0, 0, W, 92 * S);
    L.dim = dim;
    // light beams
    const beam = layer(W, H), b = beam.getContext('2d'); b.globalCompositeOperation = 'lighter'; b.filter = `blur(${14 * S}px)`;
    for (const [x0, x1, wd] of [[-250, -90, 150], [250, 90, 150], [0, 0, 210]]) { const q = b.createLinearGradient(0, 0, 0, CY); q.addColorStop(0, 'rgba(255,214,150,.13)'); q.addColorStop(1, 'rgba(255,214,150,0)'); b.fillStyle = q; b.beginPath(); b.moveTo(CX + (x0 - 16) * S, 0); b.lineTo(CX + (x0 + 16) * S, 0); b.lineTo(CX + (x1 + wd) * S, CY + 40 * S); b.lineTo(CX + (x1 - wd) * S, CY + 40 * S); b.fill(); }
    // bake the light in: over the seats, and over the platform only where the platform is
    d.globalCompositeOperation = 'lighter'; d.drawImage(beam, 0, 0);
    platform(); const pc = L.plat.getContext('2d'); pc.globalCompositeOperation = 'source-atop'; pc.drawImage(beam, 0, 0);
    // keep just the platform's own rectangle
    const x0 = Math.max(0, Math.floor(CX - (EDGE + 40) * S)), y0 = Math.max(0, Math.floor(CY - (EDGE * YS + 30) * S)), x1 = Math.min(W, Math.ceil(CX + (EDGE + 40) * S)), y1 = Math.min(H, Math.ceil(CY + (EDGE * YS + DEP + 45) * S));
    const cut = layer(x1 - x0, y1 - y0); cut.getContext('2d').drawImage(L.plat, -x0, -y0); L.plat = cut; L.px = x0; L.py = y0;
    L.stand = layer(W, ah); L.sc = L.stand.getContext('2d', { alpha: false }); L.st = -1;
  }
  function platform() {
    const { W, H, S, CX, CY } = L, lay = layer(W, H), c = lay.getContext('2d'), rnd = seeded(5);
    const top = CY - EDGE * YS * S, bot = CY + EDGE * YS * S, l = CX - EDGE * S, r = CX + EDGE * S, dep = DEP * S;
    // shadow on the hall floor
    c.save(); c.filter = `blur(${10 * S}px)`; c.fillStyle = 'rgba(0,0,0,.6)'; path(c, l - 8 * S, top + 14 * S, r - l + 16 * S, bot - top + dep + 4 * S, 18 * S); c.fill(); c.restore();
    // front wall of packed clay
    let g = c.createLinearGradient(0, bot - 10 * S, 0, bot + dep); g.addColorStop(0, '#8f5d33'); g.addColorStop(1, '#4e2e17'); c.fillStyle = g;
    path(c, l, bot - 30 * S, r - l, dep + 30 * S, 12 * S); c.fill();
    c.save(); c.clip(); for (let i = 0; i < 260; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,220,170,.09)' : 'rgba(30,12,4,.13)'; c.beginPath(); c.ellipse(l + rnd() * (r - l), bot + rnd() * dep, (1 + rnd() * 5) * S, (.8 + rnd() * 1.6) * S, 0, 0, 7); c.fill(); } c.restore();
    // the house banner draped on the front
    const bw = 196 * S, bh = 27 * S, by = bot + 5 * S; c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(CX - bw / 2 + 2 * S, by + 3 * S, bw, bh);
    g = c.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, '#174a34'); g.addColorStop(1, '#0b2b1e'); c.fillStyle = g; c.fillRect(CX - bw / 2, by, bw, bh); c.fillStyle = '#d9b866'; c.fillRect(CX - bw / 2, by, bw, 2 * S); c.fillRect(CX - bw / 2, by + bh - 2 * S, bw, 2 * S);
    c.font = `400 ${11.5 * S}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f3dfa6'; c.fillText('DEAD FRESH CARLTON', CX, by + bh / 2 + .5 * S);
    // top
    g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#a9743f'); g.addColorStop(1, '#c8935a'); c.fillStyle = g; path(c, l, top, r - l, bot - top, 14 * S); c.fill();
    c.save(); c.clip();
    for (let i = 0; i < 900; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,232,190,.12)' : 'rgba(70,34,10,.10)'; c.beginPath(); c.ellipse(l + rnd() * (r - l), top + rnd() * (bot - top), (.6 + rnd() * 2.6) * S, (.5 + rnd() * 1.3) * S, 0, 0, 7); c.fill(); }
    c.restore();
    c.lineWidth = 2 * S; c.strokeStyle = 'rgba(255,226,176,.5)'; c.beginPath(); c.moveTo(l + 12 * S, bot - 1.5 * S); c.lineTo(r - 12 * S, bot - 1.5 * S); c.stroke();
    // sand
    const rx = RR0 * S, ry = rx * YS;
    g = c.createRadialGradient(CX, CY - ry * .25, 10 * S, CX, CY, rx); g.addColorStop(0, '#f6e2b6'); g.addColorStop(.6, '#e8cb95'); g.addColorStop(1, '#cfa468'); c.fillStyle = g; c.beginPath(); c.ellipse(CX, CY, rx, ry, 0, 0, 7); c.fill();
    c.save(); c.clip();
    c.lineCap = 'round'; for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, q = (.15 + rnd() * .82), len = .12 + rnd() * .3; c.strokeStyle = rnd() < .5 ? 'rgba(255,248,220,.22)' : 'rgba(140,88,38,.13)'; c.lineWidth = (.8 + rnd() * 1.4) * S; c.beginPath(); c.ellipse(CX, CY, rx * q, ry * q, 0, a, a + len); c.stroke(); } // broom marks
    for (let i = 0; i < 700; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()); c.fillStyle = rnd() < .5 ? 'rgba(255,255,240,.25)' : 'rgba(120,72,28,.16)'; c.fillRect(CX + Math.cos(a) * rx * q, CY + Math.sin(a) * ry * q, 1.3 * S, 1 * S); }
    c.restore();
    // straw rope: a rounded coil with twisted strands
    const ex = rx + 7 * S, ey = ry + 7 * S * YS;
    c.lineWidth = 17 * S; c.strokeStyle = 'rgba(70,36,12,.45)'; c.beginPath(); c.ellipse(CX, CY + 4 * S, ex, ey, 0, 0, 7); c.stroke();
    c.lineWidth = 14 * S; c.strokeStyle = '#8c6a34'; c.beginPath(); c.ellipse(CX, CY, ex, ey, 0, 0, 7); c.stroke();
    c.lineWidth = 11.5 * S; c.strokeStyle = '#dcbf7c'; c.beginPath(); c.ellipse(CX, CY - .6 * S, ex, ey, 0, 0, 7); c.stroke();
    c.lineWidth = 1.5 * S; c.strokeStyle = 'rgba(116,80,30,.5)';
    for (let k = 0; k < 150; k++) { const a = k / 150 * 6.2832, x = CX + Math.cos(a) * ex, y = CY + Math.sin(a) * ey, t = a + .55, nx = Math.cos(t) * 5.6 * S, ny = Math.sin(t) * 5.6 * S * .8; c.beginPath(); c.moveTo(x - nx, y - ny); c.quadraticCurveTo(x + ny * .3, y - nx * .3, x + nx, y + ny); c.stroke(); }
    c.lineWidth = 3 * S; c.strokeStyle = 'rgba(255,246,208,.55)'; c.beginPath(); c.ellipse(CX, CY - 3 * S, ex, ey, 0, 0, 7); c.stroke();
    // start lines
    c.lineCap = 'round'; for (const sx of [-42, 42]) { c.strokeStyle = 'rgba(110,60,20,.3)'; c.lineWidth = 7 * S; c.beginPath(); c.moveTo(CX + sx * S, CY - 13 * S + S); c.lineTo(CX + sx * S, CY + 14 * S); c.stroke(); c.strokeStyle = '#fffaf0'; c.lineWidth = 4.5 * S; c.beginPath(); c.moveTo(CX + sx * S, CY - 13 * S); c.lineTo(CX + sx * S, CY + 13 * S); c.stroke(); }
    L.plat = lay;
  }

  function lantern(x, y, s, col, t, i) {
    const S = L.S * s, a = Math.sin(t * 1.1 + i * 1.7) * (.05 + VW.hype * .06);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    const gl = ctx.createRadialGradient(0, 22 * S, 4 * S, 0, 22 * S, 46 * S); gl.addColorStop(0, col === 0 ? 'rgba(255,120,60,.42)' : 'rgba(255,214,130,.42)'); gl.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = gl; ctx.fillRect(-46 * S, -24 * S, 92 * S, 92 * S);
    ctx.fillStyle = '#1c0d0a'; rrect(-7 * S, 1 * S, 14 * S, 6 * S, 2 * S); ctx.fill(); rrect(-7 * S, 38 * S, 14 * S, 6 * S, 2 * S); ctx.fill();
    const g = ctx.createRadialGradient(-3 * S, 19 * S, 2 * S, 0, 22 * S, 22 * S); if (col === 0) { g.addColorStop(0, '#ffb27a'); g.addColorStop(.5, '#ee4f33'); g.addColorStop(1, '#a32218'); } else { g.addColorStop(0, '#fffbe6'); g.addColorStop(.55, '#ffe2a0'); g.addColorStop(1, '#d99a48'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 22 * S, 18 * S, 17.5 * S, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(80,20,10,.28)'; ctx.lineWidth = 1.1 * S; for (const k of [-.55, 0, .55]) { ctx.beginPath(); ctx.ellipse(0, 22 * S + k * 17 * S, 18 * S * Math.sqrt(1 - k * k), 3 * S, 0, 0, Math.PI); ctx.stroke(); }
    ctx.restore();
  }
  function drawBg(t) {
    const { W, S, CX } = L, h = VW.hype;
    // the stands repaint about 14 times a second (20 when wild); the fight itself runs at full speed
    if (L.st < 0 || t < L.st || t - L.st > (h > .4 ? .05 : .07)) {
      L.st = t; const c = L.sc;
      c.drawImage(L.hall, 0, 0);
      for (const p of L.seats) {
        const wild = h > .12 + p.e * .75, hop = wild ? Math.abs(Math.sin(t * (7 + p.e * 3) + p.b)) * (3 + 7 * h) * S : Math.sin(t * 1.6 + p.b) * .8 * S;
        const im = L.fan[p.v][p.back && !(wild && p.e < .3) ? 2 : wild ? 1 : 0], w = L.sw * p.s, hh = L.sh * p.s;
        c.drawImage(im, p.x - w / 2, p.y - hh / 2 - hop, w, hh);
      }
      c.drawImage(L.dim, 0, 0);
    }
    ctx.drawImage(L.stand, 0, 0);
    // camera flashes in the stands
    const rate = .05 + h * .35; for (const p of L.seats) { const q = (t * .8 + p.fl) % 50; if (q < rate) { const a = 1 - q / rate; ctx.fillStyle = `rgba(255,255,245,${a * .9})`; ctx.beginPath(); ctx.arc(p.x, p.y - 4 * S, (2 + a * 3) * S, 0, 7); ctx.fill(); ctx.fillStyle = `rgba(255,255,245,${a * .16})`; ctx.beginPath(); ctx.arc(p.x, p.y - 4 * S, 15 * S, 0, 7); ctx.fill(); } }
    // a string of lanterns across the hall
    const n = Math.max(3, Math.min(9, Math.floor(W / (95 * S)) | 1)), sp = W / n, sag = k => 6 * S + 16 * S * Math.sin(Math.PI * ((k + .5) % 1)), y0 = L.H > L.W * 1.6 ? 96 * S : 10 * S;
    ctx.strokeStyle = 'rgba(20,8,6,.9)'; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.moveTo(-5, y0); for (let k = 0; k < n; k++) ctx.quadraticCurveTo(sp * (k + .5), y0 + 26 * S, sp * (k + 1), y0); ctx.stroke();
    for (let k = 0; k < n; k++) lantern(sp * (k + .5), y0 + 13 * S, 1, k % 2, t, k);
  }
  function drawRing(t, dt) {
    const { S, CX, CY } = L, rx = RR0 * S, ry = rx * YS;
    ctx.drawImage(L.plat, L.px, L.py);
    // the closing ring: hot coals creeping in from the rope
    if (G.rr < RR0 - .5) {
      const k = G.rr / RR0, pulse = .5 + Math.sin(t * 7) * .5;
      ctx.beginPath(); ctx.ellipse(CX, CY, rx, ry, 0, 0, 7); ctx.ellipse(CX, CY, rx * k, ry * k, 0, 0, Math.PI * 2, true);
      const g = ctx.createRadialGradient(0, 0, rx * k * .98, 0, 0, rx); g.addColorStop(0, `rgba(255,92,40,${.72 + pulse * .16})`); g.addColorStop(1, 'rgba(120,20,12,.62)');
      ctx.save(); ctx.translate(CX, CY); ctx.scale(1, YS); ctx.fillStyle = g; ctx.fill('evenodd'); ctx.restore();
      ctx.strokeStyle = `rgba(255,70,30,${.3 + pulse * .25})`; ctx.lineWidth = 12 * S; ctx.beginPath(); ctx.ellipse(CX, CY, rx * k, ry * k, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.ellipse(CX, CY, rx * k, ry * k, 0, 0, 7); ctx.stroke();
      if (G.state === 'play' && dt && Math.random() < .5) { const a = Math.random() * 6.28, q = G.rr + Math.random() * (RR0 - G.rr); G.fx.push({ k: 'e', x: Math.cos(a) * q, y: Math.sin(a) * q, t: 0, l: .7 + Math.random() * .6, s: 1.5 + Math.random() * 2 }); }
    }
  }
  // floor markings that tell you something: where you are, whether Charge is ready, where it will go
  function drawMark(t) {
    if (G.state !== 'play' || G.ph === 'end' || G.ph === 'out') return;
    const S = L.S, w = G.w[me()]; if (!w || w.out) return;
    const [x, y] = P(w.x, w.y), rd = w.cd <= 0 && w.st <= 0, k = 1 - Math.min(1, w.cd / CH_CD);
    ctx.lineCap = 'round'; ctx.lineWidth = 5 * S; ctx.strokeStyle = 'rgba(60,40,8,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 47 * S, 47 * YS * S, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = rd ? '#9fd414' : '#f0a92c'; ctx.beginPath(); ctx.ellipse(x, y, 47 * S, 47 * YS * S, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    if (rd && w.dg <= 0 && G.ph === 'fight') {
      const a = w.fa + (flip() ? Math.PI : 0), o = 62 + Math.sin(t * 9) * 3; ctx.save(); ctx.translate(x, y); ctx.scale(1, YS); ctx.rotate(a); ctx.fillStyle = '#c6f42d'; ctx.strokeStyle = '#45600a'; ctx.lineWidth = 2.5 * S; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo((o + 17) * S, 0); ctx.lineTo(o * S, -12 * S); ctx.lineTo((o + 5) * S, 0); ctx.lineTo(o * S, 12 * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // about to go over: the nearest bit of rope lights up
    const lim = G.rr, d = Math.hypot(w.x, w.y); if (G.ph === 'fight' && d > lim * .74) { const a = Math.atan2(w.y, w.x) + (flip() ? Math.PI : 0), q = Math.min(1, (d / lim - .74) / .2), rr = (lim + (lim > RR0 - 1 ? 7 : 0)) * S; ctx.strokeStyle = `rgba(255,58,40,${q * (.6 + Math.sin(t * 18) * .3)})`; ctx.lineWidth = 11 * S; ctx.beginPath(); ctx.ellipse(L.CX, L.CY, rr, rr * YS, 0, a - .32, a + .32); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }

  /* one wrestler, drawn facing right from the feet up, then mirrored */
  function limb(a, b, bend, w, col) { // a rounded two-part limb with an ink outline
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ex = mx - dy / l * bend, ey = my + dx / l * bend;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [lw, c] of [[w + 4, INK], [w, col]]) { ctx.lineWidth = lw; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(ex, ey, b[0], b[1]); ctx.stroke(); }
  }
  function hand(p, c, r) { ctx.fillStyle = c.skin; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], r || 7.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = c.hi; ctx.beginPath(); ctx.arc(p[0] - 1.5, p[1] - 2.5, 3, 0, 7); ctx.fill(); }
  function drawW(w, i, t, dt) {
    const c = COL[i === me() ? 0 : 1], S = L.S; let [sx, sy] = P(w.x, w.y); // you are always the green belt
    const cf = Math.cos(w.fa); if (cf > .25) w.dir = 1; else if (cf < -.25) w.dir = -1;
    const dir = flip() ? -w.dir : w.dir;
    w.face = w.face === undefined ? dir : w.face + (dir - w.face) * Math.min(1, 16 * dt);
    const sp = Math.hypot(w.vx, w.vy), walk = !w.out && w.st <= 0 && w.ch <= 0 && w.dg <= 0 ? Math.min(1, sp / 150) : 0;
    const won = !w.out && (G.ph === 'out' || G.ph === 'end' || G.state === 'done') && G.lo === 1 - i, stun = w.st > 0 && !w.out && !won;
    // the stomp before a bout, then down into a crouch
    let lift = 0, crouch = 0;
    const cnt = G.state === 'play' && G.ph === 'count' ? 2.4 - G.pt : G.state === 'idle' ? (t + i * 1.6) % 3.2 : -1;
    if (cnt >= 0 && cnt < 1) lift = cnt < .55 ? Math.sin(cnt / .55 * Math.PI / 2) : Math.max(0, 1 - ((cnt - .55) / .16) ** 2);
    if (G.state === 'play' && G.ph === 'count' && cnt > 1.3) crouch = Math.min(1, (cnt - 1.3) / .4);
    w.sq = Math.max(0, (w.sq || 0) - dt * 3.2);
    const wob = w.sq > 0 ? Math.sin(w.sq * 18) * w.sq : 0;
    // over the edge: a hop, then down the side of the platform
    let rot = 0, dropY = 0, fell = false;
    if (w.out) {
      const over = Math.abs(w.x) > EDGE - 6 || Math.abs(w.y) > EDGE - 4; fell = over; w.fall = (w.fall || 0) + (over ? dt * 260 : 0);
      const k = Math.min(1, w.out / .5), side = Math.sign(w.vx * (flip() ? -1 : 1)) || dir; w.sd = w.sd || side;
      rot = w.sd * k * 1.42; dropY = Math.min(DEP * .9, w.fall) - Math.sin(k * Math.PI) * 34;
      const lx = (EDGE + 12) * S; sx = Math.max(L.CX - lx, Math.min(L.CX + lx, sx)); // land beside the platform, in view
      if (k >= 1 && !w.land) { w.land = 1; dust(w.x, w.y, 16, 150); G.shake = Math.max(G.shake, .25); snd.thud(1); }
    }
    // shadow
    if (!fell) { ctx.fillStyle = 'rgba(60,28,6,.38)'; ctx.beginPath(); ctx.ellipse(sx, sy + 1 * S, 40 * S, 14 * S, 0, 0, 7); ctx.fill(); }
    // dodge after-images and charge streaks
    if (w.tr.length) { w.tr.forEach((g, n) => { const [gx, gy] = P(g.x, g.y); ctx.globalAlpha = .26 * (1 - n / 6); ctx.fillStyle = c.belt; ctx.beginPath(); ctx.ellipse(gx, gy - 46 * S, 32 * S, 42 * S, 0, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
    if (w.ch > 0) {
      const f = flip() ? -1 : 1, a = Math.atan2(w.vy * YS * f, w.vx * f); ctx.save(); ctx.translate(sx, sy - 46 * S); ctx.rotate(a); ctx.lineCap = 'round';
      for (let k = 0; k < 7; k++) { const yy = (k - 3) * 11 * S, ln = (46 + ((k * 37) % 40)) * S, x0 = -30 * S - ((t * 900 + k * 53) % 30) * S; const g = ctx.createLinearGradient(x0, 0, x0 - ln, 0); g.addColorStop(0, 'rgba(255,252,235,.85)'); g.addColorStop(1, 'rgba(255,252,235,0)'); ctx.strokeStyle = g; ctx.lineWidth = (2 + k % 3) * S; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 - ln, yy); ctx.stroke(); } ctx.restore();
    }
    ctx.save();
    const hop = won ? Math.abs(Math.sin(t * 6)) * 11 : walk ? Math.abs(Math.sin(w.bob)) * 2.4 * walk : 0;
    ctx.translate(sx, sy + dropY * S); ctx.rotate(rot); ctx.translate(0, -hop * S);
    const breathe = Math.sin(t * 2.6 + i * 2) * .012, k = S * 1.12, sxq = 1 + wob * .22 + (won ? Math.sin(t * 12) * .02 : 0) - (w.ch > 0 ? .05 : 0), syq = 1 - wob * .2 + breathe - crouch * .06;
    ctx.scale((Math.abs(w.face) < .3 ? .3 * (Math.sign(w.face) || 1) : w.face) * k * sxq, k * syq);
    const f0 = Math.sign(w.face) || 1, lean = w.out ? 0 : w.ch > 0 ? .34 : stun ? -.24 + Math.sin(t * 34) * .05 : crouch * .3 - lift * .24 + walk * .07 * (cf * f0 > 0 ? 1 : -1);
    const cy0 = crouch * 9 + (w.ch > 0 ? 5 : 0), st = Math.sin(w.bob) * 9 * walk, sl = Math.max(0, Math.cos(w.bob)) * 5 * walk, sr = Math.max(0, -Math.cos(w.bob)) * 5 * walk;
    // legs stay planted while the body leans
    const flail = w.out && w.out < .5 ? Math.sin(t * 30) * 10 : 0;
    const bf = w.ch > 0 ? [-30, -5] : [-17 - st - crouch * 4, -5 - sl + flail], ff = w.ch > 0 ? [14, -5] : [17 + st + crouch * 5 + lift * 20, -5 - sr - lift * 30 - flail];
    const hip = -27 + cy0 * .7;
    limb([-11, hip], bf, 5, 17, c.sh); foot(bf, c, 0); limb([11, hip], ff, -5 - lift * 9, 18, c.skin); foot(ff, c, -lift * .5);
    ctx.translate(0, -24 + cy0); ctx.rotate(lean);
    // where the hands go
    let hb, hf; const sw = Math.sin(w.bob) * 4 * walk;
    if (w.out) { hb = [-34, -58 + flail]; hf = [34, -62 - flail]; }
    else if (won) { hb = [-30, -78 + Math.sin(t * 12) * 5]; hf = [31, -80 - Math.sin(t * 12) * 5]; }
    else if (w.ch > 0) { hb = [44, -20]; hf = [49, -34]; }
    else if (stun) { hb = [-35, -46 + Math.sin(t * 22) * 6]; hf = [33, -54 + Math.cos(t * 22) * 6]; }
    else if (w.dg > 0) { hb = [-30, -20]; hf = [30, -44]; }
    else { const m = Math.max(lift, 0), z = crouch; hb = [27 - m * 48 - z * 6 + sw, -24 + m * 13 + z * 18]; hf = [38 - m * 17 - z * 5 - sw, -28 + m * 14 + z * 26]; }
    limb([-19, -37], hb, hb[0] < 0 ? -7 : 9, 13, c.sh); if (hb[0] < 10) hand(hb, { skin: c.sh, hi: c.skin });
    // body
    const body = () => { ctx.beginPath(); ctx.moveTo(-15, -50); ctx.bezierCurveTo(-31, -46, -37, -24, -34, -7); ctx.bezierCurveTo(-32, 7, -17, 11, 1, 11); ctx.bezierCurveTo(21, 11, 36, 6, 37, -9); ctx.bezierCurveTo(38, -25, 31, -45, 16, -50); ctx.closePath(); };
    let g = ctx.createRadialGradient(-2, -32, 4, 2, -18, 44); g.addColorStop(0, c.hi); g.addColorStop(.5, c.skin); g.addColorStop(1, c.sh);
    body(); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // belt
    ctx.fillStyle = c.belt; ctx.beginPath(); ctx.moveTo(-40, -8); ctx.quadraticCurveTo(4, 3, 42, -9); ctx.lineTo(42, 20); ctx.lineTo(-40, 20); ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = 1.6; for (const q of [4.5, 9]) { ctx.beginPath(); ctx.moveTo(-40, -8 + q); ctx.quadraticCurveTo(4, 3 + q, 42, -9 + q); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-40, -6.4); ctx.quadraticCurveTo(4, 4.6, 42, -7.4); ctx.stroke();
    ctx.restore();
    // chest, belly
    ctx.strokeStyle = c.sh; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -28); ctx.quadraticCurveTo(2, -20, 11, -29); ctx.quadraticCurveTo(20, -21, 28, -30); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, -11, 2, .1, Math.PI - .1); ctx.stroke();
    body(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    // apron strands swing as they move
    const sg = Math.sin(t * 8 + i) * (1 + walk * 3) - (w.ch > 0 ? 7 : 0);
    ctx.lineCap = 'round'; for (let q = 0; q < 5; q++) { const x = 5 + q * 4.6; for (const [lw, col] of [[4.6, INK], [2.6, q % 2 ? c.dark : c.belt]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, 5); ctx.quadraticCurveTo(x + sg * .3, 11, x + sg, 17 - Math.abs(q - 2)); ctx.stroke(); } }
    // head
    const mad = w.ch > 0 || crouch > .5, hx = 9 + (w.ch > 0 ? 4 : 0) + (stun ? -3 : 0), hy = -61 + (w.ch > 0 ? 6 : 0) + breathe * 40;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-lean * .6 + (stun ? Math.sin(t * 16) * .16 : 0));
    ctx.fillStyle = c.sh; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(-3, -21, 9.5, 5.2, -.15, 0, 7); ctx.fillStyle = HAIR; ctx.fill(); ctx.stroke(); // topknot
    ctx.fillStyle = c.belt; ctx.fillRect(-6, -18, 7, 3.6);
    g = ctx.createRadialGradient(4, -5, 2, 0, 1, 21); g.addColorStop(0, c.hi); g.addColorStop(.6, c.skin); g.addColorStop(1, c.sh);
    ctx.beginPath(); ctx.moveTo(-15, -4); ctx.bezierCurveTo(-15, -21, 16, -22, 17, -3); ctx.bezierCurveTo(21, 6, 17, 16, 5, 16); ctx.bezierCurveTo(-9, 17, -19, 9, -15, -4); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.stroke();
    ctx.fillStyle = HAIR; ctx.beginPath(); ctx.moveTo(-15.5, 3); ctx.bezierCurveTo(-20, -24, 14, -25, 17, -6); ctx.quadraticCurveTo(7, -13, -4, -9); ctx.quadraticCurveTo(-9, -5, -10, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.quadraticCurveTo(0, -17.5, 9, -13.5); ctx.stroke();
    ctx.fillStyle = c.skin; ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.ellipse(-9, 3, 3.4, 4.6, 0, 0, 7); ctx.fill(); ctx.stroke(); // ear
    ctx.fillStyle = 'rgba(240,80,70,.34)'; ctx.beginPath(); ctx.ellipse(1, 7, 4, 2.8, 0, 0, 7); ctx.ellipse(15, 6, 2.6, 2.6, 0, 0, 7); ctx.fill();
    if (stun || w.out) { ctx.strokeStyle = INK; ctx.lineWidth = 2; for (const ex of [4, 13]) { ctx.beginPath(); ctx.moveTo(ex - 2.6, -2.6); ctx.lineTo(ex + 2.6, 2.6); ctx.moveTo(ex + 2.6, -2.6); ctx.lineTo(ex - 2.6, 2.6); ctx.stroke(); } ctx.fillStyle = '#6b1a14'; ctx.beginPath(); ctx.ellipse(9, 10, 4, 3.6, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    else if (won) { ctx.strokeStyle = INK; ctx.lineWidth = 2.2; for (const ex of [4, 13]) { ctx.beginPath(); ctx.arc(ex, 1.5, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } ctx.fillStyle = '#7a1c16'; ctx.beginPath(); ctx.moveTo(3, 6); ctx.quadraticCurveTo(9, 5, 15, 6); ctx.quadraticCurveTo(14, 13.5, 9, 13.5); ctx.quadraticCurveTo(4, 13.5, 3, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(5, 6.2, 8, 2.2); }
    else {
      const bl = (t + i * 1.3) % 3.7 < .12; ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.3; for (const ex of [4, 13]) { ctx.beginPath(); ctx.ellipse(ex, 0, 3.1, bl ? .5 : 3.3, 0, 0, 7); ctx.fill(); ctx.stroke(); }
      if (!bl) { ctx.fillStyle = INK; for (const ex of [5.2, 14]) { ctx.beginPath(); ctx.arc(ex, .4, 1.7, 0, 7); ctx.fill(); } }
      ctx.lineWidth = 2.8; ctx.strokeStyle = HAIR; ctx.beginPath(); ctx.moveTo(-.5, -7); ctx.lineTo(7, mad ? -2.8 : -4.6); ctx.moveTo(16.5, -6.4); ctx.lineTo(11, mad ? -2.8 : -4.6); ctx.stroke();
      if (mad) { ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; path(ctx, 4, 7, 11, 5, 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(4.5, 9.5); ctx.lineTo(14.5, 9.5); ctx.moveTo(8, 7); ctx.lineTo(8, 12); ctx.moveTo(11.5, 7); ctx.lineTo(11.5, 12); ctx.lineWidth = 1; ctx.stroke(); }
      else { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(5, 9.6); ctx.quadraticCurveTo(9.5, 7.4, 14, 9.8); ctx.stroke(); }
    }
    ctx.restore();
    // near arm
    if (hb[0] >= 10) hand(hb, { skin: c.sh, hi: c.skin });
    limb([19, -38], hf, w.ch > 0 ? 3 : won || stun || w.out ? 7 : -8, 14, c.skin); hand(hf, c, w.ch > 0 ? 9 : 8);
    ctx.restore();
    // white pop on the one who was hit
    if (stun) { for (let q = 0; q < 4; q++) { const a = t * 6 + q * 1.57; star(sx + Math.cos(a) * 24 * S - dir * 8 * S, sy - 116 * S + Math.sin(a) * 7 * S, 5.5 * S, a); } }
    if (!w.out && G.state !== 'done') tag(sx, sy - (132 + hop) * S, i, c);
  }
  function foot(p, c, r) { ctx.save(); ctx.translate(p[0] + 4, p[1] + 1); ctx.rotate(r); ctx.fillStyle = c.skin; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 11, 5.4, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
  function star(x, y, r, a, col) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); for (let k = 0; k < 10; k++) { const q = k % 2 ? r * .45 : r, z = k * Math.PI / 5; ctx.lineTo(Math.cos(z) * q, Math.sin(z) * q); } ctx.closePath(); ctx.fillStyle = col || '#ffd84d'; ctx.strokeStyle = INK; ctx.lineWidth = r * .25; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.restore(); }
  function tag(x, y, i, c) {
    const S = L.S, nm = i === me() ? 'You' : G.vs === 'mp' ? G.opp : 'CPU', fs = Math.max(9.5 * L.dpr, 11 * S); ctx.font = `400 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(nm).width + fs * 1.3, h = fs * 1.65; ctx.fillStyle = c.belt; ctx.strokeStyle = INK; ctx.lineWidth = 2 * S;
    ctx.beginPath(); ctx.moveTo(x - 5 * S, y + h / 2 - S); ctx.lineTo(x, y + h / 2 + 6 * S); ctx.lineTo(x + 5 * S, y + h / 2 - S); ctx.closePath(); ctx.stroke(); ctx.fill(); rrect(x - tw / 2, y - h / 2, tw, h, h / 2); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#1a0d06'; ctx.fillText(nm, x, y + fs * .06);
  }
  function name(i) { if (i === me()) return 'You'; return G.vs === 'mp' ? G.opp : G.vs === 'bot' && G.state !== 'idle' ? 'CPU · ' + LV[G.lv].t : 'CPU'; }

  function drawFx(dt) {
    const S = L.S;
    G.fx = G.fx.filter(f => (f.t += dt) < f.l);
    for (const f of G.fx) {
      const k = f.t / f.l, [x, y] = P(f.x, f.y);
      if (f.k === 'd') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .92; f.vy *= .92; const r = f.s * S * (1.1 + k * 1.6); ctx.fillStyle = `rgba(244,222,180,${.55 * (1 - k) ** 1.4})`; ctx.beginPath(); ctx.arc(x, y - (4 + k * 12) * S, r, 0, 7); ctx.fill(); }
      else if (f.k === 's') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .95; f.vy *= .95; ctx.globalAlpha = 1 - k * k; star(x, y - (44 - k * k * 26) * S, f.s * 1.5 * S, f.t * 14 + f.s, k < .3 ? '#fff6c8' : '#ffc93d'); ctx.globalAlpha = 1; }
      else if (f.k === 'w') { f.x += f.vx * dt; f.y += f.vy * dt; ctx.fillStyle = `rgba(190,232,255,${1 - k})`; ctx.beginPath(); ctx.arc(x, y - (60 + Math.sin(k * 3) * 26 - k * 30) * S, f.s * S, 0, 7); ctx.fill(); }
      else if (f.k === 'e') { ctx.fillStyle = `rgba(255,${150 + 80 * (1 - k) | 0},70,${1 - k})`; ctx.beginPath(); ctx.arc(x + Math.sin(f.t * 6 + f.s) * 4 * S, y - k * 46 * S, f.s * S * (1 - k * .5), 0, 7); ctx.fill(); }
      else if (f.k === 'r') {
        ctx.strokeStyle = `rgba(255,248,225,${.9 * (1 - k)})`; ctx.lineWidth = 9 * S * (1 - k); ctx.beginPath(); ctx.ellipse(x, y, (20 + k * 110) * S, (20 + k * 110) * YS * S, 0, 0, 7); ctx.stroke();
        if (k < .45) { ctx.save(); ctx.translate(x, y - 46 * S); ctx.rotate(f.x * .1); const q = (k < .15 ? .5 + k / .15 * .5 : 1 - (k - .15) * .8) * S; for (const [R, col] of [[62, '#ff7a2a'], [48, '#ffd84d'], [30, '#fffdf0']]) { ctx.fillStyle = col; ctx.beginPath(); for (let n = 0; n < 22; n++) { const rr = (n % 2 ? R * .56 : R * (.82 + ((n * 7) % 5) * .07)) * q, z = n * Math.PI / 11; ctx.lineTo(Math.cos(z) * rr, Math.sin(z) * rr); } ctx.closePath(); ctx.fill(); } ctx.restore(); }
      } else if (f.k === 't') {
        const sc = k < .12 ? .4 + k / .12 * .95 : 1.35 - Math.min(1, (k - .12) / .15) * .25;
        ctx.save(); ctx.translate(Math.min(L.W - 90 * S, Math.max(90 * S, x)), Math.max(96 * S, y - 146 * S - k * 26 * S)); ctx.rotate(-.13); ctx.scale(sc, sc); ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
        ctx.font = `400 ${36 * S}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = 12 * S; ctx.strokeStyle = INK; ctx.strokeText(f.txt, 0, 2 * S); const g = ctx.createLinearGradient(0, -16 * S, 0, 16 * S); g.addColorStop(0, '#fff3a8'); g.addColorStop(.5, '#ffcf33'); g.addColorStop(1, '#ff8a1f'); ctx.fillStyle = g; ctx.fillText(f.txt, 0, 0); ctx.restore();
      }
    }
    // seat cushions raining in after a match is won
    VW.cush = VW.cush.filter(q => (q.t += dt) < 6);
    for (const q of VW.cush) { if (q.t < 0) continue; const k = Math.min(1, q.t / q.d), x = (q.x0 + (q.x1 - q.x0) * k) * S + L.CX, y = (q.y0 + (q.y1 - q.y0) * k) * S + L.CY - Math.sin(k * Math.PI) * q.h * S; ctx.save(); ctx.globalAlpha = q.t > 5 ? 6 - q.t : 1; ctx.translate(x, y); ctx.rotate(q.a + (k < 1 ? q.t * q.w : q.d * q.w)); ctx.scale(1, k < 1 ? .55 + Math.abs(Math.sin(q.t * 5)) * .45 : .55); ctx.fillStyle = q.c; ctx.strokeStyle = INK; ctx.lineWidth = 2 * S; rrect(-13 * S, -13 * S, 26 * S, 26 * S, 6 * S); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5 * S; rrect(-9 * S, -9 * S, 18 * S, 18 * S, 4 * S); ctx.stroke(); ctx.restore(); }
  }

  function plate(i, right) {
    const { W, S } = L, d = L.dpr, u = Math.max(S, .62 * d), x0 = 10 * u, y0 = 10 * u, fs = 13.5 * u, h = 47 * u, c = COL[right ? 1 : 0], n = G.sc[i];
    ctx.font = `400 ${fs}px ${FONT}`; let nm = name(i); const mx = W * .34; while (nm.length > 3 && ctx.measureText(nm).width > mx - 24 * u) nm = nm.slice(0, -2) + '…';
    const w = Math.max(ctx.measureText(nm).width + 26 * u, WINS * 19 * u + 20 * u), x = right ? W - x0 - w : x0;
    ctx.fillStyle = 'rgba(18,8,12,.86)'; rrect(x, y0, w, h, 11 * u); ctx.fill(); ctx.strokeStyle = c.belt; ctx.lineWidth = 2 * u; ctx.stroke();
    ctx.fillStyle = c.belt; ctx.textAlign = right ? 'right' : 'left'; ctx.textBaseline = 'middle'; ctx.fillText(nm, right ? x + w - 12 * u : x + 12 * u, y0 + 15 * u);
    for (let k = 0; k < WINS; k++) { const px = right ? x + w - (18 + k * 19) * u : x + (18 + k * 19) * u, py = y0 + 33 * u; ctx.beginPath(); ctx.arc(px, py, 6.4 * u, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(); if (k < n) star(px, py, 8 * u, -Math.PI / 2, c.belt); }
  }
  function drawHud(t) {
    const { W, S } = L, u = Math.max(S, .62 * L.dpr), mi = me();
    plate(mi, false); plate(1 - mi, true);
    if (G.state === 'play' && G.rd) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${13 * u}px ${FONT}`; const tx = 'ROUND ' + G.rd, w = ctx.measureText(tx).width + 22 * u; ctx.fillStyle = 'rgba(18,8,12,.86)'; rrect(W / 2 - w / 2, 10 * u, w, 25 * u, 12.5 * u); ctx.fill(); ctx.fillStyle = '#ffe2a0'; ctx.fillText(tx, W / 2, 23 * u); }
    // centre banner: countdown, PUSH!, round result
    let txt = '', k = '', big = 1, sub = '';
    if (G.state === 'play' && G.ph === 'count') { const n = Math.ceil(G.pt / .8); txt = n > 0 ? String(n) : ''; k = 'n'; big = 2; const a = G.sc[mi] === WINS - 1, b = G.sc[1 - mi] === WINS - 1; sub = a && b ? 'Final round!' : a ? 'Match point: you' : b ? 'Match point: ' + (G.vs === 'mp' ? G.opp : 'CPU') : ''; }
    else if (G.banT > 0 && G.ban) { txt = G.ban; k = G.banK; big = G.banK === 'go' ? 2 : 1.15; }
    if (txt) {
      const ph = G.ph === 'count' ? 1 - ((G.pt % .8) / .8) : k === 'go' ? 1 - G.banT / .8 : k === 'warn' ? 1 - G.banT / 1.3 : 1 - G.banT / 1.9, q = Math.max(0, ph) * 7, sc = q < 1 ? 1.7 - .7 * q : 1 + Math.max(0, .06 - (q - 1) * .03);
      ctx.save(); ctx.translate(W / 2, (L.H - L.cs) * (k === 'w' || k === 'l' || k === 'warn' ? .83 : .33)); ctx.rotate(k === 'go' ? -.05 : 0); ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, .2 + q);
      const f = Math.min(36 * S * big, W / (txt.length * .62 + 1)); ctx.font = `400 ${f}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = f * .3; ctx.strokeStyle = INK; ctx.strokeText(txt, 0, f * .05);
      const g = ctx.createLinearGradient(0, -f * .4, 0, f * .4), cc = k === 'w' ? ['#f1ffb0', '#a8d911'] : k === 'l' ? ['#ffc2b0', '#f2543f'] : k === 'warn' ? ['#ffe0a0', '#ff6a2a'] : ['#fffdf2', '#ffd166']; g.addColorStop(0, cc[0]); g.addColorStop(1, cc[1]); ctx.fillStyle = g; ctx.fillText(txt, 0, 0);
      ctx.restore();
      if (sub) { const fs = 17 * u; ctx.font = `400 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; const y = (L.H - L.cs) * .33 + 58 * S; ctx.lineWidth = fs * .4; ctx.strokeStyle = INK; ctx.strokeText(sub, W / 2, y); ctx.fillStyle = '#ff9a52'; ctx.fillText(sub, W / 2, y); }
    }
    if (G.state !== 'play') overlay(); else if (!touch) keys();
  }
  // desktop: your two moves, with their recharge
  function keys() {
    const { W, H, S } = L, u = Math.max(S, .62 * L.dpr), w = G.w[me()]; if (!w) return;
    const h = 30 * u, y = H - h - 9 * u; ctx.textBaseline = 'middle'; let x = 10 * u;
    for (const [key, lb, cd, col] of [['Space', 'Charge', w.cd / CH_CD, '#ffd84d'], ['Shift', 'Dodge', w.dcd / DG_CD, '#5fdcff']]) {
      ctx.font = `400 ${11.5 * u}px ${FONT}`; const kw = ctx.measureText(key).width + 14 * u, lw = ctx.measureText(lb).width, bw = kw + lw + 24 * u, on2 = cd <= 0;
      ctx.fillStyle = 'rgba(18,8,12,.86)'; rrect(x, y, bw, h, 9 * u); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = col; ctx.globalAlpha = on2 ? .22 : .13; ctx.fillRect(x, y, bw * (1 - Math.min(1, Math.max(0, cd))), h); ctx.restore();
      ctx.strokeStyle = on2 ? col : 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.8 * u; rrect(x, y, bw, h, 9 * u); ctx.stroke();
      ctx.fillStyle = on2 ? col : 'rgba(255,255,255,.35)'; rrect(x + 6 * u, y + 6 * u, kw, h - 12 * u, 5 * u); ctx.fill(); ctx.textAlign = 'center'; ctx.fillStyle = '#1a0d06'; ctx.fillText(key, x + 6 * u + kw / 2, y + h / 2 + u * .5);
      ctx.textAlign = 'left'; ctx.fillStyle = on2 ? '#fff6e0' : 'rgba(255,246,224,.55)'; ctx.fillText(lb, x + kw + 13 * u, y + h / 2 + u * .5); x += bw + 8 * u;
    }
    if (G.rd === 1) { ctx.textAlign = 'right'; ctx.font = `500 ${12 * u}px Rubik,sans-serif`; ctx.fillStyle = 'rgba(255,246,224,.75)'; ctx.fillText('Move: WASD or arrows', W - 12 * u, y + h / 2); }
  }
  function overlay() {
    const { W, S } = L, ah = L.H - L.cs, u = Math.max(S, .62 * L.dpr), cy = Math.min(ah - 62 * u, L.CY + 106 * S);
    let t1, t2, cc = ['#fffdf2', '#ffd166'];
    if (G.state === 'done' && G.end) { t1 = G.end.t1; t2 = G.end.t2; cc = G.end.r > 0 ? ['#f1ffb0', '#a8d911'] : G.end.r < 0 ? ['#ffc2b0', '#f2543f'] : cc; }
    else { t1 = 'SUMO'; t2 = `Push them out of the ring. First to ${WINS} rounds pays ${LV[G.lv].m}× on ${LV[G.lv].t}.`; }
    if ((touch || isFull()) && !(D().MP.on && D().MP.g === 'sumo')) t2 += (/[.!]$/.test(t2) ? '' : '.') + (touch ? ' Tap' : ' Click') + (G.state === 'done' ? ' the ring to play again.' : ' the ring to start.');
    const g0 = ctx.createLinearGradient(0, cy - 90 * u, 0, ah); g0.addColorStop(0, 'rgba(18,7,12,0)'); g0.addColorStop(.45, 'rgba(18,7,12,.82)'); g0.addColorStop(1, 'rgba(18,7,12,.94)'); ctx.fillStyle = g0; ctx.fillRect(0, cy - 90 * u, W, ah - cy + 90 * u);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const f = Math.min((G.state === 'done' ? 44 : 58) * u, W / (t1.length * .62 + 1));
    ctx.font = `400 ${f}px ${FONT}`; ctx.lineWidth = f * .28; ctx.strokeStyle = INK; ctx.strokeText(t1, W / 2, cy - 18 * u + f * .05); const g = ctx.createLinearGradient(0, cy - 18 * u - f * .4, 0, cy - 18 * u + f * .4); g.addColorStop(0, cc[0]); g.addColorStop(1, cc[1]); ctx.fillStyle = g; ctx.fillText(t1, W / 2, cy - 18 * u);
    const fs = Math.max(11.5 * L.dpr, 14 * S); ctx.font = `500 ${fs}px Rubik,sans-serif`; ctx.fillStyle = '#fff4dc';
    const lines = [], words = t2.split(' '); let ln = '';
    for (const wd of words) { const tt = ln ? ln + ' ' + wd : wd; if (ctx.measureText(tt).width > Math.min(W - 28 * L.dpr, 560 * u) && ln) { lines.push(ln); ln = wd; } else ln = tt; }
    lines.push(ln); lines.slice(0, 3).forEach((l, k) => ctx.fillText(l, W / 2, cy + 20 * u + k * fs * 1.35));
  }
  function drawCtl() {
    if (!L.btn) return;
    const dpr = L.dpr, w = G.w[me()], y0 = L.H - L.cs;
    const g0 = ctx.createLinearGradient(0, y0, 0, L.H); g0.addColorStop(0, '#241019'); g0.addColorStop(1, '#12070c'); ctx.fillStyle = g0; ctx.fillRect(0, y0, L.W, L.cs); ctx.fillStyle = '#d9b866'; ctx.fillRect(0, y0, L.W, 2 * dpr);
    // stick
    const bx = joy ? joy.ax : 70 * dpr, by = joy ? joy.ay : L.ctlY, R = joy ? 58 * dpr : Math.min(52 * dpr, L.cs * .4);
    ctx.fillStyle = 'rgba(255,240,215,.08)'; ctx.strokeStyle = joy ? 'rgba(255,226,160,.8)' : 'rgba(255,226,160,.4)'; ctx.lineWidth = 2.5 * dpr; ctx.beginPath(); ctx.arc(bx, by, R, 0, 7); ctx.fill(); ctx.stroke();
    let kx = bx, ky = by; if (joy) { const dx = joy.x - joy.ax, dy = joy.y - joy.ay, l = Math.hypot(dx, dy), m = Math.min(l, R); if (l) { kx = bx + dx / l * m; ky = by + dy / l * m; } }
    const g = ctx.createRadialGradient(kx - 6 * dpr, ky - 8 * dpr, 2 * dpr, kx, ky, 24 * dpr); g.addColorStop(0, '#fff8e4'); g.addColorStop(1, '#c9a866'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(kx, ky, 23 * dpr, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.stroke();
    if (!joy) { ctx.fillStyle = '#2a1409'; ctx.font = `400 ${10 * dpr}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('MOVE', bx, by); }
    for (const b of L.btn) {
      const cd = !w ? 0 : Math.max(0, b.k === 'c' ? w.cd / CH_CD : w.dcd / DG_CD), ready = cd <= 0, fl = L.flash[b.k] > 0, r = b.r * (fl ? .92 : 1), col = b.k === 'c' ? ['#fff0a0', '#ffb91f', '#a86400'] : ['#c8f6ff', '#2cc4f0', '#0b6b8c'];
      ctx.fillStyle = col[2]; ctx.beginPath(); ctx.arc(b.x, b.y + (fl ? 1 : 5) * dpr, r, 0, 7); ctx.fill();
      const q = ctx.createRadialGradient(b.x - r * .3, b.y - r * .4, r * .1, b.x, b.y, r); q.addColorStop(0, col[0]); q.addColorStop(1, col[1]); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
      if (!ready) { ctx.fillStyle = 'rgba(20,8,12,.62)'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.arc(b.x, b.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd)); ctx.closePath(); ctx.fill(); }
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.stroke();
      ctx.fillStyle = '#1a0d06'; ctx.font = `400 ${b.r * .33}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.t, b.x, b.y + 1);
    }
  }

  // reacts to what the match just did; works the same for solo, host and guest because it only reads the state
  function watch(dt) {
    VW.hype = Math.max(G.state === 'done' ? .45 : G.ph === 'fight' && Math.max(...G.sc) === WINS - 1 ? .22 : 0, VW.hype - dt * .55); VW.flash = Math.max(0, VW.flash - dt * 5);
    if (G.state === 'play' && G.ph === 'count') { const c = 2.4 - G.pt; if (VW.rd !== G.rd) { VW.rd = G.rd; VW.thud = 0; VW.cush = []; } if (c > .72 && !VW.thud) { VW.thud = 1; for (const w of G.w) dust(w.x + 14, w.y, 7, 90); G.shake = Math.max(G.shake, .16); snd.thud(.7); } }
    if (G.state !== 'play') VW.rd = -1;
    if (G.ph !== VW.ph) {
      if (G.ph === 'out') {
        const last = Math.max(...G.sc) >= WINS; VW.hype = 1; snd.cheer(last ? 2.6 : 1.5); if (G.vs === 'bot' && !RM) VW.slow = last ? .55 : .28;
        if (last) for (let k = 0; k < 26; k++) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * 185, s = Math.random() < .5 ? -1 : 1; VW.cush.push({ t: -Math.random() * 1.3 - .3, d: .9 + Math.random() * .5, x0: s * (330 + Math.random() * 160), y0: -140 + Math.random() * 220, x1: Math.cos(a) * q, y1: Math.sin(a) * q * YS, h: 90 + Math.random() * 90, a: Math.random() * 3, w: 4 + Math.random() * 7, c: ['#8c3a8f', '#c23b3b', '#3a5fa8', '#d9a13a'][k % 4] }); }
      }
      VW.ph = G.ph;
    }
  }
  function camera(dt) {
    let z = 1.03, x = 0, y = 0; const [a, b] = G.w;
    if (!RM && G.state === 'play' && a && b) {
      const f = flip() ? -1 : 1, d = Math.hypot(a.x - b.x, a.y - b.y), w = G.ph === 'out' && G.lo >= 0 ? G.w[G.lo] : null;
      if (w && VW.slow > 0) { z = 1.32; x = w.x * f; y = w.y * f * YS - 40; } else if (!w) { z = 1.05 + .1 * Math.max(0, 1 - d / 260); x = (a.x + b.x) / 2 * f; y = (a.y + b.y) / 2 * f * YS - 30; }
    }
    const k = Math.min(1, dt * (VW.slow > 0 ? 12 : 4)); VW.z += (z - VW.z) * k; VW.x += (x - VW.x) * k; VW.y += (y - VW.y) * k;
    const { W, S, CX, CY } = L, ah = L.H - L.cs, q = VW.z, mx = (q - 1) * W / 2, tx = Math.max(-mx, Math.min(mx, -VW.x * S * (q - 1) * 1.2)), ty = Math.max(-(ah - CY) * (q - 1), Math.min(CY * (q - 1), -VW.y * S * (q - 1) * 1.2));
    ctx.translate(CX + tx, CY + ty); ctx.scale(q, q); ctx.translate(-CX, -CY);
  }
  function draw(t, dt) {
    for (const k in L.flash) L.flash[k] = Math.max(0, L.flash[k] - dt);
    if (!G.w.length) G.w = [mk(-88, 0), mk(88, Math.PI)];
    watch(dt); ctx.fillStyle = '#12070c'; ctx.fillRect(0, 0, L.W, L.H);
    ctx.save();
    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); if (!RM) { const m = G.shake * 20 * L.S; ctx.translate((Math.random() - .5) * m, (Math.random() - .5) * m); } }
    camera(dt); drawBg(t);
    const f = flip() ? -1 : 1, behind = i => G.w[i].out && G.w[i].y * f < -(EDGE - 6);
    for (const w of G.w) { if (w.dg > 0) w.tr.unshift({ x: w.x, y: w.y, t }); w.tr = w.tr.filter(g => g.t > t - .15).slice(0, 5); }
    const order = [0, 1].sort((a, b) => (G.w[a].y - G.w[b].y) * f);
    for (const i of order) if (behind(i)) drawW(G.w[i], i, t, dt); // gone off the far side: hidden by the platform
    drawRing(t, dt); drawMark(t);
    for (const i of order) if (!behind(i)) drawW(G.w[i], i, t, dt);
    drawFx(dt);
    ctx.restore();
    if (VW.flash > 0 && !RM) { ctx.fillStyle = `rgba(255,250,230,${VW.flash * .22})`; ctx.fillRect(0, 0, L.W, L.H); }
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
    G.state = 'done'; d.tag(G.lv); d.pay(G.bet, 0, 'sumo');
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
      else { if (VW.stop > 0) VW.stop -= dt; else { let q = dt; if (VW.slow > 0) { VW.slow -= dt; q *= .35; } acc += q; } while (acc >= STEP) { sim(STEP); acc -= STEP; } G.banT -= dt; }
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
    _G: G, _AI: AI, _LV: LV, _press: press, _KS: KS, _sim: sim, _begin: begin
  };
})();
