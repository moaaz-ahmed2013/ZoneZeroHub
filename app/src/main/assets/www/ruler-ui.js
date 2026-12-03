// واجهة لعبة حاكم العالم (خريطة + لوحات). تعمل لسنجل بلاير ولمالتي بلاير.
const RulerUI = (function () {
  const R = Ruler;
  const C = R.C;
  const nm = id => C[id].name;
  const money = b => { if (!isFinite(b) || b > 1e11) return '♾️'; if (b >= 1000) return (b / 1000).toFixed(b >= 10000 ? 0 : 1) + ' ترليون'; return (b < 10 ? Math.round(b * 10) / 10 : Math.round(b)) + ' مليار'; };
  const armyF = k => k >= 1000 ? (k / 1000).toFixed(2) + ' مليون' : Math.round(k) + ' ألف';
  const popF = m => m >= 1000 ? (m / 1000).toFixed(2) + ' مليار' : m >= 1 ? Math.round(m) + ' مليون' : Math.round(m * 1000) + ' ألف';
  const bar = (v, col) => '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, v)) + '%;background:' + col + '"></i></div>';
  const relBar = r => '<div class="relbar"><i style="left:' + ((r + 100) / 2) + '%"></i></div>';
  const relTxt = r => r > 50 ? 'ممتازة' : r > 20 ? 'جيدة' : r > -20 ? 'محايدة' : r > -50 ? 'سيئة' : 'عدائية';

  function polyPath(c) { return c.polys.map(p => 'M' + p.map(q => q[0] + ',' + (-q[1])).join('L') + 'Z').join(''); }

  function build(root, ctx) {
    root.innerHTML = '<div class="r-wrap"><div class="r-top"></div><div class="r-mapbox"><svg class="r-svg" xmlns="http://www.w3.org/2000/svg"><rect x="-400" y="-200" width="800" height="400" class="sea"/><g class="land"></g><g class="lbl"></g></svg>' +
      '<div class="r-zoom"><button data-z="in">＋</button><button data-z="out">−</button><button data-z="me">🎯</button></div><div class="r-banner"></div></div>' +
      '<div class="r-sheet" hidden></div><div class="r-bar"></div><div class="r-toast"></div><div class="r-modal" hidden></div></div>';
    const ui = { root, ctx, s: null, panel: null, sel: null, view: { x: -180, y: -90, w: 360, h: 150 }, paths: {}, texts: {}, lastToast: 0, goldTaps: [], lastSig: '' };
    ui.svg = root.querySelector('.r-svg'); ui.land = root.querySelector('.land'); ui.lbl = root.querySelector('.lbl');
    ui.top = root.querySelector('.r-top'); ui.bar = root.querySelector('.r-bar'); ui.sheet = root.querySelector('.r-sheet'); ui.toastEl = root.querySelector('.r-toast');
    ui.banner = root.querySelector('.r-banner'); ui.modal = root.querySelector('.r-modal'); ui.box = root.querySelector('.r-mapbox');
    R.IDS.forEach(id => {
      const c = C[id];
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', polyPath(c)); p.setAttribute('data-id', id); p.setAttribute('class', 'cty'); ui.land.appendChild(p); ui.paths[id] = p;
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.textContent = c.name; t.setAttribute('x', c.c[0]); t.setAttribute('y', -c.c[1]);
      const fs = Math.max(0.9, Math.min(4.5, Math.sqrt(c.area) * 0.1)); t.setAttribute('font-size', fs); t._fs = fs; ui.lbl.appendChild(t); ui.texts[id] = t;
    });
    setupView(ui); setupClicks(ui);
    return ui;
  }

  function fit(ui) {
    const r = ui.box.getBoundingClientRect(); const ar = r.height / Math.max(1, r.width); ui.view.h = ui.view.w * ar; applyView(ui);
  }
  function applyView(ui) {
    const v = ui.view; ui.svg.setAttribute('viewBox', v.x + ' ' + v.y + ' ' + v.w + ' ' + v.h);
    const px = ui.box.getBoundingClientRect().width / v.w;
    ui.lbl.setAttribute('class', 'lbl'); R.IDS.forEach(id => { const t = ui.texts[id]; t.style.display = (t._fs * px >= 7) ? '' : 'none'; });
  }
  function zoomAt(ui, f, cx, cy) {
    const v = ui.view, r = ui.box.getBoundingClientRect();
    const mx = v.x + (cx - r.left) / r.width * v.w, my = v.y + (cy - r.top) / r.height * v.h;
    const nw = Math.max(16, Math.min(380, v.w * f)); const k = nw / v.w; v.w = nw; v.h = v.h * k; v.x = mx - (mx - v.x) * k; v.y = my - (my - v.y) * k; applyView(ui);
  }
  function focus(ui, id, w) { const c = C[id]; const v = ui.view; v.w = w || 60; const r = ui.box.getBoundingClientRect(); v.h = v.w * r.height / Math.max(1, r.width); v.x = c.c[0] - v.w / 2; v.y = -c.c[1] - v.h / 2; applyView(ui); }
  function setupView(ui) {
    const svg = ui.svg, ptrs = new Map(); let moved = 0, sd = 0, sw = 0;
    svg.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; sd = Math.hypot(a.x - b.x, a.y - b.y); sw = ui.view.w; moved = 99; } });
    svg.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      const r = ui.box.getBoundingClientRect();
      if (ptrs.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { ui.view.x -= dx * ui.view.w / r.width; ui.view.y -= dy * ui.view.h / r.height; applyView(ui); } }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (sd > 0) { const want = sw * sd / Math.max(1, d); zoomAt(ui, want / ui.view.w, (a.x + b.x) / 2, (a.y + b.y) / 2); } }
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
      if (ptrs.size === 0 && moved <= 8 && e.type === 'pointerup') { const t = document.elementFromPoint(e.clientX, e.clientY); const p = t && t.closest && t.closest('path.cty'); if (p) openCountry(ui, p.dataset.id); }
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', e => { e.preventDefault(); zoomAt(ui, e.deltaY > 0 ? 1.15 : 0.87, e.clientX, e.clientY); }, { passive: false });
    ui.root.querySelector('.r-zoom').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const r = ui.box.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (b.dataset.z === 'in') zoomAt(ui, 0.7, cx, cy); else if (b.dataset.z === 'out') zoomAt(ui, 1.4, cx, cy); else { const n = me(ui); if (n) focus(ui, n.id, 70); else { ui.view = { x: -180, y: -90, w: 360, h: 150 }; fit(ui); } }
    });
    window.addEventListener('resize', () => fit(ui));
  }
  function me(ui) { const s = ui.s; const p = s.players.find(x => x.id === ui.ctx.me); return p && p.nation ? s.nations[p.nation] : null; }
  function myPlayer(ui) { return ui.s.players.find(x => x.id === ui.ctx.me); }
  function openCountry(ui, id) { ui.sel = id; ui.panel = 'country'; update(ui, true); }

  function showModal(ui, html, onOk, okText) {
    ui.modal.hidden = false; ui.modal.innerHTML = '<div class="mbox">' + html + '<div class="mrow"><button class="btn" data-m="no">إلغاء</button><button class="btn warn" data-m="ok">' + (okText || 'تأكيد') + '</button></div></div>';
    ui.modal.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const inp = ui.modal.querySelector('input'); const val = inp ? inp.value : null; ui.modal.hidden = true; ui.modal.innerHTML = ''; if (b.dataset.m === 'ok' && onOk) onOk(val); };
  }

  function setupClicks(ui) {
    const send = a => ui.ctx.send(a);
    const handle = e => {
      const t = e.target.closest('[data-a]'); if (!t) return; const d = t.dataset, s = ui.s, n = me(ui);
      switch (d.a) {
        case 'tab': ui.panel = ui.panel === d.v ? null : d.v; update(ui, true); break;
        case 'close': ui.panel = null; ui.sel = null; update(ui, true); break;
        case 'open': openCountry(ui, d.id); focus(ui, d.id, ui.view.w > 90 ? 60 : ui.view.w); break;
        case 'pick': send({ t: 'pick', nation: d.id }); ui.panel = null; break;
        case 'recruit': { const k = Math.max(1, Math.round(n.army * (+d.p) / 100)); send({ t: 'recruit', k }); break; }
        case 'disband': send({ t: 'disband', k: Math.max(1, Math.round(n.army * 0.1)) }); break;
        case 'upg': send({ t: 'upgrade', key: d.key }); break;
        case 'buy': case 'sell': send({ t: d.a, res: d.res, q: +d.q }); break;
        case 'prop': send({ t: 'propose', target: d.id, type: d.type }); break;
        case 'breakally': showModal(ui, '<p>إلغاء التحالف مع ' + nm(d.id) + '؟ ستتأثر علاقتكما.</p>', () => send({ t: 'breakally', target: d.id })); break;
        case 'breaktrade': send({ t: 'breaktrade', target: d.id }); break;
        case 'war': showModal(ui, '<p>⚔️ إعلان الحرب على <b>' + nm(d.id) + '</b>؟ ستنضم حلفاؤهم ضدك.</p>', () => send({ t: 'war', target: d.id }), 'أعلن الحرب'); break;
        case 'attack': { const r = ui.sheet.querySelector('#atk'); const k = Math.max(1, n.army * (+(r ? r.value : 50)) / 100); send({ t: 'attack', target: d.id, k }); break; }
        case 'gift': send({ t: 'gift', target: d.id, v: +d.v }); break;
        case 'respond': send({ t: 'respond', id: +d.id, accept: d.yes === '1' }); break;
        case 'end': send({ t: 'end' }); break;
        case 'force': send({ t: 'force' }); break;
        case 'exit': ui.ctx.exit(); break;
        case 'goldtap': { const now = Date.now(); ui.goldTaps = ui.goldTaps.filter(x => now - x < 4000); ui.goldTaps.push(now); if (ui.goldTaps.length >= 7 && s.single) { ui.goldTaps = []; showModal(ui, '<p>🔐 أدخل الكود السري</p><input class="inp" dir="ltr" autocomplete="off" placeholder="CODE">', v => send({ t: 'cheat', code: v }), 'تفعيل'); } break; }
      }
    };
    ui.root.addEventListener('click', handle);
    ui.root.addEventListener('input', e => { if (e.target.id === 'tax') { const l = ui.sheet.querySelector('#taxv'); if (l) l.textContent = Math.round(e.target.value * 100) + '%'; } if (e.target.id === 'atk') { const l = ui.sheet.querySelector('#atkv'); const n = me(ui); if (l && n) l.textContent = armyF(n.army * e.target.value / 100); } });
    ui.root.addEventListener('change', e => { if (e.target.id === 'tax') ui.ctx.send({ t: 'tax', v: +e.target.value }); });
  }

  // ---------- اللوحات ----------
  function panelNation(ui, n) {
    const s = ui.s, inc = R.income(s, n);
    let h = '<h3>🏛️ ' + nm(n.id) + '</h3><div class="grid2"><div>الناتج<b>' + money(n.gdp) + '</b></div><div>السكان<b>' + popF(n.pop) + '</b></div><div>الجيش<b>' + armyF(n.army) + '</b></div><div>الأراضي<b>' + R.lands(s, n.id).length + ' دولة · ' + Math.round(R.areaShare(s, n.id) * 100) + '%</b></div></div>';
    h += '<div class="row">الاستقرار ' + Math.round(n.stab) + '%' + bar(n.stab, n.stab > 50 ? '#3cb44b' : n.stab > 30 ? '#f5a623' : '#e6194b') + '</div>';
    h += '<div class="box"><div class="kv"><span>إيراد الضرائب</span><b>+' + money(inc.base) + '</b></div><div class="kv"><span>إيراد التجارة</span><b>+' + money(inc.trade) + '</b></div><div class="kv"><span>نفقات الجيش</span><b>−' + money(inc.upkeep) + '</b></div><div class="kv tot"><span>الصافي كل دور</span><b>' + (inc.net >= 0 ? '+' : '−') + money(Math.abs(inc.net)) + '</b></div></div>';
    h += '<div class="row">💸 الضريبة: <b id="taxv">' + Math.round(n.tax * 100) + '%</b><input id="tax" type="range" min="0.05" max="0.4" step="0.01" value="' + n.tax + '"><small>ضريبة عالية = دخل أكبر لكن استقرار أقل</small></div>';
    h += '<h4>🪖 الجيش</h4><div class="btns">';
    [5, 10, 25].forEach(p => { const k = Math.max(1, Math.round(n.army * p / 100)); h += '<button class="btn sm" data-a="recruit" data-p="' + p + '">+' + armyF(k) + '<small>' + (n.inf ? 'مجاناً' : money(k * R.costPerK(n))) + '</small></button>'; });
    h += '<button class="btn sm ghost" data-a="disband">تسريح 10%</button></div>';
    h += '<h4>🏗️ التطوير</h4>';
    Object.keys(R.UPG).forEach(k => {
      const u = R.UPG[k], lv = n.lv[k], cost = R.upgCost(n, k);
      h += '<div class="upg"><div class="uh">' + u.icon + ' <b>' + u.name + '</b> <span class="pips2">' + '●'.repeat(lv) + '○'.repeat(R.MAX_LV - lv) + '</span></div><small>' + u.desc + '</small>' +
        '<button class="btn sm" data-a="upg" data-key="' + k + '"' + (lv >= R.MAX_LV ? ' disabled' : '') + '>' + (lv >= R.MAX_LV ? 'أقصى مستوى' : 'ترقية · ' + (n.inf ? 'مجاناً' : money(cost))) + '</button></div>';
    });
    return h;
  }
  function panelMarket(ui, n) {
    const s = ui.s; let h = '<h3>🛒 السوق العالمي</h3><small>الأسعار تتغير كل دور وتتأثر بالأحداث. الشراء أغلى 10% والبيع أرخص 10%. عند نقص مورد يتم استيراده تلقائياً من خزينتك.</small>';
    const step = Math.max(1, Math.round(Math.sqrt(n.gdp) / 6));
    R.RES.forEach(r => {
      const base = { food: 1.5, oil: 3, metal: 2.5 }[r], pr = s.price[r], tr = pr > base * 1.05 ? '📈' : pr < base * 0.95 ? '📉' : '➖';
      const net = R.prod(n, r) - R.cons(n, r);
      h += '<div class="mk"><div class="mh">' + R.RES_ICON[r] + ' <b>' + R.RES_AR[r] + '</b> ' + tr + ' <span class="price">' + pr.toFixed(2) + ' / وحدة</span></div>' +
        '<div class="kv"><span>مخزونك</span><b>' + Math.round(n.stock[r]) + '</b></div><div class="kv"><span>صافي الإنتاج/دور</span><b class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + net.toFixed(1) + '</b></div>' +
        '<div class="btns">' + [1, 5, 20].map(m => '<button class="btn sm" data-a="buy" data-res="' + r + '" data-q="' + step * m + '">شراء ' + step * m + '</button>').join('') + '</div>' +
        '<div class="btns">' + [1, 5, 20].map(m => '<button class="btn sm ghost" data-a="sell" data-res="' + r + '" data-q="' + step * m + '">بيع ' + step * m + '</button>').join('') + '</div></div>';
    });
    return h;
  }
  function panelDipl(ui, n) {
    const s = ui.s; let h = '<h3>🤝 الدبلوماسية</h3>';
    const offers = s.offers.filter(o => o.to === n.id);
    if (offers.length) { h += '<h4>📨 عروض واردة</h4>'; offers.forEach(o => { h += '<div class="offer"><span>' + nm(o.from) + ' تعرض ' + ({ ally: 'تحالفاً 🤝', trade: 'اتفاق تجارة 📦', peace: 'سلاماً 🕊️' })[o.type] + '</span><span><button class="btn sm" data-a="respond" data-id="' + o.id + '" data-yes="1">قبول</button> <button class="btn sm ghost" data-a="respond" data-id="' + o.id + '" data-yes="0">رفض</button></span></div>'; }); }
    const list = (title, arr, icon) => arr.length ? '<h4>' + title + '</h4><div class="chips">' + arr.map(id => '<button class="chip" data-a="open" data-id="' + id + '">' + icon + ' ' + nm(id) + '</button>').join('') + '</div>' : '';
    h += list('الحلفاء', Object.keys(n.ally), '🤝') + list('الحروب', Object.keys(n.war), '⚔️') + list('شركاء التجارة', Object.keys(n.trade), '📦');
    h += '<h4>🌍 أكبر الدول</h4>';
    R.IDS.filter(id => s.nations[id].alive && id !== n.id).sort((a, b) => s.nations[b].gdp - s.nations[a].gdp).slice(0, 25).forEach(id => {
      const r = R.rel(s, n.id, id); h += '<button class="line" data-a="open" data-id="' + id + '"><span>' + nm(id) + (s.nations[id].human ? ' 👤' : '') + '</span>' + relBar(r) + '<small>' + relTxt(r) + '</small></button>';
    });
    return h + '<small>اضغط على أي دولة على الخريطة لفتح خياراتها.</small>';
  }
  function panelLog(ui) {
    const s = ui.s; let h = '<h3>📜 سجل الأحداث</h3>';
    s.log.slice().reverse().slice(0, 40).forEach(l => { h += '<div class="lg"><small>دور ' + l.t + '</small> ' + l.m + '</div>'; });
    return h;
  }
  function panelCountry(ui, id) {
    const s = ui.s, rid = s.terr[id], T = s.nations[rid], n = me(ui), pl = myPlayer(ui);
    let h = '<h3><i class="dot" style="background:' + R.rulerColor(s, id) + '"></i> ' + nm(id) + '</h3>';
    if (rid !== id) h += '<div class="tag">🏴 تحت حكم ' + nm(rid) + '</div>';
    h += '<small>العاصمة: ' + C[id].cap + '</small>';
    const hp = s.players.find(p => p.nation === rid); if (hp) h += '<div class="tag">👤 ' + hp.name + '</div>';
    h += '<div class="grid2"><div>الناتج<b>' + money(T.gdp) + '</b></div><div>السكان<b>' + popF(T.pop) + '</b></div><div>الجيش<b>' + armyF(T.army) + '</b></div><div>الاستقرار<b>' + Math.round(T.stab) + '%</b></div></div>';
    if (s.phase === 'pick') {
      if (pl && pl.nation) return h + '<div class="hint">اخترت ' + nm(pl.nation) + '. بانتظار باقي اللاعبين...</div>';
      if (hp) return h + '<div class="hint">هذه الدولة مأخوذة</div>';
      return h + '<button class="btn big" data-a="pick" data-id="' + id + '">✅ اختيار ' + nm(id) + '</button>';
    }
    if (!n || !n.alive) return h;
    if (rid === n.id) return h + '<button class="btn" data-a="tab" data-v="nation">🏛️ إدارة دولتي</button>';
    const r = R.rel(s, n.id, rid);
    h += '<div class="row">العلاقة: ' + relTxt(r) + relBar(r) + '</div>';
    const tags = []; if (R.isAlly(s, n.id, rid)) tags.push('🤝 حليف'); if (R.atWar(s, n.id, rid)) tags.push('⚔️ في حرب معك'); if (R.hasTrade(s, n.id, rid)) tags.push('📦 شريك تجارة');
    if (tags.length) h += '<div class="tags">' + tags.map(t => '<span class="tag">' + t + '</span>').join('') + '</div>';
    if (R.atWar(s, n.id, rid)) {
      const adj = R.adjacent(s, n.id, rid);
      h += '<h4>⚔️ الحرب</h4>';
      if (adj) h += '<div class="row">حجم القوة المهاجمة: <b id="atkv">' + armyF(n.army * 0.6) + '</b><input id="atk" type="range" min="10" max="100" step="5" value="60"></div><button class="btn warn" data-a="attack" data-id="' + rid + '">💥 هجوم!</button>';
      else h += '<div class="hint">لا توجد حدود مشتركة مع هذه الدولة، اضم الدول المجاورة لها أولاً.</div>';
      h += '<button class="btn" data-a="prop" data-id="' + rid + '" data-type="peace">🕊️ اقتراح سلام</button>';
    } else {
      h += '<div class="btns">';
      h += R.isAlly(s, n.id, rid) ? '<button class="btn sm ghost" data-a="breakally" data-id="' + rid + '">💔 إلغاء التحالف</button>' : '<button class="btn sm" data-a="prop" data-id="' + rid + '" data-type="ally">🤝 اقتراح تحالف</button>';
      h += R.hasTrade(s, n.id, rid) ? '<button class="btn sm ghost" data-a="breaktrade" data-id="' + rid + '">إلغاء التجارة</button>' : '<button class="btn sm" data-a="prop" data-id="' + rid + '" data-type="trade">📦 اتفاق تجارة</button>';
      const g = Math.max(1, Math.round(n.gdp * 0.002)); h += '<button class="btn sm" data-a="gift" data-id="' + rid + '" data-v="' + g + '">🎁 هدية ' + money(g) + '</button>';
      h += '<button class="btn sm warn" data-a="war" data-id="' + rid + '">⚔️ إعلان حرب</button></div>';
    }
    return h;
  }

  // ---------- التحديث ----------
  function update(ui, force) {
    const s = ui.s, n = me(ui), pl = myPlayer(ui), ctx = ui.ctx;
    if (!ui.fitted) { ui.fitted = true; fit(ui); }
    // الخريطة
    R.IDS.forEach(id => {
      const p = ui.paths[id], rid = s.terr[id]; p.style.fill = R.rulerColor(s, id);
      let cls = 'cty'; if (n) { if (rid === n.id) cls += ' me'; else if (R.atWar(s, n.id, rid)) cls += ' war'; else if (R.isAlly(s, n.id, rid)) cls += ' ally'; }
      if (ui.sel === id) cls += ' sel'; if (!s.nations[rid].alive) cls += ' dead'; p.setAttribute('class', cls);
    });
    // الشريط العلوي
    if (s.phase === 'pick') ui.top.innerHTML = '<div class="chip wide">🌍 حاكم العالم — اختر دولتك</div>';
    else if (n) {
      const inc = R.income(s, n);
      ui.top.innerHTML = '<div class="chip">📅 ' + s.turn + '</div><div class="chip" data-a="goldtap">💰 ' + (n.inf ? '♾️' : money(n.gold)) + '</div><div class="chip">🪖 ' + armyF(n.army) + '</div><div class="chip ' + (inc.net >= 0 ? 'pos' : 'neg') + '">📈 ' + (inc.net >= 0 ? '+' : '−') + money(Math.abs(inc.net)) + '</div><div class="chip">🌍 ' + Math.round(R.areaShare(s, n.id) * 100) + '%</div>';
    } else ui.top.innerHTML = '<div class="chip wide">👁️ ' + (pl && pl.dead ? 'خسرت دولتك — تشاهد اللعبة' : 'مشاهدة') + ' · دور ' + s.turn + '</div>';
    // الشريط السفلي
    if (s.phase === 'play') {
      const offers = n ? s.offers.filter(o => o.to === n.id).length : 0;
      const waiting = pl && pl.ready; const readyN = s.players.filter(p => p.ready && !p.dead).length, tot = s.players.filter(p => !p.dead).length;
      ui.bar.innerHTML = (n ? '<button data-a="tab" data-v="nation" class="' + (ui.panel === 'nation' ? 'on' : '') + '">🏛️<small>دولتي</small></button><button data-a="tab" data-v="market" class="' + (ui.panel === 'market' ? 'on' : '') + '">🛒<small>السوق</small></button><button data-a="tab" data-v="dipl" class="' + (ui.panel === 'dipl' ? 'on' : '') + '">🤝' + (offers ? '<em>' + offers + '</em>' : '') + '<small>دبلوماسية</small></button>' : '') + '<button data-a="tab" data-v="log" class="' + (ui.panel === 'log' ? 'on' : '') + '">📜<small>السجل</small></button>' +
        (n ? '<button data-a="end" class="end" ' + (waiting ? 'disabled' : '') + '>' + (waiting ? '⏳<small>' + readyN + '/' + tot + '</small>' : '⏭️<small>إنهاء الدور</small>') + '</button>' : '');
      ui.bar.hidden = false;
    } else ui.bar.hidden = true;
    // اللوحة
    let ph = '';
    if (ui.panel && (n || s.phase === 'pick' || ui.panel === 'country' || ui.panel === 'log')) {
      if (ui.panel === 'nation' && n) ph = panelNation(ui, n);
      else if (ui.panel === 'market' && n) ph = panelMarket(ui, n);
      else if (ui.panel === 'dipl' && n) ph = panelDipl(ui, n);
      else if (ui.panel === 'log') ph = panelLog(ui);
      else if (ui.panel === 'country' && ui.sel) ph = panelCountry(ui, ui.sel);
      if (ph && s.phase === 'play' && pl && pl.ready === false && ctx.isHost && !s.single && s.players.some(p => p.ready) && ui.panel === 'log') ph += '<button class="btn" data-a="force">⏩ فرض نهاية الدور</button>';
    }
    if (ph) { const sig = ui.panel + ui.sel + s.turn; const keep = ui.sheet.scrollTop; ui.sheet.innerHTML = '<button class="x" data-a="close">✕</button>' + ph; ui.sheet.hidden = false; if (sig === ui.lastSig) ui.sheet.scrollTop = keep; ui.lastSig = sig; }
    else { ui.sheet.hidden = true; ui.sheet.innerHTML = ''; }
    // لافتة
    let bn = '';
    if (s.phase === 'pick') bn = pl && pl.nation ? '⏳ بانتظار باقي اللاعبين لاختيار دولهم...' : '👆 اضغط على دولة لتحكمها';
    ui.banner.innerHTML = bn; ui.banner.hidden = !bn;
    if (s.winner) {
      const wp = s.players.find(p => p.id === s.winner);
      ui.modal.hidden = false; ui.modal.onclick = e => { if (e.target.closest('[data-a="exit"]')) ctx.exit(); };
      ui.modal.innerHTML = '<div class="mbox"><h2>' + (wp ? (wp.id === ctx.me ? '🏆 فزت! أنت حاكم العالم' : '🏆 فاز ' + wp.name) : '💀 انتهت اللعبة') + '</h2><button class="btn" data-a="exit">العودة للقائمة</button></div>';
    }
    // إشعارات
    const t = s.toasts && s.toasts[ctx.me]; if (t && t.n !== ui.lastToast) { if (ui.lastToast !== 0 || t.n > 1) { ui.toastEl.textContent = t.text; ui.toastEl.classList.add('show'); clearTimeout(ui.tt); ui.tt = setTimeout(() => ui.toastEl.classList.remove('show'), 2600); } ui.lastToast = t.n; }
    if (s.phase === 'play' && n && !ui.focused) { ui.focused = true; focus(ui, n.id, 70); }
  }

  return { render(root, s, ctx) { let ui = root.__r; if (!ui) ui = root.__r = build(root, ctx); ui.s = s; ui.ctx = ctx; update(ui); } };
})();

const RulerGame = {
  id: 'ruler', name: 'حاكم العالم', icon: '🌍', minP: 1, maxP: 8, bot: false, desc: 'قُد دولتك: اقتصاد وتجارة وتحالفات وحروب على خريطة العالم',
  create(players, opts) { return Ruler.create(players, opts); },
  apply(s, pid, a) { if (pid === 'sys') return false; return Ruler.act(s, pid, a); },
  render(root, s, ctx) { RulerUI.render(root, s, ctx); }
};
