// القوائم والشاشات: سنجل / مالتي / لوبي / أجهزة الشبكة
const $app = document.getElementById('app');
const GAMES_MULTI = [Penalty, Spy, Connect4, RulerGame];
let session = null, lobbyTimer = null, cur = null;
let toastT = null;
function toast(t) { let el = document.getElementById('gtoast'); if (!el) { el = document.createElement('div'); el.id = 'gtoast'; document.body.appendChild(el); } el.textContent = t; el.className = 'show'; clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 2800); }
function stopLobby() { clearInterval(lobbyTimer); lobbyTimer = null; }
function myName() { return Net.deviceName(); }

function shell(title, body, back) {
  $app.innerHTML = '<div class="screen"><div class="hdr">' + (back ? '<button class="back" id="bk">➜</button>' : '<span></span>') + '<h1>' + title + '</h1><span class="me" id="myname">📱 ' + esc(myName()) + '</span></div><div class="body">' + body + '</div></div>';
  if (back) document.getElementById('bk').onclick = () => window.appBack();
  document.getElementById('myname').onclick = () => {
    const ov = document.createElement('div'); ov.className = 'r-modal'; ov.innerHTML = '<div class="mbox"><p>اسم جهازك الذي يراه الآخرون</p><input class="inp" id="nm" value="' + esc(myName()) + '"><div class="mrow"><button class="btn" data-m="no">إلغاء</button><button class="btn warn" data-m="ok">حفظ</button></div></div>';
    ov.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; if (b.dataset.m === 'ok') { const x = ov.querySelector('#nm').value.trim(); if (x) { Net.setName(x); Net.hello(); document.getElementById('myname').textContent = '📱 ' + x; } } ov.remove(); };
    document.body.appendChild(ov);
  };
}

/* ---------------- الأجهزة المتصلة ---------------- */
function devicesHtml() {
  let h = '<div class="devs"><div class="dh"><b>📡 الأجهزة على الشبكة</b><span class="st" id="dstat"></span></div><div id="devlist"></div><div class="btns" id="devbtns"></div></div>';
  return h;
}
function paintDevices() {
  const l = document.getElementById('devlist'); if (!l) return;
  const st = document.getElementById('dstat'), bt = document.getElementById('devbtns');
  if (Net.hosting) st.textContent = '🟢 أنت المضيف' + (Net.localIp() ? ' · ' + Net.localIp() : '');
  else if (Net.base) st.textContent = '🟢 متصل بالمضيف'; else st.textContent = '⚪ غير متصل';
  if (!Net.base) l.innerHTML = '<div class="hint">لا يوجد مضيف. افتح نقطة اتصال (هوت سبوت) على أحد الأجهزة واضغط «استضافة»، وباقي الأجهزة تتصل بالنقطة وتظهر هنا تلقائياً.</div>';
  else if (!Net.devices.length) l.innerHTML = '<div class="hint">لا أحد غيرك حتى الآن...</div>';
  else l.innerHTML = Net.devices.map(d => '<div class="dev"><span>📱 ' + esc(d.name) + (d.id === Net.id ? ' <em>(أنت)</em>' : '') + '</span></div>').join('');
  bt.innerHTML = (Net.hosting ? '<button class="btn sm ghost" data-d="stop">إيقاف الاستضافة</button>' : '<button class="btn sm" data-d="host">📡 استضافة (نقطة اتصال)</button><button class="btn sm ghost" data-d="find">🔄 بحث</button><button class="btn sm ghost" data-d="ip">إدخال IP</button>');
}
function devicesClick(e) {
  const b = e.target.closest('[data-d]'); if (!b) return;
  if (b.dataset.d === 'host') startHosting();
  else if (b.dataset.d === 'stop') { Net.stopHost(); Net.devices = []; paintDevices(); }
  else if (b.dataset.d === 'find') { toast('جاري البحث...'); Net.discover().then(ok => { toast(ok ? 'تم الاتصال بالمضيف ✅' : 'لم يتم العثور على مضيف'); Net.refreshDevices().then(paintDevices); }); }
  else if (b.dataset.d === 'ip') askIp();
}
async function startHosting() {
  const ok = await Net.startHost();
  if (!ok) { toast(Net.lastErr || 'تعذر التشغيل'); return false; }
  await Net.hello(); await Net.refreshDevices(); paintDevices();
  toast('تم تشغيل الاستضافة. شغّل نقطة الاتصال (الهوت سبوت) ليتصل الباقي');
  return true;
}
function askIp() {
  const ov = document.createElement('div'); ov.className = 'r-modal'; ov.innerHTML = '<div class="mbox"><p>اكتب عنوان جهاز المضيف<br><small>يظهر على شاشة المضيف، مثال: 192.168.43.1</small></p><input class="inp" dir="ltr" id="ipin" value="' + esc(Net.savedIp()) + '" placeholder="192.168.x.x"><div class="mrow"><button class="btn" data-m="no">إلغاء</button><button class="btn warn" data-m="ok">اتصال</button></div></div>';
  ov.onclick = async e => { const b = e.target.closest('[data-m]'); if (!b) return; const ip = ov.querySelector('#ipin').value; ov.remove(); if (b.dataset.m === 'ok') { const ok = await Net.connectIp(ip); toast(ok ? 'تم الاتصال ✅' : 'تعذر الاتصال بهذا العنوان'); await Net.hello(); await Net.refreshDevices(); paintDevices(); } };
  document.body.appendChild(ov);
}
function bindDevices() { Net.onDevices = paintDevices; paintDevices(); $app.querySelector('.devs').addEventListener('click', devicesClick); }

