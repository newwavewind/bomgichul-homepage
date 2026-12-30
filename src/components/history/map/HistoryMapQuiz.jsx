'use client'
// @ts-nocheck — 앱(사료한국사) HistoryMapQuiz.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 지도 문제 — 이름을 가린 지도에 (가)~(라)를 찍고 「이 일이 일어난 곳은?」을 묻는다. 맞히면 그 일과 이어진 기출이 열린다.
import { useLayoutEffect, useMemo, useState } from 'react'
import { MapCanvas, ExamChips, sliceFrame } from './HistoryMapView'
import { buildQuestions, dealQuestion, shuffle } from '@/lib/history-map/data/quiz'
import { ERA_LABELS } from './mapData'
import { placeIndex } from './HistoryPlaceDict'

const plain = name => name.replace(/\s*\(.*?\)/g, '')
// 받침 따라 은/는
const eun = word => {
  const c = word.trim().slice(-1).charCodeAt(0)
  if (c < 0xac00 || c > 0xd7a3) return `${word}은(는)`
  return `${word}${(c - 0xac00) % 28 ? '은' : '는'}`
}
// 장면 설명에서 화면 쓰는 법(「이름표를 누르면 …」) 문장은 뺀다
const story = text => (text ?? '').split(/(?<=[.요다])\s+/).filter(t => !/누르면|이름표|단추/.test(t)).join(' ')
const uniq = list => [...new Set(list.filter(Boolean))]
// 같은 자리(약 10km 안)의 장소 사전 항목 — 다른 지도·다른 시대에 그곳에서 일어난 일
function samePlace(marker) {
  let best = null
  const name = plain(marker.name)
  for (const place of placeIndex()) {
    const names = [place.name, ...place.others]
    if (!names.some(n => name.includes(n) || n.includes(name.split(/[ ·]/)[0]))) continue
    const d = Math.hypot(place.lat - marker.lat, (place.lon - marker.lon) * Math.cos(marker.lat * Math.PI / 180))
    if (d < 0.09 && (!best || d < best.d)) best = { place, d }
  }
  return best?.place ?? null
}

// 답을 본 뒤의 공부거리 — 이 일의 앞뒤(장면 설명), 그곳이 어떤 곳인지, 그곳의 다른 일, 다른 시대의 같은 곳, 틀렸으면 고른 곳
function Learn({ q, spec, slice, picked, correct, examsById, isExamLocked, onOpenExam, onOpenPlace }) {
  const answer = q.options.find(o => o.id === q.answer)
  const chosen = q.options.find(o => o.id === picked)
  const others = uniq(answer.all.filter(f => f.text !== q.fact.text).map(f => f.text)).slice(0, 4).map(text => answer.all.find(f => f.text === text))
  const place = samePlace(answer)
  const elsewhere = place ? place.events.filter(e => e.mapId !== q.mapId && e.text !== q.fact.text).slice(0, 4) : []
  const chosenNote = chosen && !correct ? (uniq(chosen.notes)[0] ?? chosen.all[0]?.text ?? null) : null
  return (
    <div className="hmq-learn">
      <div className="hmq-learn__box">
        <p className="hmq-learn__k">이 일은 어떤 흐름 속에서?</p>
        <p className="hmq-learn__h">{slice.title}</p>
        {story(slice.caption) ? <p className="hmq-learn__d">{story(slice.caption)}</p> : null}
      </div>
      <div className="hmq-learn__box">
        <p className="hmq-learn__k">{eun(plain(answer.name))} 어떤 곳?</p>
        {uniq(answer.notes).map(note => <p key={note} className="hmq-learn__d">{note}</p>)}
        {others.length ? (
          <ul className="hmq-learn__list">
            {others.map(f => <li key={f.text}>{f.year ? <b>{f.year}</b> : null}{f.text}</li>)}
          </ul>
        ) : null}
        {!uniq(answer.notes).length && !others.length ? <p className="hmq-learn__d">{spec.title} 지도에서 이 일이 일어난 자리예요.</p> : null}
      </div>
      {elsewhere.length ? (
        <div className="hmq-learn__box hmq-learn__box--time">
          <p className="hmq-learn__k">같은 곳, 다른 시대 — {place.name}</p>
          <ul className="hmq-learn__list">
            {elsewhere.map(e => <li key={e.key}>{e.year ? <b>{e.year}</b> : null}<span className="hmq-learn__era">{ERA_LABELS[e.era]}</span>{e.text}</li>)}
          </ul>
          {onOpenPlace ? <button type="button" className="hpd-ev__map" onClick={() => onOpenPlace(place.id)}>장소 사전에서 {place.name} 모두 보기 ›</button> : null}
        </div>
      ) : null}
      {chosenNote ? (
        <div className="hmq-learn__box hmq-learn__box--wrong">
          <p className="hmq-learn__k">고른 ({chosen.letter}) {eun(plain(chosen.name))}?</p>
          <p className="hmq-learn__d">{chosenNote}</p>
        </div>
      ) : null}
    </div>
  )
}

