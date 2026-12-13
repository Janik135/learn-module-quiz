// Pure quiz logic. No DOM, no storage. Browser global `QuizCore`; require()-able in Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QuizCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Deterministic PRNG (mulberry32). Returns floats in [0, 1). */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Fisher-Yates on a copy. */
  function shuffle(items, random) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  /**
   * A quiz session: questions in shuffled order, each with a shuffled choice order
   * (`order` holds indexes into question.choices).
   */
  function createSession(questions, opts) {
    const random = opts.random;
    const picked = shuffle(questions, random).slice(0, opts.count || questions.length);
    return {
      items: picked.map(function (q) {
        return { question: q, order: shuffle(q.choices.map(function (_, i) { return i; }), random), answer: null };
      }),
      index: 0,
    };
  }

  /** True when the selected choice indexes are exactly the correct ones. */
  function isCorrect(question, selected) {
    var want = question.choices.map(function (c, i) { return c.correct ? i : -1; }).filter(function (i) { return i >= 0; });
    var got = selected.slice().sort(function (a, b) { return a - b; });
    return want.length === got.length && want.every(function (v, i) { return v === got[i]; });
  }

  /** Records the answer on the current item; returns whether it was correct. */
  function answer(session, selected) {
    var item = session.items[session.index];
    if (item.answer) throw new Error('question already answered');
    item.answer = { selected: selected.slice(), correct: isCorrect(item.question, selected) };
    return item.answer.correct;
  }

  /** Moves to the next item; returns false when the session is finished. */
  function next(session) {
    if (session.index < session.items.length - 1) { session.index++; return true; }
    session.finished = true;
    return false;
  }

  /** Score of an answered session, overall and per learning path (in data order). */
  function summarize(session, learningPaths) {
    var answered = session.items.filter(function (i) { return i.answer; });
    var correct = answered.filter(function (i) { return i.answer.correct; }).length;
    var byPath = learningPaths.map(function (lp) {
      var items = answered.filter(function (i) { return i.question.learningPath === lp.uid; });
      return {
        uid: lp.uid, title: lp.title, total: items.length,
        correct: items.filter(function (i) { return i.answer.correct; }).length,
      };
    }).filter(function (p) { return p.total > 0; });
    return {
      correct: correct,
      total: answered.length,
      percent: answered.length ? Math.round((100 * correct) / answered.length) : 0,
      byPath: byPath,
    };
  }

  /**
   * Questions for a scope: 'all', 'path:<learningPath uid>', 'module:<module uid>',
   * or 'ids:<id>,<id>' (an explicit list, e.g. saved mistakes).
   */
  function selectPool(questions, scope) {
    var sep = scope.indexOf(':');
    var kind = sep < 0 ? scope : scope.slice(0, sep);
    var value = sep < 0 ? '' : scope.slice(sep + 1);
    if (kind === 'all') return questions.slice();
    if (kind === 'path') return questions.filter(function (q) { return q.learningPath === value; });
    if (kind === 'module') return questions.filter(function (q) { return q.module === value; });
    if (kind === 'ids') {
      var wanted = value ? value.split(',') : [];
      return questions.filter(function (q) { return wanted.indexOf(q.id) >= 0; });
    }
    throw new Error('unknown scope ' + scope);
  }

  /**
   * Mistake list after answering a question: a wrong answer adds its id, a correct
   * answer removes it. Returns a new array; ids not in `knownIds` are dropped.
   */
  function updateMistakes(list, id, correct, knownIds) {
    var out = list.filter(function (x) { return x !== id && (!knownIds || knownIds.indexOf(x) >= 0); });
    if (!correct) out.push(id);
    return out;
  }

  /** Short hash of what a saved answer depends on: the text, the choices and which are correct. */
  function fingerprint(question) {
    var s = JSON.stringify([question.text, question.choices.map(function (c) { return [c.text, !!c.correct]; })]);
    var h = 0x811c9dc5; // FNV-1a, 32 bit
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return (h >>> 0).toString(36);
  }

  /** JSON-safe form of a session. Holds ids and fingerprints, not the question texts. */
  function serializeSession(session) {
    return {
      v: 1,
      items: session.items.map(function (i) {
        return { id: i.question.id, fp: fingerprint(i.question), order: i.order, selected: i.answer ? i.answer.selected : null };
      }),
    };
  }

  /**
   * Rebuilds a saved session from the current questions, at the first unanswered one (index equals
   * items.length when all are answered). Ids are positions within a module, so a refresh can move
   * a question: the fingerprint decides. Questions that no longer exist unchanged are dropped.
   * Returns { session, dropped }, or null when the data is unusable or no question is left.
   */
  function restoreSession(saved, questions) {
    if (!saved || saved.v !== 1 || !Array.isArray(saved.items)) return null;
    var byId = {}, byPrint = {};
    questions.forEach(function (q) {
      var fp = fingerprint(q);
      byId[q.id] = { question: q, fp: fp };
      if (!byPrint[fp]) byPrint[fp] = q;
    });
    var items = [];
    saved.items.forEach(function (s) {
      if (!s || !Array.isArray(s.order)) return;
      var same = byId[s.id] && byId[s.id].fp === s.fp;
      var question = same ? byId[s.id].question : byPrint[s.fp];
      if (!question) return;
      items.push({
        question: question,
        order: s.order,
        answer: Array.isArray(s.selected) ? { selected: s.selected, correct: isCorrect(question, s.selected) } : null,
      });
    });
    if (!items.length) return null;
    var index = items.findIndex(function (i) { return !i.answer; });
    return {
      session: { items: items, index: index < 0 ? items.length : index },
      dropped: saved.items.length - items.length,
    };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** Escape HTML, then render `inline code`, the only markdown the source YAML uses. */
  // Light markdown: `code`, **bold**, *italic* / _italic_. Emphasis is not applied inside code,
  // and needs a non-word character outside its markers, so MY_VAR and 2 * 3 stay as they are.
  function renderEmphasis(s) {
    return s
      .replace(/\*\*([^*\s](?:[^*]*[^*\s])?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\w*])\*([^*\s](?:[^*]*[^*\s])?)\*(?![\w*])/g, '$1<em>$2</em>')
      .replace(/(^|[^\w])_([^_\s](?:[^_]*[^_\s])?)_(?!\w)/g, '$1<em>$2</em>');
  }

  function renderInline(s) {
    return escapeHtml(s).split(/(`[^`]+`)/).map(function (part, i) {
      return i % 2 ? '<code>' + part.slice(1, -1) + '</code>' : renderEmphasis(part);
    }).join('');
  }

  return {
    rng: rng, shuffle: shuffle, createSession: createSession,
    isCorrect: isCorrect, answer: answer, next: next, summarize: summarize, selectPool: selectPool,
    updateMistakes: updateMistakes, serializeSession: serializeSession, restoreSession: restoreSession,
    escapeHtml: escapeHtml, renderInline: renderInline,
  };
});