/* ---------------- الشاشات ---------------- */
function showMenu() {
  stopLobby(); cur = showMenu;
  shell('🎮 ألعاب الشلة', '<div class="menu"><button class="bigcard" id="bSingle">🎯<b>سنجل بلاير</b><small>العب لوحدك</small></button><button class="bigcard" id="bMulti">👥<b>مالتي بلاير</b><small>العب مع أصحابك على الهوت سبوت</small></button></div>' + devicesHtml(), false);
  document.getElementById('bSingle').onclick = showSingle; document.getElementById('bMulti').onclick = showMulti; bindDevices();
}
function showSingle() {
  cur = showSingle;
  shell('🎯 سنجل بلاير', '<div class="cards"><button class="card" id="g1"><span class="ic">🌍</span><div><b>حاكم العالم</b><small>اختر دولة من خريطة العالم الحقيقية: اقتصاد، تجارة، تحالفات، حروب. (بدون إنترنت)</small></div></button><button class="card" id="g2"><span class="ic">🧠</span><div><b>تحدي العواصم</b><small>خمّن عواصم دول العالم على الخريطة</small></div></button></div>' + devicesHtml(), true);
  document.getElementById('g1').onclick = () => startLocal(RulerGame, [{ id: Net.id, name: myName() }], { single: true });
  document.getElementById('g2').onclick = startQuiz; bindDevices();
}
function showMulti() {
  cur = showMulti;
  shell('👥 مالتي بلاير', '<div class="cards">' + GAMES_MULTI.map((g, i) => '<button class="card" data-i="' + i + '"><span class="ic">' + g.icon + '</span><div><b>' + g.name + (g.id === 'ruler' ? ' (جماعي)' : '') + '</b><small>' + g.desc + '</small></div></button>').join('') + '</div>' + devicesHtml(), true);
  $app.querySelector('.cards').onclick = e => { const c = e.target.closest('[data-i]'); if (c) chooseMode(GAMES_MULTI[+c.dataset.i]); };
  bindDevices();
}
function chooseMode(g) {
  const ov = document.createElement('div'); ov.className = 'r-modal';
  ov.innerHTML = '<div class="mbox"><h3>' + g.icon + ' ' + g.name + '</h3><div class="list"><button class="btn" data-m="host">📡 استضافة غرفة (أنا المضيف)</button><button class="btn" data-m="join">🔌 الانضمام لغرفة صديق</button>' + (g.bot ? '<button class="btn" data-m="bot">🤖 اللعب ضد الكمبيوتر</button>' : '') + '<button class="btn ghost" data-m="no">إلغاء</button></div></div>';
  ov.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; ov.remove(); const m = b.dataset.m; if (m === 'host') hostLobby(g); else if (m === 'join') joinScreen(g); else if (m === 'bot') startLocal(g, [{ id: Net.id, name: myName() }, { id: 'bot', name: 'الكمبيوتر 🤖', bot: true }], {}); };
  document.body.appendChild(ov);
}

