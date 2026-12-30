'use client'
// @ts-nocheck — 앱(사료한국사) HistoryPlaceDict.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 장소 사전 — 한 곳을 누르면 그곳에서 시대마다 일어난 일과 기출을 한 줄로 본다(서울·평양·강화도처럼 시대를 넘나드는 곳)
import { useEffect, useMemo, useState } from 'react'
import { MapCanvas, ExamChips, sliceFrame } from './HistoryMapView'
import { BASES } from '@/lib/history-map/data/bases'
import { ERA_LABELS, ERA_ORDER, MAP_CATALOG, LOCKED_PLACES } from './mapData'
import { LockNotice } from './webShims'
import { buildPlaceIndex } from '@/lib/history-map/data/places'

let cached = null
let cachedFor = null
export function placeIndex() {
  if (!cached || cachedFor !== MAP_CATALOG) { cached = buildPlaceIndex(MAP_CATALOG); cachedFor = MAP_CATALOG; orderCached = null }
  return cached
}

// 장소 사전 목록과 같은 차례(여러 시대에 거듭 나오는 곳 → 기출 많은 순) — 이전·다음 단추가 이 차례를 따른다
let orderCached = null
export const placeIndexAll = () => [...placeIndex(), ...LOCKED_PLACES].sort((a, b) => b.examCount - a.examCount)
export function placeOrder() {
  if (!orderCached) {
    const all = placeIndex()
    const multi = all.filter(p => new Set(p.events.map(e => e.era)).size >= 3)
    orderCached = [...multi, ...all.filter(p => !multi.includes(p))]
  }
  return orderCached
}

export function placeSpec(place) {
  const inKorea = place.lon >= 119.5 && place.lon <= 131.8 && place.lat >= 32.6 && place.lat <= 43.2
  const inEast = place.lon >= 103 && place.lon <= 143 && place.lat >= 22 && place.lat <= 48
  const baseId = inKorea ? 'korea' : inEast ? 'eastasia' : 'globe'
  const base = BASES[baseId]
  const [x, y] = base.project(place.lat, place.lon)
  const w = baseId === 'korea' ? 300 : baseId === 'eastasia' ? 260 : 360
  const h = Math.min(w * 0.8, base.height)
  // 바탕 안쪽으로 붙이되, 점이 가장자리에 몰려 이름·연도 글자가 잘리지 않게 — 점은 가로 22~78%, 세로 30~70% 안에 둔다
  // (바탕 밖으로 조금 나가도 바다로 칠해지므로 괜찮다. 남양 군도처럼 바탕 끝에 붙은 곳)
  let vx = Math.max(0, Math.min(base.width - w, x - w / 2))
  let vy = Math.max(0, Math.min(base.height - h, y - h / 2))
  vx = Math.min(Math.max(vx, x - w * 0.78), x - w * 0.22)
  vy = Math.min(Math.max(vy, y - h * 0.7), y - h * 0.3)
  return { id: 'place', base: baseId, slices: [{ id: 'one', view: { x: vx, y: vy, w, h } }] }
}

function PlaceMap({ place, label, sub }) {
  const spec = placeSpec(place)
  const slice = spec.slices[0]
  const { k, project } = sliceFrame(spec, slice)
  const [x, y] = project(place.lat, place.lon)
  return (
    <MapCanvas spec={spec} slice={slice} ariaLabel={`${place.name} 자리`}>
      <circle cx={x} cy={y} r={30 * k} className="hpd-halo" />
      <circle cx={x} cy={y} r={9 * k} className="hpd-dot" style={{ strokeWidth: 3 * k }} />
      <text key={label} x={x} y={y - 22 * k} textAnchor="middle" className="hpd-name hpd-name--pop" style={{ fontSize: 26 * k, strokeWidth: 7 * k }}>{label ?? place.name}</text>
      {sub ? <text key={sub} x={x} y={y + 36 * k} textAnchor="middle" className="hpd-sub hpd-name--pop" style={{ fontSize: 19 * k, strokeWidth: 6 * k }}>{sub}</text> : null}
    </MapCanvas>
  )
}

