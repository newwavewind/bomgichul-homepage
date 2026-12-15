// 주택관리사·공인노무사 앱의 「패턴 기본서」(src/data/patternBook/studyBook.js 의 loadPatternBook)를
// 앱이 화면에 그리는 그대로 만들어 홈페이지 기본서 꼴(data/pattern-books/<site>--<과목>.json.gz)로 옮긴다.
// 앱 사본은 읽기만 한다. 쓰는 법: node scripts/import-pattern-books-studybook.mjs housing|nomusa <앱 사본>
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeBook } from './import-pattern-books-standard.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const asArray = value => Array.isArray(value) ? value : value == null ? [] : [value];
const text = value => ['string', 'number'].includes(typeof value) ? String(value).trim().replaceAll('**', '') : '';
const unique = values => [...new Set(values.filter(Boolean))];
const marks = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const money = new Intl.NumberFormat('ko-KR');

const apps = {
  housing: {
    examTitle: '주택관리사보 1차',
    subject: m => m('src/subjects/registry.ts').then(module => module.getSubject),
    exams: (m, id) => m(`src/data/subjects/${id}/loadExam.js`).then(module => module.allExams),
    accessible: async m => {
      const { isSubjectExamAccessible } = await m('src/subjects/subjectPremiumAccess.js');
      return (id, exam, exams) => isSubjectExamAccessible(id, exam, exams, false);
    },
    sources: async () => sources => sources,
  },
  nomusa: {
    examTitle: '공인노무사 1차',
    subject: m => m('src/subjects/registry.js').then(module => module.getSubject),
    exams: (m, id) => m('src/data/subjectDataLoader.js').then(module => module.loadExamsForSubject(id)),
    accessible: async m => {
      const [{ isSubjectExamAccessible }, { resolveSubjectSourceLabel }] = await Promise.all([
        m('src/subjects/subjectPremiumAccess.js'), m('src/subjects/subjectPremium.js'),
      ]);
      return (id, exam, exams) => isSubjectExamAccessible(id, resolveSubjectSourceLabel(id, null), exam, exams, false);
    },
    // 앱 LaborPatternDetails 의 Sources 가 하는 대로 조문·판례 근거를 풀어 쓴다(연도는 그 패턴 기출 연도).
    sources: async m => {
      const { resolvePatternSources } = await m('src/data/patternBook/patternAuthorities.js');
      return (sources, years) => resolvePatternSources(sources, undefined, years);
    },
  },
};

async function withApp(repo, run) {
  const appRequire = createRequire(join(repo, 'package.json'));
  const { createServer } = appRequire('vite');
  const server = await createServer({
    root: repo, configFile: false, logLevel: 'error',
    cacheDir: join(root, '.next', 'pattern-import-vite'),
    appType: 'custom', optimizeDeps: { disabled: true },
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
  });
  try {
    return await run(file => server.ssrLoadModule('/' + file));
  } finally {
    await server.close();
  }
}

/** 앱 근거 상자(Sources)가 보이는 글을 한 상자에 담는다: 부제·출처·설명·조문 줄·시행본·개정 안내, 원문 주소 */
function sourceFrom(source) {
  const label = text(source?.label);
  if (!label) return null;
  const href = text(source.url);
  const body = [
    source.subtitle, source.sourceTitle, source.note, ...asArray(source.lines),
    source.effectiveDate && `시행본 ${source.effectiveDate}`, source.versionNotice,
  ].map(text).filter(Boolean).join('\n');
  return { label, ...(href && { href }), ...(body && { body }) };
}

function sourcesFrom(list) {
  const found = new Map();
  for (const source of asArray(list).map(sourceFrom).filter(Boolean)) {
    if (!found.has(source.label)) found.set(source.label, source);
  }
  return [...found.values()];
}

function table(title, headers, rows) {
  if (!headers?.length || !rows?.length) return null;
  return { type: 'table', ...(text(title) && { title: text(title) }), headers: headers.map(text), rows: rows.map(row => row.map(text)) };
}

