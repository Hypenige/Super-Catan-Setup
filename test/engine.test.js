// node test/engine.test.js  - setup rules, game invariants, repeatability
const C = require('../src/engine.js'), assert = require('assert');
let boards = 0, states = 0;
for (const size of (process.argv[2] ? process.argv[2].split(',') : ['70w', 70, 63])) for (const islands of [1, 2, 3, 4, 0]) for (const players of [3, 4, 6]) {
  const opt = { size, islands, players, ck: players !== 4 };
  for (let s = 1; s <= 3; s++) {
    const b = C.generate(opt, s * 77 + parseInt(size), 1500); boards++;
    if (parseInt(size) === 70) for (let t = 0; t < 8; t++) assert.strictEqual(b.terr.filter(x => x === t).length, C.SUPPLY.terrain[t], 'every hex used');
    assert.deepStrictEqual(C.check(b), [], JSON.stringify(opt));
    assert.deepStrictEqual(C.generate(opt, s * 77 + parseInt(size), 1500), b, 'same seed, same board');
    if (opt.ck && size !== 70 && size !== '70') b.ports.forEach(p => assert(!C.onTrack(C.geometry(size), C.geometry(size).E[p.e]), 'port on the barbarian track'));
    assert.strictEqual(b.ports.length, 11, 'all ports placed');
    const P = C.prepare(b, opt.ck);
    for (let k = 0; k < 3; k++) {
      const r = C.play(P, opt, k + 1, d => {
        states++;
        for (let i = 0; i < 8; i++) { let t = d.bank[i]; for (const p of d.pl) { assert(p.h[i] >= 0, 'negative card'); t += p.h[i]; } assert(d.bank[i] >= 0); assert.strictEqual(t, d.cap[i], 'cards are conserved'); }
        for (const p of d.pl) {
          assert(p.city.length <= 4 && p.roads <= 15 && p.ships <= 15, 'piece limits'); if (!opt.ck) assert(p.set.length <= 5);
          assert(p.meta <= p.city.length, 'metropolis needs a city'); p.kn.forEach((x, i) => assert(x >= 0 && x <= 2 && p.act[i] >= 0 && p.act[i] <= x, 'knights'));
          assert.strictEqual(p.len, d.longest(p), 'route length');
          for (const v of p.set.concat(p.city)) { assert.strictEqual(d.vOwn[v], p.i); assert(d.V[v].e.some(e => d.eOwn[e] === p.i), 'building joined to a route'); }
          p.set.forEach(v => assert(!d.vCity[v])); p.city.forEach(v => assert(d.vCity[v]));
        }
        d.vOwn.forEach((o, v) => { if (o >= 0) { assert(d.P.build[v]); d.V[v].n.forEach(w => assert(d.vOwn[w] < 0, 'distance rule')); } });
        d.eOwn.forEach((o, e) => { if (o >= 0) assert(d.eShip[e] ? d.P.ship[e] : d.P.road[e], 'edge type'); });
      });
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
  const lop = mk(even, .3); lop.spotW[0] = 2000; lop.spotW[1] = 0; assert(C.unfairness(lop) > C.unfairness(mk(even, .3)), 'lopsided starts score as less fair');
  const opt = { size: 70, islands: 3, players: 6, ck: true }, b = C.generate(opt, 5, 1500), s = C.simulate(b, opt, 200, 1); assert(Object.keys(s.spotN).length > 25, 'starts move around'); assert.strictEqual(Object.values(s.spotN).reduce((a, x) => a + x, 0), 200 * 12);
  assert.deepStrictEqual(C.merge(C.simulate(b, opt, 50, 1), C.simulate(b, opt, 50, 51)).spotN, C.simulate(b, opt, 100, 1).spotN); }
console.log(`ok: ${boards} boards legal and repeatable, ${states} game turns checked`);
