/* Dead Fresh Carlton chess engine: full rules (castling, en passant, promotion,
   check, mate, stalemate, 50-move rule, threefold repetition, insufficient material)
   and a small alpha-beta bot. Works in the page (window.ChessEngine), in a Web Worker
   (post {moves, level}, get back {move}) and in Node (module.exports). */
(function (root) {
  'use strict';
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const VAL = [0, 100, 320, 330, 500, 900, 20000];
  const FILES = 'abcdefgh';
  const LET = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];
  const sqName = s => FILES[s & 7] + ((s >> 3) + 1);
  const sqOf = n => (n.charCodeAt(1) - 49) * 8 + (n.charCodeAt(0) - 97);

  function start() {
    const b = new Int8Array(64);
    const back = [R, N, B, Q, K, B, N, R];
    for (let f = 0; f < 8; f++) { b[f] = back[f]; b[8 + f] = P; b[48 + f] = -P; b[56 + f] = -back[f]; }
    const s = { b, w: true, c: 15, ep: -1, h: 0, n: 1, kw: 4, kb: 60, keys: [] };
    s.keys.push(key(s));
    return s;
  }
  function key(s) { return s.b.join(',') + (s.w ? 'w' : 'b') + s.c + ':' + s.ep; }
  function clone(s) { return { b: new Int8Array(s.b), w: s.w, c: s.c, ep: s.ep, h: s.h, n: s.n, kw: s.kw, kb: s.kb, keys: s.keys.slice() }; }

  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function attacked(b, sq, byWhite) {
    const f = sq & 7, r = sq >> 3, sg = byWhite ? 1 : -1;
    const pr = byWhite ? r - 1 : r + 1;
    if (pr >= 0 && pr < 8) {
      if (f > 0 && b[pr * 8 + f - 1] === sg * P) return true;
      if (f < 7 && b[pr * 8 + f + 1] === sg * P) return true;
    }
    for (const [df, dr] of KN) { const ff = f + df, rr = r + dr; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && b[rr * 8 + ff] === sg * N) return true; }
    for (const [df, dr] of KG) { const ff = f + df, rr = r + dr; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && b[rr * 8 + ff] === sg * K) return true; }
    for (const [df, dr] of DIAG) {
      let ff = f + df, rr = r + dr;
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { const p = b[rr * 8 + ff]; if (p) { if (p === sg * B || p === sg * Q) return true; break; } ff += df; rr += dr; }
    }
    for (const [df, dr] of ORTH) {
      let ff = f + df, rr = r + dr;
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { const p = b[rr * 8 + ff]; if (p) { if (p === sg * R || p === sg * Q) return true; break; } ff += df; rr += dr; }
    }
    return false;
  }
  const inCheck = s => attacked(s.b, s.w ? s.kw : s.kb, !s.w);

  function pseudo(s, capsOnly) {
    const b = s.b, w = s.w, sg = w ? 1 : -1, out = [];
    const add = (f, t, fl, pr) => out.push({ f, t, cap: b[t], fl: fl || 0, pr: pr || 0 });
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq]; if (!p || (p > 0) !== w) continue;
      const t = p * sg, f = sq & 7, r = sq >> 3;
      if (t === P) {
        const dr = w ? 1 : -1, r1 = r + dr, last = w ? 7 : 0;
        if (r1 >= 0 && r1 < 8) {
          const one = r1 * 8 + f;
          if (!b[one] && (!capsOnly || r1 === last)) {
            if (r1 === last) for (const pr of [Q, R, B, N]) add(sq, one, 0, pr);
            else { add(sq, one); const r2 = r + 2 * dr; if (r === (w ? 1 : 6) && !b[r2 * 8 + f]) add(sq, r2 * 8 + f, 4); }
          }
          for (const df of [-1, 1]) {
            const ff = f + df; if (ff < 0 || ff > 7) continue;
            const to = r1 * 8 + ff, q = b[to];
            if (q && (q > 0) !== w) { if (r1 === last) for (const pr of [Q, R, B, N]) add(sq, to, 0, pr); else add(sq, to); }
            else if (to === s.ep) out.push({ f: sq, t: to, cap: -sg * P, fl: 1, pr: 0 });
          }
        }
      } else if (t === N || t === K) {
        for (const [df, dr] of (t === N ? KN : KG)) {
          const ff = f + df, rr = r + dr; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
          const to = rr * 8 + ff, q = b[to];
          if (!q ? !capsOnly : (q > 0) !== w) add(sq, to);
        }
        if (t === K && !capsOnly) {
          if (w && sq === 4) {
            if ((s.c & 1) && !b[5] && !b[6] && b[7] === R && !attacked(b, 4, false) && !attacked(b, 5, false) && !attacked(b, 6, false)) add(4, 6, 2);
            if ((s.c & 2) && !b[3] && !b[2] && !b[1] && b[0] === R && !attacked(b, 4, false) && !attacked(b, 3, false) && !attacked(b, 2, false)) add(4, 2, 2);
          } else if (!w && sq === 60) {
            if ((s.c & 4) && !b[61] && !b[62] && b[63] === -R && !attacked(b, 60, true) && !attacked(b, 61, true) && !attacked(b, 62, true)) add(60, 62, 2);
            if ((s.c & 8) && !b[59] && !b[58] && !b[57] && b[56] === -R && !attacked(b, 60, true) && !attacked(b, 59, true) && !attacked(b, 58, true)) add(60, 58, 2);
          }
        }
      } else {
        const dirs = t === B ? DIAG : t === R ? ORTH : DIAG.concat(ORTH);
        for (const [df, dr] of dirs) {
          let ff = f + df, rr = r + dr;
          while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
            const to = rr * 8 + ff, q = b[to];
            if (!q) { if (!capsOnly) add(sq, to); }
            else { if ((q > 0) !== w) add(sq, to); break; }
            ff += df; rr += dr;
          }
        }
      }
    }
    return out;
  }

  const CR = { 0: ~2, 7: ~1, 56: ~8, 63: ~4, 4: ~3, 60: ~12 };
  function make(s, m) {
    const b = s.b, p = b[m.f], u = { c: s.c, ep: s.ep, h: s.h, kw: s.kw, kb: s.kb };
    b[m.t] = m.pr ? (p > 0 ? m.pr : -m.pr) : p; b[m.f] = 0;
    if (m.fl & 1) b[m.t + (p > 0 ? -8 : 8)] = 0;
    if (m.fl & 2) { if (m.t > m.f) { b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = 0; } else { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = 0; } }
    if (p === K) s.kw = m.t; else if (p === -K) s.kb = m.t;
    if (CR[m.f] !== undefined) s.c &= CR[m.f];
    if (CR[m.t] !== undefined) s.c &= CR[m.t];
    s.ep = (m.fl & 4) ? (m.f + m.t) >> 1 : -1;
    s.h = (p === P || p === -P || m.cap) ? 0 : s.h + 1;
    if (!s.w) s.n++;
    s.w = !s.w;
    return u;
  }
  function unmake(s, m, u) {
    const b = s.b; s.w = !s.w; if (!s.w) s.n--;
    const p = m.pr ? (s.w ? P : -P) : b[m.t];
    b[m.f] = p; b[m.t] = (m.fl & 1) ? 0 : m.cap;
    if (m.fl & 1) b[m.t + (p > 0 ? -8 : 8)] = m.cap;
    if (m.fl & 2) { if (m.t > m.f) { b[m.f + 3] = b[m.f + 1]; b[m.f + 1] = 0; } else { b[m.f - 4] = b[m.f - 1]; b[m.f - 1] = 0; } }
    s.c = u.c; s.ep = u.ep; s.h = u.h; s.kw = u.kw; s.kb = u.kb;
  }
  function legal(s, capsOnly) {
    const out = [];
    for (const m of pseudo(s, capsOnly)) {
      const u = make(s, m);
      if (!attacked(s.b, s.w ? s.kb : s.kw, s.w)) out.push(m);
      unmake(s, m, u);
    }
    return out;
  }

  function insufficient(b) {
    const minors = []; let other = 0;
    for (let i = 0; i < 64; i++) { const t = Math.abs(b[i]); if (!t || t === K) continue; if (t === N || t === B) minors.push({ t, i }); else other++; }
    if (other) return false;
    if (minors.length <= 1) return true;
    if (minors.every(x => x.t === B)) { const c = minors.map(x => ((x.i >> 3) + (x.i & 7)) & 1); return c.every(v => v === c[0]); }
    return false;
  }
  /* status after the last move: '', 'check', 'mate', 'stalemate', 'fifty', 'repetition', 'material' */
  function status(s) {
    const ms = legal(s), chk = inCheck(s);
    if (!ms.length) return chk ? 'mate' : 'stalemate';
    if (s.h >= 100) return 'fifty';
    const k = s.keys[s.keys.length - 1]; let n = 0; for (const x of s.keys) if (x === k) n++;
    if (n >= 3) return 'repetition';
    if (insufficient(s.b)) return 'material';
    return chk ? 'check' : '';
  }

  const uci = m => sqName(m.f) + sqName(m.t) + (m.pr ? 'nbrq'[[N, B, R, Q].indexOf(m.pr)] : '');
  function find(s, u) {
    if (typeof u !== 'string' || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(u)) return null;
    const f = sqOf(u.slice(0, 2)), t = sqOf(u.slice(2, 4)), pr = u[4] ? [N, B, R, Q]['nbrq'.indexOf(u[4])] : 0;
    return legal(s).find(m => m.f === f && m.t === t && (m.pr || 0) === pr) || null;
  }
  function san(s, m) {
    let out;
    if (m.fl & 2) out = m.t > m.f ? 'O-O' : 'O-O-O';
    else {
      const p = Math.abs(s.b[m.f]), cap = m.cap || (m.fl & 1);
      if (p === P) out = (cap ? FILES[m.f & 7] + 'x' : '') + sqName(m.t) + (m.pr ? '=' + LET[m.pr] : '');
      else {
        const rivals = legal(s).filter(o => o.t === m.t && o.f !== m.f && Math.abs(s.b[o.f]) === p);
        let d = '';
        if (rivals.length) {
          if (!rivals.some(o => (o.f & 7) === (m.f & 7))) d = FILES[m.f & 7];
          else if (!rivals.some(o => (o.f >> 3) === (m.f >> 3))) d = String((m.f >> 3) + 1);
          else d = sqName(m.f);
        }
        out = LET[p] + d + (cap ? 'x' : '') + sqName(m.t);
      }
    }
    const u = make(s, m); const chk = inCheck(s), mate = chk && !legal(s).length; unmake(s, m, u);
    return out + (mate ? '#' : chk ? '+' : '');
  }
  /* play a move for real (records repetition keys) */
  function play(s, m) { make(s, m); s.keys.push(key(s)); }
  function fromMoves(list) { const s = start(); for (const u of list) { const m = find(s, u); if (!m) return null; play(s, m); } return s; }

  /* ---------- evaluation (piece-square tables, a8 first, white's view) ---------- */
  const PST = {
    1: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    2: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    3: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    4: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    5: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    6: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    7: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50],
  };
  function evaluate(s) {
    const b = s.b; let sc = 0, mat = 0;
    for (let i = 0; i < 64; i++) { const t = Math.abs(b[i]); if (t && t !== K && t !== P) mat += VAL[t]; }
    const end = mat <= 1300;
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue;
      const t = Math.abs(p), tab = PST[t === K && end ? 7 : t], f = i & 7, r = i >> 3;
      const v = VAL[t] + (p > 0 ? tab[(7 - r) * 8 + f] : tab[r * 8 + f]);
      sc += p > 0 ? v : -v;
    }
    return s.w ? sc : -sc;
  }

  /* ---------- search ---------- */
  const MATE = 100000;
  function order(ms) {
    for (const m of ms) m.o = (m.cap ? 10 * VAL[Math.abs(m.cap)] - VAL[1] : 0) + (m.pr ? VAL[m.pr] : 0);
    return ms.sort((a, b) => b.o - a.o);
  }
  function think(s, level) {
    const L = { easy: { d: 1, noise: 70, rnd: .22, t: 400 }, mid: { d: 1, noise: 40, rnd: .06, slip: .22, slipMax: 220, t: 600 }, hard: { d: 4, noise: 0, rnd: 0, t: 1600 } }[level] || { d: 2, noise: 18, rnd: 0, t: 900 };
    const root = order(legal(s));
    if (!root.length) return null;
    if (L.rnd && Math.random() < L.rnd) return root[Math.floor(Math.random() * root.length)];
    const t0 = Date.now(); let nodes = 0, stop = false;
    const STOP = {};
    function qs(alpha, beta, ply) {
      if ((++nodes & 1023) === 0 && Date.now() - t0 > L.t) throw STOP;
      const sp = evaluate(s);
      if (sp >= beta) return beta;
      if (sp > alpha) alpha = sp;
      if (ply > 6) return alpha;
      for (const m of order(legal(s, true))) {
        const u = make(s, m); const v = -qs(-beta, -alpha, ply + 1); unmake(s, m, u);
        if (v >= beta) return beta; if (v > alpha) alpha = v;
      }
      return alpha;
    }
    function ab(d, alpha, beta, ply) {
      if ((++nodes & 1023) === 0 && Date.now() - t0 > L.t) throw STOP;
      if (d <= 0) return qs(alpha, beta, 0);
      const ms = order(legal(s));
      if (!ms.length) return inCheck(s) ? -MATE + ply : 0;
      if (s.h >= 100) return 0;
      for (const m of ms) {
        const u = make(s, m); const v = -ab(d - 1, -beta, -alpha, ply + 1); unmake(s, m, u);
        if (v >= beta) return beta; if (v > alpha) alpha = v;
      }
      return alpha;
    }
    let best = root[0], last = null;
    for (let d = 1; d <= L.d && !stop; d++) {
      try {
        let bestV = -Infinity, bm = null; const scored = [];
        for (const m of root) {
          const u = make(s, m);
          let v;
          try { v = -ab(d - 1, -MATE - 1, MATE + 1, 1); } finally { unmake(s, m, u); }
          // avoid walking into an immediate repetition draw when ahead
          v += L.noise ? (Math.random() * 2 - 1) * L.noise : 0;
          scored.push([v, m]);
          if (v > bestV) { bestV = v; bm = m; }
        }
        best = bm;
        scored.sort((a, b) => b[0] - a[0]); last = scored;
        root.length = 0; for (const x of scored) root.push(x[1]);
        if (bestV > MATE - 100) break;
      } catch (e) { if (e === STOP) stop = true; else throw e; }
    }
    // Medium sometimes plays a slightly worse move (never one far worse than the best)
    if (L.slip && last && last.length > 1 && last[0][0] < MATE - 100 && Math.random() < L.slip) {
      const ok = last.slice(1, 4).filter(x => x[0] >= last[0][0] - L.slipMax);
      if (ok.length) best = ok[Math.floor(Math.random() * ok.length)][1];
    }
    return best;
  }

  const API = { start, clone, legal, make, unmake, play, find, san, uci, status, inCheck, fromMoves, think, evaluate, sqName, sqOf, VAL, P, N, B, R, Q, K };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else if (typeof importScripts === 'function' && typeof window === 'undefined') {
    root.onmessage = e => {
      const d = e.data || {};
      const s = fromMoves(Array.isArray(d.moves) ? d.moves : []);
      const m = s ? think(s, d.level) : null;
      root.postMessage({ id: d.id, move: m ? uci(m) : null });
    };
  } else root.ChessEngine = API;
})(typeof self !== 'undefined' ? self : this);
