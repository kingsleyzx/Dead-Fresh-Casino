/* Dead Fresh Carlton: the Casino Shop. Lucky Crates (game skins), Charm Crates
   (per-game boosts), luck potions, the skin locker and the horizontal roll.
   Everything is bought with play chips; nothing here costs or pays real money.
   The main script reads skins through window.SHOP.sk(game) and lets charms adjust
   payouts through window.SHOP.charm(...). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const D = () => window.DFC;

  /* ================= odds (placeholders until the owner sets them) ================= */
  const RAR = [
    { n: 'Common', c: '#b9d3c6', w: 55 },
    { n: 'Uncommon', c: '#3dffa2', w: 25 },
    { n: 'Rare', c: '#4db8ff', w: 12 },
    { n: 'Epic', c: '#c77dff', w: 6 },
    { n: 'Legendary', c: '#ffd84d', w: 2 }
  ];
  const CRATE_PCT = .01, CHARM_PCT = .05, DUPE_BACK = .5;
  /* charm strength by rarity: up = extra on winnings, cut = share of a loss handed back */
  const CHARM = [{ up: .10, cut: .05 }, { up: .25, cut: .08 }, { up: .45, cut: .12 }, { up: .70, cut: .16 }, { up: 1.00, cut: .20 }];
  const CHARM_PLAYS = 10;
  const POTS = [
    { lv: 1, n: 'Luck Potion', boost: .5, pct: .2, c: '#3dffa2' },
    { lv: 2, n: 'Greater Luck Potion', boost: 1, pct: .4, c: '#4db8ff' },
    { lv: 3, n: 'Supreme Luck Potion', boost: 2, pct: .8, c: '#ffd84d' }
  ];
  const POT_ROLLS = 100;
  const GAMES = ['chess', 'plinko', 'crash', 'mines', 'pool', 'wheel', 'hockey'];
  const CGAMES = GAMES.concat('dice');
  const GNAME = { chess: 'Chess', plinko: 'Plinko', crash: 'Crash', mines: 'Mines', pool: 'Pool', wheel: 'Wheel', hockey: 'Table Hockey', dice: 'Dice' };

  /* ================= skins ================= */
  const DEF = {
    plinko: { b: '#f08e4c', h: '#f8c5a3', t: '240,142,76' },
    crash: { body: '#fdfbf6', belly: '#d3d9be', fin: '#f08e4c', win: '#c6f42d', fl: '#ffd84d', fl2: '#fff3c4', line: '#ffd84d', glow: '255,216,77', sp: null },
    mines: { t1: '#54bf8d', t2: '#3b8d67', sh: '#33644d', pat: '', g: ['#c6f42d', '#a7d219', '#e2f995'], m: ['#f08e4c', '#fadbc7'] },
    pool: { cols: ['#ffd23f', '#48bd86', '#e0402f', '#6a3fa0', '#ff8a3d', '#2f9e5b', '#8b1e2d', '#1b1414', '#ffd23f', '#48bd86'], cue: '#f6f1e7', base: '#f6f1e7' },
    wheel: { pal: { 0: '#294638', 1.2: '#c6f42d', 1.5: '#ffd84d', 1.7: '#ff9f43', 2: '#f08e4c', 3: '#f2985c', 3.3: '#fdfbf6', 29.7: '#ffd84d' }, rim: ['#ffe8a3', '#c98a1c', '#ffd56a'], on: '#fff6cf', off: '#7a5410', ink: '#1d1200' },
    hockey: { m: ['#c6f42d', '#a2cc19', '#e5fa9f'], pk: '#375f4c', pr: '#ffd84d', tr: '255,216,77' },
    chess: { w: { c: '#e2d4b8', r: .34, m: 0, cc: .55, e: .55 }, b: { c: '#0b0806', r: .32, m: 0, cc: .9, e: .35 } }
  };
  const SK = [
    // chess
    { id: 'chs-box', g: 'chess', r: 0, n: 'Boxwood & Rosewood', p: { w: { c: '#e8c98f', r: .45, cc: .4, e: .5 }, b: { c: '#5a1f12', r: .38, cc: .7, e: .45 } } },
    { id: 'chs-club', g: 'chess', r: 0, n: 'Clubhouse Green', p: { w: { c: '#efe8d6', r: .34, cc: .55, e: .55 }, b: { c: '#0f3a24', r: .3, cc: .9, e: .45 } } },
    { id: 'chs-marble', g: 'chess', r: 1, n: 'Carrara Marble', p: { w: { c: '#f4f2ee', r: .16, cc: 1, e: .8 }, b: { c: '#1d1f22', r: .14, cc: 1, e: .7 } } },
    { id: 'chs-jade', g: 'chess', r: 2, n: 'Jade & Onyx', p: { w: { c: '#5fc48f', r: .12, cc: 1, e: .9 }, b: { c: '#07090a', r: .1, cc: 1, e: .8 } } },
    { id: 'chs-crystal', g: 'chess', r: 3, n: 'Crystal & Smoke', p: { w: { c: '#eaf6ff', r: .04, cc: 1, e: 1.4, o: .62 }, b: { c: '#3a3f47', r: .04, cc: 1, e: 1.2, o: .78 } } },
    { id: 'chs-gold', g: 'chess', r: 4, n: '24K Gold & Platinum', p: { w: { c: '#f0c24e', r: .26, m: 1, cc: .35, e: .85 }, b: { c: '#c9d0d8', r: .24, m: 1, cc: .35, e: .8 } } },
    // plinko
    { id: 'plk-mint', g: 'plinko', r: 0, n: 'Mint Ball', p: { b: '#3dffa2', h: '#c9ffe5', t: '61,255,162' } },
    { id: 'plk-ice', g: 'plinko', r: 0, n: 'Ice Ball', p: { b: '#7fd3ff', h: '#e2f6ff', t: '127,211,255' } },
    { id: 'plk-golf', g: 'plinko', r: 1, n: 'Tour Golf Ball', p: { b: '#fbfbf6', h: '#ffffff', t: '198,244,45', golf: 1 } },
    { id: 'plk-ember', g: 'plinko', r: 2, n: 'Ember', p: { b: '#ff4d2e', h: '#ffc07a', t: '255,120,40', glow: '#ff6a2e' } },
    { id: 'plk-neon', g: 'plinko', r: 3, n: 'Neon Pulse', p: { b: '#c6f42d', h: '#f4ffd0', t: '198,244,45', glow: '#c6f42d', pulse: 1 } },
    { id: 'plk-rainbow', g: 'plinko', r: 4, n: 'Prism', p: { b: '#ff5ec4', h: '#ffffff', t: '255,255,255', rainbow: 1, glow: '#ffffff' } },
    // crash
    { id: 'crs-stealth', g: 'crash', r: 0, n: 'Stealth', p: { body: '#2b2f33', belly: '#1a1d20', fin: '#4a5157', win: '#7fd3ff', fl: '#7fd3ff', fl2: '#e2f6ff', line: '#7fd3ff', glow: '127,211,255', sp: '127,211,255' } },
    { id: 'crs-mint', g: 'crash', r: 0, n: 'Mint Condition', p: { body: '#e9fff4', belly: '#bfe9d3', fin: '#3dffa2', win: '#101b16', fl: '#3dffa2', fl2: '#e9fff4', line: '#3dffa2', glow: '61,255,162', sp: '61,255,162' } },
    { id: 'crs-cherry', g: 'crash', r: 1, n: 'Cherry Bomb', p: { body: '#ff4d5e', belly: '#c22c3b', fin: '#ffffff', win: '#ffd84d', fl: '#ffd84d', fl2: '#ffffff', line: '#ff6b78', glow: '255,77,94', sp: '255,90,110' } },
    { id: 'crs-plasma', g: 'crash', r: 2, n: 'Plasma', p: { body: '#8e5bff', belly: '#5d33c7', fin: '#ff5ec4', win: '#c6f42d', fl: '#ff5ec4', fl2: '#ffd6f2', line: '#c77dff', glow: '199,125,255', sp: '255,94,196' } },
    { id: 'crs-gold', g: 'crash', r: 3, n: 'Gold Rush', p: { body: '#ffd84d', belly: '#c99a12', fin: '#101b16', win: '#ffffff', fl: '#ffffff', fl2: '#fff6cf', line: '#ffd84d', glow: '255,216,77', sp: '255,216,77', sparkle: 1 } },
    { id: 'crs-comet', g: 'crash', r: 4, n: 'Rainbow Comet', p: { body: '#ffffff', belly: '#dfe7ff', fin: '#ff5ec4', win: '#4db8ff', fl: '#ffffff', fl2: '#ffffff', line: '#ffffff', glow: '255,255,255', sp: '255,255,255', rainbow: 1 } },
    // mines
    { id: 'mns-ruby', g: 'mines', r: 0, n: 'Ruby Vault', p: { t1: '#c2414f', t2: '#8a2733', sh: '#5e1820', pat: '', g: ['#ff4d6d', '#c9183e', '#ffb3c1'], m: ['#2b2f33', '#8a949c'] } },
    { id: 'mns-sapph', g: 'mines', r: 0, n: 'Sapphire Dots', p: { t1: '#3b6fd8', t2: '#2a4fa3', sh: '#1d3670', pat: 'radial-gradient(rgba(255,255,255,.16) 2px,transparent 2.5px) 0 0/14px 14px', g: ['#4db8ff', '#1f7fd1', '#c9ecff'], m: ['#ff8a3d', '#ffd9bd'] } },
    { id: 'mns-argyle', g: 'mines', r: 1, n: 'Clubhouse Argyle', p: { t1: '#2f7a52', t2: '#1f5539', sh: '#143826', pat: 'linear-gradient(45deg,rgba(255,255,255,.09) 25%,transparent 25%,transparent 75%,rgba(255,255,255,.09) 75%) 0 0/22px 22px,linear-gradient(45deg,rgba(0,0,0,.12) 25%,transparent 25%,transparent 75%,rgba(0,0,0,.12) 75%) 11px 11px/22px 22px', g: ['#3dffa2', '#18b46c', '#c9ffe5'], m: ['#f2e9d8', '#ffffff'] } },
    { id: 'mns-marble', g: 'mines', r: 2, n: 'Diamond Marble', p: { t1: '#eceae4', t2: '#c9c6bd', sh: '#9e9a8f', pat: 'linear-gradient(115deg,transparent 40%,rgba(120,120,120,.18) 42%,transparent 46%),linear-gradient(35deg,transparent 60%,rgba(120,120,120,.14) 62%,transparent 65%)', g: ['#e8fbff', '#9fd8ea', '#ffffff'], m: ['#1d1f22', '#8a949c'] } },
    { id: 'mns-gold', g: 'mines', r: 3, n: 'Black Card', p: { t1: '#232323', t2: '#111111', sh: '#000000', pat: 'repeating-linear-gradient(90deg,rgba(255,216,77,.16) 0 1px,transparent 1px 9px)', g: ['#ffd84d', '#c99a12', '#fff3c4'], m: ['#ff4d5e', '#ffc2c8'], glow: '#ffd84d' } },
    { id: 'mns-galaxy', g: 'mines', r: 4, n: 'Galaxy', p: { t1: '#4b2a8c', t2: '#1c0f3d', sh: '#0e0726', pat: 'radial-gradient(1.5px 1.5px at 20% 30%,#fff,transparent),radial-gradient(1px 1px at 70% 60%,#fff,transparent),radial-gradient(1.2px 1.2px at 40% 80%,#c9ecff,transparent),radial-gradient(1px 1px at 85% 20%,#ffd6f2,transparent)', g: ['#ff5ec4', '#7d3cff', '#c9ecff'], m: ['#3dffa2', '#e9fff4'], glow: '#c77dff' } },
    // pool
    { id: 'pol-pastel', g: 'pool', r: 0, n: 'Pastel Set', p: { cols: ['#ffe28a', '#9be7c4', '#ff9e94', '#c3a6f0', '#ffc39a', '#8fd6a8', '#e89aa8', '#4a4a4a', '#ffe28a', '#9be7c4'], cue: '#fffdf7', base: '#fffdf7' } },
    { id: 'pol-mono', g: 'pool', r: 0, n: 'Monochrome', p: { cols: ['#d9d9d9', '#bdbdbd', '#a1a1a1', '#858585', '#696969', '#4d4d4d', '#313131', '#111111', '#d9d9d9', '#bdbdbd'], cue: '#ffffff', base: '#ffffff' } },
    { id: 'pol-neon', g: 'pool', r: 1, n: 'Neon Rack', p: { cols: ['#fff200', '#39ff14', '#ff3131', '#bc13fe', '#ff8b00', '#00ffd5', '#ff1f8e', '#111111', '#fff200', '#39ff14'], cue: '#ffffff', base: '#f6f1e7', glow: 1 } },
    { id: 'pol-jewel', g: 'pool', r: 2, n: 'Crown Jewels', p: { cols: ['#ffd84d', '#18b46c', '#d0103a', '#5b2bd6', '#ff7a1a', '#0f8f6e', '#9e1239', '#0b0b0b', '#ffd84d', '#18b46c'], cue: '#f9f6ff', base: '#f9f6ff', shine: 1 } },
    { id: 'pol-metal', g: 'pool', r: 3, n: 'Chrome & Gold', p: { cols: ['#ffd84d', '#d8dee6', '#ffcf5c', '#b9c2cc', '#e6b13a', '#c7ced6', '#d9a62b', '#2b2f33', '#ffd84d', '#d8dee6'], cue: '#ffffff', base: '#eef2f6', metal: 1 } },
    { id: 'pol-galaxy', g: 'pool', r: 4, n: 'Cosmic Rack', p: { cols: [], cue: '#ffffff', base: '#ffffff', rainbow: 1, glow: 1 } },
    // wheel
    { id: 'whl-mint', g: 'wheel', r: 0, n: 'Mint Julep', p: { pal: { 0: '#1f3a2e', 1.2: '#9be7c4', 1.5: '#3dffa2', 1.7: '#5fd39b', 2: '#18b46c', 3: '#c9ffe5', 3.3: '#ffffff', 29.7: '#3dffa2' }, rim: ['#e9fff4', '#3a9c70', '#c9ffe5'], on: '#e9fff4', off: '#1f5539', ink: '#0b1f15' } },
    { id: 'whl-ocean', g: 'wheel', r: 0, n: 'Ocean Club', p: { pal: { 0: '#13263d', 1.2: '#7fd3ff', 1.5: '#4db8ff', 1.7: '#2f8fe0', 2: '#1f6cc4', 3: '#c9ecff', 3.3: '#ffffff', 29.7: '#4db8ff' }, rim: ['#e2f6ff', '#3a6c9c', '#c9ecff'], on: '#e2f6ff', off: '#1d3670', ink: '#08152a' } },
    { id: 'whl-sunset', g: 'wheel', r: 1, n: 'Sunset Drive', p: { pal: { 0: '#3d1f2a', 1.2: '#ffb36b', 1.5: '#ff8a5c', 1.7: '#ff6b6b', 2: '#ff4d8d', 3: '#ffd27a', 3.3: '#fff2d6', 29.7: '#ffd84d' }, rim: ['#ffe0c2', '#d1543b', '#ffc4a3'], on: '#fff2d6', off: '#7a2e1f', ink: '#2a0f0a' } },
    { id: 'whl-royal', g: 'wheel', r: 2, n: 'Royal Purple', p: { pal: { 0: '#24123f', 1.2: '#b18cff', 1.5: '#ffd84d', 1.7: '#8e5bff', 2: '#c77dff', 3: '#ffe9a3', 3.3: '#ffffff', 29.7: '#ffd84d' }, rim: ['#fff3c4', '#c99a12', '#ffe08a'], on: '#fff3c4', off: '#4b2a8c', ink: '#1a0b33' } },
    { id: 'whl-onyx', g: 'wheel', r: 3, n: 'Onyx & Gold', p: { pal: { 0: '#0c0c0c', 1.2: '#3a3a3a', 1.5: '#c99a12', 1.7: '#585858', 2: '#e6b13a', 3: '#8a8a8a', 3.3: '#fff3c4', 29.7: '#ffd84d' }, rim: ['#fff3c4', '#8a6a10', '#ffd84d'], on: '#ffd84d', off: '#2b2210', ink: '#0c0c0c', inkLight: '#fff3c4' } },
    { id: 'whl-prism', g: 'wheel', r: 4, n: 'Prism Wheel', p: { pal: DEFPAL(), rim: ['#ffffff', '#b9c2cc', '#ffffff'], on: '#ffffff', off: '#555555', ink: '#101010', rainbow: 1 } },
    // hockey
    { id: 'hky-ice', g: 'hockey', r: 0, n: 'Ice Blue', p: { m: ['#7fd3ff', '#3f9fd6', '#e2f6ff'], pk: '#1d3670', pr: '#7fd3ff', tr: '127,211,255' } },
    { id: 'hky-ember', g: 'hockey', r: 0, n: 'Ember', p: { m: ['#ff6a3d', '#c4421d', '#ffd0bd'], pk: '#3a1a10', pr: '#ff6a3d', tr: '255,106,61' } },
    { id: 'hky-royal', g: 'hockey', r: 1, n: 'Royal', p: { m: ['#8e5bff', '#5d33c7', '#e3d6ff'], pk: '#24123f', pr: '#ffd84d', tr: '199,125,255' } },
    { id: 'hky-chrome', g: 'hockey', r: 2, n: 'Chrome', p: { m: ['#d8dee6', '#8a949c', '#ffffff'], pk: '#111111', pr: '#d8dee6', tr: '216,222,230', metal: 1 } },
    { id: 'hky-gold', g: 'hockey', r: 3, n: 'Gold Standard', p: { m: ['#ffd84d', '#c99a12', '#fff3c4'], pk: '#1a1405', pr: '#ffd84d', tr: '255,216,77', metal: 1, glow: '#ffd84d' } },
    { id: 'hky-neon', g: 'hockey', r: 4, n: 'Neon Rainbow', p: { m: ['#ff5ec4', '#7d3cff', '#ffffff'], pk: '#101010', pr: '#ffffff', tr: '255,255,255', rainbow: 1, glow: '#ffffff' } }
  ];
  function DEFPAL() { return { 0: '#222222', 1.2: '#ff5e5e', 1.5: '#ffd84d', 1.7: '#3dffa2', 2: '#4db8ff', 3: '#c77dff', 3.3: '#ffffff', 29.7: '#ff5ec4' }; }
  const BYID = {}; SK.forEach(s => { BYID[s.id] = s; if (s.g === 'chess') s.p.srgb = 1; });

  /* ================= inventory (kept in the player's wallet) ================= */
  function inv() {
    const d = D(); if (!d) return { sk: [], eq: {}, pot: null, ch: {} };
    const S = d.S; let v = S.inv;
    if (!v || typeof v !== 'object') v = S.inv = {};
    if (!Array.isArray(v.sk)) v.sk = [];
    v.sk = v.sk.filter(id => BYID[id]);
    if (!v.eq || typeof v.eq !== 'object') v.eq = {};
    for (const g in v.eq) if (v.eq[g] && (!BYID[v.eq[g]] || !v.sk.includes(v.eq[g]))) delete v.eq[g];
    if (v.pot && !(POTS[v.pot.lv - 1] && v.pot.left > 0)) v.pot = null;
    if (!v.ch || typeof v.ch !== 'object') v.ch = {};
    for (const g of Object.keys(v.ch)) { if (!GNAME[g] || !Array.isArray(v.ch[g])) { delete v.ch[g]; continue; } v.ch[g] = v.ch[g].filter(c => c && CHARM[c.r] && c.left > 0).slice(0, 20); if (!v.ch[g].length) delete v.ch[g]; }
    return v;
  }
  const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') ? merge(a[k], b[k]) : b[k]; return o; };
  const skCache = {};
  function sk(g) {
    const d = D(); if (!d || !DEF[g]) return DEF[g];
    const id = d.S.inv && d.S.inv.eq ? d.S.inv.eq[g] : null, s = id && BYID[id];
    if (!s) return DEF[g];
    return skCache[id] || (skCache[id] = merge(DEF[g], s.p));
  }

  /* ================= charms ================= */
  function charmOf(g) { const v = inv(); const l = v.ch[g]; return l && l.length ? l[0] : null; }
  /* returns the adjusted payout and uses up one play */
  function charm(g, bet, w) {
    const v = inv(), l = v.ch[g]; if (!l || !l.length) return null;
    const c = l[0], k = CHARM[c.r]; let nw = w;
    if (w > bet) nw = bet + (w - bet) * (1 + k.up);
    else if (w < bet) nw = w + (bet - w) * k.cut;
    nw = Math.floor(nw * 100) / 100;
    c.left--; if (c.left <= 0) { l.shift(); if (!l.length) delete v.ch[g]; }
    setTimeout(() => { pill(); if (on) render(); }, 0);
    return { w: nw, extra: Math.round((nw - w) * 100) / 100, r: c.r };
  }
  function pill() {
    const el = $('charmPill'); if (!el) return; const d = D(); if (!d) return;
    const g = d.view, c = GNAME[g] ? charmOf(g) : null, l = c ? inv().ch[g] : null;
    if (!c) { el.hidden = true; return; }
    const k = CHARM[c.r], more = l.length - 1;
    el.hidden = false; el.style.setProperty('--rc', RAR[c.r].c);
    el.innerHTML = `${CLOVER}<span><b>${RAR[c.r].n} charm</b> +${Math.round(k.up * 100)}% on wins · ${Math.round(k.cut * 100)}% of losses back</span><em>${c.left} ${c.left === 1 ? 'play' : 'plays'} left${more ? ` · +${more} queued` : ''}</em>`;
  }

  /* ================= odds ================= */
  function luck() { const p = inv().pot; return p ? POTS[p.lv - 1].boost : 0; }
  function weights(L) { return RAR.map((r, k) => r.w * (1 + L * k / 4)); }
  function odds(L) { const w = weights(L), t = w.reduce((a, b) => a + b, 0); return w.map(x => x / t); }
  function rollRar(L) { const o = odds(L); let x = Math.random(); for (let k = 0; k < o.length; k++) { if ((x -= o[k]) < 0) return k; } return 0; }
  const pickSkin = r => { const l = SK.filter(s => s.r === r); return l[Math.floor(Math.random() * l.length)]; };
  const pickCharm = r => ({ kind: 'charm', r, g: CGAMES[Math.floor(Math.random() * CGAMES.length)] });
  const price = pct => { const d = D(); return d ? Math.max(1, Math.floor(d.S.bal * pct)) : 1; };

  /* ================= previews ================= */
  const CLOVER = '<svg class="clv" viewBox="0 0 24 24" aria-hidden="true"><g fill="#3dffa2" stroke="#101b16" stroke-width="1.3"><circle cx="8.5" cy="8.5" r="4.3"/><circle cx="15.5" cy="8.5" r="4.3"/><circle cx="8.5" cy="15.5" r="4.3"/><circle cx="15.5" cy="15.5" r="4.3"/></g><path d="M12 12l5 10" stroke="#101b16" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#c6f42d"/></svg>';
  function gemSvg(p) {
    const g = p.g;
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 15 14 6h12l7 9-13 20z" fill="${g[0]}"/><path d="M7 15h26L20 35z" fill="${g[1]}"/><path d="M14 6l-2 9h16l-2-9z" fill="${g[2]}"/><path d="M12 15l8 20 8-20z" fill="${g[0]}"/><g fill="none" stroke="#101b16" stroke-width="2.2" stroke-linejoin="round"><path d="M7 15 14 6h12l7 9-13 20z"/><path d="M7 15h26M14 6l-2 9 8 20 8-20-2-9"/></g><path d="M15.5 8.5l-1.2 4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  function mineSvg(p) {
    const m = p.m;
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3v7M20 30v7M3 20h7M30 20h7M8 8l5 5M27 27l5 5M8 32l5-5M27 13l5-5" stroke="#101b16" stroke-width="5.5" stroke-linecap="round"/><path d="M20 3v7M20 30v7M3 20h7M30 20h7M8 8l5 5M27 27l5 5M8 32l5-5M27 13l5-5" stroke="${m[0]}" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="20" r="11" fill="${m[0]}" stroke="#101b16" stroke-width="2.4"/><circle cx="16" cy="16" r="3.4" fill="${m[1]}"/></svg>`;
  }
  const RAINBOW = 'conic-gradient(#ff5e5e,#ffd84d,#3dffa2,#4db8ff,#c77dff,#ff5ec4,#ff5e5e)';
  function preview(g, id) {
    const p = id ? merge(DEF[g], BYID[id].p) : DEF[g];
    if (g === 'plinko') {
      const bg = p.rainbow ? RAINBOW : p.golf ? 'radial-gradient(circle at 35% 30%,#fff,#e6e6dc 70%,#bdbdb0)' : `radial-gradient(circle at 35% 30%,${p.h},${p.b} 60%)`;
      return `<i class="pv ball${p.golf ? ' golf' : ''}" style="background:${bg};${p.glow ? `box-shadow:0 0 18px ${p.glow}` : ''}"></i>`;
    }
    if (g === 'crash') {
      const fill = p.rainbow ? 'url(#rbw)' : p.line;
      return `<svg class="pv" viewBox="0 0 80 60" aria-hidden="true"><defs><linearGradient id="rbw"><stop offset="0" stop-color="#ff5e5e"/><stop offset=".33" stop-color="#ffd84d"/><stop offset=".66" stop-color="#3dffa2"/><stop offset="1" stop-color="#4db8ff"/></linearGradient></defs><path d="M6 54 Q36 50 52 22" fill="none" stroke="${fill}" stroke-width="4" stroke-linecap="round"/><g transform="translate(55 18) rotate(-52)"><path d="M-14 -5 L-26 0 L-14 5Z" fill="${p.fl}"/><g stroke="#101b16" stroke-width="2" stroke-linejoin="round"><path d="M-11 -5 L-19 -13 L-4 -6Z M-11 5 L-19 13 L-4 6Z" fill="${p.fin}"/><ellipse rx="15" ry="7" fill="${p.body}"/><path d="M9 -5.6 Q21 0 9 5.6Z" fill="${p.fin}"/></g><circle cx="2" cy="-1" r="2.6" fill="${p.win}"/></g></svg>`;
    }
    if (g === 'mines') return `<i class="pv tile" style="background:${p.pat ? p.pat + ',' : ''}linear-gradient(${p.t1},${p.t2});box-shadow:inset 0 -5px 0 ${p.sh}${p.glow ? `,0 0 16px ${p.glow}` : ''}">${gemSvg(p)}</i>`;
    if (g === 'pool') {
      const c = p.rainbow ? null : p.cols;
      const ball = (col, n, stripe) => `<i class="pb" style="background:${p.rainbow ? RAINBOW : stripe ? `linear-gradient(${p.base} 24%,${col} 24% 76%,${p.base} 76%)` : p.metal ? `radial-gradient(circle at 35% 30%,#fff,${col} 55%,#555)` : col};${p.glow ? `box-shadow:0 0 10px ${p.rainbow ? '#c77dff' : col}` : ''}"><b>${n}</b></i>`;
      return `<span class="pv pool">${ball(c ? c[2] : 0, 3)}${ball(c ? c[7] : 0, 8)}${ball(c ? c[0] : 0, 9, 1)}</span>`;
    }
    if (g === 'wheel') {
      const ks = [0, 1.5, 0, 2, 0, 1.2, 0, 3, 0, 1.7, 0, 29.7], seg = 100 / ks.length;
      const bg = p.rainbow ? RAINBOW : `conic-gradient(${ks.map((k, i) => `${p.pal[k]} ${i * seg}% ${(i + 1) * seg}%`).join(',')})`;
      return `<i class="pv wheel" style="background:${bg};border-color:${p.rim[1]};box-shadow:0 0 0 3px ${p.rim[0]}"></i>`;
    }
    if (g === 'hockey') {
      const bg = p.rainbow ? RAINBOW : `radial-gradient(circle,${p.m[2]} 0 22%,${p.m[0]} 23% 58%,${p.m[1]} 59%)`;
      return `<span class="pv hk"><i style="background:${bg};${p.glow ? `box-shadow:0 0 14px ${p.glow}` : ''}"></i><u style="background:${p.pk};border-color:${p.pr}"></u></span>`;
    }
    if (g === 'chess') {
      const pawn = (q, cls) => `<svg viewBox="0 0 30 40" class="${cls}" aria-hidden="true"><path d="M7 38h16l-1.5-4h-13zM9.5 34c1-5 2-9 3-13h5c1 4 2 8 3 13zM9.5 21h11l-1.6-2.5h-7.8z" fill="${q.c}" stroke="#101b16" stroke-width="1.6" stroke-linejoin="round" ${q.o ? 'fill-opacity=".7"' : ''}/><circle cx="15" cy="13" r="5.6" fill="${q.c}" stroke="#101b16" stroke-width="1.6" ${q.o ? 'fill-opacity=".7"' : ''}/><circle cx="13.2" cy="11.2" r="1.6" fill="#fff" opacity="${q.m ? .9 : .5}"/></svg>`;
      return `<span class="pv chess">${pawn(p.w, 'a')}${pawn(p.b, 'b')}</span>`;
    }
    return '';
  }
  function itemHTML(it, big) {
    const rc = RAR[it.r].c;
    if (it.kind === 'charm') {
      const k = CHARM[it.r];
      return `<div class="ritem${big ? ' big' : ''}" style="--rc:${rc}"><div class="rart charm">${CLOVER}<small>${GNAME[it.g]}</small></div><b>${GNAME[it.g]} charm</b><span>+${Math.round(k.up * 100)}% wins · ${Math.round(k.cut * 100)}% back</span><i>${RAR[it.r].n}</i></div>`;
    }
    const s = BYID[it.id];
    return `<div class="ritem${big ? ' big' : ''}" style="--rc:${rc}"><div class="rart">${preview(s.g, s.id)}<small>${GNAME[s.g]}</small></div><b>${s.n}</b><i>${RAR[s.r].n}</i></div>`;
  }

  /* ================= the roll ================= */
  let busy = false, skipFn = null;
  function spin(kind, pct) {
    const d = D(); if (!d || busy) return;
    d.wake();
    const cost = price(pct);
    if (d.S.bal < 1 || cost > d.S.bal) { note('Not enough chips. Tap Refill on the top bar if you are out.', 'l'); return; }
    const v = inv(), L = luck();
    d.S.bal = Math.round((d.S.bal - cost) * 100) / 100; d.S.spent = (Number(d.S.spent) || 0) + cost;
    if (v.pot) { v.pot.left--; if (v.pot.left <= 0) v.pot = null; }
    const r = rollRar(L);
    const win = kind === 'skin' ? { kind: 'skin', r, id: pickSkin(r).id } : pickCharm(r);
    d.save(); d.balUI('down'); busy = true; render();
    // build the strip: random fillers drawn with the same odds, the prize near the end
    const N = 56, at = 48, list = [];
    for (let i = 0; i < N; i++) { if (i === at) { list.push(win); continue; } const rr = rollRar(L); list.push(kind === 'skin' ? { kind: 'skin', r: rr, id: pickSkin(rr).id } : pickCharm(rr)); }
    const box = $('reelBox'), strip = $('rStrip'), res = $('rRes');
    box.hidden = false; res.innerHTML = ''; res.className = 'rres'; box.classList.toggle('charm', kind === 'charm');
    strip.innerHTML = list.map(it => itemHTML(it)).join('');
    strip.style.transform = 'translate3d(0,0,0)';
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    requestAnimationFrame(() => {
      const card = strip.children[0], cw = card.getBoundingClientRect().width + 10, view = $('reel').clientWidth;
      const target = at * cw + cw / 2 - view / 2 + (Math.random() - .5) * cw * .7;
      const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 600 : 5600, t0 = performance.now();
      let lastIdx = -1, done = false;
      const finish = () => {
        if (done) return; done = true; skipFn = null; $('rSkip').hidden = true;
        strip.style.transform = `translate3d(${-target}px,0,0)`;
        strip.children[at].classList.add('won');
        award(win, cost);
      };
      skipFn = finish; $('rSkip').hidden = false;
      const step = now => {
        if (done) return;
        const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 4.2), x = target * e;
        strip.style.transform = `translate3d(${-x}px,0,0)`;
        const idx = Math.floor((x + view / 2) / cw);
        if (idx !== lastIdx) { lastIdx = idx; d.tone(900 + Math.random() * 200, .025, 'square', .02); }
        if (t < 1) requestAnimationFrame(step); else finish();
      };
      requestAnimationFrame(step);
    });
  }
  function award(win, cost) {
    const d = D(), v = inv(), res = $('rRes'), rc = RAR[win.r].c;
    let msg;
    if (win.kind === 'skin') {
      const s = BYID[win.id];
      if (v.sk.includes(s.id)) {
        const back = Math.floor(cost * DUPE_BACK * 100) / 100; d.S.bal += back;
        msg = `<b style="color:${rc}">${RAR[s.r].n}</b> ${GNAME[s.g]} skin: <b>${s.n}</b>. You already own it, so you get <b>${d.fmt(back)}</b> chips back.`;
      } else {
        v.sk.push(s.id);
        msg = `<b style="color:${rc}">${RAR[s.r].n}!</b> New ${GNAME[s.g]} skin: <b>${s.n}</b>. <button class="vsb ok" data-eq="${s.id}">Equip it</button>`;
      }
    } else {
      const k = CHARM[win.r], l = v.ch[win.g] || (v.ch[win.g] = []);
      l.push({ r: win.r, left: CHARM_PLAYS }); l.sort((a, b) => b.r - a.r || a.left - b.left);
      msg = `<b style="color:${rc}">${RAR[win.r].n}</b> ${GNAME[win.g]} charm: <b>+${Math.round(k.up * 100)}%</b> on wins and <b>${Math.round(k.cut * 100)}%</b> of losses back for your next ${CHARM_PLAYS} ${GNAME[win.g]} bets.${l.length > 1 ? ' It joins your charm queue for that game; the strongest goes first.' : ''}`;
    }
    d.save(); d.balUI(); busy = false;
    res.innerHTML = msg; res.className = 'rres on'; res.style.setProperty('--rc', rc);
    if (win.r >= 3) { d.winSound(); const b = $('reel').getBoundingClientRect(); d.burst(b.left + b.width / 2, b.top + b.height / 2, win.r === 4 ? 120 : 60, [rc, '#ffffff', '#3dffa2'], 'confetti', 420); }
    else if (win.r >= 1) d.winSound(); else d.tone(520, .12, 'triangle', .05);
    render();
  }
  function buyPot(lv) {
    const d = D(); if (!d || busy) return; d.wake();
    const P = POTS[lv - 1], cost = price(P.pct), v = inv();
    if (d.S.bal < 1 || cost > d.S.bal) { note('Not enough chips for that potion.', 'l'); return; }
    if (v.pot && v.pot.lv !== lv) {
      const b = document.querySelector(`[data-pot="${lv}"]`);
      if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = `Replace your ${POTS[v.pot.lv - 1].n}?`; setTimeout(() => { delete b.dataset.arm; render(); }, 3000); return; }
    }
    d.S.bal = Math.round((d.S.bal - cost) * 100) / 100; d.S.spent = (Number(d.S.spent) || 0) + cost;
    if (v.pot && v.pot.lv === lv) v.pot.left += POT_ROLLS; else v.pot = { lv, left: POT_ROLLS };
    d.save(); d.balUI('down'); d.winSound();
    note(`${P.n} active: +${P.boost * 100}% luck on your next ${v.pot.left} crate openings.`, 'w');
    render();
  }
  function equip(id) {
    const d = D(), v = inv(), s = BYID[id];
    if (id === '' || id.startsWith('def-')) { const g = id.slice(4); delete v.eq[g]; d.save(); afterEquip(g); return; }
    if (!s || !v.sk.includes(id)) return;
    v.eq[s.g] = id; d.save(); afterEquip(s.g);
  }
  function afterEquip(g) { if (g === 'chess' && window.CH && CH.skin) CH.skin(); if (g === 'mines' && window.SHOPHOOK) SHOPHOOK.mines(); render(); }

  /* ================= page ================= */
  let on = false, tab = 'chess', noteT = 0;
  let noteTxt = '', noteK = '';
  function note(t, k) { noteTxt = t; noteK = k || ''; const n = $('shMsg'); if (n) { n.textContent = t; n.className = 'msg ' + noteK; } clearTimeout(noteT); noteT = setTimeout(() => { noteTxt = ''; const m = $('shMsg'); if (m) m.textContent = ''; }, 6000); }
  const CRATE_SVG = (a, b, c) => `<svg viewBox="0 0 160 120" aria-hidden="true"><ellipse cx="80" cy="110" rx="56" ry="7" fill="#000" opacity=".35"/><g stroke="#101b16" stroke-width="3" stroke-linejoin="round"><path d="M28 50h104v52a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z" fill="${a}"/><path d="M22 34a8 8 0 0 1 8-8h100a8 8 0 0 1 8 8v18H22z" fill="${b}"/><path d="M28 64h104M28 84h104" stroke-width="2" opacity=".5"/><path d="M48 26v82M112 26v82" stroke="${c}" stroke-width="7"/><path d="M48 26v82M112 26v82" stroke-width="2" fill="none"/><rect x="68" y="44" width="24" height="26" rx="5" fill="${c}"/></g><circle cx="80" cy="57" r="4" fill="#101b16"/><path d="M80 57v7" stroke="#101b16" stroke-width="3"/><path d="M34 31h40" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/></svg>`;
  const POT_SVG = c => `<svg viewBox="0 0 60 80" aria-hidden="true"><g stroke="#101b16" stroke-width="2.5" stroke-linejoin="round"><rect x="23" y="6" width="14" height="8" rx="2" fill="#a47148"/><path d="M25 14h10v12c9 4 15 12 15 22a20 20 0 0 1-40 0c0-10 6-18 15-22z" fill="#e9fff4" fill-opacity=".25"/><path d="M12 46a18 18 0 0 0 36 0z" fill="${c}"/></g><circle cx="22" cy="52" r="3" fill="#fff" opacity=".7"/><circle cx="33" cy="58" r="2" fill="#fff" opacity=".5"/><path d="M18 34q-3 6-3 12" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/></svg>`;
  function render() {
    const root = $('storeRoot'); if (!root || !on) return; const d = D(); if (!d) return;
    const v = inv(), L = luck(), o = odds(L), pot = v.pot;
    const oddsRow = o.map((p, k) => `<li style="--rc:${RAR[k].c}"><i></i>${RAR[k].n}<b>${(p * 100).toFixed(p < .1 ? 2 : 1)}%</b></li>`).join('');
    const cp = price(CRATE_PCT), hp = price(CHARM_PCT), broke = d.S.bal < 1;
    const owned = SK.filter(s => s.g === tab), eq = v.eq[tab] || '';
    const charms = CGAMES.filter(g => v.ch[g]).map(g => v.ch[g].map((c, i) => `<li style="--rc:${RAR[c.r].c}">${CLOVER}<span><b>${GNAME[g]}</b> ${RAR[c.r].n} · +${Math.round(CHARM[c.r].up * 100)}% wins · ${Math.round(CHARM[c.r].cut * 100)}% back</span><em>${i ? 'Queued · ' : 'Active · '}${c.left} ${c.left === 1 ? 'play' : 'plays'}</em></li>`).join('')).join('');
    root.innerHTML = `
      <div class="shtop">
        <div><h1>Casino <em class="neon-t">Shop</em></h1><p>Open crates for skins and charms. Prices follow your balance: a Lucky Crate is always 1% of your chips, a Charm Crate 5%.</p></div>
        <div class="shstat"><span><small>Your chips</small><b>${d.fmt(d.S.bal)}</b></span><span class="${pot ? 'lit' : ''}" style="--rc:${pot ? POTS[pot.lv - 1].c : 'var(--line)'}"><small>Luck</small><b>${pot ? `+${POTS[pot.lv - 1].boost * 100}% · ${pot.left} left` : 'None'}</b></span></div>
      </div>
      <div id="reelSlot"></div>
      <p class="msg ${noteK}" id="shMsg" aria-live="polite">${noteTxt}</p>
      <div class="crates">
        <article class="crate">
          ${CRATE_SVG('#2f7a52', '#3a9c6a', '#ffd84d')}
          <div><h2>Lucky Crate</h2><p>One random skin for Chess, Plinko, Crash, Mines, Pool, Wheel or Table Hockey. Already own it? You get half your chips back.</p>
          <ul class="odds">${oddsRow}</ul>
          <button class="go" data-open="skin" ${busy || broke ? 'disabled' : ''}>Open for ${d.fmt(cp)} chips</button></div>
        </article>
        <article class="crate ch">
          ${CRATE_SVG('#4b2a8c', '#6a3fc0', '#3dffa2')}
          <div><h2>Charm Crate</h2><p>A charm for one game. For your next ${CHARM_PLAYS} bets there it adds 10–100% to your winnings and hands back 5–20% of what you lose. Head-to-head matches don't count.</p>
          <ul class="odds">${oddsRow}</ul>
          <button class="go" data-open="charm" ${busy || broke ? 'disabled' : ''}>Open for ${d.fmt(hp)} chips</button></div>
        </article>
      </div>
      <h2 class="shh">Luck potions</h2>
      <p class="note">Each potion lasts ${POT_ROLLS} crate openings (either crate) and raises the odds of the rarer tiers. One potion works at a time; buying the same one again adds ${POT_ROLLS} more openings.</p>
      <div class="pots">${POTS.map(P => `<article class="pot" style="--rc:${P.c}">${POT_SVG(P.c)}<div><h3>${P.n}</h3><p><b>+${P.boost * 100}%</b> luck · ${P.pct * 100}% of your chips</p><button class="vsb ${pot && pot.lv === P.lv ? 'ok' : ''}" data-pot="${P.lv}" ${busy || broke ? 'disabled' : ''}>${pot && pot.lv === P.lv ? 'Add 100 more' : 'Buy'} · ${d.fmt(price(P.pct))}</button></div></article>`).join('')}</div>
      <h2 class="shh">Your skins <small>${v.sk.length} of ${SK.length}</small></h2>
      <div class="ltabs">${GAMES.map(g => `<button data-tab="${g}" aria-pressed="${g === tab}">${GNAME[g]} <small>${SK.filter(s => s.g === g && v.sk.includes(s.id)).length}/${SK.filter(s => s.g === g).length}</small></button>`).join('')}</div>
      <div class="locker">
        <div class="lk ${!eq ? 'eq' : ''}" style="--rc:#8fb3a2"><div class="rart">${preview(tab)}</div><b>Classic</b><i>Default</i><button class="vsb ${!eq ? 'ok' : 'ghost'}" data-eq="def-${tab}" ${!eq ? 'disabled' : ''}>${!eq ? 'Equipped' : 'Equip'}</button></div>
        ${owned.map(s => { const has = v.sk.includes(s.id), isEq = eq === s.id; return `<div class="lk ${has ? '' : 'lock'} ${isEq ? 'eq' : ''}" style="--rc:${RAR[s.r].c}"><div class="rart">${preview(s.g, s.id)}</div><b>${s.n}</b><i>${RAR[s.r].n}</i>${has ? `<button class="vsb ${isEq ? 'ok' : 'ghost'}" data-eq="${s.id}" ${isEq ? 'disabled' : ''}>${isEq ? 'Equipped' : 'Equip'}</button>` : '<span class="lkd">From the Lucky Crate</span>'}</div>`; }).join('')}
      </div>
      <h2 class="shh">Your charms</h2>
      ${charms ? `<ul class="chlist">${charms}</ul>` : '<p class="note">No charms yet. Open a Charm Crate to get one.</p>'}
      <p class="note" style="margin-top:22px">Crates, potions and charms are bought with play chips only. There's no real money anywhere in the casino.</p>`;
    // the reel lives outside the re-rendered markup so a roll keeps going while the page updates
    $('reelSlot').replaceWith(reelEl());
  }
  let reel = null;
  function reelEl() {
    if (!reel) { reel = document.createElement('div'); reel.className = 'reelbox'; reel.id = 'reelBox'; reel.hidden = true; reel.innerHTML = '<div class="reel" id="reel"><div class="rstrip" id="rStrip"></div><i class="rmark"></i></div><div class="rres" id="rRes"></div><button class="rskip" id="rSkip" hidden>Skip</button>'; }
    return reel;
  }
  document.addEventListener('click', e => {
    if (!on) return;
    const t = e.target.closest('[data-open],[data-pot],[data-eq],[data-tab],#rSkip'); if (!t || !$('storeV').contains(t)) return;
    if (t.id === 'rSkip') { skipFn && skipFn(); return; }
    if (t.dataset.open) { const k = t.dataset.open; spin(k, k === 'skin' ? CRATE_PCT : CHARM_PCT); return; }
    if (t.dataset.pot) { buyPot(Number(t.dataset.pot)); return; }
    if (t.dataset.eq !== undefined) { const id = t.dataset.eq; equip(id); const s = BYID[id]; if (s) note(`${s.n} equipped for ${GNAME[s.g]}.`, 'w'); return; }
    if (t.dataset.tab) { tab = t.dataset.tab; render(); }
  });
  function show(v) { on = v; if (v) render(); }
  function bal() { if (on) render(); pill(); }

  window.SHOP = { sk, charm, pill, show, bal, gem: p => gemSvg(p), mine: p => mineSvg(p), RAR, SK, _odds: odds };
})();
