// DOM rendering. The only file that touches the DOM or localStorage (docs/ARCHITECTURE.md).
(function () {
  'use strict';
  var EXAMS = window.LEARN_QUIZ_EXAMS || [];
  var Q = window.QuizCore;
  var app = document.getElementById('app');
  var params = new URLSearchParams(location.search);
  var seedParam = params.get('seed');
  var random = Q.rng(seedParam !== null ? Number(seedParam) : Math.floor(Math.random() * 2 ** 32));
  var esc = Q.escapeHtml;
  var md = Q.renderInline;

  // '?v=<hash>' on the deployed site, '' locally (scripts/version-assets.mjs).
  var VERSION = new URL(document.currentScript.src).search;
  var EXAM_KEY = 'learn-quiz.exam';
  var DEFAULT_EXAM = 'AI-200';
  var DATA = null;            // data of the selected exam
  var moduleById = {};
  var pathById = {};
  var knownIds = [];
  var session = null;
  var lastScope = 'all';
  var lastCount = Number(params.get('count')) || 0; // 0 = all questions in the scope

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      if (value === null) { localStorage.removeItem(key); return null; }
      localStorage.setItem(key, value);
    } catch (e) { /* storage unavailable (private mode, file:// policies) */ }
    return null;
  }

  /** Modal question. "Keep" has the focus, so Enter and Escape both leave everything as it is. */
  function confirmDialog(title, text, yesLabel, noLabel, onYes) {
    var d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'dialog-title');
    d.innerHTML = '<h2 id="dialog-title">' + esc(title) + '</h2><p>' + esc(text) + '</p>' +
      '<div class="actions"><button class="primary" autofocus>' + esc(noLabel) + '</button>' +
      '<button class="danger">' + esc(yesLabel) + '</button></div>';
    d.querySelector('.primary').onclick = function () { d.close(); };
    d.querySelector('.danger').onclick = function () { d.close(); onYes(); };
    d.onclose = function () { d.remove(); };
    document.body.appendChild(d);
    d.showModal();
  }

  function examEntry(code) {
    for (var i = 0; i < EXAMS.length; i++) if (EXAMS[i].exam === code) return EXAMS[i];
    return null;
  }

  function initialExam() {
    var candidates = [(params.get('exam') || '').toUpperCase(), store(EXAM_KEY), DEFAULT_EXAM];
    for (var i = 0; i < candidates.length; i++) if (candidates[i] && examEntry(candidates[i])) return candidates[i];
    return EXAMS.length ? EXAMS[0].exam : null;
  }

  /** Loads app/data/<EXAM>.js once via a script tag (works on file:// and over HTTP). */
  function loadExam(code, done) {
    var cache = window.LEARN_QUIZ_DATA || {};
    if (cache[code]) { done(cache[code]); return; }
    app.innerHTML = '<p class="lead" data-testid="loading">Loading ' + esc(code) + ' …</p>';
    var s = document.createElement('script');
    s.src = 'data/' + encodeURIComponent(code) + '.js' + VERSION;
    s.onload = function () { done((window.LEARN_QUIZ_DATA || {})[code]); };
    s.onerror = function () {
      app.innerHTML = '<div class="card"><p data-testid="load-error">Could not load the questions for ' + esc(code) +
        '. Check that <code>app/data/' + esc(code) + '.js</code> exists (run <code>npm run import</code>).</p></div>';
    };
    document.head.appendChild(s);
  }

  function selectExam(code, then) {
    loadExam(code, function (data) {
      DATA = data;
      moduleById = {}; pathById = {};
      DATA.modules.forEach(function (m) { moduleById[m.uid] = m; });
      DATA.learningPaths.forEach(function (lp) { pathById[lp.uid] = lp; });
      knownIds = DATA.questions.map(function (q) { return q.id; });
      store(EXAM_KEY, code);
      migrateLegacyMistakes();
      document.title = code + ' practice quiz · Learn Module Quiz';
      renderFooter();
      then();
    });
  }

  function renderFooter() {
    document.getElementById('footer').innerHTML =
      '<p data-testid="attribution">Questions and explanations: ' +
      '<a href="https://learn.microsoft.com/training/" target="_blank" rel="noopener">Microsoft Learn</a> ' +
      '(<a href="https://github.com/MicrosoftDocs/learn" target="_blank" rel="noopener">MicrosoftDocs/learn</a>), ' +
      'licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. ' +
      (DATA ? 'Imported ' + esc(DATA.generatedAt.slice(0, 10)) + '. ' : '') + 'Not affiliated with Microsoft.</p>';
  }

  function examOptions(current) {
    return EXAMS.map(function (e) {
      return '<option value="' + esc(e.exam) + '"' + (e.exam === current ? ' selected' : '') + '>' +
        esc(e.exam) + ' · ' + esc(e.title) + ' (' + e.questions + ' questions)</option>';
    }).join('');
  }

  function scopeOptions() {
    var html = '<option value="all">All learning paths (' + DATA.questions.length + ')</option>';
    DATA.learningPaths.forEach(function (lp) {
      var n = Q.selectPool(DATA.questions, 'path:' + lp.uid).length;
      html += '<optgroup label="' + esc(lp.title) + '">' +
        '<option value="path:' + esc(lp.uid) + '">' + esc(lp.title) + ', all modules (' + n + ')</option>';
      DATA.modules.filter(function (m) { return m.learningPath === lp.uid; }).forEach(function (m) {
        var k = Q.selectPool(DATA.questions, 'module:' + m.uid).length;
        html += '<option value="module:' + esc(m.uid) + '"> ' + esc(m.title) + ' (' + k + ')</option>';
      });
      html += '</optgroup>';
    });
    return html;
  }

  function renderStart() {
    session = null;
    var entry = examEntry(DATA.exam);
    var saved = loadSession();
    var partial = entry && entry.modulesTotal > entry.modules;
    app.innerHTML =
      '<h1 data-testid="title">' + esc(DATA.exam) + ' practice quiz</h1>' +
      '<p class="lead">' + esc(DATA.title) + '. ' + DATA.questions.length + ' module assessment questions from ' +
      DATA.modules.length + ' Microsoft Learn modules, shuffled every time.' +
      (partial ? ' <span data-testid="coverage">Covers ' + entry.modules + ' of ' + entry.modulesTotal +
        ' modules; the others have no public assessment.</span>' : '') + '</p>' +
      continueCard(saved) +
      '<div class="card" data-testid="new-quiz-card"><h2>New quiz</h2>' +
      '<div class="field"><label for="exam">Exam</label>' +
      '<select id="exam" data-testid="exam">' + examOptions(DATA.exam) + '</select></div>' +
      '<div class="field"><label for="scope">Questions from</label>' +
      '<select id="scope" data-testid="scope">' + scopeOptions() + '</select></div>' +
      '<div class="field"><label for="count">Number of questions</label>' +
      '<input id="count" data-testid="count" type="number" min="1" style="width:8em">' +
      '<span class="lead" style="margin:0" data-testid="available"></span></div>' +
      '<div class="actions">' +
      '<button' + (saved ? '' : ' class="primary"') + ' data-testid="start">Start quiz</button>' +
      '</div></div>' +
      '<div class="card" data-testid="mistakes-card"><h2>Mistakes</h2>' +
      '<p class="hint">Questions you answered wrong in any ' + esc(DATA.exam) + ' quiz. A correct answer removes them.</p>' +
      '<div class="actions">' + mistakesButton() +
      (loadMistakes().length ? '<button data-testid="clear-mistakes">Clear mistakes</button>' : '') +
      '</div></div>';

    var examEl = app.querySelector('[data-testid=exam]');
    var scopeEl = app.querySelector('[data-testid=scope]');
    var countEl = app.querySelector('[data-testid=count]');
    var availEl = app.querySelector('[data-testid=available]');
    examEl.onchange = function () {
      lastScope = 'all';
      lastCount = 0;
      selectExam(examEl.value, renderStart);
    };
    scopeEl.value = lastScope;
    if (scopeEl.value !== lastScope) scopeEl.value = 'all';
    function refresh(resetCount) {
      var n = Q.selectPool(DATA.questions, scopeEl.value).length;
      countEl.max = String(n);
      if (resetCount || !countEl.value) countEl.value = String(lastCount && lastCount < n ? lastCount : n);
      availEl.textContent = n + ' available';
    }
    scopeEl.onchange = function () { lastCount = 0; refresh(true); };
    refresh(true);

    app.querySelector('[data-testid=start]').onclick = function () {
      startQuiz(scopeEl.value, Number(countEl.value));
    };
    if (saved) {
      app.querySelector('[data-testid=continue]').onclick = function () { continueQuiz(saved.session); };
      app.querySelector('[data-testid=discard]').onclick = function () {
        confirmDialog('Discard this unfinished quiz?', 'Its progress cannot be restored. Your saved mistakes are kept.',
          'Discard quiz', 'Keep quiz', function () { store(sessionKey(), null); renderStart(); });
      };
    }
    wireMistakes();
  }

  function startQuiz(scope, count) {
    var pool = Q.selectPool(DATA.questions, scope);
    if (!pool.length) return;
    if (scope.indexOf('ids:') === 0) {
      session = Q.createSession(pool, { random: random });
      session.practice = true;
      renderQuestion();
      return;
    }
    lastScope = scope;
    lastCount = count > 0 && count < pool.length ? count : 0;
    session = Q.createSession(pool, { random: random, count: Math.max(1, Math.min(count || pool.length, pool.length)) });
    renderQuestion();
  }

  /** Shows question `at` (default: the current one). Answered questions are shown read-only. */
  function renderQuestion(at) {
    if (at === undefined) at = session.index;
    var item = session.items[at];
    var q = item.question;
    var total = session.items.length;
    var type = q.multi ? 'checkbox' : 'radio';
    var choices = item.order.map(function (ci, pos) {
      return '<label class="choice" data-testid="choice" data-choice-index="' + ci + '">' +
        '<input type="' + type + '" name="choice" value="' + ci + '" id="c' + pos + '">' +
        '<span><span class="ctext">' + md(q.choices[ci].text) + '</span></span></label>';
    }).join('');
    app.innerHTML =
      '<div class="meta"><span data-testid="progress">Question ' + (at + 1) + ' of ' + total + '</span>' +
      '<span class="pill">' + esc(DATA.exam) + ' · ' + esc(pathById[q.learningPath].title) + '</span></div>' +
      '<div class="bar"><span style="width:' + (100 * at / total) + '%"></span></div>' +
      '<div class="card" data-testid="question" data-question-id="' + esc(q.id) + '">' +
      '<p class="qtext" data-testid="question-text">' + md(q.text) + '</p>' +
      (q.multi ? '<p class="lead" style="margin:-8px 0 12px">Select all that apply.</p>' : '') +
      '<div class="choices">' + choices + '</div>' +
      '<div data-testid="feedback"></div>' +
      '<div class="actions">' +
      '<button class="primary" data-testid="submit" disabled>Check answer</button>' +
      '<button class="primary" data-testid="next" hidden>' +
      (at === total - 1 ? 'See results' : 'Next question') + '</button>' +
      (at > 0 ? '<button data-testid="back">Back</button>' : '') +
      '<button class="to-start" data-testid="to-start">Start page</button>' +
      '</div>' +
      '<p class="src">Module: <a data-testid="source-link" target="_blank" rel="noopener" href="' +
      esc(moduleById[q.module].unitUrl) + '">' + esc(moduleById[q.module].title) + '</a></p>' +
      '</div>';

    var inputs = app.querySelectorAll('input[name=choice]');
    var submit = app.querySelector('[data-testid=submit]');
    var nextBtn = app.querySelector('[data-testid=next]');
    app.querySelector('[data-testid=to-start]').onclick = renderStart;
    var backBtn = app.querySelector('[data-testid=back]');
    if (backBtn) backBtn.onclick = function () { renderQuestion(at - 1); window.scrollTo(0, 0); };
    inputs.forEach(function (input) {
      input.onchange = function () {
        submit.disabled = !app.querySelector('input[name=choice]:checked');
      };
    });
    submit.onclick = function () {
      var selected = Array.prototype.filter.call(inputs, function (i) { return i.checked; })
        .map(function (i) { return Number(i.value); });
      if (!selected.length) return;
      onAnswered(item, Q.answer(session, selected));
      saveSession();
      showAnswered();
    };
    function showAnswered() {
      showFeedback(item);
      submit.hidden = true;
      nextBtn.hidden = false;
      nextBtn.focus();
    }
    if (item.answer) showAnswered();
    nextBtn.onclick = function () {
      if (at < session.index) renderQuestion(at + 1);
      else if (Q.next(session)) renderQuestion();
      else finish();
      window.scrollTo(0, 0);
    };
  }

  function showFeedback(item) {
    var q = item.question;
    app.querySelectorAll('[data-testid=choice]').forEach(function (label) {
      var ci = Number(label.dataset.choiceIndex);
      var c = q.choices[ci];
      var picked = item.answer.selected.indexOf(ci) >= 0;
      label.querySelector('input').checked = picked;
      label.querySelector('input').disabled = true;
      if (c.correct) label.classList.add('correct');
      else if (picked) label.classList.add('wrong');
      if (c.explanation) {
        label.querySelector('span').insertAdjacentHTML('beforeend',
          '<span class="expl" data-testid="explanation">' + md(c.explanation) + '</span>');
      }
    });
    app.querySelector('[data-testid=feedback]').innerHTML = item.answer.correct
      ? '<p class="verdict ok" data-testid="verdict">Correct</p>'
      : '<p class="verdict bad" data-testid="verdict">Incorrect</p>';
  }

  // --- Unfinished quiz (persisted in localStorage, one per exam) --------------
  // Saved with each answer, so a new quiz replaces the saved one only once it has an answer.
  // Practicing mistakes is not saved: the mistakes list already holds what is left to do.
  function sessionKey() { return 'learn-quiz.session.' + DATA.exam; }
  function saveSession() { if (!session.practice) store(sessionKey(), JSON.stringify(Q.serializeSession(session))); }
  function loadSession() {
    try { return Q.restoreSession(JSON.parse(store(sessionKey())), DATA.questions); } catch (e) { return null; }
  }
  function continueQuiz(saved) {
    session = saved;
    if (session.index < session.items.length) renderQuestion();
    else finish();
    window.scrollTo(0, 0);
  }
  function continueCard(saved) {
    if (!saved) return '';
    var total = saved.session.items.length;
    var done = saved.session.index >= total;
    var r = Q.summarize(saved.session, []);
    return '<div class="card" data-testid="continue-card"><h2>Unfinished quiz</h2>' +
      '<p data-testid="continue-info">' + (done
        ? 'All questions answered, ' + r.correct + ' of ' + r.total + ' correct.'
        : 'Question ' + (saved.session.index + 1) + ' of ' + total +
          (r.total ? ', ' + r.correct + ' of ' + r.total + ' correct so far.' : '.')) + '</p>' +
      (saved.dropped ? '<p class="hint" data-testid="continue-dropped">' + saved.dropped +
        (saved.dropped === 1 ? ' question' : ' questions') +
        ' changed on Microsoft Learn since you started and will be left out.</p>' : '') +
      '<p class="hint">Starting a new quiz replaces this one after your first answer.</p>' +
      '<div class="actions"><button class="primary" data-testid="continue">' +
      (done ? 'See results' : 'Continue quiz') + '</button>' +
      '<button data-testid="discard">Discard quiz</button></div></div>';
  }

  // --- Mistakes (persisted in localStorage, one list per exam) ----------------
  var LEGACY_MISTAKES_KEY = 'ai200-quiz.mistakes.v1';
  function mistakesKey() { return 'learn-quiz.mistakes.' + DATA.exam; }

  /** One-time move of the pre-multi-exam AI-200 list to its per-exam key. */
  function migrateLegacyMistakes() {
    if (DATA.exam !== 'AI-200') return;
    var legacy = store(LEGACY_MISTAKES_KEY);
    if (!legacy) return;
    if (!store(mistakesKey())) store(mistakesKey(), legacy);
    try { localStorage.removeItem(LEGACY_MISTAKES_KEY); } catch (e) { /* ignore */ }
  }
  function loadMistakes() {
    try {
      var list = JSON.parse(store(mistakesKey()) || '[]');
      return Array.isArray(list) ? list.filter(function (id) { return knownIds.indexOf(id) >= 0; }) : [];
    } catch (e) { return []; }
  }
  function saveMistakes(list) { store(mistakesKey(), JSON.stringify(list)); }
  function onAnswered(item, correct) {
    saveMistakes(Q.updateMistakes(loadMistakes(), item.question.id, correct, knownIds));
  }
  function mistakesButton() {
    var n = loadMistakes().length;
    return '<button data-testid="practice-mistakes"' + (n ? '' : ' disabled') + '>' +
      'Practice mistakes (<span data-testid="mistakes-count">' + n + '</span>)</button>';
  }
  function wireMistakes() {
    var btn = app.querySelector('[data-testid=practice-mistakes]');
    if (btn) btn.onclick = function () { startQuiz('ids:' + loadMistakes().join(','), 0); };
    var clear = app.querySelector('[data-testid=clear-mistakes]');
    if (clear) clear.onclick = function () {
      confirmDialog('Clear all saved ' + DATA.exam + ' mistakes?', 'The list cannot be restored.',
        'Clear mistakes', 'Keep mistakes', function () { saveMistakes([]); renderStart(); });
    };
  }

  function finish() {
    if (!session.practice) store(sessionKey(), null);
    renderResults(Q.summarize(session, DATA.learningPaths));
  }

  function renderResults(r) {
    var rows = r.byPath.map(function (p) {
      return '<tr data-testid="path-row"><td>' + esc(p.title) + '</td>' +
        '<td class="num">' + p.correct + ' / ' + p.total + '</td>' +
        '<td class="num">' + Math.round((100 * p.correct) / p.total) + '%</td></tr>';
    }).join('');
    app.innerHTML =
      '<h1>' + esc(DATA.exam) + ' results</h1>' +
      '<div class="card" data-testid="results">' +
      '<div class="score" data-testid="score">' + r.correct + ' / ' + r.total + '</div>' +
      '<p class="lead" data-testid="percent">' + r.percent + '% correct</p>' +
      '<table><thead><tr><th>Learning path</th><th class="num">Correct</th><th class="num">Score</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<div class="actions"><button class="primary" data-testid="restart">New quiz</button>' +
      mistakesButton() + '</div>' +
      '</div>';
    session = null;
    app.querySelector('[data-testid=restart]').onclick = renderStart;
    wireMistakes();
  }

  // Enter submits the answer, or goes to the next question. Focused buttons and links keep their own Enter.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !session || /^(BUTTON|A)$/.test(document.activeElement.tagName)) return;
    var btn = app.querySelector('[data-testid=submit]:not([hidden]):not([disabled]), [data-testid=next]:not([hidden])');
    if (btn) { e.preventDefault(); btn.click(); }
  });

  renderFooter();
  var first = initialExam();
  if (!first) {
    app.innerHTML = '<div class="card"><p data-testid="load-error">No exam data found. Run <code>npm run import</code>.</p></div>';
  } else {
    selectExam(first, renderStart);
  }
})();
