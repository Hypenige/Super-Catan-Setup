/* Catan board generator + bot simulator. No dependencies; runs in a browser page, a Web Worker, or Node.
   Cards: 0 brick 1 wood 2 wool 3 wheat 4 ore 5 paper 6 cloth 7 coin
   Terrain: 0 hills 1 forest 2 pasture 3 fields 4 mountains 5 gold 6 desert 7 sea */
var Catan = (function () {
'use strict';
const TERRAIN = ['Hills', 'Forest', 'Pasture', 'Fields', 'Mountains', 'Gold', 'Desert', 'Sea'];
const PIPS = [0, 0, 1, 2, 3, 4, 5, 0, 5, 4, 3, 2, 1];
const GOLD = 5, DESERT = 6, SEA = 7, FOG = 8; // FOG: a space left empty until someone explores it
// Everything in the owner's six 6th-edition boxes (see data/owned.json).
const SUPPLY = { terrain: [7, 7, 7, 7, 7, 4, 5, 26], discs: { 2: 4, 3: 6, 4: 6, 5: 6, 6: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 4 }, ports: [0, 1, 2, 2, 3, 4, 5, 5, 5, 5, 5] };
// Hexes per row, top to bottom. 63 is the official Seafarers 5-6 frame; '70w' is that frame made one hex wider, so every
// hex is used. Both have a short middle row because the two side border pieces carry a sea hex of their own. 70 has no frame.
const SIZES = { '70w': [9, 10, 11, 10, 11, 10, 9], 63: [8, 9, 10, 9, 10, 9, 8], 70: [6, 7, 8, 9, 10, 9, 8, 7, 6] };
/* Border pieces as polygons in board coordinates, traced from the rulebook diagrams. */
function frame(size, ck) {
  if (String(size) === '70') return null;
  const n = SIZES[size][0], a = n - 1, t = a + 3, out = [], rot = p => p.map(q => [-q[0], 18 - q[1]]), zig = (x0, x1) => { const r = []; for (let x = x0; x <= x1; x++) r.push([x, (x - a) % 2 ? -1 : -2]); return r; };
  const add = (kind, p, both) => { out.push({ kind, p }); if (both !== false) out.push({ kind, p: rot(p) }); };
  const top = zig(a - 4, a + 1); // right-hand end of the top edge
  add('Base', [[a - 4, -4], ...top, [a + 2, -2], [a + 1.33, -4]]);
  add('Base', [[a + 2, -2], [a + 1, -1], [a + 1, 1], [a + 2, 2], [a + 2, 4], [a + 3, 5], [a + 3, 7], [a + 4, 8], [a + 4.66, 6.16]]);
  add('Base', [[-a, -4], [-a, -2], [-a - 1, -1], [-a - 1, 1], [-a - 2, 2], [-a - 2, 4], [-a - 3, 5], [-a - 4, 4], [-a - 1.33, -4]]);
  add('Side', [[t, 7], [t + 1, 8], [t + 1.66, 6.16], [t + 1.66, 11.84], [t + 1, 14], [t, 13], [t, 11], [t - 1, 10], [t - 1, 8]]);
  let x = -a; for (const w of n === 9 ? [2, 1, 1, 2] : [2, 1, 2]) { add(w === 2 ? 'Double' : 'Single', [[x, -4], ...zig(x, x + 2 * w), [x + 2 * w, -4]]); x += 2 * w; }
  if (ck) { const b = out[1], X = -a; b.kind = 'Barbarians'; // the rotated top-right piece = bottom left
    b.p = [...zig(a - 4, a + 1).map(q => [-q[0], 18 - q[1]]), [X - 2, 20], [X - .86, 23.56], [X + 3.53, 23.56], [X + 4, 22]];
    b.track = [[3.3, 21.8], [2.49, 21.5], [1.66, 22.16], [1.08, 22.7], [.42, 22.6], [-.31, 22.42], [-.77, 21.56], [-1.03, 20.4]].map(q => [X + q[0], q[1]]); b.robber = [X - .15, 20.75]; }
  return out;
}

function RNG(seed) { // xorshift32, seeded and repeatable
  let s = (seed ^ 0x9e3779b9) | 0; if (!s) s = 1;
  const f = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  for (let i = 0; i < 12; i++) f();
  f.int = n => (f() * n) | 0;
  f.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = f.int(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  return f;
}

/* ---------- geometry ---------- */
const geoCache = {};
function geometry(size) {
  if (geoCache[size]) return geoCache[size];
  const rows = SIZES[size], C = [], V = [], E = [], cAt = {}, vAt = {}, eAt = {};
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) { const c = { x: 2 * i - (n - 1), y: 3 * r, v: [], e: [], n: [] }; cAt[c.x + ',' + c.y] = C.length; C.push(c); } });
  const CO = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]], NB = [[1, -3], [2, 0], [1, 3], [-1, 3], [-2, 0], [-1, -3]];
  C.forEach((c, ci) => {
    CO.forEach(d => { const k = (c.x + d[0]) + ',' + (c.y + d[1]); if (!(k in vAt)) { vAt[k] = V.length; V.push({ x: c.x + d[0], y: c.y + d[1], c: [], e: [], n: [] }); } c.v.push(vAt[k]); V[vAt[k]].c.push(ci); });
    NB.forEach((d, i) => {
      const a = c.v[i], b = c.v[(i + 1) % 6], k = Math.min(a, b) + '-' + Math.max(a, b);
      if (!(k in eAt)) { eAt[k] = E.length; E.push({ a, b, c: [] }); V[a].e.push(eAt[k]); V[b].e.push(eAt[k]); V[a].n.push(b); V[b].n.push(a); }
      E[eAt[k]].c.push(ci); c.e.push(eAt[k]);
      const nb = cAt[(c.x + d[0]) + ',' + (c.y + d[1])]; if (nb !== undefined) c.n.push(nb);
    });
  });
  const cy = 3 * (rows.length - 1) / 2;
  const xs = C.map(c => c.x), lo = Math.min(...xs), hi = Math.max(...xs);
  return geoCache[size] = { C, V, E, cy, cx: (lo + hi) / 2, w: (hi - lo) / 2 + 1 };
}

/* ---------- scenarios ----------
   home: starts only on region 0; bonus: points for a first settlement on each new region; win: points to win without
   Cities & Knights. 'main', 'desert' and 'fog' follow Heading for New Shores, Through the Desert and The Fog Islands; the others are our own. */
const MODES = {
  main: { name: 'Main island and small islands', home: 1, bonus: 2, win: 14 },
  treasure: { name: 'Treasure islands', home: 1, bonus: 2, win: 14 },
  desert: { name: 'Across the desert', home: 1, bonus: 2, win: 14 },
  ring: { name: 'Ring island', home: 1, bonus: 2, win: 12 },
  fog: { name: 'Fog islands', home: 0, bonus: 0, win: 12 },
  islands: { name: 'Several islands', home: 0, bonus: 1, win: 12 },
  one: { name: 'One big island', home: 0, bonus: 0, win: 10 }
};
const modeKey = opt => opt.mode || (opt.islands === 1 ? 'one' : 'islands'), modeOf = opt => MODES[modeKey(opt)]; // boards saved before scenarios have no mode
// where starting settlements may go: in home scenarios every non-desert hex beside the spot must be on the main island
function startSpots(g, b, opt) { const home = modeOf(opt).home; return g.V.map(v => { let ok = false; for (const c of v.c) if (b.isl[c] >= 0) { if (home && b.isl[c] > 0) return false; ok = true; } return ok; }); }

/* ---------- board generator ---------- */
function scenarioMask(g, opt, rnd) { // -> { isl: region per cell (0 = main), wall: cells that must be desert }
  const mode = modeKey(opt), N = g.C.length, want = N - SUPPLY.terrain[SEA], big = opt.players > 4, rows = SIZES[opt.size], first = []; rows.reduce((a, n, i) => (first[i] = a, a + n), 0);
  for (let t = 0; t < 3000; t++) {
    const id = new Int8Array(N).fill(-1), sea = new Uint8Array(N), wall = []; let left = want;
    const put = (c, k) => { id[c] = k; left--; }, free = (c, k) => id[c] < 0 && !sea[c] && g.C[c].n.every(n => id[n] < 0 || id[n] === k);
    if (mode === 'ring') {
      const mid = first[3], len = 4 + rnd.int(2), s = mid + 1 + Math.floor((rows[3] - len - 2) / 2) + rnd.int(2); id.fill(0); left = 0;
      for (let i = 0; i < len; i++) id[s + i] = 1;
      let cut = N - want; for (let c = 0; c < N; c++) if (id[c] === 0 && g.C[c].n.some(n => id[n] === 1)) { id[c] = -1; cut--; }
      // take more sea out of the ring without ever breaking it: land around the removed hex must be one unbroken run
      const DIR = [[1, -3], [2, 0], [1, 3], [-1, 3], [-2, 0], [-1, -3]], at = {}; g.C.forEach((c, i) => at[c.x + ',' + c.y] = i);
      const simple = c => { const a = DIR.map(d => { const n = at[(g.C[c].x + d[0]) + ',' + (g.C[c].y + d[1])]; return n !== undefined && id[n] === 0; }); let f = 0; a.forEach((q, i) => { if (q && !a[(i + 1) % 6]) f++; }); return f === 1 && a.filter(Boolean).length > 1; };
      for (let tries = 0; cut > 0 && tries < 2000; tries++) { const c = rnd.int(N); if (id[c] === 0 && simple(c)) { id[c] = -1; cut--; } }
      if (cut === 0) return { isl: Array.from(id), wall }; continue;
    }
    let M = want < 40 ? (big ? 27 : 20) : (big ? 28 : 25), seeds = [];
    if (mode === 'desert') { // five deserts in a row next to the top or bottom edge, with a cut-off strip behind them
      const up = rnd() < .5, r = up ? 1 : 5, e = up ? 0 : 6, n = rows[r], i = 1 + rnd.int(n - 6), x0 = g.C[first[r] + i].x; M -= big ? 3 : 2;
      for (let k = 0; k < 5; k++) { const c = first[r] + i + k; put(c, 0); wall.push(c); M--; }
      for (const k of [i - 1, i + 5]) sea[first[r] + k] = 1;
      for (let k = 0; k < rows[e]; k++) { const c = first[e] + k, d = g.C[c].x - x0; if (d >= -1 && d <= 9) put(c, 1); else if (d === -3 || d === 11) sea[c] = 1; }
      seeds = wall; M += 5;
    } else put(rnd.int(N), 0);
    const wallSet = new Set(wall), ok0 = c => id[c] < 0 && !sea[c] && g.C[c].n.every(n => id[n] <= 0);
    let size = seeds.length || 1; const loose = 1 + rnd() * 2;
    while (size < M) { const f = []; for (let c = 0; c < N; c++) if (ok0(c)) { const m = g.C[c].n.filter(n => id[n] === 0).length; if (m) for (let q = 0; q < Math.pow(m, loose); q++) f.push(c); } if (!f.length) break; put(f[rnd.int(f.length)], 0); size++; }
    if (size < M) continue;
    let k = mode === 'desert' ? 2 : 1;
    while (left > 0) { // small islands of two to four hexes
      const open = []; for (let c = 0; c < N; c++) if (!wallSet.has(c) && free(c, k)) open.push(c); if (!open.length) break;
      let c = open[rnd.int(open.length)], s = 1; const goal = Math.min(left, 2 + rnd.int(3)); put(c, k);
      while (s < goal) { const f = []; for (let d = 0; d < N; d++) if (free(d, k) && g.C[d].n.some(n => id[n] === k)) f.push(d); if (!f.length) break; put(f[rnd.int(f.length)], k); s++; } k++;
    }
    if (left === 0 && k >= 4 && k <= 9) return { isl: Array.from(id), wall };
  }
  return null;
}
/* Fog islands: two visible islands with a band of unexplored spaces between them and open sea on both sides of the band.
   The fog's hexes and discs are a shuffled stack, so a board only fixes what is in the stack, not where it lands. */
