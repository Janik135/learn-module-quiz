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

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** Escape HTML, then render `inline code`, the only markdown the source YAML uses. */
  function renderInline(s) {
    return escapeHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  return { rng: rng, shuffle: shuffle, createSession: createSession, escapeHtml: escapeHtml, renderInline: renderInline };
});
