// Self-play training. The page (or test/trainer.test.js) gives it a way to send jobs to workers; each worker runs trainerWorker().
var BOARDS = {
  small: [{ size: '19', mode: 'base', players: 4, ck: true }],
  big: [{ size: '70w', mode: 'main', players: 6, ck: true }, { size: '70w', mode: 'islands', islands: 3, players: 6, ck: true }, { size: '70w', mode: 'one', players: 6, ck: true }]
};
function trainerWorker(Catan, makeNet, H) {
  const N = makeNet(H), cache = new Map(); let D = [];
  const weights = b => { const o = {}; Catan.KEYS.forEach((k, i) => o[k] = Math.exp(b[i])); return o; };
  function board(kind, s) {
    const o = BOARDS[kind][s % BOARDS[kind].length], key = kind + s; if (!cache.has(key)) {
      if (cache.size > 200) cache.clear(); let b;
      for (let q = 0; !b; q++) try { b = Catan.generate(o, s + q * 7919003, 50); } catch (e) { if (q > 30) throw e; } // a few seeds can't make a legal board
      cache.set(key, { o, P: Catan.prepare(b, true, o) });
    } return cache.get(key);
  }
  const fast = a => a && Float64Array.from(a);
  return m => {
    m = { ...m, p: fast(m.p), foe: fast(m.foe), foes: m.foes && m.foes.map(fast) };
    if (m.op === 'roll') { // learners take every second seat, older bots the rest
      const rnd = Catan.RNG(m.seed), w = weights(m.base); let win = 0, seats = 0; D = [];
      for (let i = 0; i < m.games; i++) {
        const { o, P } = board(i % 3 === 2 ? 'big' : 'small', m.seed % 1e6 * 40 + (i >> 2)), n = o.players, net = [], rec = [], foe = m.foes[rnd.int(m.foes.length)];
        for (let j = 0; j < n; j++) { const learn = (i + j) % 2 === 0; rec.push(learn ? [] : null); net.push(learn ? N.seat(m.p, rec[j], rnd) : foe ? N.seat(foe) : null); }
        const x = Catan.play(P, { ...o, w: Array(n).fill(w), net }, m.seed * 1000 + i);
        rec.forEach((R, j) => { if (!R) return; const y = x.winner === j ? 1 : 0; seats++; win += y * n; for (const d of R) { d.ret = y; d.adv = y - d.v; D.push(d); } });
      }
      for (let i = D.length - 1; i > 0; i--) { const j = rnd.int(i + 1); [D[i], D[j]] = [D[j], D[i]]; }
      return { n: D.length, win, seats };
    }
    if (m.op === 'grad') { const k = Math.ceil(D.length / m.K); return N.grad(m.p, D.slice(m.k * k, (m.k + 1) * k), m.ent); }
    const w = weights(m.base); let win = 0; // test: one seat of the new bot against a table of the other
    for (let i = 0; i < m.games; i++) {
      const { o, P } = board(m.kind, m.seed + (i >> 2)), n = o.players, s = (i + (i >> 2)) % n;
      if (Catan.play(P, { ...o, w: Array(n).fill(w), net: Array.from({ length: n }, (_, j) => j === s ? N.seat(m.p) : m.foe ? N.seat(m.foe) : null) }, m.seed * 10 + i).winner === s) win++;
    }
    return { win, games: m.games };
  };
}
// pool: { size, one(i, msg), any(msg) } -> promises. S is the saved state and is updated in place.
async function trainRound(S, N, pool) {
  const all = f => Promise.all(Array.from({ length: pool.size }, (_, i) => pool.one(i, f(i)))), games = Math.max(24, Math.ceil(480 / pool.size)), seed = () => 1 + Math.floor(Math.random() * 2e9), K = 4;
  const base = seed(), ro = await all(i => ({ op: 'roll', p: S.p, base: S.base, foes: S.foes, games, seed: base % 1e8 * 20 + i })); let kl = 0;
  ep: for (let e = 0; e < 3; e++) for (let k = 0; k < K; k++) {
    const r = await all(() => ({ op: 'grad', p: S.p, k, K, ent: .004 })), n = r.reduce((a, x) => a + x.n, 0); if (!n) continue;
    kl = r.reduce((a, x) => a + x.kl, 0) / n; if (kl > 3 * S.step) break ep;
    S.t++; const a = S.lr * Math.sqrt(1 - .999 ** S.t) / (1 - .9 ** S.t);
    for (let j = 0; j < N.NP; j++) { let g = 0; for (const x of r) g += x.g[j]; g /= n; S.M[j] = .9 * S.M[j] + .1 * g; S.V[j] = .999 * S.V[j] + .001 * g * g; S.p[j] += a * S.M[j] / (Math.sqrt(S.V[j]) + 1e-8); }
  }
  if (!S.p.every(Number.isFinite)) { S.p = S.best.slice(); S.M.fill(0); S.V.fill(0); S.t = 0; S.lr /= 4; }
  S.lr = kl < S.step / 2 ? Math.min(.005, S.lr * 1.1) : kl > S.step * 1.5 ? Math.max(1e-4, S.lr / 1.2) : S.lr; S.round++; S.games += games * pool.size;
  return ro.reduce((a, x) => a + x.win, 0) / ro.reduce((a, x) => a + x.seats, 0);
}
async function trainExam(S, pool, p, foe, kind, games) { // fresh boards every time
  const per = 40, n = Math.ceil(games / per), s0 = 1e8 + Math.floor(Math.random() * 1e9), r = await Promise.all(Array.from({ length: n }, (_, i) => pool.any({ op: 'test', p, foe, base: S.base, kind, games: per, seed: s0 + i * 10 })));
  const win = r.reduce((a, x) => a + x.win, 0), g = n * per, e = 1 / BOARDS[kind][0].players; return { win, g, x: win / g / e, z: (win - g * e) / Math.sqrt(g * e * (1 - e)) };
}
async function trainCheck(S, pool, scale = 1) { // the learner must beat the best bot so far, or it isn't kept
  const a = await trainExam(S, pool, S.p, S.best, 'small', 2400 * scale), b = await trainExam(S, pool, S.p, S.best, 'big', 1200 * scale), z = (a.z + b.z) / Math.SQRT2, won = z > 1.9 && a.z > -1.5 && b.z > -1.5;
  if (won) { S.best = S.p.slice(); S.better++; S.miss = 0; await trainScore(S, pool, scale); }
  else if (++S.miss >= 10) { S.p = S.best.slice(); S.M.fill(0); S.V.fill(0); S.t = 0; S.step = Math.max(.002, S.step / 1.5); S.miss = 0; }
  S.foes.push(S.p.slice()); if (S.foes.length > 5) S.foes.splice(1, 1); S.foes[0] = S.best.slice(); // practise against the best bot and recent ones
  return { won, small: a.x, big: b.x };
}
async function trainScore(S, pool, scale = 1) { // how the best bot does against the original, untrained bots' tuned version
  const a = await trainExam(S, pool, S.best, null, 'small', 3200 * scale), b = await trainExam(S, pool, S.best, null, 'big', 2400 * scale);
  S.log.push({ games: S.games, small: +a.x.toFixed(3), big: +b.x.toFixed(3) });
}
function trainStart(start, N, old, rnd) { const p = Array.from(N.H === start.H ? start.p : N.widen(start.p, start.H, rnd)); return { v: 1, H: N.H, base: start.base, p, best: p.slice(), foes: [p.slice()], M: new Array(N.NP).fill(0), V: new Array(N.NP).fill(0), t: 0, lr: .002, step: .005, round: 0, games: 0, better: 0, miss: 0, secs: 0, log: [] }; }
function trainPack(S) { const r = a => Array.from(a, x => +x.toPrecision(7)); return JSON.stringify({ ...S, p: r(S.p), best: r(S.best), foes: S.foes.map(r), M: r(S.M), V: r(S.V) }); }
function trainLoad(text, N) { let s; try { s = JSON.parse(text); } catch { s = null; } const ok = a => Array.isArray(a) && a.length === N.NP && a.every(Number.isFinite); if (!s || s.v !== 1 || s.H !== N.H || ![s.p, s.best, s.M, s.V].every(ok) || !Array.isArray(s.foes) || !s.foes.every(ok) || !Array.isArray(s.log) || !Array.isArray(s.base)) throw Error('That file isn’t a saved bot from this page. Choose the catan-bot file you saved earlier.'); return s; }
if (typeof module !== 'undefined') module.exports = { BOARDS, trainerWorker, trainRound, trainExam, trainCheck, trainScore, trainStart, trainPack, trainLoad };
