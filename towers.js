/* Towers: climb nine floors by picking a safe tile on each one. Every floor raises the payout; cash out any time. */
(() => {
  const D = () => window.DFC;
  const $ = id => document.getElementById(id);
  const box = $('tw'); if (!box) return;

  const FL = 9;
  // tiles per floor and how many of them are traps
  const LV = {
    easy: { n: 4, b: 1, t: 'Easy' },
    mid: { n: 3, b: 1, t: 'Medium' },
    hard: { n: 2, b: 1, t: 'Hard' },
    expert: { n: 3, b: 2, t: 'Expert' },
    master: { n: 4, b: 3, t: 'Master' }
  };
  const G = { lv: 'mid', state: 'idle', bet: 0, fl: 0, rows: [], picks: [], boom: -1, auto: false };
  try { const l = localStorage.getItem('dfc-tw-lv'); if (LV[l]) G.lv = l; } catch (e) {}

  const pSafe = lv => (LV[lv].n - LV[lv].b) / LV[lv].n;
  // fixed payouts per floor, the same for everyone. They slow down from floor 3, and 25x cashes the run out.
  const PAY = {
    easy: [1.05, 1.12, 1.3, 1.6, 2, 2.6, 3.4, 4.5, 6],
    mid: [1.07, 1.23, 1.6, 2.2, 3.1, 4.5, 6.5, 9.5, 14],
    hard: [1.14, 2.2, 3, 6, 12, 20, 25],
    expert: [1.65, 4.95, 9, 15, 20, 25],
    master: [2.2, 8.8, 14, 20, 25]
  };
  const mult = (lv, k) => k < 1 ? 1 : PAY[lv][Math.min(k, PAY[lv].length) - 1];
  const fx = m => (m >= 100 ? Math.round(m).toLocaleString() : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + '×';

  const SAFE = '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="22" rx="14" ry="12" fill="#3dffa2" opacity=".35"/><path d="M8 15l5-7h14l5 7-12 17z" fill="#3dffa2" stroke="#06100c" stroke-width="2" stroke-linejoin="round"/><path d="M13 8l3 7h8l3-7z" fill="#b1ffda"/><path d="M8 15h8l4 17z" fill="#81ffc3"/><path d="M32 15h-8l-4 17z" fill="#1fb874"/></svg>';
  const TRAP = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="23" r="11" fill="#262b33" stroke="#06090b" stroke-width="2"/><circle cx="16" cy="19" r="3.4" fill="#6b7380"/><path d="M26 13l4-5" stroke="#06090b" stroke-width="3" stroke-linecap="round"/><path d="M30 8l2-2.5M30 8l3 .5M30 8l-.5-3" stroke="#ffd84d" stroke-width="1.8" stroke-linecap="round"/><circle cx="30" cy="8" r="1.8" fill="#ff5e3a"/></svg>';

  function layout() {
    const L = LV[G.lv], rows = [];
    for (let f = 0; f < FL; f++) { const ix = [...Array(L.n).keys()]; for (let i = ix.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ix[i], ix[j]] = [ix[j], ix[i]]; } rows.push(new Set(ix.slice(0, L.b))); }
    return rows;
  }

  /* ---------- game flow ---------- */
  function start() {
    const d = D(); d.wake(); const b = d.readBet(); if (!b) return;
    d.take(b, 'towers');
    Object.assign(G, { state: 'play', bet: b, fl: 0, rows: layout(), picks: [], boom: -1 });
    d.tone(600, .06, 'triangle', .05);
    d.say('Pick a tile on the bottom floor. Gems climb, traps end the run.');
    ui();
  }
  function pick(i) {
    if (G.state !== 'play') return;
    const d = D(), L = LV[G.lv]; d.wake();
    if (i < 0 || i >= L.n) return;
    if (d.A && d.A.lucky && G.rows[G.fl].has(i)) G.rows[G.fl] = trapsWithout(i);
    G.picks.push(i);
    if (G.rows[G.fl].has(i)) {
      G.state = 'end'; G.boom = G.fl;
      d.tag(G.lv); d.pay(G.bet, 0, 'towers'); d.loseSound();
      d.tone(180, .16, 'square', .07); setTimeout(() => d.tone(130, .22, 'square', .07), 140);
      d.say(`Trap on floor ${G.fl + 1}. The bet is gone.`, 'l');
      d.addRecent('towers', '−' + d.fmt(G.bet), 'l');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      ui(); return;
    }
    G.fl++;
    d.tone(520 + G.fl * 40, .08, 'triangle', .06);
    if (G.fl >= FL || mult(G.lv, G.fl) >= d.MCAP) { cash(true); return; }
    ui(G.fl - 1);
  }
  // the lucky switch: move this floor's traps off the tile that was picked
  function trapsWithout(i) {
    const L = LV[G.lv], ix = [...Array(L.n).keys()].filter(x => x !== i);
    for (let k = ix.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [ix[k], ix[j]] = [ix[j], ix[k]]; }
    return new Set(ix.slice(0, L.b));
  }
  function cash(top) {
    if (G.state !== 'play' || G.fl < 1) return;
    const d = D(), m = mult(G.lv, G.fl), w = (d.tag(G.lv), d.pay(G.bet, m, 'towers'));
    G.state = 'end'; d.winSound();
    d.say(top ? `${G.fl >= FL ? 'Reached the top!' : 'Hit the payout limit!'} ${fx(m)} for ${d.fmt(w)} chips` : `Cashed out on floor ${G.fl} at ${fx(m)} for ${d.fmt(w)} chips`, 'w');
    d.addRecent('towers', fx(m), m >= 10 ? 'b' : 'w');
    ui();
    const r = (box.querySelector('.twrow.last') || box).getBoundingClientRect();
    d.burst(r.left + r.width / 2, r.top + r.height / 2, top ? 90 : 40, ['#c6f42d', '#ffd84d', '#3dffa2', '#ffffff'], 'spark', top ? 420 : 260);
  }
  function rand() {
    if (G.state !== 'play') return;
    pick(Math.floor(Math.random() * LV[G.lv].n));
  }

  /* ---------- UI ---------- */
  function ui(popRow) {
    const d = D(); if (!d || d.view !== 'towers') return;
    const L = LV[G.lv], play = G.state === 'play', end = G.state === 'end';
    let h = '';
    for (let f = FL - 1; f >= 0; f--) {
      const done = f < G.fl, cur = play && f === G.fl, picked = G.picks[f], traps = G.rows[f];
      const reveal = end && traps;
      let cells = '';
      for (let i = 0; i < L.n; i++) {
        const isPick = picked === i, isTrap = traps && traps.has(i);
        let cls = '', inner = '';
        if (done && isPick) { cls = 'open safe' + (f === popRow ? ' pop' : ''); inner = SAFE; }
        else if (f === G.boom && isPick) { cls = 'open boom pop'; inner = TRAP; }
        else if (reveal) { cls = 'open dim ' + (isTrap ? 'trap' : 'safe'); inner = isTrap ? TRAP : SAFE; }
        else if (done) cls = 'shut';
        cells += `<button data-tw="${i}" class="${cls}" ${cur ? '' : 'disabled'} aria-label="Floor ${f + 1}, tile ${i + 1}">${inner}</button>`;
      }
      h += `<div class="twrow${cur ? ' cur' : ''}${done ? ' done' : ''}${f === G.fl - 1 ? ' last' : ''}" style="--n:${L.n}"><span class="twm">${fx(mult(G.lv, f + 1))}</span><div class="twc">${cells}</div></div>`;
    }
    box.innerHTML = `<div class="twsky"></div>${h}<div class="twbase"></div>`;
    $('twNow').textContent = fx(play || (end && G.boom < 0) ? mult(G.lv, G.fl) : 1);
    $('twNext').textContent = play && G.fl < FL ? fx(mult(G.lv, G.fl + 1)) : '–';
    $('twFl').textContent = `${G.fl} / ${FL}`;
    document.querySelectorAll('#twDiff button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === G.lv)); b.disabled = play; });
    const g = $('go'), a = $('alt');
    if (play) {
      g.textContent = G.fl ? `Cash out ${d.fmt(Math.floor(G.bet * mult(G.lv, G.fl) * 100) / 100)}` : 'Cash out'; g.className = 'go'; g.disabled = !G.fl;
      a.hidden = false; a.disabled = false; a.textContent = 'Random tile';
    } else { g.textContent = end ? 'Climb again' : 'Start climbing'; g.className = 'go'; g.disabled = false; a.hidden = true; }
  }
  function seg() {
    $('twDiff').innerHTML = Object.entries(LV).map(([k, v]) => `<button data-v="${k}">${v.t}<small>${v.b} trap${v.b > 1 ? 's' : ''} in ${v.n} · top ${fx(mult(k, FL))}</small></button>`).join('');
  }
  function show(v) { if (v) { seg(); ui(); } }

  $('twDiff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || G.state === 'play') return; G.lv = b.dataset.v; Object.assign(G, { state: 'idle', fl: 0, rows: [], picks: [], boom: -1 }); try { localStorage.setItem('dfc-tw-lv', G.lv); } catch (e) {} ui(); });
  box.addEventListener('click', e => { const b = e.target.closest('[data-tw]'); if (b && !b.disabled) pick(+b.dataset.tw); });
  addEventListener('keydown', e => {
    const d = D(); if (!d || d.view !== 'towers' || G.state !== 'play' || (e.target.closest && e.target.closest('input,textarea'))) return;
    const n = parseInt(e.key, 10); if (n >= 1 && n <= LV[G.lv].n) pick(n - 1);
    else if (e.key === 'c' || e.key === 'C') cash();
  });

  window.TW = {
    show, ui,
    go() { if (G.state === 'play') cash(); else start(); },
    alt() { rand(); },
    get busy() { return G.state === 'play'; },
    _G: G, mult, LV
  };
})();
