'use client'
// @ts-nocheck — 앱(사료한국사) HistoryPlaceHunt.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 숨은 장소 찾기 — 이름 없는 한반도 바탕에 「○○을 짚어 보세요」. 손끝으로 짚은 자리와 실제 자리의 거리로 점수를 준다.
// 장소는 장소 사전(기출이 2문항 넘게 걸린 한반도 안의 곳)에서 고르고, 답을 본 뒤에는 그곳에서 일어난 일과 기출을 보여 준다.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BASES } from '@/lib/history-map/data/bases'
import { ERA_LABELS } from './mapData'
import { shuffle } from '@/lib/history-map/data/quiz'
import { ExamChips, MapCanvas } from './HistoryMapView'
import { placeIndex } from './HistoryPlaceDict'

const ROUND = 8
const base = BASES.korea
const [vx0, vy0] = base.project(43.15, 123.9)
const [vx1, vy1] = base.project(33.05, 131.1)
const VIEW = { x: vx0, y: vy0, w: vx1 - vx0, h: vy1 - vy0 }
const k = VIEW.w / base.refWidth
const spec = { id: 'hunt', base: 'korea', slices: [] }
const slice = { id: 'hunt', view: VIEW }
// 한반도판 투영의 역(bases: x=(lon−118.5)×71.43, y=(43.6−lat)×90.65)
const unproject = (x, y) => [43.6 - y / 90.65, x / 71.43 + 118.5]
function km([lat1, lon1], [lat2, lon2]) {
  const r = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(a))
}
const GRADES = [
  [25, 100, '딱 맞혔어요!', 'right'],
  [60, 70, '아주 가까워요', 'near'],
  [120, 40, '근처까지 왔어요', 'near'],
  [Infinity, 0, '조금 멀어요', 'far'],
]
const josaEul = word => {
  const c = word.slice(-1).charCodeAt(0)
  if (c < 0xac00 || c > 0xd7a3) return `${word}을(를)`
  return `${word}${(c - 0xac00) % 28 ? '을' : '를'}`
}

