// node test/engine.test.js  - setup rules, game invariants, repeatability
const C = require('../src/engine.js'), assert = require('assert');
let boards = 0, states = 0, fogBoards = 0, fogGames = 0, explored = 0; const seenAct = {}; const badRed = new Set();
const SHAPES = process.argv[2] ? process.argv[2].split(',') : ['70w', 70, 63], HOME = ['main', 'treasure', 'desert', 'ring'];
for (const size of SHAPES) for (const kind of [1, 2, 3, 4, 0].concat(parseInt(size) === 70 && size !== '70w' ? [] : HOME.concat('fog'))) for (const players of [3, 4, 6]) {
  const opt = typeof kind === 'string' ? { size, mode: kind, islands: 0, players, ck: players !== 4 } : { size, islands: kind, players, ck: players !== 4 }, home = HOME.includes(kind);
  for (let s = 1; s <= 3; s++) {
    const b = C.generate(opt, s * 77 + parseInt(size), 1500); boards++;
    if (parseInt(size) === 70) for (let t = 0; t < 8; t++) assert.strictEqual(b.terr.concat(b.fog ? b.fog.terr : []).filter(x => x === t).length, C.SUPPLY.terrain[t], 'every hex used');
    b.num.forEach((n, i) => { if (n === 2 || n === 12) C.geometry(size).C[i].n.forEach(j => assert(b.num[j] !== 2 && b.num[j] !== 12, '2s and 12s never touch')); });
    assert.deepStrictEqual(C.check(b), [], JSON.stringify(opt));
    assert.deepStrictEqual(C.generate(opt, s * 77 + parseInt(size), 1500), b, 'same seed, same board');
    if (opt.ck && size !== 70 && size !== '70') b.ports.forEach(p => assert(!C.onTrack(C.geometry(size), C.geometry(size).E[p.e]), 'port on the barbarian track'));
    assert(home ? b.ports.length >= 7 && new Set(b.ports.map(p => p.t)).size === 6 : b.ports.length === 11, 'ports placed: ' + b.ports.length);
    const P = C.prepare(b, opt.ck, opt), g = C.geometry(size);
    if (home) { // the main island really is one piece of land, and everything else is cut off from it
      const reg = k => b.isl.map((q, i) => q === k ? i : -1).filter(i => i >= 0); for (let k = 0; k < b.islands; k++) { const cells = reg(k), seen = new Set([cells[0]]), st = [cells[0]]; while (st.length) for (const n of g.C[st.pop()].n) if (b.isl[n] === k && !seen.has(n)) { seen.add(n); st.push(n); } assert.strictEqual(seen.size, cells.length, kind + ' region in one piece'); }
      b.ports.forEach(p => assert(g.E[p.e].c.some(c => b.isl[c] === 0), 'ports are on the main island'));
    }
    if (kind === 'fog') { assert(b.fog.terr.length >= 15 && b.terr.includes(6) && !b.terr.includes(5), 'fog hides the gold, a desert stays in sight'); fogBoards++; }
    for (let k = 0; k < 3; k++) {
      let last = null; const before = JSON.stringify(b);
      const watch = d => {
        if (home) for (const p of d.pl) assert(p.starts.every(v => g.V[v].c.every(c => b.isl[c] <= 0)), 'starts only on the main island');
        states++;
        if (b.fog) { const q = d.P.b, left = q.terr.filter(t => t === 8).length; last = q; assert.strictEqual(left, d.P.stack.length, 'one hex drawn per space');
          d.eOwn.forEach((o, e) => { if (o >= 0) for (const v of [d.E[e].a, d.E[e].b]) assert(d.V[v].c.every(c => q.terr[c] !== 8), 'reaching fog always reveals it'); });
          for (let t = 0; t < 8; t++) assert.strictEqual(q.terr.concat(d.P.stack).filter(x => x === t).length, b.terr.concat(b.fog.terr).filter(x => x === t).length, 'no hex lost');
          q.num.forEach((m, i) => { assert.strictEqual(m > 0, q.terr[i] < 6, 'every producing hex has a disc'); assert(!m || d.P.byNum[m].includes(i)); if (m === 2 || m === 12) g.C[i].n.forEach(j => assert(q.num[j] !== 2 && q.num[j] !== 12)); if ((m === 6 || m === 8) && (q.terr[i] === 5 || g.C[i].n.some(j => q.num[j] === 6 || q.num[j] === 8))) badRed.add(size + players + s + k); }); }
        for (let i = 0; i < 8; i++) { let t = d.bank[i]; for (const p of d.pl) { assert(p.h[i] >= 0, 'negative card'); t += p.h[i]; } assert(d.bank[i] >= 0); assert.strictEqual(t, d.cap[i], 'cards are conserved'); }
        for (const p of d.pl) {
          assert(p.city.length <= 4 && p.roads <= 15 && p.ships <= 15, 'piece limits'); if (!opt.ck) assert(p.set.length <= 5);
          assert(p.meta <= p.city.length, 'metropolis needs a city'); p.kn.forEach((x, i) => assert(x >= 0 && x <= 2 && p.act[i] >= 0 && p.act[i] <= x, 'knights'));
          assert.strictEqual(p.len, d.longest(p), 'route length');
          for (const v of p.set.concat(p.city)) { assert.strictEqual(d.vOwn[v], p.i); if (!opt.ck) assert(d.V[v].e.some(e => d.eOwn[e] === p.i), 'building joined to a route'); }
          p.set.forEach(v => assert(!d.vCity[v])); p.city.forEach(v => assert(d.vCity[v]));
        }
        d.vOwn.forEach((o, v) => { if (o >= 0) { assert(d.P.build[v]); d.V[v].n.forEach(w => assert(d.vOwn[w] < 0, 'distance rule')); } });
        d.eOwn.forEach((o, e) => { if (o >= 0) assert(d.eShip[e] ? d.P.ship[e] : d.P.road[e], 'edge type'); });
        if (opt.ck) {
          let knights = 0; for (const p of d.pl) for (const q of p.ks) { knights++; assert.strictEqual(d.kAt[q.v], p.i); assert(d.vOwn[q.v] < 0, 'knights stand on empty spots'); assert(d.V[q.v].e.some(e => d.eOwn[e] === p.i), 'knights stand beside their own route'); }
          assert.strictEqual(d.kAt.filter(x => x >= 0).length, knights, 'one knight per spot'); for (const p of d.pl) for (let l = 0; l < 3; l++) { assert.strictEqual(p.kn[l], p.ks.filter(q => q.l === l).length); assert.strictEqual(p.act[l], p.ks.filter(q => q.l === l && q.on).length); }
          if (!b.fog) { b.num.forEach((m, i) => { const now = d.P.b.num[i]; if ([0, 2, 6, 8, 12].includes(m)) assert.strictEqual(now, m, 'Invention leaves 2, 6, 8 and 12 alone'); if (now) assert(d.P.byNum[now].includes(i)); }); assert.deepStrictEqual(d.P.b.num.slice().sort(), b.num.slice().sort(), 'discs only swap'); }
        }
      };
      watch.note = (what, x) => { const key = what === 'card' ? x : what; seenAct[key] = (seenAct[key] || 0) + 1; if (what !== 'raid') return;
        const cities = x.was.reduce((a, q) => a + q.city, 0), def = x.was.reduce((a, q) => a + q.s, 0), low = Math.min(...x.was.filter(q => q.free).map(q => q.s));
        x.was.forEach((q, i) => assert.strictEqual(q.city - x.now[i], def < cities && q.free && q.s === low ? 1 : 0, 'a lost raid costs exactly the weakest defenders one city each')); if (def < cities) seenAct.lost = (seenAct.lost || 0) + 1; };
      const r = C.play(P, opt, k + 1, watch);
      if (b.fog) { assert.strictEqual(JSON.stringify(b), before, 'a game never changes the board'); fogGames++; explored += r.landed; assert.strictEqual(r.landed, b.fog.terr.length - last.terr.filter(t => t === 8).length); }
      if (r.winner >= 0) assert(r.vps[r.winner] >= C.TARGET(opt), 'winner reached the target');
    }
  }
}
// border pieces: never more than the boxes hold, and together with the hexes they leave no gap
const area = p => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
for (const [size, n] of [['70w', 9], [63, 8]]) { const f = C.frame(size, false), k = {}; f.forEach(x => k[x.kind] = (k[x.kind] || 0) + 1);
  assert(k.Base === 6 && k.Side === 2 && k.Double <= 4 && k.Single <= 6); assert.strictEqual(C.frame(size, true).filter(x => x.kind === 'Barbarians').length, 1);
  const a = n - 1, outer = [[-a - 1.33, -4], [a + 1.33, -4], [a + 4.66, 6.16], [a + 4.66, 11.84], [a + 1.33, 22], [-a - 1.33, 22], [-a - 4.66, 11.84], [-a - 4.66, 6.16]];
  assert(Math.abs(f.reduce((s, x) => s + area(x.p), 0) + C.geometry(size).C.length * 6 - area(outer)) < 3, 'border closes up: ' + (f.reduce((s, x) => s + area(x.p), 0) + C.geometry(size).C.length * 6 - area(outer))); }
