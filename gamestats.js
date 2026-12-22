/* Game Stats: every finished bet is counted per game and difficulty, so payouts can be tuned from real results.
   Each player keeps one tally row (chat/glog/m/<id>) that only they can write. The admin panel adds them all up.
   A tally is [bets, wins, ties, sum of payout multipliers, chips bet, chips paid out]. Payout multipliers leave out charms and weapons. */
(() => {
  'use strict';
  const D = () => window.DFC, COL = 'chat/glog/m', LSK = 'dfc-glog', DAYS = 14, MAXROWS = 105;
  const day = t => new Date(t || Date.now()).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
  const num = v => Number.isFinite(Number(v)) ? Number(v) : 0, r3 = v => Math.round(v * 1000) / 1000;
  const addTo = (o, k, v) => { const a = o[k] || (o[k] = [0, 0, 0, 0, 0, 0]); for (let i = 0; i < 6; i++) a[i] = r3(num(a[i]) + num(v[i])); };
  let key = '', skip = false, me = null, db = null, doc = null, row = null, pend = {}, busy = false;

  /* ---------- counting ---------- */
  const tag = k => { key = String(k || ''); };
  const mute = () => { skip = true; };
  function add(g, b, m, w, pvp) {
    const k = key, s = skip; key = ''; skip = false;
    if (!g || s || !(b > 0) || D().A.lucky || D().A.peek) return; // rigged and admin-cheat rounds would spoil the numbers
    const d = day(), id = g + ':' + (pvp ? 'friends' : k || 'all');
    addTo(pend[d] || (pend[d] = {}), id, [1, m > 1 ? 1 : 0, m === 1 ? 1 : 0, m, b, w]);
    keep();
  }
  function keep() { try { localStorage.setItem(LSK, JSON.stringify({ me, pend })); } catch (e) {} }
  function init(d, uid) {
    if (!d || !uid || me) return; me = uid; db = d; doc = db.doc(COL + '/gl' + uid.replace(/\W/g, '').slice(0, 28));
    try { const o = JSON.parse(localStorage.getItem(LSK) || 'null'); if (o && o.me === me && o.pend) for (const x in o.pend) for (const k in o.pend[x]) addTo(pend[x] || (pend[x] = {}), k, o.pend[x][k]); } catch (e) {}
    setInterval(flush, 25000); addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  }
  async function flush() {
    if (busy || !doc || !Object.keys(pend).length) return; busy = true; const p = pend; pend = {};
    try {
      if (!row) { const s = await doc.get(), v = s.exists ? s.data() : null; row = v && v.all ? { days: v.days || {}, all: v.all } : { days: {}, all: {} }; }
      const n = JSON.parse(JSON.stringify(row));
      for (const x in p) for (const k in p[x]) { addTo(n.days[x] || (n.days[x] = {}), k, p[x][k]); addTo(n.all, k, p[x][k]); }
      const size = () => Object.keys(n.all).length + Object.values(n.days).reduce((a, o) => a + Object.keys(o).length, 0);
      for (const x of Object.keys(n.days).sort()) if (Object.keys(n.days).length > 1 && (Object.keys(n.days).length > DAYS || size() > MAXROWS)) delete n.days[x];
      await doc.set({ uid: me, un: D().UN || '', days: n.days, all: n.all, ts: Date.now() }); row = n;
    } catch (e) { for (const x in p) for (const k in p[x]) addTo(pend[x] || (pend[x] = {}), k, p[x][k]); }
    keep(); busy = false;
  }

  /* ---------- admin panel ---------- */
  const SKILL = ['chess', 'golf', 'sumo', 'derby', 'ronin', 'pool', 'hockey'], MIN = 30;
  const NAMES = { easy: 'Easy', mid: 'Medium', hard: 'Hard', low: 'Low', high: 'High', expert: 'Expert', master: 'Master', dare: 'Daredevil', all: 'All bets', friends: 'Vs friends', party: 'Party' };
  const lab = k => NAMES[k] || k.replace(/^(low|mid|high)\b/, m => NAMES[m]);
  let el = null, rows = [], per = '7', cat = 'skill', openK = '', loaded = 0;
  function sumUp() {
    const T = {}, from = per === 'all' ? '' : day(Date.now() - (Number(per) - 1) * 864e5);
    for (const r of rows) {
      const mine = {}; if (per === 'all') { for (const k in r.all || {}) addTo(mine, k, r.all[k]); } else for (const x in r.days || {}) if (x >= from) for (const k in r.days[x]) addTo(mine, k, r.days[x][k]);
      for (const k in mine) { const t = T[k] || (T[k] = { k, v: [0, 0, 0, 0, 0, 0], who: [] }); mine[k].forEach((n, i) => { t.v[i] += num(n); }); t.who.push({ un: r.un || 'Player', v: mine[k] }); }
    }
    return Object.values(T);
  }
  const pct = v => Math.round(v * 100) + '%';
  function verdict(g, df, v) {
    if (df === 'friends') return ['Player vs player', ''];
    if (v[0] < MIN) return [`Need ${MIN - v[0]} more bets`, ''];
    const r = v[3] / v[0];
    if (!SKILL.includes(g)) return ['Set by the odds', ''];
    return r > 1.1 ? ['Too easy: nerf', 'bad'] : r > 1 ? ['A bit easy', 'warn'] : r < .6 ? ['Too hard: buff', 'cold'] : ['Balanced', 'good'];
  }
  function draw() {
    const d = D(), e = d.esc, T = sumUp().map(t => { const i = t.k.indexOf(':'); return { ...t, g: t.k.slice(0, i), df: t.k.slice(i + 1) }; }).filter(t => d.GN[t.g] && (cat === 'all' || SKILL.includes(t.g) === (cat === 'skill')));
    const by = {}; T.forEach(t => (by[t.g] || (by[t.g] = [])).push(t));
    const rank = k => { const i = ['easy', 'low', 'mid', 'high', 'hard', 'expert', 'dare', 'master', 'all', 'party', 'friends'].indexOf(k.split(' ')[0]); return i < 0 ? 5 : i; };
    const n = v => v.reduce((a, t) => a + t.v[0], 0);
    el.querySelectorAll('[data-per]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.per === per)));
    el.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    el.querySelector('.gsb').innerHTML = !loaded ? '<p class="gsn">Loading…</p>' : !T.length ? '<p class="gsn">No finished bets in this period yet. Results show up here about 30 seconds after someone plays.</p>' :
      Object.keys(by).sort((a, b) => n(by[b]) - n(by[a])).map(g => `<section class="gsg"><h3>${e(d.GN[g])}<small>${n(by[g]).toLocaleString()} bet${n(by[g]) === 1 ? "" : "s"}</small></h3>
        <div class="gsr gsh"><span>Difficulty</span><span>Bets</span><span>Players</span><span>Win rate</span><span>Pays back</span><span>Players' chips</span><span>Verdict</span></div>` +
        by[g].sort((a, b) => rank(a.df) - rank(b.df) || a.df.localeCompare(b.df, 'en', { numeric: true })).map(t => {
          const v = t.v, [vt, vc] = verdict(g, t.df, v), net = v[5] - v[4], o = openK === t.k;
          return `<button type="button" class="gsr${o ? ' on' : ''}" data-k="${e(t.k)}" aria-expanded="${o}"><b>${e(lab(t.df))}</b><span>${v[0].toLocaleString()}</span><span>${t.who.length}</span><span class="gsw"><i style="width:${Math.min(100, v[1] / v[0] * 100)}%"></i><em>${pct(v[1] / v[0])}</em></span><span>${pct(v[3] / v[0])}</span><span class="${net > 0 ? 'up' : net < 0 ? 'dn' : ''}">${net > 0 ? '+' : net < 0 ? '−' : ''}${e(d.fmt(Math.abs(net)))}</span><span class="gsv ${vc}">${e(vt)}</span></button>` +
            (o ? `<div class="gsp">${t.who.sort((a, b) => b.v[0] - a.v[0]).slice(0, 12).map(w => `<span><b>@${e(w.un)}</b>${w.v[0].toLocaleString()} bets, won ${pct(w.v[1] / w.v[0])}, pays back ${pct(w.v[3] / w.v[0])}</span>`).join('')}</div>` : '');
        }).join('') + '</section>').join('');
  }
  async function load() {
    try { const q = await db.collection(COL).limit(1000).get(); rows = q.docs.map(x => x.data()).filter(r => r && r.uid); loaded = 1; draw(); }
    catch (e) { loaded = 1; el.querySelector('.gsb').innerHTML = '<p class="gsn">Could not load the stats. Try again in a moment.</p>'; }
  }
  const CSS = `#gsm{position:fixed;inset:0;z-index:60;background:rgba(2,10,6,.78);display:grid;place-items:center;padding:24px}#gsm[hidden]{display:none}
#gsm .gsx{width:min(1060px,100%);max-height:calc(100vh - 48px);display:flex;flex-direction:column;border-radius:20px;border:1.5px solid rgba(246,227,168,.6);background:radial-gradient(90% 50% at 50% 0,rgba(61,220,150,.2),transparent 70%),linear-gradient(180deg,#0f4a34,#06180f);box-shadow:0 6px 0 #03100a,0 30px 70px rgba(0,0,0,.6);font-family:Rubik,sans-serif;color:#eaf6ee}
#gsm header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:18px 20px 14px}#gsm h2{margin:0 auto 0 0;font:800 24px Rubik,sans-serif;background:linear-gradient(180deg,#fff,#ffe39a);-webkit-background-clip:text;background-clip:text;color:transparent}
#gsm .gst{display:flex;gap:4px;padding:4px;border-radius:12px;background:#04140d;border:1px solid rgba(246,227,168,.2)}#gsm .gst button,#gsm .gsc{border:0;border-radius:9px;padding:0 13px;min-height:36px;font:700 14px Rubik,sans-serif;color:#cfe8da;background:transparent;cursor:pointer}#gsm .gst button:hover{color:#fff}#gsm .gst button[aria-pressed=true]{background:linear-gradient(180deg,#ffe39a,#c9973a);color:#241700}
#gsm .gsc{background:linear-gradient(180deg,#1f6e4c,#0f4630);box-shadow:inset 0 0 0 1px rgba(246,227,168,.4),0 3px 0 #04130c}#gsm .gsc:active{transform:translateY(2px);box-shadow:inset 0 0 0 1px rgba(246,227,168,.4),0 1px 0 #04130c}
#gsm .gsb{overflow:auto;padding:0 20px 20px;display:grid;grid-auto-rows:max-content;gap:14px}#gsm .gsn{margin:0;padding:40px 10px;text-align:center;color:#a9cdbb}#gsm .gsf{margin:0;padding:0 20px 14px;color:#a9cdbb;font-size:14px;line-height:1.45}
#gsm .gsg{border-radius:14px;background:rgba(3,16,10,.62);border:1px solid rgba(61,220,150,.25);overflow:hidden}#gsm h3{margin:0;padding:12px 16px 8px;font:800 18px Rubik,sans-serif;color:#ffe39a}#gsm h3 small{margin-left:10px;font:500 14px Rubik,sans-serif;color:#a9cdbb}
#gsm .gsr{display:grid;grid-template-columns:1.3fr .7fr .7fr 1.2fr .9fr 1.4fr 1.5fr;gap:12px;align-items:center;width:100%;padding:9px 16px;border:0;border-top:1px solid rgba(255,255,255,.07);background:transparent;color:inherit;font:500 15px Rubik,sans-serif;text-align:left;font-variant-numeric:tabular-nums}#gsm button.gsr{cursor:pointer}#gsm button.gsr:hover,#gsm .gsr.on{background:rgba(61,220,150,.1)}#gsm .gsh{color:#8fb7a3;font-size:13px;padding:4px 16px 7px;border-top:0}
#gsm .gsw{position:relative;height:24px;border-radius:7px;background:#04140d;overflow:hidden}#gsm .gsw i{position:absolute;inset:0 auto 0 0;background:linear-gradient(180deg,#2fae78,#1a7a52)}#gsm .gsw em{position:relative;display:block;padding-left:9px;line-height:24px;font-style:normal;font-weight:700}
#gsm .up{color:#7ff0b8}#gsm .dn{color:#ffb39a}#gsm .gsv{color:#a9cdbb}#gsm .gsv.bad{color:#ff9d84;font-weight:700}#gsm .gsv.warn{color:#ffd879;font-weight:700}#gsm .gsv.good{color:#7ff0b8;font-weight:700}#gsm .gsv.cold{color:#e8d9ff;font-weight:700}
#gsm .gsp{display:grid;grid-template-columns:1fr 1fr;gap:6px 20px;padding:8px 16px 14px;color:#bcd9ca;font-size:14px}#gsm .gsp b{margin-right:8px;color:#fff}`;
  function show() {
    if (!D().ADMIN || !db) return false;
    if (!el) {
      const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
      el = document.createElement('div'); el.id = 'gsm'; el.hidden = true;
      el.innerHTML = `<div class="gsx" role="dialog" aria-modal="true" aria-label="Game Stats"><header><h2>Game Stats</h2>
        <div class="gst"><button type="button" data-cat="skill">Skill games</button><button type="button" data-cat="luck">Luck games</button><button type="button" data-cat="all">All</button></div>
        <div class="gst"><button type="button" data-per="1">Today</button><button type="button" data-per="7">7 days</button><button type="button" data-per="all">All time</button></div>
        <button type="button" class="gsc" data-x>Close</button></header>
        <p class="gsf">"Pays back" is what an average bet returns, before charms and weapons. Over 100% means players are making chips. Click a row to see who is playing it.</p><div class="gsb"></div></div>`;
      document.body.append(el);
      el.addEventListener('click', e => {
        if (e.target === el || e.target.closest('[data-x]')) { el.hidden = true; return; } const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.per) per = b.dataset.per; else if (b.dataset.cat) cat = b.dataset.cat; else if (b.dataset.k) openK = openK === b.dataset.k ? '' : b.dataset.k; draw();
      });
      addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) { e.stopPropagation(); el.hidden = true; } }, true);
      setInterval(() => { if (!el.hidden && !document.hidden) load(); }, 30000);
    }
    el.hidden = false; draw(); flush().then(load); return true;
  }
  window.GSTATS = { tag, mute, add, init, flush, show };
})();
