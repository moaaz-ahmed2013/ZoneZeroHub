// الشبكة المحلية: كل شيء يمر عبر خادم صغير على جهاز المضيف (نقطة الاتصال). لا يحتاج إنترنت.
const Net = (function () {
  const A = window.Android || null;
  const PORT = 8765;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  let id = store.get('devId', '');
  if (!id) { id = 'd' + Math.random().toString(36).slice(2, 10); store.set('devId', id); }
  const N = {
    id, native: !!A, base: null, hosting: false, devices: [], onDevices: null, lastErr: '',
    deviceName() { const custom = store.get('devName', ''); if (custom) return custom; try { if (A && A.getDeviceName) return A.getDeviceName(); } catch (e) { } return 'جهاز ' + id.slice(-3); },
    setName(n) { store.set('devName', n); },
    gateway() { try { return A && A.getGateway ? A.getGateway() : ''; } catch (e) { return ''; } },
    localIp() { try { return A && A.getLocalIp ? A.getLocalIp() : ''; } catch (e) { return ''; } },
    savedIp() { return store.get('hostIp', ''); },
    saveIp(ip) { store.set('hostIp', ip); },
    async call(path, params, body, timeout) {
      if (!N.base) throw new Error('no base');
      const q = Object.keys(params || {}).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k])).join('&');
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), timeout || 2500);
      try {
        const r = await fetch(N.base + path + (q ? '?' + q : ''), body !== undefined ? { method: 'POST', body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal });
        return await r.json();
      } finally { clearTimeout(to); }
    },
    async tryBase(base) {
      const old = N.base; N.base = base;
      try { const r = await N.call('/ping', {}, undefined, 1500); if (r && r.ok) return true; } catch (e) { }
      N.base = old; return false;
    },
    async startHost() {
      if (A && A.startServer) { const r = A.startServer(); if (r !== 'ok') { N.lastErr = r; return false; } N.base = 'http://127.0.0.1:' + PORT; N.hosting = true; return true; }
      // وضع الاختبار في المتصفح (بدون أندرويد): يفترض وجود خادم على نفس الجهاز
      if (await N.tryBase('http://127.0.0.1:' + PORT)) { N.hosting = true; return true; }
      N.lastErr = 'التشغيل كمضيف يعمل داخل تطبيق الأندرويد فقط'; return false;
    },
    stopHost() { try { if (A && A.stopServer) A.stopServer(); } catch (e) { } N.hosting = false; N.base = null; },
    openHotspot() { try { if (A && A.openHotspotSettings) A.openHotspotSettings(); } catch (e) { } },
    // يبحث عن المضيف: العنوان المحفوظ ← بوابة الشبكة (الهوت سبوت)
    async discover() {
      if (N.hosting && N.base) return true;
      if (N.base && await N.tryBase(N.base)) return true;
      const c = []; const g = N.gateway(); const sv = N.savedIp();
      if (g) c.push(g); if (sv && sv !== g) c.push(sv);
      for (const ip of c) { if (await N.tryBase('http://' + ip + ':' + PORT)) return true; }
      N.base = null; return false;
    },
    async connectIp(ip) { ip = (ip || '').trim(); if (!ip) return false; const ok = await N.tryBase('http://' + ip + ':' + PORT); if (ok) N.saveIp(ip); return ok; },
    async hello() { if (!N.base) return; try { await N.call('/hello', { id: N.id, name: N.deviceName() }, undefined, 1500); } catch (e) { } },
    async refreshDevices() {
      if (!N.base) { N.devices = []; return; }
      try { N.devices = await N.call('/devices', {}, undefined, 1500); } catch (e) { N.devices = []; N.base = N.hosting ? N.base : null; }
      if (N.onDevices) N.onDevices(N.devices);
    },
    startPresence() {
      if (N._pt) return;
      let busy = false;
      N._pt = setInterval(async () => {
        if (busy) return; busy = true;
        try { if (!N.base) await N.discover(); await N.hello(); await N.refreshDevices(); } finally { busy = false; }
      }, 2500);
      (async () => { await N.discover(); await N.hello(); await N.refreshDevices(); })();
    },
    async rooms() { try { return await N.call('/rooms', {}, undefined, 2000); } catch (e) { return []; } },
    async createRoom(game) { return N.call('/room/create', { id: N.id, name: N.deviceName(), game }); },
    async joinRoom(room) { return N.call('/room/join', { room, id: N.id, name: N.deviceName() }); },
    async leaveRoom(room) { try { await N.call('/room/leave', { room, id: N.id }, undefined, 1500); } catch (e) { } },
    async startRoom(room) { return N.call('/room/start', { room }); },
    send(room, to, data, kind) { const p = { room, from: N.id, to: to || 'all' }; if (kind) p.kind = kind; return N.call('/send', p, data, 4000).catch(() => null); },
    poll(room, since) { return N.call('/poll', { room, id: N.id, since }, undefined, 3000); }
  };
  return N;
})();

