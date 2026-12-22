/* Golf Cart Derby: bumper carts on a rooftop green. Ram everyone else off the edge; the last cart up there wins.
   Solo is you against three CPU carts, one round. Against a friend it is one on one, first to three rounds.
   The outer rings crack and drop away, and power-ups land on the green. In a friend match the challenger's
   browser runs the roof and the other player sends their steering and button presses. */
(() => {
  const D = () => window.DFC, $ = id => document.getElementById(id);
  const cv = $('cdc'); if (!cv) return;
  const ctx = cv.getContext('2d');

  // CPU skill: speed, decision time (s), how keen to ram, aim error, how far out it lets itself go, how much it hunts you
  const LV = {
    easy: { m: 1.1, t: 'Easy', sp: .74, re: .5, ch: .22, aim: .5, edge: .74, hunt: 0, kg: .8 },
    mid: { m: 1.3, t: 'Medium', sp: .88, re: .32, ch: .42, aim: .27, edge: .68, hunt: 0, kg: .92 },
    hard: { m: 1.55, t: 'Hard', sp: .95, re: .2, ch: .6, aim: .15, edge: .66, hunt: 0, kg: 1 }
  };
  const KO_X = .05, WINS = 3, STEP = 1 / 120, R = 27, YS = .62, ZS = .78, VMAX = 235, RAM_V = 470, RAM_T = .28, RAM_CD = 1.5;
  const RING = [300, 242, 188, 138], CRACK = [15, 28, 41], WARN = 3, SEG = 24;
  const COL = ['#ffce3d', '#e8364f', '#2f8ff0', '#a45cf0'], BOTS = ['Birdie', 'Bogey', 'Mulligan'];
  const PK = { t: { n: 'Turbo', c: '#ffd34d' }, h: { n: 'Heavy', c: '#c9d6e4' }, b: { n: 'Horn', c: '#ff7a5c' } };

  const G = { lv: 'mid', vs: 'bot', state: 'idle', bet: 0, host: true, opp: 'CPU', c: [], ph: 'idle', pt: 0, rt: 0, st: 0, wn: 0, sc: [0, 0], rd: 0, ko: 0, place: 0,
    pk: [], pkT: 0, ev: 0, ex: 0, ey: 0, ek: 0, fx: [], fall: [], shake: 0, ban: '', banT: 0, banK: '', end: null, sent: false, beep: 4 };
  const NET = { mx: 0, my: 0, r: 0, pr: 0, br: 0, got: 0 }, IN = { r: 0, pr: 0 };
  try { const l = localStorage.getItem('dfc-derby-lv'); if (LV[l]) G.lv = l; } catch (e) {}
  const okN = v => typeof v === 'number' && isFinite(v), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const me = () => (G.vs === 'mp' && !G.host ? 1 : 0), rr = () => RING[G.st];
  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const mk = (a, r, i) => ({ i, x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0, vx: 0, vy: 0, vz: 0, fa: wrap(a + Math.PI), pi: 0, ro: 0, spin: 0, ram: 0, cd: 0, sn: 0, tu: 0, hv: 0, out: 0, by: -1, byT: 0, steer: 0, sq: 0, hop: 0, tx: 0, ty: 0, tvx: 0, tvy: 0,
    ai: { t: Math.random() * .3, mx: 0, my: 0, r: 0, br: 0, tg: -1 } });
  const nameOf = i => i === me() ? 'You' : G.vs === 'mp' ? G.opp : BOTS[i - 1] || 'CPU';

  /* ---------- sounds ---------- */
  let nb = null;
  function noise(d, f, q, v) { const a = D().AC; if (!a) return; try { if (!nb) { nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const c = nb.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(a.destination); s.start(); s.stop(t + d); } catch (e) {} }
  const tn = (f, d, w, v, dl) => dl ? setTimeout(() => D().tone(f, d, w, v), dl) : D().tone(f, d, w, v);
  const snd = {
    beep: hi => tn(hi ? 880 : 520, hi ? .25 : .1, 'square', .04), ram: () => { noise(.25, 700, .8, .1); tn(180, .14, 'sawtooth', .03); },
    bump: k => { noise(.1, 420, .7, .1 * k); tn(120, .12, 'triangle', .07 * k); }, slam: () => { noise(.2, 900, .5, .24); tn(90, .25, 'triangle', .12); tn(240, .08, 'square', .03); },
    horn: () => { tn(311, .4, 'sawtooth', .05); tn(392, .4, 'sawtooth', .05); }, pick: () => { tn(660, .08, 'triangle', .06); tn(990, .12, 'triangle', .06, 70); },
    crack: () => { noise(.5, 260, .6, .2); noise(.25, 1400, .6, .08); }, fall: () => { tn(420, .14, 'triangle', .06); tn(280, .18, 'triangle', .06, 120); tn(150, .35, 'triangle', .06, 270); }
  };

  /* ---------- effects (world units) ---------- */
  function puff(x, y, n, v, col) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = (.3 + Math.random() * .7) * v; G.fx.push({ k: 'd', x, y, z: 4, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: 20 + Math.random() * 30, t: 0, l: .4 + Math.random() * .4, s: 5 + Math.random() * 6, c: col || '215,240,205' }); } }
  function boom(x, y, k) { // 1 bump, 2 ram, 3 horn
    if (k === 3) { G.fx.push({ k: 'r', x, y, t: 0, l: .55, s: 210, c: '255,150,110' }, { k: 'r', x, y, t: -.08, l: .55, s: 160, c: '255,220,150' }); snd.horn(); G.shake = Math.max(G.shake, .25); return; }
    if (k === 1) { for (let i = 0; i < 5; i++) spark(x, y, 150); snd.bump(.7); return; }
    for (let i = 0; i < 18; i++) spark(x, y, 330); G.fx.push({ k: 'r', x, y, t: 0, l: .35, s: 85, c: '255,248,220' }, { k: 'b', x, y, t: 0, l: .22 }, { k: 't', x, y, t: 0, l: .8, txt: ['FORE!', 'WHACK!', 'CRUNCH!', 'BONK!'][Math.floor(Math.random() * 4)] });
    puff(x, y, 7, 130); G.shake = Math.max(G.shake, .38); snd.slam(); if (G.vs === 'bot' && !RM) VW.stop = .06;
  }
  function spark(x, y, v) { const a = Math.random() * 6.28, q = v * (.4 + Math.random() * .6); G.fx.push({ k: 's', x, y, z: 20, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: 80 + Math.random() * 180, t: 0, l: .35 + Math.random() * .3 }); }
  function event(x, y, k) { G.ev++; G.ex = x; G.ey = y; G.ek = k; boom(x, y, k); }

  /* ---------- the round ---------- */
  function setStage(n) { // ring n-1 breaks up and drops
    if (n <= G.st) { G.st = n; return; }
    for (let s = G.st; s < n; s++) for (let i = 0; i < SEG; i++) G.fall.push({ s, i, z: 0, v: 0, t: -Math.random() * .45, w: (Math.random() - .5) * 3 });
    G.st = n; snd.crack(); G.shake = Math.max(G.shake, .55);
  }
  function lineup() { const two = G.vs === 'mp', a0 = Math.PI / 2; return (two ? [a0, -a0] : [a0, Math.PI, -a0, 0]).map((a, i) => mk(a, 165, i)); }
  function newRound() {
    G.c = lineup(); Object.assign(G, { ph: 'count', pt: 2.4, rt: 0, st: 0, wn: 0, pk: [], pkT: 3.5, fx: [], fall: [], beep: 4 }); G.rd++;
    IN.pr = NET.pr = 0; if (G.vs === 'bot') for (const c of G.c) if (c.i) { c.sp = LV[G.lv].sp; c.kg = LV[G.lv].kg; }
  }
  function begin(vs) { Object.assign(G, { vs, state: 'play', sc: [0, 0], rd: 0, ko: 0, place: 0, end: null, sent: false, ban: '', banT: 0 }); newRound(); kick(); ui(); }
  function banner(t, s, k) { G.ban = t; G.banT = s; G.banK = k || ''; }

  function drive(c, mx, my, ram, br, dt) {
    if (c.out) { c.out += dt; c.vz -= 900 * dt; c.z += c.vz * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.pi += c.spin * dt; c.ro += c.spin * .6 * dt; return; }
    const m = Math.min(1, Math.hypot(mx, my)), vm = VMAX * (c.sp || 1) * (c.tu > 0 ? 1.3 : 1);
    c.cd = Math.max(0, c.cd - dt * (c.tu > 0 ? 3 : 1)); c.tu = Math.max(0, c.tu - dt); c.hv = Math.max(0, c.hv - dt); c.byT -= dt; if (c.byT <= 0) c.by = -1;
    if (c.sn > 0) { c.sn -= dt; const f = Math.exp(-2.8 * dt); c.vx *= f; c.vy *= f; c.fa = wrap(c.fa + c.spin * dt); }
    else {
      let df = 0;
      if (m > .1) { df = wrap(Math.atan2(my, mx) - c.fa); const tr = (br ? 9 : c.ram > 0 ? 2 : 6.2) * dt; c.fa = wrap(c.fa + Math.max(-tr, Math.min(tr, df))); }
      c.steer += (Math.max(-.6, Math.min(.6, df)) - c.steer) * Math.min(1, 12 * dt);
      if (ram && c.cd <= 0 && c.ram <= 0) { c.ram = RAM_T; c.cd = RAM_CD; const a = m > .1 && Math.abs(df) < 1 ? c.fa + df : c.fa; c.fa = wrap(a); puff(c.x - Math.cos(a) * 24, c.y - Math.sin(a) * 24, 6, 80); snd.ram(); }
      const cs = Math.cos(c.fa), sn = Math.sin(c.fa); let f = c.vx * cs + c.vy * sn, l = -c.vx * sn + c.vy * cs;
      if (c.ram > 0) { c.ram -= dt; f = RAM_V; l *= Math.exp(-9 * dt); if (c.ram <= 0) f *= .5; }
      else if (br) { const k = Math.exp(-7.5 * dt); f *= k; l *= k; }
      else { const tg = m > .1 ? m * vm * Math.max(.2, Math.cos(df)) : 0; f += (tg - f) * Math.min(1, (m > .1 ? 4.2 : 1.8) * dt); l *= Math.exp(-5 * dt); }
      c.vx = cs * f - sn * l; c.vy = sn * f + cs * l;
    }
    c.x += c.vx * dt; c.y += c.vy * dt;
  }
  function collide(a, b) {
    if (a.out || b.out) return; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= R * 2) return; if (d < 1e-3) { dx = 1; dy = 0; d = 1; }
    const nx = dx / d, ny = dy / d, ma = a.hv > 0 ? 2.8 : a.kg || 1, mb = b.hv > 0 ? 2.8 : b.kg || 1, ka = mb / (ma + mb), kb = ma / (ma + mb), ov = R * 2 - d;
    a.x -= nx * ov * ka; a.y -= ny * ov * ka; b.x += nx * ov * kb; b.y += ny * ov * kb;
    const cl = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (cl <= 0) return;
    const ar = a.ram > 0, br = b.ram > 0, j = cl * 1.42;
    a.vx -= j * ka * nx; a.vy -= j * ka * ny; b.vx += j * kb * nx; b.vy += j * kb * ny;
    const hit = (t, s, sx, sy, k) => { const e = 70 * k / (t.hv > 0 ? 2.8 : 1); t.vx += sx * e; t.vy += sy * e; t.sn = t.hv > 0 ? .15 : .42; t.spin = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 5); t.by = s.i; t.byT = 3; t.sq = 1; t.ram = 0; };
    if (ar && !br) hit(b, a, nx, ny, 1); if (br && !ar) hit(a, b, -nx, -ny, 1); if (ar && br) { hit(b, a, nx, ny, .4); hit(a, b, -nx, -ny, .4); }
    if (ar) a.ram = 0; if (br) b.ram = 0;
    if (!ar && !br && cl > 90) { b.by = a.i; a.by = b.i; a.byT = b.byT = 2; a.sq = b.sq = .5; }
    if (ar || br) event((a.x + b.x) / 2, (a.y + b.y) / 2, 2); else if (cl > 90) event((a.x + b.x) / 2, (a.y + b.y) / 2, 1);
  }
  function take(c, p) {
    if (p.k === 't') { c.tu = 4.5; c.cd = 0; } else if (p.k === 'h') c.hv = 6;
    else { for (const o of G.c) if (o !== c && !o.out) { const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1; if (d < 200) { const k = (1.25 - d / 200) * 430 / (o.hv > 0 ? 2.8 : 1); o.vx += dx / d * k; o.vy += dy / d * k; o.sn = .4; o.spin = 6; o.ram = 0; o.by = c.i; o.byT = 3; } } event(c.x, c.y, 3); }
    snd.pick(); G.fx.push({ k: 't', x: c.x, y: c.y, t: 0, l: .9, txt: PK[p.k].n.toUpperCase() + '!', c: PK[p.k].c });
  }

  function think(c, dt) {
    const L = c.i === 0 && G.auto && G.auto.re ? G.auto : LV[G.lv], A = c.ai; A.t -= dt; A.r = 0; if (A.t > 0) return; A.t = L.re * (.7 + Math.random() * .6);
    const safe = G.wn > 0 ? RING[G.st + 1] : rr(), d0 = Math.hypot(c.x, c.y), vo = d0 > 1 ? (c.vx * c.x + c.vy * c.y) / d0 : 0, go = (x, y) => { const l = Math.hypot(x, y) || 1; A.mx = x / l; A.my = y / l; };
    A.br = 0;
    if (d0 + vo * .35 > safe * (L.edge + .12)) { go(-c.x, -c.y); A.br = vo > 120 ? 1 : 0; return; } // too close to the drop: turn back in
    let best = null, bs = 1e9; for (const o of G.c) { if (o === c || o.out) continue; const od = Math.hypot(o.x, o.y), s = Math.hypot(o.x - c.x, o.y - c.y) - od / safe * 70 - (o.i === 0 ? L.hunt : 0) - (o.i === A.tg ? 45 : 0) + Math.random() * 90; if (s < bs) { bs = s; best = o; } }
    let pk = null; for (const p of G.pk) if (Math.hypot(p.x, p.y) < safe * .85 && Math.hypot(p.x - c.x, p.y - c.y) < 130) pk = p;
    if (pk && Math.random() < .7) { go(pk.x - c.x, pk.y - c.y); return; }
    if (!best) { go(-c.x, -c.y); return; }
    A.tg = best.i; const dx = best.x + best.vx * .22 - c.x, dy = best.y + best.vy * .22 - c.y, ds = Math.hypot(dx, dy) || 1, od = Math.hypot(best.x, best.y) || 1;
    if (d0 > od + 20 && ds < 120) { go(-c.x + -c.y * .5, -c.y + c.x * .5); return; } // they have the inside: get back to the middle first
    const e = (Math.random() - .5) * L.aim * 2, a = Math.atan2(dy, dx) + e; A.mx = Math.cos(a); A.my = Math.sin(a);
    const al = Math.abs(wrap(a - c.fa)), ex = Math.hypot(c.x + Math.cos(a) * (ds + 40), c.y + Math.sin(a) * (ds + 40));
    if (c.cd <= 0 && ds < 185 && ds > 40 && al < .45 && (ex < safe * .98 || od > safe * .62) && Math.random() < L.ch) A.r = 1;
  }

  function sim(dt) {
    G.pt -= dt;
    if (G.ph === 'count') { const n = Math.ceil(G.pt / .8); if (n < G.beep && n > 0) { G.beep = n; snd.beep(false); } if (G.pt <= 0) { G.ph = 'fight'; banner('GO!', .8, 'go'); snd.beep(true); } return; }
    const live = G.ph === 'fight';
    if (live) {
      G.rt += dt;
      if (G.st < 3) { const at = CRACK[G.st]; if (G.rt >= at + WARN) { G.wn = 0; setStage(G.st + 1); } else if (G.rt >= at) { if (!G.wn) { banner('Edge is cracking!', 1.6, 'warn'); snd.crack(); } G.wn = Math.max(.01, WARN - (G.rt - at)); } }
      G.pkT -= dt; if (G.pkT <= 0) { G.pkT = 5 + Math.random() * 2.5; if (G.pk.length < 2) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * RING[Math.min(3, G.st + 1)] * .85; G.pk.push({ k: 'thb'[Math.floor(Math.random() * 3)], x: Math.cos(a) * r, y: Math.sin(a) * r, t: 0 }); } }
      for (const p of G.pk) p.t += dt; G.pk = G.pk.filter(p => { if (Math.hypot(p.x, p.y) > rr()) return false; for (const c of G.c) if (!c.out && Math.hypot(c.x - p.x, c.y - p.y) < R + 14) { take(c, p); return false; } return true; });
    }
    G.c.forEach((c, i) => {
      let m = [0, 0], r = 0, b = 0;
      if (live || G.ph === 'out') {
        if (i === 0 && !G.auto) { m = myVec(); r = IN.pr; b = KS.br; } else if (G.vs === 'mp') { m = [NET.mx, NET.my]; r = NET.pr; b = NET.br; } else if (!c.out) { think(c, dt); m = [c.ai.mx, c.ai.my]; r = c.ai.r; b = c.ai.br; }
        if (!live && G.vs === 'mp') { m = [0, 0]; r = 0; b = 1; }
      }
      drive(c, m[0], m[1], r, b, dt);
    });
    IN.pr = 0; NET.pr = 0;
    for (let i = 0; i < G.c.length; i++) for (let j = i + 1; j < G.c.length; j++) collide(G.c[i], G.c[j]);
    if (live) {
      const off = G.c.filter(c => !c.out && Math.hypot(c.x, c.y) > rr() + 5).sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y));
      for (const c of off) {
        const up = G.c.filter(o => !o.out).length; if (up <= 1) break;
        c.out = .001; c.vz = 60; c.spin = (Math.random() < .5 ? -1 : 1) * (2.5 + Math.random() * 2.5); c.ram = c.sn = 0; snd.fall(); G.shake = Math.max(G.shake, .2);
        if (G.vs === 'bot') { if (c.i === 0) G.place = up; else if (c.by === 0) { G.ko++; banner('You knocked out ' + nameOf(c.i) + '!', 1.5, 'w'); } else if (c.by > 0) banner(nameOf(c.by) + ' knocked out ' + nameOf(c.i), 1.3, ''); else banner(nameOf(c.i) + ' drove off the roof', 1.3, ''); ui(); }
      }
      const left = G.c.filter(o => !o.out);
      if (left.length <= 1 || (G.vs === 'bot' && G.c[0].out && !G.auto)) {
        G.ph = 'out'; G.pt = 1.7;
        if (G.vs === 'mp') { const w = left[0].i; G.sc[w]++; banner(w === me() ? 'You win the round!' : G.opp + ' wins the round', 1.7, w === me() ? 'w' : 'l'); ui(); }
        else if (G.c[0].out) banner(G.place === 2 ? 'So close!' : 'Off the roof!', 1.7, 'l'); else { G.place = 1; banner('Last cart standing!', 1.7, 'w'); }
      }
    } else if (G.ph === 'out' && G.pt <= 0) { if (G.vs === 'mp' && Math.max(...G.sc) < WINS) newRound(); else finish(); }
  }
  const nth = n => n + (['', 'st', 'nd', 'rd'][n] || 'th');
  const koX = () => G.lv === 'hard' ? 0 : KO_X; // Hard pays a flat rate
  function winX() { return Math.round((LV[G.lv].m + G.ko * koX()) * 100) / 100; }
  function finish() {
    const d = D(); G.ph = 'end'; G.pt = 0;
    if (G.vs === 'mp') { if (G.host) pub(); if (!G.sent) { G.sent = true; d.mpResult(G.sc[me()] > G.sc[1 - me()] ? 1 : -1, 'derby'); } return; }
    G.state = 'done'; const won = G.place === 1, m = won ? winX() : 0, w = (d.tag(G.lv), d.pay(G.bet, m, 'derby'));
    const t1 = won ? 'Last cart standing!' : `You finished ${nth(G.place)}`, kos = G.ko ? ` · ${G.ko} knockout${G.ko > 1 ? 's' : ''}` : '', t2 = (won ? `${m}× paid ${d.fmt(w)} chips` : `Lost ${d.fmt(G.bet)} chips`) + kos;
    G.end = { t1, t2, r: won ? 1 : -1 }; d.addRecent('derby', won ? m + '×' : nth(G.place), won ? 'w' : 'l');
    if (won) { d.winSound(); confetti(); } else d.loseSound(); d.say(t1.replace(/!?$/, won ? '!' : '.') + ' ' + t2 + '.', won ? 'w' : 'l'); ui();
  }
  function confetti() { const r = cv.getBoundingClientRect(); D().burst(r.left + r.width / 2, r.top + r.height * .4, 80, ['#ffd34d', '#3dffa2', '#fff3c4', '#ffffff'], 'confetti', 400); }

  /* ---------- input ---------- */
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'dn', s: 'dn', S: 'dn', Shift: 'br' }, KS = {};
  let joy = null, on = false;
  function myVec() {
    let x = 0, y = 0; if (joy) { const dx = joy.x - joy.ax, dy = joy.y - joy.ay, l = Math.hypot(dx, dy); if (l > 12) { const k = Math.min(1, l / joy.R); x = dx / l * k; y = dy / l * k; } }
    else { if (KS.l) x--; if (KS.r) x++; if (KS.u) y--; if (KS.dn) y++; const l = Math.hypot(x, y); if (l) { x /= l; y /= l; } } return [x, y];
  }
  function ramKey() { if (G.state !== 'play') return; D().wake && D().wake(); IN.r++; IN.pr = 1; }
  const mpOn = () => D().MP.on && D().MP.g === 'derby';
  addEventListener('keydown', e => { if (!on || G.state !== 'play') return; const t = document.activeElement; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return; if (KEY[e.key]) { KS[KEY[e.key]] = 1; e.preventDefault(); return; } if (e.key === ' ') { e.preventDefault(); if (!e.repeat) ramKey(); } });
  addEventListener('keyup', e => { if (KEY[e.key]) KS[KEY[e.key]] = 0; });
  addEventListener('blur', () => { for (const k in KS) KS[k] = 0; joy = null; });
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement || $('cdWrap').classList.contains('gfull'));
  const loc = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', e => { // drag to steer; a second finger (or a tap while dragging) rams
    if (G.state !== 'play') { if ((e.pointerType === 'touch' || isFull()) && !mpOn()) { e.preventDefault(); go(); } return; }
    e.preventDefault(); if (joy) { ramKey(); return; } const [x, y] = loc(e); joy = { id: e.pointerId, ax: x, ay: y, x, y, R: 60 * L.dpr }; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  });
  cv.addEventListener('pointermove', e => { if (joy && e.pointerId === joy.id) [joy.x, joy.y] = loc(e); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (joy && e.pointerId === joy.id) joy = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- 3D: everything is flat faces, lit from the upper left and drawn back to front ---------- */
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const shade = (c, b) => { const a = hx(c); return 'rgb(' + a.map(v => Math.round(b <= 1 ? v * b : v + (255 - v) * Math.min(1, b - 1))).join(',') + ')'; };
  const LT = [-.42, .4, .815];
  function rrPoly(x0, x1, y0, y1, r) { const p = []; for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let k = 0; k <= 2; k++) { const t = (a + k / 2) * Math.PI / 2; p.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return p; }
  const circ = (cx, cy, r, n) => Array.from({ length: n }, (_, k) => [cx + Math.cos(k / n * 6.2832) * r, cy + Math.sin(k / n * 6.2832) * r]);
  const BODY = rrPoly(-27, 28, -15, 15, 7), BUMP = rrPoly(-30, 32, -18, 18, 9), HOOD = rrPoly(11, 27, -13, 13, 5), ROOF = rrPoly(-21, 17, -16, 16, 6), SEAT = rrPoly(-13, 3, -12, 12, 3), BACK = rrPoly(-16, -11, -12, 12, 2), WH = circ(0, 0, 7.5, 10), HUB = circ(0, 0, 3.4, 8);
  function cartFaces(o) {
    const s = o.s || 1, cy = Math.cos(o.fa), sy = Math.sin(o.fa), cp = Math.cos(o.pi || 0), sp = Math.sin(o.pi || 0), cr = Math.cos(o.ro || 0), sr = Math.sin(o.ro || 0), sz = (o.sq ? 1 - o.sq * .16 : 1);
    const rot = (x, y, z) => { const y1 = y * cr - z * sr, z1 = y * sr + z * cr, x2 = x * cp + z1 * sp, z2 = -x * sp + z1 * cp; return [x2 * cy - y1 * sy, x2 * sy + y1 * cy, z2]; };
    const pt = (x, y, z) => { const p = rot(x * s, y * s, (z - 14) * s * sz); return [o.x + p[0], o.y + p[1], (o.z || 0) + 14 * s * sz + p[2]]; };
    const scr = p => [p[0], p[1] * YS - p[2] * ZS], dep = p => p[1] * ZS + p[2] * YS;
    const parts = [], add = (g, x, y, z, f) => parts.push({ g, d: dep(pt(x, y, z)), f });
    // a flat outline (a,b) pushed out along c; `m` says which axes those are
    const ext = (poly, c0, c1, col, m, top) => {
      const M = m || ((a, b, c) => [a, b, c]), out = [], n = poly.length, c = poly.reduce((q, v) => [q[0] + v[0] / n, q[1] + v[1] / n], [0, 0]);
      const face = (pts, N, cc) => { const w = rot(...N); if (w[1] * ZS + w[2] * YS <= .001) return; const b = .5 + .62 * Math.max(0, w[0] * LT[0] + w[1] * LT[1] + w[2] * LT[2]); out.push({ p: pts.map(q => scr(pt(...M(...q)))), f: cc[0] === '#' ? shade(cc, b) : cc }); };
      for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; if (nx * ((a[0] + b[0]) / 2 - c[0]) + ny * ((a[1] + b[1]) / 2 - c[1]) < 0) { nx = -nx; ny = -ny; } face([[...a, c0], [...b, c0], [...b, c1], [...a, c1]], M(nx / l, ny / l, 0), col); }
      face(poly.map(q => [...q, c1]), M(0, 0, 1), top || col); face(poly.map(q => [...q, c0]), M(0, 0, -1), col); return out;
    };
    const ball = (x, y, z, r, c) => [{ c: [...scr(pt(x, y, z)), r * s], f: c }];
    const C = o.col, cream = o.hv ? '#aebccb' : '#f7efdc', dark = '#1b2320';
    // wheels
    for (const [x, y] of [[18, 16], [18, -16], [-17, 16], [-17, -16]]) { const st = x > 0 ? o.steer || 0 : 0, cs = Math.cos(st), sn = Math.sin(st), sg = Math.sign(y), m = (a, b, c) => { const u = a, v = c; return [u * cs - v * sn, u * sn + v * cs, b]; }, off = f => (a, b, c) => { const q = m(a, b, c); return f ? [q[0] + x, q[1] + y, q[2] + 7.5] : q; };
      // normals must not be shifted, so shift the outline itself
      const mv = p => p.map(q => [q[0], q[1]]), W = (poly, c0, c1, col) => { const n = poly.length, out = [], P = (a, b, c) => { const q = m(a, b, c); return scr(pt(q[0] + x, q[1] + y, q[2] + 7.5)); }, N = (a, b, c, cc, pts) => { const q = m(a, b, c), w = rot(...q); if (w[1] * ZS + w[2] * YS <= .001) return; out.push({ p: pts, f: shade(cc, .5 + .6 * Math.max(0, w[0] * LT[0] + w[1] * LT[1] + w[2] * LT[2])) }); };
        for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], h = Math.atan2(a[1] + b[1], a[0] + b[0]); N(Math.cos(h), Math.sin(h), 0, col, [P(...a, c0), P(...b, c0), P(...b, c1), P(...a, c1)]); }
        N(0, 0, 1, col, mv(poly).map(q => P(...q, c1))); N(0, 0, -1, col, mv(poly).map(q => P(...q, c0))); return out; };
      const near = dep(pt(x, y, 7)) > dep(pt(0, 0, 7)); add(near ? 2 : 0, x, y, 7, [...W(WH, -3.5, 3.5, dark), ...W(HUB, sg > 0 ? 3 : -4.2, sg > 0 ? 4.2 : -3, '#f0cd7c')]); }
    add(1, 0, 0, 0, [...ext(BUMP, 6, 11, C), ...ext(BODY, 11, 17, cream)]);
    const mid = [];
    const M = (x, y, z, f) => mid.push({ d: dep(pt(x, y, z)), f });
    M(19, 0, 20, [...ext(HOOD, 17, 23, C), ...ext(rrPoly(25, 28.5, -11, -6, 1), 14, 18, '#fff6c8'), ...ext(rrPoly(25, 28.5, 6, 11, 1), 14, 18, '#fff6c8')]);
    M(-5, 0, 20, ext(SEAT, 17, 23, '#7a5230')); M(-14, 0, 28, ext(BACK, 17, 36, '#8a5f38'));
    // the driver
    M(-5, 0, 34, [...ext(circ(-5, 0, 7, 8), 23, 35, C), ...ball(-4, 0, 41, 7.4, '#f0c49c'), ...ext(circ(-4.5, 0, 7.6, 10), 43.5, 48.5, C), ...ext(rrPoly(0, 9, -5.5, 5.5, 3), 43, 44.6, C)]);
    M(-23, 6, 26, [...ext(circ(-22, 6, 5, 8), 17, 37, '#17704b', null, '#0a3322'), ...ext(circ(-22, 6, 5.4, 8), 32, 34, '#f0cd7c')]);
    M(-23, -6, 26, [...ext(circ(-22, -6, 5, 8), 17, 37, '#8f2232', null, '#4a0f18'), ...ext(circ(-22, -6, 5.4, 8), 32, 34, '#f0cd7c')]);
    for (const [x, y] of [[-23, 8], [-21, 4], [-22, -7]]) M(x, y, 40, [...ext(rrPoly(x - .7, x + .7, y - .7, y + .7, .3), 36, 45, '#d6dee2'), ...ext(rrPoly(x - 1.6, x + 3, y - 1.4, y + 1.4, 1), 45, 47.5, '#e9eef0')]);
    for (const [x, y] of [[13.5, 13], [13.5, -13], [-18, 13], [-18, -13]]) M(x, y, 36, ext(rrPoly(x - 1.1, x + 1.1, y - 1.1, y + 1.1, .5), 17, 57, '#e8d9b0'));
    M(14, 0, 38, [{ p: [[14, -12, 24], [14, 12, 24], [14, 12, 50], [14, -12, 50]].map(q => scr(pt(...q))), f: 'rgba(190,235,225,.26)' }]);
    mid.sort((a, b) => a.d - b.d);
    const roof = ext(ROOF, 57, 61, cream, null, C).concat(ext(rrPoly(-16, 12, -11, 11, 4), 61, 62.4, C), [{ p: circ(-2, 0, 5.5, 12).map(q => scr(pt(...q, 62.6))), f: '#fff7e4' }, { p: circ(-2, 0, 3.6, 12).map(q => scr(pt(...q, 62.7))), f: shade(C, .62) }]);
    const up = rot(0, 0, 1)[2] > 0, g = k => parts.filter(p => p.g === k).flatMap(p => p.f), m2 = mid.flatMap(p => p.f);
    return up ? [...g(0), ...g(1), ...g(2), ...m2, ...roof] : [...roof, ...m2, ...g(0), ...g(1), ...g(2)];
  }

  /* ---------- drawing ---------- */
  const ZM = [1, 1.17, 1.36, 1.55]; // the camera moves in as the roof shrinks
  const L = { dpr: 1, S: 1, B: 1, z: 1, CX: 0, CY: 0, W: 0, H: 0, key: '' }, VW = { stop: 0, slow: 0, ph: '' }, RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const FONT = '"Russo One",Impact,sans-serif', UI = 'Rubik,sans-serif';
  const P = (x, y, z) => [L.CX + x * L.S, L.CY + (y * YS - (z || 0) * ZS) * L.S];
  const seeded = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function rr2(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1, Math.max(1, Math.sqrt(2.2e6 / Math.max(1, r.width * r.height)))), w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } L.dpr = dpr; L.W = w; L.H = h; L.B = Math.min(w / 640, h / 432); L.S = L.B * L.z; L.CX = w / 2; L.CY = h * .545;
    const key = w + 'x' + h; if (key !== L.key) { L.key = key; L.disc = {}; sky(); }
  }
  // the city at night, painted once per size
  function sky() {
    const { W, H, B: S } = L, c = L.sky = layer(W, H), a = c.getContext('2d'), rn = seeded(77); let g = a.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#04150f'); g.addColorStop(.35, '#0b3d2b'); g.addColorStop(.62, '#17704f'); g.addColorStop(1, '#06281b'); a.fillStyle = g; a.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { a.fillStyle = `rgba(255,246,214,${.15 + rn() * .6})`; a.beginPath(); a.arc(rn() * W, rn() * H * .34, (.5 + rn()) * S, 0, 7); a.fill(); }
    const mx = W * .82, my = H * .13; g = a.createRadialGradient(mx, my, 0, mx, my, 120 * S); g.addColorStop(0, 'rgba(255,236,180,.55)'); g.addColorStop(1, 'rgba(255,236,180,0)'); a.fillStyle = g; a.fillRect(0, 0, W, H); a.fillStyle = '#fff3cf'; a.beginPath(); a.arc(mx, my, 23 * S, 0, 7); a.fill(); a.fillStyle = 'rgba(214,190,130,.5)'; for (const [x, y, r] of [[-7, -5, 5], [6, 4, 4], [2, -11, 3]]) { a.beginPath(); a.arc(mx + x * S, my + y * S, r * S, 0, 7); a.fill(); }
    for (const [k, base, col, win] of [[0, .3, '#0c4632', .25], [1, .42, '#093626', .5], [2, .6, '#062719', .85]]) {
      for (let x = -20 * S; x < W + 20 * S;) { const w = (34 + rn() * 46) * S, h = (60 + rn() * 120) * S, y = H * base - h + 40 * S; g = a.createLinearGradient(0, y, 0, H); g.addColorStop(0, col); g.addColorStop(1, '#031710'); a.fillStyle = g; a.fillRect(x, y, w, H - y); a.fillStyle = 'rgba(160,255,210,.12)'; a.fillRect(x, y, w, 2 * S); if (rn() < .35) { a.fillStyle = col; a.fillRect(x + w * .46, y - 24 * S, 2.5 * S, 24 * S); a.fillStyle = '#ff6b5a'; a.beginPath(); a.arc(x + w * .46 + 1.2 * S, y - 25 * S, 2.2 * S, 0, 7); a.fill(); }
        const q = (8 + k * 1.5) * S; for (let yy = y + 9 * S; yy < H; yy += q * 1.45) for (let xx = x + 6 * S; xx < x + w - 7 * S; xx += q) if (rn() < .36) { a.fillStyle = `rgba(${rn() < .75 ? '255,214,122' : '150,255,214'},${win * (.35 + rn() * .65)})`; a.fillRect(xx, yy, q * .48, q * .7); } x += w + rn() * 9 * S; }
      g = a.createLinearGradient(0, H * base, 0, H); g.addColorStop(0, 'rgba(30,140,96,0)'); g.addColorStop(1, 'rgba(12,70,48,.55)'); a.fillStyle = g; a.fillRect(0, H * base, W, H);
    }
  }
  const tilePts = (s, i, n) => { const o = [], a0 = i / SEG * 6.2832, a1 = (i + 1) / SEG * 6.2832; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([Math.cos(a) * RING[s], Math.sin(a) * RING[s]]); } for (let k = n; k >= 0; k--) { const a = a0 + (a1 - a0) * k / n; o.push([Math.cos(a) * RING[s + 1], Math.sin(a) * RING[s + 1]]); } return o; };
  const TC = [['#2f9a5f', '#2a8d56'], ['#37a869', '#319b60'], ['#2f9a5f', '#2a8d56']];
  function poly(c, pts, f) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } }
  // the rooftop green at each size, painted once
  function disc(st) {
    if (L.disc[st]) return L.disc[st]; const c = layer(L.W, L.H), a = c.getContext('2d'), S0 = L.S, S = L.S = L.B * ZM[st], r = RING[st], ell = (q, z) => { const [x, y] = P(0, 0, z); a.beginPath(); a.ellipse(x, y, q * S, q * YS * S, 0, 0, 7); };
    // the tower holding it up
    const [tx, ty] = P(0, 0, -16), tw = 118 * S; let g = a.createLinearGradient(tx - tw, 0, tx + tw, 0); g.addColorStop(0, '#04140d'); g.addColorStop(.32, '#1a6b49'); g.addColorStop(.6, '#0d4530'); g.addColorStop(1, '#030f0a'); a.fillStyle = g; a.beginPath(); a.moveTo(tx - tw, ty); a.lineTo(tx - tw * .86, L.H + 5); a.lineTo(tx + tw * .86, L.H + 5); a.lineTo(tx + tw, ty); a.fill();
    const rn = seeded(9); for (let y = ty + 60 * S; y < L.H; y += 17 * S) for (let k = -6; k <= 6; k++) if (rn() < .6) { const q = Math.sin(k / 7 * 1.45); a.fillStyle = `rgba(255,214,122,${.3 + rn() * .6})`; a.fillRect(tx + q * tw * .92 - 3 * S, y, 7 * S * Math.cos(k / 7 * 1.45), 9 * S); }
    // the rim: a thick slab with a gold band
    ell(r + 3, -20); a.fillStyle = '#04120c'; a.fill(); g = a.createLinearGradient(L.CX - r * S, 0, L.CX + r * S, 0); g.addColorStop(0, '#6b4312'); g.addColorStop(.3, '#fff0b8'); g.addColorStop(.55, '#d39a35'); g.addColorStop(1, '#5a3a0c');
    for (let z = -17; z <= -6; z += 1) { ell(r + 3, z); a.fillStyle = z < -12 ? '#0b3324' : g; a.fill(); } ell(r + 3, -5); a.fillStyle = '#0f4a33'; a.fill(); for (let z = -4; z < 0; z++) { ell(r + 1, z); a.fillStyle = '#17633f'; a.fill(); }
    a.save(); ell(r + .5, 0); a.clip(); for (let s = st; s < 3; s++) for (let i = 0; i < SEG; i++) poly(a, tilePts(s, i, 3).map(p => P(...p)), TC[s][i % 2]);
    ell(RING[3], 0); g = a.createRadialGradient(L.CX, L.CY, 0, L.CX, L.CY, RING[3] * S); g.addColorStop(0, '#46bd79'); g.addColorStop(1, '#36a567'); a.fillStyle = g; a.fill();
    const gr = seeded(5); for (let i = 0; i < 1300; i++) { const an = gr() * 6.283, q = Math.sqrt(gr()) * r, [x, y] = P(Math.cos(an) * q, Math.sin(an) * q); a.strokeStyle = gr() < .5 ? 'rgba(190,255,190,.14)' : 'rgba(0,40,20,.14)'; a.lineWidth = S; a.beginPath(); a.moveTo(x, y); a.lineTo(x + (gr() - .5) * 3 * S, y - 4 * S); a.stroke(); }
    for (let s = st + 1; s <= 3; s++) { ell(RING[s], 0); a.strokeStyle = 'rgba(255,240,190,.34)'; a.lineWidth = 2 * S; a.stroke(); }
    // painted crest in the middle
    a.save(); a.translate(L.CX, L.CY); a.scale(1, YS); a.strokeStyle = 'rgba(255,247,224,.6)'; a.lineWidth = 3 * S; a.beginPath(); a.arc(0, 0, 52 * S, 0, 7); a.stroke(); a.lineWidth = 1.4 * S; a.beginPath(); a.arc(0, 0, 45 * S, 0, 7); a.stroke(); a.fillStyle = 'rgba(255,247,224,.66)'; a.font = `700 ${34 * S}px "Playfair Display",Georgia,serif`; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText('DFC', 0, 2 * S); a.restore();
    g = a.createRadialGradient(L.CX - 90 * S, L.CY - 90 * S, 20 * S, L.CX, L.CY, r * S * 1.1); g.addColorStop(0, 'rgba(255,250,210,.2)'); g.addColorStop(.6, 'rgba(255,250,210,0)'); g.addColorStop(1, 'rgba(0,30,18,.38)'); a.fillStyle = g; a.fillRect(0, 0, L.W, L.H); a.restore();
    c.S = S; L.S = S0; return L.disc[st] = c;
  }
  function faces(c, f, a) { for (const q of f) { if (q.c) { const [x, y, r] = q.c, X = L.CX + x * L.S, Y = L.CY + y * L.S, g = c.createRadialGradient(X - r * .4 * L.S, Y - r * .5 * L.S, 0, X, Y, r * L.S * 1.1); g.addColorStop(0, '#ffe6cc'); g.addColorStop(1, '#c98f66'); c.fillStyle = g; c.beginPath(); c.arc(X, Y, r * L.S, 0, 7); c.fill(); } else { poly(c, q.p.map(p => [L.CX + p[0] * L.S, L.CY + p[1] * L.S]), q.f); c.strokeStyle = q.f; c.lineWidth = .6; if (q.f[0] !== 'r' || q.f[3] !== 'a') c.stroke(); } } }
  function drawCart(c) {
    if (c.z < -900) return; const S = L.S;
    if (!c.out) { const [x, y] = P(c.x + 6, c.y + 5); ctx.save(); ctx.translate(x, y); ctx.scale(1, YS); ctx.rotate(c.fa); ctx.fillStyle = 'rgba(0,28,16,.38)'; rr2(ctx, -34 * S, -20 * S, 68 * S, 40 * S, 12 * S); ctx.fill(); ctx.restore();
      if (c.i === me() && G.state === 'play') { const [a, b] = P(c.x, c.y); ctx.strokeStyle = 'rgba(255,236,150,.9)'; ctx.lineWidth = 2.6 * S; ctx.beginPath(); ctx.ellipse(a, b, 41 * S, 41 * YS * S, 0, 0, 7); ctx.stroke(); }
      if (c.ram > 0 || c.tu > 0) for (let k = 0; k < (c.ram > 0 ? 3 : 1); k++) G.fx.push({ k: 'f', x: c.x - Math.cos(c.fa) * 30, y: c.y - Math.sin(c.fa) * 30, z: 10 + Math.random() * 8, t: 0, l: .28, s: 5 + Math.random() * 5 }); }
    ctx.globalAlpha = c.z < -500 ? Math.max(0, 1 + (c.z + 500) / 400) : 1;
    faces(ctx, cartFaces({ x: c.x, y: c.y, z: c.z, fa: c.fa, pi: c.pi, ro: c.out ? c.ro : -c.steer * .12, steer: c.steer, col: COL[c.i], s: c.hv > 0 ? 1.2 : 1, hv: c.hv > 0, sq: c.sq })); ctx.globalAlpha = 1;
    if (c.sn > 0 && !c.out) { const [x, y] = P(c.x, c.y, 74); for (let k = 0; k < 3; k++) { const a = performance.now() / 180 + k * 2.1; star(x + Math.cos(a) * 17 * S, y + Math.sin(a) * 6 * S, 5 * S, a, '#ffe27a'); } }
  }
  function star(x, y, r, a, f) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const q = k % 2 ? r * .45 : r, z = a + k * Math.PI / 5; ctx.lineTo(x + Math.cos(z) * q, y + Math.sin(z) * q); } ctx.closePath(); ctx.fillStyle = f; ctx.fill(); }
  function tag(c) { if (c.out) return; const S = L.S, [x, y] = P(c.x, c.y, c.hv > 0 ? 98 : 84), fs = Math.max(10 * L.dpr, 12.5 * S), nm = nameOf(c.i), ty = Math.max(fs, y); ctx.font = `700 ${fs}px ${UI}`; const w = ctx.measureText(nm).width + fs * 1.1, h = fs * 1.55; ctx.fillStyle = COL[c.i]; rr2(ctx, x - w / 2, ty - h / 2, w, h, h / 2); ctx.fill(); ctx.fillStyle = c.i === 0 ? '#2a1a02' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nm, x, ty + fs * .05); }
  function pickup(p, t) {
    const S = L.S, z = 24 + Math.sin(t * 3 + p.x) * 5, [x0, y0] = P(p.x, p.y), [x, y] = P(p.x, p.y, z), r = 15 * S * Math.min(1, p.t * 4 + .1), c = PK[p.k].c; ctx.fillStyle = 'rgba(0,30,16,.4)'; ctx.beginPath(); ctx.ellipse(x0, y0, 13 * S, 8 * S, 0, 0, 7); ctx.fill();
    let g = ctx.createRadialGradient(x, y, r * .6, x, y, r * 2.3); g.addColorStop(0, c + 'aa'); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, 7); ctx.fill();
    g = ctx.createRadialGradient(x - r * .35, y - r * .4, 0, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(.35, c); g.addColorStop(1, shade(c, .5)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 15, r / 15); ctx.fillStyle = '#1c1405'; ctx.beginPath(); if (p.k === 't') { ctx.moveTo(2, -10); ctx.lineTo(-6, 2); ctx.lineTo(-1, 2); ctx.lineTo(-2, 10); ctx.lineTo(6, -2); ctx.lineTo(1, -2); } else if (p.k === 'h') { ctx.moveTo(-5, -4); ctx.lineTo(5, -4); ctx.lineTo(9, 8); ctx.lineTo(-9, 8); ctx.closePath(); ctx.moveTo(3.5, -6); ctx.arc(0, -6, 3.5, 0, 7); } else { ctx.moveTo(-8, -3); ctx.lineTo(-3, -3); ctx.lineTo(5, -9); ctx.lineTo(5, 9); ctx.lineTo(-3, 3); ctx.lineTo(-8, 3); } ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawFx(dt) {
    const S = L.S; G.fx = G.fx.filter(f => (f.t += dt) < f.l);
    for (const f of G.fx) { if (f.t < 0) continue; const k = f.t / f.l; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; f.z = Math.max(0, f.z + f.vz * dt); if (f.k === 's') f.vz -= 520 * dt; f.vx *= .96; f.vy *= .96; }
      const [x, y] = P(f.x, f.y, f.z || 0);
      if (f.k === 'd') { ctx.fillStyle = `rgba(${f.c},${.42 * (1 - k)})`; ctx.beginPath(); ctx.arc(x, y, f.s * S * (1 + k * 1.6), 0, 7); ctx.fill(); }
      else if (f.k === 's') { ctx.globalAlpha = 1 - k; star(x, y, 5 * S, f.t * 12, k < .4 ? '#fffbe0' : '#ffc93d'); ctx.globalAlpha = 1; }
      else if (f.k === 'f') { ctx.fillStyle = `rgba(255,${200 - k * 130 | 0},${80 - k * 60 | 0},${.85 * (1 - k)})`; ctx.beginPath(); ctx.arc(x, y, f.s * S * (1 - k * .5), 0, 7); ctx.fill(); }
      else if (f.k === 'r') { ctx.strokeStyle = `rgba(${f.c},${.9 * (1 - k)})`; ctx.lineWidth = 9 * S * (1 - k); ctx.beginPath(); ctx.ellipse(x, y, f.s * S * k, f.s * YS * S * k, 0, 0, 7); ctx.stroke(); }
      else if (f.k === 'b') { ctx.save(); ctx.translate(x, y - 22 * S); ctx.globalAlpha = 1 - k; for (const [q, c] of [[52, '#ff9a3d'], [36, '#ffd84d'], [21, '#fffdf0']]) { ctx.fillStyle = c; ctx.beginPath(); for (let n = 0; n < 18; n++) { const z = n / 18 * 6.283, w = (n % 2 ? q * .55 : q) * S * (.6 + k * .6); ctx.lineTo(Math.cos(z) * w, Math.sin(z) * w); } ctx.fill(); } ctx.restore(); }
      else if (f.k === 't') { const q = k < .15 ? .5 + k / .15 * .7 : 1.2 - Math.min(1, (k - .15) / .15) * .2; big(f.txt, Math.max(90 * S, Math.min(L.W - 90 * S, x)), Math.max(60 * S, y - 92 * S - k * 30 * S), 30 * S * q, f.c ? ['#ffffff', f.c] : ['#fff6cf', '#ffb52e'], k > .7 ? (1 - k) / .3 : 1, -.08); } }
  }
  function big(t, x, y, f, cc, al, rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha = al == null ? 1 : al; ctx.font = `400 ${f}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = f * .24; ctx.strokeStyle = '#052016'; ctx.strokeText(t, 0, f * .04); const g = ctx.createLinearGradient(0, -f * .45, 0, f * .45); g.addColorStop(0, cc[0]); g.addColorStop(1, cc[1]); ctx.fillStyle = g; ctx.fillText(t, 0, 0); ctx.restore(); }
  function hud() {
    const { W, H, B: S } = L, u = Math.max(S, .62 * L.dpr), mi = me(); ctx.textBaseline = 'middle';
    // who is still up, or the round score
    const ord = G.vs === 'mp' ? [mi, 1 - mi] : [0, 1, 2, 3]; let x = 11 * u; for (const i of ord) { const c = G.c[i]; if (!c) continue; ctx.font = `700 ${13 * u}px ${UI}`; const nm = nameOf(i) + (G.vs === 'mp' && G.state !== 'idle' ? '  ' + G.sc[i] : ''), w = ctx.measureText(nm).width + 34 * u, out = c.out > 0; ctx.globalAlpha = out ? .5 : 1; ctx.fillStyle = 'rgba(3,20,13,.86)'; rr2(ctx, x, 10 * u, w, 28 * u, 14 * u); ctx.fill(); ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.arc(x + 14 * u, 24 * u, 6 * u, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(nm, x + 25 * u, 24.6 * u); if (out) { ctx.fillStyle = '#ff9b8a'; ctx.fillRect(x + 24 * u, 23.6 * u, w - 34 * u, 2 * u); } ctx.globalAlpha = 1; x += w + 7 * u; }
    if (G.state !== 'play') { overlay(); return; }
    const c = G.c[mi], h = 32 * u, y = H - h - 10 * u; x = 10 * u;
    for (const [k, l, cd, col] of [['Space', 'Ram', c ? c.cd / RAM_CD : 0, '#ffd34d'], ['Shift', 'Brake', 0, '#7dffc4']]) { ctx.font = `700 ${12.5 * u}px ${UI}`; const kw = ctx.measureText(k).width + 14 * u, w = kw + ctx.measureText(l).width + 25 * u, ok = cd <= 0; ctx.fillStyle = 'rgba(3,20,13,.86)'; rr2(ctx, x, y, w, h, 9 * u); ctx.fill(); ctx.save(); ctx.clip(); ctx.globalAlpha = ok ? .25 : .15; ctx.fillStyle = col; ctx.fillRect(x, y, w * (1 - Math.min(1, cd)), h); ctx.restore(); ctx.fillStyle = ok ? col : '#5d776a'; rr2(ctx, x + 6 * u, y + 6 * u, kw, h - 12 * u, 5 * u); ctx.fill(); ctx.fillStyle = '#10200a'; ctx.textAlign = 'center'; ctx.fillText(k, x + 6 * u + kw / 2, y + h / 2 + u * .5); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(l, x + kw + 14 * u, y + h / 2 + u * .5); x += w + 8 * u; }
    if (c && (c.tu > 0 || c.hv > 0)) { const k = c.tu > 0 ? 't' : 'h', q = c.tu > 0 ? c.tu / 4.5 : c.hv / 6; ctx.fillStyle = 'rgba(3,20,13,.86)'; rr2(ctx, x, y, 112 * u, h, 9 * u); ctx.fill(); ctx.fillStyle = PK[k].c; ctx.fillRect(x + 9 * u, y + h - 9 * u, 94 * u * q, 3.5 * u); ctx.fillText(PK[k].n, x + 10 * u, y + h / 2 - 3 * u); }
    ctx.textAlign = 'right'; ctx.font = `600 ${12.5 * u}px ${UI}`; ctx.fillStyle = 'rgba(255,255,255,.85)'; if (G.ph === 'count' && G.rd === 1) ctx.fillText('Drive with WASD or the arrow keys', W - 48 * u, y + h / 2); else if (G.vs === 'bot' && G.ph === 'fight') ctx.fillText('Win pays ' + winX() + '×', W - 48 * u, y + h / 2);
    if (G.ph === 'count') { const n = Math.ceil(G.pt / .8), q = 1 - G.pt % .8 / .8; if (n > 0) big(String(n), W / 2, H * .3, 84 * S * (1.35 - Math.min(1, q * 4) * .35), ['#fffdf2', '#ffd166']); if (G.vs === 'mp') big('Round ' + G.rd, W / 2, H * .3 + 70 * S, 24 * u, ['#fff', '#8dffd0']); }
    else if (G.banT > 0 && G.ban) { const k = G.banK, f = Math.min((k === 'go' ? 80 : k ? 38 : 25) * S, W / (G.ban.length * .62 + 1)); big(G.ban, W / 2, H * (k === 'go' ? .3 : .2), f, k === 'w' ? ['#eafff5', '#4df0a8'] : k === 'l' ? ['#ffd7cc', '#f2684f'] : k === 'warn' ? ['#ffe9b0', '#ff7a3a'] : ['#fffdf2', '#ffd166'], Math.min(1, G.banT * 4)); }
  }
  function overlay() {
    const { W, H, B: S } = L, u = Math.max(S, .62 * L.dpr), cy = H - 74 * u, E = G.state === 'done' && G.end; const g = ctx.createLinearGradient(0, H - 170 * u, 0, H); g.addColorStop(0, 'rgba(2,16,10,0)'); g.addColorStop(.5, 'rgba(2,16,10,.84)'); g.addColorStop(1, 'rgba(2,16,10,.96)'); ctx.fillStyle = g; ctx.fillRect(0, H - 170 * u, W, 170 * u);
    const t1 = E ? E.t1 : 'GOLF CART DERBY', t2 = E ? E.t2 : `Ram the others off the roof. Last cart standing pays ${LV[G.lv].m}×${koX() ? `, plus ${KO_X}× for every knockout` : ''}.`; big(t1, W / 2, cy, Math.min(44 * u, W / (t1.length * .62 + 1)), !E ? ['#fff6d8', '#f3c65c'] : E.r > 0 ? ['#eafff5', '#4df0a8'] : ['#ffd7cc', '#f2684f']);
    ctx.font = `600 ${Math.max(12 * L.dpr, 14.5 * S)}px ${UI}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(isFull() && !mpOn() ? t2 + ' Click to play.' : t2, W / 2, cy + 38 * u);
  }
  function draw(t, dt) {
    if (!G.c.length) G.c = [[-1.2, 118], [.4, 150], [2.4, 150], [3.6, 170]].map(([a, r], i) => { const c = mk(a, r, i); c.fa += [.5, -.6, .4, .9][i]; return c; });
    ctx.fillStyle = '#04150f'; ctx.fillRect(0, 0, L.W, L.H); ctx.save(); if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt); if (!RM) ctx.translate((Math.random() - .5) * G.shake * 22 * L.S, (Math.random() - .5) * G.shake * 22 * L.S); }
    ctx.drawImage(L.sky, 0, 0);
    for (const c of G.c) c.sq = Math.max(0, c.sq - dt * 4);
    G.fall = G.fall.filter(f => { f.t += dt; if (f.t > 0) { f.v -= 700 * dt; f.z += f.v * dt; } return f.z > -900; });
    const tile = f => { const pts = tilePts(f.s, f.i, 2), k = Math.max(0, 1 + f.z / 800), z = f.z; ctx.globalAlpha = Math.min(1, k * 1.5); poly(ctx, pts.map(p => P(p[0], p[1], z - 14)), '#0b3324'); poly(ctx, pts.map(p => P(p[0], p[1] + f.w * -z * .02, z)), TC[f.s][f.i % 2]); ctx.globalAlpha = 1; }, back = f => Math.sin((f.i + .5) / SEG * 6.2832) < 0;
    const far = c => c.out && c.y < 0 && c.z < 4; for (const f of G.fall) if (back(f)) tile(f); for (const c of G.c) if (far(c)) drawCart(c);
    const dc = disc(G.st), dz = L.S / dc.S; if (Math.abs(dz - 1) < .002) ctx.drawImage(dc, 0, 0); else ctx.drawImage(dc, L.CX - L.CX * dz, L.CY - L.CY * dz, L.W * dz, L.H * dz);
    if (G.wn > 0) { const k = .48 + .22 * Math.sin(G.wn * 13); for (let i = 0; i < SEG; i++) poly(ctx, tilePts(G.st, i, 2).map(p => P(p[0], p[1] + (RM ? 0 : (Math.random() - .5) * 2), 0)), `rgba(255,${i % 2 ? 96 : 120},50,${k})`); }
    for (const f of G.fall) if (!back(f)) tile(f);
    const list = [...G.c.filter(c => !far(c)).map(c => ({ y: c.y, f: () => drawCart(c) })), ...G.pk.map(p => ({ y: p.y, f: () => pickup(p, t) }))].sort((a, b) => a.y - b.y); for (const q of list) q.f();
    if (G.state === 'play') G.c.forEach(tag); drawFx(dt); ctx.restore(); hud();
  }

  /* ---------- friend matches ---------- */
  function pack() { return { c: G.c.map(c => [r1(c.x), r1(c.y), r1(c.vx), r1(c.vy), r2(c.fa), (c.ram > 0 ? 1 : 0) | (c.sn > 0 ? 2 : 0) | (c.tu > 0 ? 4 : 0) | (c.hv > 0 ? 8 : 0), r2(c.cd), r1(c.z), r2(c.out)]), pk: G.pk.map(p => [p.k, r1(p.x), r1(p.y)]), st: G.st, wn: r2(G.wn), sc: G.sc, rd: G.rd, ph: G.ph, pt: r2(G.pt), e: G.ev, ex: r1(G.ex), ey: r1(G.ey), ek: G.ek }; }
  function pub() { const MP = D().MP; if (MP.room) MP.room.presence({ cd: { s: pack() } }).catch(() => {}); }
  function mpBegin(host, nm) { G.host = !!host; G.opp = String(nm || 'Friend').slice(0, 16); G.bet = D().MP.bet; Object.assign(NET, { mx: 0, my: 0, r: 0, pr: 0, br: 0, got: 0 }); IN.r = IN.pr = 0; G.ev = 0; begin('mp'); D().say(`Match on vs ${G.opp}! First to win ${WINS} rounds takes ${D().fmt(G.bet * 2)} chips.`, 'w'); }
  function mpTick(o) {
    const d = D(), MP = d.MP; if (G.vs !== 'mp' || !MP.room) return; const s = o && o.cd;
    if (G.host) { if (s && Array.isArray(s.i) && s.i.length === 3 && s.i.every(okN)) { let [x, y, b] = s.i; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } NET.mx = x; NET.my = y; NET.br = b ? 1 : 0; } if (s && Number.isInteger(s.r) && s.r > NET.r) { NET.r = s.r; NET.pr = 1; } pub(); return; }
    const v = myVec(); MP.room.presence({ cd: { i: [r2(v[0]), r2(v[1]), KS.br ? 1 : 0], r: IN.r } }).catch(() => {});
    const q = s && s.s; if (!q || !Array.isArray(q.c) || q.c.length !== 2 || !q.c.every(a => Array.isArray(a) && a.length >= 9 && a.every(okN) && Math.abs(a[0]) < 5000 && Math.abs(a[1]) < 5000)) return;
    if (!['count', 'fight', 'out', 'end'].includes(q.ph) || !Array.isArray(q.sc) || q.sc.length !== 2 || !q.sc.every(Number.isInteger)) return;
    NET.got = performance.now(); if (Number.isInteger(q.rd) && q.rd !== G.rd) { G.rd = q.rd; G.c = lineup(); Object.assign(G, { fx: [], fall: [], st: 0, wn: 0, pk: [], beep: 4 }); }
    q.c.forEach((a, i) => { const c = G.c[i], f = a[5] | 0; c.tx = a[0]; c.ty = a[1]; c.tvx = c.vx = a[2]; c.tvy = c.vy = a[3]; c.steer += (Math.max(-.6, Math.min(.6, wrap(a[4] - c.fa) * 3)) - c.steer) * .4; c.tfa = a[4]; if (f & 1 && c.ram <= 0) snd.ram(); if (f & 2 && c.sn <= 0) c.sq = 1; c.ram = f & 1 ? .1 : 0; c.sn = f & 2 ? .1 : 0; c.tu = f & 4 ? 4.5 : 0; c.hv = f & 8 ? 6 : 0; c.cd = a[6]; if (a[8] > 0 && !c.out) { c.out = a[8]; c.vz = 60; c.spin = 3; c.x = a[0]; c.y = a[1]; snd.fall(); } });
    if (Array.isArray(q.pk)) G.pk = q.pk.slice(0, 4).filter(p => Array.isArray(p) && PK[p[0]] && okN(p[1]) && okN(p[2])).map(p => ({ k: p[0], x: p[1], y: p[2], t: 1 }));
    if (Number.isInteger(q.st) && q.st > G.st && q.st <= 3) setStage(q.st); const w0 = G.wn; G.wn = okN(q.wn) ? q.wn : 0; if (G.wn > 0 && !w0) { banner('Edge is cracking!', 1.6, 'warn'); snd.crack(); }
    if (q.ph === 'count') { const n = Math.ceil(q.pt / .8); if (n < G.beep && n > 0) { G.beep = n; snd.beep(false); } } if (q.ph === 'fight' && G.ph === 'count') { snd.beep(true); banner('GO!', .8, 'go'); }
    if (q.sc[0] !== G.sc[0] || q.sc[1] !== G.sc[1]) { const w = q.sc[0] > G.sc[0] ? 0 : 1; G.sc = [q.sc[0], q.sc[1]]; if (q.ph !== 'count') banner(w === 1 ? 'You win the round!' : G.opp + ' wins the round', 1.7, w === 1 ? 'w' : 'l'); ui(); }
    G.ph = q.ph; G.pt = okN(q.pt) ? q.pt : 0; if (Number.isInteger(q.e) && q.e > G.ev) { G.ev = q.e; if (okN(q.ex) && okN(q.ey)) boom(q.ex, q.ey, [1, 2, 3].includes(q.ek) ? q.ek : 1); }
    if (q.ph === 'end' && !G.sent && MP.st === 'play') { G.sent = true; d.mpResult(G.sc[1] > G.sc[0] ? 1 : -1, 'derby'); }
  }
  function guestStep(dt) { const age = Math.min(.15, (performance.now() - (NET.got || performance.now())) / 1000), k = Math.min(1, 16 * dt); for (const c of G.c) { if (c.out) { drive(c, 0, 0, 0, 0, dt); continue; } const px = c.tx + c.tvx * age, py = c.ty + c.tvy * age; if (!NET.got) continue; if (Math.hypot(px - c.x, py - c.y) > 140) { c.x = px; c.y = py; } else { c.x += (px - c.x) * k; c.y += (py - c.y) * k; } if (okN(c.tfa)) c.fa = wrap(c.fa + wrap(c.tfa - c.fa) * k); } }
  function mpEnd(r, t1, t2) { if (G.vs !== 'mp') return; G.state = 'done'; G.end = { t1, t2: `${G.sc[me()]}–${G.sc[1 - me()]} in rounds · ` + t2, r }; if (r > 0) confetti(); ui(); }
  function mpAbort() { if (G.vs === 'mp' && G.state === 'play') { G.state = 'idle'; G.vs = 'bot'; G.c = []; ui(); } }

  /* ---------- solo flow and the panel ---------- */
  function go() {
    const d = D(); if (G.state === 'play' || mpOn()) return; d.wake(); const b = d.readBet(); if (!b) return; d.take(b, 'derby'); G.bet = b; G.host = true; begin('bot');
    d.say(`Knock the other carts off the roof! Last one standing pays ${LV[G.lv].m}×${koX() ? `, plus ${KO_X}× per knockout` : ''}.`, 'w'); try { document.activeElement && document.activeElement.blur(); } catch (e) {}
  }
  function forfeit() {
    if (G.state !== 'play') return; const d = D(); if (G.vs === 'mp') { if (d.MP.on && d.MP.st === 'play') d.mpResult(-1, 'quit'); return; }
    const b = $('cdQuit'); if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = 'Tap again to forfeit'; setTimeout(() => { delete b.dataset.arm; ui(); }, 2500); return; } delete b.dataset.arm;
    G.state = 'done'; d.tag(G.lv); d.pay(G.bet, 0, 'derby'); G.end = { t1: 'You forfeited', t2: `Lost ${d.fmt(G.bet)} chips`, r: -1 }; d.addRecent('derby', '0×', 'l'); d.loseSound(); d.say(`You forfeited. Lost ${d.fmt(G.bet)} chips.`, 'l'); ui();
  }
  function ui() {
    const d = D(); if (!d) return; const mp = mpOn(), play = G.state === 'play', vm = G.vs === 'mp' && G.state !== 'idle';
    document.querySelectorAll('#cdDiff button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.lv)); b.disabled = play || mp; });
    $('cdA').textContent = vm ? G.sc[me()] : G.state === 'idle' ? '4' : G.c.filter(c => !c.out).length; $('cdAl').textContent = vm ? 'Your rounds' : 'Carts left'; $('cdB').textContent = vm ? G.sc[1 - me()] : G.ko; $('cdBl').textContent = vm ? 'Their rounds' : 'Your knockouts';
    const q = $('cdQuit'); q.disabled = !play; if (!q.dataset.arm) q.textContent = 'Forfeit'; if (d.view !== 'derby') return;
    const g = $('go'); g.className = 'go'; g.disabled = mp || play; g.textContent = mp ? (d.MP.st === 'join' ? 'Connecting…' : d.MP.st === 'done' ? 'Match over' : 'Match vs ' + d.MP.oppName) : play ? 'Derby in progress' : G.state === 'done' ? 'Play again' : 'Start your engine';
  }
  $('cdDiff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; G.lv = b.dataset.v; try { localStorage.setItem('dfc-derby-lv', G.lv); } catch (_) {} if (G.state === 'done') { G.state = 'idle'; G.vs = 'bot'; G.end = null; G.ko = 0; G.c = []; G.st = 0; G.wn = 0; G.fall = []; G.pk = []; } ui(); });
  $('cdQuit').addEventListener('click', forfeit);

  /* ---------- screen size: drag the corner grip, or go full screen ---------- */
  const SZ = { w: 0, h: 0 }, box = $('cdWrap'); try { const z = JSON.parse(localStorage.getItem('dfc-derby-size') || 'null'); if (z && z.w > 0 && z.h > 0) Object.assign(SZ, z); } catch (_) {}
  function applySize(v) {
    const board = $('board'), hero = box.closest('.hero'); if (!board || !hero) return;
    if (!v || !SZ.w) { cv.style.height = cv.style.aspectRatio = cv.style.maxHeight = ''; if (board.dataset.sz === 'cd') { board.style.width = ''; hero.classList.remove('gwide'); delete board.dataset.sz; } return; }
    board.dataset.sz = 'cd'; hero.classList.remove('gwide'); const cs = getComputedStyle(hero), lim = cs.gridTemplateColumns.split(' ').length > 1 ? (hero.clientWidth - (parseFloat(cs.columnGap) || 0)) * 1.65 / 2.65 : hero.clientWidth, wide = SZ.w > lim + 4; hero.classList.toggle('gwide', wide);
    board.style.width = Math.max(Math.min(360, hero.clientWidth), Math.min(SZ.w, wide ? hero.clientWidth : lim)) + 'px'; cv.style.height = Math.max(260, Math.min(SZ.h, innerHeight * .92)) + 'px'; cv.style.aspectRatio = 'auto'; cv.style.maxHeight = 'none';
  }
  (() => { const g = $('cdGrip'); let st = null; const save = () => { try { localStorage.setItem('dfc-derby-size', JSON.stringify(SZ)); } catch (_) {} };
    g.addEventListener('pointerdown', e => { e.preventDefault(); st = { x: e.clientX, y: e.clientY, w: $('board').offsetWidth, h: cv.offsetHeight }; try { g.setPointerCapture(e.pointerId); } catch (_) {} }); g.addEventListener('pointermove', e => { if (!st) return; SZ.w = st.w + e.clientX - st.x; SZ.h = st.h + e.clientY - st.y; applySize(true); }); for (const t of ['pointerup', 'pointercancel']) g.addEventListener(t, () => { if (st) { st = null; save(); } });
    g.addEventListener('dblclick', () => { SZ.w = SZ.h = 0; try { localStorage.removeItem('dfc-derby-size'); } catch (_) {} applySize(true); }); g.addEventListener('keydown', e => { const d = { ArrowRight: [40, 0], ArrowLeft: [-40, 0], ArrowDown: [0, 30], ArrowUp: [0, -30] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); SZ.w = (SZ.w || $('board').offsetWidth) + d[0]; SZ.h = (SZ.h || cv.offsetHeight) + d[1]; applySize(true); save(); }); })();
  $('cdFull').addEventListener('click', e => { e.stopPropagation(); const fe = document.fullscreenElement || document.webkitFullscreenElement; if (fe || box.classList.contains('gfull')) { if (fe) (document.exitFullscreen || document.webkitExitFullscreen).call(document); box.classList.remove('gfull'); return; } const q = box.requestFullscreen || box.webkitRequestFullscreen; if (q) Promise.resolve(q.call(box)).catch(() => box.classList.add('gfull')); else box.classList.add('gfull'); e.currentTarget.blur(); });
  addEventListener('resize', () => { if (on && SZ.w) applySize(true); });

  /* ---------- loop ---------- */
  let raf = 0, last = 0, acc = 0;
  function frame(tm) {
    raf = 0; const dt = Math.min(.05, (tm - (last || tm)) / 1000); last = tm;
    if (G.state === 'play') { if (G.vs === 'mp' && !G.host) guestStep(dt); else if (VW.stop > 0) VW.stop -= dt; else { acc += dt; while (acc >= STEP && G.state === 'play') { sim(STEP); acc -= STEP; } } }
    else for (const c of G.c) if (c.out) drive(c, 0, 0, 0, 0, dt);
    G.banT -= dt; if (on) { const zt = ZM[G.st]; L.z += (zt - L.z) * Math.min(1, dt * (zt > L.z ? 1.8 : 6)); if (Math.abs(zt - L.z) < .002) L.z = zt; size(); draw(tm / 1000, dt); } if (on || G.state === 'play') raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function show(v) { on = v; applySize(v); if (v) { ui(); kick(); } else { joy = null; for (const k in KS) KS[k] = 0; box.classList.remove('gfull'); } }
  addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  window.CD = { show, go, ui, mpBegin, mpTick, mpEnd, mpAbort, get busy() { return G.state === 'play'; }, _G: G, _KS: KS, _ram: ramKey, _sim: sim, _begin: begin, _LV: LV, _faces: cartFaces, COL };
})();
