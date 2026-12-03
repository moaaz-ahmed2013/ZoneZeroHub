const R = require('../app/src/main/assets/www/engine.js');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
console.log('countries', R.IDS.length);
// neighbors
const iso = R.IDS.filter(id => R.C[id].nb.length === 0); ok(iso.length === 0, 'no isolated countries ' + iso);
const seen = new Set([R.IDS[0]]), q = [R.IDS[0]]; while (q.length) { const x = q.pop(); R.C[x].nb.forEach(y => { if (!seen.has(y)) { seen.add(y); q.push(y); } }); }
ok(seen.size === R.IDS.length, 'graph connected ' + seen.size + '/' + R.IDS.length + ' missing: ' + R.IDS.filter(i => !seen.has(i)));
console.log('EGY nb', R.C.EGY.nb.join(','), '| DEU', R.C.DEU.nb.join(','), '| GBR', R.C.GBR.nb.join(','));
for (const id of R.IDS) for (const p of R.C[id].polys) for (const [x, y] of p) if (!(x >= -180 && x <= 180 && y >= -90 && y <= 90) || isNaN(x)) { ok(false, 'bad coord ' + id); }
// AI-only sim x3
for (let g = 0; g < 3; g++) {
  const s = R.create([{ id: 'p1', name: 'A' }], { single: true });
  R.act(s, 'p1', { t: 'pick', nation: 'EGY' }); ok(s.phase === 'play', 'pick -> play');
  for (let t = 0; t < 80 && !s.winner; t++) { R.act(s, 'p1', { t: 'end' }); }
  const aliveN = R.IDS.filter(i => s.nations[i].alive).length;
  const bad = R.IDS.filter(i => { const n = s.nations[i]; return [n.gold, n.gdp, n.army, n.pop, n.stab].some(v => !isFinite(v)); });
  ok(bad.length === 0, 'sim' + g + ' no NaN; turn ' + s.turn + ' alive ' + aliveN + ' winner ' + s.winner + ' playerDead ' + s.players[0].dead);
  ok(s.log.length > 0, 'log has events');
}
// human actions
const s = R.create([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], { single: false });
R.act(s, 'a', { t: 'pick', nation: 'EGY' }); R.act(s, 'b', { t: 'pick', nation: 'EGY' }); ok(s.phase === 'pick', 'cannot pick same nation');
R.act(s, 'b', { t: 'pick', nation: 'LBY' }); ok(s.phase === 'play', 'both picked');
const g0 = s.nations.EGY.gold; R.act(s, 'a', { t: 'recruit', k: 10 }); ok(s.nations.EGY.gold < g0 && s.nations.EGY.army === 450, 'recruit');
R.act(s, 'a', { t: 'buy', res: 'oil', q: 5 }); ok(s.nations.EGY.stock.oil > 0, 'buy');
R.act(s, 'a', { t: 'cheat', code: 'FLOOS' }); ok(s.nations.EGY.gold < 1e6, 'cheat disabled in multiplayer');
R.act(s, 'a', { t: 'propose', target: 'SAU', type: 'trade' });
R.act(s, 'a', { t: 'propose', target: 'LBY', type: 'trade' }); ok(s.offers.length === 1, 'offer to human');
R.act(s, 'b', { t: 'respond', id: s.offers[0].id, accept: true }); ok(R.hasTrade(s, 'EGY', 'LBY'), 'trade accepted');
R.act(s, 'a', { t: 'war', target: 'LBY' }); ok(R.atWar(s, 'EGY', 'LBY') && !R.hasTrade(s, 'EGY', 'LBY'), 'war declared');
let conq = false; for (let i = 0; i < 25 && !conq; i++) { R.act(s, 'a', { t: 'recruit', k: 20 }); R.act(s, 'a', { t: 'attack', target: 'LBY', k: s.nations.EGY.army }); conq = !s.nations.LBY.alive; s.nations.EGY.gold += 100; }
ok(conq && s.terr.LBY === 'EGY' && s.players[1].dead, 'conquest + human elimination');
// single cheat
const t = R.create([{ id: 'p', name: 'P' }], { single: true }); R.act(t, 'p', { t: 'pick', nation: 'IRL' });
R.act(t, 'p', { t: 'cheat', code: 'unlimited' }); ok(t.nations.IRL.inf === true, 'cheat unlimited');
const before = t.nations.IRL.gold; R.act(t, 'p', { t: 'recruit', k: 50 }); ok(t.nations.IRL.gold === before, 'free spending when unlimited');
R.act(t, 'p', { t: 'cheat', code: 'FLOOS' }); ok(t.nations.IRL.gold >= 1e6, 'cheat floos');
console.log(fail ? 'FAILED ' + fail : 'ALL PASSED'); process.exit(fail ? 1 : 0);
