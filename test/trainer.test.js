// node test/trainer.test.js  - the learning maths, saved files, and that a standard bot is untouched
const assert = require('assert'), R = '../src/'; global.Catan = require(R + 'engine.js'); global.makeNet = require(R + 'net.js'); Object.assign(global, require(R + 'trainer.js'));
const start = require('../data/start-bot.json'), N = makeNet(64), rnd = Catan.RNG(3);
{ // the gradient matches a numerical one
  const p = N.init(rnd), G = [0, 1, 2].map(() => Array.from({ length: N.GN }, () => rnd() - .3)), s = Array.from({ length: N.SN }, () => rnd() - .3), d = { s, G, a: 1, adv: .7, ret: 1, lp: Math.log(N.soft(N.scores(p, s, G).z)[1]) };
  const f = q => { const pi = N.soft(N.scores(q, s, G).z); return Math.exp(Math.log(pi[1]) - d.lp) * d.adv - .01 * pi.reduce((a, x) => a + x * Math.log(x), 0) + Math.log(N.value(q, s).v); }, g = N.grad(p, [d], .01).g;
  for (let k = 0; k < 300; k++) { const i = rnd.int(N.NP), a = p.slice(), b = p.slice(); a[i] += 1e-5; b[i] -= 1e-5; assert(Math.abs((f(a) - f(b)) / 2e-5 - g[i]) < 1e-6, 'gradient ' + i); }
}
const o = BOARDS.small[0], P = Catan.prepare(Catan.generate(o, 5, 200), true, o), play = (x, i) => JSON.stringify(Catan.play(P, { ...o, ...x }, i));
{ // adding neurons changes nothing at first; the net's choices do reach the game
  const A = makeNet(start.H), q = N.widen(start.p, start.H, rnd); let worst = 0; for (let i = 0; i < 60; i++) { assert.strictEqual(play({ net: Array(4).fill(A.seat(start.p)) }, i), play({ net: Array(4).fill(N.seat(q)) }, i)); assert.strictEqual(play({}, i), play({ w: Array(4).fill(Catan.ONE) }, i)); }
  for (let i = 0; i < 300; i++) worst += Catan.play(P, { ...o, net: [(v, G) => { G.push(G.shift()); }, null, null, null] }, i).winner === 0; assert(worst < 30, 'a bot that picks badly should lose, won ' + worst);
}
(async () => { // a round of training, a check, and a save and load
  const S = trainStart(start, N, null, rnd), jobs = [0, 1].map(() => trainerWorker(Catan, makeNet, 64)), pool = { size: 2, one: async (i, m) => jobs[i](m), any: async m => jobs[0](m) }, before = S.p.slice();
  await trainRound(S, N, pool); assert(S.p.some((x, i) => x !== before[i]) && S.p.every(Number.isFinite)); assert.strictEqual(S.round, 1);
  await trainCheck(S, pool, .03); assert(S.miss + S.better === 1 && S.foes.length === 2);
  const L = trainLoad(trainPack(S), N); assert(L.p.every((x, i) => Math.abs(x - S.p[i]) < 1e-5) && L.games === S.games);
  for (const bad of ['', '{}', '{"v":1,"H":64}', trainPack({ ...S, p: S.p.slice(1) })]) assert.throws(() => trainLoad(bad, N), /saved bot/);
  console.log('trainer ok');
})();
