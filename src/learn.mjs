// Pure parsing helpers for the import pipeline. No network, no file I/O.
// See docs/DATA.md for the pipeline these functions implement.
import { load as loadYaml } from 'js-yaml';

export const RAW_BASE = 'https://raw.githubusercontent.com/MicrosoftDocs/learn/main';

export function cleanUrl(url) {
  return String(url).split('?')[0];
}

function findByUid(list, uid, kind) {
  const item = (list ?? []).find((x) => x.uid === uid);
  if (!item) throw new Error(`${kind} '${uid}' not found in catalog response. Check the uid against https://learn.microsoft.com/api/catalog/?type=${kind}s&uid=${uid}`);
  return item;
}

/** Learning path uids listed in a course's study guide, in catalog order. */
export function studyGuideLearningPathUids(catalog, courseUid) {
  const course = findByUid(catalog.courses, courseUid, 'course');
  return (course.study_guide ?? []).filter((s) => s.type === 'learningPath').map((s) => s.uid);
}

export function parseLearningPath(catalog, uid) {
  const lp = findByUid(catalog.learningPaths, uid, 'learningPath');
  return { uid: lp.uid, title: lp.title, url: cleanUrl(lp.url), modules: [...(lp.modules ?? [])] };
}

export function parseModule(catalog, uid) {
  const m = findByUid(catalog.modules, uid, 'module');
  return { uid: m.uid, title: m.title, url: cleanUrl(m.url), units: [...(m.units ?? [])] };
}

/** Index of the module's assessment unit, or -1. Learn uses both suffixes. */
export function knowledgeCheckUnitIndex(units) {
  for (let i = units.length - 1; i >= 0; i--) {
    if (/\.(knowledge-check|module-assessment)$/.test(units[i])) return i;
  }
  return -1;
}

/**
 * From a module's HTML page: repo folder (`<meta name="source_path">`) and the unit slugs,
 * in order, from the relative unit links (`href="7-knowledge-check"`).
 */
export function parseModulePage(html) {
  const source = /<meta\s+name="source_path"\s+content="([^"]+)"/.exec(html);
  if (!source) {
    throw new Error('module page has no <meta name="source_path">. FIX: Learn changed its page layout; '
      + 'open the module URL, find where the learn-pr/... index.yml path now appears, and update parseModulePage in src/learn.mjs.');
  }
  const sourceDir = source[1].replace(/\/index\.yml$/, '');
  const unitSlugs = [...new Set([...html.matchAll(/href="(\d+-[a-z0-9-]+)"/g)].map((m) => m[1]))];
  return { sourceDir, unitSlugs };
}

/**
 * File slug of the assessment unit. Uses the catalog position when the page lists the
 * same number of units; otherwise falls back to the slug name. Returns null if unknown.
 */
export function pickKnowledgeCheckSlug(units, slugs) {
  const idx = knowledgeCheckUnitIndex(units);
  if (idx >= 0 && slugs.length === units.length) return slugs[idx];
  for (let i = slugs.length - 1; i >= 0; i--) {
    if (/-(knowledge-check|module-assessment|assessment)$/.test(slugs[i])) return slugs[i];
  }
  return null;
}

const EXAM_COURSE = /^([A-Z]{2}-\d{3})T\d\d$/;

/** Exam-prep courses (course numbers like AZ-104T00) that list learning paths, sorted by exam code. */
export function examCourses(catalog) {
  return (catalog.courses ?? [])
    .map((c) => ({ c, m: EXAM_COURSE.exec(c.course_number ?? '') }))
    .filter(({ c, m }) => m && (c.study_guide ?? []).some((s) => s.type === 'learningPath'))
    .map(({ c, m }) => ({
      exam: m[1],
      course: c.course_number,
      title: c.title,
      learningPaths: c.study_guide.filter((s) => s.type === 'learningPath').map((s) => s.uid),
    }))
    .sort((a, b) => a.exam.localeCompare(b.exam));
}

/** Filter exams by exam or course codes (case-insensitive). Throws on unknown codes. */
export function selectExams(exams, codes) {
  if (!codes.length) return exams;
  const want = codes.map((c) => c.toUpperCase());
  const unknown = want.filter((w) => !exams.some((e) => e.exam === w || e.course === w));
  if (unknown.length) {
    throw new Error(`unknown exam(s): ${unknown.join(', ')}. Known: ${exams.map((e) => e.exam).join(' ')}`);
  }
  return exams.filter((e) => want.includes(e.exam) || want.includes(e.course));
}

/** Guard against a broken import wiping an exam: keep the old data on a >25% drop. */
export function shouldReplace(oldCount, newCount) {
  if (newCount <= 0) return false;
  return !oldCount || newCount >= oldCount * 0.75;
}

export function knowledgeCheckYamlUrl(sourceDir, slug) {
  return `${RAW_BASE}/${sourceDir}/${slug}.yml`;
}

const str = (v) => (v == null ? '' : String(v).trim());

/** Parse a knowledge-check unit YAML into normalized questions (schema: docs/DATA.md). */
export function parseKnowledgeCheckYaml(text, { module, learningPath }) {
  const doc = loadYaml(text);
  const raw = doc?.quiz?.questions;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error(`no quiz.questions in knowledge-check YAML for module '${module}'`);
  }
  return raw.map((q, i) => {
    const choices = (q.choices ?? []).map((c) => ({
      text: str(c.content),
      correct: c.isCorrect === true,
      explanation: str(c.explanation),
    }));
    return {
      id: `${module}#${i + 1}`,
      module,
      learningPath,
      text: str(q.content),
      choices,
      multi: choices.filter((c) => c.correct).length > 1,
    };
  });
}
