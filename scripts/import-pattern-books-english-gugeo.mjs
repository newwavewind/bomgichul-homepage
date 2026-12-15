/**
 * 공무원 영어·공무원 국어 앱의 패턴 기본서를 홈페이지 꼴(data/pattern-books/<site>--<id>.json.gz)로 옮긴다(12-15).
 *
 * 두 앱은 공인중개사·공무원 앱의 편 JSON(patternBookCore 의 pickPartFiles)과 꼴이 달라 따로 읽는다.
 *   english: src/data/patternBook/<편>.json(신호 → 판단 → 함정, 근거 문장·문법 O/X·단어 짝·신호어)
 *            + reading-skills/(부록 「Reading Skills 북」) + 머리말(EnglishPatternBookScreen.jsx 의 PREFACE)
 *   gugeo:   src/data/gugeoPatternBook.js(편 → 장 → 절 → 패턴) + 예문·근거 카드·작품 분석·기출 표시·머리말
 * 기출 문항은 앱 기출(allExams)에서, 기출 링크·그림은 홈페이지 src/data/<site>/<과목>.json 에서 가져온다.
 * 잠긴 문항(proOnly)은 앱의 isSubjectExamAccessible(학습권 없음) 판정을 그대로 쓴다.
 *
 * 쓰는 법: node scripts/import-pattern-books-english-gugeo.mjs english ~/bomgichul-work/cs-english
 *         node scripts/import-pattern-books-english-gugeo.mjs gugeo ~/bomgichul-work/cs-gugeo
 */
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeBook } from './import-pattern-books-standard.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const text = value => ['string', 'number'].includes(typeof value) ? String(value).trim() : '';
const asArray = value => Array.isArray(value) ? value : value == null ? [] : [value];
const unique = values => [...new Set(values.filter(Boolean))];
const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

async function withApp(repo, load) {
  const appRequire = createRequire(join(repo, 'package.json'));
  const { createServer } = appRequire('vite');
  const server = await createServer({
    root: repo, configFile: false,
    cacheDir: join(root, '.next', 'pattern-import-vite'),
    appType: 'custom', optimizeDeps: { disabled: true },
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
  });
  try {
    return await load(file => server.ssrLoadModule('/' + file));
  } finally {
    await server.close();
  }
}

/** 「국가직영어-2025-Q13」 → 「2025년 국가직 13번」 */
function questionLabel(id) {
  const parts = /^(국가직|지방직)(?:영어|국어)-(\d{4})-Q(\d+)$/u.exec(id);
  return parts ? `${parts[2]}년 ${parts[1]} ${Number(parts[3])}번` : id;
}

/**
 * 기출 한 문항 → 홈페이지 기출 보기 칸. 문제·자료·선지·정답은 앱 문항, 링크·지문 그림은 홈페이지 문항에서.
 * extra(해설 앞에 붙일 줄)는 그 기본서가 문항에 단 풀이(국어의 「기출로 이해하기」 등).
 */
function referenceBuilder({ site, subject, exams, websiteExams, locked, explain }) {
  const app = new Map(exams.map(exam => [exam.id, exam]));
  const web = new Map(websiteExams.map(exam => [exam.id, exam]));
  return (id, { related = false, extra = [] } = {}) => {
    const exam = app.get(id);
    const website = web.get(id);
    if (!exam) throw new Error(`${site}: 앱 기출에 없는 문항 ${id}`);
    const href = website && ['', site, 'exam', subject, website.year, encodeURIComponent(website.sourceCode), website.questionNo].join('/');
    const image = website?.material?.image;
    const images = image && existsSync(join(root, 'public', image))
      ? [{ src: image, alt: `${questionLabel(id)} 지문` }] : undefined;
    const material = images ? '' : text(exam.passageText ?? website?.passageText);
    const choices = asArray(exam.items).map(item => text(item.text));
    const answer = exam.correct_choice == null ? '' : String(exam.correct_choice);
    const explanation = [...extra, ...explain(exam)].map(text).filter(Boolean).join('\n');
    return {
      id, label: questionLabel(id), ...(href && { href }),
      ...(text(exam.stem) && { stem: text(exam.stem) }), ...(material && { material }), ...(images && { images }),
      ...(choices.some(Boolean) && { choices }), ...(answer && { answer }), ...(explanation && { explanation }),
      ...(related && { related: true }), ...(locked.has(id) && { proOnly: true }),
    };
  };
}

