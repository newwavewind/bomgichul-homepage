// 사료 한국사 패턴 기본서 보강(2026-12-10) — 앱(사료 한국사 1.3.20)과 같은 보강을 홈페이지 정본에 얹는다.
// 자료: scripts/history-pattern-extras.json (앱 저장소 scripts/history-pattern-extras.json 과 같은 파일).
// 본문 문장은 건드리지 않는다. 앱 apply-history-pattern-extras.mjs 와 같은 차례·같은 규칙:
//  1. pathReplacements: 자리를 가리킨 출처 교체(part<N> = N번째 편)
//  2. hrefReplacements·hrefFixes: 같은 주소의 출처를 모두 교체 — 새 주소가 같은 목록에 이미 있으면 옛 항목을 지운다
//  3. labelFixes: 표제 바로잡기
//  4. removeSources: 패턴과 맞지 않는 출처 빼기(같은 목록에 맞는 출처가 남는 것만)
//  5. eras: 절 머리 연표 한 줄 { text, source }
//  6. eraParallels: 같은 때 다른 나라 [{ country, label, years, why, source, source2? }]
//  7. eraSplits: 왕·사건별 연표 [{ label, years, source }]
// 여러 번 돌려도 결과가 같다. import-pattern-books-history.mjs 가 책을 쓰기 전에 부른다.
// 따로 쓰기: node scripts/apply-history-pattern-extras.mjs  (data/pattern-books/history--simhwa.json.gz 를 고쳐 쓴다)
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const extrasFile = join(root, 'scripts/history-pattern-extras.json');
export const historyBookFile = join(root, 'data/pattern-books/history--simhwa.json.gz');
export const saryoIndexFile = join(root, 'scripts/history-pattern-saryo.json');
// 화면에 쓰는 책 이름은 앱 이름 그대로 띄어 쓴다(앱 1.3.20 과 같게, 12-10 사용자)
export const HISTORY_BOOK_TITLE = '사료 한국사';

/**
 * 패턴 카드 「관련 사료」(앱 saryoForRule 과 같은 규칙) — 근거 문항 차례대로 그 문항이 쓰는 사료(앱 saryo.json 차례)를 모아
 * 겹침 없이 앞에서 셋. 카드 자료(제목·그림·설명·출처)는 책에 한 번만(book.saryoCards), 패턴은 id 만(rule.saryoIds).
 * 그림은 앱과 같은 공개 R2 주소(본체 Worker 를 거치지 않는다).
 */
export function attachHistorySaryo(book, index = JSON.parse(readFileSync(saryoIndexFile, 'utf8'))) {
  const { byExam, cards, imageOrigin } = index;
  const used = new Set();
  let links = 0;
  let missing = 0;
  for (const volume of book.volumes) for (const section of volume.sections) for (const rule of section.rules) {
    delete rule.saryo;
    const seen = [];
    for (const reference of rule.references ?? []) {
      for (const id of byExam[reference.id.split('#')[0]] ?? []) if (!seen.includes(id)) seen.push(id);
    }
    const ids = seen.slice(0, 3).filter(id => {
      if (cards[id]) return true;
      missing += 1;
      return false;
    });
    links += ids.length;
    ids.forEach(id => used.add(id));
    if (ids.length) rule.saryoIds = ids; else delete rule.saryoIds;
  }
  book.saryoCards = Object.fromEntries([...used].sort().map(id => {
    const { file, ...card } = cards[id];
    return [id, { id, ...card, src: imageOrigin + file }];
  }));
  return { links, cards: used.size, missing };
}

function* sourceLists(volume) {
  for (const section of volume.sections) {
    if (section.backgroundSources) yield section.backgroundSources;
    for (const rule of section.rules) {
      if (rule.sources) yield rule.sources;
      for (const term of rule.terms ?? []) if (term.sources) yield term.sources;
    }
  }
}

function listAt(volume, path) {
  // 「sections[10].rules[0].sources[1]」 꼴만 받는다
  const m = path.match(/^sections\[(\d+)\]\.rules\[(\d+)\]\.(sources|terms\[(\d+)\]\.sources)\[(\d+)\]$/u)
    ?? path.match(/^sections\[(\d+)\]\.(backgroundSources)\[(\d+)\]$/u);
  if (!m) return null;
  if (m[2] === 'backgroundSources') return { list: volume.sections[Number(m[1])]?.backgroundSources, index: Number(m[3]) };
  const rule = volume.sections[Number(m[1])]?.rules[Number(m[2])];
  const list = m[4] !== undefined ? rule?.terms?.[Number(m[4])]?.sources : rule?.sources;
  return { list, index: Number(m[5]) };
}