function pool() {
  return placeIndex().filter(p => p.examCount >= 2 && p.lat > 33 && p.lat < 43.1 && p.lon > 124 && p.lon < 131 && !/[·(]/.test(p.name) && p.name.length <= 7)
}

const inKorea = p => p.lat > 33 && p.lat < 43.1 && p.lon > 124 && p.lon < 131
export function huntPlacesOf(mapId) {
  return placeIndex().filter(p => inKorea(p) && p.events.some(e => e.mapId === mapId) && !/[·(]/.test(p.name) && p.name.length <= 9)
}

// 장소 사전에 다녀오는 동안 판(장소·점수·짚은 자리)과 스크롤 자리를 맡아 둔다 — 돌아오면 그 자리 그대로
let resume = null

export default function HistoryPlaceHunt({ examsById, isExamLocked, onOpenExam, onOpenPlace, mapId = null, rounds = ROUND }) {
  // mapId 를 주면 그 지도에 나오는 곳만(지도 안 미니 퀴즈)
  const all = useMemo(() => (mapId ? huntPlacesOf(mapId) : pool()), [mapId])
  const [saved] = useState(() => (resume?.mapId === mapId ? resume : null))
  // 개발 모드(StrictMode)는 초기값 함수를 두 번 부르므로, 맡긴 판은 그리고 난 뒤에 비운다
  useLayoutEffect(() => { resume = null }, [])
  const [round, setRound] = useState(() => saved?.round ?? shuffle(all).slice(0, rounds))
  const [at, setAt] = useState(saved?.at ?? 0)
  const [tap, setTap] = useState(saved?.tap ?? null)
  const [hint, setHint] = useState(saved?.hint ?? false)
  const [score, setScore] = useState(saved?.score ?? 0)
  const wrap = useRef(null)
  useLayoutEffect(() => { if (saved) window.scrollTo(0, saved.y) }, [saved])
  const goPlace = id => { resume = { mapId, round, at, tap, hint, score, y: window.scrollY }; onOpenPlace(id); requestAnimationFrame(() => window.scrollTo(0, 0)) }

  if (at >= round.length) {
    const max = round.length * 100
    return (
      <section className="hmq hmq--done">
        <p className="hmq-done__k">숨은 장소 찾기</p>
        <p className="hmq-done__n"><b>{score}</b> / {max}점</p>
        <p className="hmq-done__d">{score >= max * 0.8 ? '머릿속에 지도가 다 들어 있네요!' : score >= max * 0.5 ? '잘했어요. 먼 곳은 장소 사전에서 한 번 더 봐요.' : '처음엔 어려워요. 몇 번 하면 지도가 눈에 익어요.'}</p>
        <button type="button" className="hmq-next" onClick={() => { setRound(shuffle(all).slice(0, rounds)); setAt(0); setTap(null); setScore(0); setHint(false) }}>새 장소로 다시</button>
      </section>
    )
  }

  const place = round[at]
  const [tx, ty] = base.project(place.lat, place.lon)
  const answered = tap != null
  const dist = answered ? km(unproject(tap.x, tap.y), [place.lat, place.lon]) : 0
  const grade = answered ? GRADES.find(g => dist <= g[0]) : null
  const masks = [place.name, ...place.others].sort((a, b) => b.length - a.length)
  const mask = text => masks.reduce((t, n) => t.split(n).join('○○'), text)
  const hintEvent = place.events.find(e => e.exams.length) ?? place.events[0]

  const onTap = event => {
    if (answered) return
    const svg = wrap.current?.querySelector('svg')
    if (!svg) return
    const pt = svg.createSVGPoint()
    pt.x = event.clientX; pt.y = event.clientY
    const p = pt.matrixTransform(svg.getScreenCTM().inverse())
    const d = km(unproject(p.x, p.y), [place.lat, place.lon])
    const g = GRADES.find(x => d <= x[0])
    setTap({ x: p.x, y: p.y })
    setScore(v => v + Math.max(0, g[1] - (hint && g[1] ? 10 : 0)))
  }

  return (
    <section className="hmq hhunt">
      <div className="hmq-top">
        <span className="hmq-top__k">숨은 장소 찾기</span>
        <span className="hmq-top__n">{at + 1} / {round.length} · {score}점</span>
      </div>
      <div className="hmq-q">
        <p className="hmq-q__map">이름 없는 지도</p>
        <p className="hmq-q__t hhunt-q"><span className="hhunt-name">{place.name}</span>{josaEul(place.name).slice(place.name.length)} 지도에서 짚어 보세요</p>
        {hint || answered ? (
          <p className="hhunt-hint"><b>힌트</b> {ERA_LABELS[hintEvent.era]} · {hintEvent.year} — {answered ? hintEvent.text : mask(hintEvent.text)}</p>
        ) : (
          <button type="button" className="hhunt-hintbtn" onClick={() => setHint(true)}>힌트 보기 (−10점)</button>
        )}
      </div>
      <div ref={wrap} className={`hhunt-map${answered ? '' : ' is-live'}`} onClick={onTap}>
        <MapCanvas spec={spec} slice={slice} ariaLabel="이름을 지운 한반도 지도 — 짚어서 답하기">
          {answered ? (
            <>
              <line x1={tap.x} y1={tap.y} x2={tx} y2={ty} className="hhunt-line" style={{ strokeWidth: 3 * k, strokeDasharray: `${8 * k} ${6 * k}` }} />
              <circle cx={tx} cy={ty} r={25 / 1.22} className="hhunt-ok" />
              <g transform={`translate(${tap.x} ${tap.y})`} className="hhunt-tap">
                <path d={`M${-9 * k},${-9 * k}L${9 * k},${9 * k}M${9 * k},${-9 * k}L${-9 * k},${9 * k}`} style={{ strokeWidth: 4 * k }} />
              </g>
              <circle cx={tx} cy={ty} r={9 * k} className="hpd-dot" style={{ strokeWidth: 3 * k }} />
              <text x={tx} y={ty - 20 * k} textAnchor="middle" className="hpd-name hpd-name--pop" style={{ fontSize: 26 * k, strokeWidth: 7 * k }}>{place.name}</text>
            </>
          ) : null}
        </MapCanvas>
        {!answered ? <p className="hhunt-tip">지도를 손가락으로 짚어요</p> : null}
      </div>
      {answered ? (
        <div className={`hmq-res is-${grade[3] === 'right' ? 'right' : grade[3] === 'near' ? 'near' : 'wrong'}`}>
          <p className="hmq-res__t">{grade[2]} <span className="hhunt-km">{dist < 1 ? '1km 안' : `${Math.round(dist)}km 차이`} · +{Math.max(0, grade[1] - (hint && grade[1] ? 10 : 0))}점</span></p>
          <div className="hmq-learn">
            <div className="hmq-learn__box">
              <p className="hmq-learn__k">{place.name}에서 일어난 일</p>
              <ul className="hmq-learn__list">
                {place.events.slice(0, 4).map(e => <li key={e.key}>{e.year ? <b>{e.year}</b> : null}<span className="hmq-learn__era">{ERA_LABELS[e.era]}</span>{e.text}</li>)}
              </ul>
              {onOpenPlace ? <button type="button" className="hpd-ev__map" onClick={() => goPlace(place.id)}>장소 사전에서 {place.name} 모두 보기 ›</button> : null}
            </div>
          </div>
          <p className="hmq-res__k">이곳이 나온 기출</p>
          <ExamChips ids={[...new Set(place.events.flatMap(e => e.exams))]} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} />
          <div className="hmq-res__nav">
            <span />
            <button type="button" className="hmq-next" onClick={() => { setAt(v => v + 1); setTap(null); setHint(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{at + 1 < round.length ? '다음 장소 →' : '점수 보기'}</button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