const fogPlan = land => land > 40 ? { seen: 28, sea: 6, desert: 2 } : { seen: 25, sea: 5, desert: 1 }; // desert: how many of them hide in the fog
function fogMask(g, land, rnd) { // -> { isl: 0 left, 1 right, -1 sea or fog; fog: unexplored cells }
  const N = g.C.length, { seen, sea } = fogPlan(land), F = land - seen + sea;
  for (let t = 0; t < 3000; t++) {
    const shift = []; let x = (rnd() - .5) * 3; for (let r = 0; r < 12; r++) { shift.push(x); x = Math.max(-3, Math.min(3, x + (rnd() - .5) * 3)); }
    const far = g.C.map((c, i) => [Math.abs(c.x - g.cx - shift[c.y / 3]) + rnd() * 1.5, i]).sort((a, c) => a[0] - c[0]), fog = far.slice(0, F).map(q => q[1]), isFog = new Set(fog);
    const isl = g.C.map((c, i) => isFog.has(i) || c.n.some(n => isFog.has(n)) ? -1 : c.x < g.cx + shift[c.y / 3] ? 0 : 1), joined = k => { const a = []; isl.forEach((q, i) => q === k && a.push(i)); if (!a.length) return 0; const got = new Set([a[0]]), st = [a[0]]; while (st.length) for (const n of g.C[st.pop()].n) if (isl[n] === k && !got.has(n)) { got.add(n); st.push(n); } return got.size === a.length ? a.length : 0; };
    if (isl.some((k, i) => k === 0 && g.C[i].n.some(n => isl[n] === 1))) continue;
    const extra = rnd.int(2); let ok = true;
    for (const k of [0, 1]) { let n = joined(k); const goal = k === extra ? Math.ceil(seen / 2) : Math.floor(seen / 2); // trim each side to size, keeping it in one piece
      for (let q = 0; n > goal && q < 300; q++) { const c = rnd.int(N); if (isl[c] !== k) continue; isl[c] = -1; if (joined(k)) n--; else isl[c] = k; } if (n !== goal) ok = false; }
    if (ok) return { isl, wall: [], fog: fog.sort((a, c) => a - c) };
  }
  return null;
}
function fogStack(mix, discs, land, rnd) { // what goes face down; takes it out of mix and discs. 2s and 12s stay in sight so they can never touch
  const { seen, desert } = fogPlan(land), terr = new Array(fogPlan(land).sea).fill(SEA), take = t => { mix[t]--; terr.push(t); };
  while (mix[GOLD]) take(GOLD); for (let i = 0; i < desert; i++) take(DESERT);
  let order = []; while (terr.length < land - seen + fogPlan(land).sea) { if (!order.length) order = rnd.shuffle([0, 1, 2, 3, 4]); take(order.pop()); }
  const num = [6, 8], need = land - seen - desert; order = []; while (num.length < need) { if (!order.length) order = rnd.shuffle([3, 4, 5, 9, 10, 11]); num.push(order.pop()); }
  for (const n of num) discs.splice(discs.indexOf(n), 1); return { terr, num };
}
function landMask(g, islands, rnd) { // -> island id per cell, -1 = sea
  const N = g.C.length, want = N - SUPPLY.terrain[SEA];
  if (islands === 1) { // sea all round; long shapes have more edge than the 26 sea hexes cover, so some land reaches the edge
    const id = g.C.map(c => c.n.length === 6 ? 0 : -1), rim = rnd.shuffle(id.map((k, i) => k < 0 ? i : -1).filter(i => i >= 0 && g.C[i].n.some(n => id[n] === 0)));
    let left = want - id.filter(k => k === 0).length; const extra = [];
    for (let gap = 2; gap >= 0 && left > 0; gap--) for (const c of rim) { if (!left) break; if (extra.includes(c) || (gap && g.C[c].n.some(n => extra.includes(n) || (gap > 1 && g.C[n].n.some(m => m !== c && extra.includes(m)))))) continue; extra.push(c); left--; }
    extra.forEach(c => id[c] = 0); return id;
  }
  for (let t = 0; t < 4000; t++) {
    const id = new Int8Array(N).fill(-1), size = new Array(islands).fill(0);
    let left = want;
    const ok = (c, k) => id[c] < 0 && g.C[c].n.every(n => id[n] < 0 || id[n] === k);
    for (let k = 0; k < islands; k++) { let c, tries = 0; do c = rnd.int(N); while (!ok(c, k) && ++tries < 50); id[c] = k; size[k]++; left--; }
    while (left > 0) { // grow the smallest island that still can, so islands end up similar in size
      const order = [...size.keys()].sort((a, b) => size[a] - size[b] + (rnd() - .5) * 3);
      let done = false;
      for (const k of order) {
        const f = []; for (let c = 0; c < N; c++) if (ok(c, k)) { const m = g.C[c].n.filter(n => id[n] === k).length; if (m) for (let q = 0; q < m * m; q++) f.push(c); }
        if (f.length) { id[f[rnd.int(f.length)]] = k; size[k]++; left--; done = true; break; }
      }
      if (!done) break;
    }
    if (left === 0 && Math.min(...size) >= 5) return Array.from(id);
  }
  return null;
}
function terrainMix(land, mode) {
  if (land < 44 && (MODES[mode].home || mode === 'fog')) return mode === 'desert' ? [6, 6, 6, 6, 6, 2, 5] : [6, 6, 6, 6, 6, 4, 3]; // keep enough gold and desert for the scenario
  let m = Math.min(7, Math.floor((land - 1) / 5)), r = land - 5 * m;
  const gold = Math.min(4, Math.floor(r / 2)), desert = r - gold;
  return [m, m, m, m, m, gold, desert];
}
function discMix(n, rnd) { // same proportions as the base game: one 2 and 12 for every two of the others
  const k = Math.max(1, Math.round(n / 18)), d = { 2: k, 12: k }, mid = [3, 4, 5, 6, 8, 9, 10, 11];
  let left = n - 2 * k; const each = Math.floor(left / 8); mid.forEach(v => d[v] = each); left -= each * 8;
  const pairs = rnd.shuffle([[4, 10], [5, 9], [3, 11]]);
  for (const p of pairs) { if (left >= 2) { d[p[0]]++; d[p[1]]++; left -= 2; } else if (left === 1) { d[p[rnd.int(2)]]++; left--; } }
  const out = []; for (const v in d) { if (d[v] > SUPPLY.discs[v]) throw Error('not enough ' + v + ' discs'); for (let i = 0; i < d[v]; i++) out.push(+v); }
  return out;
}
// the barbarian track is printed on the bottom-left border piece, so no port may cover it
function onTrack(g, e) { const v = g.V[e.a], w = g.V[e.b], n = g.C.filter(c => c.y === 0).length; return e.c.length === 1 && v.y + w.y > 36 && (v.x + w.x) / 2 < -n + 5; }
function coastEdges(g, isl, ck) { const r = []; g.E.forEach((e, i) => { if (ck && onTrack(g, e)) return; const l = e.c.filter(c => isl[c] >= 0).length; if (l === 1 && !e.c.some(c => isl[c] === -2)) r.push(i); }); return r; }
function placePorts(g, isl, rnd, ck) {
  const coast = coastEdges(g, isl, ck), pos = e => [(g.V[g.E[e].a].x + g.V[g.E[e].b].x) / 2, (g.V[g.E[e].a].y + g.V[g.E[e].b].y) / 2 * .577];
  const pick = [], used = new Set(), max = SUPPLY.ports.length;
  while (pick.length < max) {
    let best = -1, bd = -1;
    for (const e of coast) {
      const a = g.E[e].a, b = g.E[e].b; if (used.has(a) || used.has(b)) continue;
      const p = pos(e); let d = 6; for (const q of pick) { const s = pos(q); d = Math.min(d, Math.hypot(p[0] - s[0], p[1] - s[1])); }
      d += rnd() * .8; if (d > bd) { bd = d; best = e; }
    }
    if (best < 0) break;
    pick.push(best); used.add(g.E[best].a); used.add(g.E[best].b);
  }
  // a short coast holds fewer ports: keep one of each kind, then as many 3:1 as fit, and the second wool port last
  const types = rnd.shuffle([0, 1, 2, 3, 4, 5, 5, 5, 5, 5, 2].slice(0, pick.length));
  return pick.map((e, i) => ({ e, t: types[i] }));
}
const RES_W = [1, 1.05, .9, 1.1, 1.05, 1.25], RES_W_CK = [.9, 1.05, 1.05, 1.05, 1.2, 1.1];
function spotValues(g, b, ck) { // how good each intersection is as an opening spot
  const W = ck ? RES_W_CK : RES_W, out = new Float64Array(g.V.length), port = {};
  for (const p of b.ports) { port[g.E[p.e].a] = p.t; port[g.E[p.e].b] = p.t; }
  for (let v = 0; v < g.V.length; v++) {
    let s = 0, kinds = 0, land = 0, nums = 0;
    for (const c of g.V[v].c) { const t = b.terr[c]; if (t < SEA) land = 1; if (t < 6) { s += PIPS[b.num[c]] * W[t]; if (!(kinds >> t & 1)) { kinds |= 1 << t; s += .5; } if (!(nums >> b.num[c] & 1)) { nums |= 1 << b.num[c]; s += .2; } } }
    if (v in port && s) s += port[v] === 5 ? .9 : .6;
    out[v] = land ? s : -1;
  }
  return out;
}
function draftSpread(g, val, n, start) { // two picks each in snake order; spread of the totals
  const o = []; for (let v = 0; v < val.length; v++) if (val[v] > 0 && (!start || start[v])) o.push(v); o.sort((a, b) => val[b] - val[a]);
  const bad = new Uint8Array(val.length), tot = new Float64Array(n); let k = 0;
  for (const v of o) { if (bad[v]) continue; const s = k < n ? k : 2 * n - 1 - k; tot[s] += val[v]; bad[v] = 1; for (const w of g.V[v].n) bad[w] = 1; if (++k === 2 * n) break; }
  let hi = -1e9, lo = 1e9; for (const t of tot) { if (t > hi) hi = t; if (t < lo) lo = t; } return hi - lo;
}
function boardScore(g, b, opt, start) { // lower is better; only used to propose candidates, games decide
  let s = 0; const C = g.C, pr = [0, 0, 0, 0, 0, 0], cx = [0, 0, 0, 0, 0], cy = [0, 0, 0, 0, 0], cn = [0, 0, 0, 0, 0], ip = [], ic = [];
  for (let i = 0; i < C.length; i++) {
    const t = b.terr[i], n = b.num[i]; if (t >= SEA) continue;
    if (t < 6) { const k = b.isl[i]; ip[k] = (ip[k] || 0) + PIPS[n]; ic[k] = (ic[k] || 0) + 1; pr[t] += PIPS[n]; if (t < 5) { cx[t] += C[i].x - g.cx; cy[t] += (C[i].y - g.cy) * .577; cn[t]++; } else if (n === 6 || n === 8) s += 40; }
    for (const j of C[i].n) if (j > i && b.terr[j] < SEA) {
      const m = b.num[j];
      if ((n === 6 || n === 8) && (m === 6 || m === 8)) s += 40;
      if (n && n === m) s += 6;
      if ((n === 2 || n === 12) && (m === 2 || m === 12)) s += 40;
      if (b.terr[j] === t) s += t >= 5 ? 4 : 1.5;
    }
  }
  const mean = (pr[0] + pr[1] + pr[2] + pr[3] + pr[4]) / 5;
  for (let r = 0; r < 5; r++) { s += 1.5 * Math.abs(pr[r] - mean); if (cn[r]) s += .8 * Math.hypot(cx[r] / cn[r], cy[r] / cn[r]); }
  let P = 0, K = 0; ip.forEach((v, k) => { P += v; K += ic[k]; }); ip.forEach((v, k) => { s += 6 * Math.abs(v / ic[k] - P / K); });
  for (const v of g.V) { let q = 0; for (const c of v.c) q += PIPS[b.num[c]]; if (q > 12) s += 4 * (q - 12); if (v.c.length === 3 && b.terr[v.c[0]] < 5 && b.terr[v.c[0]] === b.terr[v.c[1]] && b.terr[v.c[1]] === b.terr[v.c[2]]) s += 6; }
  for (const p of b.ports) if (p.t < 5) for (const c of g.E[p.e].c) if (b.terr[c] === p.t && PIPS[b.num[c]] >= 4) s += 2;
  return s + 3 * draftSpread(g, spotValues(g, b, opt.ck), opt.players, start);
}
function generate(opt, seed, iters) { // never hands back a board that breaks a setup rule: redraw until one is clean
  const rnd = RNG(seed); for (let k = 0; k < 20; k++) { const b = draw(opt, seed, iters, rnd); if (!check(b).length) return b; }
  throw Error('Could not make a legal board with these choices. Try again.');
}
function draw(opt, seed, iters, rnd) {
  const g = geometry(opt.size), mode = modeKey(opt), K = mode === 'one' ? 1 : opt.islands > 1 ? opt.islands : 2 + rnd.int(2);
  const all = g.C.length - SUPPLY.terrain[SEA], plan = mode === 'fog' ? fogMask(g, all, rnd) : MODES[mode].home ? scenarioMask(g, opt, rnd) : { isl: landMask(g, K, rnd), wall: [] };
  if (!plan || !plan.isl) throw Error('Could not fit this scenario on this board. Try the 70-hex board or fewer islands.');
  const isl = plan.isl, wall = new Set(plan.wall);
  // which terrain may go where: the desert wall stays put, and treasure and ring boards keep gold off the main island and desert on it
  const gold2 = mode === 'treasure' || mode === 'ring', allowed = (c, t) => wall.size ? wall.has(c) === (t === DESERT) : !gold2 || (t === GOLD ? isl[c] > 0 : t === DESERT ? isl[c] === 0 : true);
  const land = []; isl.forEach((k, i) => k >= 0 && land.push(i));
  const inFog = new Set(plan.fog), mix = terrainMix(all, mode), discs = rnd.shuffle(discMix(all - mix[DESERT], rnd)), stack = plan.fog && fogStack(mix, discs, all, rnd), tiles = [], spot = rnd.shuffle(land.slice()), got = {};
  for (const t of [DESERT, GOLD, 0, 1, 2, 3, 4]) for (let i = 0; i < mix[t]; i++) { const k = spot.findIndex(c => allowed(c, t)); if (k < 0) throw Error('Could not place all the terrain. Try again.'); got[spot.splice(k, 1)[0]] = t; }
  land.forEach(c => tiles.push(got[c]));
  const b = { size: opt.size, seed, mode, islands: Math.max(...isl) + 1, isl, terr: isl.map((_, i) => inFog.has(i) ? FOG : SEA), num: isl.map(() => 0), ports: placePorts(g, isl.map((k, i) => (MODES[mode].home && k > 0) || inFog.has(i) ? -2 : k), rnd, opt.ck && String(opt.size) !== '70') };
  if (stack) b.fog = stack; let d = 0;
  land.forEach((c, i) => { b.terr[c] = tiles[i]; if (tiles[i] !== DESERT) b.num[c] = discs[d++]; });
  const start = startSpots(g, b, opt); let cur = boardScore(g, b, opt, start); iters = iters === undefined ? 5000 : iters;
  for (let i = 0; i < iters; i++) { // simulated annealing by swapping terrain, discs or port types
    const T = 4 * (1 - i / iters) + .02, r = rnd(); let undo;
    if (r < .08) { const p = b.ports[rnd.int(b.ports.length)], q = b.ports[rnd.int(b.ports.length)], sw = () => { const t = p.t; p.t = q.t; q.t = t; }; sw(); undo = sw; }
    else {
      const x = land[rnd.int(land.length)], y = land[rnd.int(land.length)]; if (x === y || !allowed(x, b.terr[y]) || !allowed(y, b.terr[x])) continue;
      const both = r < .5 || b.terr[x] === DESERT || b.terr[y] === DESERT, a = both ? b.terr : b.num;
      const sw = () => { let t = a[x]; a[x] = a[y]; a[y] = t; if (both) { if ((b.terr[x] === DESERT) !== (b.num[x] === 0) || (b.terr[y] === DESERT) !== (b.num[y] === 0)) { t = b.num[x]; b.num[x] = b.num[y]; b.num[y] = t; } } };
      sw(); undo = sw;
    }
    const s = boardScore(g, b, opt, start); if (s <= cur || rnd() < Math.exp((cur - s) / T)) cur = s; else undo();
  }
  b.score = cur; return b;
}
function check(b, older) { // list of broken setup rules; empty = legal. older: a saved board from before the 2 and 12 rule
  const g = geometry(b.size), bad = [], cnt = new Array(9).fill(0), d = {}, fog = b.fog || { terr: [], num: [] };
  b.terr.forEach((t, i) => { cnt[t]++; const n = b.num[i]; if (n) d[n] = (d[n] || 0) + 1; if ((t < 6) !== (n > 0)) bad.push('disc/terrain mismatch at ' + i);
    if (n === 6 || n === 8) { if (t === GOLD) bad.push('red disc on gold'); for (const j of g.C[i].n) if (j > i && (b.num[j] === 6 || b.num[j] === 8)) bad.push('red discs touch'); }
    if (!older && (n === 2 || n === 12)) for (const j of g.C[i].n) if (j > i && (b.num[j] === 2 || b.num[j] === 12)) bad.push('2s and 12s touch');
    if (t === FOG && g.C[i].n.some(j => b.terr[j] < SEA)) bad.push('fog touches land');
    if (t < SEA) for (const j of g.C[i].n) if (b.terr[j] < SEA && b.isl[i] !== b.isl[j] && !(b.mode === 'desert' && (t === DESERT || b.terr[j] === DESERT))) bad.push('islands touch'); });
  if (cnt[FOG] !== fog.terr.length || fog.num.length !== fog.terr.filter(t => t < 6).length || fog.terr.some(t => !(t >= 0 && t <= SEA))) bad.push('fog stack does not match the board');
  if (fog.num.some(n => n === 2 || n === 12)) bad.push('2s and 12s in the fog'); fog.terr.forEach(t => cnt[t]++); fog.num.forEach(n => d[n] = (d[n] || 0) + 1); cnt.length = 8;
  cnt.forEach((n, t) => n > SUPPLY.terrain[t] && bad.push('too many ' + TERRAIN[t])); for (const n in d) if (d[n] > SUPPLY.discs[n]) bad.push('too many ' + n + 's');
  if (b.mode === 'treasure' || b.mode === 'ring') b.terr.forEach((t, i) => { if (t === GOLD && b.isl[i] === 0) bad.push('gold on the main island'); });
  const seen = new Set(); for (const p of b.ports) for (const v of [g.E[p.e].a, g.E[p.e].b]) { if (seen.has(v)) bad.push('ports touch'); seen.add(v); }
  return bad;
}

