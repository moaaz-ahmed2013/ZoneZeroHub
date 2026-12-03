// الألعاب الجماعية: ضربات جزاء، الجاسوس، أربعة في صف. كل لعبة: create / apply / after / timer / render
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rint = n => Math.floor(Math.random() * n);

/* ======================= ضربات الجزاء ======================= */
const Penalty = {
  id: 'penalty', name: 'ضربات الجزاء', icon: '⚽', minP: 2, maxP: 2, bot: true,
  desc: 'العب مع صديق أو ضد الكمبيوتر',
  create(players) {
    const p = players.slice(0, 2);
    return { pid: 0, p: p.map(x => x.id), names: p.map(x => x.name), bot: p.map(x => !!x.bot), score: [0, 0], kicks: [0, 0], turn: 0, shot: null, save: null, phase: 'pick', res: null, winner: null, hist: [[], []] };
  },
  over(s) {
    const [k0, k1] = s.kicks, [g0, g1] = s.score;
    if (k0 <= 5 && k1 <= 5) { if (g0 > g1 + (5 - k1)) return 0; if (g1 > g0 + (5 - k0)) return 1; if (k0 === 5 && k1 === 5 && g0 !== g1) return g0 > g1 ? 0 : 1; }
    else if (k0 === k1 && g0 !== g1) return g0 > g1 ? 0 : 1;
    return -1;
  },
  apply(s, pid, a) {
    if (a.t === 'pick' && s.phase === 'pick') {
      const z = a.z | 0; if (z < 0 || z > 5) return false;
      const i = s.p.indexOf(pid); if (i < 0) return false;
      if (i === s.turn) { if (s.shot !== null) return false; s.shot = z; } else { if (s.save !== null) return false; s.save = z; }
      if (s.shot !== null && s.save !== null) {
        const sh = s.shot, sv = s.save; let out;
        if (sh < 3 && Math.random() < 0.12) out = 'miss';
        else if (sh === sv) out = 'saved';
        else if (sh % 3 === sv % 3 && Math.random() < 0.3) out = 'saved';
        else out = 'goal';
        if (out === 'goal') s.score[s.turn]++;
        s.kicks[s.turn]++; s.hist[s.turn].push(out === 'goal' ? 1 : 0);
        s.res = { shot: sh, save: sv, out, by: s.turn }; s.phase = 'result'; s.pid++;
      }
      return true;
    }
    if (a.t === 'next' && s.phase === 'result') {
      const w = this.over(s);
      if (w >= 0) { s.phase = 'over'; s.winner = w; } else { s.turn = 1 - s.turn; s.shot = null; s.save = null; s.res = null; s.phase = 'pick'; }
      s.pid++; return true;
    }
    if (a.t === 'again' && s.phase === 'over') { Object.assign(s, this.create(s.p.map((id, i) => ({ id, name: s.names[i], bot: s.bot[i] }))), { pid: s.pid + 1 }); return true; }
    return false;
  },
  after(s) {
    if (s.phase !== 'pick') return false; let ch = false;
    const bi = s.bot.indexOf(true);
    if (bi >= 0) {
      if (bi === s.turn && s.shot === null) { this.apply(s, s.p[bi], { t: 'pick', z: rint(6) }); ch = true; }
      else if (bi !== s.turn && s.save === null) { this.apply(s, s.p[bi], { t: 'pick', z: rint(6) }); ch = true; }
    }
    return ch;
  },
  timer(s) { return s.phase === 'result' ? 3200 : 0; },
  render(root, s, ctx) {
    const mi = s.p.indexOf(ctx.me), spec = mi < 0;
    const kicker = s.turn === mi, myPick = mi < 0 ? null : (kicker ? s.shot : s.save);
    const pips = i => { let h = ''; for (let k = 0; k < Math.max(5, s.hist[i].length); k++) { const v = s.hist[i][k]; h += '<i class="pip ' + (v === undefined ? '' : v ? 'g' : 'm') + '"></i>'; } return h; };
    let status = '';
    if (s.phase === 'pick') {
      if (spec) status = 'مشاهدة';
      else if (myPick !== null) status = '⏳ بانتظار الطرف الآخر...';
      else status = kicker ? '⚽ أنت الضارب: اختر زاوية التسديد' : '🧤 أنت الحارس: اختر زاوية القفز';
    } else if (s.phase === 'result') {
      status = s.res.out === 'goal' ? '🎉 جووول!' : s.res.out === 'saved' ? '🧤 تصدٍّ رائع!' : '😬 تسديدة خارج المرمى!';
    } else status = s.winner === mi ? '🏆 فزت بالمباراة!' : spec ? 'انتهت المباراة' : '😢 خسرت المباراة';
    let cells = '';
    for (let z = 0; z < 6; z++) {
      let mark = '', cls = '';
      if (s.phase !== 'pick' && s.res) { if (z === s.res.shot) { mark += s.res.out === 'miss' ? '💨' : '⚽'; cls += ' shot'; } if (z === s.res.save) { mark += '🧤'; cls += ' keep'; } }
      else if (myPick === z) { mark = kicker ? '⚽' : '🧤'; cls += ' mine'; }
      cells += '<button class="zone' + cls + '" data-z="' + z + '"' + (s.phase !== 'pick' || myPick !== null || spec ? ' disabled' : '') + '>' + mark + '</button>';
    }
    root.innerHTML = '<div class="pen"><div class="board"><div class="side ' + (s.turn === 0 && s.phase !== 'over' ? 'on' : '') + '"><b>' + esc(s.names[0]) + (s.p[0] === ctx.me ? ' (أنت)' : '') + '</b><span class="pips">' + pips(0) + '</span></div><div class="score">' + s.score[0] + ' - ' + s.score[1] + '</div><div class="side ' + (s.turn === 1 && s.phase !== 'over' ? 'on' : '') + '"><b>' + esc(s.names[1]) + (s.p[1] === ctx.me ? ' (أنت)' : '') + '</b><span class="pips">' + pips(1) + '</span></div></div>' +
      '<div class="status">' + status + '</div><div class="goal"><div class="net"></div><div class="zones">' + cells + '</div></div>' +
      (s.phase === 'over' ? (ctx.isHost ? '<button class="btn" data-again="1">🔁 جولة جديدة</button>' : '<div class="hint">بانتظار المضيف لبدء جولة جديدة</div>') : '') +
      '<div class="hint">5 ضربات لكل لاعب، وإذا تعادلتم تكملون ضربة بضربة</div></div>';
    root.onclick = e => { const z = e.target.closest('[data-z]'); if (z && !z.disabled) ctx.send({ t: 'pick', z: +z.dataset.z }); if (e.target.closest('[data-again]')) ctx.send({ t: 'again' }); };
  }
};