/* ---------------- بدء الجلسات ---------------- */
function gameScreen(g, onBack) {
  shell(g.icon + ' ' + g.name, '<div class="game-root" id="groot"></div>', true);
  return document.getElementById('groot');
}
function startLocal(g, players, opts) {
  const back = cur || showMenu;
  const root = gameScreen(g, back);
  session = new Session({ mode: 'local', game: g, players, me: Net.id, opts, root, onExit: () => { session = null; back(); } });
  session.start();
}
async function hostLobby(g) {
  if (!Net.hosting) { const ok = await startHosting(); if (!ok) { toast(Net.lastErr || 'لا يمكن الاستضافة'); return; } }
  stopLobby();
  const back = cur || showMenu;
  let room;
  try { const r = await Net.createRoom(g.id); room = r.room; } catch (e) { toast('تعذر إنشاء الغرفة'); return; }
  shell(g.icon + ' ' + g.name + ' — غرفتك', '<div class="lobby"><p class="hint">شغّل نقطة الاتصال (هوت سبوت) ودع أصحابك يتصلون بها ثم يختاروا «الانضمام». عنوانك: <b dir="ltr">' + (Net.localIp() || '192.168.43.1') + '</b></p><div class="btns"><button class="btn sm ghost" id="hs">⚙️ فتح إعدادات نقطة الاتصال</button></div><h4>👥 اللاعبون</h4><div id="plist"></div><button class="btn big" id="startBtn" disabled>▶ ابدأ اللعبة</button><div class="hint" id="need"></div></div>', true);
  document.getElementById('hs').onclick = () => Net.openHotspot();
  let players = [];
  const paint = () => {
    document.getElementById('plist').innerHTML = players.map((p, i) => '<div class="dev">' + (i === 0 ? '👑' : '📱') + ' ' + esc(p.name) + (p.id === Net.id ? ' <em>(أنت)</em>' : '') + '</div>').join('');
    const ok = players.length >= g.minP; const b = document.getElementById('startBtn'); if (b) b.disabled = !ok; const n = document.getElementById('need'); if (n) n.textContent = ok ? '' : 'يلزم ' + g.minP + ' لاعبين على الأقل';
  };
  lobbyTimer = setInterval(async () => { try { const r = await Net.poll(room, 0); if (r && r.players) { players = r.players; paint(); } } catch (e) { } }, 700);
  window.appBack = () => { stopLobby(); Net.leaveRoom(room); window.appBack = defaultBack; back(); return true; };
  document.getElementById('bk').onclick = window.appBack;
  document.getElementById('startBtn').onclick = async () => {
    stopLobby(); const list = players.map(p => ({ id: p.id, name: p.name }));
    await Net.startRoom(room);
    const root = gameScreen(g, back);
    session = new Session({ mode: 'host', game: g, room, hostId: Net.id, players: list, me: Net.id, opts: {}, root, onClosed: () => { }, onExit: () => { session = null; window.appBack = defaultBack; back(); } });
    session.start();
  };
}
async function joinScreen(g) {
  stopLobby(); const back = cur || showMenu;
  shell(g.icon + ' ' + g.name + ' — انضمام', '<div class="lobby"><div id="rooms"><div class="hint">جاري البحث عن غرف...</div></div><div class="btns"><button class="btn sm ghost" id="ipb">إدخال IP المضيف</button></div></div>', true);
  const paint = async () => {
    if (!Net.base) { await Net.discover(); }
    const el = document.getElementById('rooms'); if (!el) return;
    if (!Net.base) { el.innerHTML = '<div class="hint">لم أجد مضيفاً. اتصل بنقطة الاتصال (الهوت سبوت) الخاصة بصديقك أولاً، أو اكتب عنوانه يدوياً.</div>'; return; }
    const rooms = (await Net.rooms()).filter(r => r.game === g.id && !r.started);
    el.innerHTML = rooms.length ? rooms.map(r => '<button class="card" data-r="' + esc(r.room) + '"><span class="ic">' + g.icon + '</span><div><b>غرفة ' + esc(r.host) + '</b><small>' + r.count + ' لاعب</small></div></button>').join('') : '<div class="hint">لا توجد غرف مفتوحة لهذه اللعبة. اطلب من صديقك أن يضغط «استضافة».</div>';
  };
  document.getElementById('ipb').onclick = askIp;
  document.getElementById('rooms').onclick = async e => { const c = e.target.closest('[data-r]'); if (!c) return; stopLobby(); const room = c.dataset.r; const r = await Net.joinRoom(room); if (r.error) { toast(r.error); return; } clientLobby(g, room, back); };
  paint(); lobbyTimer = setInterval(paint, 2500);
  window.appBack = () => { stopLobby(); window.appBack = defaultBack; back(); return true; }; document.getElementById('bk').onclick = window.appBack;
}
function clientLobby(g, room, back) {
  shell(g.icon + ' ' + g.name + ' — الانتظار', '<div class="lobby"><h4>👥 اللاعبون</h4><div id="plist"></div><div class="hint">بانتظار المضيف ليبدأ اللعبة...</div></div>', true);
  const leave = () => { stopLobby(); Net.leaveRoom(room); window.appBack = defaultBack; back(); return true; };
  window.appBack = leave; document.getElementById('bk').onclick = leave;
  lobbyTimer = setInterval(async () => {
    try {
      const r = await Net.poll(room, 0);
      if (r.closed) { stopLobby(); toast('أغلق المضيف الغرفة'); window.appBack = defaultBack; showMenu(); return; }
      const pl = document.getElementById('plist'); if (pl) pl.innerHTML = r.players.map((p, i) => '<div class="dev">' + (p.id === r.host ? '👑' : '📱') + ' ' + esc(p.name) + (p.id === Net.id ? ' <em>(أنت)</em>' : '') + '</div>').join('');
      if (r.started) {
        stopLobby(); const root = gameScreen(g, back);
        session = new Session({ mode: 'client', game: g, room, hostId: r.host, players: r.players, me: Net.id, root, onClosed: () => { toast('انتهت الجلسة أو أغلقها المضيف'); window.appBack = defaultBack; showMenu(); }, onExit: () => { session = null; window.appBack = defaultBack; back(); } });
        session.start();
      }
    } catch (e) { }
  }, 700);
}