export function applyHistoryPatternExtras(book, extras = JSON.parse(readFileSync(extrasFile, 'utf8'))) {
  const volumes = book.volumes;
  const count = { path: 0, href: 0, dropDup: 0, label: 0, removed: 0, era: 0, parallel: 0, split: 0 };
  const problems = [];

  function replaceIn(list, index, next) {
    if (list.some((s, i) => i !== index && s.href === next.href)) {
      list.splice(index, 1);
      count.dropDup += 1;
    } else {
      list[index] = { ...next };
    }
  }

  // 1. 자리별
  for (const r of extras.pathReplacements ?? []) {
    // 앱이 그 뒤에 근거를 직접 바꾼 자리(superseded) — 옛 교체를 다시 걸지 않는다(12-15 우리역사넷 → 대백과)
    if (r.superseded) continue;
    const volume = volumes[Number(r.part.replace(/^part/u, '')) - 1];
    const at = volume ? listAt(volume, r.path) : null;
    if (!at) { problems.push(`자리 꼴 모름 ${r.part} ${r.path}`); continue; }
    const { list, index } = at;
    if (!Array.isArray(list) || list[index]?.href !== r.oldHref) {
      if (!(list ?? []).some(s => s.href === r.new.href)) problems.push(`자리 못 찾음 ${r.part} ${r.path}`);
      continue;
    }
    replaceIn(list, index, r.new);
    count.path += 1;
  }

  // 2. 주소별
  const byHref = new Map([
    ...Object.entries(extras.hrefReplacements ?? {}),
    ...(extras.hrefFixes ?? []).map(f => [f.oldHref, f.new]),
  ]);
  for (const volume of volumes) {
    for (const list of sourceLists(volume)) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const next = byHref.get(list[i].href);
        if (!next) continue;
        replaceIn(list, i, next);
        count.href += 1;
      }
    }
  }

  // 3. 표제
  for (const fix of extras.labelFixes ?? []) {
    for (const volume of volumes) for (const list of sourceLists(volume)) for (const s of list) {
      if (s.href === fix.href && s.label !== fix.label) { s.label = fix.label; count.label += 1; }
    }
  }

  // 4. 빼기
  for (const cut of extras.removeSources ?? []) {
    for (const volume of volumes) for (const section of volume.sections) for (const rule of section.rules) {
      if (rule.number !== cut.ruleNumber || !rule.sources) continue;
      const before = rule.sources.length;
      const kept = rule.sources.filter(s => s.href !== cut.href);
      if (kept.length && kept.length < before) { rule.sources = kept; count.removed += before - kept.length; }
    }
  }

  // 5~7. 연표·같은 때 다른 나라·왕·사건별
  const sectionIds = new Set();
  for (const volume of volumes) for (const section of volume.sections) {
    sectionIds.add(section.id);
    const era = extras.eras?.[section.id];
    if (era) { section.era = era; count.era += 1; } else delete section.era;
    const parallel = extras.eraParallels?.[section.id];
    if (parallel?.length) { section.eraParallel = parallel; count.parallel += parallel.length; } else delete section.eraParallel;
    const split = extras.eraSplits?.[section.id];
    if (split?.length) { section.eraSplit = split; count.split += 1; } else delete section.eraSplit;
  }
  for (const key of ['eras', 'eraParallels', 'eraSplits']) {
    for (const id of Object.keys(extras[key] ?? {})) if (!sectionIds.has(id)) problems.push(`없는 절 ${key} ${id}`);
  }

  const leftoverWiki = [];
  for (const volume of volumes) for (const list of sourceLists(volume)) for (const s of list) {
    if (/wikipedia/u.test(s.href ?? '') || /위키백과/u.test(s.label ?? '')) leftoverWiki.push(`${volume.id} ${s.label}`);
  }
  return { ...count, leftoverWiki, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const book = JSON.parse(gunzipSync(readFileSync(historyBookFile)).toString('utf8'));
  const report = applyHistoryPatternExtras(book);
  book.title = HISTORY_BOOK_TITLE;
  report.saryo = attachHistorySaryo(book);
  writeFileSync(historyBookFile, gzipSync(JSON.stringify(book) + '\n'));
  console.log(JSON.stringify(report, null, 1));
  if (report.problems.length || report.leftoverWiki.length) process.exitCode = 1;
}