/** 회계원리 「기출 거래의 분개와 장부」 — 앱은 분개·T계정·시산표·재무제표를 단추로 바꿔 보이고, 홈페이지는 분개와 시산표 표 둘로 싣는다 */
function ledgerTables(ledger) {
  if (!ledger?.journal?.length) return [];
  const amount = value => `${money.format(value)}원`;
  const postings = list => asArray(list).map(([account, value]) => `${account} ${amount(value)}`).join(' · ');
  const balances = new Map();
  for (const entry of ledger.journal) {
    for (const side of ['debit', 'credit']) {
      for (const [account, value] of entry[side]) {
        balances.set(account, (balances.get(account) ?? 0) + (side === 'debit' ? value : -value));
      }
    }
  }
  const where = `${ledger.ref.year}년 ${ledger.ref.no}번`;
  return [
    table(`기출 거래의 분개 · ${where} · ${text(ledger.scope)}`, ['거래', '차변', '대변'],
      ledger.journal.map(entry => [entry.label, postings(entry.debit), postings(entry.credit)])),
    table(`시산표 · ${where}`, ['계정', '차변', '대변'],
      [...balances].map(([account, value]) => [account, value > 0 ? amount(value) : '', value < 0 ? amount(-value) : ''])),
  ].filter(Boolean);
}

function comparisonTable(comparison) {
  return comparison && table(comparison.title, comparison.columns, comparison.rows);
}

function answerOf(exam, correctNos) {
  const options = exam.combo_choices?.length ? exam.combo_choices : exam.items ?? [];
  const numbers = correctNos(exam).map(Number).filter(Number.isFinite);
  if (numbers.length === 1) return String(numbers[0]);
  return numbers.map(no => options.find(option => Number(option.no ?? option.key) === no)?.label ?? marks[no - 1] ?? no).join(', ');
}

function materialOf(exam) {
  if (typeof exam.material === 'string') return text(exam.material);
  if (typeof exam.material?.text === 'string') return text(exam.material.text);
  return [text(exam.material_text), text(exam.material_content), ...asArray(exam.material_lines).map(text)].filter(Boolean).join('\n');
}

