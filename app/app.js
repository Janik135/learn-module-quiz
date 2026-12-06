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

  function renderStart() {
    session = null;
    app.innerHTML =
      '<h1>AI-200 practice quiz</h1>' +
      '<p class="lead">' + DATA.questions.length + ' module assessment questions from ' +
      DATA.modules.length + ' Microsoft Learn modules, shuffled every time.</p>' +
      '<div class="card"><div class="actions" style="margin-top:0">' +
      '<button class="primary" data-testid="start">Start quiz</button></div></div>';
    app.querySelector('[data-testid=start]').onclick = function () {
      session = Q.createSession(DATA.questions, { random: random, count: Number(params.get('count')) || 0 });
      renderQuestion();
    };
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
      '<div class="meta"><span data-testid="progress">Question ' + (session.index + 1) + ' of ' + total + '</span></div>' +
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
      '</div></div>';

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

  // Hook for later features (mistake tracking).
  function onAnswered() {}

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
      '<div class="actions"><button class="primary" data-testid="restart">New quiz</button></div>' +
      '</div>';
    session = null;
    app.querySelector('[data-testid=restart]').onclick = renderStart;
  }

  // Enter submits the answer, or goes to the next question.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !session) return;
    var btn = app.querySelector('[data-testid=submit]:not([hidden]):not([disabled]), [data-testid=next]:not([hidden])');
    if (btn && document.activeElement !== btn) { e.preventDefault(); btn.click(); }
  });

  renderStart();
})();
