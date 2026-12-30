// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 역사 지도 목록 — 기출 850문항 판정(2026-12-29)에서 나온 지도 후보와, 다 만든 지도(spec)를 잇는다.
// 지도마다 걸린 기출: core(지도로 바로 푸는 문항) · help(지도로 보면 쉬워지는 문항) · weak(그 지역이 나오는 문항)
import PLAN from './plan.json'
import EXAM_TOPICS from './examTopics.json'
import { GORYEO_ANCHORS, GORYEO_POLITIES, GORYEO_SLICES, GORYEO_SOURCES } from './goryeo'
import { HUSAMGUK_ANCHORS, HUSAMGUK_POLITIES, HUSAMGUK_SLICES, HUSAMGUK_SOURCES } from './husamguk'
import { MAP_SPECS } from './maps/index'

export const ERA_LABELS = {
  prehistory: '선사', gojoseon: '고조선·여러 나라', samguk: '삼국', nambuk: '남북국', husamguk: '후삼국',
  goryeo: '고려', joseon1: '조선 전기', joseon2: '조선 후기', gaehang: '개항기·대한 제국',
  japan: '일제 강점기', modern: '현대', local: '지역사',
}
export const ERA_ORDER = Object.keys(ERA_LABELS)

const SPECS = {
  husamguk: { id: 'husamguk', title: '후삼국의 성립과 통일', base: 'korea', view: { x: 395, y: 325, w: 460, h: 650 }, polities: HUSAMGUK_POLITIES, anchors: HUSAMGUK_ANCHORS, slices: HUSAMGUK_SLICES, sources: HUSAMGUK_SOURCES },
  goryeo: { id: 'goryeo', title: '고려 영토 변화', base: 'korea', view: { x: 345, y: 150, w: 520, h: 820 }, polities: GORYEO_POLITIES, anchors: GORYEO_ANCHORS, slices: GORYEO_SLICES, sources: GORYEO_SOURCES },
  ...Object.fromEntries(MAP_SPECS.map(spec => [spec.id, spec])),
}

// 지도 안(연표·장소 목록)에 실제로 단 문항 id 모으기
const usedExams = spec => {
  const ids = new Set()
  const walk = v => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') { if (Array.isArray(v.exams)) v.exams.forEach(id => ids.add(id)); Object.values(v).forEach(walk) }
  }
  walk(spec.slices); walk(spec.places)
  return ids
}
// 다 만든 지도는 판정 묶음 가운데 지도에 실제로 단 문항만 남기고(묶음에 잘못 섞인 문항은 빠짐),
// 판정 묶음 밖인데 지도에 단 문항은 「보면 쉬워지는 문항」에 더한다
const examsFor = (item, spec) => {
  if (!spec || ['husamguk', 'goryeo'].includes(item.id)) return { core: item.core, help: item.help, weak: item.weak, also: [] }
  const used = usedExams(spec)
  const planned = new Set([...item.core, ...item.help, ...item.weak])
  // 판정 묶음 밖 문항은 단원이 이 지도 주제(판정 묶음 문항들의 단원)와 같을 때만 「쉬워지는 문항」에 넣고,
  // 이 지도 내용이 선지(주로 틀린 보기)로만 나오는 다른 단원 문항은 따로 모은다
  const topics = new Set([...planned].map(id => EXAM_TOPICS[id]).filter(Boolean))
  const extra = [...used].filter(id => !planned.has(id)).sort()
  return {
    core: item.core.filter(id => used.has(id)),
    help: [...item.help.filter(id => used.has(id)), ...extra.filter(id => topics.has(EXAM_TOPICS[id]))],
    weak: item.weak.filter(id => used.has(id)),
    also: extra.filter(id => !topics.has(EXAM_TOPICS[id])),
  }
}

export const MAP_CATALOG = PLAN.map(item => {
  const exams = examsFor(item, SPECS[item.id])
  const spec = SPECS[item.id] ? { ...SPECS[item.id], exams } : null
  return {
    id: item.id,
    title: SPECS[item.id]?.title ?? item.title,
    era: item.era,
    year: item.year,
    kind: item.kind,
    topics: item.topics,
    exams,
    examCount: exams.core.length + exams.help.length + exams.weak.length,
    score: exams.core.length * 3 + exams.help.length * 2 + exams.weak.length,
    spec,
    ready: Boolean(spec),
  }
})
export const mapById = new Map(MAP_CATALOG.map(item => [item.id, item]))

// 문항 → 그 문항이 걸린 지도(장면) — 문제 해설 밑 「이 문항의 지도」 단추에 쓴다.
// 연표·장소 목록에 단 장면이 있으면 그 장면으로, 없으면 지도 첫 장면으로 연다
export function buildExamMapIndex() {
  const index = new Map()
  const push = (examId, link) => {
    if (!index.has(examId)) index.set(examId, [])
    const list = index.get(examId)
    if (!list.some(item => item.mapId === link.mapId)) list.push(link)
  }
  for (const item of MAP_CATALOG) {
    if (!item.spec) continue
    const spec = item.spec
    for (const slice of spec.slices ?? []) {
      const ids = new Set()
      for (const t of slice.timeline ?? []) for (const id of t.exams ?? []) ids.add(id)
      for (const pin of slice.pins ?? []) {
        for (const pid of pin.places ?? (pin.place ? [pin.place] : [])) {
          for (const it of spec.places?.[pid]?.items ?? []) for (const id of it.exams ?? []) ids.add(id)
        }
      }
      for (const id of ids) push(id, { mapId: item.id, sliceId: slice.id, title: item.title, scene: slice.short ?? slice.yearLabel ?? '' })
    }
    for (const id of [...item.exams.core, ...item.exams.help, ...item.exams.weak]) push(id, { mapId: item.id, sliceId: null, title: item.title, scene: '' })
  }
  return index
}
