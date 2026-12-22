/* Emotes: stickers bought with play chips, picked in the inventory and sent during friend matches and parties.
   An emote rides along on the presence each game already shares, as em:[[id, counter], ...], the last few sent,
   so a fast burst arrives whole; a counter the receiver hasn't seen means a new emote.
   To add one: put a see-through .webp in /emotes and add a line to LIST. */
(() => {
  'use strict';
  const D = () => window.DFC, $ = id => document.getElementById(id);
  const LIST = [
    { id: 'yikes', n: 'Yikes', d: 'For when their play was that bad.', cost: 0, c: '#8fb7ff', a: 'shake', s: [[330, .12], [262, .22]] },
    { id: 'bigcry', n: 'Big Cry', d: 'Let it all out.', cost: 0, c: '#ffd84d', a: 'sob', s: [[620, .16], [520, .16], [430, .3]] },
    { id: 'plot', n: 'Plot Twist', d: 'You did not see that coming.', cost: 250000, c: '#3fc4b0', a: 'zoom', s: [[392, .1], [523, .1], [784, .3]] },
    { id: 'ayebra', n: 'Aye Bra', d: 'Complain to the ref about it.', cost: 500000, c: '#ff8a7a', a: 'shake', s: [[880, .1], [880, .22]] },
    // Way of the Blade: only from the samurai gacha (ev 2)
    { id: 'huh', n: 'Wait, What', d: 'Something does not add up here.', cost: 1, ev: 2, c: '#ff5a6c', a: 'zoom', s: [[440, .1], [440, .1], [660, .28]] },
    { id: 'curb', n: 'Curb Thoughts', d: 'Sit down and think about that one.', cost: 1, ev: 2, c: '#b9d3c6', a: 'sob', s: [[392, .2], [330, .2], [294, .34]] }
  ], ID = {}; LIST.forEach(e => { ID[e.id] = e; });
  const has = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ID, id), src = id => `emotes/${id}.webp`;
  const SLOTS = 6, GAP = 150, KEEP = 10, FLOOD = 9, MAXON = 22; // GAP ms between sends, KEEP emotes per update, FLOOD shown per second from one player
  let mute = false, open = true; try { mute = localStorage.getItem('dfc-em-mute') === '1'; open = localStorage.getItem('dfc-em-open') !== '0'; } catch (e) {}
  function get() {
    const v = SHOP._inv(), first = !v.em || typeof v.em !== 'object' || Array.isArray(v.em), o = first ? {} : v.em;
    const own = LIST.filter(e => !e.cost || (Array.isArray(o.own) && o.own.includes(e.id))).map(e => e.id);
    const eq = first || !Array.isArray(o.eq) ? own.slice(0, SLOTS) : [...new Set(o.eq)].filter(id => own.includes(id)).slice(0, SLOTS);
    return v.em = { own, eq };
  }

  /* ---------- sending ---------- */
  let hist = [], n = Math.floor(Math.random() * 1e6), next = 0; const seen = new Map();
  // each room update replaces the one before it, so the emote is added to all of them
  function wrap(rm) { if (!rm || rm._em) return rm; const f = rm.presence.bind(rm); let last = {}; hist = []; rm._em = () => { const t = Date.now(); hist = hist.filter(h => t - h[2] < 4000); return f(Object.assign({}, last, hist.length ? { em: hist.map(h => [h[0], h[1]]) } : {})); }; rm.presence = o => { last = o || {}; return rm._em(); }; return rm; }
  function where() { const d = D(), M = d && d.MP; if (!d) return null; if (M.on && M.room && (M.st === 'play' || M.st === 'done')) return { room: M.room, k: 'vs' + M.id }; if (window.PARTY && PARTY.on && d.view === 'party') return { room: PARTY.room, k: 'pt' }; return null; }
  function send(id) {
    const w = where(), t = performance.now(); if (!w || !get().eq.includes(id) || t < next) return; next = t + GAP; hist.push([id, ++n, Date.now()]); if (hist.length > KEEP) hist.shift(); if (w.room && w.room._em) Promise.resolve(w.room._em()).catch(() => {});
    D().wake && D().wake(); pop(id, 'You', true);
  }
  function poll() {
    const w = where(); bar(); if (!w) { if (seen.size) seen.clear(); return; } if (!w.room) return;
    for (const p of w.room.peers()) { if (p.sameTab) continue; const pr = p.presence || {}, k = p.peer, L = (Array.isArray(pr.em) ? pr.em.slice(-KEEP) : []).filter(e => Array.isArray(e) && has(e[0]) && Number.isInteger(e[1])), top = L.reduce((m, e) => Math.max(m, e[1]), -1);
      if (!seen.has(k)) { seen.set(k, { n: top, t: [] }); continue; } // whatever they sent before we got here is old news
      const s = seen.get(k), t = performance.now(), fresh = L.filter(e => e[1] > s.n); if (!fresh.length) continue; s.n = top; if (mute) continue; s.t = s.t.filter(x => t - x < 1000);
      const name = w.k === 'pt' ? PARTY.nameOf(k, pr.un) : D().MP.oppName; fresh.forEach((e, i) => { if (s.t.length >= FLOOD) return; s.t.push(t); setTimeout(() => { if (where() && !mute) pop(e[0], name, false); }, i * 70); }); }
  }

  /* ---------- showing ---------- */
  let layer = null, tray = null, tkey = '';
  const root = () => document.fullscreenElement || document.webkitFullscreenElement || document.querySelector('.gfull') || document.body;
  let ln = 0; const lane = mine => ((ln += .382) + (mine ? 0 : .2)) % 1; // spreads a burst out sideways
  let quiet = 0;
  function pop(id, name, mine, demo) {
    const e = ID[id]; if (!layer) { layer = document.createElement('div'); layer.id = 'emLayer'; layer.setAttribute('aria-live', 'polite'); layer.innerHTML = '<div class="eml"></div><div class="emr"></div>'; }
    const r = root(); if (layer.parentNode !== r) r.appendChild(layer); const b = !demo && r === document.body && $('board'), q = b && b.offsetParent ? b.getBoundingClientRect() : null, host = r === document.body && $('partyRoot') && $('partyRoot').offsetParent ? $('partyRoot').getBoundingClientRect() : null, z = q || host || { left: 0, right: innerWidth, top: 60 };
    // they launch from a bottom corner of the screen (yours left, theirs right), float up and fade out
    layer.style.left = Math.max(6, z.left + 6) + 'px'; layer.style.right = Math.max(6, innerWidth - z.right + 6) + 'px'; layer.style.top = (r === document.body ? 70 : 0) + 'px'; layer.style.bottom = '6px';
    const el = document.createElement('div'); el.className = 'emp ' + (mine ? 'me' : ''); el.style.setProperty('--ec', e.c); el.innerHTML = `<i class="emg"></i><img class="em-${e.a}" src="${src(id)}" alt="${e.n}"><b></b>`; el.querySelector('b').textContent = demo ? e.n : name; const side = layer.querySelector(mine ? '.eml' : '.emr'); while (side.children.length >= MAXON) side.firstChild.remove(); side.appendChild(el); el.style.setProperty('--fy', -Math.round(layer.clientHeight - el.offsetHeight * .9) + 'px'); el.style.setProperty('--ox', Math.round(lane(mine) * Math.min(190, layer.clientWidth * .3)) + 'px'); el.style.setProperty('--ft', (2.5 + Math.random() * .7).toFixed(2) + 's'); setTimeout(() => el.remove(), 3300);
    const now = performance.now(); if (now < quiet) return; quiet = now + 260; let t = 0; const d = D(); for (const [f, l] of e.s) { setTimeout(() => d.tone(f, l, 'triangle', .05), t); t += l * 900; }
  }
  function bar() {
    const w = where(); if (!w || !window.SHOP) { if (tray && !tray.hidden) tray.hidden = true; if (document.body.classList.contains('emon')) document.body.classList.remove('emon'); return; }
    if (!tray) { tray = document.createElement('div'); tray.id = 'emBar'; tray.setAttribute('role', 'toolbar'); tray.setAttribute('aria-label', 'Emotes'); tray.addEventListener('mousedown', e => e.preventDefault()); // keep the keyboard on the game
      tray.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.em) send(b.dataset.em); else if (b.dataset.x === 'mute') { mute = !mute; try { localStorage.setItem('dfc-em-mute', mute ? '1' : '0'); } catch (_) {} bar(); } else { open = !open; try { localStorage.setItem('dfc-em-open', open ? '1' : '0'); } catch (_) {} bar(); } b.blur(); }); }
    const r = root(); if (tray.parentNode !== r) r.appendChild(tray); if (tray.hidden) tray.hidden = false; if (!document.body.classList.contains('emon')) document.body.classList.add('emon'); const eq = get().eq, k = [eq, mute, open].join('|'); if (k === tkey) return; tkey = k; tray.classList.toggle('shut', !open);
    tray.innerHTML = `<button type="button" class="emt" data-x="open" aria-expanded="${open}" title="${open ? 'Hide emotes' : 'Show emotes'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 14q4 4 8 0M9 9v.5M15 9v.5"/></svg>${open ? '' : 'Emotes'}</button>${!open ? '' : eq.map((id, i) => `<button type="button" class="emb" data-em="${id}" title="${ID[id].n}" aria-label="${ID[id].n}, key ${i + 1}"><img src="${src(id)}" alt=""><kbd>${i + 1}</kbd></button>`).join('') + (eq.length ? '' : '<span>No emotes picked. Add some in your inventory.</span>') + `<button type="button" class="emt" data-x="mute" aria-pressed="${mute}" title="${mute ? 'Show other players\' emotes' : 'Mute other players\' emotes'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${mute ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9q2 3 0 6M18.300 6.800q3.700 5.200 0 10.400"/>'}</svg>${mute ? 'Muted' : ''}</button>`}`;
  }
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[1-6]$/.test(e.key) || !where()) return; const t = document.activeElement; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return; const id = get().eq[+e.key - 1]; if (id) send(id); });

  /* ---------- shop and inventory ---------- */
  const card = (e, foot, tag) => `<article class="emc" style="--ec:${e.c}">${tag ? `<em>${tag}</em>` : ''}<button type="button" class="emv" data-emo="play" data-id="${e.id}" title="Preview" aria-label="Preview ${e.n}"><img src="${src(e.id)}" alt="" loading="lazy"></button><h3>${e.n}</h3><p>${e.d}</p>${foot}</article>`;
  function shopHTML() { const d = D(), o = get(); return `<h2 class="shh">Emotes</h2><p class="note">Throw these on everyone's screen in friend matches and parties. Buy once, keep forever. Click one to preview it.</p><div class="emgrid">${LIST.filter(e => !e.ev || o.own.includes(e.id)).map(e => o.own.includes(e.id) ? card(e, `<button class="vsb ghost" data-emo="inv">Owned · see inventory</button>`, e.cost ? 'Owned' : 'Free') : card(e, `<button class="vsb" data-emo="buy" data-id="${e.id}" ${e.cost > d.S.bal ? 'disabled' : ''}>Buy · ${d.fmt(e.cost)}</button>`)).join('')}</div>`; }
  function invHTML() { const o = get(), full = o.eq.length >= SLOTS; return `<h2 class="shh">Emotes <small>${o.own.length} of ${LIST.length}</small></h2><p class="note">Pick up to ${SLOTS} to bring into friend matches and parties. Press 1 to ${SLOTS} or click them to use them. The number is the key.</p><div class="emgrid">${[...o.eq, ...o.own.filter(id => !o.eq.includes(id))].map(id => { const i = o.eq.indexOf(id); return card(ID[id], `<button class="vsb ${i < 0 ? 'ok' : 'ghost'}" data-emo="eq" data-id="${id}" ${i < 0 && full ? 'disabled' : ''}>${i < 0 ? (full ? 'All slots full' : 'Bring it') : 'Take off'}</button>`, i < 0 ? '' : 'Key ' + (i + 1)); }).join('')}</div>${o.own.length < LIST.length ? '<a class="vsb ghost" href="#store" data-emo="shop">Get more emotes</a>' : ''}`; }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('#storeV [data-emo],#invV [data-emo]'); if (!b || b.disabled) return; const k = b.dataset.emo, id = b.dataset.id, d = D(), o = get(); d.wake && d.wake();
    if (k === 'play' && has(id)) pop(id, '', true, true);
    else if (k === 'buy' && has(id) && !ID[id].ev && !o.own.includes(id)) { const e = ID[id]; if (e.cost > d.S.bal) return; SHOP._spend(e.cost); o.own.push(id); if (o.eq.length < SLOTS) o.eq.push(id); d.save(); d.balUI('down'); pop(id, '', true, true); SHOP._note(`${e.n} is yours.${o.eq.includes(id) ? ' It\'s ready to use, key ' + (o.eq.indexOf(id) + 1) + '.' : ''}`, 'w'); SHOP.refresh(); }
    else if (k === 'eq' && o.own.includes(id)) { const i = o.eq.indexOf(id); if (i >= 0) o.eq.splice(i, 1); else if (o.eq.length < SLOTS) o.eq.push(id); d.save(); SHOP.refresh(); }
    else if (k === 'inv') { SHOP._tab('inv', 'emotes'); location.hash = '#inventory'; } else if (k === 'shop') SHOP._tab('shop', 'emotes');
  });
  setInterval(poll, 150);
  // event prizes: add an emote to the inventory, and to the bar if there's room
  function give(id) { const o = get(); if (!has(id) || o.own.includes(id)) return; o.own.push(id); if (o.eq.length < SLOTS) o.eq.push(id); }
  window.EMOTE = { give, src, wrap, shopHTML, invHTML, send, LIST, _get: get };
})();
