// DOM rendering. The only file that touches the DOM or localStorage (docs/ARCHITECTURE.md).
(function () {
  'use strict';
  var DATA = window.AI200_DATA;
  var Q = window.QuizCore;
  var app = document.getElementById('app');
  var params = new URLSearchParams(location.search);
  var seedParam = params.get('seed');
  var random = Q.rng(seedParam !== null ? Number(seedParam) : Math.floor(Math.random() * 2 ** 32));
  var session = null;

  var esc = Q.escapeHtml;
  var md = Q.renderInline;
  var moduleById = {};
  DATA.modules.forEach(function (m) { moduleById[m.uid] = m; });
  var pathById = {};
  DATA.learningPaths.forEach(function (lp) { pathById[lp.uid] = lp; });

  document.getElementById('footer').innerHTML =
    '<p data-testid="attribution">Questions and explanations: ' +
    '<a href="https://learn.microsoft.com/training/" target="_blank" rel="noopener">Microsoft Learn</a> ' +
    '(<a href="https://github.com/MicrosoftDocs/learn" target="_blank" rel="noopener">MicrosoftDocs/learn</a>), ' +
    'licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. ' +
    'Imported ' + esc(DATA.generatedAt.slice(0, 10)) + '. Not affiliated with Microsoft.</p>';

  var lastScope = 'all';
  var lastCount = Number(params.get('count')) || 0; // 0 = all questions in the scope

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
    app.innerHTML =
      '<h1>AI-200 practice quiz</h1>' +
      '<p class="lead">' + DATA.questions.length + ' module assessment questions from ' +
      DATA.modules.length + ' Microsoft Learn modules, shuffled every time.</p>' +
      '<div class="card">' +
      '<div class="field"><label for="scope">Questions from</label>' +
      '<select id="scope" data-testid="scope">' + scopeOptions() + '</select></div>' +
      '<div class="field"><label for="count">Number of questions</label>' +
      '<input id="count" data-testid="count" type="number" min="1" style="width:8em">' +
      '<span class="lead" style="margin:0" data-testid="available"></span></div>' +
      '<div class="actions">' +
      '<button class="primary" data-testid="start">Start quiz</button>' + mistakesButton() +
      (loadMistakes().length ? '<button data-testid="clear-mistakes">Clear mistakes</button>' : '') +
      '</div></div>';

    var scopeEl = app.querySelector('[data-testid=scope]');
    var countEl = app.querySelector('[data-testid=count]');
    var availEl = app.querySelector('[data-testid=available]');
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
    wireMistakes();
  }

  function startQuiz(scope, count) {
    var pool = Q.selectPool(DATA.questions, scope);
    if (!pool.length) return;
    var isMistakes = scope.indexOf('ids:') === 0;
    if (isMistakes) {
      session = Q.createSession(pool, { random: random });
      renderQuestion();
      return;
    }
    lastScope = scope;
    lastCount = count > 0 && count < pool.length ? count : 0;
    session = Q.createSession(pool, { random: random, count: Math.max(1, Math.min(count || pool.length, pool.length)) });
    renderQuestion();
  }

  function renderQuestion() {
    var item = session.items[session.index];
    var q = item.question;
    var total = session.items.length;
    var type = q.multi ? 'checkbox' : 'radio';
    var choices = item.order.map(function (ci, pos) {
      return '<label class="choice" data-testid="choice" data-choice-index="' + ci + '">' +
        '<input type="' + type + '" name="choice" value="' + ci + '" id="c' + pos + '">' +
        '<span><span class="ctext">' + md(q.choices[ci].text) + '</span></span></label>';
    }).join('');
    app.innerHTML =
      '<div class="meta"><span data-testid="progress">Question ' + (session.index + 1) + ' of ' + total + '</span>' +
      '<span class="pill">' + esc(pathById[q.learningPath].title) + '</span></div>' +
      '<div class="bar"><span style="width:' + (100 * session.index / total) + '%"></span></div>' +
      '<div class="card" data-testid="question" data-question-id="' + esc(q.id) + '">' +
      '<p class="qtext" data-testid="question-text">' + md(q.text) + '</p>' +
      (q.multi ? '<p class="lead" style="margin:-8px 0 12px">Select all that apply.</p>' : '') +
      '<div class="choices">' + choices + '</div>' +
      '<div data-testid="feedback"></div>' +
      '<div class="actions">' +
      '<button class="primary" data-testid="submit" disabled>Check answer</button>' +
      '<button class="primary" data-testid="next" hidden>' +
      (session.index === total - 1 ? 'See results' : 'Next question') + '</button>' +
      '</div>' +
      '<p class="src">Module: <a data-testid="source-link" target="_blank" rel="noopener" href="' +
      esc(moduleById[q.module].unitUrl) + '">' + esc(moduleById[q.module].title) + '</a></p>' +
      '</div>';

    var inputs = app.querySelectorAll('input[name=choice]');
    var submit = app.querySelector('[data-testid=submit]');
    var nextBtn = app.querySelector('[data-testid=next]');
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
      showFeedback(item);
      submit.hidden = true;
      nextBtn.hidden = false;
      nextBtn.focus();
    };
    nextBtn.onclick = function () {
      if (Q.next(session)) renderQuestion();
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

  // --- Mistakes (persisted in localStorage) ----------------------------------
  var MISTAKES_KEY = 'ai200-quiz.mistakes.v1';
  var knownIds = DATA.questions.map(function (q) { return q.id; });

  function loadMistakes() {
    try {
      var list = JSON.parse(localStorage.getItem(MISTAKES_KEY) || '[]');
      return Array.isArray(list) ? list.filter(function (id) { return knownIds.indexOf(id) >= 0; }) : [];
    } catch (e) { return []; }
  }
  function saveMistakes(list) {
    try { localStorage.setItem(MISTAKES_KEY, JSON.stringify(list)); } catch (e) { /* storage unavailable */ }
  }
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
    if (clear) clear.onclick = function () { saveMistakes([]); renderStart(); };
  }

  function finish() {
    renderResults(Q.summarize(session, DATA.learningPaths));
  }

  function renderResults(r) {
    var rows = r.byPath.map(function (p) {
      return '<tr data-testid="path-row"><td>' + esc(p.title) + '</td>' +
        '<td class="num">' + p.correct + ' / ' + p.total + '</td>' +
        '<td class="num">' + Math.round((100 * p.correct) / p.total) + '%</td></tr>';
    }).join('');
    app.innerHTML =
      '<h1>Results</h1>' +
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

  // Enter submits the answer, or goes to the next question.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !session) return;
    var btn = app.querySelector('[data-testid=submit]:not([hidden]):not([disabled]), [data-testid=next]:not([hidden])');
    if (btn && document.activeElement !== btn) { e.preventDefault(); btn.click(); }
  });

  renderStart();
})();