/* ---------- game ---------- */
const COST = { road: [1, 1, 0, 0, 0, 0, 0, 0], ship: [0, 1, 1, 0, 0, 0, 0, 0], settle: [1, 1, 1, 1, 0, 0, 0, 0], city: [0, 0, 0, 2, 3, 0, 0, 0], dev: [0, 0, 1, 1, 1, 0, 0, 0], knight: [0, 0, 1, 0, 1, 0, 0, 0], active: [0, 0, 0, 1, 0, 0, 0, 0], wall: [2, 0, 0, 0, 0, 0, 0, 0] };
const COMM = { 1: 5, 2: 6, 4: 7 }; // terrain -> commodity from a city
const add = (a, b, k) => { const o = new Array(8); for (let i = 0; i < 8; i++) o[i] = a[i] + b[i] * k; return o; };
const TARGET = opt => opt.target || modeOf(opt).win + (opt.ck ? (modeKey(opt) === 'one' ? 3 : 2) : 0);

function prepare(b, ck, opt) { // everything about a board that does not change between games
  const g = geometry(b.size), nV = g.V.length, nE = g.E.length;
  const land = c => b.terr[c] < SEA, P = { g, b, nV, nE };
  P.build = g.V.map(v => v.c.some(land));
  P.road = g.E.map(e => e.c.some(land)); P.ship = g.E.map(e => e.c.length < 2 || e.c.some(c => !land(c)));
  P.port = new Int8Array(nV).fill(-1); for (const p of b.ports) { P.port[g.E[p.e].a] = p.t; P.port[g.E[p.e].b] = p.t; }
  P.byNum = Array.from({ length: 13 }, () => []); b.num.forEach((n, c) => n && P.byNum[n].push(c));
  P.isl = g.V.map(v => Math.max(...v.c.map(c => land(c) ? b.isl[c] : -1))); // beside the desert wall, land beyond it counts as the new region
  const start = startSpots(g, b, opt);
  P.val = spotValues(g, b, ck);
  const near = g.V.map((v, i) => { let m = 0; for (const a of v.n) for (const c of g.V[a].n) if (c !== i && P.build[c]) m += Math.max(0, P.val[c]); return m; });
  P.open = P.val.map((x, i) => x < 0 || !start[i] ? -1 : x + .05 * near[i]);
  P.deserts = b.terr.map((t, i) => t === DESERT ? i : -1).filter(i => i >= 0);
  return P;
}

