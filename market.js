/* DFC Market: five made-up stocks whose prices move every 2 seconds, the same for every player.
   Buy with chips, sell whenever you like. Profit or loss counts when you sell. */
(() => {
  const D = () => window.DFC;
  const $ = id => document.getElementById(id);
  const box = $('mk'), cv = $('mkc'); if (!box || !cv) return;
  const ctx = cv.getContext('2d');

  /* ---------- prices ----------
     Each stock's log price is a Brownian motion, built with a Brownian bridge so any moment can be
     worked out straight away: every player gets the same price at the same time. There is no trend:
     up and down are equally likely. v is how far the price typically moves in a day. */
  const EPOCH = Date.UTC(2026, 11, 1), TICK = 2000, PER_DAY = 86400000 / TICK, DEPTH = 26, N = 2 ** DEPTH;
  const ST = [
    { id: 'DFC', n: 'Dead Fresh Holdings', v: .06, p0: 120, c: '#c6f42d', d: 'The house itself. Slow and steady.' },
    { id: 'CART', n: 'Fairway Cart Motors', v: .15, p0: 48, c: '#29d3ff', d: 'Golf carts. Moves a little every hour.' },
    { id: 'CLUK', n: 'Cluck & Run Foods', v: .30, p0: 22, c: '#ffd84d', d: 'Fast food, faster swings.' },
    { id: 'GEMZ', n: 'Gemstone Mining Co', v: .45, p0: 9.5, c: '#3dffa2', d: 'Strikes gold or strikes out.' },
    { id: 'MOON', n: 'Moonshot Rocketry', v: .60, p0: 3.2, c: '#ff4dd8', d: 'Pure chaos. Big jumps both ways.' }
  ];
  ST.forEach((s, i) => { s.i = i; s.sd = s.v / Math.sqrt(PER_DAY); s.k = s.sd * s.sd / 2; });
  const BY = {}; ST.forEach(s => { BY[s.id] = s; });

  const hash = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296 + 1 / 8589934592; };
  const gauss = (i, m) => Math.sqrt(-2 * Math.log(hash(i * 7 + 3, m, 1))) * Math.cos(2 * Math.PI * hash(i * 7 + 3, m, 2));
  function walk(i, n) {
    n = Math.max(0, Math.min(N, Math.floor(n)));
    let lo = 0, hi = N, wl = 0, wh = Math.sqrt(N) * gauss(i, 0);
    while (hi - lo > 1) {
      const m = (lo + hi) / 2, wm = (wl + wh) / 2 + Math.sqrt(hi - lo) / 2 * gauss(i, m);
      if (n < m) { hi = m; wh = wm; } else { lo = m; wl = wm; }
    }
    return n === hi ? wh : wl;
  }
  const tickNow = () => Math.floor((Date.now() - EPOCH) / TICK);
  // prices are pinned to their starting value at launch (Dec 21, 2026); the history before that is still there for the chart
  const ANCH = Math.floor((Date.UTC(2026, 11, 21) - EPOCH) / TICK);
  ST.forEach(s => { s.w0 = walk(s.i, ANCH); });
  const price = (s, n) => s.p0 * Math.exp(s.sd * (walk(s.i, n) - s.w0));

  /* ---------- money ---------- */
  // trading fee on each buy and each sell: half the usual house edge each way (0.5%, or 7.5% for players holding 1B+)
  const feeRate = () => (1 - (D() && D().hrk ? D().hrk() : .99)) / 2;
  // shares slowly shrink by a holding fee that exactly cancels the extra a wild stock would pay on average, so no stock is free money
  const dayFee = s => 1 - Math.exp(-s.k * PER_DAY);
  const book = () => { const S = D().S; if (!S.mk || typeof S.mk !== 'object') S.mk = {}; return S.mk; };
  function pos(id, n) {
    const b = book(), p = b[id], s = BY[id];
    if (!p || !(p.sh > 0) || !s) { if (p) delete b[id]; return null; }
    if (n > p.t) { p.sh *= Math.exp(-s.k * (n - p.t)); p.t = n; }
    return p;
  }

  const RNG = { '5m': { t: '5M', n: 150, st: 1 }, '1h': { t: '1H', n: 1800, st: 5 }, '1d': { t: '1D', n: 43200, st: 120 }, '1w': { t: '1W', n: 302400, st: 840 } };
  const G = { sel: 'CLUK', rng: '1h', hover: null, last: -1 };
  try { const x = localStorage.getItem('dfc-mk'); if (BY[x]) G.sel = x; const r = localStorage.getItem('dfc-mkr'); if (RNG[r]) G.rng = r; } catch (e) {}

  function buy() {
    const d = D(); d.wake(); const c = d.readBet(); if (!c) return;
    const s = BY[G.sel], n = tickNow(), px = price(s, n), fee = c * feeRate();
    const p = pos(s.id, n) || (book()[s.id] = { sh: 0, cost: 0, t: n });
    p.sh += (c - fee) / px; p.cost += c; p.t = n;
    d.S.bal -= c; d.save(); d.balUI('down');
    d.tone(620, .06, 'triangle', .05); setTimeout(() => d.tone(880, .07, 'triangle', .05), 70);
    d.say(`Bought ${shr((c - fee) / px)} ${s.id} at ${fp(px)} for ${d.fmt(c)} chips.`, 'w');
    ui(); draw();
  }
  function sell(q) {
    const d = D(), s = BY[G.sel], n = tickNow(), p = pos(s.id, n); if (!p) return;
    d.wake();
    const px = price(s, n), sh = q >= 1 ? p.sh : p.sh * q, basis = q >= 1 ? p.cost : p.cost * q;
    const out = Math.floor(sh * px * (1 - feeRate()) * 100) / 100;
    if (q >= 1) delete book()[s.id]; else { p.sh -= sh; p.cost -= basis; }
    // settle it like any other bet so the leaderboard counts the profit or loss
    if (basis > 0) { d.S.bal += basis; d.take(basis, 'market'); const w = d.pay(basis, out / basis, 'market');
      const pl = w - basis;
      if (pl >= 0) { d.winSound(); d.say(`Sold ${shr(sh)} ${s.id} for ${d.fmt(w)} chips: +${d.fmt(pl)}.`, 'w'); d.addRecent('market', '+' + d.fmt(pl), pl >= basis ? 'b' : 'w'); }
      else { d.loseSound(); d.say(`Sold ${shr(sh)} ${s.id} for ${d.fmt(w)} chips: −${d.fmt(-pl)}.`, 'l'); d.addRecent('market', '−' + d.fmt(-pl), 'l'); }
    } else { d.S.bal += out; d.save(); d.balUI('up'); }
    ui(); draw();
  }

  /* ---------- formatting ---------- */
  const fp = x => x >= 1e6 ? Math.round(x).toLocaleString() : x >= 100 ? x.toFixed(2) : x >= 1 ? x.toFixed(2) : x >= .01 ? x.toFixed(4) : x.toPrecision(3);
  const shr = x => x >= 1e6 ? Math.round(x).toLocaleString() : x >= 100 ? x.toFixed(1) : x >= 1 ? x.toFixed(3) : x.toPrecision(3);
  const pct = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(Math.abs(x) >= .1 ? 1 : 2) + '%';

  /* ---------- UI ---------- */
  function ui() {
    const d = D(); if (!d || d.view !== 'market') return;
    const n = tickNow(), s = BY[G.sel], px = price(s, n), r = RNG[G.rng], p0 = price(s, n - r.n), p = pos(s.id, n);
    $('mkT').innerHTML = ST.map(x => { const a = price(x, n), b = price(x, n - 1800), ch = a / b - 1; return `<button class="${x.id === G.sel ? 'on' : ''}" data-mk="${x.id}" style="--mc:${x.c}"><b>${x.id}</b><span>${fp(a)}</span><i class="${ch >= 0 ? 'up' : 'dn'}">${pct(ch)}</i></button>`; }).join('');
    $('mkSym').textContent = s.id; $('mkSym').style.color = s.c; $('mkName').textContent = s.n;
    $('mkPx').textContent = fp(px);
    const ch = px / p0 - 1; $('mkCh').textContent = `${pct(ch)} · ${r.t}`; $('mkCh').className = ch >= 0 ? 'up' : 'dn';
    $('mkR').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.r === G.rng)));
    const val = p ? p.sh * px * (1 - feeRate()) : 0, pl = p ? val - p.cost : 0;
    $('mkSh').textContent = p ? shr(p.sh) : '0';
    $('mkVal').textContent = p ? d.fmt(Math.floor(val)) : '0';
    $('mkPl').textContent = p ? (pl >= 0 ? '+' : '−') + d.fmt(Math.abs(Math.floor(pl))) : '–'; $('mkPl').className = p ? (pl >= 0 ? 'up' : 'dn') : '';
    $('mkHalf').disabled = !p;
    $('mkInfo').innerHTML = `<b style="color:${s.c}">${s.n}</b> · ${s.d} Typical move: about ${Math.round(s.v * 100)}% a day. Holding fee: ${(dayFee(s) * 100).toFixed(dayFee(s) < .01 ? 2 : 1)}% a day.`;
    const all = ST.map(x => ({ x, p: pos(x.id, n) })).filter(o => o.p);
    let tot = 0, totC = 0;
    $('mkPf').innerHTML = all.length ? all.map(({ x, p }) => { const v = p.sh * price(x, n) * (1 - feeRate()), q = v - p.cost; tot += v; totC += p.cost; return `<button data-mk="${x.id}" class="${x.id === G.sel ? 'on' : ''}" style="--mc:${x.c}"><b>${x.id}</b><span>${d.fmt(Math.floor(v))}</span><i class="${q >= 0 ? 'up' : 'dn'}">${q >= 0 ? '+' : '−'}${d.fmt(Math.abs(Math.floor(q)))}</i></button>`; }).join('') + `<div class="mktot"><span>Total worth</span><b>${d.fmt(Math.floor(tot))}</b><i class="${tot - totC >= 0 ? 'up' : 'dn'}">${tot - totC >= 0 ? '+' : '−'}${d.fmt(Math.abs(Math.floor(tot - totC)))}</i></div>` : '<p class="note">You don\'t own any stocks yet.</p>';
    const g = $('go'), a = $('alt');
    g.textContent = `Buy ${s.id}`; g.className = 'go'; g.disabled = false;
    if (p) { a.hidden = false; a.disabled = false; a.textContent = `Sell all · ${d.fmt(Math.floor(val))}`; } else a.hidden = true;
  }

  let W = 0, H = 0, dpr = 1;
  function draw() {
    const d = D(); if (!d || d.view !== 'market') return;
    const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    W = r.width; H = r.height; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = BY[G.sel], R = RNG[G.rng], n = tickNow(), pts = [];
    for (let k = n - R.n; k < n; k += R.st) pts.push([k, price(s, k)]);
    pts.push([n, price(s, n)]);
    let lo = Infinity, hi = -Infinity; pts.forEach(p => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    const p = pos(s.id, n), entry = p ? p.cost / (p.sh || 1) : 0;
    if (p && entry > 0 && entry < hi * 1.6 && entry > lo / 1.6) { lo = Math.min(lo, entry); hi = Math.max(hi, entry); }
    const pad = (hi - lo) * .12 || hi * .02; lo -= pad; hi += pad;
    const L = 8, Rr = 62, T = 14, B = 26, cw = W - L - Rr, ch = H - T - B;
    const X = k => L + (k - (n - R.n)) / R.n * cw, Y = v => T + (1 - (v - lo) / (hi - lo)) * ch;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1d17'); bg.addColorStop(1, '#07110d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.font = '600 11px Rubik,sans-serif'; ctx.textBaseline = 'middle';
    const yNow = Y(pts[pts.length - 1][1]);
    for (let g = 0; g <= 4; g++) { const v = lo + (hi - lo) * g / 4, y = Y(v); ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + cw, y); ctx.stroke(); if (Math.abs(y - yNow) > 16) { ctx.fillStyle = 'rgba(220,240,230,.5)'; ctx.textAlign = 'left'; ctx.fillText(fp(v), L + cw + 8, y); } }
    const lab = { '5m': ['5m ago', '2.5m', 'now'], '1h': ['1h ago', '30m', 'now'], '1d': ['24h ago', '12h', 'now'], '1w': ['7d ago', '3.5d', 'now'] }[G.rng];
    ctx.fillStyle = 'rgba(220,240,230,.45)'; ctx.textAlign = 'left'; ctx.fillText(lab[0], L, H - 11); ctx.textAlign = 'center'; ctx.fillText(lab[1], L + cw / 2, H - 11); ctx.textAlign = 'right'; ctx.fillText(lab[2], L + cw, H - 11);
    const up = pts[pts.length - 1][1] >= pts[0][1], col = up ? s.c : '#ff5e6c';
    const ag = ctx.createLinearGradient(0, T, 0, T + ch); ag.addColorStop(0, col + '55'); ag.addColorStop(1, col + '00');
    ctx.beginPath(); pts.forEach((q, i) => { const x = X(q[0]), y = Y(q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.lineTo(X(n), T + ch); ctx.lineTo(X(pts[0][0]), T + ch); ctx.closePath(); ctx.fillStyle = ag; ctx.fill();
    ctx.beginPath(); pts.forEach((q, i) => { const x = X(q[0]), y = Y(q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0;
    if (p && entry > lo && entry < hi) { const y = Y(entry); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + cw, y); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '700 11px Rubik,sans-serif'; ctx.fillText('Your average buy', L + 6, y - 9); }
    const lx = X(n), ly = Y(pts[pts.length - 1][1]), pulse = 4 + 3 * Math.abs(Math.sin(Date.now() / 400));
    ctx.fillStyle = col + '44'; ctx.beginPath(); ctx.arc(lx, ly, pulse + 4, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, 7); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(L + cw + 2, ly - 10, Rr - 4, 20); ctx.fillStyle = '#101b16'; ctx.textAlign = 'left'; ctx.font = '800 11px Rubik,sans-serif'; ctx.fillText(fp(pts[pts.length - 1][1]), L + cw + 7, ly);
    if (G.hover != null && G.hover >= L && G.hover <= L + cw) {
      const k = Math.round((n - R.n) + (G.hover - L) / cw * R.n), v = price(s, k), x = X(k), y = Y(v);
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ch); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
      const ago = (n - k) * TICK / 1000, t = ago < 60 ? Math.round(ago) + 's ago' : ago < 3600 ? Math.round(ago / 60) + 'm ago' : ago < 86400 ? (ago / 3600).toFixed(1) + 'h ago' : (ago / 86400).toFixed(1) + 'd ago';
      const txt = `${fp(v)} · ${t}`; ctx.font = '700 12px Rubik,sans-serif'; const tw = ctx.measureText(txt).width + 14, bx = Math.min(Math.max(L, x - tw / 2), L + cw - tw);
      ctx.fillStyle = 'rgba(10,20,16,.92)'; ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, T, tw, 22, 6) : ctx.rect(bx, T, tw, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(txt, bx + tw / 2, T + 11);
    }
  }

  let on = false, raf = 0, lastUi = 0;
  function loop() {
    if (!on) return; raf = requestAnimationFrame(loop);
    const n = tickNow();
    if (n !== G.last) { G.last = n; ui(); }
    draw();
  }
  function show(v) { on = v; cancelAnimationFrame(raf); if (v) { G.last = -1; raf = requestAnimationFrame(loop); } }
  const pick = id => { if (!BY[id]) return; G.sel = id; try { localStorage.setItem('dfc-mk', id); } catch (e) {} ui(); draw(); };

  box.addEventListener('click', e => { const b = e.target.closest('[data-mk]'); if (b) pick(b.dataset.mk); const r = e.target.closest('[data-r]'); if (r) { G.rng = r.dataset.r; try { localStorage.setItem('dfc-mkr', G.rng); } catch (er) {} ui(); draw(); } });
  $('mkPf').addEventListener('click', e => { const b = e.target.closest('[data-mk]'); if (b) pick(b.dataset.mk); });
  $('mkHalf').addEventListener('click', () => sell(.5));
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); G.hover = e.clientX - r.left; });
  cv.addEventListener('pointerleave', () => { G.hover = null; });
  $('mkR').innerHTML = Object.entries(RNG).map(([k, v]) => `<button data-r="${k}">${v.t}</button>`).join('');

  window.MK = {
    show, ui,
    go() { buy(); },
    alt() { sell(1); },
    get busy() { return false; },
    worth() { const n = tickNow(), b = book(); let t = 0; for (const id in b) { const p = pos(id, n); if (p) t += p.sh * price(BY[id], n) * (1 - feeRate()); } return t; },
    _price: price, _ST: ST, _tick: tickNow, _pos: pos
  };
})();