// جلسة لعب: محلية (سنجل/ضد الكمبيوتر) أو مضيف أو عميل. اللعبة المنطقية تعمل على جهاز المضيف فقط.
class Session {
  constructor(o) { Object.assign(this, o); this.s = null; this.seq = 0; this.alive = true; this.phaseSeen = {}; this.tk = 0; }
  ctx() {
    return {
      me: this.me, send: a => this.send(a), exit: () => this.exit(), isHost: this.mode !== 'client', mode: this.mode, players: this.players,
      since: () => { const k = this.s && this.s.pid; return (Date.now() - (this.phaseSeen[k] || Date.now())) / 1000; }
    };
  }
  start() {
    if (this.mode !== 'client') {
      this.s = this.game.create(this.players, this.opts || {});
      this.settle();
      this.render(); if (this.mode === 'host') { this.broadcast(); }
    }
    if (this.mode !== 'local') this.loop();
    else this.timer();
  }
  settle() { for (let i = 0; i < 6; i++) { if (!this.game.after || this.game.after(this.s) === false) break; } if (this.s && this.s.pid !== undefined) { if (!this.phaseSeen[this.s.pid]) this.phaseSeen[this.s.pid] = Date.now(); } }
  render() { if (this.s && this.alive) this.game.render(this.root, this.s, this.ctx()); }
  broadcast() { if (this.mode === 'host') Net.send(this.room, 'all', { t: 'state', s: this.s }, 'state'); }
  send(a) {
    if (!this.alive) return;
    if (this.mode === 'client') Net.send(this.room, this.hostId, { t: 'act', a });
    else this.apply(this.me, a);
  }
  apply(pid, a) {
    if (!this.s) return;
    const ch = this.game.apply(this.s, pid, a);
    if (ch === false) return;
    this.settle(); this.render(); this.broadcast(); this.timer();
  }
  timer() {
    if (!this.game.timer || this.mode === 'client') return;
    const ms = this.game.timer(this.s); if (!ms) return;
    const key = ++this.tk;
    setTimeout(() => { if (this.alive && key === this.tk) this.apply('sys', { t: 'next' }); }, ms);
  }
  async loop() {
    while (this.alive) {
      try {
        const r = await Net.poll(this.room, this.seq);
        if (!this.alive) break;
        if (r.closed) { this.onClosed && this.onClosed(); break; }
        this.players = r.players; this.hostId = r.host;
        for (const m of r.msgs) {
          this.seq = Math.max(this.seq, m.seq);
          if (m.from === Net.id) continue;
          const d = m.data || {};
          if (d.t === 'state' && this.mode === 'client') { this.s = d.s; if (this.s.pid !== undefined && !this.phaseSeen[this.s.pid]) this.phaseSeen[this.s.pid] = Date.now(); this.render(); }
          else if (d.t === 'act' && this.mode === 'host') this.apply(m.from, d.a);
        }
        this.seq = Math.max(this.seq, r.seq && r.msgs.length ? this.seq : this.seq);
      } catch (e) { this.fails = (this.fails || 0) + 1; if (this.fails > 8) { this.onClosed && this.onClosed(); break; } }
      await new Promise(res => setTimeout(res, 450));
    }
  }
  exit() { this.alive = false; if (this.room) Net.leaveRoom(this.room); this.onExit && this.onExit(); }
}
