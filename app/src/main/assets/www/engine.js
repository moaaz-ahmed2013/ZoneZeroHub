// محرك لعبة "حاكم العالم" - بدون واجهة (يعمل في المتصفح وفي Node للاختبار)
(function (root) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.WORLD_DATA;
  const RES = ['food', 'oil', 'metal'];
  const RES_AR = { food: 'غذاء', oil: 'نفط', metal: 'معادن' };
  const RES_ICON = { food: '🌾', oil: '🛢️', metal: '⛏️' };
  const RES_TAG = { food: 'f', oil: 'o', metal: 'm' };
  const RES_LV = { food: 'farm', oil: 'oil', metal: 'mine' };
  const BASE_PRICE = { food: 1.5, oil: 3, metal: 2.5 };
  const PALETTE = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c'];
  const UPG = {
    ind: { name: 'الصناعة', icon: '🏭', desc: 'تزيد نمو الناتج' },
    farm: { name: 'الزراعة', icon: '🌾', desc: '+25% إنتاج غذاء لكل مستوى' },
    oil: { name: 'النفط', icon: '🛢️', desc: '+25% إنتاج نفط لكل مستوى' },
    mine: { name: 'التعدين', icon: '⛏️', desc: '+25% إنتاج معادن لكل مستوى' },
    infra: { name: 'البنية التحتية', icon: '🏗️', desc: '+10% إيرادات لكل مستوى' }
  };
  const MAX_LV = 6;

  // ---------- الجغرافيا ----------
  const C = {}, IDS = [];
  let TOTAL_AREA = 0;
  D.WORLD_ROWS.forEach(r => {
    const polys = r[7].split('|').map(p => p.trim().split(/\s+/).map(q => { const a = q.split(','); return [+a[0], +a[1]]; }));
    let area = 0, best = null, bestA = -1;
    polys.forEach(p => {
      let a = 0, lat = 0;
      for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; a += p[i][0] * p[j][1] - p[j][0] * p[i][1]; lat += p[i][1]; }
      a = Math.abs(a) / 2 * Math.cos((lat / p.length) * Math.PI / 180);
      area += a; if (a > bestA) { bestA = a; best = p; }
    });
    let cx = 0, cy = 0, A = 0;
    for (let i = 0; i < best.length; i++) {
      const j = (i + 1) % best.length, f = best[i][0] * best[j][1] - best[j][0] * best[i][1];
      A += f; cx += (best[i][0] + best[j][0]) * f; cy += (best[i][1] + best[j][1]) * f;
    }
    if (Math.abs(A) < 1e-9) { cx = best[0][0]; cy = best[0][1]; } else { cx /= 3 * A; cy /= 3 * A; }
    C[r[0]] = { id: r[0], name: r[1], pop: r[2], gdp: r[3], mil: r[4], cap: r[5], tags: r[6], polys, area, c: [cx, cy], nb: [] };
    IDS.push(r[0]); TOTAL_AREA += area;
  });
  function densify(poly) {
    const pts = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(d / 1.2));
      for (let j = 0; j < k; j++) pts.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    return pts;
  }
  const TH = 2.6;
  IDS.forEach(id => { const c = C[id]; c.pts = [].concat(...c.polys.map(densify)); let x0 = 999, x1 = -999, y0 = 999, y1 = -999; c.pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); c.bb = [x0, y0, x1, y1]; });
  function link(a, b) { if (a === b || !C[a] || !C[b]) return; if (!C[a].nb.includes(b)) C[a].nb.push(b); if (!C[b].nb.includes(a)) C[b].nb.push(a); }
  for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
    const a = C[IDS[i]], b = C[IDS[j]];
    if (a.bb[0] - TH > b.bb[2] || b.bb[0] - TH > a.bb[2] || a.bb[1] - TH > b.bb[3] || b.bb[1] - TH > a.bb[3]) continue;
    let hit = false;
    for (let p = 0; p < a.pts.length && !hit; p++) { const pa = a.pts[p]; for (let q = 0; q < b.pts.length; q++) { const dx = pa[0] - b.pts[q][0], dy = pa[1] - b.pts[q][1]; if (dx * dx + dy * dy < TH * TH) { hit = true; break; } } }
    if (hit) link(IDS[i], IDS[j]);
  }
  D.EXTRA_LINKS.forEach(l => link(l[0], l[1]));
  IDS.forEach(id => { C[id].pts = null; });

  // ---------- أدوات ----------
  const rk = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  function rel(s, a, b) { return s.rel[rk(a, b)] || 0; }
  function addRel(s, a, b, d) { const k = rk(a, b); s.rel[k] = clamp((s.rel[k] || 0) + d, -100, 100); }
  const isAlly = (s, a, b) => !!s.nations[a].ally[b];
  const atWar = (s, a, b) => !!s.nations[a].war[b];
  const hasTrade = (s, a, b) => !!s.nations[a].trade[b];
  function lands(s, n) { return IDS.filter(id => s.terr[id] === n); }
  function areaShare(s, n) { let a = 0; lands(s, n).forEach(id => a += C[id].area); return a / TOTAL_AREA; }
  function techOf(n) { const pc = n.gdp / Math.max(0.01, n.pop) * 1000; return 0.8 + 0.4 * Math.min(1, pc / 60000); }
  function scaleOf(n) { return Math.sqrt(n.gdp) / 3; }
  function prod(n, r) { const has = n.tags.includes(RES_TAG[r]); return scaleOf(n) * (has ? 1 : 0.2) * (1 + 0.25 * n.lv[RES_LV[r]]); }
  function cons(n, r) { return r === 'food' ? n.pop * 0.03 : scaleOf(n) * (r === 'oil' ? 0.35 : 0.3); }
  function costPerK(n) { return 0.15 + (n.gdp / Math.max(0.01, n.pop) * 1000) / 150000; }
  function upkeepPerK(n) { return 0.002 + (n.gdp / Math.max(0.01, n.pop) * 1000) * 0.0000004; }
  function upgCost(n, key) { return Math.max(2, Math.round(n.gdp * 0.012 * (1 + n.lv[key] * 0.8))); }
  function tradeIncome(s, n) {
    let t = 0;
    Object.keys(n.trade).forEach(o => { const m = s.nations[o]; if (!m || !m.alive) return; t += Math.min(n.gdp, m.gdp) * 0.006 * (isAlly(s, n.id, o) ? 1.5 : 1); });
    return t;
  }
  function income(s, n) {
    const base = n.gdp * 0.04 * (n.tax / 0.2) * (0.5 + n.stab / 200) * (1 + 0.1 * n.lv.infra);
    const trade = tradeIncome(s, n);
    const upkeep = Math.min(n.army * upkeepPerK(n), base * 0.7);
    return { base, trade, upkeep, net: base + trade - upkeep };
  }
  function log(s, text, who) { s.log.push({ t: s.turn, m: text, w: who || null }); if (s.log.length > 80) s.log.shift(); }
  function toast(s, pid, text) { s.toasts[pid] = { n: ((s.toasts[pid] && s.toasts[pid].n) || 0) + 1, text }; }
  const nm = id => C[id].name;

  // ---------- إنشاء ----------
  function newNation(id) {
    const c = C[id];
    return {
      id, alive: true, human: null, gold: c.gdp * 0.05 + 5, gdp: c.gdp, pop: c.pop, army: c.mil, tax: 0.2, stab: 70,
      lv: { ind: 0, farm: 0, oil: 0, mine: 0, infra: 0 }, tags: c.tags,
      stock: { food: cons({ gdp: c.gdp, pop: c.pop }, 'food') * 3, oil: 0, metal: 0 },
      ally: {}, war: {}, trade: {}, aggr: rnd(0.15, 0.9), inf: false, tradeLimit: 2
    };
  }
  function create(players, opts) {
    opts = opts || {};
    const s = {
      v: 1, turn: 1, phase: 'pick', single: !!opts.single, winner: null,
      players: players.map((p, i) => ({ id: p.id, name: p.name, nation: null, ready: false, color: PALETTE[i % PALETTE.length], dead: false })),
      nations: {}, terr: {}, rel: {}, price: Object.assign({}, BASE_PRICE), offers: [], log: [], toasts: {}, oid: 1
    };
    IDS.forEach(id => { s.nations[id] = newNation(id); s.terr[id] = id; });
    IDS.forEach(id => { const n = s.nations[id]; RES.forEach(r => { n.stock[r] = Math.max(n.stock[r], cons(n, r) * 3); }); });
    for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
      const a = IDS[i], b = IDS[j]; let v = rnd(-8, 8);
      if (C[a].nb.includes(b)) v += rnd(-12, 12);
      const ba = blocOf(a), bb = blocOf(b);
      if (ba && ba === bb) v += 25;
      if ((ba === 'west' && bb === 'east') || (ba === 'east' && bb === 'west')) v -= 25;
      s.rel[rk(a, b)] = clamp(Math.round(v), -100, 100);
    }
    D.START_ALLIES.forEach(([a, b]) => { if (s.nations[a] && s.nations[b]) { s.nations[a].ally[b] = 1; s.nations[b].ally[a] = 1; addRel(s, a, b, 40); } });
    return s;
  }
  function blocOf(id) { for (const k in D.BLOCS) if (D.BLOCS[k].includes(id)) return k; return null; }

  // ---------- الأوامر ----------
  function spend(s, n, amt) {
    if (n.inf) return true;
    if (n.gold < amt) return false;
    n.gold -= amt; return true;
  }
  function myNation(s, pid) { const p = s.players.find(x => x.id === pid); return p && p.nation ? s.nations[p.nation] : null; }
  function declareWar(s, a, b, silent) {
    const A = s.nations[a], B = s.nations[b];
    A.war[b] = s.turn; B.war[a] = s.turn;
    delete A.ally[b]; delete B.ally[a]; delete A.trade[b]; delete B.trade[a];
    addRel(s, a, b, -40);
    if (!silent) log(s, '⚔️ ' + nm(a) + ' تعلن الحرب على ' + nm(b), 'all');
    // الحلفاء ينضمون
    IDS.forEach(o => {
      const O = s.nations[o]; if (!O.alive || o === a || o === b) return;
      if (isAlly(s, o, b) && !isAlly(s, o, a) && !atWar(s, o, a) && (!O.human ? Math.random() < 0.7 : false)) { O.war[a] = s.turn; s.nations[a].war[o] = s.turn; delete O.trade[a]; delete s.nations[a].trade[o]; log(s, '🛡️ ' + nm(o) + ' تنضم لحلفائها ضد ' + nm(a), 'all'); }
      else if (isAlly(s, o, a) && !isAlly(s, o, b) && !atWar(s, o, b) && (!O.human ? Math.random() < 0.5 : false)) { O.war[b] = s.turn; s.nations[b].war[o] = s.turn; delete O.trade[b]; delete s.nations[b].trade[o]; log(s, '🛡️ ' + nm(o) + ' تدعم حليفتها ' + nm(a), 'all'); }
    });
  }
  function makePeace(s, a, b) {
    delete s.nations[a].war[b]; delete s.nations[b].war[a]; addRel(s, a, b, 15);
    log(s, '🕊️ سلام بين ' + nm(a) + ' و ' + nm(b), 'all');
  }
  function adjacent(s, a, b) { return lands(s, a).some(x => C[x].nb.some(y => s.terr[y] === b)); }
  function allySupport(s, side, enemy) {
    let sup = 0;
    Object.keys(s.nations[side].ally).forEach(o => { const O = s.nations[o]; if (O.alive && !atWar(s, o, enemy)) sup += O.army * 0.12 * techOf(O); });
    return sup;
  }
  function battle(s, a, t, troops) {
    const A = s.nations[a], T = s.nations[t];
    troops = Math.min(troops, A.army);
    const pa = (troops * techOf(A) + allySupport(s, a, t)) * rnd(0.85, 1.15) * (0.7 + A.stab / 300);
    const pd = (T.army * techOf(T) * 1.25 + allySupport(s, t, a)) * rnd(0.85, 1.15) * (0.7 + T.stab / 300);
    const lossA = Math.min(troops, pd * 0.55 / techOf(A)), lossD = Math.min(T.army, pa * 0.55 / techOf(T));
    A.army = Math.max(0, A.army - lossA); T.army = Math.max(0, T.army - lossD);
    T.gdp *= 0.985; A.stab = clamp(A.stab + (pa > pd ? 1 : -1), 0, 100); T.stab = clamp(T.stab + (pa > pd ? -2 : 1), 0, 100);
    const won = pa > pd;
    log(s, (won ? '💥 ' : '🛡️ ') + nm(a) + ' هاجمت ' + nm(t) + ' بـ ' + Math.round(troops) + ' ألف: ' + (won ? 'انتصار' : 'صدّ الهجوم') + ' (خسائر ' + Math.round(lossA) + ' / ' + Math.round(lossD) + ' ألف)', 'all');
    let conquered = false;
    if (won && T.army < Math.max(0.5, T.pop * 0.02)) { conquer(s, a, t); conquered = true; }
    return { won, lossA, lossD, conquered };
  }
  function conquer(s, a, t) {
    const A = s.nations[a], T = s.nations[t];
    IDS.forEach(id => { if (s.terr[id] === t) s.terr[id] = a; });
    A.gold += T.gold * 0.5; A.gdp += T.gdp * 0.6; A.pop += T.pop * 0.9; A.army += T.army * 0.5 + 1;
    RES.forEach(r => { A.stock[r] += T.stock[r] * 0.5; });
    for (const ch of T.tags) if (!A.tags.includes(ch)) A.tags += ch;
    A.stab = clamp(A.stab - 6, 0, 100);
    T.alive = false; T.army = 0;
    Object.keys(T.war).forEach(o => { delete s.nations[o].war[t]; });
    Object.keys(T.ally).forEach(o => { delete s.nations[o].ally[t]; });
    Object.keys(T.trade).forEach(o => { delete s.nations[o].trade[t]; });
    T.war = {}; T.ally = {}; T.trade = {};
    s.offers = s.offers.filter(o => o.from !== t && o.to !== t);
    log(s, '🏴 ' + nm(a) + ' تضم ' + nm(t) + ' بالكامل!', 'all');
    const hp = s.players.find(p => p.nation === t); if (hp) { hp.dead = true; log(s, '💀 ' + hp.name + ' خسر دولته', 'all'); }
    checkWin(s);
  }
  function checkWin(s) {
    if (s.winner) return;
    const humans = s.players.filter(p => p.nation);
    for (const p of humans) { if (!p.dead && areaShare(s, p.nation) >= 0.5) { s.winner = p.id; log(s, '🏆 ' + p.name + ' يسيطر على نصف العالم ويفوز!', 'all'); return; } }
    const alive = humans.filter(p => !p.dead);
    if (humans.length > 1 && alive.length === 1) { s.winner = alive[0].id; log(s, '🏆 ' + alive[0].name + ' آخر الحكام الباقين ويفوز!', 'all'); }
    if (humans.length >= 1 && alive.length === 0) { s.winner = '-'; }
  }
  function aiAccept(s, from, to, type) {
    const r = rel(s, from, to), T = s.nations[to];
    if (atWar(s, from, to) && type !== 'peace') return false;
    if (type === 'trade') return r > -15 && Math.random() < 0.9;
    if (type === 'ally') {
      const common = Object.keys(s.nations[from].war).some(x => T.war[x]);
      return r >= 25 && (common || r >= 45) && Math.random() < 0.85;
    }
    if (type === 'peace') {
      const age = s.turn - (T.war[from] || s.turn), my = s.nations[from];
      return age >= 2 && (T.army < my.army * 1.2 || r > -50) && Math.random() < 0.8;
    }
    return false;
  }
  function propose(s, from, to, type) {
    const F = s.nations[from], T = s.nations[to];
    if (!T.alive) return 'الدولة لم تعد موجودة';
    if (type === 'ally') { if (isAlly(s, from, to)) return 'متحالفان بالفعل'; if (atWar(s, from, to)) return 'أنتما في حرب'; }
    if (type === 'trade') {
      if (hasTrade(s, from, to)) return 'يوجد اتفاق تجارة'; if (atWar(s, from, to)) return 'أنتما في حرب';
      const cnt = o => Object.keys(o.trade).length;
      if (cnt(F) >= F.tradeLimit + F.lv.infra) return 'وصلت للحد الأقصى من اتفاقيات التجارة (طوّر البنية التحتية)';
      if (cnt(T) >= T.tradeLimit + T.lv.infra) return 'الطرف الآخر وصل للحد الأقصى';
    }
    if (type === 'peace' && !atWar(s, from, to)) return 'لا توجد حرب';
    if (T.human) {
      if (s.offers.some(o => o.from === from && o.to === to && o.type === type)) return 'العرض مرسل بالفعل';
      s.offers.push({ id: s.oid++, from, to, type, t: s.turn });
      toast(s, T.human, 'وصلك عرض من ' + nm(from));
      return 'تم إرسال العرض';
    }
    if (aiAccept(s, from, to, type)) { applyDeal(s, from, to, type); return 'تم القبول ✅'; }
    addRel(s, from, to, -1);
    return 'رفضت ' + nm(to) + ' العرض ❌';
  }
  function applyDeal(s, a, b, type) {
    if (type === 'ally') { s.nations[a].ally[b] = 1; s.nations[b].ally[a] = 1; addRel(s, a, b, 10); log(s, '🤝 تحالف جديد: ' + nm(a) + ' و ' + nm(b), 'all'); }
    if (type === 'trade') { s.nations[a].trade[b] = 1; s.nations[b].trade[a] = 1; addRel(s, a, b, 5); log(s, '📦 اتفاق تجارة: ' + nm(a) + ' و ' + nm(b), null); }
    if (type === 'peace') makePeace(s, a, b);
  }

  // act: الأمر الوحيد الذي يغيّر الحالة من اللاعب
  function act(s, pid, a) {
    if (s.winner && a.t !== 'noop') return false;
    const p = s.players.find(x => x.id === pid); if (!p) return false;
    if (a.t === 'pick') {
      if (s.phase !== 'pick' || p.nation) return false;
      if (!s.nations[a.nation] || s.players.some(x => x.nation === a.nation)) { toast(s, pid, 'هذه الدولة مأخوذة'); return true; }
      p.nation = a.nation; s.nations[a.nation].human = pid;
      if (s.single) s.nations[a.nation].gold *= 1;
      if (s.players.every(x => x.nation)) { s.phase = 'play'; log(s, '🌍 بدأت اللعبة!', 'all'); }
      return true;
    }
    if (s.phase !== 'play') return false;
    if (p.dead) return false;
    const n = myNation(s, pid); if (!n || !n.alive) return false;
    const T = a.target ? s.nations[a.target] : null;
    switch (a.t) {
      case 'cheat': {
        if (!s.single) return false;
        const code = String(a.code || '').trim().toUpperCase();
        if (code === 'FLOOS') { n.gold += 1000000; toast(s, pid, '💰 تمت إضافة مليون مليار!'); return true; }
        if (code === 'UNLIMITED') { n.inf = !n.inf; toast(s, pid, n.inf ? '♾️ فلوس لا نهائية: مفعّلة' : 'فلوس لا نهائية: متوقفة'); return true; }
        toast(s, pid, 'كود غير صحيح'); return true;
      }
      case 'tax': n.tax = clamp(+a.v || 0.2, 0.05, 0.4); return true;
      case 'recruit': {
        const k = Math.max(1, Math.round(+a.k || 0)); if (n.army + k > n.pop * 20) { toast(s, pid, 'تجاوزت الحد الأقصى للجيش بالنسبة للسكان'); return true; }
        const cost = k * costPerK(n); if (!spend(s, n, cost)) { toast(s, pid, 'الخزينة لا تكفي'); return true; }
        n.army += k; return true;
      }
      case 'disband': { const k = Math.min(n.army - 0.5, Math.max(1, +a.k || 0)); if (k > 0) { n.army -= k; n.stab = clamp(n.stab + 0.5, 0, 100); } return true; }
      case 'upgrade': {
        if (!UPG[a.key]) return false; if (n.lv[a.key] >= MAX_LV) { toast(s, pid, 'وصلت لأقصى مستوى'); return true; }
        const cost = upgCost(n, a.key); if (!spend(s, n, cost)) { toast(s, pid, 'الخزينة لا تكفي'); return true; }
        n.lv[a.key]++; return true;
      }
      case 'buy': case 'sell': {
        if (!RES.includes(a.res)) return false; const q = Math.max(0, +a.q || 0); if (!q) return true;
        if (a.t === 'buy') { const cost = q * s.price[a.res] * 1.1; if (!spend(s, n, cost)) { toast(s, pid, 'الخزينة لا تكفي'); return true; } n.stock[a.res] += q; }
        else { if (n.stock[a.res] < q) { toast(s, pid, 'مخزونك لا يكفي'); return true; } n.stock[a.res] -= q; n.gold += q * s.price[a.res] * 0.9; }
        return true;
      }
      case 'propose': { if (!T || a.target === n.id) return false; toast(s, pid, propose(s, n.id, a.target, a.type)); return true; }
      case 'breakally': { if (!T || !isAlly(s, n.id, a.target)) return false; delete n.ally[a.target]; delete T.ally[n.id]; addRel(s, n.id, a.target, -25); log(s, '💔 ' + nm(n.id) + ' تلغي تحالفها مع ' + nm(a.target), 'all'); return true; }
      case 'breaktrade': { if (!T) return false; delete n.trade[a.target]; delete T.trade[n.id]; return true; }
      case 'war': {
        if (!T || !T.alive || a.target === n.id) return false; if (atWar(s, n.id, a.target)) return false;
        if (isAlly(s, n.id, a.target)) { toast(s, pid, 'ألغِ التحالف أولاً'); return true; }
        declareWar(s, n.id, a.target); return true;
      }
      case 'attack': {
        if (!T || !T.alive) return false; if (!atWar(s, n.id, a.target)) { toast(s, pid, 'يجب إعلان الحرب أولاً'); return true; }
        if (!adjacent(s, n.id, a.target)) { toast(s, pid, 'الهدف بعيد: لا توجد حدود مشتركة'); return true; }
        const k = Math.min(n.army, Math.max(1, +a.k || 0)); if (n.army < 1) { toast(s, pid, 'لا يوجد جيش'); return true; }
        const r = battle(s, n.id, a.target, k);
        toast(s, pid, r.conquered ? '🏴 تم ضم ' + nm(a.target) + '!' : r.won ? '✅ انتصرت في المعركة' : '❌ فشل الهجوم');
        return true;
      }
      case 'gift': { if (!T) return false; const g = Math.max(0, +a.v || 0); if (!g || !spend(s, n, g)) { toast(s, pid, 'الخزينة لا تكفي'); return true; } T.gold += g; addRel(s, n.id, a.target, clamp(g / Math.max(5, T.gdp * 0.002), 1, 30)); toast(s, pid, 'تم إرسال الهدية 🎁'); return true; }
      case 'respond': {
        const i = s.offers.findIndex(o => o.id === a.id && o.to === n.id); if (i < 0) return true; const o = s.offers[i]; s.offers.splice(i, 1);
        if (a.accept) { if (!s.nations[o.from].alive) return true; applyDeal(s, o.from, o.to, o.type); toast(s, s.nations[o.from].human || '', 'قبلت ' + nm(o.to) + ' عرضك'); } else { addRel(s, o.from, o.to, -2); if (s.nations[o.from].human) toast(s, s.nations[o.from].human, 'رفضت ' + nm(o.to) + ' عرضك'); }
        return true;
      }
      case 'end': { p.ready = true; maybeAdvance(s); return true; }
      case 'force': { s.players.forEach(x => { if (!x.dead) x.ready = true; }); maybeAdvance(s); return true; }
    }
    return false;
  }
  function maybeAdvance(s) { if (s.phase === 'play' && !s.winner && s.players.filter(p => !p.dead).every(p => p.ready)) nextTurn(s); }

  // ---------- الدور ----------
  const EVENTS = [
    s => { s.price.oil *= 1.5; log(s, '📈 أزمة نفط عالمية: ارتفع سعر النفط', 'all'); },
    s => { s.price.oil *= 0.65; log(s, '📉 وفرة في النفط: انخفض سعره', 'all'); },
    s => { s.price.food *= 1.5; log(s, '🌪️ موجة جفاف: ارتفع سعر الغذاء', 'all'); },
    s => { s.price.metal *= 1.4; log(s, '🏗️ طفرة بناء: ارتفع سعر المعادن', 'all'); },
    s => { const n = s.nations[pick(IDS.filter(i => s.nations[i].alive))]; n.gdp *= 1.06; log(s, '🚀 طفرة اقتصادية في ' + nm(n.id), 'all'); },
    s => { const n = s.nations[pick(IDS.filter(i => s.nations[i].alive))]; n.gdp *= 0.94; n.stab = clamp(n.stab - 8, 0, 100); log(s, '🌊 كارثة طبيعية ضربت ' + nm(n.id), 'all'); }
  ];
  function nextTurn(s) {
    if (Math.random() < 0.3) pick(EVENTS)(s);
    RES.forEach(r => { s.price[r] = clamp(s.price[r] * rnd(0.94, 1.06) + (BASE_PRICE[r] - s.price[r]) * 0.08, BASE_PRICE[r] * 0.4, BASE_PRICE[r] * 3); });
    const alive = IDS.filter(id => s.nations[id].alive);
    alive.forEach(id => econ(s, s.nations[id]));
    // الذكاء الاصطناعي
    alive.slice().sort(() => Math.random() - 0.5).forEach(id => { const n = s.nations[id]; if (n.alive && !n.human) aiTurn(s, n); });
    s.offers = s.offers.filter(o => s.turn - o.t < 5 && s.nations[o.from].alive && s.nations[o.to].alive);
    s.turn++;
    s.players.forEach(p => { p.ready = false; });
    checkWin(s);
  }
  function econ(s, n) {
    const inc = income(s, n);
    if (!n.inf) n.gold += inc.net;
    const wars = Object.keys(n.war).length;
    let shortage = false;
    RES.forEach(r => {
      n.stock[r] += prod(n, r) - cons(n, r);
      if (n.stock[r] < 0) {
        const need = -n.stock[r], cost = need * s.price[r] * 1.2;
        if (n.inf || n.gold >= cost) { if (!n.inf) n.gold -= cost; n.stock[r] = 0; } else { shortage = true; n.stock[r] = 0; }
      }
    });
    if (n.gold < 0) { n.army *= 0.93; n.stab = clamp(n.stab - 4, 0, 100); n.gold = 0; }
    const target = 70 - Math.max(0, n.tax - 0.2) * 150 + Math.max(0, 0.2 - n.tax) * 60 - wars * 3 - (shortage ? 12 : 0);
    n.stab = clamp(n.stab + (target - n.stab) * 0.15, 0, 100);
    const g = 0.004 + 0.004 * n.lv.ind + (n.stab - 50) / 10000 - wars * 0.003 - (shortage ? 0.02 : 0);
    n.gdp *= 1 + g; n.pop *= 1.001;
    if (n.army > n.pop * 20) n.army = n.pop * 20;
    if (n.stab < 20 && Math.random() < 0.25) { n.gdp *= 0.92; n.army *= 0.9; if (n.human) toast(s, n.human, '⚠️ اضطرابات وثورة بسبب انخفاض الاستقرار!'); log(s, '🔥 اضطرابات في ' + nm(n.id), 'all'); }
    if (n.inf) n.gold = 1e12;
  }
  function aiTurn(s, n) {
    const id = n.id, wars = Object.keys(n.war).filter(x => s.nations[x].alive);
    const myLands = lands(s, id);
    // تجنيد واستثمار
    let budget = n.gold * (wars.length ? 0.45 : 0.15);
    if (wars.length || n.aggr > 0.55) { const k = Math.min(budget * 0.7 / costPerK(n), Math.max(0, n.pop * 20 - n.army), n.army * 0.25 + 1); if (k > 0.5) { n.army += k; n.gold -= k * costPerK(n); budget -= k * costPerK(n); } }
    if (budget > 0 && Math.random() < 0.5) {
      const key = pick(['ind', 'ind', 'infra', 'farm', 'oil', 'mine']); const c = upgCost(n, key);
      if (n.lv[key] < 4 && n.gold > c * 3) { n.gold -= c; n.lv[key]++; }
    }
    n.tax = clamp(n.stab < 45 ? n.tax - 0.02 : n.stab > 75 ? n.tax + 0.01 : n.tax, 0.1, 0.3);
    // السوق: بيع الفائض الكبير
    RES.forEach(r => { const surplus = n.stock[r] - cons(n, r) * 8; if (surplus > 0) { n.stock[r] -= surplus * 0.5; n.gold += surplus * 0.5 * s.price[r] * 0.9; } });
    // الدبلوماسية
    if (Math.random() < 0.25) {
      const cand = IDS.filter(o => o !== id && s.nations[o].alive);
      const o = pick(cand);
      if (!atWar(s, id, o)) {
        const O = s.nations[o];
        if (Math.random() < 0.5 && !hasTrade(s, id, o) && Object.keys(n.trade).length < n.tradeLimit + n.lv.infra && Object.keys(O.trade).length < O.tradeLimit + O.lv.infra) {
          if (O.human) { if (rel(s, id, o) > 10 && !s.offers.some(x => x.from === id && x.to === o)) { s.offers.push({ id: s.oid++, from: id, to: o, type: 'trade', t: s.turn }); toast(s, O.human, 'عرض تجارة من ' + nm(id)); } }
          else if (aiAccept(s, id, o, 'trade')) applyDeal(s, id, o, 'trade');
        } else if (!isAlly(s, id, o) && Object.keys(n.ally).length < 4) {
          if (O.human) { if (rel(s, id, o) > 30 && Math.random() < 0.3 && !s.offers.some(x => x.from === id && x.to === o)) { s.offers.push({ id: s.oid++, from: id, to: o, type: 'ally', t: s.turn }); toast(s, O.human, 'عرض تحالف من ' + nm(id)); } }
          else if (aiAccept(s, id, o, 'ally')) applyDeal(s, id, o, 'ally');
        }
      }
    }
    // السلام
    wars.forEach(w => {
      const W = s.nations[w], age = s.turn - n.war[w];
      if (age >= 4 && (n.army < W.army * 0.7 || Math.random() < 0.12)) {
        if (W.human) { if (!s.offers.some(x => x.from === id && x.to === w && x.type === 'peace')) { s.offers.push({ id: s.oid++, from: id, to: w, type: 'peace', t: s.turn }); toast(s, W.human, '🕊️ ' + nm(id) + ' تعرض السلام'); } }
        else if (aiAccept(s, id, w, 'peace')) makePeace(s, id, w);
      }
    });
    // إعلان حرب
    if (wars.length < 2 && s.turn > 3 && Math.random() < 0.05 * n.aggr) {
      const targets = [];
      myLands.forEach(l => C[l].nb.forEach(x => { const t = s.terr[x]; if (t !== id && !targets.includes(t)) targets.push(t); }));
      const ok = targets.filter(t => { const T = s.nations[t]; return T.alive && !isAlly(s, id, t) && !atWar(s, id, t) && rel(s, id, t) < 25 && T.army * techOf(T) * 1.4 < n.army * techOf(n); });
      if (ok.length) { ok.sort((a, b) => s.nations[a].army - s.nations[b].army); declareWar(s, id, ok[0]); }
    }
    // الهجوم
    let attacks = 0;
    Object.keys(n.war).forEach(w => {
      const W = s.nations[w]; if (!W || !W.alive || !n.alive || attacks >= 2) return;
      if (!adjacent(s, id, w)) return;
      const pa = n.army * techOf(n) * 0.7, pd = W.army * techOf(W) * 1.25;
      if (pa > pd * 0.9 && n.army > 2) { attacks++; battle(s, id, w, n.army * 0.7); }
    });
  }

  // ---------- واجهة عامة ----------
  const API = {
    C, IDS, RES, RES_AR, RES_ICON, UPG, MAX_LV, TOTAL_AREA, PALETTE,
    create, act, nextTurn, rel, isAlly, atWar, hasTrade, lands, areaShare, income, prod, cons, costPerK, upkeepPerK, upgCost, techOf, adjacent,
    rulerColor: (s, cid) => { const rid = s.terr[cid]; const p = s.players.find(x => x.nation === rid); if (p) return p.color; let h = 0; for (const ch of rid) h = (h * 31 + ch.charCodeAt(0)) % 360; return 'hsl(' + h + ',32%,46%)'; },
    myNation
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Ruler = API;
})(typeof window !== 'undefined' ? window : globalThis);
