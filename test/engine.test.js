// node test/engine.test.js  - setup rules, game invariants, repeatability
const C = require('../src/engine.js'), assert = require('assert');
let boards = 0, states = 0;
for (const size of [70, 63]) for (const islands of [1, 2, 3, 4, 0]) for (const players of [3, 4, 6]) {
  const opt = { size, islands, players, ck: players !== 4 };
  for (let s = 1; s <= 3; s++) {
    const b = C.generate(opt, s * 77 + size, 1500); boards++;
    assert.deepStrictEqual(C.check(b), [], JSON.stringify(opt));
    assert.deepStrictEqual(C.generate(opt, s * 77 + size, 1500), b, 'same seed, same board');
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
console.log(`ok: ${boards} boards legal and repeatable, ${states} game turns checked`);