const ROUND = 10

function LetterMark({ option, k, state, onPick }) {
  const r = 17 * k
  return (
    <g
      className={`hmq-mark${state ? ` is-${state}` : ''}`}
      transform={`translate(${option.x.toFixed(1)} ${option.y.toFixed(1)})`}
      role={onPick ? 'button' : undefined}
      tabIndex={onPick ? 0 : undefined}
      aria-label={`(${option.letter})`}
      onClick={onPick ? () => onPick(option.id) : undefined}
      onKeyDown={onPick ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onPick(option.id) } } : undefined}
    >
      <circle className="hmq-mark__hit" r={r * 1.6} />
      <circle className="hmq-mark__dot" r={r} style={{ strokeWidth: 2.4 * k }} />
      <text className="hmq-mark__t" dy="0.36em" textAnchor="middle" style={{ fontSize: 19 * k }}>{option.letter}</text>
      {state === 'right' || state === 'wrong' ? <text className="hmq-mark__name" y={r + 16 * k} textAnchor="middle" style={{ fontSize: 17 * k, strokeWidth: 5 * k }}>{option.name.replace(/\(.*\)/, '')}</text> : null}
    </g>
  )
}

// 장소 사전에 다녀오는 동안 판(문제·답·점수)과 스크롤 자리를 맡아 둔다 — 같은 문제 묶음(title)으로 돌아오면 그 자리 그대로
let resume = null