/* ======================= الجاسوس ======================= */
const SPY_LOCS = ['مطار', 'مستشفى', 'مدرسة', 'مطعم', 'سينما', 'شاطئ', 'سفينة سياحية', 'مصنع', 'محطة قطار', 'مسجد', 'ملعب كرة قدم', 'سوبر ماركت', 'حديقة حيوان', 'فندق', 'جامعة', 'سجن', 'قاعدة عسكرية', 'مقهى', 'بنك', 'مزرعة', 'صالون حلاقة', 'متحف', 'محطة وقود', 'عرس'];
const Spy = {
  id: 'spy', name: 'الجاسوس', icon: '🕵️', minP: 3, maxP: 8, bot: false,
  desc: '3 لاعبين أو أكثر: اكتشف مين الجاسوس',
  create(players) {
    const spy = players[rint(players.length)].id;
    return { pid: 0, phase: 'role', loc: rint(SPY_LOCS.length), spy, ids: players.map(p => p.id), names: players.map(p => p.name), ready: {}, votes: {}, rem: 360, guess: null, winner: null, why: '' };
  },
  apply(s, pid, a) {
    const inGame = s.ids.includes(pid);
    if (a.t === 'ready' && s.phase === 'role' && inGame) { s.ready[pid] = 1; if (s.ids.every(i => s.ready[i])) { s.phase = 'talk'; s.pid++; } return true; }
    if (a.t === 'vote' && s.phase === 'talk' && inGame) { s.phase = 'vote'; s.votes = {}; s.pid++; return true; }
    if (a.t === 'guess' && s.phase === 'talk' && pid === s.spy) {
      s.guess = a.loc; s.phase = 'result'; s.pid++;
      if (a.loc === s.loc) { s.winner = 'spy'; s.why = 'الجاسوس خمّن المكان الصحيح!'; } else { s.winner = 'town'; s.why = 'الجاسوس خمّن مكاناً خاطئاً: ' + SPY_LOCS[a.loc]; }
      return true;
    }
    if (a.t === 'cast' && s.phase === 'vote' && inGame && s.ids.includes(a.target) && a.target !== pid) {
      s.votes[pid] = a.target;
      if (s.ids.every(i => s.votes[i])) {
        const tally = {}; Object.values(s.votes).forEach(t => tally[t] = (tally[t] || 0) + 1);
        const max = Math.max(...Object.values(tally)), top = Object.keys(tally).filter(k => tally[k] === max);
        if (top.length === 1 && top[0] === s.spy) { s.winner = 'town'; s.why = 'تم كشف الجاسوس!'; } else { s.winner = 'spy'; s.why = top.length > 1 ? 'تعادل في التصويت فنجا الجاسوس' : 'اتهمتم شخصاً بريئاً!'; }
        s.phase = 'result';
      }
      s.pid++; return true;
    }
    if (a.t === 'again' && s.phase === 'result') { const n = this.create(s.ids.map((id, i) => ({ id, name: s.names[i] }))); Object.assign(s, n, { pid: s.pid + 1 }); return true; }
    return false;
  },
  render(root, s, ctx) {
    const me = ctx.me, isSpy = me === s.spy, nameOf = id => esc(s.names[s.ids.indexOf(id)] || '?');
    const reveal = root._reveal === s.pid;
    let h = '<div class="spy">';
    if (s.phase === 'role') {
      h += '<h2>🕵️ الجاسوس</h2><p class="hint">كل لاعب يضغط لمعرفة دوره بعيداً عن أعين الآخرين</p>' +
        '<button class="btn big hold" data-reveal="1">' + (reveal ? (isSpy ? '🕵️ أنت الجاسوس!<small>حاول تعرف المكان دون أن تنكشف</small>' : '📍 المكان: ' + SPY_LOCS[s.loc] + '<small>لا تقل المكان صراحة!</small>') : 'اضغط لإظهار دورك') + '</button>' +
        '<button class="btn" data-ready="1"' + (s.ready[me] ? ' disabled' : '') + '>' + (s.ready[me] ? '✔ جاهز' : 'أنا جاهز') + '</button>' +
        '<div class="hint">جاهزون: ' + Object.keys(s.ready).length + ' / ' + s.ids.length + '</div>';
    } else if (s.phase === 'talk') {
      const left = Math.max(0, s.rem - Math.floor(ctx.since()));
      h += '<h2>🗣️ النقاش</h2><div class="timer" id="spyTimer">' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '</div>' +
        '<p class="hint">اسألوا بعض أسئلة عن المكان بالدور. الجاسوس لازم يتجنب الانكشاف، والباقي لازم يلمّحوا بدون كشف المكان.</p>' +
        '<button class="btn" data-reveal="1">' + (reveal ? (isSpy ? '🕵️ أنت الجاسوس' : '📍 ' + SPY_LOCS[s.loc]) : '👁️ تذكير بدوري') + '</button>' +
        '<button class="btn warn" data-vote="1">🗳️ ابدأوا التصويت</button>';
      if (isSpy) h += '<details class="guess"><summary>🎯 عرفت المكان؟ خمّن (مجازفة!)</summary><div class="locs">' + SPY_LOCS.map((l, i) => '<button class="chip" data-guess="' + i + '">' + l + '</button>').join('') + '</div></details>';
      clearInterval(root._tm); root._tm = setInterval(() => { const el = document.getElementById('spyTimer'); if (!el) { clearInterval(root._tm); return; } const l = Math.max(0, s.rem - Math.floor(ctx.since())); el.textContent = Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0'); }, 1000);
    } else if (s.phase === 'vote') {
      h += '<h2>🗳️ من هو الجاسوس؟</h2>';
      if (s.votes[me]) h += '<p class="hint">صوّتَّ لـ ' + nameOf(s.votes[me]) + ' — بانتظار الباقي (' + Object.keys(s.votes).length + '/' + s.ids.length + ')</p>';
      else h += '<div class="list">' + s.ids.filter(i => i !== me).map(i => '<button class="btn" data-cast="' + esc(i) + '">' + nameOf(i) + '</button>').join('') + '</div>';
    } else {
      h += '<h2>' + (s.winner === 'town' ? '🎉 فاز المحققون' : '🕵️ فاز الجاسوس') + '</h2><p>' + esc(s.why) + '</p><p>الجاسوس: <b>' + nameOf(s.spy) + '</b><br>المكان: <b>' + SPY_LOCS[s.loc] + '</b></p>' +
        (ctx.isHost ? '<button class="btn" data-again="1">🔁 جولة جديدة</button>' : '<div class="hint">بانتظار المضيف لجولة جديدة</div>');
    }
    root.innerHTML = h + '</div>';
    root.onclick = e => {
      const t = e.target.closest('button,summary'); if (!t) return;
      if (t.dataset.reveal) { root._reveal = root._reveal === s.pid ? null : s.pid; Spy.render(root, s, ctx); return; }
      if (t.dataset.ready) ctx.send({ t: 'ready' });
      if (t.dataset.vote) ctx.send({ t: 'vote' });
      if (t.dataset.cast) ctx.send({ t: 'cast', target: t.dataset.cast });
      if (t.dataset.guess) ctx.send({ t: 'guess', loc: +t.dataset.guess });
      if (t.dataset.again) ctx.send({ t: 'again' });
    };
  }
};

/* ======================= أربعة في صف ======================= */
const Connect4 = {
  id: 'c4', name: 'أربعة في صف', icon: '🔴', minP: 2, maxP: 2, bot: true,
  desc: 'اسقط 4 قطع متتالية قبل خصمك',
  create(players) { const p = players.slice(0, 2); return { pid: 0, p: p.map(x => x.id), names: p.map(x => x.name), bot: p.map(x => !!x.bot), board: new Array(42).fill(-1), turn: 0, winner: null, line: [], last: -1 }; },
  drop(b, col, who) { for (let r = 5; r >= 0; r--) if (b[r * 7 + col] === -1) { b[r * 7 + col] = who; return r * 7 + col; } return -1; },
  find(b, who) {
    const D = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of D) {
      const L = []; for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr > 5 || cc < 0 || cc > 6 || b[rr * 7 + cc] !== who) break; L.push(rr * 7 + cc); }
      if (L.length === 4) return L;
    }
    return null;
  },
  apply(s, pid, a) {
    if (a.t === 'again' && s.winner !== null) { Object.assign(s, this.create(s.p.map((id, i) => ({ id, name: s.names[i], bot: s.bot[i] }))), { pid: s.pid + 1 }); return true; }
    if (a.t !== 'drop' || s.winner !== null) return false;
    if (s.p[s.turn] !== pid) return false;
    const pos = this.drop(s.board, a.col | 0, s.turn); if (pos < 0) return false;
    s.last = pos; const L = this.find(s.board, s.turn);
    if (L) { s.winner = s.turn; s.line = L; } else if (s.board.every(x => x !== -1)) s.winner = 'draw'; else s.turn = 1 - s.turn;
    s.pid++; return true;
  },
  score(b, who) {
    let sc = 0; const opp = 1 - who;
    for (let r = 0; r < 6; r++) if (b[r * 7 + 3] === who) sc += 3;
    const D = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of D) {
      let m = 0, o = 0, e = 0, ok = true;
      for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr > 5 || cc < 0 || cc > 6) { ok = false; break; } const v = b[rr * 7 + cc]; if (v === who) m++; else if (v === opp) o++; else e++; }
      if (!ok) continue; if (m === 4) sc += 1000; else if (m === 3 && e === 1) sc += 5; else if (m === 2 && e === 2) sc += 2; if (o === 3 && e === 1) sc -= 4;
    }
    return sc;
  },
  mm(b, depth, alpha, beta, turn, me) {
    const cols = [3, 2, 4, 1, 5, 0, 6].filter(c => b[c] === -1);
    if (this.find(b, me)) return 100000 + depth; if (this.find(b, 1 - me)) return -100000 - depth;
    if (!cols.length) return 0; if (depth === 0) return this.score(b, me) - this.score(b, 1 - me);
    let best = turn === me ? -Infinity : Infinity;
    for (const c of cols) {
      const pos = this.drop(b, c, turn); const v = this.mm(b, depth - 1, alpha, beta, 1 - turn, me); b[pos] = -1;
      if (turn === me) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
      if (alpha >= beta) break;
    }
    return best;
  },
  after(s) {
    if (s.winner !== null || !s.bot[s.turn]) return false;
    const b = s.board.slice(), me = s.turn; let bestC = -1, bestV = -Infinity;
    for (const c of [3, 2, 4, 1, 5, 0, 6]) { if (b[c] !== -1) continue; const pos = this.drop(b, c, me); const v = this.mm(b, 4, -Infinity, Infinity, 1 - me, me) + Math.random() * 0.5; b[pos] = -1; if (v > bestV) { bestV = v; bestC = c; } }
    if (bestC < 0) return false;
    this.apply(s, s.p[me], { t: 'drop', col: bestC }); return true;
  },
  render(root, s, ctx) {
    const mi = s.p.indexOf(ctx.me), myTurn = s.turn === mi && s.winner === null;
    let status;
    if (s.winner === null) status = myTurn ? 'دورك! اختر عموداً' : (s.bot[s.turn] ? '🤖 الكمبيوتر يفكر...' : 'دور ' + esc(s.names[s.turn]));
    else if (s.winner === 'draw') status = '🤝 تعادل'; else status = s.winner === mi ? '🏆 فزت!' : (mi < 0 ? 'فاز ' + esc(s.names[s.winner]) : '😢 خسرت');
    let cells = '';
    for (let i = 0; i < 42; i++) { const v = s.board[i]; cells += '<div class="cell ' + (v === 0 ? 'r' : v === 1 ? 'y' : '') + (s.line.includes(i) ? ' win' : '') + (i === s.last ? ' last' : '') + '"></div>'; }
    let cols = ''; for (let c = 0; c < 7; c++) cols += '<button class="colbtn" data-c="' + c + '"' + (myTurn && s.board[c] === -1 ? '' : ' disabled') + '>▼</button>';
    root.innerHTML = '<div class="c4"><div class="board"><div class="side ' + (s.turn === 0 && s.winner === null ? 'on' : '') + '"><b>🔴 ' + esc(s.names[0]) + (s.p[0] === ctx.me ? ' (أنت)' : '') + '</b></div><div class="side ' + (s.turn === 1 && s.winner === null ? 'on' : '') + '"><b>🟡 ' + esc(s.names[1]) + (s.p[1] === ctx.me ? ' (أنت)' : '') + '</b></div></div><div class="status">' + status + '</div>' +
      '<div class="c4wrap"><div class="colrow">' + cols + '</div><div class="grid7">' + cells + '</div></div>' +
      (s.winner !== null ? (ctx.isHost ? '<button class="btn" data-again="1">🔁 جولة جديدة</button>' : '<div class="hint">بانتظار المضيف</div>') : '') + '</div>';
    root.onclick = e => { const b = e.target.closest('[data-c]'); if (b && !b.disabled) ctx.send({ t: 'drop', col: +b.dataset.c }); if (e.target.closest('[data-again]')) ctx.send({ t: 'again' }); };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = { Penalty, Spy, Connect4, SPY_LOCS };
