/* Dead Fresh Carlton Golf Balls: connects the casino page to Supabase.
   It provides the same small interface the page used on claude.ai
   (window.claude.use('user' | 'db' | 'room')), backed by:
   - Supabase Auth anonymous sign-in: every browser gets its own player id
   - the lc_docs table: leaderboard, chat, usernames, friends, wallets, admin grants
   - Supabase Realtime: who's online, challenges and live head-to-head matches */
(function () {
  'use strict';
  const SUPABASE_URL = 'https://wkwuwaacovhqzghwouvs.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_g2PEyyHqimO9ZhD8sSkThA_SOdvYNa2'; // publishable key: safe to ship in a web page

  if (!window.supabase || !window.supabase.createClient) { console.error('Supabase library missing'); return; }
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lucky-chips-auth' },
    realtime: { params: { eventsPerSecond: 40 } },
  });

  let uid = null;
  const ready = (async () => {
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) throw r.error;
      session = r.data.session;
    }
    uid = session.user.id;
    try { await sb.realtime.setAuth(session.access_token); } catch (e) { /* older clients set it themselves */ }
    return uid;
  })();
  ready.catch(e => console.error('Dead Fresh Carlton Golf Balls sign-in failed:', e && e.message || e));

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
    let on = true;
    const run = debounce(async () => {
      try { const v = await load(); if (on) cb(v); } catch (e) { if (on && ecb) ecb(e); }
    }, 150);
    run();
    const un = watchCol(col, run);
    const iv = setInterval(run, 20000); // safety net if a live update is missed
    return () => { on = false; un(); clearInterval(iv); };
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
    watch(col, fn) { return watchCol(col, debounce(fn, 200)); },
    async claimAdmin(pass) {
      await ready;
      const { data, error } = await sb.rpc('lc_claim_admin', { pass });
      if (error) throw error;
      return !!data;
    },
  };
})();