// a private copy of the board for one game: fog is revealed differently every time
function fogGame(P, rnd) {
  const b = Object.assign({}, P.b, { terr: P.b.terr.slice(), num: P.b.num.slice() });
  return Object.assign({}, P, { b, build: P.build.slice(), road: P.road.slice(), ship: P.ship.slice(), byNum: P.byNum.map(a => a.slice()), stack: rnd.shuffle(P.b.fog.terr.slice()), discs: rnd.shuffle(P.b.fog.num.slice()), hidden: P.g.V.map(v => v.c.filter(c => b.terr[c] === FOG).length) });
}

function play(P, opt, seed, debug) {
  const rnd = RNG(seed); if (P.b.fog) P = fogGame(P, rnd); else if (opt.ck) P = Object.assign({}, P, { b: Object.assign({}, P.b, { num: P.b.num.slice() }), byNum: P.byNum.map(a => a.slice()) }); // the Invention card moves discs
  const note = (debug && debug.note) || (() => {});
  const { g, b, nV, nE } = P, V = g.V, E = g.E, C = g.C, n = opt.players, ck = !!opt.ck, goalVP = TARGET(opt), bonus = modeOf(opt).bonus, hidden = P.hidden;
  const vOwn = new Int8Array(nV).fill(-1), vCity = new Uint8Array(nV), eOwn = new Int8Array(nE).fill(-1), eShip = new Uint8Array(nE), kAt = new Int8Array(nV).fill(-1); // kAt: whose knight stands on each intersection
  const big = n > 4, cap = [0, 1, 2, 3, 4].map(() => big ? 24 : 19).concat([0, 0, 0].map(() => ck ? (big ? 18 : 12) : 0)), bank = cap.slice();
  let robber = ck ? -1 : (P.deserts.length ? P.deserts[rnd.int(P.deserts.length)] : -1), robberOn = !ck, ver = 1, army = -1, route = -1, routeLen = 4, merchant = -1, merchantT = -1, turns = 0, winner = -1;
  const W = ck ? RES_W_CK : RES_W;
  const pl = []; for (let i = 0; i < n; i++) { // each bot gets its own random taste, independent of seat
    const j = (c, k) => c * Math.exp(k * (rnd() + rnd() - 1));
    pl.push({ i, h: new Array(8).fill(0), rate: new Array(8).fill(0), ratio: [4, 4, 4, 4, 4, 4, 4, 4], starts: [], set: [], city: [], roads: 0, ships: 0, dev: [], fresh: [], knights: 0, vpx: 0, homes: 0, len: 0, taste: { res: W.map(x => j(x, .25)), settle: j(1, .3), city: j(1, .3), dev: j(1, .5), imp: j(1, .4), def: j(1, .4), fog: hidden ? j(1, .4) * (opt.fogTaste ? opt.fogTaste[i] : 1) : 0 },
      tr: [0, 0, 0], meta: 0, ks: [], kn: [0, 0, 0], act: [0, 0, 0], walls: 0, cards: [], crane: 0, fleet: -1, siteV: 0, site: null });
  }
  let devDeck = []; const put = (k, m) => { for (let i = 0; i < m; i++) devDeck.push(k); }; // K knight, V point, R roads, M monopoly, I invention
  put('K', big ? 20 : 14); put('V', 5); put('R', big ? 3 : 2); put('M', big ? 3 : 2); put('I', big ? 3 : 2); rnd.shuffle(devDeck);
  const deck = ck ? [ // science, trade, politics; counts from the 6th-edition rulebook
    { crane: 2, wall: 1, irrigation: 2, medicine: 2, mining: 2, vp: 1, roads: 2, smithing: 2, alchemy: 2, invention: 2 },
    { harbor: 2, guild: 2, merchant: 6, fleet: 2, resmono: 4, commono: 2 },
    { encourage: 2, espionage: 3, vp: 1, sabotage: 2, taxation: 2, treason: 2, wedding: 2, diplomacy: 2, intrigue: 2 }].map(o => { const a = []; for (const k in o) for (let i = 0; i < o[k]; i++) a.push(k); return rnd.shuffle(a); }) : null;
  const metro = [-1, -1, -1]; let barb = 0;

  const hand = p => { let s = 0; for (let i = 0; i < 8; i++) s += p.h[i]; return s; };
  const vp = p => p.set.length + 2 * p.city.length + p.vpx + 2 * p.meta + (army === p.i ? 2 : 0) + (route === p.i ? 2 : 0) + (merchant === p.i ? 1 : 0);
  const pay = (p, c) => { for (let i = 0; i < 8; i++) { p.h[i] -= c[i]; bank[i] += c[i]; } };
  const gain = (p, r, k) => { k = Math.min(k, bank[r]); p.h[r] += k; bank[r] -= k; return k; };
  const has = (p, c) => { for (let i = 0; i < 8; i++) if (p.h[i] < c[i]) return false; return true; };
  const need = p => { let r = 0, w = -1; for (let i = 0; i < 5; i++) { const s = p.taste.res[i] / (.4 + p.rate[i] * 4 + p.h[i]); if (s > w && bank[i] > 0) { w = s; r = i; } } return r; };
  const randomCard = p => { let k = rnd.int(hand(p)); for (let i = 0; i < 8; i++) { if (k < p.h[i]) return i; k -= p.h[i]; } return -1; };
  const steal = (to, from) => { if (!hand(from)) return; const r = randomCard(from); from.h[r]--; to.h[r]++; };
  const discardHalf = p => { let k = hand(p) >> 1; while (k--) { let w = -1, m = -1; for (let i = 0; i < 8; i++) if (p.h[i]) { const s = p.h[i] * (1.2 - Math.min(.5, p.rate[i])) + rnd() * .5; if (s > m) { m = s; w = i; } } p.h[w]--; bank[w]++; } };
  const freeSpot = v => P.build[v] && clear(v), rivalK = (p, v) => kAt[v] >= 0 && kAt[v] !== p.i, clear = v => { if (vOwn[v] >= 0 || kAt[v] >= 0) return false; for (const a of V[v].n) if (vOwn[a] >= 0) return false; return true; };

  function produceRate(p, v, k) { for (const c of V[v].c) { const t = b.terr[c]; if (t > 5) continue; const q = PIPS[b.num[c]] / 36 * k; if (t === GOLD) { for (let r = 0; r < 5; r++) p.rate[r] += q / 5; } else p.rate[t] += q; } }
  function cityRate(p, v, k) { if (!ck) return produceRate(p, v, k); for (const c of V[v].c) { const t = b.terr[c]; if (t > 5) continue; const q = PIPS[b.num[c]] / 36 * k; if (t === GOLD) for (let r = 0; r < 5; r++) p.rate[r] += q / 5; else p.rate[COMM[t] || t] += q; } }
  function ratios(p) { const q = [4, 4, 4, 4, 4, 4, 4, 4]; const at = v => { const t = P.port[v]; if (t === 5) { for (let i = 0; i < 8; i++) if (q[i] > 3) q[i] = 3; } else if (t >= 0) q[t] = 2; }; p.set.forEach(at); p.city.forEach(at); if (p.tr[1] >= 3) q[5] = q[6] = q[7] = 2; if (merchant === p.i && merchantT >= 0 && merchantT < 5) q[merchantT] = 2; if (p.fleet >= 0) q[p.fleet] = 2; p.ratio = q; }

  /* longest route: roads and ships join only at one of your own buildings; rival buildings and knights break it */
  let landed = 0; const reach = bonus > 1 ? 5 : 4, mark = new Uint8Array(nE);
  function longest(p) {
    const dfs = (v, kind, len) => { let best = len; const o = vOwn[v]; if (len && ((o >= 0 && o !== p.i) || rivalK(p, v))) return best; for (const e of V[v].e) { if (eOwn[e] !== p.i || mark[e]) continue; if (kind >= 0 && kind !== eShip[e] && o !== p.i) continue; mark[e] = 1; const r = dfs(E[e].a === v ? E[e].b : E[e].a, eShip[e], len + 1); mark[e] = 0; if (r > best) best = r; } return best; };
    let m = 0; for (let v = 0; v < nV; v++) { let d = 0; for (const e of V[v].e) if (eOwn[e] === p.i) d++; if (d) { const r = dfs(v, -1, 0); if (r > m) m = r; } } return m;
  }
  function checkRoute() {
    let m = 0; for (const p of pl) m = Math.max(m, p.len);
    if (route >= 0 && pl[route].len === m && m >= 5) { routeLen = m; return; }
    const top = m >= 5 ? pl.filter(p => p.len === m) : [];
    if (route < 0 || pl[route].len < m || m < 5) { route = top.length === 1 ? top[0].i : -1; routeLen = route >= 0 ? m : 4; }
  }
  function addEdge(p, e, ship) { eOwn[e] = p.i; eShip[e] = ship ? 1 : 0; ship ? p.ships++ : p.roads++; ver++; p.len = longest(p); checkRoute(); if (hidden) for (const v of [E[e].a, E[e].b]) if (hidden[v]) for (const c of V[v].c) if (b.terr[c] === FOG) explore(p, c); }
  function dropEdge(e) { const q = pl[eOwn[e]]; eShip[e] ? q.ships-- : q.roads--; eOwn[e] = -1; eShip[e] = 0; ver++; q.len = longest(q); checkRoute(); }
  function explore(p, c) { // draw a hex; land also gets a disc and gives one card. A 6 or 8 that breaks a setup rule is swapped for the next disc that fits
    const t = b.terr[c] = P.stack.pop(); landed++; ver++; for (const v of C[c].v) hidden[v]--;
    for (const e of C[c].e) { const at = E[e].c; P.road[e] = at.some(x => b.terr[x] < SEA); P.ship[e] = at.length < 2 || at.some(x => b.terr[x] >= SEA); }
    if (t === SEA) return; for (const v of C[c].v) P.build[v] = true;
    if (t < 6) { const fits = m => (m !== 6 && m !== 8) || (t !== GOLD && !C[c].n.some(j => b.num[j] === 6 || b.num[j] === 8)); let k = P.discs.length - 1; while (k >= 0 && !fits(P.discs[k])) k--; if (k < 0) k = P.discs.length - 1;
      const m = P.discs.splice(k, 1)[0]; b.num[c] = m; P.byNum[m].push(c); gain(p, t === GOLD ? need(p) : t, 1); }
    P.val = spotValues(g, b, ck);
  }
  function addSettle(p, v, setup) {
    vOwn[v] = p.i; p.set.push(v); produceRate(p, v, 1); ratios(p); ver++; const k = P.isl[v];
    if (setup) p.homes |= 1 << k; else if (bonus && !(p.homes >> k & 1)) { p.homes |= 1 << k; p.vpx += bonus; landed++; }
    if (!setup) { for (const q of pl) if (V[v].e.some(e => eOwn[e] === q.i)) q.len = longest(q); checkRoute(); }
  }
  function addCity(p, v) { p.set.splice(p.set.indexOf(v), 1); p.city.push(v); vCity[v] = 1; cityRate(p, v, 1); }

  /* best place to expand to: search outward over free edges, tracking road/ship because switching needs a building */
  const dist = new Int8Array(nV * 2), from = new Int16Array(nV * 2), queue = new Int16Array(nV * 2);
  function findSite(p) {
    if (p.siteV === ver) return p.site; p.siteV = ver; dist.fill(-1); let qh = 0, qt = 0;
    const push = (v, k, d, e) => { const s = v * 2 + k; if (dist[s] < 0) { dist[s] = d; from[s] = e; queue[qt++] = s; } };
    for (let e = 0; e < nE; e++) if (eOwn[e] === p.i) for (const v of [E[e].a, E[e].b]) if (rivalK(p, v)) continue; else if (vOwn[v] < 0) push(v, eShip[e], 0, -1); else if (vOwn[v] === p.i) { push(v, 0, 0, -1); push(v, 1, 0, -1); }
    for (const v of p.set) { push(v, 0, 0, -1); push(v, 1, 0, -1); } for (const v of p.city) { push(v, 0, 0, -1); push(v, 1, 0, -1); }
    const pLand = hidden && P.stack.length ? P.stack.filter(t => t < 6).length / P.stack.length : 0; let best = null, bs = 0, sail = null, ss = 0; const g0 = Math.max(.25, 1 - vp(p) / goalVP);
    while (qh < qt) {
      const s = queue[qh++], v = s >> 1, k = s & 1, d = dist[s];
      const dark = hidden ? hidden[v] : 0; // unexplored hexes here: bots know what is left in the stack, not where it is
      if (dark) { const gain1 = dark * pLand, sc = (3 * gain1 + 5) / (1.5 + d); if (sc > ss) { ss = sc; sail = { d, s, value: 3 * gain1 + 5 }; } }
      if (freeSpot(v) || (dark && clear(v))) {
        let val = 3.3 * dark * pLand; for (const c of V[v].c) { const t = b.terr[c]; if (t < 6) val += PIPS[b.num[c]] * p.taste.res[t] * (t < 5 && p.rate[t] < .03 ? 1.4 : 1); }
        if (P.port[v] >= 0) val += 1.5;
        const isNew = bonus > 0 && !(p.homes >> P.isl[v] & 1), value = (10 + (isNew ? 10 * bonus : 0) + 1.3 * val * g0) * (P.build[v] ? 1 : 1 - Math.pow(1 - pLand, dark)) + 2 * dark * pLand, sc = value / (2.2 + 1.1 * d);
        if (sc > bs) { bs = sc; best = { v, d, s, value, pts: isNew ? 1 + bonus : 1 }; }
      }
      if (d >= reach || (vOwn[v] >= 0 && vOwn[v] !== p.i) || rivalK(p, v)) continue;
      for (const e of V[v].e) if (eOwn[e] < 0 && (k ? P.ship[e] : P.road[e])) push(E[e].a === v ? E[e].b : E[e].a, k, d + 1, e);
    }
    for (const t of [best, sail]) if (t && t.d) { // walk back to the first edge of the path
      let s = t.s, nr = 0, ns = 0, e = -1, k = s & 1; while (from[s] >= 0) { e = from[s]; k ? ns++ : nr++; const v = s >> 1; s = (E[e].a === v ? E[e].b : E[e].a) * 2 + k; }
      t.e = e; t.ship = k; t.nr = nr; t.ns = ns;
    }
    p.sail = sail;
    return p.site = best;
  }
  function routeEdge(p) { // one edge that would take or extend toward Longest Route
    if (route === p.i || p.len < 3 || p.len < routeLen - 1) return null;
    for (let e = 0; e < nE; e++) {
      if (eOwn[e] >= 0) continue;
      for (let ship = 0; ship < 2; ship++) {
        if (!(ship ? P.ship[e] : P.road[e]) || (ship ? p.ships : p.roads) >= 15) continue;
        const ok = [E[e].a, E[e].b].some(v => vOwn[v] === p.i || (vOwn[v] < 0 && !rivalK(p, v) && V[v].e.some(x => eOwn[x] === p.i && eShip[x] === ship))); if (!ok) continue;
        eOwn[e] = p.i; eShip[e] = ship; const l = longest(p); eOwn[e] = -1; eShip[e] = 0;
        if (l > p.len) return { e, ship, steps: Math.max(1, routeLen + 1 - p.len) };
      }
    }
    return null;
  }

  function shortfall(p, cost) { let d = 0, s = 0; for (let i = 0; i < 8; i++) { const x = p.h[i] - cost[i]; if (x < 0) d -= x; else s += (x / p.ratio[i]) | 0; } return d - s; }
  const can = (p, cost) => shortfall(p, cost) <= 0;
  function tradeFor(p, cost) { // bank and port trades until the cost is covered
    for (let guard = 0; guard < 20; guard++) {
      let w = -1; for (let i = 0; i < 8; i++) if (p.h[i] < cost[i]) { w = i; break; } if (w < 0) return true; if (!bank[w]) return false;
      let g1 = -1, m = -1e9; for (let i = 0; i < 8; i++) { const x = p.h[i] - cost[i]; if (x >= p.ratio[i]) { const s = x - 3 * p.ratio[i]; if (s > m) { m = s; g1 = i; } } } if (g1 < 0) return false;
      p.h[g1] -= p.ratio[g1]; bank[g1] += p.ratio[g1]; p.h[w]++; bank[w]--;
    } return false;
  }
  function wait(p, cost) { // rough turns until affordable
    let extra = 0, worst = 0; for (let i = 0; i < 8; i++) extra += p.rate[i] / p.ratio[i]; extra *= .6;
    const sf = shortfall(p, cost); if (sf <= 0) { let d = 0; for (let i = 0; i < 8; i++) d += Math.max(0, cost[i] - p.h[i]); return d * .4; }
    let tot = 0; for (let i = 0; i < 8; i++) { const d = cost[i] - p.h[i]; if (d > 0) { const t = d / (p.rate[i] + extra + .01); tot += t; if (t > worst) worst = t; } } return (worst + .25 * (tot - worst)) * (n > 4 ? .5 : 1);
  }
  const strength = p => p.act[0] + 2 * p.act[1] + 3 * p.act[2];
  const freeCity = p => p.city.length > p.meta;

  function goals(p) {
    const G = [], site = findSite(p), left = goalVP - vp(p), g0 = Math.max(.25, left / goalVP);
    const go = (value, cost, step, act, pts) => { if (pts >= left) value += 60; G.push({ s: value / (wait(p, cost) + 2), step, cost, act }); };
    if (site && p.set.length < 5) {
      const value = site.value * p.taste.settle, pts = site.pts;
      if (!site.d) go(value, COST.settle, COST.settle, () => addSettle(p, site.v), pts);
      else if (p.roads + site.nr <= 15 && p.ships + site.ns <= 15) { const st = site.ship ? COST.ship : COST.road; go(value, add(add(COST.settle, COST.road, site.nr), COST.ship, site.ns), st, () => addEdge(p, site.e, site.ship), 0); }
    }
    const sail = hidden && p.sail; if (sail && p.roads + sail.nr <= 15 && p.ships + sail.ns <= 15) { // explore: each land hex found pays a card back and may be worth settling
      const st = sail.ship ? COST.ship : COST.road; go(sail.value * p.taste.fog, add(add([0, 0, 0, 0, 0, 0, 0, 0], COST.road, sail.nr), COST.ship, sail.ns), st, () => addEdge(p, sail.e, sail.ship), 0); }
    if (p.set.length && p.city.length < 4) {
      let bv = -1, m = -1; for (const v of p.set) { let q = 0; for (const c of V[v].c) { const t = b.terr[c]; if (t < 6) q += PIPS[b.num[c]] * p.taste.res[t]; } if (q > m) { m = q; bv = v; } }
      const cost = p.medicine ? [0, 0, 0, 1, 2, 0, 0, 0] : COST.city;
      go((10 + (ck ? 1.7 : 1.3) * m * g0) * p.taste.city, cost, cost, () => { addCity(p, bv); p.medicine = 0; }, 1);
    }
    const re = routeEdge(p); if (re) { const c = re.ship ? COST.ship : COST.road, full = add([0, 0, 0, 0, 0, 0, 0, 0], c, re.steps); go(18, full, c, () => addEdge(p, re.e, re.ship), re.steps === 1 ? 2 : 0); }
    if (!ck) { if (devDeck.length) { let m = 0; for (const q of pl) m = Math.max(m, q.knights); go(7 * p.taste.dev + (army !== p.i && p.knights >= Math.max(2, m - 1) ? 5 : 0), COST.dev, COST.dev, () => p.fresh.push(devDeck.pop()), 0); } }
    else {
      for (let t = 0; t < 3; t++) { const L = p.tr[t] + 1; if (L > 5 || !p.city.length) continue;
        const takes = L === 4 ? metro[t] < 0 : L === 5 && metro[t] !== p.i && (metro[t] < 0 || pl[metro[t]].tr[t] < 5); if (L >= 4 && metro[t] !== p.i && !freeCity(p)) continue;
        const c = [0, 0, 0, 0, 0, 0, 0, 0]; c[5 + t] = Math.max(0, L - (p.crane ? 1 : 0));
        go((takes ? 20 : 4 + (L === 3 ? 4 : 0) + (metro[t] < 0 ? L * 1.6 : L === 5 && metro[t] === p.i ? 2 : .5)) * p.taste.imp, c, c, () => { p.crane = 0; p.tr[t] = L; if (takes) { if (metro[t] >= 0) pl[metro[t]].meta--; metro[t] = p.i; p.meta++; } ratios(p); }, takes ? 2 : 0); }
      let cities = 0, def = 0; for (const q of pl) { cities += q.city.length; def += strength(q); }
      const risk = p.city.length && def < cities ? (.5 + barb / 7) * (freeCity(p) ? 1.3 : .7) : .25, idle = p.kn.reduce((a, k, i) => a + (k - p.act[i]) * (i + 1), 0), D = p.taste.def;
      if (idle) go((4 + 12 * risk * (barb >= 3 ? 1.2 : .5)) * D, COST.active, COST.active, () => { p.ks.filter(k => !k.on).sort((a, c) => c.l - a.l)[0].on = true; sync(p); }, 0);
      if (p.kn[0] < 2 && knightSpots(p).length) go((3 + 9 * risk) * D, add(COST.knight, COST.active, 1), COST.knight, () => putKnight(p, bestSpot(p, knightSpots(p)), 0, false), 0);
      const up = p.kn[0] && p.kn[1] < 2 ? 0 : p.kn[1] && p.kn[2] < 2 && p.tr[2] >= 3 ? 1 : -1;
      if (up >= 0 && !p.promoted) go((2.5 + 8 * risk) * D, COST.knight, COST.knight, () => { promote(p, up); p.promoted = 1; }, 0);
      if (p.walls < Math.min(3, p.city.length)) go(3, COST.wall, COST.wall, () => p.walls++, 0);
    }
    return G.sort((a, c) => c.s - a.s);
  }
  function promote(p, k) { const t = p.ks.filter(x => x.l === k).sort((a, c) => c.on - a.on)[0]; t.l++; sync(p); }

  /* knights stand on intersections beside your own routes. They block rival roads, ships and settlements, and cut Longest Route.
     ks holds each knight { v: where, l: level 0-2, on: active }; kn and act count them by level */
  function sync(p) { p.kn = [0, 0, 0]; p.act = [0, 0, 0]; for (const k of p.ks) { p.kn[k.l]++; if (k.on) p.act[k.l]++; } }
  function recut(v) { ver++; for (const q of pl) if (V[v].e.some(e => eOwn[e] === q.i)) q.len = longest(q); checkRoute(); }
  function putKnight(p, v, l, on) { p.ks.push({ v, l, on }); kAt[v] = p.i; sync(p); recut(v); }
  function liftKnight(p, k) { p.ks.splice(p.ks.indexOf(k), 1); kAt[k.v] = -1; sync(p); recut(k.v); }
  function moveKnight(p, k, v) { const old = k.v; kAt[old] = -1; kAt[v] = p.i; k.v = v; recut(old); recut(v); }
  const mineAt = (p, v) => { let m = 0; for (const e of V[v].e) if (eOwn[e] === p.i) m++; return m; };
  const knightSpots = p => { const r = []; for (let v = 0; v < nV; v++) if (vOwn[v] < 0 && kAt[v] < 0 && mineAt(p, v)) r.push(v); return r; };
  function reachOf(p, at) { // where a knight can go along its owner's routes: empty spots, and rival knights it could push out
    const seen = new Set([at * 2, at * 2 + 1]), st = [at * 2, at * 2 + 1], open = new Set(), rivals = new Set();
    while (st.length) { const s = st.pop(), v = s >> 1, k = s & 1;
      for (const e of V[v].e) { if (eOwn[e] !== p.i || eShip[e] !== k) continue; const u = E[e].a === v ? E[e].b : E[e].a;
        if (rivalK(p, u)) { rivals.add(u); continue; } if (vOwn[u] >= 0 && vOwn[u] !== p.i) continue; if (vOwn[u] < 0 && kAt[u] < 0 && u !== at) open.add(u);
        for (const j of vOwn[u] === p.i ? [0, 1] : [k]) if (!seen.has(u * 2 + j)) { seen.add(u * 2 + j); st.push(u * 2 + j); } } }
    return { open: [...open], rivals: [...rivals] };
  }
  function bestSpot(p, list) { // stand in rivals' way and near your own hexes, but not where you want to build
    let b1 = list[0], m = -1e9; for (const v of list) {
      let s = rnd() * .3; if (freeSpot(v)) s -= 5; for (const q of pl) if (q !== p) { const r = mineAt(q, v); if (r) s += 1.5; if (r > 1) s += route === q.i ? 4 : 1.5; }
      for (const c of V[v].c) { let own = 0; for (const w of C[c].v) if (vOwn[w] === p.i) own++; s += .3 * own; if (c === robber && own) s += 2; }
      if (s > m) { m = s; b1 = v; } } return b1;
  }
  const inMyWay = (p, v) => (mineAt(p, v) > 1 ? 3 : 0) + (P.build[v] && vOwn[v] < 0 && !V[v].n.some(a => vOwn[a] >= 0) ? 2 : 0);
  function pushOut(v) { const q = pl[kAt[v]], k = q.ks.find(x => x.v === v), to = reachOf(q, v).open; if (to.length) moveKnight(q, k, bestSpot(q, to)); else liftKnight(q, k); }
  function knightActions(p) { // only knights that were active when the turn began; acting lays them down, so not just before a raid
    if (barb >= 4) return; const hurt = robberOn && robber >= 0 && C[robber].v.some(v => vOwn[v] === p.i), up = p.ks.filter(k => k.on).sort((a, c) => a.l - c.l); let chased = !hurt;
    for (const k of up) {
      if (!chased && C[robber].v.includes(k.v)) { k.on = false; chased = true; sync(p); note('chase', k.v); moveRobber(p); continue; }
      const R = reachOf(p, k.v), t = R.rivals.filter(v => pl[kAt[v]].ks.find(x => x.v === v).l < k.l && inMyWay(p, v)).sort((a, c) => inMyWay(p, c) - inMyWay(p, a))[0];
      if (t !== undefined) { k.on = false; pushOut(t); moveKnight(p, k, t); sync(p); note('displace', t); continue; }
      if (!chased && !up.some(x => x.on && C[robber].v.includes(x.v))) { const to = R.open.filter(v => C[robber].v.includes(v)); if (to.length) { k.on = false; chased = true; moveKnight(p, k, bestSpot(p, to)); sync(p); note('move', k.v); } }
    }
  }
  function alchemy(p) { // pick the dice before rolling, when a number would pay well
    if (!p.cards.some(c => c[0] === 'alchemy')) return 0; let best = 0, m = 0;
    for (let k = 2; k < 13; k++) { let s = 0; for (const c of P.byNum[k]) if (c !== robber) for (const v of C[c].v) if (vOwn[v] >= 0) s += (vOwn[v] === p.i ? 1 : -.25) * (vCity[v] ? 2 : 1); if (s > m) { m = s; best = k; } }
    if (m < (p.cards.length > 3 ? 1 : 2.5)) return 0; p.cards.splice(p.cards.findIndex(c => c[0] === 'alchemy'), 1); deck[0].unshift('alchemy'); note('card', 'alchemy'); return best;
  }
  function invention(p) { // swap two discs (never a 2, 6, 8 or 12) to put the better number on your own hexes
    const ok = [], w = []; b.num.forEach((m, c) => { if (!m || PIPS[m] === 5 || PIPS[m] === 1) return; let s = 0; for (const v of C[c].v) if (vOwn[v] >= 0) s += (vOwn[v] === p.i ? 1 : -.4) * (vCity[v] ? 2 : 1); ok.push(c); w[c] = s; });
    let x = -1, y = -1, m = 1.5; for (const a of ok) for (const c of ok) { const s = (PIPS[b.num[c]] - PIPS[b.num[a]]) * (w[a] - w[c]); if (s > m) { m = s; x = a; y = c; } } if (x < 0) return false;
    const i = b.num[x], j = b.num[y]; P.byNum[i].splice(P.byNum[i].indexOf(x), 1, y); P.byNum[j].splice(P.byNum[j].indexOf(y), 1, x); b.num[x] = j; b.num[y] = i;
    for (const q of pl) { q.rate.fill(0); for (const v of q.set) produceRate(q, v, 1); for (const v of q.city) { produceRate(q, v, 1); cityRate(q, v, 1); } } P.val = spotValues(g, b, ck); ver++; return true;
  }
  const openEdge = e => { const o = eOwn[e]; return o >= 0 && [E[e].a, E[e].b].some(v => vOwn[v] !== o && kAt[v] !== o && mineAt(pl[o], v) === 1); };
  function diplomacy(p) { // take a loose road or ship from whoever is ahead, above all the Longest Route holder
    let be = -1, m = 0; const mine = vp(p); for (let e = 0; e < nE; e++) { const o = eOwn[e]; if (o < 0 || o === p.i || !openEdge(e)) continue; const q = pl[o]; let s = vp(q) > mine ? (vp(q) - mine) * .5 : p.cards.length > 3 ? .1 : 0;
      if (route === o) { const sh = eShip[e]; eOwn[e] = -1; s += longest(q) < q.len ? 5 : 0; eOwn[e] = o; eShip[e] = sh; } s *= 1 + rnd() * .1; if (s > m) { m = s; be = e; } }
    if (be < 0) return false; dropEdge(be); return true;
  }
  function intrigue(p) { // push out a rival knight standing beside your own route
    let bv = -1, m = p.cards.length > 3 ? 0 : 1.9; for (const q of pl) if (q !== p) for (const k of q.ks) if (mineAt(p, k.v)) { const s = inMyWay(p, k.v) + .1 * k.l + .05; if (s > m) { m = s; bv = k.v; } }
    if (bv < 0) return false; pushOut(bv); return true;
  }

  function swap(p, cost) { // one-for-one trades with other players when both sides gain
    for (let w = 0; w < 8; w++) if (p.h[w] < cost[w]) for (let k = 1; k < n; k++) {
      const q = pl[(p.i + k) % n]; if (q.h[w] < 2 || vp(p) >= goalVP - 2) continue;
      for (let x = 0; x < 8; x++) if (x !== w && p.h[x] > cost[x] && q.h[x] === 0 && q.h[w] - 1 >= 1 && (x < 5 || ck)) { p.h[x]--; q.h[x]++; q.h[w]--; p.h[w]++; return true; }
    } return false;
  }
  function act(p, canSwap) {
    let swaps = 3;
    for (let it = 0; it < 30 && winner < 0; it++) {
      const G = goals(p); if (!G.length) break; let x = null; const top = G[0];
      if (can(p, top.step)) x = top;
      else if (canSwap && swaps-- > 0 && swap(p, top.step)) continue;
      else { const crowded = hand(p) > 7 + 2 * p.walls; for (const q of G) if (q !== top && can(p, q.step)) { if (crowded) { x = q; break; } const w0 = wait(p, top.cost), h = p.h; p.h = h.map((v, i) => v - q.step[i]); const w1 = p.h.some(v => v < 0) ? 1e9 : wait(p, top.cost); p.h = h; if (w1 <= w0 + .05) { x = q; break; } } }
      if (!x || !tradeFor(p, x.step)) break;
      pay(p, x.step); x.act(); if (vp(p) >= goalVP) winner = p.i;
    }
  }

  /* robber */
  function moveRobber(p, everyone) {
    let bh = -1, bs = -1e9; const vps = pl.map(vp);
    for (let c = 0; c < C.length; c++) { if (b.terr[c] >= 6 || c === robber) continue; let s = rnd() * .5; for (const v of C[c].v) { const o = vOwn[v]; if (o < 0) continue; const k = PIPS[b.num[c]] * (vCity[v] ? 2 : 1); s += o === p.i ? -3 * k : k * (.4 + vps[o] / goalVP * 1.6); } if (s > bs) { bs = s; bh = c; } }
    robber = bh; const vict = [...new Set(C[bh].v.map(v => vOwn[v]).filter(o => o >= 0 && o !== p.i && hand(pl[o])))];
    if (everyone) vict.forEach(o => steal(p, pl[o])); else if (vict.length) { vict.sort((a, c) => vps[c] - vps[a] + (hand(pl[c]) - hand(pl[a])) * .2); steal(p, pl[vict[0]]); }
  }
  function devCards(p) { // at most one per turn, never one bought this turn
    const d = p.dev, take = k => { d.splice(d.indexOf(k), 1); };
    const hurt = robber >= 0 && C[robber].v.some(v => vOwn[v] === p.i); let m = 2; for (const q of pl) if (q !== p) m = Math.max(m, q.knights);
    if (d.includes('K') && (hurt || army !== p.i || d.filter(k => k === 'K').length > 1)) { take('K'); p.knights++; moveRobber(p); if (army !== p.i && p.knights >= 3 && (army < 0 || p.knights > pl[army].knights)) army = p.i; return; }
    if (d.includes('R')) { take('R'); freeRoads(p); return; }
    const G = goals(p); if (!G.length) return; const sf = G[0].step.map((c, i) => Math.max(0, c - p.h[i])), tot = sf.reduce((a, c) => a + c, 0);
    if (d.includes('I') && tot > 0 && tot <= 2) { take('I'); let k = 2; for (let i = 0; i < 5; i++) while (sf[i] > 0 && k) { gain(p, i, 1); sf[i]--; k--; } while (k--) gain(p, need(p), 1); return; }
    if (d.includes('M')) { let w = 0, s = 0; for (let i = 0; i < 5; i++) { let t = 0; for (const q of pl) if (q !== p) t += q.h[i]; if (t > s) { s = t; w = i; } } if (s >= 4) { take('M'); for (const q of pl) if (q !== p) { p.h[w] += q.h[w]; q.h[w] = 0; } } }
  }
  function freeRoads(p) { for (let k = 0; k < 2; k++) { const s = findSite(p); if (s && s.d && (s.ship ? p.ships : p.roads) < 15) addEdge(p, s.e, s.ship); else { const r = routeEdge(p); if (r) addEdge(p, r.e, r.ship); } } }

  /* Cities & Knights */
  function progress(p, t) { const k = deck[t].pop(); if (!k) return; if (k === 'vp') { p.vpx++; return; } p.cards.push([k, t]); if (p.cards.length > 4) { const x = p.cards.shift(); deck[x[1]].unshift(x[0]); } }
  function playProgress(p) {
    const keep = [], mine = vp(p); const near = t => C.reduce((a, c, i) => a + (b.terr[i] === t && c.v.some(v => vOwn[v] === p.i) ? 1 : 0), 0), rich = pl.filter(q => q !== p && vp(q) > mine).sort((a, c) => hand(c) - hand(a));
    for (const cd of p.cards) {
      const k = cd[0]; let used = true;
      if (k === 'crane') p.crane = 1; else if (k === 'wall') { if (p.walls < Math.min(3, p.city.length)) p.walls++; else used = false; }
      else if (k === 'irrigation') gain(p, 3, 2 * near(3)); else if (k === 'mining') gain(p, 4, 2 * near(4));
      else if (k === 'medicine') { if (p.set.length && p.city.length < 4 && !p.medicine) p.medicine = 1; else used = false; }
      else if (k === 'roads') freeRoads(p); else if (k === 'smithing') { let m = 0; for (let i = 1; i >= 0; i--) while (m < 2 && p.kn[i] && p.kn[i + 1] < 2 && (i < 1 || p.tr[2] >= 3)) { promote(p, i); m++; } used = m > 0; }
      else if (k === 'harbor') { for (const q of pl) if (q !== p) { const c = [5, 6, 7].filter(i => q.h[i]), r = [0, 1, 2, 3, 4].sort((a, z) => p.h[z] - p.h[a])[0]; if (c.length && p.h[r]) { c.sort((a, z) => q.h[z] - q.h[a]); p.h[r]--; q.h[r]++; q.h[c[0]]--; p.h[c[0]]++; } } }
      else if (k === 'guild') { used = rich.length > 0 && hand(rich[0]) > 0; if (used) for (let m = 0; m < 2 && hand(rich[0]); m++) steal(p, rich[0]); }
      else if (k === 'merchant') { let bt = -1, m = -1; for (const v of p.set.concat(p.city)) for (const c of V[v].c) if (b.terr[c] < 5 && p.rate[b.terr[c]] > m) { m = p.rate[b.terr[c]]; bt = b.terr[c]; } const old = merchant; merchant = p.i; merchantT = bt; if (old >= 0) ratios(pl[old]); ratios(p); }
      else if (k === 'fleet') { let w = 0; for (let i = 1; i < 8; i++) if (p.h[i] > p.h[w]) w = i; used = p.h[w] >= 3; if (used) { p.fleet = w; ratios(p); } }
      else if (k === 'resmono' || k === 'commono') { const lo = k === 'resmono' ? 0 : 5, hi = lo ? 8 : 5, q2 = lo ? 1 : 2; let w = lo, s = 0; for (let i = lo; i < hi; i++) { let t = 0; for (const q of pl) if (q !== p) t += Math.min(q2, q.h[i]); if (t > s) { s = t; w = i; } } used = s >= 2; if (used) for (const q of pl) if (q !== p) { const m = Math.min(q2, q.h[w]); q.h[w] -= m; p.h[w] += m; } }
      else if (k === 'encourage') { used = p.kn.some((x, i) => x > p.act[i]); if (used) { p.ks.forEach(x => x.on = true); sync(p); } }
      else if (k === 'espionage') { const q = pl.find(q => q !== p && q.cards.length); if (q) { const c = q.cards.pop(); keep.push(c); } else used = false; }
      else if (k === 'sabotage') { for (const q of pl) if (q !== p && vp(q) >= mine) discardHalf(q); }
      else if (k === 'taxation') { used = robberOn; if (used) moveRobber(p, true); }
      else if (k === 'treason') { const q = pl.filter(q => q !== p && q.ks.length).sort((a, c) => vp(c) - vp(a))[0]; used = !!q; if (q) { const t = q.ks.slice().sort((a, c) => a.l - c.l || a.on - c.on)[0]; liftKnight(q, t); let l = t.l; while (l >= 0 && p.kn[l] > 1) l--; const at = knightSpots(p); if (l >= 0 && at.length) putKnight(p, bestSpot(p, at), l, t.on); } }
      else if (k === 'wedding') { for (const q of pl) if (q !== p && vp(q) > mine) for (let m = 0; m < 2 && hand(q); m++) { let w = 0; for (let i = 1; i < 8; i++) if (q.h[i] > q.h[w]) w = i; q.h[w]--; p.h[w]++; } }
      else if (k === 'alchemy') used = false; // played before the dice, see alchemy()
      else if (k === 'invention') used = invention(p); else if (k === 'diplomacy') used = diplomacy(p); else if (k === 'intrigue') used = intrigue(p);
      if (used) note('card', k); if (used) deck[cd[1]].unshift(k); else keep.push(cd);
    } p.cards = keep.slice(-4);
  }
  function barbarians(first) {
    const was = pl.map(q => ({ s: strength(q), free: freeCity(q), city: q.city.length })); let cities = 0, def = 0; for (const q of pl) { cities += q.city.length; def += strength(q); }
    if (def >= cities) { const m = Math.max(...pl.map(strength)), top = pl.filter(q => strength(q) === m); if (m) { if (top.length === 1) top[0].vpx++; else for (let k = 0; k < n; k++) { const q = pl[(first + k) % n]; if (top.includes(q)) progress(q, q.tr.indexOf(Math.max(...q.tr))); } } }
    else { const el = pl.filter(freeCity); if (el.length) { const m = Math.min(...el.map(strength)); for (const q of el) if (strength(q) === m) { let w = 0; q.city.forEach((v, i) => { if (P.val[v] < P.val[q.city[w]]) w = i; }); // (with no spare settlement piece the city still counts as a settlement)
      const v = q.city.splice(w, 1)[0]; vCity[v] = 0; cityRate(q, v, -1); q.set.push(v); if (q.walls > q.city.length) q.walls--; } } }
    note('raid', { was, now: pl.map(q => q.city.length) });
    for (const q of pl) { q.ks.forEach(k => k.on = false); sync(q); } barb = 0; if (!robberOn) { robberOn = true; robber = P.deserts.length ? P.deserts[rnd.int(P.deserts.length)] : -1; }
  }

  function produce(num, first) {
    const want = pl.map(() => new Array(8).fill(0)), gold = new Array(n).fill(0), got = new Array(n).fill(0);
    for (const c of P.byNum[num]) { if (c === robber) continue; const t = b.terr[c]; for (const v of C[c].v) { const o = vOwn[v]; if (o < 0) continue; if (t === GOLD) { gold[o] += vCity[v] ? 2 : 1; continue; } if (!vCity[v]) want[o][t]++; else if (ck && COMM[t]) { want[o][t]++; want[o][COMM[t]]++; } else want[o][t] += 2; } }
    for (let r = 0; r < 8; r++) { let s = 0, w = 0; for (let i = 0; i < n; i++) if (want[i][r]) { s += want[i][r]; w++; } if (s > bank[r] && w > 1) continue; for (let i = 0; i < n; i++) if (want[i][r]) got[i] += gain(pl[i], r, want[i][r]); }
    for (let k = 0; k < n; k++) { const i = (first + k) % n; while (gold[i]-- > 0) got[i] += gain(pl[i], need(pl[i]), 1); if (ck && !got[i] && pl[i].tr[0] >= 3) gain(pl[i], need(pl[i]), 1); }
  }

  /* opening: snake order; coastal settlements may start with a ship. How loosely bots pick changes every game,
     from 'always the best spot' to 'any decent spot', so starts really move around the board */
  const loose = .04 + .5 * rnd();
  for (let k = 0; k < 2 * n; k++) {
    const p = pl[k < n ? k : 2 * n - 1 - k], second = k >= n; let bv = -1, bs = -1e9;
    for (let v = 0; v < nV; v++) { if (P.open[v] < 0 || !freeSpot(v)) continue; let s = P.open[v]; for (const c of V[v].c) { const t = b.terr[c]; if (t < 5) { s += PIPS[b.num[c]] * (p.taste.res[t] - W[t]) * .6; if (second && p.rate[t] < .01) s += 1.1; } } s *= 1 + (rnd() - .5) * loose; if (s > bs) { bs = s; bv = v; } }
    addSettle(p, bv, true); p.starts.push(bv);
    if (second) { for (const c of V[bv].c) { const t = b.terr[c]; if (t < 5) gain(p, t, 1); else if (t === GOLD) gain(p, need(p), 1); } if (ck) addCity(p, bv); }
    let be = -1, bsh = 0, m = -1e9; for (const e of V[bv].e) { const u = E[e].a === bv ? E[e].b : E[e].a; for (let ship = 0; ship < 2; ship++) { if (!(ship ? P.ship[e] : P.road[e]) || eOwn[e] >= 0) continue; let s = rnd() * .5 - ship * .8; for (const w of V[u].n) if (w !== bv && freeSpot(w)) s = Math.max(s, P.val[w] + rnd() * .5 - ship * .8); if (hidden) s += 3 * hidden[u]; if (s > m) { m = s; be = e; bsh = ship; } } }
    addEdge(p, be, bsh);
  }

  for (let first = 0; winner < 0 && turns < 500; first = (first + 1) % n) {
    turns++; const p = pl[first];
    const begin = q => { q.dev = q.dev.concat(q.fresh); q.fresh = []; q.promoted = 0; q.fleet = -1; ratios(q); };
    begin(p); const fix = ck ? alchemy(p) : 0, r1 = fix ? Math.max(1, fix - 6) : 1 + rnd.int(6), r2 = fix ? fix - r1 : 1 + rnd.int(6), num = r1 + r2;
    if (ck) { const ev = rnd.int(6); if (ev < 3) { if (++barb >= 7) barbarians(first); } else for (let k = 0; k < n; k++) { const q = pl[(first + k) % n], t = ev - 3; if (q.tr[t] && r1 <= q.tr[t] + 1) progress(q, t); } }
    if (num === 7) { for (const q of pl) if (hand(q) > 7 + 2 * q.walls) discardHalf(q); if (robberOn) moveRobber(p); } else produce(num, first);
    for (let half = 0; half < (n > 4 ? 2 : 1) && winner < 0; half++) { // 5-6 players: third player to the left also acts, bank trades only
      const q = half ? pl[(first + 3) % n] : p; if (half) begin(q);
      if (ck) { knightActions(q); playProgress(q); } else devCards(q);
      for (let x = q.dev.length - 1; x >= 0; x--) if (q.dev[x] === 'V') { q.dev.splice(x, 1); q.vpx++; }
      if (vp(q) >= goalVP) winner = q.i; else act(q, !half);
      for (let x = q.fresh.length - 1; x >= 0; x--) if (q.fresh[x] === 'V') { q.fresh.splice(x, 1); q.vpx++; } // points count at once
      if (winner < 0 && vp(q) >= goalVP) winner = q.i;
    }
    if (debug) debug({ kAt, robber, pl, bank, cap, vOwn, vCity, eOwn, eShip, E, V, P, vp, longest, route, n, hand });
  }
  const fin = pl.map(vp), sorted = fin.slice().sort((a, c) => c - a);
  return { winner, turns, vps: fin, margin: sorted[0] - sorted[1], gap: gapOf(fin, winner), starts: pl.map(p => p.starts), landed };
}

