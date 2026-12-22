/* Dead Fresh Carlton: connects the casino page to Supabase.
   It provides the same small interface the page used on claude.ai
   (window.claude.use('user' | 'db' | 'room')), backed by:
   - Supabase Auth: every browser starts with an anonymous player id, which can be
     upgraded to a Google account (same id, so chips and name carry over)
   - the lc_docs table: leaderboard, chat, usernames, friends, wallets, admin grants
   - Supabase Realtime: who's online, challenges and live head-to-head matches */
(function () {
  'use strict';
  const SUPABASE_URL = 'https://wkwuwaacovhqzghwouvs.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_g2PEyyHqimO9ZhD8sSkThA_SOdvYNa2'; // publishable key: safe to ship in a web page

  if (!window.supabase || !window.supabase.createClient) { console.error('Supabase library missing'); return; }
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lucky-chips-auth', flowType: 'pkce', detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 40 } },
  });

  /* ---------- coming back from Google ---------- */
  const AUTH_KEY = 'dfc-auth';
  const qs = new URLSearchParams(location.search);
  const hp = new URLSearchParams(location.hash.replace(/^#/, ''));
  const param = k => qs.get(k) || hp.get(k) || '';
  const authBack = !!(qs.get('code') || param('error') || param('error_code'));
  let authMode = null;
  try { authMode = JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { /* ignore */ }
  let authError = '';
  if (authBack && authMode) {
    // signing in to an existing account replaces this browser's player, so drop its local copy
    if (authMode.mode === 'signin' && qs.get('code')) {
      ['lucky-chips', 'lucky-chips-name'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    }
    if (param('error') || param('error_code')) authError = param('error_code') || param('error');
    history.replaceState(null, '', location.pathname + location.search + '#account');
  }
  const redirectTo = () => location.origin + location.pathname;
  const remember = mode => { try { sessionStorage.setItem(AUTH_KEY, JSON.stringify({ mode, t: Date.now() })); } catch (e) { /* ignore */ } };
  async function googleSignIn() {
    remember('signin');
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) throw error;
  }

  let uid = null;
  const ready = (async () => {
    let { data: { session } } = await sb.auth.getSession();
    if (authBack) {
      try { sessionStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ }
      history.replaceState(null, '', location.pathname + location.hash);
      // that Google account already belongs to another player: sign in to it instead
      if (authMode && authMode.mode === 'link' && /identity_already_exists|already linked|already exists/i.test(authError + ' ' + param('error_description'))) {
        authError = '';
        await googleSignIn();
        return new Promise(() => {}); // the page is leaving for Google
      }
    }
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) throw r.error;
      session = r.data.session;
    }
    uid = session.user.id;
    try { await sb.realtime.setAuth(session.access_token); } catch (e) { /* older clients set it themselves */ }
    return uid;
  })();
  ready.catch(e => console.error('Dead Fresh Carlton sign-in failed:', e && e.message || e));

  const lastSeg = p => p.slice(p.lastIndexOf('/') + 1);
  const colOf = p => p.slice(0, p.lastIndexOf('/'));
  const debounce = (f, ms) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
  const subscribe = ch => new Promise((res, rej) => {
    let done = false;
    ch.subscribe(s => {
      if (done) return;
      if (s === 'SUBSCRIBED') { done = true; res(); }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { done = true; rej(new Error('Realtime ' + s)); }
    });
  });

  /* ---------- live change feed, one channel per collection ---------- */
  const watchers = new Map();
  function watchCol(col, fn) {
    let w = watchers.get(col);
    if (!w) {
      w = { subs: new Set() };
      w.ch = sb.channel('db:' + col + ':' + Math.random().toString(36).slice(2, 8))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'lc_docs', filter: 'col=eq.' + col },
          () => w.subs.forEach(f => f()));
      ready.then(() => w.ch.subscribe()).catch(() => {});
      watchers.set(col, w);
    }
    w.subs.add(fn);
    return () => {
      w.subs.delete(fn);
      if (!w.subs.size) { sb.removeChannel(w.ch); watchers.delete(col); }
    };
  }
  function live(load, col, cb, ecb) {
    let on = true, last = 0, t = 0;
    const gap = col === 'board' ? 5000 : 0;
    const run = debounce(async () => {
      if (gap) {
        if (last && document.hidden) return; // the 20 second check below catches up
        const wait = last + gap - Date.now();
        if (wait > 0) { if (!t) t = setTimeout(() => { t = 0; run(); }, wait); return; }
        last = Date.now();
      }
      try { const v = await load(); if (on) cb(v); } catch (e) { if (on && ecb) ecb(e); }
    }, 150);
    run();
    const un = watchCol(col, run);
    const iv = setInterval(run, 20000); // safety net if a live update is missed
    return () => { on = false; un(); clearInterval(iv); clearTimeout(t); };
  }

  /* ---------- db ---------- */
  function doc(path) {
    const api = {
      async get() {
        await ready;
        const { data, error } = await sb.from('lc_docs').select('data').eq('path', path).maybeSingle();
        if (error) throw error;
        return { id: lastSeg(path), exists: !!data, data: () => (data ? data.data : undefined), metadata: { fromCache: false } };
      },
      async set(obj) {
        await ready;
        const { error } = await sb.from('lc_docs').upsert({ path, data: obj, ts: new Date().toISOString() });
        if (error) throw error;
      },
      onSnapshot(cb, ecb) { return live(api.get, colOf(path), cb, ecb); },
    };
    return api;
  }
  function collection(col) {
    const q = { ord: null, dir: 'asc', lim: 100 };
    const api = {
      orderBy(f, d) { q.ord = f; q.dir = d || 'asc'; return api; },
      limit(n) { q.lim = n; return api; },
      async get() {
        await ready;
        let r = sb.from('lc_docs').select('path,data').eq('col', col);
        if (q.ord) r = r.order('data->' + q.ord, { ascending: q.dir !== 'desc', nullsFirst: false });
        const { data, error } = await r.limit(q.lim);
        if (error) throw error;
        return { docs: data.map(x => ({ id: lastSeg(x.path), data: () => x.data })) };
      },
      onSnapshot(cb, ecb) { return live(api.get, col, cb, ecb); },
    };
    return api;
  }
  const DB = { doc, collection };

  /* ---------- user ---------- */
  const USER = {
    async id() { return ready; },
    async isOwner() {
      await ready;
      const { data, error } = await sb.rpc('lc_is_admin');
      return !error && !!data;
    },
    async can() { return true; },
  };

  /* ---------- room: lobby presence + match rooms ---------- */
  const PEER = Math.random().toString(36).slice(2, 10);
  const RATE = 50; // ms between match updates (20 a second)
  async function makeLobby() {
    await ready;
    const ch = sb.channel('lobby', { config: { presence: { key: PEER } } });
    let peers = [], cur = {}, pend = 0;
    const cbs = [];
    const sync = () => {
      const st = ch.presenceState();
      peers = [];
      for (const k in st) {
        const m = st[k][st[k].length - 1];
        if (!m) continue;
        peers.push({ peer: k, by: m.by, presence: m.p || {}, isMe: m.by === uid, sameTab: k === PEER, kind: 'viewer' });
      }
      cbs.forEach(f => { try { f(peers); } catch (e) { console.error(e); } });
    };
    ch.on('presence', { event: 'sync' }, sync);
    await subscribe(ch);
    await ch.track({ by: uid, p: cur });
    return {
      peers: () => peers,
      onPeers(cb) { cbs.push(cb); },
      presence(o) {
        cur = o || {};
        if (!pend) pend = setTimeout(() => { pend = 0; ch.track({ by: uid, p: cur }).catch(() => {}); }, 250);
        return Promise.resolve();
      },
      join: joinRoom,
    };
  }
  async function joinRoom(name) {
    await ready;
    const ch = sb.channel('m:' + name, { config: { broadcast: { self: false } } });
    const seen = new Map();
    let cur = {}, lastSent = 0, pend = 0, alive = true;
    ch.on('broadcast', { event: 'p' }, ({ payload }) => {
      if (payload && payload.peer && payload.peer !== PEER) seen.set(payload.peer, { by: payload.by, p: payload.p || {}, t: Date.now() });
    });
    await subscribe(ch);
    const send = () => {
      pend = 0;
      if (!alive) return;
      lastSent = Date.now();
      ch.send({ type: 'broadcast', event: 'p', payload: { peer: PEER, by: uid, p: cur } }).catch(() => {});
    };
    const hb = setInterval(() => { if (Date.now() - lastSent > 900) send(); }, 1000);
    send();
    return {
      peers() {
        const now = Date.now();
        const out = [{ peer: PEER, by: uid, presence: cur, isMe: true, sameTab: true, kind: 'viewer' }];
        for (const [k, v] of seen) if (now - v.t < 5000) out.push({ peer: k, by: v.by, presence: v.p, isMe: v.by === uid, sameTab: false, kind: 'viewer' });
        return out;
      },
      presence(o) {
        cur = o || {};
        const gap = Date.now() - lastSent;
        if (gap >= RATE) send(); else if (!pend) pend = setTimeout(send, RATE - gap);
        return Promise.resolve();
      },
      leave() { alive = false; clearInterval(hb); clearTimeout(pend); sb.removeChannel(ch); return Promise.resolve(); },
    };
  }

  let lobby = null;
  window.claude = {
    async use(cap) {
      if (cap === 'db') { await ready; return DB; }
      if (cap === 'user') { await ready; return USER; }
      if (cap === 'room') { return lobby || (lobby = makeLobby().catch(e => { lobby = null; throw e; })); }
      throw new Error('Unknown capability ' + cap);
    },
  };

  /* ---------- extras for usernames, friends and the admin console ---------- */
  const players = () => sb.from('lc_docs').select('path,data').eq('col', 'players');
  const toP = x => ({ uid: lastSeg(x.path), un: x.data && x.data.un });
  window.LC = {
    sb, ready,
    get uid() { return uid; },
    async nameTaken(v) {
      await ready;
      const { data, error } = await players().eq('data->>unl', String(v).toLowerCase()).limit(1);
      if (error) throw error;
      return !!(data && data.length && lastSeg(data[0].path) !== uid);
    },
    async codeUsed(h) {
      await ready;
      const { data, error } = await players().eq('data->>ic', h).neq('path', 'players/' + uid).limit(1);
      if (error) throw error;
      return !!(data && data.length);
    },
    async codeUses(hs) {
      await ready;
      if (!hs.length) return [];
      const { data } = await players().in('data->>ic', hs);
      return (data || []).map(x => ({ uid: lastSeg(x.path), un: x.data && x.data.un, ic: x.data && x.data.ic }));
    },
    async findPlayer(un) {
      await ready;
      const { data } = await players().eq('data->>unl', String(un).replace(/^@/, '').toLowerCase()).limit(1);
      return data && data[0] ? toP(data[0]) : null;
    },
    async listPlayers(n) {
      await ready;
      const { data } = await players().order('ts', { ascending: false }).limit(n || 200);
      return (data || []).map(toP);
    },
    async playersByIds(ids) {
      await ready;
      if (!ids.length) return [];
      const { data } = await players().in('path', ids.map(i => 'players/' + i));
      return (data || []).map(toP);
    },
    async friendList() { // the ids I have added
      await ready;
      const { data } = await sb.from('lc_docs').select('data').eq('path', 'friends/' + uid).maybeSingle();
      const ids = data && data.data && Array.isArray(data.data.ids) ? data.data.ids : [];
      return ids.filter(x => typeof x === 'string');
    },
    async saveFriends(ids) {
      await ready;
      const { error } = await sb.from('lc_docs').upsert({ path: 'friends/' + uid, data: { uid, ids: ids.slice(0, 200) }, ts: new Date().toISOString() });
      if (error) throw error;
    },
    async addedMe() { // ids of players who have added me
      await ready;
      const { data } = await sb.from('lc_docs').select('path').eq('col', 'friends').contains('data', { ids: [uid] }).limit(200);
      return (data || []).map(x => lastSeg(x.path));
    },
    async txIn() { // board rows of players who have sent me chips
      await ready;
      const { data } = await sb.from('lc_docs').select('path,data').eq('col', 'board').contains('data', { txto: [uid] }).limit(200);
      return (data || []).map(x => ({ ...(x.data || {}), uid: lastSeg(x.path) }));
    },
    async recentWins(games) { // newest settled bets across every game's table chat
      await ready;
      const { data, error } = await sb.from('lc_docs').select('path,data').in('col', games.map(g => 'chat/' + g + '/m')).eq('data->>k', 'bet').order('ts', { ascending: false }).limit(60);
      if (error) throw error;
      return (data || []).map(x => ({ ...(x.data || {}), g: x.path.split('/')[1] }));
    },
    async dmAll() { // my private messages, both ways: the database only lets me read the ones I sent or received
      await ready;
      const { data, error } = await sb.from('lc_docs').select('path,data').like('path', 'dm/%').order('ts', { ascending: false }).limit(500);
      if (error) throw error;
      return (data || []).map(x => ({ ...(x.data || {}), id: lastSeg(x.path), to: x.path.split('/')[1] }));
    },
    async dmSend(to, id, d) {
      await ready;
      const { error } = await sb.from('lc_docs').insert({ path: 'dm/' + to + '/' + id, data: d, ts: new Date().toISOString() });
      if (error) throw error;
    },
    watch(col, fn) { return watchCol(col, debounce(fn, 200)); },
    async account() {
      await ready;
      const { data: { session } } = await sb.auth.getSession();
      const u = session && session.user;
      if (!u) return { google: false };
      const m = u.user_metadata || {};
      const google = (u.identities || []).some(i => i.provider === 'google') || (u.app_metadata && u.app_metadata.provider === 'google');
      return { google: !!google, email: u.email || m.email || '', name: m.full_name || m.name || '', avatar: m.avatar_url || m.picture || '', error: authError };
    },
    async google() {
      await ready;
      // don't send people to Supabase's raw error page while Google is switched off
      const st = await fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } }).then(r => r.json()).catch(() => null);
      if (st && st.external && st.external.google === false) throw new Error('Unsupported provider: provider is not enabled');
      // keep the same player id (chips, name, stats) by linking Google to it
      remember('link');
      const { error } = await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: redirectTo() } });
      if (!error) return;
      if (/manual linking/i.test(error.message || '')) return googleSignIn();
      try { sessionStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ }
      throw error;
    },
    async signOut() {
      await sb.auth.signOut();
      ['lucky-chips', 'lucky-chips-name', 'dfc-un-asked'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    },
    async claimAdmin(pass) {
      await ready;
      const { data, error } = await sb.rpc('lc_claim_admin', { pass });
      if (error) throw error;
      return !!data;
    },
  };
})();