// fairness measures
assert(Math.abs(C.gapOf([10, 5, 5], 0) - .5) < 1e-9); assert.strictEqual(C.gapOf([10, 10, 10], 1), 0);
{ const mk = (wins, gap) => { const s = C.emptyStats(4); s.games = 4000; s.wins = wins; s.gap = gap * 4000; for (let v = 0; v < 8; v++) { s.spotN[v] = 4000; s.spotW[v] = 1000; } return s; }, even = [1000, 1000, 1000, 1000];
  assert(C.unfairness(mk(even, .4)) > C.unfairness(mk(even, .3)), 'bigger winning leads score as less fair'); assert(C.unfairness(mk([1400, 900, 900, 800], .3)) > C.unfairness(mk(even, .3)));
  assert(C.rank(mk([1250, 950, 900, 900], .3), { mode: 'main' }) > C.rank(mk(even, .37), { mode: 'main' }), 'a board over the seat limit ranks behind one that passes');
  const lop = mk(even, .3); lop.spotW[0] = 2000; lop.spotW[1] = 0; assert(C.unfairness(lop) > C.unfairness(mk(even, .3)), 'lopsided starts score as less fair');
  const opt = { size: 70, islands: 3, players: 6, ck: true }, b = C.generate(opt, 5, 1500), s = C.simulate(b, opt, 200, 1); assert(Object.keys(s.spotN).length > 25, 'starts move around'); assert.strictEqual(Object.values(s.spotN).reduce((a, x) => a + x, 0), 200 * 12);
  assert.deepStrictEqual(C.merge(C.simulate(b, opt, 50, 1), C.simulate(b, opt, 50, 51)).spotN, C.simulate(b, opt, 100, 1).spotN); }
if (fogGames) { assert(explored / fogGames > 4, 'bots explore'); assert(badRed.size <= fogGames * .1, 'a 6 or 8 only breaks a rule when no other disc is left'); console.log(`fog: ${fogBoards} boards, ${(explored / fogGames).toFixed(1)} hexes explored per game, ${badRed.size} of ${fogGames} games ran out of legal discs`); }
for (const k of ['raid', 'lost', 'chase', 'displace', 'move', 'alchemy', 'invention', 'diplomacy', 'intrigue', 'merchant', 'treason']) assert(seenAct[k] > 0, 'never happened in any test game: ' + k);
console.log('happened in test games:', JSON.stringify(seenAct));
console.log(`ok: ${boards} boards legal and repeatable, ${states} game turns checked`);