/* order for the search: the unfairness score, plus a heavy penalty for each point over a limit (after allowing for luck),
   so a board cannot buy off an unfair seat with close games */
function rank(s, opt) {
  if (s.games <= s.draws) return 1e9; const v = verdict(s, opt), over = x => Math.max(0, x);
  return v.score + 8 * (over(100 * (v.worst - v.tol - v.e / 2)) + over(v.spot - v.spotLimit) + over(100 * (v.gap - v.gapLimit)));
}
// how far the winner finished ahead of everyone else's average, as a share of the winner's points (0 = dead level)
function gapOf(vps, w) { if (w < 0) return 0; let o = 0; vps.forEach((v, i) => { if (i !== w) o += v; }); return 1 - o / (vps.length - 1) / vps[w]; }

/* ---------- statistics ---------- */
function emptyStats(n) { return { n, games: 0, draws: 0, wins: new Array(n).fill(0), vp: new Array(n).fill(0), turns: 0, margin: 0, close: 0, landed: 0, gap: 0, spotN: {}, spotW: {} }; }
function simulate(board, opt, games, seed0) {
  const P = prepare(board, opt.ck, opt), s = emptyStats(opt.players);
  for (let i = 0; i < games; i++) { const r = play(P, opt, Math.imul(seed0 + i, 2654435761) ^ board.seed); s.games++; s.turns += r.turns; s.margin += r.margin; if (r.margin <= 2) s.close++; if (r.winner < 0) { s.draws++; continue; } s.wins[r.winner]++; r.vps.forEach((v, k) => s.vp[k] += v); s.gap += r.gap; s.landed += r.landed; r.starts.forEach((a, k) => a.forEach(v => { s.spotN[v] = (s.spotN[v] || 0) + 1; if (k === r.winner) s.spotW[v] = (s.spotW[v] || 0) + 1; })); }
  return s;
}
function merge(a, b) { for (const k of ['games', 'draws', 'turns', 'margin', 'close', 'gap', 'landed']) a[k] += b[k]; b.wins.forEach((v, i) => { a.wins[i] += v; a.vp[i] += b.vp[i]; }); for (const o of ['spotN', 'spotW']) for (const v in b[o]) a[o][v] = (a[o][v] || 0) + b[o][v]; return a; }
function bias(s) { // spread of true seat win rates, with sampling noise subtracted (can dip just below zero)
  const N = s.games - s.draws, f = 1 / s.n; if (!N) return 1; let v = 0; for (const w of s.wins) v += (w / N - f) * (w / N - f); return v / s.n - f * (1 - f) / N;
}
function spotBias(s) { // same idea as bias(), but for the places bots started instead of the seats they sat in
  const f = 1 / s.n; let v = 0, t = 0; for (const k in s.spotN) { const N = s.spotN[k], p = (s.spotW[k] || 0) / N; v += N * (p - f) * (p - f) - f * (1 - f); t += N; } return t ? v / t : 1;
}
const pts = v => 100 * Math.sqrt(Math.max(0, v));
/* One unfairness number, in percentage points, lower is fairer: how uneven the seats are + how uneven the starting spots
   are + how far winners finish ahead. Across test boards each part varies by about the same amount, so none drowns the others.
   Seats count double: players can choose where to start, but not which seat they get. */