async function lockedExamIds(module, subjectId, exams) {
  const { isSubjectExamAccessible } = await module('src/subjects/subjectPremiumAccess.js');
  return new Set(exams.filter(exam => !isSubjectExamAccessible(subjectId, exam, exams, false)).map(exam => exam.id));
}

function siteOffers(offers, site) {
  return offers.find(app => app.site === site)?.subjects ?? [];
}

/* ───────────────────────── 공무원 영어 ───────────────────────── */

/** 앱 화면 파일의 머리말 상수(PREFACE)를 읽는다 — 글자만 든 객체라 그대로 값으로 만든다 */
async function englishPreface(repo) {
  const source = await readFile(join(repo, 'src/components/patternBook/EnglishPatternBookScreen.jsx'), 'utf8');
  const match = /\nconst PREFACE = (\{[\s\S]*?\n\})\n/u.exec(source);
  if (!match) throw new Error('english: 머리말(PREFACE)을 찾지 못함');
  const preface = new Function(`return (${match[1]})`)();
  const references = asArray(preface.references).map(item => text(item.label)).filter(Boolean);
  return {
    subtitle: text(preface.subtitle),
    intro: [text(preface.lead)].filter(Boolean),
    sections: [
      ...asArray(preface.sections).map(section => ({ title: text(section.h), paragraphs: asArray(section.p).map(text).filter(Boolean) })),
      ...(references.length ? [{ title: '출처', paragraphs: [references.join('\n'), text(preface.sign)].filter(Boolean) }] : []),
    ],
  };
}

/** 근거 문장 빈칸에 정답을 채운다(앱 blankAnswer·fillBlanks 와 같은 조건) */
function filledEvidence(item, exam) {
  const blank = /_{3,}/gu;
  const count = value => (String(value ?? '').match(blank) ?? []).length;
  if (!exam || exam.question_type !== 'correct' || !/들어갈/u.test(exam.stem ?? '')) return item;
  if (count(item.quote) !== 1 || count(exam.passageText) !== 1) return item;
  const choice = exam.items?.[Number(exam.correct_choice) - 1];
  if (!choice?.text) return item;
  const trim = (answer, around) => /^[.?!]/u.test(String(around ?? '').split(/_{3,}/u)[1] ?? '')
    ? String(answer).replace(/[.?!]+$/u, '') : String(answer);
  return {
    ...item,
    quote: item.quote.replace(/_{3,}/u, `[${trim(choice.text, item.quote)}]`),
    ko: choice.translation && count(item.ko) === 1 ? item.ko.replace(/_{3,}/u, `[${trim(choice.translation, item.ko)}]`) : item.ko,
  };
}

/** 순서 배열·문장 삽입 근거 아래 「정답 순서」(앱 answerOrder 와 같은 조건) */
function answerOrder(exam) {
  if (!exam || exam.question_type !== 'correct') return null;
  const stem = String(exam.stem ?? '');
  const choice = exam.items?.[Number(exam.correct_choice) - 1];
  if (!choice) return null;
  if (/순서/u.test(stem)) {
    const marks = String(choice.text ?? '').match(/\([A-D]\)/gu);
    if (!marks || marks.length < 2) return null;
    return { label: '정답 순서', text: [/주어진 문장/u.test(stem) ? '주어진 문장' : '주어진 글', ...marks].join(' → ') };
  }
  if (/들어갈 위치|들어가기에/u.test(stem)) {
    const no = CIRCLED[Number(exam.correct_choice) - 1];
    return no ? { label: '정답 자리', text: `${no} 자리` } : null;
  }
  return null;
}

