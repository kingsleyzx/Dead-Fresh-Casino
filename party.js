/* Dead Fresh Carlton: Party.
   Group games for 4 to 8 seats, with friends, AI players or both. One player hosts: the host's browser runs the
   table and shares it with everyone through a realtime room, and each player sends back only their own choices.
   Every player settles their own chips from the host's table, checked against what they chose themselves. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const D = () => window.DFC;
  const now = () => performance.now();
  const esc = s => D().esc(String(s == null ? '' : s));
  const fmt = n => D().fmt(n);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const COLS = ['#c6f42d', '#3dffa2', '#ffd84d', '#f08e4c', '#29d3ff', '#ff6ec7', '#c77dff', '#f4f1e8'];
  const BOTN = ['Birdie', 'Bogey', 'Caddie', 'Mulligan', 'Fairway', 'Divot', 'Sandy', 'Chip', 'Ace', 'Lucky'];
  const K = .14; // the crash curve grows like the main Crash game: e^(0.14 t)
  const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const okCode = c => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{5}$/.test(c);

  const MODES = {
    streak: { n: 'Hot Streak', pot: 1, g: 'streak', d: 'Flip cards as a table. Ride the streak to stack points or bank them before an ice card freezes everyone still in. Most points after 5 rounds takes the pot. Each AI seat adds only half a buy-in.' },
    spill: { n: 'Spill', pot: 1, g: 'spill', d: 'A card game for the whole table. Match the color or the symbol, slow the next player down with Block, Flip, +2 and Wild +4 cards, and when someone plays down to one card, everyone races: they tap Last card! to stay safe, anyone else taps Catch! to make them draw 2. First to empty their hand takes the pot. Each AI seat adds only half a buy-in to the pot.' },
    golf: { n: 'Mini Golf', pot: 1, g: 'golf', d: 'Five 3D holes, one putt at a time in turn. Fewest strokes takes the pot. With AI in the game, a win pays 1.1× on Easy, 1.3× on Medium and 1.7× on Hard.' },
    pool: { n: 'Pool', pot: 1, g: 'pool', noai: 1, d: 'Players only, no AI. One shot each, in turn, on the same table. Most balls potted takes the pot. Needs at least 2 players.' },
    crash: { n: 'Crash', pot: 0, g: 'crash', d: 'One rocket for the whole party. Everyone picks their own moment to cash out, and the graph shows where each player jumped.' },
    dice: { n: 'Dice', pot: 0, g: 'dice', d: 'Everyone sets their own target and over or under, then the host rolls one number for the whole table.' },
  };
  const ORDER = ['streak', 'spill', 'golf', 'pool', 'crash', 'dice'];
  const ICON = {
    streak: '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#101b16" stroke-width="2.4" stroke-linejoin="round"><rect x="5" y="11" width="20" height="28" rx="4" fill="#3dffa2" transform="rotate(-12 15 25)"/><rect x="22" y="8" width="20" height="28" rx="4" fill="#ffd84d" transform="rotate(10 32 22)"/></g><path d="M32 13c3 4 6 6 5 11-1 4-6 5-8 2-3 2-6-1-5-5 1-3 4-4 4-8 2 1 3 2 4 0z" fill="#f08e4c" stroke="#101b16" stroke-width="2" stroke-linejoin="round"/><text x="14" y="31" font-family="Russo One,sans-serif" font-size="11" fill="#101b16" transform="rotate(-12 15 25)">+5</text></svg>',
    spill: '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#101b16" stroke-width="2.4" stroke-linejoin="round"><rect x="5" y="10" width="20" height="29" rx="4" fill="#101b16" transform="rotate(-14 15 25)"/><rect x="7.4" y="12.4" width="15.2" height="24.2" rx="2.4" fill="none" stroke="#29d3ff" transform="rotate(-14 15 25)"/><rect x="21" y="7" width="20" height="29" rx="4" fill="#101b16" transform="rotate(9 31 22)"/><rect x="23.4" y="9.4" width="15.2" height="24.2" rx="2.4" fill="none" stroke="#c6f42d" transform="rotate(9 31 22)"/></g><text x="15" y="30" text-anchor="middle" font-family="Russo One,sans-serif" font-size="12" fill="#29d3ff" transform="rotate(-14 15 25)">7</text><path d="M31 13c-3 4.8-6 8.2-6 12a6 6 0 0 0 12 0c0-3.8-3-7.2-6-12z" fill="#ff7a3d" stroke="#101b16" stroke-width="2" transform="rotate(9 31 22)"/></svg>',
    golf: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="38" rx="19" ry="6" fill="#3dffa2" stroke="#101b16" stroke-width="2.4"/><ellipse cx="30" cy="38" rx="4" ry="1.6" fill="#101b16"/><path d="M30 37V8l12 5-12 5" fill="#f08e4c" stroke="#101b16" stroke-width="2.4" stroke-linejoin="round"/><circle cx="15" cy="33" r="5" fill="#faf7ee" stroke="#101b16" stroke-width="2.4"/></svg>',
    pool: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="18" cy="26" r="11" fill="#ffd84d" stroke="#101b16" stroke-width="2.4"/><circle cx="18" cy="26" r="5" fill="#faf7ee"/><text x="18" y="29" text-anchor="middle" font-family="Rubik,sans-serif" font-weight="800" font-size="8" fill="#101b16">9</text><circle cx="34" cy="16" r="8" fill="#f08e4c" stroke="#101b16" stroke-width="2.4"/><circle cx="35" cy="35" r="7" fill="#faf7ee" stroke="#101b16" stroke-width="2.4"/></svg>',
    crash: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 42c12-2 22-10 30-28" fill="none" stroke="#c6f42d" stroke-width="3.5" stroke-linecap="round"/><g transform="translate(36 11) rotate(-60)" stroke="#101b16" stroke-width="2.2" stroke-linejoin="round"><ellipse rx="9" ry="4.5" fill="#faf7ee"/><path d="M5 -3.6Q11 0 5 3.6Z" fill="#f08e4c"/><circle cx="-1" r="2" fill="#3dffa2"/></g><circle cx="14" cy="38" r="3.4" fill="#ffd84d" stroke="#101b16" stroke-width="2"/><circle cx="24" cy="31" r="3.4" fill="#ff6ec7" stroke="#101b16" stroke-width="2"/></svg>',
    dice: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="14" width="22" height="22" rx="6" fill="#faf7ee" stroke="#101b16" stroke-width="2.4"/><g fill="#f08e4c"><circle cx="12" cy="20" r="2.4"/><circle cx="17" cy="25" r="2.4"/><circle cx="22" cy="30" r="2.4"/></g><rect x="24" y="7" width="18" height="18" rx="5" fill="#3dffa2" stroke="#101b16" stroke-width="2.4" transform="rotate(14 33 16)"/><g fill="#101b16"><circle cx="29" cy="12" r="2"/><circle cx="37" cy="20" r="2"/></g></svg>',
  };

  /* ================= state ================= */
  const P = { on: false, host: false, code: '', room: null, s: null, rev: -1, me: '', joinT: 0, hostT: 0, recv: 0, it: {}, lastPres: '', stake: null, paid: {}, wasIn: false, msg: '', msgK: '', layout: '', t0: 0, t0k: '', dl: 0, mode: 'streak', bet: 0, seats: 4, opening: false, cashAt: 0, myPick: null, dcT: 50, dcO: 'over', notes: [], declined: new Set(), toast: null, fx: { last: 0 } };
  let H = null, HP = {}; // host only: the shared table, and what stays private (the deck, the crash point)
  let shown = false, raf = 0;

  const myName = () => { const u = D().UN; return u ? String(u).slice(0, 17) : 'You'; };
  const myId = () => (P.room && D().myPeer && D().myPeer()) || 'me';
  const cleanName = (u, id) => (typeof u === 'string' && /^[A-Za-z0-9_.-]{2,17}$/.test(u) ? u : 'Player ' + String(id).slice(-4).toUpperCase());
  const genCode = () => Array.from({ length: 5 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const okW = id => (typeof id === 'string' && window.SHOP && SHOP.WPID && SHOP.WPID[id] ? id : '');
  const myW = () => (window.SHOP && SHOP.myWp ? SHOP.myWp() : '');
  const memOf = (s, id) => s && Array.isArray(s.mem) ? s.mem.find(m => m && m.id === id) : null;
  const colOf = m => COLS[(m && Number.isInteger(m.c) ? m.c : 0) % COLS.length];
  const gkey = (s, rd) => `${s.gid}:${rd}`;
  function note(t, k) { P.msg = t; P.msgK = k || ''; const el = $('ptMsg'); if (el) { el.textContent = t; el.className = 'pt-msg ' + (k || ''); } }

  /* ================= hosting ================= */
  async function create(o) {
    const d = D();
    if (P.on || P.opening) return;
    if (d.MP && d.MP.on) return note('Finish your head-to-head match first.', 'l');
    const bet = Math.floor(Number(o.bet));
    if (!(bet >= 1)) return note('Set a buy-in of at least 1 chip.', 'l');
    if (d.S.bal < bet) return note(`You need ${fmt(bet)} chips for that buy-in. Tap Refill if you're out.`, 'l');
    if (o.solo && soloOver(bet)) return;
    P.opening = true; d.wake && d.wake();
    let room = null;
    const code = genCode();
    if (!o.solo && d.R) { try { room = EMOTE.wrap(await d.R.join('pt-' + code)); } catch (e) { room = null; } }
    P.opening = false;
    if (!o.solo && !room) return note('Could not open a party room. Check your connection and try again.', 'l');
    Object.assign(P, { on: true, host: true, code, room, rev: -1, it: {}, stake: null, wasIn: true, joinT: now(), hostT: now(), layout: '' });
    P.me = myId();
    H = { v: 1, c: code, mode: o.mode, bet, seats: Math.max(4, Math.min(8, o.seats | 0)), ph: 'lobby', gid: 0, rev: 0, mem: [{ id: P.me, n: myName(), ok: 1 }], g: null, inv: [], solo: o.solo ? 1 : 0, opt: { lv: P.lv || 'mid' } };
    HP = {};
    P.s = H;
    if (o.solo) start(true);
    else { bump(); note(`Party open. Share the code ${code}, or invite people who are online.`, 'w'); }
    d.tone(520, .08, 'triangle', .05); setTimeout(() => d.tone(780, .12, 'triangle', .05), 90);
    d.lobbyPresence && d.lobbyPresence();
    render();
  }
  function start(solo) {
    if (!H || H.ph !== 'lobby') return;
    const d = D();
    if (!solo) {
      if (d.S.bal < H.bet) return note(`You need ${fmt(H.bet)} chips to start this buy-in.`, 'l');
      const poor = H.mem.filter(m => !m.bot && m.id !== P.me && !m.ok);
      if (poor.length) return note(`${poor.map(m => m.n).join(', ')} can't cover the ${fmt(H.bet)} chip buy-in yet.`, 'l');
      if (humans(H) < 2 && !MODES[H.mode].noai && soloOver(H.bet)) return;
    }
    if (MODES[H.mode].noai) { // Pool is people only: no AI seats
      if (solo) return;
      H.mem = H.mem.filter(m => !m.bot);
      if (H.mem.filter(m => !m.gone).length < 2) return note(`${MODES[H.mode].n} needs at least 2 players. Share the code ${H.c} or invite someone who's online.`, 'l');
    }
    const used = new Set(H.mem.map(m => m.n));
    const names = shuffle(BOTN.slice()).filter(n => !used.has('AI ' + n));
    let i = 0;
    const botW = () => { const l = (window.SHOP && SHOP.WPN || []).filter(w => w.r <= 4); return l.length && Math.random() < .6 ? l[Math.floor(Math.random() * Math.random() * l.length)].id : ''; };
    if (!MODES[H.mode].noai && humans(H) < 2) while (H.mem.length < H.seats) H.mem.push({ id: 'ai' + i, n: 'AI ' + names[i % names.length], bot: 1, ok: 1, w: botW() }), i++;
    H.mem.forEach((m, k) => { m.c = k; });
    H.gid++; H.ph = 'play'; H.inv = [];
    HP = { tg: {} };
    H.g = GAMES[H.mode].init(H, now());
    bump();
    note('');
  }
  function toLobby() {
    if (!H) return;
    settleOpen(true);
    H.mem = H.mem.filter(m => !m.bot && !m.gone); H.ph = 'lobby'; H.g = null; HP = {};
    if (H.solo) { leave(); return; }
    bump();
  }
  function again() {
    if (!H || H.ph !== 'play' || !H.g || H.g.ph !== 'end') return;
    const d = D();
    if (d.S.bal < H.bet) return note(`You need ${fmt(H.bet)} chips to play again.`, 'l');
    const poor = H.mem.filter(m => !m.bot && !m.gone && m.id !== P.me && !m.ok);
    if (poor.length) return note(`${poor.map(m => m.n).join(', ')} can't cover the buy-in.`, 'l');
    if (humans(H) < 2 && soloOver(H.bet)) return;
    H.mem = H.mem.filter(m => !m.gone); H.mem.forEach((m, k) => { m.c = k; });
    H.gid++; HP = { tg: {} }; H.g = GAMES[H.mode].init(H, now());
    bump();
  }
  function pub() { if (!P.room) return; const gf = golfMine(); P.lastGf = JSON.stringify(gf); P.room.presence({ code: P.code, host: 1, un: myName(), s: H, gf }).catch(() => {}); }
  function hostTick() {
    const t = now(); let ch = false;
    const IN = {}; const live = new Set([P.me]);
    if (P.room) for (const p of P.room.peers()) {
      if (p.sameTab || !p.presence || p.presence.code !== P.code || p.presence.host) continue;
      live.add(p.peer); IN[p.peer] = p.presence;
    }
    IN[P.me] = { it: P.it, ok: D().S.bal >= H.bet ? 1 : 0, un: myName(), w: myW() };
    if (H.ph === 'lobby') {
      for (const id in IN) {
        if (memOf(H, id) || (HP.ban && HP.ban.has(id))) continue;
        if (H.mem.length >= H.seats) continue;
        H.mem.push({ id, n: cleanName(IN[id].un, id), ok: IN[id].ok ? 1 : 0, w: okW(IN[id].w) }); ch = true;
        D().tone(660, .08, 'triangle', .05);
      }
      const keep = H.mem.filter(m => m.bot || live.has(m.id));
      if (keep.length !== H.mem.length) { H.mem = keep; ch = true; }
    } else {
      for (const m of H.mem) if (!m.bot) { const g = live.has(m.id) ? 0 : 1; if ((m.gone || 0) !== g) { m.gone = g; ch = true; } }
    }
    for (const m of H.mem) if (!m.bot && IN[m.id]) {
      const n = m.id === P.me ? myName() : cleanName(IN[m.id].un, m.id), ok = IN[m.id].ok ? 1 : 0, w = okW(IN[m.id].w);
      if (m.n !== n || m.ok !== ok || (m.w || '') !== w) { m.n = n; m.ok = ok; m.w = w; ch = true; }
    }
    if (H.ph === 'play' && H.g && GAMES[H.mode].tick(H, IN, t)) ch = true;
    if (ch) bump();
    else if (P.room && H.ph === 'play' && H.mode === 'golf' && JSON.stringify(golfMine()) !== P.lastGf) pub();
  }
  const golfMine = () => P.s && P.s.ph === 'play' && P.s.mode === 'golf' && window.GF ? window.GF.ptMine() : null;
  function bump() {
    H.rev++;
    const t = now();
    if (H.g) { H.g.rm = HP.dl ? Math.max(0, Math.round(HP.dl - t)) : 0; if (H.g.ct && !H.g.ct.r && HP.ctEnd) H.g.ct.left = Math.max(0, Math.round(HP.ctEnd - t)); if (HP.t0 && H.g.ph === 'fly') H.g.el = Math.round(t - HP.t0); }
    pub();
    const lk = JSON.stringify(window.PARTY.lobby()); if (lk !== P.lobK) { P.lobK = lk; D().lobbyPresence && D().lobbyPresence(); }
    P.s = H; P.rev = H.rev; P.recv = t; P.dl = HP.dl || 0;
    onState();
  }

  /* ================= joining ================= */
  async function join(code) {
    const d = D();
    code = String(code || '').trim().toUpperCase();
    if (P.on || P.opening) return;
    if (!okCode(code)) return note('Party codes are 5 letters and numbers, like K7QX2.', 'l');
    if (d.MP && d.MP.on) return note('Finish your head-to-head match first.', 'l');
    if (!d.R) return note('Still connecting to the lobby. Try again in a moment.', 'l');
    P.opening = true; note('Joining party ' + code + '…');
    let room = null; try { room = EMOTE.wrap(await d.R.join('pt-' + code)); } catch (e) { room = null; }
    P.opening = false;
    if (!room) return note('Could not reach that party. Try again.', 'l');
    Object.assign(P, { on: true, host: false, code, room, s: null, rev: -1, it: {}, stake: null, wasIn: false, joinT: now(), hostT: 0, layout: '', lastPres: '' });
    P.me = myId(); H = null; HP = {};
    sendMine(); d.lobbyPresence && d.lobbyPresence(); render();
  }
  function clientTick() {
    const t = now();
    const h = P.room ? P.room.peers().find(p => !p.sameTab && p.presence && p.presence.host && p.presence.code === P.code && p.presence.s && typeof p.presence.s === 'object') : null;
    if (h) {
      P.hostT = t;
      const s = h.presence.s;
      if (s.rev !== P.rev && okState(s)) { P.s = s; P.rev = s.rev; P.recv = t; P.dl = t + num(s.g && s.g.rm, 0); onState(); }
    } else if (t - (P.hostT || P.joinT) > (P.hostT ? 6000 : 9000)) {
      closed(P.hostT ? 'The host left, so the party has ended.' : 'No party with that code is open right now.'); return;
    }
    if (P.s) {
      if (memOf(P.s, P.me)) P.wasIn = true;
      else if (t - P.joinT > 5000) { closed(P.wasIn ? 'You were removed from the party.' : P.s.ph !== 'lobby' ? 'That party has already started.' : 'That party is full.'); return; }
    }
    sendMine();
  }
  function okState(s) { return s && s.c === P.code && okCode(s.c) && MODES[s.mode] && Array.isArray(s.mem) && s.mem.length <= 8 && Number.isInteger(s.gid) && num(s.bet, 0) >= 1 && ['lobby', 'play'].includes(s.ph); }
  function sendMine() {
    if (!P.room || P.host) return;
    const o = { code: P.code, un: myName(), ok: P.s && D().S.bal >= P.s.bet ? 1 : 0, it: P.it, gf: golfMine(), w: myW(), ek: KPpub || undefined };
    const k = JSON.stringify(o); if (k === P.lastPres) return;
    P.lastPres = k; P.room.presence(o).catch(() => {});
  }
  function intent(k, v) { P.it = Object.assign({}, P.it, { [k]: v }); if (P.host) hostTick(); else sendMine(); }
  function closed(why) { settleOpen(true); const r = P.room; reset(); if (r) r.leave().catch(() => {}); note(why, 'l'); render(); }
  function leave() {
    if (!P.on) return;
    settleOpen(!(P.s && P.s.ph === 'play'));
    const r = P.room; reset(); if (r) r.leave().catch(() => {});
    note(''); render();
  }
  function reset() { Object.assign(P, { on: false, host: false, code: '', room: null, s: null, rev: -1, it: {}, stake: null, layout: '', wasIn: false, myPick: null, cashAt: 0, spHand: null, spGid: -1, spK: '', spV: 0, spSent: '', spLc: '', spWild: null, spBad: '' }); H = null; HP = {}; D().lobbyPresence && D().lobbyPresence(); }

  /* ================= chips ================= */
  // real players at the table; the luck games return 85% with friends in, 75% when it is just you and AI
  const humans = s => s && Array.isArray(s.mem) ? s.mem.filter(m => m && !m.bot && !m.gone).length : 0;
  const base = s => humans(s) > 1 ? .85 : .75;
  const soloOver = b => b > D().soloMax() && (note(`Playing against AI only? Buy-ins go up to 20% of your chips, so ${fmt(D().soloMax())} right now. With a real player in there is no limit.`, 'l'), true);
  function stake(key, b, g, extra) {
    if (P.paid[key]) return false; P.paid[key] = 1;
    const d = D(); if (d.S.bal < b) { note(`You need ${fmt(b)} chips to play this one, so you're sitting it out.`, 'l'); return false; }
    d.take(b, g); P.stake = Object.assign({ key, b, g }, extra || {}); return true;
  }
  function payout(m, txt, ref) {
    if (!P.stake) return 0; const st = P.stake; P.stake = null;
    const d = D(); if (d.hr && d.hr() && m > 1 && !st.pvp) m = Math.max(1, m * .92); // high rollers: a bigger house edge on luck games
    if (ref) GSTATS.mute(); else if (!st.pvp || humans(P.s) < 2) d.tag('party');
    const w = d.pay(st.b, m, st.g, !!st.pvp);
    if (m > 1) window.SHOP&&SHOP.tcount&&SHOP.tcount('party');
    if (m > 1 && st.pvp && humans(P.s) > 1 && SHOP.partyWin) SHOP.partyWin();
    if (m > 1) d.winSound(); else if (m < 1) d.loseSound && d.loseSound();
    if (txt) note(txt(w, st.b), m > 1 ? 'w' : m < 1 ? 'l' : '');
    return w;
  }
  // leaving or a closed party: refund a round that never finished (true), or count it as lost (false)
  function settleOpen(refund) { if (P.stake) payout(refund ? 1 : 0, refund ? () => 'Your stake was returned.' : (w, b) => `You left the game and lost your ${fmt(b)} chip buy-in.`, refund); }

  /* ================= the games ================= */
  /* ---- Hot Streak: flip together, ride or bank, an ice card freezes everyone still riding ---- */
  const ICE = 4;
  const SK = {
    deck() { const d = []; [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 10].forEach(v => d.push({ k: 'n', v })); d.push({ k: 'x' }, { k: 'x' }, { k: 'j', v: 15 }); for (let i = 0; i < ICE; i++) d.push({ k: 'i' }); return shuffle(d); },
    init(H, t) {
      const pl = {}; H.mem.forEach(m => { pl[m.id] = { t: 0, rp: 0, st: 'in', bk: 0, lost: 0 }; });
      HP.bold = {}; H.mem.forEach(m => { if (m.bot) HP.bold[m.id] = .45 + Math.random() * .65; });
      HP.dl = t + 1600; return { r: 0, R: 5, ph: 'start', fl: [], n: 0, ice: ICE, pl, k: 0, dc: '' };
    },
    dec(pr, key) { const v = pr && pr.it && pr.it.sk; return v && v.k === key ? (v.b ? 1 : 0) : null; },
    key(H) { return `${H.gid}:${H.g.r}:${H.g.k}`; },
    tick(H, IN, t) {
      const g = H.g;
      if (g.ph === 'end') return false;
      if (g.ph === 'call') {
        const key = SK.key(H), ins = H.mem.filter(m => !m.bot && !m.gone && g.pl[m.id].st === 'in');
        const dc = ins.filter(m => SK.dec(IN[m.id], key) !== null).map(m => m.id).join(',');
        let ch = false; if (dc !== g.dc) { g.dc = dc; ch = true; }
        if (ins.length && ins.every(m => SK.dec(IN[m.id], key) !== null) && HP.dl - t > 700) { HP.dl = t + 700; ch = true; }
        if (t < HP.dl) return ch;
        for (const m of H.mem) {
          const p = g.pl[m.id]; if (p.st !== 'in') continue;
          const b = m.bot ? SK.bot(H, m.id) : m.gone ? p.rp > 0 : SK.dec(IN[m.id], key) === 1;
          if (b) { p.t += p.rp; p.bk = p.rp; p.st = 'bank'; }
        }
        g.dc = '';
        if (!H.mem.some(m => g.pl[m.id].st === 'in')) return SK.roundEnd(g, t, 'bank');
        g.ph = 'flip'; HP.dl = t + 1000; return true;
      }
      if (t < HP.dl) return false;
      if (g.ph === 'start' || g.ph === 'rend') {
        if (g.r >= g.R) return SK.finish(H, g);
        g.r++; HP.deck = SK.deck(); g.fl = []; g.n = HP.deck.length; g.ice = ICE; g.why = '';
        for (const id in g.pl) Object.assign(g.pl[id], { rp: 0, st: 'in', bk: 0, lost: 0 });
        g.ph = 'flip'; HP.dl = t + 1200; return true;
      }
      if (g.ph === 'flip') {
        const c = HP.deck.pop(); g.fl.push(c); g.n = HP.deck.length;
        const ins = Object.values(g.pl).filter(p => p.st === 'in');
        if (c.k === 'i') { g.ice--; ins.forEach(p => { p.lost = p.rp; p.rp = 0; p.st = 'ice'; }); return SK.roundEnd(g, t, 'ice'); }
        ins.forEach(p => { p.rp = c.k === 'x' ? p.rp * 2 : p.rp + c.v; });
        if (!g.n) { ins.forEach(p => { p.t += p.rp; p.bk = p.rp; p.st = 'bank'; }); return SK.roundEnd(g, t, 'deck'); }
        g.k++; g.ph = 'call';
        const humans = H.mem.some(m => !m.bot && !m.gone && g.pl[m.id].st === 'in');
        HP.dl = t + (humans ? 9000 : 1500); return true;
      }
      return false;
    },
    roundEnd(g, t, why) { g.ph = 'rend'; g.why = why; HP.dl = t + 3400; return true; },
    finish(H, g) { return potFinish(H, g, id => g.pl[id].t, false); },
    bot(H, id) {
      const g = H.g, p = g.pl[id]; if (p.rp <= 0 || !g.ice) return false;
      const risk = g.ice / Math.max(1, g.n), gain = 5 + p.rp * .08;
      let bold = HP.bold[id] || 1;
      if (g.r === g.R) {
        const lead = Math.max(0, ...H.mem.filter(m => m.id !== id).map(m => { const q = g.pl[m.id]; return q.t + (q.st === 'in' ? q.rp : 0); }));
        if (p.t + p.rp <= lead) bold *= 2.4; else if (p.t + p.rp > lead + 12) bold *= .5;
      }
      return risk * p.rp > (1 - risk) * gain * bold;
    },
    settle(s) { potSettle(s, 'streak'); },
  };
  function potSettle(s, game) {
    const key = 'g' + s.gid;
    if (s.g.ph !== 'end') { stake(key, s.bet, game, { pvp: 1 }); return; }
    if (P.stake && P.stake.key === key) {
      const m = Math.min(8, Math.max(0, num(s.g.res && s.g.res[P.me], 0)));
      if (m === 0 && D().voidTax) { const wm = (s.g.win || []).map(id => memOf(s, id)).find(x => x && x.w && window.SHOP && SHOP.taxOf(x.w) > 0); if (wm) D().voidTax(s.bet, wm.w, wm.n); }
      payout(m, w => m > 0 ? ((s.g.win || []).length > 1 ? `You tied for the win and take ${fmt(w)} chips.` : `You win the pot: ${fmt(w)} chips!`) : `No luck this time. The pot went to ${winNames(s)}.`);
      if (m > 0) confetti();
      if (game === 'pool' && m > 1) window.SHOP&&SHOP.tcount&&SHOP.tcount('shark');
    }
  }
  function potFinish(H, g, score, low) {
    const v = H.mem.map(m => score(m.id)), best = low ? Math.min(...v) : Math.max(...v), win = H.mem.filter((m, i) => v[i] === best).map(m => m.id);
    const px = potX(H); g.res = {}; H.mem.forEach(m => { g.res[m.id] = win.includes(m.id) ? Math.round(px / win.length * 10000) / 10000 : 0; });
    g.win = win; g.ph = 'end'; HP.dl = 0; return true;
  }
  // AI only fills seats when the host is alone; each AI seat adds half a buy-in to a Spill or Hot Streak pot;
  // with AI seats, a golf win pays the course rate (like solo golf) instead of a buy-in for every AI; real players' buy-ins always count in full
  const GMX = { easy: 1.1, mid: 1.3, hard: 1.7 }, AIX = .5; // an AI seat only puts half a buy-in into the pot
  const potX = s => { if ((s.mode === 'spill' || s.mode === 'streak') && s.mem.some(m => m.bot)) { const h = s.mem.filter(m => !m.bot).length; return Math.round((h + (s.mem.length - h) * AIX) * 100) / 100; } if (s.mode !== 'golf' || !s.mem.some(m => m.bot)) return s.mem.length; const h = s.mem.filter(m => !m.bot).length, lv = (s.g && s.g.lv) || (s.opt && s.opt.lv) || 'mid'; return Math.max(h, GMX[lv] || GMX.mid); };
  const potOf = s => s.bet * potX(s);
  const winNames = s => (s.g.win || []).map(id => { const m = memOf(s, id); return m ? m.n : '?'; }).join(' and ');

  /* ---- Crash: one launch for everyone, each player cashes out on their own ---- */
  const CR = {
    init(H, t) { HP.dl = t + 7000; HP.tg = {}; return { rd: 1, ph: 'bet', pl: {}, hist: [] }; },
    key(H) { return gkey(H, H.g.rd); },
    want(pr, key) { const v = pr && pr.it && pr.it.cr; return v && v.r === key ? v : null; },
    tick(H, IN, t) {
      const g = H.g, key = CR.key(H); let ch = false;
      if (g.ph === 'bet') {
        for (const m of H.mem) {
          if (g.pl[m.id] || m.gone) continue;
          if (m.bot ? Math.random() < .04 : CR.want(IN[m.id], key)) { g.pl[m.id] = { c: 0 }; ch = true; }
        }
        const hs = H.mem.filter(m => !m.bot && !m.gone);
        if (hs.length && hs.every(m => g.pl[m.id]) && HP.dl - t > 1500) { HP.dl = t + 1500; ch = true; }
        if (t < HP.dl) return ch;
        H.mem.forEach(m => { if (m.bot) { g.pl[m.id] = g.pl[m.id] || { c: 0 }; HP.tg[m.id] = Math.min(30, 1.12 + -Math.log(1 - Math.random() * .97) * 1.25); } });
        { const p = 1 - Math.random(); HP.cr = Math.max(1, Math.floor(100 * D().edge(p, base(H)) / p) / 100); }
        HP.t0 = t; HP.dl = 0; g.ph = 'fly'; delete g.cr; return true;
      }
      const cash = late => {
        for (const m of H.mem) {
          const p = g.pl[m.id]; if (!p || p.c || m.bot) continue;
          const v = CR.want(IN[m.id], key), c = v && num(v.c, 0);
          if (c >= 1 && c < HP.cr && (late || c <= Math.exp(K * (t - HP.t0) / 1000) * 1.03 + .03)) { p.c = Math.floor(c * 100) / 100; ch = true; }
        }
      };
      if (g.ph === 'fly') {
        const m = Math.exp(K * (t - HP.t0) / 1000);
        for (const mm of H.mem) { const p = g.pl[mm.id]; if (mm.bot && p && !p.c && HP.tg[mm.id] <= m && HP.tg[mm.id] < HP.cr) { p.c = Math.floor(HP.tg[mm.id] * 100) / 100; ch = true; } }
        cash(false);
        if (m >= HP.cr) { g.ph = 'crash'; g.cr = HP.cr; HP.dl = t + 4800; HP.grace = t + 450; g.hist.unshift(HP.cr); g.hist = g.hist.slice(0, 12); HP.t0 = 0; return true; }
        return ch;
      }
      if (g.ph === 'crash') {
        if (t < HP.grace) cash(true);
        if (t < HP.dl) return ch;
        g.rd++; g.ph = 'bet'; g.pl = {}; delete g.cr; HP.dl = t + 7000; return true;
      }
      return ch;
    },
    settle(s, me) {
      const g = s.g, key = 'c' + gkey(s, g.rd), p = g.pl && g.pl[P.me];
      if (g.ph === 'bet' && P.cashAt && !P.stake) P.cashAt = 0;
      if (g.ph === 'fly' && p) stake(key, s.bet, 'crash');
      if (!P.stake) return;
      if (P.stake.key !== key) { payout(0, (w, b) => `Crashed. You lost ${fmt(b)} chips.`); return; }
      if (p && p.c) { const m = Math.min(p.c, P.cashAt || p.c); payout(m, w => `Cashed out at ${fx(m)} for ${fmt(w)} chips.`); return; }
      if (g.ph === 'crash' && now() - P.recv > 900) payout(0, (w, b) => `Crashed at ${fx(num(g.cr, 1))}. You lost ${fmt(b)} chips.`);
    },
  };
  const fx = m => (m >= 100 ? Math.round(m) : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + '×';

  /* ---- Dice: everyone sets their own target, the host rolls once for the table ---- */
  const dMult = (t, o) => { const ch = o === 'over' ? 100 - t : t; return Math.floor(D().edge(ch / 100, base(P.s)) * 100 / ch * 10000) / 10000; };
  const dOk = v => v && typeof v.t === 'number' && Number.isInteger(v.t) && v.t >= 2 && v.t <= 98 && (v.o === 'over' || v.o === 'under');
  const DC = {
    init(H, t) { HP.dl = t + 45000; return { rd: 1, ph: 'pick', pk: {} }; },
    key(H) { return gkey(H, H.g.rd); },
    tick(H, IN, t) {
      const g = H.g, key = DC.key(H); let ch = false;
      if (g.ph === 'pick') {
        for (const m of H.mem) {
          let p = g.pk[m.id] || null;
          if (m.bot) { if (!p && Math.random() < .015) p = DC.botPick(); }
          else { const v = IN[m.id] && IN[m.id].it && IN[m.id].it.dc; p = v && v.r === key && v.lk && dOk(v) && !m.gone ? { t: v.t, o: v.o } : null; }
          const was = g.pk[m.id];
          if (JSON.stringify(was || null) !== JSON.stringify(p)) { if (p) g.pk[m.id] = p; else delete g.pk[m.id]; ch = true; }
        }
        if (HP.roll || t >= HP.dl) {
          HP.roll = false;
          H.mem.forEach(m => { if (m.bot && !g.pk[m.id]) g.pk[m.id] = DC.botPick(); });
          if (!H.mem.some(m => !m.bot && g.pk[m.id])) { HP.dl = t + 45000; note('Nobody at the table locked in a pick yet.', 'l'); return true; }
          g.v = Math.floor(Math.random() * 10001) / 100; g.ph = 'roll'; HP.dl = t + 2100; return true;
        }
        return ch;
      }
      if (t < HP.dl) return ch;
      if (g.ph === 'roll') { g.ph = 'show'; HP.dl = t + 4200; return true; }
      if (g.ph === 'show') { g.rd++; g.ph = 'pick'; g.pk = {}; delete g.v; HP.dl = t + 45000; return true; }
      return ch;
    },
    botPick() { const o = Math.random() < .5 ? 'over' : 'under', t = 15 + Math.floor(Math.random() * 71); return { t, o }; },
    settle(s, me) {
      const g = s.g, key = 'd' + gkey(s, g.rd), p = g.pk && g.pk[P.me];
      const mine = P.myPick && P.myPick.k === gkey(s, g.rd) ? P.myPick : null;
      if ((g.ph === 'roll' || g.ph === 'show') && p && mine && mine.t === p.t && mine.o === p.o) stake(key, s.bet, 'dice', { pk: { t: p.t, o: p.o } });
      if (!P.stake) return;
      if (P.stake.key !== key) { payout(1, () => 'Your stake was returned.', true); return; }
      if (g.ph === 'show' && typeof g.v === 'number') {
        const k = P.stake.pk, win = k.o === 'over' ? g.v > k.t : g.v < k.t, m = win ? dMult(k.t, k.o) : 0;
        payout(m, (w, b) => win ? `Rolled ${g.v.toFixed(2)}. Your ${k.o} ${k.t} hits: +${fmt(w)} chips.` : `Rolled ${g.v.toFixed(2)}. Your ${k.o} ${k.t} missed. Lost ${fmt(b)} chips.`);
      }
    },
  };

  /* ---- Mini Golf: everyone on the same hole, one putt each in turn; fewest strokes wins ---- */
  const LVS = { easy: 'Easy', mid: 'Medium', hard: 'Hard' };
  const okGf = f => f && Array.isArray(f.s) && f.s.length === 5 && f.s.every(v => Number.isInteger(v) && v >= 0 && v <= 8) && Number.isInteger(f.h) && f.h >= 0 && f.h < 5 && Number.isInteger(f.k) && f.k >= 0 && f.k <= 8 && [0, 1, 2, 3, 4, 5].includes(f.m) && (f.b == null || (Array.isArray(f.b) && (f.b.length === 2 || f.b.length === 3) && f.b.every(v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 60)));
  const GO = {
    init(H, t) {
      const lv = LVS[H.opt && H.opt.lv] ? H.opt.lv : 'mid', ord = H.mem.map(m => m.id), g = { lv, hole: 0, ord, turn: ord[0], k: {}, sc: {}, bb: {}, bm: {}, ph: 'tee' };
      ord.forEach(id => { g.k[id] = 0; g.sc[id] = [0, 0, 0, 0, 0]; });
      HP.plan = {}; HP.gf = {}; H.mem.forEach(m => { if (m.bot) HP.plan[m.id] = window.GF.ptPlan(lv); });
      HP.dl = t + 4500; return g;
    },
    tick(H, IN, t) {
      const g = H.g, GF = window.GF; let ch = false;
      if (g.ph === 'end') return false;
      for (const m of H.mem) {
        if (m.bot) continue;
        const f = m.id === P.me ? GF.ptMine() : IN[m.id] && IN[m.id].gf; if (!okGf(f)) continue;
        HP.gf[m.id] = f;
        if (f.h === g.hole) { if (g.k[m.id] !== f.k) { g.k[m.id] = f.k; ch = true; } const v = f.s[g.hole]; if (v && !g.sc[m.id][g.hole]) { g.sc[m.id][g.hole] = v; ch = true; } }
      }
      if (g.ph === 'tee') { if (t < HP.dl) return ch; GO.tees(H, g); g.ph = 'play'; GO.at(g, g.turn, t); return true; }
      if (g.ph === 'hend') {
        if (t < HP.dl) return ch;
        if (g.hole >= 4) return potFinish(H, g, id => g.sc[id].reduce((a, b) => a + b, 0), true);
        g.hole++; g.ord.forEach(id => { g.k[id] = 0; }); g.bm = {}; GO.tees(H, g);
        g.turn = g.ord[g.hole % g.ord.length]; g.ph = 'play'; GO.at(g, g.turn, t); return true;
      }
      const cur = memOf(H, g.turn);
      if (!cur) return GO.next(H, g, t);
      if (g.sc[cur.id][g.hole]) return GO.next(H, g, t);
      if (cur.bot) {
        if (!HP.bs) { HP.bs = { at: t + 800 + Math.random() * 900 }; return ch; }
        if (!HP.bs.shot && t >= HP.bs.at) {
          const plan = HP.plan[cur.id][g.hole], pos = g.bb[cur.id] || GF.ptTee(g.hole);
          g.bb[cur.id] = GF.ptBotStep(g.hole, pos[0], pos[1], plan - g.k[cur.id]); g.k[cur.id]++; g.bm[cur.id] = 1;
          HP.bs.shot = 1; HP.bs.end = t + 1500; return true;
        }
        if (HP.bs.shot && t >= HP.bs.end) {
          if (g.k[cur.id] >= HP.plan[cur.id][g.hole]) { g.sc[cur.id][g.hole] = g.k[cur.id]; g.bm[cur.id] = 3; } else g.bm[cur.id] = 0;
          return GO.next(H, g, t);
        }
        return ch;
      }
      const f = HP.gf[cur.id];
      if (cur.gone || t - HP.tt > 80000) { g.sc[cur.id][g.hole] = GF.MAXS; return GO.next(H, g, t); }
      if (f && f.h === g.hole && f.k > HP.k0 && f.m === 0) return GO.next(H, g, t);
      return ch;
    },
    tees(H, g) { const tee = window.GF.ptTee(g.hole); H.mem.forEach(m => { if (m.bot) g.bb[m.id] = tee.slice(); }); },
    at(g, id, t) { HP.k0 = g.k[id] || 0; HP.tt = t; HP.bs = null; },
    next(H, g, t) {
      const n = g.ord.length, i0 = Math.max(0, g.ord.indexOf(g.turn));
      for (let j = 1; j <= n; j++) { const id = g.ord[(i0 + j) % n]; if (!g.sc[id][g.hole]) { g.turn = id; GO.at(g, id, t); return true; } }
      g.turn = ''; g.ph = 'hend'; HP.dl = t + 4200; HP.bs = null; return true;
    },
    settle(s) { potSettle(s, 'golf'); },
  };
  function golfRows(s) {
    const g = s.g, peers = P.room ? P.room.peers() : [];
    return s.mem.map(m => {
      const base = { id: m.id, n: m.n, c: colOf(m), bot: m.bot ? 1 : 0 };
      if (m.bot) { const done = g.sc[m.id] && g.sc[m.id][g.hole]; return Object.assign(base, { s: g.sc[m.id] || [], k: g.k[m.id] || 0, h: g.hole, b: done ? null : g.bb[m.id] || null, m: g.bm[m.id] || 0 }); }
      if (m.id === P.me) return Object.assign(base, { s: g.sc[m.id] || [], k: g.k[m.id] || 0, h: g.hole, b: null, m: 0 });
      const pr = peers.find(p => p.peer === m.id), f = pr && pr.presence && pr.presence.gf;
      if (!okGf(f)) return Object.assign(base, { s: g.sc[m.id] || [], k: g.k[m.id] || 0, h: g.hole, b: null, m: 0 });
      return Object.assign(base, { s: f.s, k: f.k, h: f.h, b: f.b, m: f.m, t: f.t });
    });
  }

  /* ---- Pool: one shot each, in turn, on one shared table; most balls potted wins ---- */
  const r1 = v => Math.round(v * 10) / 10;
  const PO = {
    init(H, t) {
      const d = D(); d.qRack(); Object.assign(d.Q, { state: 'aim', shot: 0, cueIn: false, aim: null });
      HP.pq = {}; HP.dl = t + 1200; HP.tt = 0;
      const sc = {}; H.mem.forEach(m => { sc[m.id] = 0; });
      return { ord: H.mem.map(m => m.id), turn: H.mem[0].id, sc, st: 'aim', b: PO.balls(), sn: 0, ph: 'play', sh: '', pot: 0, last: null };
    },
    balls() { return D().Q.balls.map(b => [r1(b.x), r1(b.y), b.in ? 1 : 0]); },
    tick(H, IN, t) {
      const g = H.g, Q = D().Q; let ch = false;
      if (g.ph === 'end') return false;
      if (g.st === 'roll') { const nb = PO.balls(); if (JSON.stringify(nb) !== JSON.stringify(g.b)) { g.b = nb; ch = true; } return ch; }
      const cur = memOf(H, g.turn); if (!cur || cur.gone) { PO.next(H, g, t); return true; }
      if (t < HP.dl) return ch;
      if (cur.bot) {
        if (!HP.bt) HP.bt = t + 700 + Math.random() * 900;
        if (t >= HP.bt) { HP.bt = 0; const v = PO.bot(); PO.fire(g, v[0], v[1], cur.id); return true; }
        return ch;
      }
      if (!HP.tt) HP.tt = t;
      const v = cur.id === P.me ? HP.mine : IN[cur.id] && IN[cur.id].it && IN[cur.id].it.pq;
      if (v && num(v.n, 0) > (HP.pq[cur.id] || 0) && v.k === `${H.gid}:${g.sn}` && isFinite(v.vx) && isFinite(v.vy)) { HP.pq[cur.id] = v.n; HP.mine = null; PO.fire(g, v.vx, v.vy, cur.id); return true; }
      if (t - HP.tt > 30000) { const w = PO.bot(.6); PO.fire(g, w[0] * .45, w[1] * .45, cur.id); g.last = { k: 'clock', id: cur.id }; return true; }
      return ch;
    },
    fire(g, vx, vy, id) {
      const Q = D().Q, sp = Math.hypot(vx, vy) || 1, k = sp > 1000 ? 1000 / sp : 1, cue = Q.balls[0];
      cue.vx = vx * k; cue.vy = vy * k; Object.assign(Q, { shot: 0, cueIn: false, state: 'roll', aim: null });
      g.st = 'roll'; g.sh = id; g.pot = 0; HP.tt = 0; D().tone(300, .05, 'triangle', .06);
    },
    pot(b) { if (!P.host || !H || !H.g || H.mode !== 'pool') return; const g = H.g; g.sc[g.sh] = (g.sc[g.sh] || 0) + 1; g.pot++; D().tone(520 + g.pot * 70, .12, 'triangle', .06); poolBurst(b); },
    end(cue) {
      if (!P.host || !H || !H.g || H.mode !== 'pool') return; const Q = D().Q, g = H.g, t = now();
      let scr = false;
      if (Q.cueIn) { scr = true; Q.cueIn = false; cue.in = false; cue.x = Q.W * .27; cue.y = Q.H / 2; cue.vx = cue.vy = 0; while (Q.balls.some(b => b !== cue && !b.in && Math.hypot(b.x - cue.x, b.y - cue.y) < Q.br * 2.2)) cue.y += Q.br * 2.2; }
      g.last = { k: scr ? 'scratch' : g.pot ? 'pot' : 'miss', id: g.sh, n: g.pot };
      g.b = PO.balls(); Q.state = 'aim';
      if (!Q.balls.some(b => b.n && !b.in)) { g.st = 'aim'; potFinish(H, g, id => g.sc[id], false); bump(); return; }
      g.st = 'aim'; g.sn++; PO.next(H, g, t); bump();
    },
    next(H, g, t) { const n = g.ord.length, i = Math.max(0, g.ord.indexOf(g.turn)); g.turn = g.ord[(i + 1) % n]; HP.tt = 0; HP.bt = 0; HP.dl = t + 800; },
    // the AI lines up the easiest pot it can see: a clear path to a ghost-ball spot, then to a pocket
    bot(skill) {
      const d = D(), Q = d.Q, r = Q.br, cue = Q.balls[0], pk = d.qPk(), live = Q.balls.filter(b => b.n && !b.in);
      const clear = (ax, ay, bx, by, skip) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1; for (const o of Q.balls) { if (o.in || o === cue || skip.includes(o)) continue; const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy) / (L * L))); if (Math.hypot(ax + dx * t - o.x, ay + dy * t - o.y) < r * 2.05) return false; } return true; };
      let best = null;
      for (const b of live) for (const p of pk) {
        const dx = p[0] - b.x, dy = p[1] - b.y, dp = Math.hypot(dx, dy), gx = b.x - dx / dp * r * 2, gy = b.y - dy / dp * r * 2;
        const cx = gx - cue.x, cy = gy - cue.y, cd = Math.hypot(cx, cy); if (cd < r) continue;
        const cut = Math.acos(Math.max(-1, Math.min(1, (cx * dx + cy * dy) / (cd * dp)))); if (cut > 1.2) continue;
        if (!clear(cue.x, cue.y, gx, gy, [b]) || !clear(b.x, b.y, p[0], p[1], [b])) continue;
        const sc = cut * 1.8 + cd / 380 + dp / 420; if (!best || sc < best.s) best = { s: sc, a: Math.atan2(cy, cx), d: cd + dp * 1.4 };
      }
      if (!best) { const b = live.slice().sort((a, c) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(c.x - cue.x, c.y - cue.y))[0] || { x: Q.W / 2, y: Q.H / 2 }; best = { a: Math.atan2(b.y - cue.y, b.x - cue.x), d: 400 }; }
      const err = (skill || 1) * (.012 + Math.random() * .03) * (Math.random() < .5 ? -1 : 1), a = best.a + err, sp = Math.max(260, Math.min(950, 240 + best.d * 1.25));
      return [Math.cos(a) * sp, Math.sin(a) * sp];
    },
    settle(s) { potSettle(s, 'pool'); },
  };
  function poolBurst(b) { const cv = $('qc'), Q = D().Q; if (!cv || !cv.isConnected || !shown) return; const p = D().qPk().reduce((a, q) => Math.hypot(b.x - q[0], b.y - q[1]) < Math.hypot(b.x - a[0], b.y - a[1]) ? q : a), r = cv.getBoundingClientRect(); D().burst(r.left + p[0] / Q.W * r.width, r.top + p[1] / Q.H * r.height, 22, ['#ffd84d', '#ffffff', '#c6f42d'], 'spark', 200); }
  window.PQ = {
    on: false, host: false,
    can() { const s = P.s, g = s && s.g; return !!(s && s.mode === 'pool' && s.ph === 'play' && g && g.ph !== 'end' && g.st === 'aim' && g.turn === P.me && D().Q.state === 'aim' && P.pqWait !== `${s.gid}:${g.sn}`); },
    shot(vx, vy) {
      if (!window.PQ.can()) return; const s = P.s, g = s.g; P.pqn = (P.pqn || 0) + 1;
      const v = { n: P.pqn, k: `${s.gid}:${g.sn}`, vx: Math.round(vx), vy: Math.round(vy) };
      if (P.host) { HP.mine = v; hostTick(); } else { intent('pq', v); P.pqWait = v.k; D().Q.state = 'roll'; D().tone(300, .05, 'triangle', .06); }
    },
    pot: b => PO.pot(b), end: c => PO.end(c),
  };
  // a guest's table follows the host's
  function poolFollow(s) {
    const d = D(), Q = d.Q, g = s.g; if (!g || !Array.isArray(g.b) || g.b.length !== Q.balls.length) return;
    const k = `${s.gid}:${g.sn}`;
    if (P.pqWait && P.pqWait !== k) P.pqWait = '';
    if (P.pqWait === k && g.st === 'aim') { Q.state = 'roll'; } else Q.state = g.st === 'roll' ? 'roll' : g.ph === 'end' ? 'done' : 'aim';
    let pots = 0;
    g.b.forEach((a, i) => { const b = Q.balls[i]; if (!Array.isArray(a) || !isFinite(a[0]) || !isFinite(a[1])) return; b.tx = a[0]; b.ty = a[1]; if (a[2] && !b.in && b.n) pots++; b.in = !!a[2]; if (g.st !== 'roll') { b.x = a[0]; b.y = a[1]; } });
    if (pots) d.tone(560 + pots * 60, .12, 'triangle', .06);
  }
  function poolLerp(dt) { const Q = D().Q, a = 1 - Math.exp(-dt * 18); for (const b of Q.balls) if (typeof b.tx === 'number') { b.x += (b.tx - b.x) * a; b.y += (b.ty - b.y) * a; } }

  /* ---- Spill: a shedding card game. Match the color or the symbol; first to empty their hand takes the pot ----
     Hands stay private: the host seals each player's hand with a key only that player can open
     (ECDH P-256 key agreement, then AES-GCM), so the shared table only ever shows how many cards people hold. */
  const SPC = { l: ['Lime', '#c6f42d', '#5a8a00'], s: ['Sky', '#29d3ff', '#0b86c2'], f: ['Flame', '#ff7a3d', '#e0441a'], v: ['Violet', '#b46dff', '#7d36d8'] };
  const SPCT = 4500; // how long the Last card / Catch race stays open
  const SPK = 'lsfv', SPT = 25000, SPMAX = 600;
  const spCard = c => typeof c === 'string' && /^([lsfv][0-9SRD]|x[WF])$/.test(c);
  const spOk = (c, top, col) => c[0] === 'x' || c[0] === col || (top[0] !== 'x' && c[1] === top[1]);
  const spDeck = () => { const d = []; for (const c of SPK) { d.push(c + '0'); for (const v of '123456789SRD') d.push(c + v, c + v); } for (let i = 0; i < 4; i++) d.push('xW', 'xF'); return shuffle(d); };
  const spName = c => c === 'xW' ? 'Wild' : c === 'xF' ? 'Wild +4' : `${SPC[c[0]][0]} ${c[1] === 'S' ? 'Block' : c[1] === 'R' ? 'Flip' : c[1] === 'D' ? '+2' : c[1]}`;
  const SPV = '0123456789SRDWF';
  const spSort = h => h.slice().sort((a, b) => ('lsfvx'.indexOf(a[0]) - 'lsfvx'.indexOf(b[0])) || (SPV.indexOf(a[1]) - SPV.indexOf(b[1])));
  // keys
  const b64 = u => { let s = ''; const a = new Uint8Array(u); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  const ECA = { name: 'ECDH', namedCurve: 'P-256' };
  let KP = null, KPpub = '';
  const AES = {};
  if (window.crypto && crypto.subtle) crypto.subtle.generateKey(ECA, false, ['deriveKey']).then(async k => { KP = k; KPpub = b64(await crypto.subtle.exportKey('raw', k.publicKey)); if (P.on && !P.host) sendMine(); }).catch(() => {});
  function aesFor(pub) {
    if (!KP || typeof pub !== 'string' || pub.length < 40 || pub.length > 120) return null;
    if (!AES[pub]) AES[pub] = Promise.resolve().then(() => crypto.subtle.importKey('raw', unb64(pub), ECA, false, []))
      .then(pk => crypto.subtle.deriveKey({ name: 'ECDH', public: pk }, KP.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])).catch(() => null);
    return AES[pub];
  }
  async function spSeal() {
    if (HP.sealing) { HP.reseal = 1; return; }
    const hp = HP; hp.sealing = 1;
    try {
      do {
        hp.reseal = 0;
        const g = H && H.g; if (!g || H.mode !== 'spill' || HP !== hp) break;
        const gid = H.gid; let ch = false;
        for (const m of H.mem) {
          if (m.bot || m.id === P.me) continue;
          const v = hp.hv[m.id]; if (g.hx[m.id] && g.hx[m.id].v === v) continue;
          const kp = aesFor(hp.ek[m.id]); if (!kp) continue;
          const key = await kp; if (!key) continue;
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ g: gid, v, h: hp.hands[m.id] })));
          if (!H || H.g !== g || HP !== hp) return;
          if (hp.hv[m.id] !== v) { hp.reseal = 1; continue; }
          g.hx[m.id] = { v, i: b64(iv), c: b64(ct) }; ch = true;
        }
        if (ch) bump();
      } while (hp.reseal);
    } catch (e) { /* a failed seal is retried on the next hand change */ } finally { hp.sealing = 0; }
  }
  const SP = {
    init(H, t) {
      HP.deck = spDeck(); HP.disc = []; HP.hands = {}; HP.hv = {}; HP.ek = {}; HP.drawn = null;
      const ord = H.mem.map(m => m.id);
      const g = { ph: 'deal', ord, turn: '', dir: 1, top: '', col: '', n: {}, dk: 0, tk: 0, k: 0, dr: 0, lc: {}, ev: { a: 'deal' }, pile: [], hx: {}, ek: KPpub };
      ord.forEach(id => { HP.hands[id] = HP.deck.splice(-7); HP.hv[id] = 1; g.n[id] = 7; });
      let top = HP.deck.pop(); while (!/^[lsfv][0-9]$/.test(top)) { HP.deck.unshift(top); top = HP.deck.pop(); }
      HP.disc.push(top); g.top = top; g.col = top[0]; g.pile = [[top, top[0], 0]]; g.dk = HP.deck.length;
      g.turn = ord[Math.floor(Math.random() * ord.length)];
      HP.dl = t + 2800;
      Promise.resolve().then(spSeal);
      return g;
    },
    key(H) { return `${H.gid}:${H.g.tk}`; },
    tick(H, IN, t) {
      const g = H.g; if (g.ph === 'end') return false;
      for (const m of H.mem) if (!m.bot && m.id !== P.me && IN[m.id] && typeof IN[m.id].ek === 'string' && IN[m.id].ek !== HP.ek[m.id]) { HP.ek[m.id] = IN[m.id].ek; Promise.resolve().then(spSeal); }
      if (g.ph === 'deal') { if (t < HP.dl) return false; g.ph = 'play'; SP.at(H, g, t); return true; }
      const cc = SP.ctTick(H, g, IN, t);
      const cur = memOf(H, g.turn); if (!cur) return SP.adv(H, g, 1, t);
      if (cur.bot) return (t >= HP.bt ? SP.bot(H, g, cur.id, t) : false) || cc;
      if (cur.gone && HP.dl - t > 3000) HP.dl = t + 3000;
      const pr = IN[cur.id], a = pr && pr.it && pr.it.sp;
      if (a && a.k === SP.key(H) && SP.act(H, g, cur.id, a, t)) return true;
      if (t >= HP.dl) { if (g.dr) SP.keep(H, g, cur.id, t, 1); else SP.draw(H, g, cur.id, t, 1); return true; }
      return cc;
    },
    act(H, g, id, a, t) {
      if (a.a === 'd') { if (g.dr) return false; SP.draw(H, g, id, t, 0); return true; }
      if (a.a === 'k') { if (!g.dr) return false; SP.keep(H, g, id, t, 0); return true; }
      if (a.a !== 'p' || !spCard(a.c)) return false;
      const h = HP.hands[id], c = a.c;
      if (!h.includes(c) || !spOk(c, g.top, g.col) || (g.dr && c !== HP.drawn)) return false;
      if (c[0] === 'x' && !(typeof a.col === 'string' && a.col.length === 1 && SPK.includes(a.col))) return false;
      SP.play(H, g, id, c, a.col, t); return true;
    },
    pull(g) {
      if (!HP.deck.length) { const top = HP.disc.pop(); HP.deck = shuffle(HP.disc); HP.disc = [top]; }
      const c = HP.deck.pop() || null; g.dk = HP.deck.length; return c;
    },
    give(g, id, n) { let k = 0; for (let i = 0; i < n; i++) { const c = SP.pull(g); if (!c) break; HP.hands[id].push(c); k++; } if (k) { HP.hv[id]++; g.n[id] = HP.hands[id].length; g.lc[id] = 0; } return k; },
    draw(H, g, id, t, auto) {
      const k = SP.give(g, id, 1), c = k ? HP.hands[id][HP.hands[id].length - 1] : null;
      g.ev = { id, a: 'd', auto: auto ? 1 : 0 };
      Promise.resolve().then(spSeal);
      if (c && !auto && spOk(c, g.top, g.col)) { g.dr = 1; HP.drawn = c; g.tk++; const m = memOf(H, id); if (m && !m.bot) HP.dl = t + Math.min(SPT, Math.max(9000, HP.dl - t)); else HP.bt = t + 700 + Math.random() * 600; return true; }
      return SP.adv(H, g, 1, t);
    },
    keep(H, g, id, t, auto) { g.ev = { id, a: 'k', auto: auto ? 1 : 0 }; return SP.adv(H, g, 1, t); },
    play(H, g, id, c, col, t) {
      const h = HP.hands[id]; h.splice(h.indexOf(c), 1); HP.hv[id]++; g.n[id] = h.length;
      HP.disc.push(c); g.top = c; g.col = c[0] === 'x' ? col : c[0]; g.dr = 0; HP.drawn = null; g.k++;
      g.pile = g.pile.concat([[c, g.col, Math.round(Math.random() * 30 - 15)]]).slice(-4);
      const ev = g.ev = { id, a: 'p', c, col: g.col };
      Promise.resolve().then(spSeal);
      if (!h.length) return potFinish(H, g, x => g.n[x], true);
      if (h.length === 1) SP.ctOpen(H, g, id, t);
      if (g.k >= SPMAX) return potFinish(H, g, x => g.n[x], true);
      const v = c[1], two = g.ord.length === 2;
      if (v === 'S') { ev.hit = SP.nx(g, 1); return SP.adv(H, g, 2, t); }
      if (v === 'R') { if (two) { ev.hit = SP.nx(g, 1); return SP.adv(H, g, 2, t); } g.dir *= -1; return SP.adv(H, g, 1, t); }
      if (v === 'D' || v === 'F') { const nx = SP.nx(g, 1); ev.hit = nx; ev.x = SP.give(g, nx, v === 'D' ? 2 : 4); return SP.adv(H, g, 2, t); }
      return SP.adv(H, g, 1, t);
    },
    // someone is down to one card: they race to tap Last card!, everyone else races to tap Catch!
    ctOpen(H, g, id, t) {
      HP.ctn = (HP.ctn || 0) + 1; g.lc[id] = 0;
      g.ct = { id, n: HP.ctn, k: `${H.gid}:${HP.ctn}` }; HP.ctEnd = t + SPCT; HP.ctClear = 0;
      const me = memOf(H, id); HP.ctBots = [];
      // AI calls its own last card quickly; any slower and a fast clicker catches it every time and wins most games
      if (me && me.bot && Math.random() < .97) HP.ctBots.push({ id, at: t + 300 + Math.random() * 450, safe: 1 });
      for (const m of H.mem) if (m.bot && m.id !== id && Math.random() < .6) HP.ctBots.push({ id: m.id, at: t + 1500 + Math.random() * 2200, safe: 0 });
      HP.ctBots.sort((a, b) => a.at - b.at);
    },
    ctTick(H, g, IN, t) {
      const ct = g.ct; if (!ct) return false;
      if (ct.r) { if (t >= HP.ctClear) { g.ct = null; return true; } return false; }
      const hit = id => { const pr = IN[id]; return !!(pr && pr.it && pr.it.ct === ct.k); };
      let r = null, by = '';
      if (num(g.n[ct.id], 0) !== 1) { g.ct = null; return true; }
      const own = memOf(H, ct.id);
      if (own && !own.bot && !own.gone && hit(ct.id)) r = 'safe';
      if (!r) { const c = H.mem.find(m => !m.bot && !m.gone && m.id !== ct.id && hit(m.id)); if (c) { r = 'caught'; by = c.id; } }
      if (!r && HP.ctBots.length && t >= HP.ctBots[0].at) { const b = HP.ctBots[0]; r = b.safe ? 'safe' : 'caught'; by = b.safe ? '' : b.id; }
      if (!r && t >= HP.ctEnd) r = 'none';
      if (!r) return false;
      if (r === 'caught') { ct.x = SP.give(g, ct.id, 2); Promise.resolve().then(spSeal); } else g.lc[ct.id] = 1;
      ct.r = r; ct.by = by; HP.ctClear = t + 2400; return true;
    },
    nx(g, k) { const o = g.ord, i = Math.max(0, o.indexOf(g.turn)); return o[(((i + g.dir * k) % o.length) + o.length) % o.length]; },
    adv(H, g, k, t) { g.turn = SP.nx(g, k); g.tk++; g.dr = 0; HP.drawn = null; SP.at(H, g, t); return true; },
    at(H, g, t) { const m = memOf(H, g.turn); HP.dl = !m || m.bot ? 0 : t + (m.gone ? 3000 : SPT); HP.bt = t + 800 + Math.random() * 900; },
    bot(H, g, id, t) {
      const h = HP.hands[id];
      if (g.dr) { const c = HP.drawn; if (c && spOk(c, g.top, g.col) && (c[0] !== 'x' || h.length <= 3 || Math.random() < .7)) SP.play(H, g, id, c, SP.bcol(h, c), t); else SP.keep(H, g, id, t, 0); return true; }
      const ok = h.filter(c => spOk(c, g.top, g.col));
      if (!ok.length) return SP.draw(H, g, id, t, 0);
      const c = SP.pick(g, id, h, ok);
      SP.play(H, g, id, c, SP.bcol(h, c), t); return true;
    },
    pick(g, id, h, ok) {
      const nn = g.n[SP.nx(g, 1)], cnt = {}; for (const c of h) if (c[0] !== 'x') cnt[c[0]] = (cnt[c[0]] || 0) + 1;
      const sc = c => {
        const v = c[1]; let s;
        if (c[0] === 'x') s = c === 'xF' ? (nn <= 2 ? 70 : 4) : (nn <= 1 ? 35 : 2);
        else {
          s = 20 + (cnt[c[0]] || 0) * 4 + (/\d/.test(v) ? Number(v) * .6 : 0);
          if (v === 'D' || v === 'S') s += nn <= 2 ? 45 : 7; else if (v === 'R') s += nn <= 2 ? 25 : 4;
          if (c[0] !== g.col) s += (cnt[c[0]] || 0) > (cnt[g.col] || 0) ? 6 : -5;
        }
        return s + Math.random() * 3;
      };
      return ok.slice().sort((a, b) => sc(b) - sc(a))[0];
    },
    bcol(h, c) { const cnt = {}; for (const x of h) if (x !== c && x[0] !== 'x') cnt[x[0]] = (cnt[x[0]] || 0) + 1; const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; return best || SPK[Math.floor(Math.random() * 4)]; },
    settle(s) { potSettle(s, 'spill'); },
  };
  // a player's own hand: the host reads it straight from the deck; everyone else opens the sealed copy
  function spHand(s) {
    if (P.host) return H && HP.hands && H.gid === s.gid ? HP.hands[P.me] || [] : null;
    return P.spGid === s.gid ? P.spHand : null;
  }
  function spOpen(s) {
    const g = s.g, x = g && g.hx && g.hx[P.me]; if (P.host || !x || !g.ek || typeof x.i !== 'string' || typeof x.c !== 'string') return;
    const k = s.gid + ':' + x.v + ':' + x.c.slice(0, 12); if (P.spK === k || P.spBusy === k || P.spBad === k) return;
    const kp = aesFor(g.ek); if (!kp) return; P.spBusy = k;
    kp.then(key => key ? crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(x.i) }, key, unb64(x.c)) : null)
      .then(buf => {
        if (!buf) { P.spBad = k; return; }
        const o = JSON.parse(new TextDecoder().decode(buf));
        if (o.g !== s.gid || !Array.isArray(o.h) || (P.spGid === o.g && num(P.spV, 0) > o.v)) return;
        P.spHand = o.h.filter(spCard); P.spGid = o.g; P.spV = o.v; P.spK = k; update();
      }).catch(() => { P.spBad = k; }).finally(() => { if (P.spBusy === k) P.spBusy = ''; });
  }
  const GAMES = { streak: SK, spill: SP, crash: CR, dice: DC, golf: GO, pool: PO };

  /* ================= state arrives ================= */
  function onState() {
    const s = P.s; if (!s) return;
    const me = memOf(s, P.me);
    if (P.msg && /^Joining party/.test(P.msg) && me) note('');
    if (s.ph === 'play' && s.g && me && GAMES[s.mode]) { GAMES[s.mode].settle(s, me); engines(s); }
    else if (s.ph === 'lobby' && P.stake) settleOpen(true);
    if (!(s.ph === 'play' && s.mode === 'pool')) window.PQ.on = false;
    sounds(s);
    render();
    finCheck(s);
  }
  /* the round's winner swings their weapon: a full finisher for pot games, a short one for crash and dice */
  function finCheck(s) {
    const g = s.g; if (!g || s.ph !== 'play' || !window.SHOP || !SHOP.finisher) return;
    let ids = null, key = '', short = false;
    if ((s.mode === 'streak' || s.mode === 'spill' || s.mode === 'golf' || s.mode === 'pool') && g.ph === 'end' && Array.isArray(g.win) && g.win.length) { ids = g.win; key = 'p' + s.gid; }
    else if (s.mode === 'crash' && g.ph === 'crash' && g.pl) { const c = Object.keys(g.pl).filter(id => num(g.pl[id].c, 0) > 1).sort((a, b) => num(g.pl[b].c, 0) - num(g.pl[a].c, 0)); if (c.length) { ids = c.slice(0, 1); key = 'c' + gkey(s, g.rd); short = true; } }
    else if (s.mode === 'dice' && g.ph === 'show' && typeof g.v === 'number' && g.pk) { const c = Object.keys(g.pk).filter(id => { const p = g.pk[id]; return p && (p.o === 'over' ? g.v > p.t : g.v < p.t); }).sort((a, b) => dMult(g.pk[b].t, g.pk[b].o) - dMult(g.pk[a].t, g.pk[a].o)); if (c.length) { ids = c.slice(0, 1); key = 'd' + gkey(s, g.rd); short = true; } }
    if (!ids || P.finKey === key) return; P.finKey = key;
    const m = ids.map(id => memOf(s, id)).find(m => m && okW(m.w)); if (!m) return;
    setTimeout(() => SHOP.finisher(m.w, m.n, { mine: m.id === P.me, short }), short ? 250 : 700);
  }
  // golf and pool run on the casino's own 3D course and pool table
  function engines(s) {
    const g = s.g, GF = window.GF;
    if (s.mode === 'golf' && GF) {
      if (P.gfGid !== s.gid) { P.gfGid = s.gid; P.gfEnd = 0; GF.ptBegin({ me: P.me, lv: g.lv, bet: s.bet }); }
      GF.ptSync({ turn: g.turn, hole: g.hole, hend: g.ph === 'hend' || g.ph === 'end', pl: golfRows(s) });
      if (g.ph === 'end' && P.gfEnd !== s.gid) {
        P.gfEnd = s.gid; const mine = (g.win || []).includes(P.me), tot = id => (g.sc[id] || []).reduce((a, b) => a + b, 0);
        GF.ptEnd(mine ? (g.win.length > 1 ? 'You tied for the win!' : 'You win the pot!') : `${winNames(s)} ${g.win.length > 1 ? 'tie' : 'wins'}`, `${tot(g.win[0])} strokes · ${fmt(potOf(s))} chip pot`, mine);
      }
    }
    if (s.mode === 'pool') {
      window.PQ.on = true; window.PQ.host = P.host;
      if (P.poGid !== s.gid) { P.poGid = s.gid; P.pqWait = ''; if (!P.host) { D().qRack(); D().Q.aim = null; } }
      if (!P.host) poolFollow(s);
      else if (g.ph === 'end') D().Q.state = 'done';
    }
  }
  let lastSnd = '';
  function sounds(s) {
    const d = D(), g = s.g; if (!g || s.ph !== 'play') { lastSnd = ''; return; }
    const k = s.mode + s.gid + ':' + (g.r || g.rd) + ':' + g.ph + ':' + (g.fl ? g.fl.length : 0) + ':' + (g.tk || 0) + ':' + (g.ct ? g.ct.n + (g.ct.r || '') : '');
    if (k === lastSnd) return; const was = lastSnd; lastSnd = k; if (!was) return;
    if (s.mode === 'streak') {
      const c = g.fl && g.fl[g.fl.length - 1];
      if (g.ph === 'call' && c) { if (c.k === 'x' || c.k === 'j') { d.tone(660, .1, 'square', .05); setTimeout(() => d.tone(990, .16, 'square', .05), 90); } else d.tone(420 + c.v * 30, .09, 'triangle', .06); }
      else if (g.ph === 'rend' && g.why === 'ice') { d.tone(1400, .25, 'sine', .04); setTimeout(() => d.tone(220, .35, 'sawtooth', .03), 120); shake(); }
    } else if (s.mode === 'spill') {
      const e = g.ev || {};
      if (g.ph === 'play' && e.a === 'p') { const big = /[SRDF]/.test(e.c[1]); d.tone(big ? 300 : 460, .08, 'triangle', .06); setTimeout(() => d.tone(big ? 620 : 700, .1, 'triangle', .05), 70); if (e.hit === P.me && e.x) shake(); }
      else if (e.a === 'd') d.tone(330, .07, 'sine', .05);
      if (g.ph === 'play' && g.turn === P.me && g.turn !== P.spTurnSnd) { setTimeout(() => { d.tone(880, .08, 'triangle', .05); setTimeout(() => d.tone(1180, .1, 'triangle', .05), 90); }, 160); }
      P.spTurnSnd = g.ph === 'play' ? g.turn : '';
      const ct = g.ct, ck = ct ? ct.n + (ct.r || '') : '';
      if (ct && ck !== P.ctSnd) { if (!ct.r) { d.tone(1320, .07, 'square', .04); setTimeout(() => d.tone(1320, .07, 'square', .04), 120); } else if (ct.r === 'caught') { d.tone(200, .25, 'sawtooth', .05); if (ct.id === P.me) shake(); } else if (ct.r === 'safe') { d.tone(990, .1, 'triangle', .05); setTimeout(() => d.tone(1320, .12, 'triangle', .05), 90); } }
      P.ctSnd = ck;
    } else if (s.mode === 'crash') {
      if (g.ph === 'fly') d.tone(330, .14, 'sawtooth', .03);
      if (g.ph === 'crash') { d.tone(140, .35, 'sawtooth', .05); shake(); }
    } else if (s.mode === 'dice') {
      if (g.ph === 'roll') { for (let i = 0; i < 8; i++) setTimeout(() => d.tone(500 + Math.random() * 400, .04, 'square', .03), i * 160); }
    }
  }
  function shake() { const b = $('ptGame'); if (!b) return; b.classList.remove('shk'); void b.offsetWidth; b.classList.add('shk'); }
  function confetti() { const el = $('ptGame') || $('partyRoot'); if (!el) return; const r = el.getBoundingClientRect(); D().burst(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight) * .35, 90, ['#c6f42d', '#3dffa2', '#ffd84d', '#ffffff'], 'confetti', 420); }

  /* ================= views ================= */
  function render() {
    const root = $('partyRoot'); if (!root || !shown) return;
    const s = P.s;
    const lay = !P.on ? 'land' : !s ? 'wait' : s.ph === 'lobby' ? 'lobby:' + (P.host ? 'h' : 'g') : 'play:' + s.mode + ':' + s.gid;
    if (lay !== P.layout) {
      P.layout = lay; unmountAll();
      root.innerHTML = !P.on ? landHTML() : !s ? waitHTML() : topHTML(s) + (s.ph === 'lobby' ? lobbyHTML(s) : `<div class="pt-game ${'pt-' + s.mode}" id="ptGame">${VIEWS[s.mode].html(s)}</div>`) + `<p class="pt-msg ${P.msgK}" id="ptMsg" aria-live="polite">${esc(P.msg)}</p>`;
      if (P.on && s && s.ph === 'play' && VIEWS[s.mode].mount) VIEWS[s.mode].mount(s);
    }
    update();
  }
  function update() {
    if (!shown) return;
    const s = P.s;
    if (!P.on) { openList(); return; }
    if (!s) return;
    const top = $('ptTop'); if (top) top.innerHTML = topInner(s);
    if (s.ph === 'lobby') lobbyUpd(s);
    else VIEWS[s.mode].upd(s);
  }
  const modeCards = sel => ORDER.map(k => `<button class="pt-mode${k === sel ? ' on' : ''}" data-pm="${k}" aria-pressed="${k === sel}">${ICON[k]}<b>${MODES[k].n}</b><small>${MODES[k].noai ? 'Players only · winner takes the pot' : MODES[k].pot ? 'Winner takes the pot' : 'Each player vs the house'}</small></button>`).join('');
  function landHTML() {
    const bet = P.bet || Math.max(1, Math.min(1000, Math.floor(D().S.bal) || 1));
    return `<div class="pt-hero"><div><h1>Party</h1><p>Group games for up to 8. Play friends for the whole pot with no house cut and no bet limit, or practice against a table of AI. Your first 3 wins against real players each day drop a free Lucky Crate.</p></div><div class="pt-join"><label for="ptCode">Got a code?</label><div><input id="ptCode" maxlength="5" placeholder="K7QX2" autocomplete="off" spellcheck="false" aria-label="Party code"><button class="vsb" data-pa="join">Join</button></div></div></div>
    <div class="pt-modes" id="ptModes">${modeCards(P.mode)}</div>
    <p class="pt-desc" id="ptDesc">${esc(MODES[P.mode].d)}</p>
    <div class="pt-setup"><label>Buy-in <input id="ptBet" type="number" min="1" step="1" value="${bet}"></label>
      <div class="pt-seg" id="ptSeats" role="group" aria-label="Seats">${[4, 5, 6, 7, 8].map(n => `<button data-ps="${n}" aria-pressed="${n === P.seats}">${n}</button>`).join('')}<span>seats</span></div>
      <div class="pt-seg" id="ptLv" role="group" aria-label="Golf course"${P.mode === 'golf' ? '' : ' hidden'}>${Object.keys(LVS).map(k => `<button data-plv="${k}" aria-pressed="${k === (P.lv || 'mid')}">${LVS[k]}</button>`).join('')}<span>course</span></div>
      <div class="pt-go">${P.ai ? '<button class="go" data-pa="solo">Play vs AI</button><button class="go ghost" data-pa="host">Play with friends</button>' : `<button class="go" data-pa="host">Host a party</button><button class="go ghost" data-pa="solo"${MODES[P.mode].noai ? ' disabled title="Pool is players only"' : ''}>Play vs AI</button>`}</div></div>
    <div class="pt-open"><h2>Open parties</h2><div id="ptOpen"></div></div>
    <p class="pt-msg ${P.msgK}" id="ptMsg" aria-live="polite">${esc(P.msg)}</p>`;
  }
  function openList() {
    const el = $('ptOpen'); if (!el) return;
    const d = D(), list = (d.others ? d.others() : []).map(p => ({ p, t: p.presence && p.presence.pt })).filter(x => x.t && x.t.open && okCode(x.t.c) && MODES[x.t.g]);
    const h = list.length ? list.map(({ p, t }) => `<div class="pt-orow">${ICON[t.g]}<span><b>${esc(d.pname(p))}'s ${esc(MODES[t.g].n)} party</b><small>${Math.min(8, t.n | 0)} of ${Math.min(8, t.s | 0)} seats · ${fmt(num(t.b, 0))} chip buy-in</small></span><button class="vsb" data-pj="${esc(t.c)}">Join</button></div>`).join('')
      : `<p class="note">No open parties right now. Host one and invite people, or share its code.</p>`;
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  }
  function waitHTML() { return `<div class="pt-wait"><div class="pt-spin"></div><h2>Joining party ${esc(P.code)}…</h2><button class="vsb ghost" data-pa="leave">Cancel</button></div><p class="pt-msg" id="ptMsg"></p>`; }
  function topHTML(s) { return `<div class="pt-top" id="ptTop">${topInner(s)}</div>`; }
  function topInner(s) {
    const pot = MODES[s.mode].pot, live = s.ph === 'play';
    return `<div class="pt-tc"><small>${s.solo ? 'Table' : 'Party code'}</small><b>${s.solo ? 'vs AI' : esc(s.c)}</b></div><div class="pt-tm">${ICON[s.mode]}<span><b>${esc(MODES[s.mode].n)}</b><small>${pot ? `${fmt(s.bet)} chip buy-in${live ? ` · pot ${fmt(potOf(s))}` : ''}` : `${fmt(s.bet)} chips a round`} · ${s.mem.length}${live ? '' : ' of ' + s.seats} players</small></span></div><div class="pt-tb">${P.host && live && !s.solo && (!pot || (s.g && s.g.ph === 'end')) ? `<button class="vsb ghost" data-pa="lobby">Back to lobby</button>` : ''}<button class="vsb ghost" data-pa="leave">${live && pot && s.g && s.g.ph !== 'end' ? 'Forfeit and leave' : 'Leave'}</button></div>`;
  }
  function seatCard(s, m, extra) {
    const you = m.id === P.me, host = s.mem[0] && s.mem[0].id === m.id && !m.bot;
    let x = extra || '', tag = ''; const mt = x.match(/^<em class="pt-tag[^"]*">.*?<\/em>/); if (mt) { tag = mt[0]; x = x.slice(tag.length); }
    const who = [you ? 'You' : '', host ? 'Host' : '', m.bot ? 'AI' : '', m.gone ? 'Left' : ''].filter(Boolean).join(' · ') || 'Player';
    return `<div class="pt-seat${you ? ' you' : ''}${m.gone ? ' gone' : ''}" style="--pc:${colOf(m)}"><i class="pt-av">${m.bot ? '🤖' : esc(String(m.n || '?').slice(0, 1).toUpperCase())}</i><span><b>${esc(m.n)}${okW(m.w) ? `<em class="pt-wp" title="${esc(SHOP.WPID[m.w].n)}">${SHOP.wpSvg(m.w)}</em>` : ''}</b><small>${who}${tag ? ' ' + tag : ''}</small></span>${x}</div>`;
  }
  const setH = (id, h) => { const el = $(id); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } };
  const HOME = {};
  function mountEl(id, into) { const el = $(id), box = $(into); if (!el || !box) return null; if (!HOME[id]) HOME[id] = { p: el.parentNode, n: el.nextSibling }; if (el.parentNode !== box) box.appendChild(el); el.hidden = false; return el; }
  function unmountAll() {
    for (const id in HOME) { const el = $(id), h = HOME[id]; if (el && h.p && el.parentNode !== h.p) { h.p.insertBefore(el, h.n && h.n.parentNode === h.p ? h.n : null); el.hidden = D().view !== (id === 'gfs' ? 'golf' : 'pool'); } delete HOME[id]; if (id === 'gfs' && window.GF && D().view !== 'golf') window.GF.show(false); }
  }
  function endBar(s, unit) {
    const g = s.g; if (!g || g.ph !== 'end') return '';
    const mine = (g.win || []).includes(P.me);
    return `<div class="pt-end${mine ? ' won' : ''}"><b>${mine ? (g.win.length > 1 ? 'You tied for the win!' : 'You win the pot!') : esc(winNames(s)) + (g.win.length > 1 ? ' tie' : ' wins')}</b><span>${fmt(potOf(s))} chip pot${g.win.length > 1 ? ', split' : ''}</span>${P.host ? '<button class="go" data-pa="again">Play again</button>' : '<small>Waiting for the host…</small>'}</div>`;
  }
  function lobbyHTML(s) {
    const host = P.host;
    return `<div class="pt-lobby"><div class="pt-lmain"><h2>Seats</h2><div class="pt-seats" id="ptLSeats"></div>
      ${host ? `<h2>Game</h2><div class="pt-modes sm" id="ptModes">${modeCards(s.mode)}</div><p class="pt-desc" id="ptDesc">${esc(MODES[s.mode].d)}</p>
      <div class="pt-setup"><label>Buy-in <input id="ptBet" type="number" min="1" step="1" value="${s.bet}"></label><div class="pt-seg" id="ptSeats" role="group" aria-label="Seats">${[4, 5, 6, 7, 8].map(n => `<button data-ps="${n}" aria-pressed="${n === s.seats}">${n}</button>`).join('')}<span>seats</span></div>
      <div class="pt-seg" id="ptLv" role="group" aria-label="Golf course">${Object.keys(LVS).map(k => `<button data-plv="${k}" aria-pressed="${k === ((s.opt && s.opt.lv) || 'mid')}">${LVS[k]}</button>`).join('')}<span>course</span></div>
      <div class="pt-go"><button class="go" data-pa="start" id="ptStart">Start</button></div></div>` : `<div class="pt-wmsg" id="ptWMsg"></div>`}</div>
      ${host ? `<div class="pt-side"><h2>Invite</h2><p class="note">Share the code <b>${esc(s.c)}</b>, or invite someone who's online.</p><div id="ptInv"></div></div>` : ''}</div>`;
  }
  function lobbyUpd(s) {
    const el = $('ptLSeats'); if (el) {
      let h = s.mem.map(m => seatCard(s, m, (!m.ok && !m.bot ? '<em class="pt-tag l">Needs chips</em>' : '') + (P.host && m.id !== P.me && !m.bot ? `<button class="pt-x" data-pk="${esc(m.id)}" title="Remove from party" aria-label="Remove ${esc(m.n)}">✕</button>` : ''))).join('');
      for (let i = s.mem.length; i < s.seats; i++) h += `<div class="pt-seat empty"><i class="pt-av">+</i><span><b>Open seat</b><small>${MODES[s.mode].noai ? 'Waiting for a player' : humans(s) > 1 ? 'Stays empty, no AI takes your pot' : 'AI sits here if no friends join'}</small></span></div>`;
      if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    }
    const lvb = $('ptLv'); if (lvb) lvb.hidden = s.mode !== 'golf';
    const w = $('ptWMsg'); if (w) w.innerHTML = `<p><b>${esc(s.mem[0] ? s.mem[0].n : 'The host')}</b> is setting up ${esc(MODES[s.mode].n)}${s.mode === 'golf' ? ` on the ${esc((LVS[s.opt && s.opt.lv] || 'Medium').toLowerCase())} course` : ''}. ${MODES[s.mode].pot ? `Everyone puts in ${fmt(s.bet)} chips and the winner takes the pot.` : `Each round costs ${fmt(s.bet)} chips.`}</p><p class="note">AI only joins when nobody else does, so friends always play for the full pot.</p>`;
    const inv = $('ptInv'); if (inv && H) {
      const d = D(), os = (d.others ? d.others() : []).filter(p => !memOf(H, p.peer));
      const h = os.length ? os.map(p => { const sent = H.inv.includes(p.peer), busy = p.presence && p.presence.busy; return `<div class="pt-orow"><span><b>${esc(d.pname(p))}</b><small>${busy ? 'Playing something' : 'Online'}</small></span><button class="vsb${sent ? ' ghost' : ''}" data-pi="${esc(p.peer)}"${sent ? ' disabled' : ''}>${sent ? 'Invited' : 'Invite'}</button></div>`; }).join('') : '<p class="note">Nobody else is online right now.</p>';
      if (inv.dataset.h !== h) { inv.dataset.h = h; inv.innerHTML = h; }
    }
  }

  /* ---- Hot Streak view ---- */
  const HSI = {
    pts: '<svg viewBox="0 0 40 40"><path d="M20 3.5c1.6 6.2 9.6 9.4 9.6 19.2 0 7.4-4.4 13.3-9.6 13.3s-9.6-5.9-9.6-13.3c0-4.6 2.2-7.6 4.4-10.2.2 3.4 1.4 5.6 3 6.6C17 13.6 17.8 8.2 20 3.5z" fill="#ff7a2b" stroke="#101b16" stroke-width="2" stroke-linejoin="round"/><path d="M20.4 16.4c.9 3.6 5.3 5.6 5.3 11 0 4.2-2.5 7.2-5.7 7.2s-5.7-3-5.7-7.2c0-2.4 1.1-4.2 2.3-5.5.3 1.6 1 2.6 1.9 3.1-.4-3.1.6-6.2 1.9-8.6z" fill="#ffd84d"/><path d="M20.2 25.2c.6 1.8 2.6 2.8 2.6 5.4 0 2-1.2 3.4-2.8 3.4s-2.8-1.4-2.8-3.4c0-2.4 1.9-3.5 3-5.4z" fill="#fff8d6"/></svg>',
    dbl: '<svg viewBox="0 0 40 40"><path d="M24.5 3 9.5 22.5h9L14.5 37l16-20.6h-9.2z" fill="#fff6c2" stroke="#101b16" stroke-width="2.2" stroke-linejoin="round"/><path d="M22.4 7.6 13.4 20h7.4l-2.6 9.6" fill="none" stroke="#ffb21f" stroke-width="2" stroke-linejoin="round"/></svg>',
    jack: '<svg viewBox="0 0 40 40"><path d="M5 14.5l7.2 6 7.8-12.5 7.8 12.5 7.2-6-3 16.5H8z" fill="#ffd84d" stroke="#101b16" stroke-width="2" stroke-linejoin="round"/><path d="M8.6 26.6h22.8L31 31H9z" fill="#e8a21c"/><path d="M8 31h24v4H8z" fill="#ffd84d" stroke="#101b16" stroke-width="2" stroke-linejoin="round"/><path d="M20 15.5l3 4.2-3 4.2-3-4.2z" fill="#3dffa2" stroke="#101b16" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12.6" cy="24.4" r="1.7" fill="#ff5ca8" stroke="#101b16" stroke-width="1.1"/><circle cx="27.4" cy="24.4" r="1.7" fill="#29d3ff" stroke="#101b16" stroke-width="1.1"/><circle cx="5" cy="14.5" r="2" fill="#fff" stroke="#101b16" stroke-width="1.3"/><circle cx="20" cy="7.6" r="2.2" fill="#fff" stroke="#101b16" stroke-width="1.3"/><circle cx="35" cy="14.5" r="2" fill="#fff" stroke="#101b16" stroke-width="1.3"/></svg>',
    ice: '<svg viewBox="0 0 40 40"><g stroke="#0b3d57" stroke-width="6.6" stroke-linecap="round"><path d="M20 3v34M5.3 11.5l29.4 17M5.3 28.5l29.4-17"/></g><g stroke="#effdff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M20 3v34M5.3 11.5l29.4 17M5.3 28.5l29.4-17"/><path d="M15.6 5.6 20 9.6l4.4-4M15.6 34.4l4.4-4 4.4 4M5.9 17.3l5.6-1.8-1.3-5.7M34.1 22.7l-5.6 1.8 1.3 5.7M10.2 30.2l1.3-5.7-5.6-1.8M29.8 9.8l-1.3 5.7 5.6 1.8"/></g><path d="M20 14.6l4.7 2.7v5.4L20 25.4l-4.7-2.7v-5.4z" fill="#8fe6ff" stroke="#0b3d57" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  };
  const HSF = '<svg viewBox="0 0 24 24" class="hs-flk"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.4 3.6 12 6l2.6-2.4M9.4 20.4 12 18l2.6 2.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const cardHTML = (c, i, last) => {
    const cls = c.k === 'i' ? 'ice' : c.k === 'x' ? 'dbl' : c.k === 'j' ? 'jack' : 'pts';
    const big = c.k === 'i' ? 'Freeze' : c.k === 'x' ? '×2' : '+' + c.v, lab = c.k === 'i' ? 'Ice' : c.k === 'x' ? 'Double' : c.k === 'j' ? 'Jackpot' : 'Points';
    return `<div class="hs-card ${cls}${last ? ' new' : ''}" style="--i:${i}"><span>${lab}</span><div class="hs-mid"><i class="hs-em">${HSI[cls]}</i><b>${big}</b></div><span class="hs-c2">${lab}</span></div>`;
  };
  /* ---- Spill cards ---- */
  const SPDROP = 'M12 2.5C9 7.4 6 10.8 6 14.6a6 6 0 0 0 12 0c0-3.8-3-7.2-6-12.1z';
  const SPG = {
    S: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" stroke-width="3"/><path d="M6.8 17.2 17.2 6.8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    R: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 10.4A7.6 7.6 0 0 1 17.6 6.6"/><path d="M14.4 3.8l3.4 2.8-3 3.2"/><path d="M19.4 13.6A7.6 7.6 0 0 1 6.4 17.4"/><path d="M9.6 20.2 6.2 17.4l3-3.2"/></svg>',
    W: `<svg viewBox="0 0 48 48" aria-hidden="true">${['l', 's', 'f', 'v'].map((k, i) => `<path d="${SPDROP}" transform="rotate(${i * 90 + 45} 24 24) translate(12 -1) scale(1)" fill="${SPC[k][1]}" stroke="#101b16" stroke-width="1.6"/>`).join('')}<circle cx="24" cy="24" r="4.4" fill="#faf7ee" stroke="#101b16" stroke-width="1.6"/></svg>`,
  };
  const SPBACK = `<svg class="sp-bk" viewBox="0 0 60 88" aria-hidden="true"><defs><pattern id="spLat" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 4h8M4 0v8" stroke="#e3c27a" stroke-width=".7" stroke-opacity=".35"/></pattern></defs><rect x="3.5" y="3.5" width="53" height="81" rx="6" fill="#7a0f1f"/><rect x="3.5" y="3.5" width="53" height="81" rx="6" fill="url(#spLat)"/><rect x="7" y="7" width="46" height="74" rx="4" fill="none" stroke="#e3c27a" stroke-width="1.3"/><circle cx="30" cy="44" r="13" fill="#5a0a16" stroke="#e3c27a" stroke-width="1.4"/><path d="M30 35.5c-3.4 5.4-6.6 9.2-6.6 13.4a6.6 6.6 0 0 0 13.2 0c0-4.2-3.2-8-6.6-13.4z" fill="#e3c27a"/><path d="M27 49.2a3.4 3.4 0 0 0 2.4 3.1" fill="none" stroke="#fff6dc" stroke-width="1.3" stroke-linecap="round"/></svg>`;
  const SPCHIP = '<svg class="sp-chips" viewBox="0 0 44 34" aria-hidden="true"><g stroke="#101b16" stroke-width="1.4"><ellipse cx="16" cy="26" rx="13" ry="5" fill="#7a0f1f"/><ellipse cx="16" cy="22" rx="13" ry="5" fill="#b01c30"/><ellipse cx="16" cy="18" rx="13" ry="5" fill="#e3c27a"/><ellipse cx="30" cy="25" rx="12" ry="4.6" fill="#1b1b1b"/><ellipse cx="30" cy="21" rx="12" ry="4.6" fill="#f4efe3"/></g><ellipse cx="16" cy="18" rx="8" ry="2.8" fill="none" stroke="#fff6dc" stroke-width="1.2" stroke-dasharray="3 2.4"/><ellipse cx="30" cy="21" rx="7.4" ry="2.6" fill="none" stroke="#b01c30" stroke-width="1.2" stroke-dasharray="3 2.4"/></svg>';
  const SPDIR = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M18 2.6v4.2h-4.2"/></svg>';
  function spFace(c, o) {
    o = o || {};
    const w = c[0] === 'x', v = c[1], k = w ? (o.col ? SPC[o.col][2] : '') : SPC[c[0]][2];
    const g = /\d/.test(v) ? `<b>${v}</b>` : v === 'D' ? '<b class="pl">+2</b>' : v === 'S' ? SPG.S : v === 'R' ? SPG.R : v === 'W' ? SPG.W : `${SPG.W}<b class="pl f4">+4</b>`;
    const sm = /\d/.test(v) ? v : v === 'D' ? '+2' : v === 'F' ? '+4' : v === 'S' ? SPG.S : v === 'R' ? SPG.R : '★';
    const tag = o.tag || 'i', cls = `sp-c${w ? ' wild' : ''}${o.can ? ' can' : ''}${o.dim ? ' dim' : ''}${o.wild ? ' pick' : ''}${o.cls ? ' ' + o.cls : ''}`;
    const at = tag === 'button' ? ` data-sp="p" data-c="${c}" aria-label="${spName(c)}"${o.can ? '' : ' aria-disabled="true"'}` : '';
    return `<${tag} class="${cls}" style="${k ? `--k:${k};` : ''}${o.rot != null ? `--r:${o.rot}deg` : ''}"${at}><span class="cn">${sm}</span><span class="cg">${g}</span><span class="cn b">${sm}</span></${tag}>`;
  }
  function spClick(a, c) {
    const s = P.s, g = s && s.g, d = D(); if (!g || g.ph !== 'play') return;
    if (a === 'x') { P.spWild = null; update(); return; }
    if (a === 'ct') { const ct = g.ct; if (!ct || ct.r || P.ctSent === ct.k || !memOf(s, P.me)) return; P.ctSent = ct.k; intent('ct', ct.k); d.tone(ct.id === P.me ? 1040 : 760, .09, 'square', .05); update(); return; }
    if (g.turn !== P.me) { d.tone(240, .06, 'square', .03); return; }
    const key = `${s.gid}:${g.tk}`; if (P.spSent === key) return;
    const h = spHand(s); if (!h) return;
    const send = o => { P.spSent = key; P.spWild = null; intent('sp', Object.assign({ k: key }, o)); update(); };
    if (a === 'd') { if (g.dr) return; d.tone(380, .06, 'triangle', .05); send({ a: 'd' }); return; }
    if (a === 'k') { if (!g.dr) return; send({ a: 'k' }); return; }
    if (a === 'p') {
      if (!h.includes(c) || !spOk(c, g.top, g.col) || (g.dr && c !== h[h.length - 1])) { d.tone(200, .08, 'square', .03); return; }
      if (c[0] === 'x') { P.spWild = c; d.tone(700, .06, 'triangle', .05); update(); return; }
      d.tone(560, .07, 'triangle', .05); send({ a: 'p', c }); return;
    }
    if (a === 'col' && P.spWild && SPK.includes(c)) { d.tone(820, .08, 'triangle', .05); send({ a: 'p', c: P.spWild, col: c }); }
  }
  const VIEWS = {
    spill: {
      html: () => `<div class="hs-head"><span class="hs-rd" id="spInfo"></span><span class="sp-colp" id="spCol"></span><span class="sp-colp sp-dirp" id="spDir"></span><span class="hs-clk" id="spClk"></span></div>
        <div class="sp-felt"><div class="sp-ops" id="spOps"></div>
          <div class="sp-pot" id="spPot"></div>
          <div class="sp-mid"><button class="sp-deck" data-sp="d" id="spDeck" aria-label="Draw a card"></button><div class="sp-disc" id="spDisc"></div></div>
          <p class="sp-ev" id="spEv" aria-live="polite"></p><div class="sp-catch" id="spCatch" aria-live="assertive"></div></div>
        <div class="sp-bar" id="spBar"></div>
        <div class="sp-hand" id="spHand"></div>
        <div id="spEnd"></div>`,
      upd(s) {
        const g = s.g; if (!g) return;
        spOpen(s);
        const nm = id => { const m = memOf(s, id); return m ? (m.id === P.me ? 'You' : esc(m.n)) : '?'; };
        const mine = g.ph === 'play' && g.turn === P.me, key = `${s.gid}:${g.tk}`, sent = P.spSent === key;
        const h = spHand(s), hs = h ? spSort(h) : null;
        const cur = memOf(s, g.turn);
        setH('spInfo', g.ph === 'end' ? 'Final hands' : g.ph === 'deal' ? 'Dealing…' : mine ? '<b>Your turn</b>' : `${cur ? esc(cur.n) : '…'}'s turn`);
        setH('spCol', g.col ? `<i style="--k:${SPC[g.col][1]}"></i>${SPC[g.col][0]}` : '');
        const ops = g.ord.map(id => memOf(s, id)).filter(Boolean);
        setH('spOps', ops.map(m => { const n = num(g.n[m.id], 0), on = g.ph === 'play' && g.turn === m.id; return `<div class="sp-op${on ? ' on' : ''}${m.id === P.me ? ' you' : ''}${m.gone ? ' gone' : ''}" style="--pc:${colOf(m)}"><i class="pt-av">${m.bot ? '🤖' : esc(String(m.n || '?').slice(0, 1).toUpperCase())}</i><span><b>${m.id === P.me ? 'You' : esc(m.n)}</b><span class="sp-fan">${Array.from({ length: Math.min(n, 8) }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span></span><em class="sp-n">${n}</em>${g.lc[m.id] && n === 1 ? '<em class="sp-lc">Last card!</em>' : ''}${g.ph === 'end' && (g.win || []).includes(m.id) ? '<em class="pt-crown">👑</em>' : ''}</div>`; }).join(''));
        setH('spPot', `${SPCHIP}<span><small>Pot</small><b>${fmt(potOf(s))}</b></span>`);
        const ct = g.ph === 'play' ? g.ct : null, cw = ct && memOf(s, ct.id), cn = cw ? (cw.id === P.me ? 'You' : esc(cw.n)) : '';
        let ch = '';
        if (ct && cw && !ct.r) {
          const mineC = ct.id === P.me, sentC = P.ctSent === ct.k, left = Math.max(0, num(ct.left, SPCT)), inG = !!memOf(s, P.me);
          ch = `<div class="sp-cbox${mineC ? ' me' : ''}" style="--ms:${left}ms"><i class="sp-ctm"></i>${mineC ? `<b>You're down to one card!</b>${sentC ? '<button class="sp-cb safe" disabled>Calling…</button>' : '<button class="sp-cb safe" data-sp="ct">Last card!</button>'}<small>Tap it before someone catches you.</small>` : `<b>${cn} is down to one card!</b>${!inG ? '' : sentC ? '<button class="sp-cb catch" disabled>Catching…</button>' : `<button class="sp-cb catch" data-sp="ct">Catch ${cn}!</button>`}<small>Catch them before they call Last card and they draw 2.</small>`}</div>`;
        } else if (ct && cw && ct.r) {
          const bn = ct.by ? (ct.by === P.me ? 'You' : esc((memOf(s, ct.by) || {}).n || '?')) : '';
          ch = ct.r === 'caught' ? `<div class="sp-cres caught"><b>Caught!</b><span>${bn} caught ${cn === 'You' ? 'you' : cn}. ${cn} ${cn === 'You' ? 'draw' : 'draws'} ${ct.x || 2}.</span></div>`
            : ct.r === 'safe' ? `<div class="sp-cres safe"><b>Safe!</b><span>${cn} called Last card in time.</span></div>`
            : `<div class="sp-cres safe"><b>Safe</b><span>Nobody caught ${cn === 'You' ? 'you' : cn}.</span></div>`;
        }
        // keep the countdown bar running smoothly: only rebuild when the race changes
        const ckey = ct ? `${ct.k}:${ct.r || ''}:${P.ctSent === ct.k ? 1 : 0}` : '';
        const cel = $('spCatch'); if (cel && cel.dataset.k !== ckey) { cel.dataset.k = ckey; cel.innerHTML = ch; }
        setH('spDeck', `${SPBACK}<b>${num(g.dk, 0)}</b>`);
        const dk = $('spDeck'); if (dk) dk.classList.toggle('can', mine && !g.dr && !sent);
        setH('spDisc', (g.pile || []).map((p, i, a) => spFace(p[0], { col: p[1], rot: p[2], cls: i === a.length - 1 ? 'sp-top' : '' })).join(''));
        setH('spDir', g.ph === 'play' && g.ord.length > 2 ? `<i class="${g.dir < 0 ? 'ccw' : ''}">${SPDIR}</i>${g.dir < 0 ? 'Flipped' : 'In order'}` : '');
        const e = g.ev || {}, who = nm(e.id);
        let ev = '';
        if (e.a === 'deal') ev = `Dealing 7 cards each. ${cur ? (cur.id === P.me ? 'You go' : esc(cur.n) + ' goes') : ''} first.`;
        else if (e.a === 'd') ev = e.auto ? `${who} ran out of time and drew a card.` : `${who} drew a card.`;
        else if (e.a === 'k') ev = e.auto ? `${who} ran out of time and kept the card.` : `${who} kept the card.`;
        else if (e.a === 'p') {
          ev = `${who} played <b style="color:${e.c[0] === 'x' ? SPC[e.col][1] : SPC[e.c[0]][1]}">${spName(e.c)}</b>${e.c[0] === 'x' ? ` and picked <b style="color:${SPC[e.col][1]}">${SPC[e.col][0]}</b>` : ''}.`;
          if (e.hit && e.x) ev += ` ${nm(e.hit)} ${e.hit === P.me ? 'draw' : 'draws'} ${e.x} and ${e.hit === P.me ? 'lose' : 'loses'} a turn.`;
          else if (e.hit) ev += ` ${nm(e.hit)} ${e.hit === P.me ? 'are' : 'is'} skipped.`;
          else if (e.c[1] === 'R') ev += ' Play flips direction.';
        }
        setH('spEv', ev);
        // the action bar
        let bar = '';
        if (g.ph === 'play' && mine && hs) {
          const ok = hs.filter(c => spOk(c, g.top, g.col) && (!g.dr || c === h[h.length - 1]));
          if (g.dr) bar = `<span>You drew a card you can play.</span><button class="vsb ok" data-sp="k">Keep it</button>`;
          else bar = ok.length ? `<span>Play a card that matches the <b style="color:${SPC[g.col][1]}">${SPC[g.col][0]}</b> color or the symbol, or draw.</span><button class="vsb ghost" data-sp="d">Draw</button>` : `<span>Nothing matches. Draw a card.</span><button class="vsb ok" data-sp="d">Draw</button>`;
        } else if (g.ph === 'play' && !hs) bar = '<span>Opening your hand…</span>';
        else if (g.ph === 'play') bar = `<span>Waiting for ${cur ? esc(cur.n) : 'the next player'}…</span>`;
        setH('spBar', bar);
        const bb = $('spBar'); if (bb) bb.classList.toggle('mine', mine);
        // my hand
        const lim = hs ? hs.length : 0;
        setH('spHand', !hs ? (g.ph === 'end' ? '' : Array.from({ length: num(g.n[P.me], 7) }, () => `<i class="sp-c back">${SPBACK}</i>`).join('')) : hs.map(c => { const can = mine && !sent && g.ph === 'play' && spOk(c, g.top, g.col) && (!g.dr || c === h[h.length - 1]); return spFace(c, { tag: 'button', can, dim: mine && !can, wild: P.spWild === c }); }).join(''));
        const hb = $('spHand'); if (hb) { hb.classList.toggle('tight', lim > 10); hb.classList.toggle('tighter', lim > 16); }
        let pick = $('spPick');
        if (P.spWild && mine && !sent && hs && hs.includes(P.spWild)) {
          if (!pick) { pick = document.createElement('div'); pick.id = 'spPick'; pick.className = 'sp-pick'; const gm = $('ptGame'); if (gm) gm.appendChild(pick); }
          setH('spPick', `<b>Pick the next color</b><div>${SPK.split('').map(k => `<button data-sp="col" data-c="${k}" style="--k:${SPC[k][1]}">${SPC[k][0]}</button>`).join('')}</div><button class="vsb ghost" data-sp="x">Cancel</button>`);
        } else if (pick) { pick.remove(); if (!mine) P.spWild = null; }
        setH('spEnd', endBar(s));
      },
    },
    streak: {
      html: () => `<div class="hs-head"><span class="hs-rd" id="hsRd"></span><span class="hs-risk" id="hsRisk"></span><span class="hs-clk" id="hsClk"></span></div>
        <div class="hs-felt"><div class="hs-row" id="hsCards"></div><div class="hs-deck" id="hsDeck"></div><div class="hs-banner" id="hsBan"></div></div>
        <div class="hs-me" id="hsMe"></div>
        <div class="hs-act" id="hsAct"><button class="hs-btn ride" data-hs="0"><i class="hs-bi">${HSI.pts}</i><b>Ride it</b><small>Keep flipping</small></button><button class="hs-btn bank" data-hs="1"><i class="hs-bi"><svg viewBox="0 0 40 40"><path d="M12.5 17v-4.5a7.5 7.5 0 0 1 15 0V17" fill="none" stroke="#101b16" stroke-width="6" stroke-linecap="round"/><path d="M12.5 17v-4.5a7.5 7.5 0 0 1 15 0V17" fill="none" stroke="#e9f2ee" stroke-width="2.6" stroke-linecap="round"/><rect x="7" y="16" width="26" height="20" rx="4" fill="#ffd84d" stroke="#101b16" stroke-width="2"/><path d="M8.5 20h23" stroke="#fff3b0" stroke-width="2"/><circle cx="20" cy="25" r="3" fill="#101b16"/><path d="M20 26.5v4.5" stroke="#101b16" stroke-width="2.6" stroke-linecap="round"/></svg></i><b>Bank</b><small id="hsBankS">Lock in your points</small></button></div>
        <div class="pt-board" id="hsSeats"></div>`,
      upd(s) {
        const g = s.g; if (!g) return;
        const set = (id, h) => { const el = $(id); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } };
        set('hsRd', g.ph === 'end' ? 'Final results' : `Round <b>${Math.max(1, g.r)}</b> of ${g.R}<span class="hs-pips">${Array.from({ length: g.R }, (_, k) => `<i class="${k < g.r - 1 ? 'dn' : k === g.r - 1 ? 'on' : ''}"></i>`).join('')}</span>`);
        const risk = g.n ? Math.round(g.ice / g.n * 100) : 0;
        set('hsRisk', g.ph === 'end' || g.ph === 'start' ? '' : `${HSF}<i style="--r:${risk}%"></i>Freeze risk <b>${risk}%</b>`);
        set('hsCards', (g.fl || []).length ? g.fl.map((c, i) => cardHTML(c, i, i === g.fl.length - 1 && (g.ph === 'call' || g.ph === 'rend'))).join('') : `<p class="hs-empty">${g.ph === 'start' ? 'Shuffling the deck…' : 'Flipping the first card…'}</p>`);
        set('hsDeck', g.ph === 'end' ? '' : `<div class="hs-back"><span class="hs-med"><b>${num(g.n, 0)}</b><small>cards</small></span></div><small class="hs-left">${HSF}${num(g.ice, 0)} ice left</small>`);
        const me = g.pl && g.pl[P.me], key = `${s.gid}:${g.r}:${g.k}`, mine = P.it.sk && P.it.sk.k === key ? P.it.sk.b : null;
        let ban = '';
        if (g.ph === 'rend') ban = g.why === 'ice' ? `<i class="hs-bigice">${HSI.ice}</i><b class="cold">Ice card!</b><span>Everyone still riding loses this round's points.</span>` : g.why === 'deck' ? `<b>Deck cleared!</b><span>Everyone still in banks their streak.</span>` : `<b>Everyone banked</b><span>${g.r < g.R ? 'Next round is coming up.' : 'That was the last round.'}</span>`;
        if (g.ph === 'end') { const w = winNames(s), mine2 = (g.win || []).includes(P.me); ban = `<b class="${mine2 ? 'win' : ''}">${mine2 ? (g.win.length > 1 ? 'You tied for the win!' : 'You win the pot!') : esc(w) + (g.win.length > 1 ? ' tie' : ' wins')}</b><span>${fmt(potOf(s))} chip pot${g.win.length > 1 ? ', split' : ''}</span>${P.host ? `<div class="hs-again"><button class="go" data-pa="again">Play again</button></div>` : '<div class="hs-again"><small>Waiting for the host…</small></div>'}`; }
        set('hsBan', ban); const bn = $('hsBan'); if (bn) { bn.classList.toggle('on', !!ban); bn.classList.toggle('ice', g.ph === 'rend' && g.why === 'ice'); bn.classList.toggle('gold', g.ph === 'end' && (g.win || []).includes(P.me)); }
        set('hsMe', me ? (me.st === 'in' ? `Your streak <b>${me.rp}</b> pts <em>riding</em>` : me.st === 'bank' ? `You banked <b>+${me.bk}</b> this round` : me.st === 'ice' ? `Frozen. Lost <b>${me.lost}</b> pts` : '') + `<span>Total <b>${me.t}</b></span>` : '');
        const act = $('hsAct'), can = g.ph === 'call' && me && me.st === 'in';
        if (act) act.hidden = g.ph === 'end';
        const hm = $('hsMe'); if (hm) hm.hidden = g.ph === 'end';
        if (act) {
          act.classList.toggle('on', !!can);
          act.querySelectorAll('button').forEach(b => { b.disabled = !can; b.classList.toggle('pick', can && mine !== null && String(mine) === b.dataset.hs); });
          const bs = $('hsBankS'); if (bs && me) bs.textContent = me.rp ? `Lock in ${me.rp} pts` : 'Nothing to bank yet';
        }
        const order = s.mem.slice().sort((a, b) => (g.pl[b.id] ? g.pl[b.id].t : 0) - (g.pl[a.id] ? g.pl[a.id].t : 0));
        const dc = String(g.dc || '').split(',');
        set('hsSeats', order.map((m, i) => { const p = g.pl[m.id] || {}; const st = p.st === 'in' ? (g.ph === 'call' && dc.includes(m.id) ? '<em class="pt-tag">Decided</em>' : `<em class="pt-tag hot">🔥 ${p.rp}</em>`) : p.st === 'bank' ? `<em class="pt-tag ok">+${p.bk}</em>` : p.st === 'ice' ? `<em class="pt-tag cold">❄ −${p.lost}</em>` : '';
          return seatCard(s, m, `${g.ph === 'end' ? '' : st}<b class="pt-score">${num(p.t, 0)}<small>pts</small></b>${g.ph === 'end' && (g.win || []).includes(m.id) ? '<em class="pt-crown">👑</em>' : ''}`).replace('class="pt-seat', `class="pt-seat${i === 0 && num(p.t, 0) > 0 ? ' lead' : ''}`); }).join(''));
        clock();
      },
    },
    crash: {
      html: () => `<div class="cr-wrap"><canvas id="crC" width="640" height="380"></canvas><div class="cr-hist" id="crHist"></div><div class="cr-stat" id="crStat"></div></div>
        <button class="go" id="crGo" data-pa="crgo">Join round</button><div class="pt-board" id="crSeats"></div>`,
      upd(s) {
        const g = s.g; if (!g) return;
        const set = (id, h) => { const el = $(id); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } };
        set('crHist', (g.hist || []).map(v => `<span class="${v >= 2 ? 'hi' : ''}">${fx(num(v, 1))}</span>`).join(''));
        const mine = g.pl && g.pl[P.me], key = gkey(s, g.rd), want = P.it.cr && P.it.cr.r === key;
        const b = $('crGo');
        if (b) {
          let t = 'Join round', dis = false, cls = 'go';
          if (g.ph === 'bet') { if (want || mine) { t = 'You\'re in. Launching soon…'; dis = true; } else t = `Join round · ${fmt(s.bet)} chips`; }
          else if (g.ph === 'fly') { if (mine && !mine.c && !P.cashAt) { t = `Cash out ${fmt(s.bet * curM(s))}`; cls = 'go cash'; } else if (mine) { t = `Cashed at ${fx(mine.c || P.cashAt)}`; dis = true; } else { t = 'Watching this round'; dis = true; } }
          else { t = mine ? (mine.c ? `Cashed at ${fx(mine.c)}` : 'Crashed') : 'Next round soon…'; dis = true; }
          b.className = cls; b.disabled = dis; if (b.dataset.t !== t) { b.dataset.t = t; b.textContent = t; }
        }
        set('crSeats', s.mem.map(m => { const p = g.pl[m.id]; const st = !p ? (g.ph === 'bet' ? '<em class="pt-tag">Deciding</em>' : '<em class="pt-tag">Sitting out</em>') : p.c ? `<em class="pt-tag ok">${fx(p.c)}</em><b class="pt-score">+${fmt(s.bet * p.c - s.bet)}</b>` : g.ph === 'crash' ? `<em class="pt-tag cold">Busted</em><b class="pt-score l">−${fmt(s.bet)}</b>` : g.ph === 'fly' ? '<em class="pt-tag hot">Riding</em>' : '<em class="pt-tag ok">In</em>'; return seatCard(s, m, st); }).join(''));
      },
    },
    dice: {
      html: s => `<div class="hs-head"><span class="hs-rd" id="dcRd"></span><span class="hs-clk" id="dcClk"></span></div><div class="dc-track" id="dcTrack"><div class="dc-lanes" id="dcLanes"></div><div class="dc-ball" id="dcBall"><b id="dcNum">–</b></div><div class="dc-scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div></div>
        <div class="dc-ctl" id="dcCtl"><div class="dc-pick"><div class="pt-seg" id="dcO" role="group" aria-label="Over or under"><button data-do="under">Under</button><button data-do="over">Over</button></div>
          <input type="range" id="dcT" min="2" max="98" step="1" value="${P.dcT}" aria-label="Target"><div class="dc-meter" id="dcMeter"></div></div>
          <div class="dc-btns"><button class="go" id="dcLock" data-pa="dclock">Lock in</button>${P.host ? '<button class="go ghost" id="dcRoll" data-pa="dcroll">Roll for everyone</button>' : ''}</div></div>
        <div class="pt-board" id="dcSeats"></div>`,
      mount() { const r = $('dcT'); if (r) r.addEventListener('input', () => { P.dcT = Number(r.value); update(); }); dcLocal(); },
      upd(s) {
        const g = s.g; if (!g) return;
        const set = (id, h) => { const el = $(id); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } };
        const key = gkey(s, g.rd), lk = P.it.dc && P.it.dc.r === key && P.it.dc.lk, picking = g.ph === 'pick';
        set('dcRd', `Round <b>${g.rd}</b> · ${picking ? 'set your target and lock in' : g.ph === 'roll' ? 'rolling…' : 'results'}`);
        set('dcLanes', s.mem.map(m => { const p = m.id === P.me && picking ? { t: P.dcT, o: P.dcO } : g.pk[m.id]; if (!p) return `<div class="dc-lane wait" style="--pc:${colOf(m)}"><span>${esc(m.n)}</span></div>`; const a = p.o === 'over' ? p.t : 0, w = p.o === 'over' ? 100 - p.t : p.t, hit = typeof g.v === 'number' && g.ph === 'show' ? (p.o === 'over' ? g.v > p.t : g.v < p.t) : null;
          return `<div class="dc-lane${hit === true ? ' hit' : hit === false ? ' miss' : ''}${m.id === P.me ? ' me' : ''}${!g.pk[m.id] ? ' draft' : ''}" style="--pc:${colOf(m)}"><i style="left:${a}%;width:${w}%"></i><span>${esc(m.n)} · ${p.o} ${p.t} · ${fx(dMult(p.t, p.o))}</span></div>`; }).join(''));
        const ball = $('dcBall'), nm = $('dcNum');
        if (ball) { const on = typeof g.v === 'number'; ball.classList.toggle('on', on); ball.classList.toggle('rolling', g.ph === 'roll'); if (on) ball.style.left = g.v + '%'; if (nm) nm.textContent = on ? g.v.toFixed(2) : '–'; }
        const lock = $('dcLock'); if (lock) { lock.disabled = !picking; lock.textContent = !picking ? (g.ph === 'roll' ? 'Rolling…' : 'Next round soon…') : lk ? 'Locked in · tap to change' : `Lock in · ${fmt(s.bet)} chips`; lock.classList.toggle('ghost', !!lk); }
        const roll = $('dcRoll'); if (roll) { roll.disabled = !picking || !s.mem.some(m => !m.bot && g.pk[m.id]); }
        const r = $('dcT'); if (r) r.disabled = !picking || !!lk;
        document.querySelectorAll('#dcO button').forEach(b => { b.disabled = !picking || !!lk; b.setAttribute('aria-pressed', String(b.dataset.do === P.dcO)); });
        set('dcSeats', s.mem.map(m => { const p = g.pk[m.id]; const hit = p && g.ph === 'show' ? (p.o === 'over' ? g.v > p.t : g.v < p.t) : null; return seatCard(s, m, !p ? `<em class="pt-tag">${picking ? 'Picking…' : 'Sat out'}</em>` : hit === null ? `<em class="pt-tag ok">${p.o} ${p.t}</em><b class="pt-score">${fx(dMult(p.t, p.o))}</b>` : hit ? `<em class="pt-tag ok">Hit</em><b class="pt-score">+${fmt(s.bet * dMult(p.t, p.o) - s.bet)}</b>` : `<em class="pt-tag cold">Miss</em><b class="pt-score l">−${fmt(s.bet)}</b>`); }).join(''));
        dcLocal(); clock();
      },
    },
  };
  const tot = a => (a || []).reduce((x, y) => x + (y | 0), 0);
  VIEWS.golf = {
    html: () => `<div class="hs-head"><span class="hs-rd" id="goRd"></span><span class="hs-clk" id="goClk"></span></div><div class="go-stage" id="goStage"></div><div id="goEnd"></div><div class="pt-board" id="goSeats"></div>`,
    mount() { mountEl('gfs', 'goStage'); if (window.GF) window.GF.show(true); },
    upd(s) {
      const g = s.g; if (!g) return;
      setH('goRd', g.ph === 'tee' ? `Teeing off on the ${LVS[g.lv].toLowerCase()} course…` : g.ph === 'end' ? 'Final scores' : `Hole <b>${g.hole + 1}</b> of 5 · ${LVS[g.lv]} course`);
      const cur = memOf(s, g.turn);
      setH('goClk', g.ph === 'hend' ? 'Hole finished' : g.ph === 'play' && cur ? (cur.id === P.me ? 'Your turn!' : `${esc(cur.n)} is putting`) : '');
      setH('goEnd', endBar(s));
      const order = s.mem.slice().sort((a, b) => tot(g.sc[a.id]) - tot(g.sc[b.id]));
      setH('goSeats', order.map(m => { const hs = g.sc[m.id] || [], here = hs[g.hole];
        const tag = g.ph === 'end' ? '' : g.turn === m.id ? '<em class="pt-tag hot">Putting</em>' : here ? `<em class="pt-tag ok">Holed in ${here}</em>` : g.k[m.id] ? `<em class="pt-tag">${g.k[m.id]} on this hole</em>` : '';
        return seatCard(s, m, `${tag}<b class="pt-score">${tot(hs)}<small>strokes</small></b>${g.ph === 'end' && (g.win || []).includes(m.id) ? '<em class="pt-crown">👑</em>' : ''}`); }).join(''));
    },
  };
  VIEWS.pool = {
    html: () => `<div class="hs-head"><span class="hs-rd" id="poRd"></span><span class="hs-clk" id="poClk"></span></div><div class="po-table" id="poTable"></div><div id="poEnd"></div><div class="pt-board" id="poSeats"></div>`,
    mount() { mountEl('qc', 'poTable'); },
    upd(s) {
      const g = s.g; if (!g) return; const Q = D().Q;
      const left = Array.isArray(g.b) ? g.b.filter((a, i) => i > 0 && !a[2]).length : 0, cur = memOf(s, g.turn), sh = memOf(s, g.last && g.last.id);
      setH('poRd', g.ph === 'end' ? 'Table cleared' : `<b>${left}</b> ${left === 1 ? 'ball' : 'balls'} left on the table`);
      const last = g.last && sh ? (g.last.k === 'pot' ? `${esc(sh.id === P.me ? 'You' : sh.n)} potted ${g.last.n}!` : g.last.k === 'scratch' ? `${esc(sh.id === P.me ? 'You' : sh.n)} scratched` : g.last.k === 'clock' ? `${esc(sh.n)} ran out of time` : `${esc(sh.id === P.me ? 'You' : sh.n)} missed`) : '';
      setH('poClk', g.ph === 'end' ? '' : g.st === 'roll' ? 'Balls rolling…' : cur ? (cur.id === P.me ? 'Your shot! Drag back on the table and let go' : `${esc(cur.n)} is lining up${last ? ' · ' + last : ''}`) : '');
      const box = $('poTable'); if (box) box.classList.toggle('mine', !!window.PQ.can());
      setH('poEnd', endBar(s));
      const order = s.mem.slice().sort((a, b) => (g.sc[b.id] || 0) - (g.sc[a.id] || 0));
      setH('poSeats', order.map(m => seatCard(s, m, `${g.ph !== 'end' && g.turn === m.id ? `<em class="pt-tag hot">${g.st === 'roll' && g.sh === m.id ? 'Shot' : 'Shooting'}</em>` : ''}<b class="pt-score">${g.sc[m.id] || 0}<small>balls</small></b>${g.ph === 'end' && (g.win || []).includes(m.id) ? '<em class="pt-crown">👑</em>' : ''}`)).join(''));
    },
  };
  function dcLocal() { const m = $('dcMeter'); if (!m) return; const ch = P.dcO === 'over' ? 100 - P.dcT : P.dcT; const h = `<span>Win chance <b>${ch}%</b></span><span>Payout <b>${fx(dMult(P.dcT, P.dcO))}</b></span><i style="--w:${ch}%"></i>`; if (m.dataset.h !== h) { m.dataset.h = h; m.innerHTML = h; } }
  function clock() {
    const el = $('hsClk') || $('dcClk') || $('spClk'); const s = P.s; if (!el || !s || !s.g) return;
    const left = Math.max(0, Math.ceil((P.dl - now()) / 1000)), g = s.g;
    const sc = s.mode === 'spill' && g.ph === 'play' ? memOf(s, g.turn) : null;
    const t = sc && !sc.bot && P.dl ? (g.turn === P.me ? `${left}s to play` : `${left}s`) : s.mode === 'streak' && g.ph === 'call' ? `${left}s to decide` : s.mode === 'dice' && g.ph === 'pick' ? `Auto roll in ${left}s` : '';
    if (el.textContent !== t) el.textContent = t;
  }
  const curM = s => { const g = s.g; if (!g || g.ph !== 'fly' || !P.t0) return g && g.ph === 'crash' ? num(g.cr, 1) : 1; return Math.exp(K * (now() - P.t0) / 1000); };

  /* ---- crash canvas ---- */
  function syncT0() {
    const s = P.s, g = s && s.g; if (!g || s.mode !== 'crash') return;
    const k = gkey(s, g.rd);
    if (g.ph !== 'fly') { if (g.ph === 'bet') P.t0 = 0; return; }
    const est = P.recv - num(g.el, 0);
    if (P.t0k !== k || !P.t0 || Math.abs(est - P.t0) > 250) { P.t0 = est; P.t0k = k; }
  }
  const STARS = Array.from({ length: 70 }, () => [Math.random() * 640, Math.random() * 380, Math.random() * 1.3 + .3]);
  function drawCrash() {
    const cv = $('crC'), s = P.s; if (!cv || !s || !s.g) return;
    const g = s.g, W = 640, H0 = 380, dpr = Math.min(2.5, devicePixelRatio || 1), w = cv.clientWidth || W;
    const pw = Math.round(w * dpr), ph = Math.round(w * H0 / W * dpr); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const c = cv.getContext('2d'); c.setTransform(pw / W, 0, 0, pw / W, 0, 0);
    const L = 50, R = W - 20, T = 40, B = H0 - 32;
    const fly = g.ph === 'fly', crashed = g.ph === 'crash';
    const tNow = fly && P.t0 ? (now() - P.t0) / 1000 : crashed ? Math.log(num(g.cr, 1)) / K : 0;
    const cur = Math.exp(K * tNow);
    const FX = window.CRFX, tms = performance.now();
    if (FX) { FX.bg(c, W, H0, Math.min(1, Math.log(cur) / Math.log(40)), tNow * 26, tms); FX.ground(c, W, H0, Math.min(200, tNow * 70), g.ph === 'bet'); }
    else { const sky = c.createLinearGradient(0, 0, 0, H0); sky.addColorStop(0, '#0b1611'); sky.addColorStop(1, '#183126'); c.fillStyle = sky; c.fillRect(0, 0, W, H0);
    for (const [sx, sy, z] of STARS) { c.fillStyle = `rgba(246,250,233,${.15 + z * .3})`; c.fillRect(((sx - tNow * 26 * z) % W + W) % W, sy, z * 1.6, z * 1.6); } }
    const xmax = Math.max(10, tNow * 1.15), ymax = Math.max(2, cur * 1.2);
    const px = t => L + t / xmax * (R - L), py = m => B - (m - 1) / (ymax - 1) * (B - T);
    const steps = [.25, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500]; const st = steps.find(v => (ymax - 1) / v <= 5) || 500;
    c.font = '500 12px Rubik, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let v = 1; v <= ymax; v += st) { const y = py(v); c.strokeStyle = 'rgba(163,205,185,.13)'; c.lineWidth = 1; c.setLineDash([3, 6]); c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke(); c.setLineDash([]); c.fillStyle = '#a3cdb9'; c.fillText(fx(Math.round(v * 100) / 100), L - 7, y); }
    if (g.ph === 'bet') {
      const left = Math.max(0, (P.dl - now()) / 1000);
      c.textAlign = 'center'; c.fillStyle = '#faf7ee'; c.font = '30px "Russo One", sans-serif'; c.fillText(left > .2 ? `Launch in ${left.toFixed(1)}s` : 'Launching…', W / 2, H0 / 2 - 14);
      c.font = '500 14px Rubik, sans-serif'; c.fillStyle = '#a3cdb9'; c.fillText(`${Object.keys(g.pl || {}).length} of ${s.mem.length} players in`, W / 2, H0 / 2 + 22);
      if (FX) FX.rocket(c, SHOP.sk('crash'), 94, H0 - 62 + Math.sin(tms / 600) * 1.2, 0, 1.6, .35, tms);
      return;
    }
    // the curve
    const N = 120, pts = []; for (let i = 0; i <= N; i++) { const t = tNow * i / N; pts.push([px(t), py(Math.exp(K * t))]); }
    const col = crashed ? '#f08e4c' : '#c6f42d';
    const gr = c.createLinearGradient(0, T, 0, B); gr.addColorStop(0, crashed ? 'rgba(240,142,76,.32)' : 'rgba(198,244,45,.3)'); gr.addColorStop(1, 'rgba(198,244,45,0)');
    c.beginPath(); c.moveTo(pts[0][0], B); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(pts[N][0], B); c.closePath(); c.fillStyle = gr; c.fill();
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = 4; c.lineJoin = 'round'; c.shadowColor = col; c.shadowBlur = 14; c.stroke(); c.shadowBlur = 0;
    // where each player cashed out
    const cash = s.mem.map(m => ({ m, p: g.pl && g.pl[m.id] })).filter(x => x.p && x.p.c).sort((a, b) => a.p.c - b.p.c);
    const boxes = [], dots = [];
    for (const { m, p } of cash) { const t = Math.log(p.c) / K; if (t > tNow + .05) continue; dots.push({ m, p, x: px(t), y: py(p.c) }); }
    for (const d of dots) { c.beginPath(); c.arc(d.x, d.y, 7, 0, Math.PI * 2); c.fillStyle = colOf(d.m); c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#101b16'; c.stroke(); }
    c.font = '700 12px Rubik, sans-serif';
    for (const d of dots) {
      const cl = colOf(d.m), lab = `${d.m.id === P.me ? 'You' : d.m.n} ${fx(d.p.c)}`, tw = c.measureText(lab).width + 14;
      // labels sit up and to the left of the line, stepping further out until they don't overlap
      let lx = 0, ly = 0;
      for (let k = 0; k < 14; k++) {
        const up = k % 2 === 0, step = Math.floor(k / 2);
        lx = Math.min(R - tw, Math.max(L + 2, d.x - tw - 10 - (up ? 0 : 0))); ly = up ? d.y - 24 - step * 23 : d.y + 24 + step * 23;
        if (!up) lx = Math.min(R - tw, d.x + 12);
        if (ly < T - 20 || ly > B - 8) continue;
        if (!boxes.some(b => lx < b[0] + b[2] + 4 && lx + tw + 4 > b[0] && Math.abs(ly - b[1]) < 22) && !dots.some(o => o.x > lx - 6 && o.x < lx + tw + 6 && Math.abs(o.y - ly) < 16)) break;
      }
      boxes.push([lx, ly, tw]);
      c.strokeStyle = cl; c.lineWidth = 1.5; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(Math.max(lx, Math.min(lx + tw, d.x)), ly); c.stroke();
      c.fillStyle = 'rgba(16,27,22,.9)'; c.beginPath(); c.roundRect ? c.roundRect(lx, ly - 10, tw, 20, 10) : c.rect(lx, ly - 10, tw, 20); c.fill(); c.stroke();
      c.fillStyle = '#faf7ee'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(lab, lx + 7, ly);
    }
    // the rocket
    const hx = pts[N][0], hy = pts[N][1], a = Math.atan2(pts[N][1] - pts[N - 3][1], pts[N][0] - pts[N - 3][0]) || -.6;
    if (FX && !crashed) { const xs = SHOP.sk('crash'), gl = c.createRadialGradient(hx, hy, 0, hx, hy, 56); gl.addColorStop(0, `rgba(${xs.glow},.4)`); gl.addColorStop(1, `rgba(${xs.glow},0)`); c.fillStyle = gl; c.beginPath(); c.arc(hx, hy, 56, 0, 7); c.fill(); FX.rocket(c, xs, hx, hy, a + Math.PI / 2, 1.35, 1, tms); }
    else if (FX) { const sm = c.createRadialGradient(hx, hy, 0, hx, hy, 50); sm.addColorStop(0, 'rgba(255,170,60,.55)'); sm.addColorStop(.5, 'rgba(240,80,30,.25)'); sm.addColorStop(1, 'rgba(40,30,26,0)'); c.fillStyle = sm; c.beginPath(); c.arc(hx, hy, 50, 0, 7); c.fill(); }
    else {
    c.save(); c.translate(hx, hy); c.rotate(a);
    if (crashed) { c.fillStyle = '#ffd84d'; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(Math.cos(i) * 14, Math.sin(i * 1.7) * 14, 6, 0, Math.PI * 2); c.fill(); } }
    else { c.fillStyle = '#ffd84d'; c.beginPath(); c.moveTo(-14, -4); c.lineTo(-26 - Math.random() * 8, 0); c.lineTo(-14, 4); c.fill(); c.fillStyle = '#faf7ee'; c.strokeStyle = '#101b16'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = '#f08e4c'; c.beginPath(); c.moveTo(8, -6); c.quadraticCurveTo(20, 0, 8, 6); c.fill(); c.stroke(); c.fillStyle = '#3dffa2'; c.beginPath(); c.arc(-1, 0, 3, 0, Math.PI * 2); c.fill(); }
    c.restore();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '44px "Russo One", sans-serif'; c.fillStyle = crashed ? '#f08e4c' : '#faf7ee'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12;
    c.fillText(crashed ? `Crashed ${fx(num(g.cr, 1))}` : fx(cur), W / 2, 74); c.shadowBlur = 0;
  }

  /* ================= loop ================= */
  function tick() {
    if (!P.on) { if (shown) openList(); invites(); return; }
    if (P.host) hostTick(); else clientTick();
    if (P.on && P.s && P.s.ph === 'play' && P.s.g && GAMES[P.s.mode]) { const me = memOf(P.s, P.me); if (me) { GAMES[P.s.mode].settle(P.s, me); if (P.s.mode === 'golf') engines(P.s); } }
    if (shown && P.on && P.s && P.s.ph === 'lobby') lobbyUpd(P.s);
  }
  let lastF = 0, lastPush = 0;
  function frame(ts) {
    raf = 0; const dt = Math.min(.05, ((ts || 0) - lastF) / 1000) || .016; lastF = ts || 0;
    if (shown && P.on && P.s && P.s.ph === 'play' && P.s.mode === 'pool' && HOME.qc) {
      if (!P.host) poolLerp(dt);
      else if (H && H.g && H.g.st === 'roll' && now() - lastPush > 55) { lastPush = now(); hostTick(); }
      D().qDraw();
    }
    if (shown && P.on && P.s && P.s.ph === 'play') {
      syncT0();
      if (P.s.mode === 'crash') { drawCrash(); const b = $('crGo'), g = P.s.g, mine = g && g.pl && g.pl[P.me]; if (b && g.ph === 'fly' && mine && !mine.c && !P.cashAt) { const t = `Cash out ${fmt(P.s.bet * curM(P.s))}`; if (b.textContent !== t) b.textContent = t; } }
      else clock();
    }
    if (shown) raf = requestAnimationFrame(frame);
  }
  setInterval(tick, 100);

  /* ---- invites: a host lists people in its lobby presence; they get a card here ---- */
  function invites() {
    const d = D(); if (!d || !d.others || P.on) { hideToast(); return; }
    const me = d.myPeer && d.myPeer(); if (!me) return;
    const inv = d.others().find(p => { const t = p.presence && p.presence.pt; return t && t.open && okCode(t.c) && MODES[t.g] && Array.isArray(t.inv) && t.inv.includes(me) && !P.declined.has(t.c); });
    if (!inv) { hideToast(); return; }
    const t = inv.presence.pt;
    let el = $('ptToast'); if (!el) { el = document.createElement('div'); el.id = 'ptToast'; el.className = 'pt-toast'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Party invite'); document.body.appendChild(el); el.addEventListener('click', toastClick); }
    const h = `${ICON[t.g]}<p><b>${esc(d.pname(inv))}</b> invited you to a <b>${esc(MODES[t.g].n)}</b> party. ${MODES[t.g].pot ? `Buy-in ${fmt(num(t.b, 0))} chips.` : `${fmt(num(t.b, 0))} chips a round.`}</p><div><button class="vsb ok" data-tj="${esc(t.c)}">Join party</button><button class="vsb ghost" data-td="${esc(t.c)}">No thanks</button></div>`;
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; if (P.toast !== t.c) { P.toast = t.c; d.tone(700, .08, 'triangle', .05); setTimeout(() => d.tone(940, .12, 'triangle', .05), 100); } }
    el.hidden = false;
  }
  function hideToast() { const el = $('ptToast'); if (el) el.hidden = true; P.toast = null; }
  function toastClick(e) {
    const j = e.target.closest('[data-tj]'), x = e.target.closest('[data-td]');
    if (x) { P.declined.add(x.dataset.td); hideToast(); }
    if (j) { const c = j.dataset.tj; hideToast(); const d = D(); d.openCasino && d.openCasino(); location.hash = '#party'; join(c); }
  }

  /* ================= input ================= */
  function click(e) {
    const t = e.target, d = D();
    const pm = t.closest('[data-pm]');
    if (pm) { const k = pm.dataset.pm; if (H && P.host && H.ph === 'lobby') { H.mode = k; bump(); } else P.mode = k;
      document.querySelectorAll('#ptModes [data-pm]').forEach(b => { b.classList.toggle('on', b.dataset.pm === k); b.setAttribute('aria-pressed', String(b.dataset.pm === k)); });
      const de = $('ptDesc'); if (de) de.textContent = MODES[k].d; const sb = document.querySelector('[data-pa="solo"]'); if (sb) { sb.disabled = !!MODES[k].noai; sb.title = MODES[k].noai ? 'Pool is players only' : ''; } const lb = $('ptLv'); if (lb) lb.hidden = k !== 'golf'; d.tone(500, .05, 'triangle', .04); return; }
    const plv = t.closest('[data-plv]');
    if (plv && !P.on && LVS[plv.dataset.plv]) { P.lv = plv.dataset.plv; document.querySelectorAll('#ptLv [data-plv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plv === P.lv))); return; }
    if (plv && H && P.host && H.ph === 'lobby' && LVS[plv.dataset.plv]) { H.opt = Object.assign({}, H.opt, { lv: plv.dataset.plv }); bump(); document.querySelectorAll('#ptLv [data-plv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plv === plv.dataset.plv))); return; }
    const ps = t.closest('[data-ps]');
    if (ps) { const n = Number(ps.dataset.ps); if (H && P.host && H.ph === 'lobby') { if (n < H.mem.length) return note('More people have joined than that.', 'l'); H.seats = n; bump(); } else P.seats = n;
      document.querySelectorAll('#ptSeats [data-ps]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.ps) === n))); return; }
    const pj = t.closest('[data-pj]'); if (pj) { join(pj.dataset.pj); return; }
    const pi = t.closest('[data-pi]'); if (pi && H) { if (!H.inv.includes(pi.dataset.pi)) { H.inv = H.inv.concat(pi.dataset.pi).slice(-20); d.lobbyPresence(); lobbyUpd(H); note('Invite sent.', 'w'); } return; }
    const pk = t.closest('[data-pk]'); if (pk && H && H.ph === 'lobby') { HP.ban = HP.ban || new Set(); HP.ban.add(pk.dataset.pk); H.mem = H.mem.filter(m => m.id !== pk.dataset.pk); bump(); return; }
    const spb = t.closest('[data-sp]'); if (spb && P.s && P.s.mode === 'spill') { spClick(spb.dataset.sp, spb.dataset.c); return; }
    const hs = t.closest('[data-hs]'); if (hs && P.s && P.s.mode === 'streak') { const g = P.s.g; if (g.ph !== 'call') return; intent('sk', { k: `${P.s.gid}:${g.r}:${g.k}`, b: Number(hs.dataset.hs) }); d.tone(hs.dataset.hs === '1' ? 880 : 520, .07, 'triangle', .05); update(); return; }
    const dO = t.closest('[data-do]'); if (dO) { P.dcO = dO.dataset.do; document.querySelectorAll('#dcO button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.do === P.dcO))); dcLocal(); update(); return; }
    const a = t.closest('[data-pa]'); if (!a) return;
    const act = a.dataset.pa;
    if (act === 'solo' && MODES[P.mode].noai) return note(`${MODES[P.mode].n} is players only. Host a party and invite people instead.`, 'l');
    if (act === 'host' || act === 'solo') { const bet = Number(($('ptBet') || {}).value); P.bet = bet; create({ mode: P.mode, bet, seats: P.seats, solo: act === 'solo' }); }
    else if (act === 'join') join(($('ptCode') || {}).value);
    else if (act === 'leave') { if (a.dataset.arm || !(P.s && P.s.ph === 'play' && MODES[P.s.mode].pot && P.s.g && P.s.g.ph !== 'end')) leave(); else { a.dataset.arm = '1'; a.textContent = 'Tap again to forfeit'; setTimeout(() => { if (a.isConnected) { delete a.dataset.arm; a.textContent = 'Forfeit and leave'; } }, 2500); } }
    else if (act === 'start') start(false);
    else if (act === 'lobby') toLobby();
    else if (act === 'again') again();
    else if (act === 'crgo') { const s = P.s, g = s && s.g; if (!g) return; const key = gkey(s, g.rd);
      if (g.ph === 'bet') { if (d.S.bal < s.bet) return note(`You need ${fmt(s.bet)} chips to join. Tap Refill if you're out.`, 'l'); intent('cr', { r: key, j: 1 }); d.tone(520, .07, 'triangle', .05); }
      else if (g.ph === 'fly' && g.pl[P.me] && !g.pl[P.me].c && !P.cashAt) { const m = Math.floor(curM(s) * 100) / 100; P.cashAt = m; note(`Cashing out at ${fx(m)}…`, 'w'); intent('cr', { r: key, j: 1, c: m }); }
      update(); }
    else if (act === 'dclock') { const s = P.s, g = s && s.g; if (!g || g.ph !== 'pick') return; const key = gkey(s, g.rd), lk = P.it.dc && P.it.dc.r === key && P.it.dc.lk;
      if (lk) { intent('dc', { r: key, lk: 0 }); P.myPick = null; }
      else { if (d.S.bal < s.bet) return note(`You need ${fmt(s.bet)} chips to play this round.`, 'l'); P.myPick = { k: key, t: P.dcT, o: P.dcO }; intent('dc', { r: key, t: P.dcT, o: P.dcO, lk: 1 }); d.tone(620, .07, 'triangle', .05); }
      update(); }
    else if (act === 'dcroll') { if (P.host && H && H.g && H.g.ph === 'pick') { HP.roll = true; hostTick(); } }
  }
  function change(e) {
    const t = e.target;
    if (t.id === 'ptBet') { const v = Math.floor(Number(t.value)); if (!(v >= 1)) { t.value = H && P.host ? H.bet : P.bet || 1; return; } if (H && P.host && H.ph === 'lobby') { H.bet = v; bump(); } else P.bet = v; }
  }
  function keydown(e) { if (e.key === 'Enter' && e.target.id === 'ptCode') join(e.target.value); }

  /* ================= hooks for the page ================= */
  function show(on) {
    shown = !!on;
    if (!shown) { unmountAll(); P.layout = ''; }
    const root = $('partyRoot');
    if (root && !root.dataset.bound) { root.dataset.bound = '1'; root.addEventListener('click', click); root.addEventListener('change', change); root.addEventListener('keydown', keydown); }
    if (shown) { P.layout = ''; render(); if (!raf) raf = requestAnimationFrame(frame); }
  }
  window.PARTY = {
    show,
    pick(k, ai) { if (MODES[k] && !P.on) { P.mode = k; P.ai = ai ? 1 : 0; P.msg = ''; P.layout = ''; } },
    get game() { return P.s ? P.s.mode : ''; },
    get busy() { return P.on && P.s && P.s.ph === 'play' ? 1 : 0; },
    get on() { return P.on; },
    get room() { return P.room; },
    nameOf(id, un) { const m = memOf(P.s, id); return m && m.n ? String(m.n) : cleanName(un, id); },
    lobby() { // what the casino lobby shows other players about my party
      if (!P.on || !P.host || !H || H.solo) return null;
      return { c: H.c, g: H.mode, n: H.mem.length, s: H.seats, b: H.bet, open: H.ph === 'lobby' && H.mem.length < H.seats ? 1 : 0, inv: H.inv.slice(-20) };
    },
  };
})();
