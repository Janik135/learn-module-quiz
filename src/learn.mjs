// Pure parsing helpers for the import pipeline. No network, no file I/O.
// See docs/DATA.md for the pipeline these functions implement.
import yaml from 'js-yaml';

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

/** From a module's `?accept=text/markdown` page: repo folder and ordered unit slugs. */
export function parseModuleMarkdown(md) {
  const source = /^source_path:\s*(\S+)\s*$/m.exec(md);
  if (!source) throw new Error('module markdown has no source_path front matter');
  const sourceDir = source[1].replace(/\/index\.yml$/, '');
  const unitSlugs = [...md.matchAll(/^- \[[^\]]*\]\((\d+-[a-z0-9-]+)\)/gm)].map((m) => m[1]);
  return { sourceDir, unitSlugs };
}

export function knowledgeCheckYamlUrl(sourceDir, slug) {
  return `${RAW_BASE}/${sourceDir}/${slug}.yml`;
}

const str = (v) => (v == null ? '' : String(v).trim());

/** Parse a knowledge-check unit YAML into normalized questions (schema: docs/DATA.md). */
export function parseKnowledgeCheckYaml(text, { module, learningPath }) {
  const doc = yaml.load(text);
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
