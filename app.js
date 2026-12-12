// Тренажёр: проход по всем вопросам, затем повторные попытки только по ошибкам — пока всё не будет верно.
(function () {
  'use strict';
  var QS = window.QUESTIONS || [];
  var BY_ID = {};
  QS.forEach(function (q) { BY_ID[q.id] = q; });
  var KEY = 'technolead-trainer-v1';
  var PAGE = 10;
  var app = document.getElementById('app');
  var selected = {};          // выбранный, но ещё не отправленный вариант (в памяти)
  var view = location.hash === '#progress' ? 'progress' : 'course';
  var justCompleted = false;

  // ---------- Иконки ----------
  var I = {
    home: '<svg viewBox="0 0 576 512"><path d="M280 148L96 300v164c0 9 7 16 16 16h112V368h128v112h112c9 0 16-7 16-16V300L296 148a12 12 0 0 0-16 0zM571 251l-83-69V44c0-7-5-12-12-12h-56c-7 0-12 5-12 12v72l-90-74a48 48 0 0 0-61 0L5 251a12 12 0 0 0-2 17l26 31a12 12 0 0 0 17 2L280 107a12 12 0 0 1 16 0l234 194a12 12 0 0 0 17-2l26-31a12 12 0 0 0-2-17z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    left: '<svg viewBox="0 0 320 512"><path d="M34 239L228 45c9-9 25-9 34 0l23 23c9 9 9 24 0 34L131 256l154 154c9 10 9 25 0 34l-23 23c-9 9-25 9-34 0L34 273c-9-9-9-25 0-34z"/></svg>',
    right: '<svg viewBox="0 0 320 512"><path d="M286 273L92 467c-9 9-25 9-34 0l-23-23c-9-9-9-24 0-34l154-154L35 102c-9-10-9-25 0-34l23-23c9-9 25-9 34 0l194 194c9 9 9 25 0 34z"/></svg>',
    book: '<svg class="book" viewBox="0 0 448 512"><path d="M448 360V24c0-13-11-24-24-24H96C43 0 0 43 0 96v320c0 53 43 96 96 96h328c13 0 24-11 24-24v-16c0-7-3-14-9-19-4-15-4-59 0-74 6-4 9-11 9-18zM128 134c0-3 3-6 6-6h212c3 0 6 3 6 6v20c0 3-3 6-6 6H134c-3 0-6-3-6-6v-20zm0 64c0-3 3-6 6-6h212c3 0 6 3 6 6v20c0 3-3 6-6 6H134c-3 0-6-3-6-6v-20zm253 250H96c-18 0-32-14-32-32s14-32 32-32h285c-2 17-2 47 0 64z"/></svg>',
    check: '<svg class="chk" viewBox="0 0 512 512"><path d="M174 439L7 273c-10-10-10-26 0-36l36-36c10-10 26-10 36 0l113 112L433 72c10-10 26-10 36 0l36 36c10 10 10 26 0 36L210 439c-10 10-26 10-36 0z"/></svg>',
    ok: '<svg class="ok" viewBox="0 0 512 512"><path d="M174 439L7 273c-10-10-10-26 0-36l36-36c10-10 26-10 36 0l113 112L433 72c10-10 26-10 36 0l36 36c10 10 10 26 0 36L210 439c-10 10-26 10-36 0z"/></svg>',
    bad: '<svg class="bad" viewBox="0 0 352 512"><path d="M243 256l100-100c12-12 12-32 0-44l-22-22c-12-12-32-12-44 0L176 189 76 89c-12-12-32-12-44 0L10 111c-12 12-12 32 0 44l100 100L10 356c-12 12-12 32 0 44l22 22c12 12 32 12 44 0l100-100 100 100c12 12 32 12 44 0l22-22c12-12 12-32 0-44L243 256z"/></svg>',
    bm: '<svg viewBox="0 0 10 12"><path d="M1 1h8v10L5 8 1 11z"/></svg>'
  };

  // ---------- Состояние ----------
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function newRound(ids) {
    var perm = {};
    ids.forEach(function (id) { perm[id] = shuffle([0, 1, 2, 3]); });
    return { queue: shuffle(ids), perm: perm, ans: {}, page: 0 };
  }
  function fresh() {
    var r = newRound(QS.map(function (q) { return q.id; }));
    return { round: 1, queue: r.queue, perm: r.perm, ans: r.ans, page: 0, history: [], ever: {}, finished: false, bookmarks: {} };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (!s || !Array.isArray(s.queue)) return fresh();
      // убираем вопросы, которых больше нет в базе
      s.queue = s.queue.filter(function (id) { return BY_ID[id]; });
      // в первой попытке добавляем новые вопросы базы
      if (s.round === 1) {
        QS.forEach(function (q) { if (s.queue.indexOf(q.id) < 0) { s.queue.push(q.id); s.perm[q.id] = shuffle([0, 1, 2, 3]); } });
      }
      s.queue.forEach(function (id) { if (!s.perm[id]) s.perm[id] = shuffle([0, 1, 2, 3]); });
      if (!s.queue.length) return fresh();
      s.ever = s.ever || {}; s.history = s.history || []; s.bookmarks = s.bookmarks || {};
      return s;
    } catch (e) { return fresh(); }
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  save();

  function units() { return Math.max(1, Math.ceil(S.queue.length / PAGE)); }
  function pageIds(p) { return S.queue.slice(p * PAGE, p * PAGE + PAGE); }
  function answeredCount(ids) { return ids.filter(function (id) { return S.ans[id]; }).length; }
  function roundStats() {
    var ok = 0, bad = 0;
    S.queue.forEach(function (id) { var a = S.ans[id]; if (a) { if (a.ok) ok++; else bad++; } });
    return { total: S.queue.length, ok: ok, bad: bad, left: S.queue.length - ok - bad };
  }
  function roundComplete() { return answeredCount(S.queue) === S.queue.length; }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ---------- Отрисовка ----------
  function render() {
    document.querySelectorAll('.course-tabs .tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-tab') === view);
    });
    if (view === 'progress') return renderProgress();
    renderCourse();
  }

  function renderCourse() {
    if (S.page >= units()) S.page = units() - 1;
    var p = S.page, n = units(), ids = pageIds(p), st = roundStats();
    var from = p * PAGE + 1, to = p * PAGE + ids.length;
    var h = '';
    h += '<div class="crumbs-row"><div class="crumbs">' + I.home + '<a data-go="course">Курс</a><span class="sep">/</span><a data-go="course">Итоговый тренажёр</a><span class="sep">/</span><a data-go="course">Попытка №' + S.round + '</a></div>' +
         '<button class="icon-btn" title="Прогресс" data-go="progress">' + I.clock + '</button></div>';
    h += '<div class="sequence"><div class="seq-nav">';
    h += '<button class="seq-btn seq-prev" data-unit="' + (p - 1) + '"' + (p === 0 ? ' disabled' : '') + '>' + I.left + '<span class="lbl">Назад</span></button><div class="seq-units">';
    for (var u = 0; u < n; u++) {
      var uids = pageIds(u), done = answeredCount(uids) === uids.length;
      h += '<button class="unit' + (u === p ? ' active' : '') + (done ? ' complete' : '') + '" data-unit="' + u + '" title="Вопросы ' + (u * PAGE + 1) + '–' + (u * PAGE + uids.length) + '">' + I.book + (done ? I.check : '') + '</button>';
    }
    h += '</div><button class="seq-btn seq-next" data-unit="' + (p + 1) + '"' + (p >= n - 1 ? ' disabled' : '') + '><span class="lbl">Далее</span>' + I.right + '</button></div>';
    h += '<div class="seq-body"><div class="unit-inner">';
    h += '<h2 class="unit-title">Итоговый тренажёр. Попытка №' + S.round + '</h2>';
    h += '<button class="bookmark' + (S.bookmarks[S.round + ':' + p] ? ' on' : '') + '" data-bm="' + S.round + ':' + p + '">' + I.bm + (S.bookmarks[S.round + ':' + p] ? 'Страница в закладках' : 'Добавить страницу в закладки') + '</button>';
    h += '<p class="round-banner">' + (S.round === 1 ? 'Все вопросы' : 'Только вопросы с ошибками из попытки №' + (S.round - 1)) +
         ' · вопросы ' + from + '–' + to + ' из ' + st.total + ' · верно: ' + st.ok + ', неверно: ' + st.bad + ', осталось: ' + st.left + '</p>';
    if (roundComplete()) h += summaryHtml();
    ids.forEach(function (id) { h += problemHtml(id); });
    h += '<div class="bottom-nav"><button data-unit="' + (p - 1) + '"' + (p === 0 ? ' disabled' : '') + '>' + I.left + 'Назад</button>' +
         '<button data-unit="' + (p + 1) + '"' + (p >= n - 1 ? ' disabled' : '') + '>Далее' + I.right + '</button></div>';
    if (!roundComplete() && p === n - 1 && st.left > 0) {
      h += '<p class="saved-note" style="text-align:center">Чтобы завершить попытку, ответьте на все вопросы: осталось ' + st.left + '. Неотвеченные вопросы есть на страницах: ' + unansweredUnits().join(', ') + '.</p>';
    }
    h += '</div></div></div>';
    app.innerHTML = h;
    if (justCompleted) {
      justCompleted = false;
      var sm = app.querySelector('.summary');
      if (sm) sm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function unansweredUnits() {
    var r = [];
    for (var u = 0; u < units(); u++) { var ids = pageIds(u); if (answeredCount(ids) < ids.length) r.push(u + 1); }
    return r;
  }

  function summaryHtml() {
    var st = roundStats();
    if (st.bad === 0) {
      return '<div class="summary win"><h4>Поздравляем! Все вопросы пройдены</h4>' +
        '<p>Попытка №' + S.round + ': верно ' + st.ok + ' из ' + st.total + '. Ошибок не осталось — тест полностью пройден.</p>' +
        '<p>Всего попыток: ' + S.round + '. Вопросов в базе: ' + QS.length + '.</p>' +
        '<button class="btn-primary" data-act="restart">Пройти все вопросы заново</button></div>';
    }
    return '<div class="summary"><h4>Попытка №' + S.round + ' завершена</h4>' +
      '<p>Верно: <b>' + st.ok + '</b> из ' + st.total + ' (' + Math.round(st.ok * 100 / st.total) + '%). Ошибок: <b>' + st.bad + '</b>.</p>' +
      '<p>Следующая попытка будет только по вопросам с ошибками — так до тех пор, пока все ответы не станут верными.</p>' +
      '<button class="btn-primary" data-act="next">Начать попытку №' + (S.round + 1) + ' (' + st.bad + ' ' + plural(st.bad, 'вопрос', 'вопроса', 'вопросов') + ')</button></div>';
  }

  function plural(n, a, b, c) { var m = n % 10, k = n % 100; if (m === 1 && k !== 11) return a; if (m >= 2 && m <= 4 && (k < 12 || k > 14)) return b; return c; }

  function problemHtml(id) {
    var q = BY_ID[id], a = S.ans[id], perm = S.perm[id], sel = a ? a.c : selected[id];
    var h = '<div class="problem' + (a ? ' locked' : '') + '" data-q="' + id + '">';
    h += '<h3>Вопрос</h3>';
    h += '<div class="points">' + (a ? (a.ok ? '1.0/1.0 point (ungraded)' : '0.0/1.0 point (ungraded)') : '1 point possible (ungraded)') + '</div>';
    h += '<p class="qtext">' + esc(q.q) + '</p><div class="choices">';
    perm.forEach(function (oi) {
      var cls = 'choice';
      if (sel === oi) cls += ' selected';
      if (a && a.c === oi) cls += a.ok ? ' correct' : ' incorrect';
      var showAns = a && !a.ok && a.shown && oi === q.a;
      if (showAns) cls += ' answer-shown';
      h += '<label class="' + cls + '" data-o="' + oi + '"><input type="radio" name="q' + id + '" value="' + oi + '"' + (sel === oi ? ' checked' : '') + (a ? ' disabled' : '') + '>' +
           '<span class="radio"></span><span class="ctext">' + esc(q.o[oi]) + '</span>' + (showAns ? '<span class="tag">Правильный ответ</span>' : '') + '</label>';
    });
    h += '</div>';
    if (a) h += '<div class="status-icon">' + (a.ok ? I.ok : I.bad) + '</div>';
    h += '<div class="actions"><button class="btn-submit' + (!a && sel !== undefined ? ' enabled' : '') + '" data-submit="' + id + '"' + (a || sel === undefined ? ' disabled' : '') + '>Отправить</button>' +
         '<span class="attempts">Вы использовали ' + (a ? 1 : 0) + ' из 1 попытки</span>';
    if (a && !a.ok && !a.shown) h += '<button class="btn-show" data-show="' + id + '">Показать ответ</button>';
    h += '</div>';
    if (a) h += '<div class="notification ' + (a.ok ? 'ok">' + I.ok + 'Верно (1/1 балл)' : 'bad">' + I.bad + 'Неверно (0/1 балл)') + '</div>';
    h += '</div>';
    return h;
  }

  function renderProgress() {
    var st = roundStats(), ever = Object.keys(S.ever).filter(function (id) { return BY_ID[id]; }).length, total = QS.length;
    var h = '<div class="progress-page"><h2>Ваш прогресс</h2><p class="round-banner">Итоговый тренажёр · Технологическое лидерство</p>';
    h += '<h3>Текущая попытка №' + S.round + (S.round === 1 ? ' (все вопросы)' : ' (только ошибки)') + '</h3>';
    h += bar(st.ok, st.bad, st.left);
    h += '<div class="legend"><span><i style="background:#008100"></i>Верно: ' + st.ok + '</span><span><i style="background:#d9534f"></i>Неверно: ' + st.bad + '</span><span><i style="background:#c9d1d9"></i>Без ответа: ' + st.left + '</span></div>';
    h += '<h3>Освоено вопросов (хотя бы раз отвечено верно)</h3>';
    h += bar(ever, 0, total - ever);
    h += '<div class="legend"><span>' + ever + ' из ' + total + ' (' + Math.round(ever * 100 / total) + '%)</span></div>';
    if (S.history.length) {
      h += '<h3>История попыток</h3><table class="rounds"><tr><th>Попытка</th><th>Вопросов</th><th>Верно</th><th>Ошибок</th></tr>';
      S.history.forEach(function (r) { h += '<tr><td>№' + r.round + '</td><td>' + r.total + '</td><td>' + r.ok + '</td><td>' + (r.total - r.ok) + '</td></tr>'; });
      h += '</table>';
    }
    h += '<h3>Управление</h3><p class="saved-note">Прогресс сохраняется автоматически в этом браузере (localStorage).</p>' +
         '<div class="actions"><button class="btn-primary" data-go="course" style="margin-top:0">Продолжить тест</button><button class="btn-outline danger" data-act="reset">Сбросить прогресс</button></div>';
    h += '</div>';
    app.innerHTML = h;
  }
  function bar(g, r, n) {
    var t = g + r + n || 1;
    return '<div class="bar"><span class="g" style="width:' + (g * 100 / t) + '%"></span><span class="r" style="width:' + (r * 100 / t) + '%"></span><span class="n" style="width:' + (n * 100 / t) + '%"></span></div>';
  }

  // ---------- Действия ----------
  function rerenderProblem(id) {
    var el = app.querySelector('.problem[data-q="' + id + '"]');
    if (!el) return render();
    var tmp = document.createElement('div');
    tmp.innerHTML = problemHtml(id);
    el.replaceWith(tmp.firstChild);
  }

  function submit(id) {
    if (S.ans[id] || selected[id] === undefined) return;
    var c = selected[id], ok = c === BY_ID[id].a;
    S.ans[id] = { c: c, ok: ok, shown: false };
    if (ok) S.ever[id] = true;
    delete selected[id];
    save();
    if (roundComplete()) { justCompleted = true; render(); }
    else {
      rerenderProblem(id);
      // обновляем полосу юнитов и счётчики
      var y = window.scrollY; renderCourse(); window.scrollTo(0, y);
    }
  }

  function nextRound() {
    var st = roundStats();
    S.history.push({ round: S.round, total: st.total, ok: st.ok });
    var wrong = S.queue.filter(function (id) { return S.ans[id] && !S.ans[id].ok; });
    var r = newRound(wrong);
    S.round += 1; S.queue = r.queue; S.perm = r.perm; S.ans = {}; S.page = 0; selected = {};
    save(); render(); window.scrollTo(0, 0);
  }

  function goUnit(u) {
    if (u < 0 || u >= units()) return;
    S.page = u; save(); render(); window.scrollTo(0, 0);
  }

  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-unit],[data-submit],[data-show],[data-act],[data-go],[data-bm],.choice');
    if (!t || !app.contains(t)) return;
    if (t.classList.contains('choice')) {
      var pr = t.closest('.problem'), id = pr.getAttribute('data-q');
      if (S.ans[id]) return;
      e.preventDefault();
      selected[id] = +t.getAttribute('data-o');
      rerenderProblem(id);
      return;
    }
    if (t.hasAttribute('data-unit')) return goUnit(+t.getAttribute('data-unit'));
    if (t.hasAttribute('data-submit')) return submit(t.getAttribute('data-submit'));
    if (t.hasAttribute('data-show')) { var sid = t.getAttribute('data-show'); S.ans[sid].shown = true; save(); return rerenderProblem(sid); }
    if (t.hasAttribute('data-bm')) { var k = t.getAttribute('data-bm'); S.bookmarks[k] = !S.bookmarks[k]; save(); return render(); }
    if (t.hasAttribute('data-go')) { view = t.getAttribute('data-go'); history.replaceState(null, '', view === 'progress' ? '#progress' : '#course'); render(); window.scrollTo(0, 0); return; }
    var act = t.getAttribute('data-act');
    if (act === 'next') return nextRound();
    if (act === 'restart' || act === 'reset') {
      if (act === 'reset' && !confirm('Сбросить весь прогресс и начать тест заново?')) return;
      S = fresh(); selected = {}; save(); view = 'course'; history.replaceState(null, '', '#course'); render(); window.scrollTo(0, 0);
    }
  });

  document.querySelectorAll('.course-tabs .tab[data-tab]').forEach(function (t) {
    t.addEventListener('click', function (e) {
      e.preventDefault(); view = t.getAttribute('data-tab');
      history.replaceState(null, '', '#' + view); render(); window.scrollTo(0, 0);
    });
  });

  render();
})();