/* ---------------- تحدي العواصم (سنجل) ---------------- */
function startQuiz() {
  const root = gameScreen({ icon: '🧠', name: 'تحدي العواصم' }, showSingle); cur = showSingle;
  const ids = Ruler.IDS.slice().sort(() => Math.random() - 0.5).slice(0, 10); let i = 0, score = 0, answered = false;
  const miniMap = id => {
    const c = Ruler.C[id], b = c.bb, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, w = Math.max(40, (b[2] - b[0]) * 1.8), h = Math.max(26, (b[3] - b[1]) * 1.8);
    const asp = 1.7, W = Math.max(w, h * asp), H = W / asp;
    const all = Ruler.IDS.map(o => '<path d="' + Ruler.C[o].polys.map(p => 'M' + p.map(q => q[0] + ',' + (-q[1])).join('L') + 'Z').join('') + '" class="' + (o === id ? 'qhi' : 'qbg') + '"/>').join('');
    return '<svg viewBox="' + (cx - W / 2) + ' ' + (-cy - H / 2) + ' ' + W + ' ' + H + '" class="qmap">' + all + '</svg>';
  };
  const next = () => {
    if (i >= ids.length) {
      let bs = 0; try { bs = +localStorage.getItem('quizBest') || 0; if (score > bs) { bs = score; localStorage.setItem('quizBest', bs); } } catch (e) { }
      root.innerHTML = '<div class="quiz"><h2>' + (score >= 8 ? '🏆 رائع!' : score >= 5 ? '👍 جيد' : '📚 حاول مرة أخرى') + '</h2><p>نتيجتك: <b>' + score + ' / 10</b><br>أفضل نتيجة: ' + bs + '</p><button class="btn" id="again">🔁 العب مرة أخرى</button></div>';
      document.getElementById('again').onclick = startQuiz; return;
    }
    answered = false; const id = ids[i], c = Ruler.C[id], rev = i % 2 === 1;
    const others = Ruler.IDS.filter(x => x !== id).sort(() => Math.random() - 0.5).slice(0, 3); const opts = [id, ...others].sort(() => Math.random() - 0.5);
    root.innerHTML = '<div class="quiz"><div class="hint">سؤال ' + (i + 1) + ' / 10 · النقاط ' + score + '</div>' + (rev ? '' : miniMap(id)) + '<h3>' + (rev ? 'ما الدولة التي عاصمتها <b>' + c.cap + '</b>؟' : 'ما عاصمة <b>' + c.name + '</b>؟') + '</h3><div class="list">' + opts.map(o => '<button class="btn opt" data-o="' + o + '">' + (rev ? Ruler.C[o].name : Ruler.C[o].cap) + '</button>').join('') + '</div></div>';
    root.querySelector('.list').onclick = e => {
      const b = e.target.closest('[data-o]'); if (!b || answered) return; answered = true;
      const good = b.dataset.o === id; if (good) score++;
      root.querySelectorAll('.opt').forEach(x => { if (x.dataset.o === id) x.classList.add('good'); else if (x === b) x.classList.add('bad'); });
      i++; setTimeout(next, 1100);
    };
  };
  next();
}

/* ---------------- الرجوع ---------------- */
function defaultBack() {
  if (session) { session.exit(); return true; }
  if (cur && cur !== showMenu) { showMenu(); return true; }
  return false;
}
window.appBack = defaultBack;
window.addEventListener('DOMContentLoaded', () => { Net.startPresence(); showMenu(); });