function unfairness(s) { const g = s.games - s.draws; return g ? 2 * pts(bias(s)) + pts(spotBias(s)) + 100 * s.gap / g : 1e9; }
// Limits for the last two come from 56 test boards: typical boards score about 5 points and 34%, the worst about 8 and 37%.
// Scenarios with 2-point bonuses naturally end further apart (test boards averaged up to 41%), so they get a looser lead limit.
// Fog does too: the luck of what each player finds spreads scores (untested boards averaged 37 to 40% with 6 players and Cities & Knights).
const SPOT_LIMIT = 6, GAP_LIMIT = .36, GAP_LIMIT_BONUS = .39;
function verdict(s, opt) {
  const gapLimit = opt && (modeOf(opt).bonus > 1 || modeKey(opt) === 'fog') ? GAP_LIMIT_BONUS : GAP_LIMIT;
  const N = s.games - s.draws, f = 1 / s.n, z = { 3: 2.39, 4: 2.5, 5: 2.58, 6: 2.64 }[s.n] || 2.64; // 95% for all seats together
  const seats = s.wins.map(w => { const p = w / N, e = z * Math.sqrt(f * (1 - f) / N); return { p, e, off: p - f }; });
  const worst = seats.reduce((a, x) => Math.max(a, Math.abs(x.off)), 0), e = seats[0].e, tol = .025;
  const spot = pts(spotBias(s)), gap = s.gap / N;
  return { spot, gap, spotOk: spot <= SPOT_LIMIT, gapOk: gap <= gapLimit, spotLimit: SPOT_LIMIT, gapLimit, score: unfairness(s), fair: f, seats, worst, e, level: worst + e <= tol ? 'fair' : worst - e > tol ? 'unfair' : worst <= tol ? 'likely' : 'unclear', tol };
}
return { scenarioMask, MODES, modeKey, startSpots, TERRAIN, PIPS, SUPPLY, SIZES, frame, onTrack, RNG, geometry, generate, check, boardScore, spotValues, draftSpread, prepare, play, simulate, emptyStats, merge, bias, spotBias, unfairness, rank, gapOf, verdict, TARGET, COST };
})();
if (typeof module !== 'undefined') module.exports = Catan;
