import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeBook } from './import-pattern-books-standard.mjs';
import { HISTORY_BOOK_TITLE, applyHistoryPatternExtras, attachHistorySaryo } from './apply-history-pattern-extras.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const paragraphs = value => [value ?? []].flat().flatMap(part => part.split(/\n\s*\n/u)).map(part => part.trim()).filter(Boolean);

function visualFrom(visual) {
  if (!visual) return undefined;
  const { title, columns, rows, steps } = visual;
  if (steps) {
    return {
      type: visual.kind === 'timeline' ? 'timeline' : 'flow',
      title,
      steps: steps.map(([label, text]) => ({ label, text })),
    };
  }
  if (columns && rows) return { type: 'table', title, headers: columns, rows };
}

async function loadGlossaryModule(repo, directory) {
  const require = createRequire(join(repo, 'package.json'));
  const { build } = require('esbuild');
  const { outputFiles } = await build({
    entryPoints: [join(directory, 'patternBookSources.js')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

async function buildHistory(repo) {
  const directory = join(repo, 'src/data/subjects/history');
  const moduleAt = name => import(pathToFileURL(join(directory, name)).href);
  const filenames = await readdir(directory);
  const files = prefix => Promise.all(filenames.filter(name => name.startsWith(prefix) && name.endsWith('.json'))
    .map(name => readJson(join(directory, name))));
  const examFilenames = (await readdir(join(directory, 'exam'))).filter(name => /^\d+\.json$/u.test(name));
  const [parts, topics, examFiles, previews, siteContent, { buildHistoryBook }, { getHistoryPatternPreface }, glossaryModule] = await Promise.all([
    files('patternBook'),
    files('patternTopic'),
    Promise.all(examFilenames.map(name => readJson(join(directory, 'exam', name)))),
    readJson(join(directory, 'sourcePreviews.json')),
    readJson(join(root, 'src/data/history/simhwa.json')),
    moduleAt('patternBookView.js'),
    moduleAt('patternBookPreface.js'),
    loadGlossaryModule(repo, directory),
  ]);
  const exams = examFiles.flat();
  parts.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  const book = buildHistoryBook(parts, Object.assign({}, ...topics), exams);
  const websiteExams = new Map(siteContent.exams.map(exam => [exam.id, exam]));
  const { buildPatternGlossary, normalizePatternTerm, patternEvidence } = glossaryModule;
  const glossary = buildPatternGlossary(exams);
  const glossaryKeys = [...glossary.keys()].filter(key => key.length >= 3).sort((a, b) => b.length - a.length);
  const source = ({ label, url }) => ({ label, href: url, body: previews[url]?.text });

  function referenceFrom(exam) {
    const website = websiteExams.get(exam.id);
    const href = website && ['/history/exam/simhwa', website.year, encodeURIComponent(website.sourceCode), website.questionNo].join('/');
    const images = [exam.material?.image].filter(image => image?.startsWith('/exam/history/') && existsSync(join(root, 'public', image)))
      .map(src => ({ src, alt: `제${exam.round}회 ${exam.question_no}번 기출 자료` }));
    const explanation = exam.items.find(item => String(item.key) === String(exam.correct_choice))?.explanation;
    return {
      id: exam.id,
      label: `제${exam.round}회 ${exam.question_no}번`,
      href,
      stem: exam.stem,
      ...(images.length && { images }),
      choices: exam.items.map(item => item.text),
      answer: String(exam.correct_choice),
      explanation,
    };
  }

  function termsFor(rule) {
    const keyword = normalizePatternTerm(rule.keyword);
    const prose = normalizePatternTerm([rule.title, rule.statement, rule.explanation].join(' '));
    const keys = [...new Set([keyword, ...glossaryKeys.filter(key => prose.includes(key))])].slice(0, 4);
    return keys.flatMap(key => {
      const term = glossary.get(key);
      return term ? [{
        label: term.term,
        hanja: term.hanja,
        description: term.def,
        tip: term.tip,
        sources: term.sources.map(source),
      }] : [];
    });
  }

  const normalizedRules = new Map(book.rules.map(rule => {
    const references = rule.exams.map(referenceFrom);
    return [rule.id, {
      id: rule.id,
      number: rule.number,
      title: rule.title,
      statement: rule.statement,
      highlight: rule.keyword,
      trap: rule.trap,
      concept: paragraphs(rule.explanation),
      visual: visualFrom(rule.visual),
      sources: patternEvidence(rule, glossary).map(source),
      references,
      occurrenceCount: references.length,
      primaryReferenceId: references[0]?.id,
      terms: termsFor(rule),
    }];
  }));
  const preface = getHistoryPatternPreface(book.rules, book.examCount, [...new Set(exams.map(exam => exam.round))].sort((a, b) => a - b),
    book.pages.length, book.rules.filter(rule => rule.exams.length >= 3).length);
  if (book.examCount !== websiteExams.size || book.examCount !== exams.length) {
    throw new Error(`History coverage differs: book ${book.examCount}, website ${websiteExams.size}, app ${exams.length}`);
  }
  return {
    site: 'history',
    id: 'simhwa',
    title: HISTORY_BOOK_TITLE,
    examTitle: '한국사능력검정시험',
    subtitle: '한능검 심화',
    source: '제65회~제81회',
    preface: {
      title: preface.subtitle,
      intro: paragraphs(preface.lead),
      sections: preface.sections.map(section => ({ title: section.h, paragraphs: paragraphs(section.p) })),
    },
    offerIds: ['history-history'],
    volumes: book.volumes.map(volume => ({
      id: volume.id,
      title: volume.title,
      sections: volume.sections.map(section => ({
        id: section.id,
        title: section.title,
        intro: paragraphs(section.intro),
        examFocus: paragraphs(section.examFocus),
        visual: visualFrom(section.visual),
        background: paragraphs(section.background),
        backgroundSources: section.backgroundSources?.map(source),
        rules: section.rules.map(rule => normalizedRules.get(rule.id)),
      })),
    })),
  };
}

const repo = process.argv[2];
if (!repo) throw new Error('Usage: node scripts/import-pattern-books-history.mjs <history-app-checkout>');
const book = await buildHistory(resolve(repo));
// 12-10 보강(연표·출처 교체 등, 앱 1.3.20 과 같게) — 다시 가져와도 보강이 남도록 쓰기 전에 얹는다
const extras = applyHistoryPatternExtras(book);
if (extras.problems.length || extras.leftoverWiki.length) throw new Error(`History extras: ${JSON.stringify(extras)}`);
attachHistorySaryo(book);
await writeBook(book);
console.log(`history/${book.id}: ${book.volumes.flatMap(volume => volume.sections).length} sections`);
