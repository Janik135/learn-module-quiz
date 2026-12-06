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
      session = Q.createSession(DATA.questions, { random: random });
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
      '</div>';
  }

  renderStart();
})();