async function exportEnglish(repo) {
  return withApp(repo, async module => {
    const core = await module('src/data/patternBookCore.js');
    const { allExams } = await module('src/data/subjects/english/loadExam.js');
    const locked = await lockedExamIds(module, 'english', allExams);
    const examsById = new Map(allExams.map(exam => [exam.id, exam]));
    const website = await readJson(join(root, 'src/data/english/gong9.json'));
    const offers = siteOffers(await readJson(join(root, 'src/lib/pc-access/app-offers.json')), 'english');
    // 앱은 국가직·지방직을 모두 가진 학습권(hasAllSeriesOwned)일 때만 제2편부터 연다 — 통합 상품만 잇는다
    const offerIds = offers.filter(offer => offer.subjectId === 'english' && !offer.legacy).map(offer => offer.id);
    if (!offerIds.length) throw new Error('english: PC 상품이 없음');
    const reference = referenceBuilder({
      site: 'english', subject: 'gong9', exams: allExams, websiteExams: website.exams, locked,
      explain: exam => {
        const correct = asArray(exam.items).find(item => String(item.key) === String(exam.correct_choice));
        return [correct?.explanation, exam.translation && `지문 해석\n${exam.translation}`];
      },
    });

    const parts = [];
    for (const [partIndex, def] of core.PATTERN_PARTS.entries()) {
      const raw = await readJson(join(repo, 'src/data/patternBook', `${def.id}.json`));
      parts.push({ partIndex, def, data: core.normalizePart(raw, def) });
    }
    const signalIndex = core.buildSignalIndex(parts);
    const skillsDir = join(repo, 'src/data/patternBook/reading-skills');
    const skillIntro = core.normalizeSkillIntro(await readJson(join(skillsDir, '_intro.json')));
    const skillTags = core.normalizeSkillTags(await readJson(join(skillsDir, '_tags.json')));
    const skills = new Map();
    for (const file of (await readdir(skillsDir)).filter(name => name.endsWith('.json') && !name.startsWith('_')).sort()) {
      const skill = core.normalizeSkill(await readJson(join(skillsDir, file)), file.replace(/\.json$/u, ''));
      if (skill) skills.set(skill.id, skill);
    }
    for (const id of skills.keys()) if (!skillIntro.skillOrder.includes(id)) skillIntro.skillOrder.push(id);
    const skillSectionId = id => `reading-skills-${id}`;
    const bookHref = sectionId => `/pattern-books/english/english/${encodeURIComponent(sectionId)}`;

    const signalTerm = word => {
      const entry = signalIndex.get(core.signalKey(word));
      const lines = asArray(entry?.hits).map(hit => {
        const qids = hit.qids.slice(0, 6).map(questionLabel);
        const more = hit.qids.length > 6 ? ` 외 ${hit.qids.length - 6}문항` : '';
        return `· ${parts[hit.partIndex].data.title} › ${hit.sectionTitle} › 패턴 ${hit.rule.number} ${hit.rule.title}`
          + (qids.length ? `\n  ${qids.join(' · ')}${more}` : '');
      });
      return {
        label: word, kicker: '신호어',
        ...(lines.length && { description: `「${word}」를 보고 정답을 찾은 패턴\n${lines.join('\n')}` }),
      };
    };
    const skillTerm = id => {
      const skill = skills.get(id);
      const en = (skill?.en ?? id).replace(/\s*\([^)]*\)\s*$/u, '');
      return {
        label: en, kicker: 'Reading Skill',
        ...(skill && { description: [skill.ko, skill.oneLine].filter(Boolean).join('\n') }),
        sources: [{ label: `Reading Skills 북 · ${en}`, href: bookHref(skillSectionId(id)) }],
      };
    };

    const usedIds = new Set();
    const keep = id => {
      if (usedIds.has(id)) throw new Error(`english: 겹치는 id ${id}`);
      usedIds.add(id);
      return id;
    };

    const volumes = parts.map(({ def, data }) => ({
      id: keep(def.id), title: data.title,
      sections: data.sections.map((section, sectionIndex) => {
        const visuals = section.checklist.length ? [{
          type: 'flow', title: '풀이 체크리스트(앱의 1주 전 두께)',
          steps: section.checklist.map((line, index) => ({ label: `${index + 1}`, text: line })),
        }] : [];
        const preface = sectionIndex === 0 && data.preface;
        return {
          id: keep(section.id), title: section.title,
          intro: section.intro ? [section.intro] : [], examFocus: section.examFocus ? [section.examFocus] : [],
          ...(visuals.length && { visuals }),
          ...(preface && {
            background: [preface.title ? `편 머리말 · ${preface.title}` : '편 머리말', preface.body],
            backgroundSources: preface.sources.map(source => ({
              label: [source.publisher || source.title, source.date].filter(Boolean).join(' '),
              ...(source.url && { href: source.url }),
              body: [source.title, [source.publisher, source.date].filter(Boolean).join(' · ')
                + (preface.checkedAt ? ` · ${preface.checkedAt} 확인` : '')].filter(Boolean).join('\n'),
            })),
          }),
          rules: section.rules.map(rule => {
            const wrong = core.WRONG_TYPE_PARTS.has(def.id) ? rule.wrongTypes : [];
            const trap = [
              rule.trap,
              wrong.length ? ['자주 나오는 오답', ...wrong.map(item => `· ${item.type}${item.note ? `: ${item.note}` : ''}`)].join('\n') : '',
            ].filter(Boolean).join('\n\n');
            const evidence = rule.evidence.map(item => {
              const exam = examsById.get(item.qid);
              const filled = filledEvidence(item, exam);
              const order = answerOrder(exam);
              return {
                type: 'flow', title: `기출 근거 문장${item.qid ? ` · ${questionLabel(item.qid)}` : ''}`,
                steps: [
                  { label: '근거 문장', text: filled.quote },
                  ...(order ? [order] : []),
                  ...(filled.ko ? [{ label: '해석', text: filled.ko }] : []),
                  ...(item.why ? [{ label: '정답 근거', text: item.why }] : []),
                ],
              };
            });
            const minis = core.MINI_PARTS.has(def.id) && rule.minis.length ? [{
              type: 'flow', title: '기출 문장 O/X · 어법상 맞으면 O, 틀리면 X',
              steps: rule.minis.map(mini => ({
                label: [`정답 ${mini.answer}`, mini.qid && questionLabel(mini.qid), mini.fromChoice && '빈칸에 선지를 넣어 만든 문장']
                  .filter(Boolean).join(' · '),
                text: [mini.sentence, mini.target && `판정할 곳: ${mini.target}`,
                  mini.answer === 'X' && mini.fix && `바르게 고친 문장: ${mini.fix}`, mini.why].filter(Boolean).join(' / '),
              })),
            }] : [];
            const pairs = core.PAIR_PARTS.has(def.id) && rule.pairs.length ? [{
              type: 'table', title: '헷갈리는 단어 짝', headers: ['단어 짝', '설명', '기출'],
              rows: rule.pairs.map(pair => [`${pair.a} ↔ ${pair.b}`, pair.note, pair.qid ? questionLabel(pair.qid) : '']),
            }] : [];
            const ruleVisuals = [...evidence, ...minis, ...pairs];
            const ids = unique([...rule.questionIds, ...rule.evidence.map(item => item.qid), ...rule.minis.map(item => item.qid),
              ...rule.pairs.map(item => item.qid)]);
            const references = ids.map(id => reference(id, { related: !rule.questionIds.includes(id) }));
            const terms = [...new Map([...asArray(skillTags.get(rule.id)).map(skillTerm), ...rule.signalWords.map(signalTerm)]
              .map(term => [term.label, term])).values()];
            return {
              id: keep(rule.id), number: rule.number, title: rule.title,
              statement: [rule.signal && `신호 · ${rule.signal}`, rule.action && `판단 · ${rule.action}`].filter(Boolean).join('\n'),
              ...(rule.action && { highlight: rule.action }),
              ...(trap && { trap }), concept: [],
              ...(ruleVisuals.length === 1 && { visual: ruleVisuals[0] }), ...(ruleVisuals.length > 1 && { visuals: ruleVisuals }),
              ...(references.length && { references }),
              occurrenceCount: rule.questionIds.length, stars: core.ruleStars(rule),
              ...(terms.length && { terms }),
            };
          }),
        };
      }),
    }));

    const skillHits = core.buildSkillRuleIndex(parts, skillTags);
    volumes.push({
      id: keep('reading-skills'), title: `부록 · ${skillIntro.title}`,
      sections: skillIntro.skillOrder.filter(id => skills.has(id)).map((id, index) => {
        const skill = skills.get(id);
        const definition = skill.definition && [skill.definition.en, skill.definition.ko,
          skill.definition.source != null ? `출처: ${skill.sources[skill.definition.source]?.label ?? ''}` : ''].filter(Boolean).join('\n');
        const list = (title, items) => items.length ? [{
          type: 'flow', title, steps: items.map((item, i) => ({ label: `${i + 1}`, text: item })),
        }] : [];
        const hits = asArray(skillHits.get(id));
        const visuals = [
          ...(skill.steps.length ? [{ type: 'flow', title: '읽는 순서', steps: skill.steps.map(step => ({ label: step.title, text: step.body })) }] : []),
          ...list('시험장 비법', skill.tips),
          ...list('자주 하는 실수', skill.mistakes),
          ...skill.demo.map(demo => ({
            type: 'flow', title: `기출 시연${demo.qid ? ` · ${questionLabel(demo.qid)}` : ''}`,
            steps: [{ label: '지문', text: demo.quote }, ...(demo.ko ? [{ label: '해석', text: demo.ko }] : []),
              ...demo.walk.map((walk, i) => ({ label: `${i + 1}단계`, text: walk }))],
          })),
          ...(hits.length ? [{
            type: 'table', title: '이 스킬을 쓰는 패턴', headers: ['편 · 절', '패턴'],
            rows: hits.map(hit => [`${parts[hit.partIndex].data.title} · ${hit.sectionTitle}`, `패턴 ${hit.rule.number} ${hit.rule.title}`]),
          }] : []),
        ];
        return {
          id: keep(skillSectionId(id)), title: `${skill.en} · ${skill.ko}`,
          intro: [...(index === 0 ? skillIntro.intro : []), skill.oneLine, definition, ...skill.whatItIs].filter(Boolean),
          examFocus: skill.whenInExam,
          ...(visuals.length && { visuals }),
          ...(skill.sources.length && {
            backgroundSources: skill.sources.map(source => ({
              label: source.label, ...(source.href && { href: source.href }), ...(source.note && { body: source.note }),
            })),
          }),
          ...(skill.practiceQids.length && { references: skill.practiceQids.map(id => reference(id)) }),
          rules: [],
        };
      }),
    });

    const preface = await englishPreface(repo);
    return writeBook({
      site: 'english', id: 'english', title: '공무원 영어', examTitle: '9급 공무원 영어',
      subtitle: '9급 국가직·지방직 2017~2026년 기출',
      preface: { title: preface.subtitle, intro: preface.intro, sections: preface.sections },
      offerIds, volumes,
    });
  });
}