// 시간 여행 막대 — 막대를 밀면(또는 ▶) 같은 자리에서 시대마다 일어난 일이 차례로 바뀐다. 지도에 적힌 그때 이름을 그대로 보인다
function TimeTravel({ place, examsById, isExamLocked, onOpenExam, onOpenMap }) {
  const [rawAt, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const events = place.events
  const n = events.length
  const at = Math.min(rawAt, Math.max(0, n - 1))
  useEffect(() => { setAt(0); setPlaying(false) }, [place.id])
  useEffect(() => {
    if (!playing) return undefined
    const t = setTimeout(() => { if (at + 1 < n) setAt(at + 1); else setPlaying(false) }, 2300)
    return () => clearTimeout(t)
  }, [playing, at, n])
  const ev = events[Math.min(at, n - 1)]
  if (!ev) return <PlaceMap place={place} />
  const shownName = ev.name && ev.name !== place.name ? ev.name : null
  const eras = ERA_ORDER.filter(era => era !== 'local' && events.some(e => e.era === era))
  return (
    <div className="hpd-tt">
      <PlaceMap place={place} label={ev.name || place.name} sub={[ev.year, ERA_LABELS[ev.era]].filter(v => v != null && v !== '').join(' · ')} />
      <div className="hpd-tt__panel">
        <div className="hpd-tt__head">
          <span className="hpd-tt__k"><svg className="hpd-clock" viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
            <path d="M5 9.5 9.5 5M27 9.5 22.5 5" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="7" cy="7.5" r="3.6" fill="#f97316" stroke="#1c1917" strokeWidth="2" />
            <circle cx="25" cy="7.5" r="3.6" fill="#f97316" stroke="#1c1917" strokeWidth="2" />
            <path d="M9 28.5 11 25.5M23 28.5 21 25.5" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="16" cy="17" r="10.5" fill="#fff" stroke="#1c1917" strokeWidth="2.6" />
            <path d="M16 11v6.2l4 2.4" fill="none" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="16" cy="17" r="1.4" fill="#ef4444" />
            <path d="M10.4 13.2a6.6 6.6 0 0 1 3-2.6" fill="none" stroke="#fde68a" strokeWidth="1.6" strokeLinecap="round" />
          </svg>시간 여행</span>
          <span className="hpd-tt__n">{at + 1} / {n}</span>
          {n > 1 ? (
            <button type="button" className="hpd-tt__play" onClick={() => { if (!playing && at + 1 >= n) setAt(0); setPlaying(v => !v) }} aria-label={playing ? '멈추기' : '차례로 보기'}>
              {playing ? '❚❚ 멈추기' : '▶ 차례로 보기'}
            </button>
          ) : null}
        </div>
        {n > 1 ? (
          <>
            <input type="range" min={0} max={n - 1} step={1} value={at} onChange={e => { setAt(Number(e.target.value)); setPlaying(false) }} className="hpd-range" style={{ '--p': `${(at / (n - 1)) * 100}%` }} aria-label="시간 여행 막대" />
            <div className="hpd-tt__eras" aria-hidden>
              {eras.map(era => <span key={era} className={era === ev.era ? 'is-on' : ''}>{ERA_LABELS[era].split('·')[0]}</span>)}
            </div>
          </>
        ) : null}
        <div className="hpd-tt__card" key={ev.key}>
          <p className="hpd-tt__era"><span className="hpd-era" data-era={ev.era}>{ERA_LABELS[ev.era]}</span>{shownName ? <span className="hpd-tt__aka">지도에 적힌 이름 <b>{shownName}</b></span> : null}</p>
          <p className="hpd-ev__t">{ev.year != null ? <b>{ev.year}</b> : null}{ev.text}</p>
          {ev.why ? <p className="hpd-ev__why"><span>배경·의의</span>{ev.why}</p> : null}
          {ev.point ? <p className="htr-point"><span>시험 포인트</span>{ev.point}</p> : null}
          <div className="hpd-ev__foot">
            {ev.exams.length ? <ExamChips ids={ev.exams} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /> : null}
            <button type="button" className="hpd-ev__map" onClick={() => onOpenMap(ev.mapId, ev.sliceId)}><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M1.5 3.5 5.5 2l5 1.5 4-1.5v10.5l-4 1.5-5-1.5-4 1.5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M5.5 2v10.5M10.5 3.5V14" stroke="currentColor" strokeWidth="1.5"/></svg><span>{ev.mapTitle}</span><i aria-hidden="true">›</i></button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function PlaceDetail({ place, examsById, isExamLocked, onOpenExam, onOpenMap, onGoPlace }) {
  const order = placeOrder()
  const i = order.findIndex(p => p.id === place.id)
  const prev = i > 0 ? order[i - 1] : null
  const next = i >= 0 && i + 1 < order.length ? order[i + 1] : null
  const go = target => { onGoPlace?.(target.id); window.scrollTo({ top: 0, behavior: 'auto' }) }
  const headEras = ERA_ORDER.filter(era => era !== 'local' && place.events.some(e => e.era === era))
  return (
    <section className="hpd">
      <header className="hpd-head">
        <p className="hpd-head__k">장소 사전{order.length && i >= 0 ? <em>{i + 1} / {order.length}</em> : null}</p>
        <h2 className="hpd-head__t">{place.name}</h2>
        {headEras.length ? (
          <ol className="hpd-head__eras" aria-label="이곳의 시대">
            {headEras.map(era => <li key={era} className="hpd-era" data-era={era}>{ERA_LABELS[era]}</li>)}
          </ol>
        ) : null}
        {place.note ? <p className="hpd-head__note">{place.note}</p> : null}
        {place.others.length ? (
          <p className="hpd-head__o"><span>다른 이름</span>{place.others.map(o => <i key={o}>{o}</i>)}</p>
        ) : null}
        <dl className="hpd-head__stats">
          <div><dt>일어난 일</dt><dd>{place.events.length}</dd></div>
          <div><dt>기출</dt><dd>{place.examCount}<small>문항</small></dd></div>
          <div><dt>지도</dt><dd>{place.maps.length}<small>장</small></dd></div>
        </dl>
      </header>
      <TimeTravel place={place} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenMap={onOpenMap} />
      <p className="hpd-list__k">이곳에서 일어난 일 모두 {place.events.length}</p>
      <ol className="hpd-events">
        {place.events.map(event => (
          <li key={event.key}>
            <p className="hpd-ev__era"><span className="hpd-era" data-era={event.era}>{ERA_LABELS[event.era]}</span></p>
            <p className="hpd-ev__t">{event.year != null ? <b>{event.year}</b> : null}{event.text}</p>
            {event.why ? <p className="hpd-ev__why"><span>배경·의의</span>{event.why}</p> : null}
            {event.point ? <p className="htr-point"><span>시험 포인트</span>{event.point}</p> : null}
            <div className="hpd-ev__foot">
              {event.exams.length ? <ExamChips ids={event.exams} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /> : null}
              <button type="button" className="hpd-ev__map" onClick={() => onOpenMap(event.mapId, event.sliceId)}><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M1.5 3.5 5.5 2l5 1.5 4-1.5v10.5l-4 1.5-5-1.5-4 1.5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M5.5 2v10.5M10.5 3.5V14" stroke="currentColor" strokeWidth="1.5"/></svg><span>{event.mapTitle}</span><i aria-hidden="true">›</i></button>
            </div>
          </li>
        ))}
      </ol>
      {onGoPlace && i >= 0 ? (
        <nav className="hpd-pager" aria-label="장소 넘기기">
          <button type="button" className="hpd-pager__b" disabled={!prev} onClick={() => prev && go(prev)}>
            <span className="hpd-pager__k">‹ 이전</span>
            <span className="hpd-pager__t">{prev ? prev.name : '처음이에요'}</span>
          </button>
          <span className="hpd-pager__n">{i + 1} / {order.length}</span>
          <button type="button" className="hpd-pager__b is-next" disabled={!next} onClick={() => next && go(next)}>
            <span className="hpd-pager__k">다음 ›</span>
            <span className="hpd-pager__t">{next ? next.name : '마지막이에요'}</span>
          </button>
        </nav>
      ) : null}
    </section>
  )
}

export default function HistoryPlaceDict({ onOpenPlace }) {
  const all = useMemo(() => placeIndexAll(), [])
  const [query, setQuery] = useState('')
  const list = useMemo(() => {
    const q = query.trim()
    if (!q) return all
    return all.filter(p => p.name.includes(q) || p.others.some(o => o.includes(q)))
  }, [all, query])
  const multiEra = list.filter(p => new Set(p.events.map(e => e.era)).size >= 3)
  const rest = list.filter(p => !multiEra.includes(p))
  const row = place => (
    <button key={place.id} type="button" className="hpd-row" onClick={() => onOpenPlace(place.id)}>
      <span className="hpd-row__t">{place.name}{place.others.length ? <em>{place.others.slice(0, 3).join(' · ')}</em> : null}</span>
      <span className="hpd-row__n">{place.locked ? <em className="hmw-pro">PRO</em> : null}<b>{place.examCount}</b>문항</span>
    </button>
  )
  return (
    <section className="hpd-list">
      <input className="hpd-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="장소 찾기 — 강화도, 평양, 상하이…" aria-label="장소 찾기" />
      {multiEra.length ? (
        <>
          <p className="hpd-list__k">여러 시대에 거듭 나오는 곳 {multiEra.length}</p>
          <div className="hpd-rows">{multiEra.map(row)}</div>
        </>
      ) : null}
      <p className="hpd-list__k">기출이 많이 나온 순 {rest.length}</p>
      <div className="hpd-rows">{rest.map(row)}</div>
    </section>
  )
}
