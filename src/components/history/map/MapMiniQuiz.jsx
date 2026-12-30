'use client'
// @ts-nocheck — 앱(사료한국사) MapMiniQuiz.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 지도 한 장 아래의 미니 퀴즈 — 그 지도에 나오는 것만으로 지도 문제·숨은 장소 찾기·인물 발자취를 짧게 푼다.
// (전체 판은 지도 목록 맨 아래 단추로 들어간다)
import { useMemo, useState } from 'react'
import { buildQuestions, shuffle } from '@/lib/history-map/data/quiz'
import HistoryMapQuiz from './HistoryMapQuiz'
import HistoryPlaceHunt, { huntPlacesOf } from './HistoryPlaceHunt'
import { ALL_TRAIL_LIST as TRAILS } from './HistoryPersonTrails'
import { placeIndex } from './HistoryPlaceDict'
import { yearValue } from '@/lib/history-map/data/places'

const MINI = 5

// 이 지도에 나오는 곳에 발자취를 남긴 인물 — 「이곳에 발자취를 남긴 인물은?」
function trailQuestionsOf(mapId) {
  const places = placeIndex().filter(p => p.events.some(e => e.mapId === mapId))
  const qs = []
  for (const place of places) {
    // 이 지도가 그곳에서 다루는 해 — 그 무렵(앞뒤 8년)에 그곳에 있던 인물만 묻는다(선사 지도의 「서울」에 조선 인물이 걸리지 않게)
    const years = place.events.filter(e => e.mapId === mapId).map(e => yearValue(e.year)).filter(v => v !== 9999 && v !== -9999)
    if (!years.length) continue
    const names = [place.name, ...place.others]
    // 이름이 같고(옛 이름 포함) 자리도 가까운 곳만 — 거리만 보면 명량(울돌목)에 진도의 김방경이 걸린다
    const visits = t => t.stops.filter(s => {
      const sn = s.name.split(/[ ·(]/)[0]
      return names.some(n => n === s.name || n === sn || s.name.startsWith(n + ' ')) && Math.hypot(s.lat - place.lat, (s.lon - place.lon) * Math.cos(place.lat * Math.PI / 180)) < 0.3
    })
    const visitors = new Set()
    const hits = []
    for (const t of TRAILS) {
      const vs = visits(t)
      if (!vs.length) continue
      visitors.add(t.id)
      const stop = vs.find(s => years.some(y => Math.abs(yearValue(s.year) - y) <= 8))
      if (stop) hits.push({ trail: t, stop })
    }
    for (const h of hits.slice(0, 2)) {
      const others = TRAILS.filter(t => !visitors.has(t.id))
      const sameEra = others.filter(t => t.era === h.trail.era)
      const wrong = shuffle(sameEra.length >= 3 ? sameEra : others).slice(0, 3)
      if (qs.some(q => q.trail.id === h.trail.id && q.stop === h.stop)) continue // 가산·가산 다복동처럼 같은 일이 두 번 묻지 않게
      qs.push({ key: `${place.id}|${h.trail.id}`, place, ...h, choices: shuffle([h.trail, ...wrong]) })
    }
  }
  return qs
}

function TrailMini({ mapId, onOpenTrail }) {
  const pool = useMemo(() => trailQuestionsOf(mapId), [mapId])
  const deal = () => shuffle(pool).slice(0, MINI)
  const [round, setRound] = useState(deal)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)
  if (at >= round.length) {
    return (
      <div className="hmm-done">
        <p className="hmm-done__n"><b>{score}</b> / {round.length}</p>
        <button type="button" className="hmq-next" onClick={() => { setRound(deal()); setAt(0); setPicked(null); setScore(0) }}>다시 풀기</button>
      </div>
    )
  }
  const q = round[at]
  const answered = picked != null
  return (
    <div className="hmm-trail">
      <p className="hmm-trail__n">{at + 1} / {round.length}</p>
      <p className="hmm-trail__q"><b>{q.place.name}</b>에 발자취를 남긴 인물은?</p>
      <div className="hmm-trail__choices">
        {q.choices.map(t => {
          const state = !answered ? '' : t.id === q.trail.id ? ' is-right' : t.id === picked ? ' is-wrong' : ''
          return (
            <button key={t.id} type="button" className={`hmm-choice${state}`} disabled={answered} onClick={() => { setPicked(t.id); if (t.id === q.trail.id) setScore(v => v + 1) }}>
              {t.name}<small>{t.life}</small>
            </button>
          )
        })}
      </div>
      {answered ? (
        <div className="hmm-trail__a">
          <p className="hmm-trail__res">{picked === q.trail.id ? '맞았어요!' : `정답은 ${q.trail.name}`}</p>
          <p className="hmm-trail__stop"><b>{q.stop.year}</b>{q.stop.text}</p>
          <div className="hmm-trail__foot">
            <button type="button" className="hpd-ev__map" onClick={() => onOpenTrail(q.trail.id)}>{q.trail.name} 발자취 따라가기 ›</button>
            <button type="button" className="hmq-next" onClick={() => { setAt(at + 1); setPicked(null) }}>{at + 1 < round.length ? '다음' : '결과 보기'}</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function MapMiniQuiz({ spec, mapId, mapTitle, examsById, isExamLocked, onOpenExam, onOpenMap, onOpenPlace, onOpenTrail }) {
  const specs = useMemo(() => [spec], [spec])
  const counts = useMemo(() => ({
    map: buildQuestions(specs).length,
    hunt: huntPlacesOf(mapId).length,
    trail: trailQuestionsOf(mapId).length,
  }), [specs, mapId])
  const tabs = [
    { id: 'map', label: '지도 문제', n: counts.map, min: 1 },
    { id: 'hunt', label: '숨은 장소', n: counts.hunt, min: 3 },
    { id: 'trail', label: '인물 발자취', n: counts.trail, min: 1 },
  ].filter(t => t.n >= t.min)
  // 처음엔 접어 두고, 누른 퀴즈만 연다(다시 누르면 접힘)
  const [tab, setTab] = useState(null)
  if (!tabs.length) return null
  const on = tabs.some(t => t.id === tab) ? tab : null
  return (
    <section className="hmm">
      <p className="hmm__k">이 지도 미니 퀴즈</p>
      <div className="hmm-tabs" role="tablist">
        {tabs.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={on === t.id} className={`hmm-tab${on === t.id ? ' is-on' : ''}`} onClick={() => setTab(v => (v === t.id ? null : t.id))}>{t.label}<small>{t.n}</small></button>
        ))}
      </div>
      {on ? <div className="hmm-body">
        {on === 'map' ? <HistoryMapQuiz key={`m-${mapId}`} specs={specs} title={mapTitle} rounds={MINI} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenMap={onOpenMap} onOpenPlace={onOpenPlace} /> : null}
        {on === 'hunt' ? <HistoryPlaceHunt key={`h-${mapId}`} mapId={mapId} rounds={MINI} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenPlace={onOpenPlace} /> : null}
        {on === 'trail' ? <TrailMini key={`t-${mapId}`} mapId={mapId} onOpenTrail={onOpenTrail} /> : null}
      </div> : <p className="hmm__tip">풀 퀴즈를 눌러 보세요. 이 지도에 나오는 것만 {MINI}문제씩 나와요.</p>}
    </section>
  )
}