/* ───────────────────────── 공무원 국어 ───────────────────────── */

const QUESTION_USES = { application: '지문·보기 적용', comparison: '비교 읽기' };
const GENERAL_SOURCE_CARDS = new Set([
  'orthography', 'commentary', 'pronunciation', 'dict', 'urimal', 'basicDict',
  'examGuide', 'examExamples', 'nationalCurriculum',
  'publicWriting', 'literatureContext', 'literatureOriginal',
]);

async function exportGugeo(repo) {
  return withApp(repo, async module => {
    const book = await module('src/data/gugeoPatternBook.js');
    const { default: studyExamples, studyComparisons } = await module('src/data/gugeoStudyExamples.js');
    const { default: sourceCards } = await module('src/data/gugeoSourceCards.js');
    const { default: literaryDiagrams } = await module('src/data/gugeoLiteraryDiagrams.js');
    const { default: gugeoPreface } = await module('src/data/gugeoPreface.js');
    const { allExams } = await module('src/data/subjects/gugeo/loadExam.js');
    const locked = await lockedExamIds(module, 'gugeo', allExams);
    const website = await readJson(join(root, 'src/data/gugeo/gugeo.json'));
    const offers = siteOffers(await readJson(join(root, 'src/lib/pc-access/app-offers.json')), 'gugeo');
    // 앱의 학습권(premiumUnlocked)은 국가직·지방직 가운데 하나만 가져도 참이다 — 세 상품 모두 잇는다
    const offerIds = offers.filter(offer => offer.subjectId === 'gugeo').map(offer => offer.id);
    if (!offerIds.length) throw new Error('gugeo: PC 상품이 없음');
    const { sources, examReferences, examUses, gugeoBook, readingReferences } = book;

    /** 앱 SourceShelf 와 같은 고름: 범위 카드 → (예문이 없거나 일반 카드가 아니면) 공통 카드 → 자료의 note */
    const sourceFor = (id, scope, examples) => {
      const source = sources[id];
      if (!source) throw new Error(`gugeo: 근거 ${id} 없음`);
      const scoped = sourceCards[scope]?.[id];
      const card = source.bibliography ? null
        : scoped ?? (!examples?.length || !GENERAL_SOURCE_CARDS.has(id) ? sourceCards[id] : null);
      const facts = asArray(card?.examples).map(([label, value]) => `${label}: ${value}`);
      return {
        label: source.bibliography ? `참고 도서 · ${source.title}` : source.title,
        ...(source.href && { href: source.href }),
        body: text(card?.summary ?? source.note),
        ...(facts.length && { facts }),
      };
    };

    const explainItems = exam => {
      const items = asArray(exam.items).filter(item => item.explanation);
      return items.length ? ['선지별 해설', ...items.map(item => `${CIRCLED[Number(item.key) - 1] ?? item.key} ${item.explanation}`)] : [];
    };
    const reference = referenceBuilder({
      site: 'gugeo', subject: 'gugeo', exams: allExams, websiteExams: website.exams, locked, explain: explainItems,
    });
    const proofNotes = id => {
      const proof = examReferences[id];
      if (!proof) return [];
      const connection = proof.connection
        ? [`${proof.connection.title}: ${proof.connection.labels.join(' → ')}`, proof.connection.note] : [];
      const marks = asArray(proof.marks).filter(mark => mark.note).map(mark => `· ${mark.label}: ${mark.note}`);
      return [...connection, ...(marks.length ? ['지문 표시', ...marks] : [])];
    };

    const usedIds = new Set();
    const keep = id => {
      if (usedIds.has(id)) throw new Error(`gugeo: 겹치는 id ${id}`);
      usedIds.add(id);
      return id;
    };

    const volumes = gugeoBook.map(part => ({
      id: keep(part.id), title: part.title,
      sections: part.chapters.flatMap(chapter => chapter.sections).map(section => {
        const sectionExamples = section.patterns.map(pattern => studyExamples[pattern.id]?.[0]).filter(Boolean);
        let number = 0;
        return {
          id: keep(section.id), title: section.title,
          intro: section.intro ? [section.intro] : [], examFocus: section.focus ? [section.focus] : [],
          ...(section.sources?.length && { backgroundSources: section.sources.map(id => sourceFor(id, section.id, sectionExamples)) }),
          rules: section.patterns.map(pattern => {
            const ids = pattern.examIds ?? [pattern.exam];
            const uses = examUses[pattern.id] ?? {};
            const examples = studyExamples[pattern.id] ?? [];
            const comparison = studyComparisons[pattern.id];
            const visuals = [
              ...(examples.length ? [{
                type: 'table', title: '예시와 예문', headers: ['구분', '예문', '까닭'],
                rows: examples.map(([label, sentence, reason]) => [label, sentence, reason]),
              }] : []),
              ...(comparison ? [{
                type: 'table', title: comparison.title, headers: ['구분', '예문'],
                rows: [...comparison.examples.map(([label, sentence]) => [label, sentence]), ['정리', comparison.point]],
              }] : []),
              ...(pattern.table ? [{
                type: 'table', title: pattern.table.title, headers: pattern.table.headings,
                rows: pattern.table.rows.map(row => row.map(text)),
              }] : []),
              ...ids.filter(id => literaryDiagrams[id]).map(id => {
                const diagram = literaryDiagrams[id];
                return {
                  type: 'flow', title: `작품 분석 · ${diagram.kind} · ${diagram.work}: ${diagram.title} (${examReferences[id]?.label ?? questionLabel(id)})`,
                  steps: diagram.steps.map(([label, value]) => ({ label, text: value })),
                };
              }),
            ];
            const exampleSources = examples.flatMap(([, , , refs]) => refs).map(([title, href]) => ({ label: title, href }));
            const comparisonSources = asArray(comparison?.references).map(([title, href]) => ({ label: title, href }));
            const diagramSources = ids.map(id => literaryDiagrams[id]?.source).filter(Boolean)
              .map(id => ({ ...sourceFor(id, pattern.id, []), label: `작품 출처 · ${sources[id].title}` }));
            const ruleSources = [...pattern.sources.map(id => sourceFor(id, pattern.id, examples)),
              ...diagramSources, ...exampleSources, ...comparisonSources];
            const references = ids.map(id => {
              const clue = pattern.examClues?.[id] ?? (id === pattern.exam ? pattern.clue : null);
              const use = uses[id];
              return reference(id, {
                related: Boolean(use),
                extra: [use && `이 패턴에서 쓰는 법: ${QUESTION_USES[use]}`,
                  ...(clue ? ['기출로 이해하기', clue] : []), ...proofNotes(id)],
              });
            });
            const [before, key, after] = pattern.lead;
            return {
              id: keep(pattern.id), number: ++number, title: pattern.title,
              statement: `${before ?? ''}${key ?? ''}${after ?? ''}`.trim(), ...(text(key) && { highlight: key }),
              ...(pattern.trap && { trap: pattern.trap }), concept: asArray(pattern.concept).map(text).filter(Boolean),
              ...(visuals.length === 1 && { visual: visuals[0] }), ...(visuals.length > 1 && { visuals }),
              sources: [...new Map(ruleSources.map(source => [`${source.label}|${source.href ?? ''}`, source])).values()],
              references, occurrenceCount: ids.filter(id => !uses[id]).length,
            };
          }),
        };
      }),
    }));

    const referenceTitles = ['examGuide', 'examExamples', 'commentary', ...readingReferences]
      .map(id => sources[id]).filter(Boolean).map(source => source.title);
    return writeBook({
      site: 'gugeo', id: 'gugeo', title: '공무원 국어', examTitle: '9급 공무원 국어',
      subtitle: '9급 국가직·지방직 2017~2026년 기출',
      preface: {
        title: gugeoPreface.title, intro: gugeoPreface.intro,
        sections: gugeoPreface.sections.map(({ title, paragraphs, hasReferences }) => ({
          title, paragraphs: [...paragraphs, ...(hasReferences ? [`집필 참고 자료\n${referenceTitles.join('\n')}`] : [])],
        })),
      },
      offerIds, volumes,
    });
  });
}

const [site, checkout] = process.argv.slice(2);
if (!['english', 'gugeo'].includes(site) || !checkout) {
  console.error('Usage: node scripts/import-pattern-books-english-gugeo.mjs english|gugeo /path/to/app');
  process.exitCode = 2;
} else {
  const written = await (site === 'english' ? exportEnglish : exportGugeo)(resolve(checkout));
  const sections = written.volumes.flatMap(volume => volume.sections);
  console.log({
    site, volumes: written.volumes.length, sections: sections.length,
    patterns: sections.reduce((total, section) => total + section.rules.length, 0),
    firstVolume: written.volumes[0].title,
  });
}
