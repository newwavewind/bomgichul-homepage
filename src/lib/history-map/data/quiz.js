// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 지도 문제 — 기출이 자주 쓰는 「지도에 (가)~(라)를 찍고 그곳의 일을 묻는」 꼴을 지도 자료에서 그대로 만든다.
// 문제의 재료는 그 장면의 이름표(장소 활동)와 전투 X 표시(연표)뿐이고, 기출 문항이 달린 일만 묻는다(기출 중심).
import { BASES } from './bases.js'

export const LETTERS = ['가', '나', '다', '라']

function frame(spec, slice) {
  const base = BASES[slice.base ?? spec.base ?? 'korea']
  const view = slice.view ?? spec.view ?? { x: 0, y: 0, w: base.width, h: base.height }
  return { base, view, k: view.w / base.refWidth }
}

const shortName = name => name.split(' — ')[0]

// 장면 하나에서 문제로 쓸 수 있는 자리 — 화면 안에 있고, 서로 너무 붙지 않은 것만
export function sliceMarkers(spec, slice) {
  const { base, view, k } = frame(spec, slice)
  const byName = new Map()
  // facts 가 없는 자리는 오답 보기로만 쓴다(같은 지도의 다른 장면 전투 자리, 장면의 이름 점)
  // notes: 그곳이 어떤 곳인지(이름표 설명), all: 그 자리의 일 전부(기출 없는 일 포함) — 답을 본 뒤 공부거리로 보여 준다
  const add = (name, lat, lon, facts, decoyOk = false, notes = [], all = facts) => {
    const key = shortName(name)
    const usable = facts.filter(fact => fact.exams?.length)
    if (!usable.length && !decoyOk) return
    const found = byName.get(key)
    if (found) { found.facts.push(...usable); found.notes.push(...notes); found.all.push(...all); return }
    byName.set(key, { id: key, name: key, lat, lon, facts: [...usable], notes: [...notes], all: [...all] })
  }
  const anchorNote = anchor => (anchor.name.includes(' — ') ? [anchor.name.split(' — ').slice(1).join(' — ')] : [])
  for (const pin of slice.pins ?? []) {
    const ids = pin.places ?? (pin.place ? [pin.place] : [])
    const places = ids.map(id => spec.places?.[id]).filter(Boolean)
    const facts = places.flatMap(place => place.items ?? [])
    add(pin.name, pin.lat, pin.lon, facts, false, places.map(place => place.note).filter(Boolean))
  }
  for (const item of slice.timeline ?? []) {
    const anchor = item.point ? spec.anchors?.[item.point] : null
    if (anchor) add(anchor.name, anchor.lat, anchor.lon, [item], false, anchorNote(anchor))
  }
  for (const id of slice.points ?? []) {
    const anchor = spec.anchors?.[id]
    if (anchor) add(anchor.name, anchor.lat, anchor.lon, [], true, anchorNote(anchor))
  }
  for (const other of spec.slices ?? []) {
    if (other === slice) continue
    for (const item of other.timeline ?? []) {
      const anchor = item.point ? spec.anchors?.[item.point] : null
      if (anchor) add(anchor.name, anchor.lat, anchor.lon, [], true, anchorNote(anchor), [item])
    }
  }
  const margin = 18 * k
  const gap = 46 * k
  const kept = []
  for (const marker of [...byName.values()].sort((a, b) => (b.facts.length > 0) - (a.facts.length > 0))) {
    const [x, y] = base.project(marker.lat, marker.lon)
    if (x < view.x + margin || x > view.x + view.w - margin || y < view.y + margin || y > view.y + view.h - margin) continue
    if (kept.some(other => Math.hypot(other.x - x, other.y - y) < gap)) continue
    kept.push({ ...marker, x, y })
  }
  return kept
}

// 같은 글이 다른 자리에도 있으면 답이 둘이 되니 뺀다
function uniqueFacts(marker, markers) {
  const others = new Set(markers.filter(m => m !== marker).flatMap(m => m.facts.map(f => f.text)))
  const seen = new Set()
  return marker.facts.filter(fact => {
    if (others.has(fact.text) || seen.has(fact.text)) return false
    seen.add(fact.text)
    return true
  })
}

// 지도들에서 낼 수 있는 문제 전부 — { mapId, sliceId, markers(보기, 서쪽부터 (가)), answer, fact }
export function buildQuestions(specs) {
  const out = []
  for (const spec of specs) {
    for (const slice of spec.slices ?? []) {
      const markers = sliceMarkers(spec, slice)
      if (markers.length < 2) continue
      for (const marker of markers.filter(m => m.facts.length)) {
        for (const fact of uniqueFacts(marker, markers)) {
          out.push({ key: `${spec.id}|${slice.id}|${marker.id}|${fact.text}`, mapId: spec.id, sliceId: slice.id, answer: marker.id, fact, markers })
        }
      }
    }
  }
  return out
}

// 문제 하나를 보기 넷 이하로 줄여 내놓는다 — 답은 꼭 넣고, 나머지는 섞어서 고른다
export function dealQuestion(question, random = Math.random) {
  const answer = question.markers.find(m => m.id === question.answer)
  const rest = question.markers.filter(m => m !== answer).sort(() => random() - 0.5).slice(0, LETTERS.length - 1)
  const options = [answer, ...rest].sort((a, b) => a.x - b.x || a.y - b.y).map((m, i) => ({ ...m, letter: LETTERS[i] }))
  return { ...question, options }
}

export function shuffle(list, random = Math.random) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