export async function importStudyBooks(site, repo) {
  const app = apps[site];
  if (!app) throw new Error(`Unknown study-book site: ${site}`);
  const [manifest, offers] = await Promise.all([
    readJson(join(root, 'src/data', site, 'manifest.json')),
    readJson(join(root, 'src/lib/pc-access/app-offers.json')),
  ]);
  const siteOffers = offers.find(offer => offer.site === site)?.subjects ?? [];

  return withApp(repo, async m => {
    const [{ hasPatternBook }, { loadPatternBook }, { getCorrectChoiceNos }, getSubject, accessible, resolveSources] = await Promise.all([
      m('src/data/patternBook/bookSubjects.js'), m('src/data/patternBook/studyBook.js'), m('src/data/pastExamGrade.js'),
      app.subject(m), app.accessible(m), app.sources(m),
    ]);
    const books = [];
    for (const { id } of manifest.filter(entry => hasPatternBook(entry.id))) {
      const subject = getSubject(id);
      const exams = await app.exams(m, id);
      const examsById = new Map(exams.map(exam => [exam.id, exam]));
      const app_book = await loadPatternBook(subject, examsById);
      // 주택은 책이 옛 기출(archive)을 더해 돌려주고, 노무는 과목 기출만 쓴다.
      const allExams = app_book.examsById ?? examsById;
      const { exams: webExams } = await readJson(join(root, 'src/data', site, id + '.json'));
      const webById = new Map(webExams.map(exam => [exam.id, exam]));
      const webByLocation = new Map(webExams.map(exam => [`${exam.year}-${exam.questionNo}`, exam]));
      const offerIds = siteOffers.filter(offer => offer.subjectId === id).map(offer => offer.id);
      if (!offerIds.length) throw new Error(`Missing PC offer for ${site}/${id}`);
      const locked = exam => !accessible(id, exam, exams);
      const years = new Set();

      const reference = ref => {
        const exam = allExams.get(ref.id);
        if (!exam) throw new Error(`${site}/${id}: missing app exam ${ref.id}`);
        years.add(exam.year);
        const web = webById.get(exam.id) ?? webByLocation.get(`${exam.year}-${exam.question_no}`);
        const session = exam.source_code ?? (exam.round ? `제${exam.round}회` : '');
        const href = web && ['', site, 'exam', id, web.year, encodeURIComponent(web.sourceCode), web.questionNo].join('/');
        const image = web?.material?.image;
        const images = typeof image === 'string' && image.startsWith('/') && existsSync(join(root, 'public', decodeURIComponent(image)))
          ? [{ src: image, alt: `${exam.year}년 ${session} ${exam.question_no}번 기출 자료` }] : undefined;
        const choices = (exam.combo_choices?.length ? exam.combo_choices : exam.items ?? [])
          .map((choice, index) => [choice.label ?? marks[Number(choice.no ?? choice.key) - 1] ?? marks[index], text(choice.text)].filter(Boolean).join(' '));
        const item = text(ref.item);
        const reading = text(ref.reading);
        const explanation = [item && `패턴에 해당하는 선지 ${item}`, reading].filter(Boolean).join('. ');
        const material = materialOf(exam);
        const answer = answerOf(exam, getCorrectChoiceNos);
        return {
          id: exam.id, label: `${exam.year}년 ${session} ${exam.question_no}번`,
          ...(href && { href }), ...(text(exam.stem) && { stem: text(exam.stem) }), ...(material && { material }),
          ...(images && { images }), ...(choices.some(Boolean) && { choices }), ...(answer && { answer }),
          ...(explanation && { explanation }), ...(locked(exam) && { proOnly: true }),
        };
      };

      const rule = (section, pattern) => {
        const patternYears = pattern.references.map(ref => allExams.get(ref.id)?.year).filter(Boolean);
        const references = pattern.references.filter(ref => allExams.has(ref.id)).map(reference);
        const highlight = asArray(pattern.keywords).map(text).find(word => word && pattern.statements.some(statement => statement.includes(word)));
        // 앱이 기본으로 펴 두는 장부는 잠기지 않은 첫 기출의 장부다(SubjectPatternBookScreen Rule).
        const ledger = pattern.references.find(ref => ref.ledger && !locked(allExams.get(ref.id)))?.ledger;
        const example = asArray(pattern.example).map(text);
        const visuals = [
          example.some(Boolean) && { type: 'flow', title: '예시', steps: [
            { label: '물음', text: example[0] ?? '' }, { label: '풀이', text: example[1] ?? '' },
          ].filter(step => step.text) },
          comparisonTable(pattern.comparison),
          ...ledgerTables(ledger),
        ].filter(Boolean);
        const sources = sourcesFrom(resolveSources(pattern.sources, patternYears));
        const terms = asArray(pattern.terms).map(term => {
          const description = text(term.def);
          const hanja = text(term.hanja);
          const tip = text(term.tip);
          const termSources = sourcesFrom(resolveSources(term.sources, patternYears));
          return { label: text(term.term), ...(hanja && { hanja }), ...(description && { description }), ...(tip && { tip }),
            ...(termSources.length && { sources: termSources }) };
        }).filter(term => term.label);
        const trap = text(pattern.trap);
        return {
          id: `${section.id}-${pattern.number}`, number: pattern.number, title: text(pattern.title),
          statement: pattern.statements.map(text).join('\n'), ...(highlight && { highlight }), ...(trap && { trap }),
          concept: unique([...asArray(pattern.concepts), ...asArray(pattern.relatedConcepts)].map(text)),
          ...(visuals.length === 1 && { visual: visuals[0] }), ...(visuals.length > 1 && { visuals }),
          ...(sources.length && { sources }), ...(references.length && { references }),
          occurrenceCount: new Set(references.map(ref => ref.id)).size,
          ...(terms.length && { terms }),
        };
      };

      const volumes = app_book.parts.map(part => ({
        id: `part-${part.number}`, title: part.title,
        sections: part.chapters.flatMap(chapter => chapter.sections).map(section => {
          const [intro, focus] = asArray(section.overview).map(text);
          const visual = comparisonTable(section.comparison);
          return {
            id: section.id, title: text(section.title), intro: intro ? [intro] : [], examFocus: focus ? [focus] : [],
            ...(visual && { visual }),
            rules: section.patterns.map(pattern => rule(section, pattern)),
          };
        }),
      }));
      const range = `${Math.min(...years)}~${Math.max(...years)}`;
      const book = {
        site, id, title: app_book.title, examTitle: app.examTitle, source: range,
        ...(app_book.preface && { preface: app_book.preface }), offerIds, volumes,
      };
      await writeBook(book);
      books.push(book);
      const sections = volumes.flatMap(volume => volume.sections);
      console.log(`${site}/${id}: ${volumes.length} volumes, ${sections.length} sections, ${sections.reduce((n, s) => n + s.rules.length, 0)} patterns`);
    }
    return books;
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [site, repo] = process.argv.slice(2);
  if (!apps[site] || !repo) {
    console.error('Usage: node scripts/import-pattern-books-studybook.mjs housing|nomusa /path/to/app');
    process.exitCode = 2;
  } else {
    await importStudyBooks(site, resolve(repo));
  }
}