export default function HistoryMapQuiz({ specs, title, examsById, isExamLocked, onOpenExam, onOpenMap, onOpenPlace, rounds = ROUND }) {
  const pool = useMemo(() => buildQuestions(specs), [specs])
  const [saved] = useState(() => (resume?.title === title ? resume : null))
  // 개발 모드(StrictMode)는 초기값 함수를 두 번 부르므로, 맡긴 판은 그리고 난 뒤에 비운다
  useLayoutEffect(() => { resume = null }, [])
  const deal = () => shuffle(pool).slice(0, rounds).map(q => dealQuestion(q))
  const [round, setRound] = useState(() => saved?.round ?? deal())
  const [at, setAt] = useState(saved?.at ?? 0)
  const [picked, setPicked] = useState(saved?.picked ?? null)
  const [score, setScore] = useState(saved?.score ?? 0)
  useLayoutEffect(() => { if (saved) window.scrollTo(0, saved.y) }, [saved])
  const goPlace = onOpenPlace ? id => { resume = { title, round, at, picked, score, y: window.scrollY }; onOpenPlace(id); requestAnimationFrame(() => window.scrollTo(0, 0)) } : null
  const specById = useMemo(() => new Map(specs.map(spec => [spec.id, spec])), [specs])

  if (!round.length) return <p className="hmap-tip">이 지도에서는 아직 낼 문제가 없어요.</p>

  if (at >= round.length) {
    return (
      <section className="hmq hmq--done">
        <p className="hmq-done__k">{title}</p>
        <p className="hmq-done__n"><b>{score}</b> / {round.length}</p>
        <p className="hmq-done__d">{score === round.length ? '모두 맞혔어요! 지도가 머릿속에 그려졌어요.' : score >= round.length * 0.7 ? '잘했어요. 틀린 곳만 지도에서 다시 보면 돼요.' : '틀린 곳은 지도에서 한 번 더 보고 다시 풀어 봐요.'}</p>
        <button type="button" className="hmq-next" onClick={() => { setRound(deal()); setAt(0); setPicked(null); setScore(0) }}>새 문제로 다시</button>
      </section>
    )
  }

  const q = round[at]
  const spec = specById.get(q.mapId)
  const slice = spec.slices.find(item => item.id === q.sliceId)
  const { k, project } = sliceFrame(spec, slice)
  const polities = spec.polities ?? {}
  const answered = picked != null
  const correct = picked === q.answer
  const names = new Set(q.options.map(o => o.name))
  // 답을 알려 주는 글자(자리 이름과 같은 지명)는 지도에서 뺀다
  const labels = (slice.labels ?? []).filter(label => ![...names].some(name => name.includes(label.text) || label.text.includes(name)))
  const pick = id => {
    if (answered) return
    setPicked(id)
    if (id === q.answer) setScore(v => v + 1)
  }
  const stateOf = option => !answered ? null : option.id === q.answer ? 'right' : option.id === picked ? 'wrong' : 'other'

  return (
    <section className="hmq">
      <div className="hmq-top">
        <span className="hmq-top__k">{title}</span>
        <span className="hmq-top__n">{at + 1} / {round.length} · 맞힘 {score}</span>
      </div>
      <div className="hmq-q">
        <p className="hmq-q__map">{spec.title} · {slice.yearLabel ?? slice.year}</p>
        <p className="hmq-q__t">{q.fact.year ? <b>{q.fact.year}</b> : null}{q.fact.text}</p>
        <p className="hmq-q__ask">이 일이 일어난 곳을 지도에서 골라 보세요.</p>
      </div>
      <MapCanvas spec={spec} slice={slice} ariaLabel="이름을 가린 문제 지도">
        {labels.map(label => {
          const [x, y] = project(label.lat, label.lon)
          const color = label.color ?? (label.polity ? polities[label.polity]?.color : '#57534e')
          return <text key={label.text + label.lat} x={x} y={y} textAnchor="middle" className={`htm-label${label.big ? ' is-big' : ''}${label.small ? ' is-small' : ''}`} style={{ fill: color }}>{label.text}</text>
        })}
        {q.options.map(option => <LetterMark key={option.id} option={option} k={k} state={stateOf(option)} onPick={answered ? null : pick} />)}
      </MapCanvas>
      <div className="hmq-opts" role="group" aria-label="보기">
        {q.options.map(option => (
          <button key={option.id} type="button" className={`hmq-opt${stateOf(option) ? ` is-${stateOf(option)}` : ''}`} disabled={answered} onClick={() => pick(option.id)}>
            ({option.letter}){answered ? <span>{option.name}</span> : null}
          </button>
        ))}
      </div>
      {answered ? (
        <div className={`hmq-res${correct ? ' is-right' : ' is-wrong'}`}>
          <p className="hmq-res__t">{correct ? '맞았어요!' : `아쉬워요. 답은 (${q.options.find(o => o.id === q.answer).letter}) ${q.options.find(o => o.id === q.answer).name}예요.`}</p>
          <Learn q={q} spec={spec} slice={slice} picked={picked} correct={correct} onOpenPlace={goPlace} />
          <p className="hmq-res__k">이 일이 나온 기출</p>
          <ExamChips open ids={q.fact.exams} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} />
          <div className="hmq-res__nav">
            {onOpenMap ? <button type="button" className="hmq-link" onClick={() => onOpenMap(q.mapId, q.sliceId)}>이 지도 보기</button> : null}
            <button type="button" className="hmq-next" onClick={() => { setAt(v => v + 1); setPicked(null) }}>{at + 1 < round.length ? '다음 문제 →' : '결과 보기'}</button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
