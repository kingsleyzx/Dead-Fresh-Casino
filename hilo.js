/* Hi Lo: guess whether the next card is higher or lower. Every right guess multiplies the payout; cash out any time. */
(() => {
  const D = () => window.DFC;
  const $ = id => document.getElementById(id);
  const box = $('hl'); if (!box) return;

  // ranks 1 (Ace, low) to 13 (King), drawn evenly from an endless shoe. Suits are only for looks.
  const RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const ST = ['s', 'h', 'd', 'c'], SG = { s: '♠', h: '♥', d: '♦', c: '♣' };
  const CAP = 100000; // the most one run can pay; reaching it cashes out by itself
  const G = { state: 'idle', bet: 0, cur: null, prod: 1, hist: [], busy: false, last: null };

  const draw = () => ({ r: 1 + Math.floor(Math.random() * 13), s: ST[Math.floor(Math.random() * 4)] });
  // the two choices for a card: [kind, chance]. Ace can only go higher or match; King can only go lower or match.
  const opts = r => r === 1 ? [['hi', 12 / 13], ['eq', 1 / 13]] : r === 13 ? [['eq', 1 / 13], ['lo', 12 / 13]] : [['hi', (14 - r) / 13], ['lo', r / 13]];
  const hits = (k, a, b) => k === 'hi' ? (a === 1 ? b > a : b >= a) : k === 'lo' ? (a === 13 ? b < a : b <= a) : b === a;
  const edge = () => (D() && D().hrk ? D().hrk() : .99);
  const mult = prod => Math.min(CAP, Math.floor(edge() / prod * 100) / 100);
  const fx = m => (m >= 100 ? Math.round(m).toLocaleString() : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + '×';
  const pc = p => (p * 100).toFixed(1) + '%';
  const NM = r => ({ 1: 'an Ace', 8: 'an 8', 11: 'a Jack', 12: 'a Queen', 13: 'a King' })[r] || 'a ' + r;
  const red = s => s === 'h' || s === 'd';

  function cardHTML(c, cls) {
    if (!c) return `<div class="hlc back ${cls || ''}"><i></i></div>`;
    const t = RK[c.r], g = SG[c.s];
    return `<div class="hlc ${red(c.s) ? 'r' : ''} ${cls || ''}"><span class="tl">${t}<b>${g}</b></span><span class="mid">${c.r > 10 || c.r === 1 ? `<em>${t}</em>` : ''}<b>${g}</b></span><span class="br">${t}<b>${g}</b></span></div>`;
  }

  /* ---------- game flow ---------- */
  function start() {
    const d = D(); d.wake(); const b = d.readBet(); if (!b) return;
    d.take(b, 'hilo');
    Object.assign(G, { state: 'play', bet: b, cur: draw(), prod: 1, hist: [], busy: false, last: null });
    G.hist.push({ c: G.cur, k: 'start' });
    d.tone(660, .06, 'triangle', .05);
    d.say('Higher or lower? Get one right, then cash out whenever you like.');
    flip = true; ui();
  }
  function guess(k) {
    if (G.state !== 'play' || G.busy) return;
    const o = opts(G.cur.r).find(x => x[0] === k); if (!o) return;
    const d = D(); d.wake();
    let nx = draw();
    if (d.A && d.A.lucky) { let n = 0; while (!hits(k, G.cur.r, nx.r) && n++ < 200) nx = draw(); }
    const ok = hits(k, G.cur.r, nx.r);
    G.busy = true;
    G.last = { k, ok };
    G.hist.push({ c: nx, k, ok });
    G.cur = nx; flip = true;
    if (ok) {
      G.prod *= o[1];
      d.tone(ok && o[1] < .3 ? 880 : 720, .08, 'triangle', .06);
      setTimeout(() => d.tone(980, .07, 'triangle', .04), 80);
      G.busy = false;
      if (mult(G.prod) >= CAP) { cash(true); return; }
      ui();
    } else {
      G.state = 'end'; G.busy = false;
      d.pay(G.bet, 0, 'hilo'); d.loseSound();
      d.say(`It was ${NM(nx.r)}. The bet is gone.`, 'l');
      d.addRecent('hilo', '−' + d.fmt(G.bet), 'l');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      ui();
    }
  }
  function skip() {
    if (G.state !== 'play' || G.busy) return;
    const d = D(); d.wake();
    G.cur = draw(); flip = true;
    G.hist.push({ c: G.cur, k: 'skip' });
    d.tone(420, .05, 'sine', .04);
    ui();
  }
  function cash(top) {
    if (G.state !== 'play' || G.prod >= 1 || G.busy) return;
    const d = D(), m = mult(G.prod), w = d.pay(G.bet, m, 'hilo');
    G.state = 'end'; G.last = { cash: true }; d.winSound();
    d.say(top ? `Top payout reached! ${fx(m)} for ${d.fmt(w)} chips` : `Cashed out at ${fx(m)} for ${d.fmt(w)} chips`, 'w');
    d.addRecent('hilo', fx(m), m >= 10 ? 'b' : 'w');
    const r = box.querySelector('.hlnow').getBoundingClientRect();
    d.burst(r.left + r.width / 2, r.top + r.height / 2, m >= 10 ? 80 : 40, ['#c6f42d', '#ffd84d', '#3dffa2', '#ffffff'], 'spark', m >= 10 ? 380 : 240);
    ui();
  }

  /* ---------- UI ---------- */
  let flip = false;
  function ui() {
    const d = D(); if (!d || d.view !== 'hilo') return;
    const play = G.state === 'play', c = G.cur, right = G.hist.filter(h => h.ok).length;
    const now = play && G.prod < 1 ? mult(G.prod) : G.state === 'end' && G.last && G.last.cash ? mult(G.prod) : 1;
    const os = c ? opts(c.r) : [['hi', 0], ['lo', 0]];
    const lab = (k, r) => k === 'hi' ? (r === 1 ? 'Higher' : 'Higher or same') : k === 'lo' ? (r === 13 ? 'Lower' : 'Lower or same') : 'Same';
    const ico = k => k === 'hi' ? '<svg viewBox="0 0 24 24"><path d="M12 4l8 10h-5v6H9v-6H4z"/></svg>' : k === 'lo' ? '<svg viewBox="0 0 24 24"><path d="M12 20l8-10h-5V4H9v6H4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 8h16v3H4zM4 13h16v3H4z"/></svg>';
    const btn = ([k, p]) => `<button class="hlb ${k}" data-hl="${k}" ${play && !G.busy ? '' : 'disabled'}>${ico(k)}<span><b>${c ? lab(k, c.r) : k === 'hi' ? 'Higher' : 'Lower'}</b><small>${play ? `${pc(p)} · pays ${fx(mult(G.prod * p))}` : '–'}</small></span></button>`;
    box.innerHTML = `
      <div class="hltable">
        <div class="hldeck">${cardHTML(null, 'd1')}${cardHTML(null, 'd2')}${cardHTML(null, 'd3')}<small>Shoe</small></div>
        <div class="hlnow ${G.state === 'end' && !(G.last && G.last.cash) ? 'bust' : ''}">${c ? cardHTML(c, flip ? 'flip' : '') : cardHTML(null, 'big')}</div>
        <div class="hlbtns">${btn(os[0])}${btn(os[1])}</div>
      </div>
      <div class="hlhist">${G.hist.length ? G.hist.slice(-14).map(h => `<div class="hlh ${h.k === 'start' ? '' : h.k === 'skip' ? 'sk' : h.ok ? 'ok' : 'no'}">${cardHTML(h.c, 'mini')}<i>${h.k === 'start' ? 'Start' : h.k === 'skip' ? 'Skip' : h.k === 'hi' ? '▲' : h.k === 'lo' ? '▼' : '='}</i></div>`).join('') : '<p>Your cards show up here.</p>'}</div>`;
    flip = false;
    $('hlNow').textContent = fx(now);
    $('hlRight').textContent = String(right);
    const g = $('go'), a = $('alt');
    if (play) {
      const can = G.prod < 1;
      g.textContent = can ? `Cash out ${d.fmt(Math.floor(G.bet * mult(G.prod) * 100) / 100)}` : 'Cash out'; g.className = 'go'; g.disabled = !can || G.busy;
      a.hidden = false; a.disabled = G.busy; a.textContent = 'Skip card';
    } else { g.textContent = G.state === 'end' ? 'Deal again' : 'Deal'; g.className = 'go'; g.disabled = false; a.hidden = true; }
  }
  function show(v) { if (v) ui(); }

  box.addEventListener('click', e => { const b = e.target.closest('[data-hl]'); if (b && !b.disabled) guess(b.dataset.hl); });
  addEventListener('keydown', e => {
    const d = D(); if (!d || d.view !== 'hilo' || G.state !== 'play' || (e.target.closest && e.target.closest('input,textarea'))) return;
    const os = opts(G.cur.r).map(x => x[0]);
    if (e.key === 'ArrowUp') { e.preventDefault(); guess(os[0] === 'eq' ? 'eq' : 'hi'); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); guess(os[1] === 'eq' ? 'eq' : 'lo'); }
    else if (e.key === 's' || e.key === 'S') skip();
    else if (e.key === 'c' || e.key === 'C') cash();
  });

  window.HL = {
    show, ui,
    go() { if (G.state === 'play') cash(); else start(); },
    alt() { skip(); },
    get busy() { return G.state === 'play'; },
    _G: G, opts, mult
  };
})();
