'use client'
// @ts-nocheck — 앱(사료한국사) HistoryPersonTrails.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 인물 발자취 지도 — 한 사람이 어디에서 무엇을 했는지 해 순서대로 길을 그으며 따라간다.
// ▶ 를 누르면 길이 한 칸씩 이어지고, 칸마다 그곳의 일과 기출이 열린다. 자리가 대략인 곳은 점선 고리로 드러낸다.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BASES } from '@/lib/history-map/data/bases'
import { ALL_TRAILS as TRAILS, TRAIL_ERAS } from './mapData'
import { LockNotice } from './webShims'
import { ExamChips } from './HistoryMapView'

const fmt = v => v.toFixed(1)

function frameFor(trail) {
  const base = BASES[trail.base] ?? BASES.eastasia
  const xy = trail.stops.map(s => base.project(s.lat, s.lon))
  let x0 = Math.min(...xy.map(p => p[0])); let x1 = Math.max(...xy.map(p => p[0]))
  let y0 = Math.min(...xy.map(p => p[1])); let y1 = Math.max(...xy.map(p => p[1]))
  const padX = Math.max(40, (x1 - x0) * 0.18); const padY = Math.max(40, (y1 - y0) * 0.2)
  x0 -= padX; x1 += padX; y0 -= padY; y1 += padY
  let w = Math.max(x1 - x0, 260); let h = Math.max(y1 - y0, w * 0.72)
  if (w < h * 0.85) w = h * 0.85
  const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2
  w = Math.min(w, base.width); h = Math.min(h, base.height)
  const x = Math.max(0, Math.min(base.width - w, cx - w / 2))
  const y = Math.max(0, Math.min(base.height - h, cy - h / 2))
  return { base, view: { x, y, w, h }, xy, k: w / base.refWidth }
}

// ── 카메라 ─────────────────────────────────────────────
// 카메라는 그 사람의 바탕(trail.base) 좌표로 {cx, cy, w}(가운데·폭)를 들고, 높이는 전체 보기 비율(A)로 맞춘다.
// 그릴 때는 카메라가 들어가는 가장 촘촘한 바탕(한반도 → 동아시아 → 세계)으로 옮겨 그린다 — 서울을 크게 볼 때는
// 한반도 실측 해안선, 태평양을 건널 때는 세계 바탕. 모든 바탕이 같은 꼴(등장방형)이라 옮겨도 자리가 꼭 맞는다.
const RENDER_ORDER = ['korea', 'eastasia', 'globe']

function overviewCam(trail) {
  const { view } = frameFor(trail)
  return { cx: view.x + view.w / 2, cy: view.y + view.h / 2, w: view.w, A: view.h / view.w }
}

// i 번째 곳에 내려앉은 카메라 — 도시 둘레(약 230km 폭). 바로 앞 곳이 가까우면 함께 담는다
function stopCam(trail, i, A) {
  const base = BASES[trail.base] ?? BASES.eastasia
  const s = trail.stops[i]
  const [x, y] = base.project(s.lat, s.lon)
  // 내려앉는 넓이 — 한반도 실측 바탕 안이면 도시 둘레(약 230km), 동아시아 바탕이면 조금 넓게, 세계 바탕은 해안선이 거칠어 더 넓게
  const inBase = id => { const b = BASES[id]; const [px, py] = b.project(s.lat, s.lon); return px > 40 && py > 40 && px < b.width - 40 && py < b.height - 40 }
  const span = inBase('korea') ? 2.6 : inBase('eastasia') ? 5 : 14
  const unit = base.project(s.lat, s.lon + span)[0] - x
  let x0 = x, x1 = x, y0 = y, y1 = y
  if (i > 0) {
    const p = trail.stops[i - 1]
    const [px, py] = base.project(p.lat, p.lon)
    if (Math.hypot(px - x, py - y) < unit * 1.6) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py) }
  }
  const pad = unit * 0.28
  const w = Math.max(unit, x1 - x0 + 2 * pad, (y1 - y0 + 2 * pad) / A)
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w, A }
}

// 영화처럼 — 멀리 갈수록 한껏 물러섰다가(줌 아웃) 길을 지나 내려앉는다(줌 인). van Wijk·Nuij(2003)의 매끄러운 줌·이동 길
const RHO = 1.42
function flyPath(p0, p1) {
  const ux0 = p0.cx, uy0 = p0.cy, w0 = p0.w, ux1 = p1.cx, uy1 = p1.cy, w1 = p1.w
  const dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy
  const r2 = RHO * RHO, r4 = r2 * r2
  if (d2 < 1e-9) {
    const S = Math.log(w1 / w0) / RHO
    return { S: Math.abs(S), at: t => ({ cx: ux0 + t * dx, cy: uy0 + t * dy, w: w0 * Math.exp(RHO * t * S) }) }
  }
  const d1 = Math.sqrt(d2)
  const b0 = (w1 * w1 - w0 * w0 + r4 * d2) / (2 * w0 * r2 * d1)
  const b1 = (w1 * w1 - w0 * w0 - r4 * d2) / (2 * w1 * r2 * d1)
  const rr0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0)
  const rr1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1)
  const S = (rr1 - rr0) / RHO
  const c0 = Math.cosh(rr0)
  return {
    S,
    at: t => {
      const s = t * S
      const u = (w0 / (r2 * d1)) * (c0 * Math.tanh(RHO * s + rr0) - Math.sinh(rr0))
      return { cx: ux0 + u * dx, cy: uy0 + u * dy, w: (w0 * c0) / Math.cosh(RHO * s + rr0) }
    },
  }
}
// 처음과 끝은 천천히, 가운데는 빠르게
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// 카메라(그 사람 바탕 좌표) → 실제로 그릴 바탕과 viewBox
function renderFrame(trail, cam, forceId = null) {
  const tb = BASES[trail.base] ?? BASES.eastasia
  const h = cam.w * cam.A
  const tl = tb.unproject(cam.cx - cam.w / 2, cam.cy - h / 2)
  const br = tb.unproject(cam.cx + cam.w / 2, cam.cy + h / 2)
  const ids = forceId ? [forceId] : [...new Set([...RENDER_ORDER.slice(0, RENDER_ORDER.indexOf(tb.id) + 1 || RENDER_ORDER.length), tb.id])]
  for (const id of ids) {
    const rb = BASES[id]
    // 경도를 그 바탕의 가운데 경도 ±180 안으로 — 한반도 바탕에서 워싱턴은 태평양 건너(동쪽)에, 파리는 서쪽에 놓인다
    const mid = rb.unproject(rb.width / 2, rb.height / 2)[1]
    const near = lon => { let v = lon; while (v - mid > 180) v -= 360; while (mid - v > 180) v += 360; return v }
    const P = (lat, lon) => rb.project(lat, near(lon))
    const [x0, y0] = P(tl[0], tl[1])
    const [x1, y1] = P(br[0], br[1])
    const fits = x0 >= -1 && y0 >= -1 && x1 <= rb.width + 1 && y1 <= rb.height + 1 && x1 > x0
    if (fits || id === tb.id || forceId) return { base: rb, view: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, P }
  }
  return null
}

// 날아가는 동안은 React 로 다시 그리지 않고 viewBox·배율(--k)만 바꾼다 — 매 장면 지도 전체를 새로 그리면 뚝뚝 끊긴다.
// 표시(번호·글자·선 굵기)는 --k 로 크기를 잡아 줌이 바뀌어도 화면에서 같은 크기.
// 바탕은 화면에 맞는 가장 촘촘한 것으로, 바뀌는 순간에만 한 번 다시 그린다.
// 화면에 맞는 가장 촘촘한 바탕 id — 한반도 → 동아시아 → 그 사람 바탕
function layerFor(trail, cam) {
  return renderFrame(trail, cam).base.id
}

// 바탕 b 의 좌표를 그 사람 바탕(tb) 좌표로 옮기는 affine — 모든 바탕이 등장방형이라 두 점으로 정해진다
function layerMatrix(b, tb) {
  if (b.id === tb.id) return null
  const [x1, y1] = b.project(30, 120); const [x2, y2] = b.project(45, 135)
  const [u1, v1] = tb.project(30, 120); const [u2, v2] = tb.project(45, 135)
  const ax = (u2 - u1) / (x2 - x1); const ay = (v2 - v1) / (y2 - y1)
  return `matrix(${ax} 0 0 ${ay} ${u1 - ax * x1} ${v1 - ay * y1})`
}

// 카메라 → svg (viewBox·배율·보이는 바탕). React 로 다시 그리지 않고 바로 바꾼다
function applyCam(svg, trail, cam) {
  if (!svg || !cam) return
  const tb = BASES[trail.base] ?? BASES.eastasia
  const h = cam.w * cam.A
  svg.setAttribute('viewBox', `${cam.cx - cam.w / 2} ${cam.cy - h / 2} ${cam.w} ${h}`)
  svg.style.setProperty('--k', String(cam.w / tb.refWidth))
  const id = layerFor(trail, cam)
  const prev = svg.dataset.layer
  if (prev === id) return
  svg.dataset.layer = id
  // 두 장을 반씩 비치게 섞으면 땅이 바래 보인다 — 넓은 바탕은 그대로 두고, 촘촘한 바탕만 위에서 서서히 나타나거나 사라진다
  const fine = id_ => RENDER_ORDER.indexOf(id_)
  for (const g of svg.querySelectorAll('.htr-layer')) {
    const b = g.dataset.base
    g.classList.remove('is-hold', 'is-instant')
    if (b === id) {
      g.classList.add('is-on')
      if (prev && fine(id) > fine(prev)) g.classList.add('is-instant') // 넓은 쪽으로 물러날 때: 넓은 바탕은 바로, 촘촘한 것이 위에서 사라짐
    } else if (b === prev && fine(prev) > fine(id)) {
      // 촘촘한 쪽으로 다가갈 때: 아래 넓은 바탕은 새 바탕이 다 나타날 때까지 그대로 받친다
      g.classList.remove('is-on'); g.classList.add('is-hold', 'is-instant')
      clearTimeout(g._t); g._t = setTimeout(() => g.classList.remove('is-hold'), 480)
    } else g.classList.remove('is-on')
  }
}

// 날아가는 동안은 React 로 다시 그리지 않는다. 지도는 그 사람 바탕 좌표 하나로 고정하고, 바탕 세 장(한반도·동아시아·세계)을
// 처음 한 번만 겹쳐 그려 둔 뒤 화면에 맞는 한 장만 서서히 드러낸다(바꿀 때 큰 해안선을 새로 그리느라 멈칫하던 것을 없앰).
// 표시(번호·글자·선 굵기)는 --k 로 크기를 잡아 줌이 바뀌어도 화면에서 같은 크기.
function TrailMap({ trail, at, follow, onStop, onArrive }) {
  const tb = BASES[trail.base] ?? BASES.eastasia
  const overview = useMemo(() => overviewCam(trail), [trail])
  // 따라갈 때는 화면을 넉넉한 비율(세로 0.62 이상)로 — 세계 지도의 납작한 띠 그대로 서울을 당기면 너무 작다.
  // 비율도 카메라와 함께 부드럽게 바뀐다(전체 보기 ↔ 따라가기)
  const followA = Math.max(overview.A, 0.62)
  const target = useMemo(() => (follow ? stopCam(trail, at, followA) : overview), [trail, at, follow, overview, followA])
  const [restCam, setRestCam] = useState(overview)
  const camRef = useRef(overview)
  const svgRef = useRef(null)
  const [flight, setFlight] = useState(1600)
  const trailRef = useRef(trail.id)
  useEffect(() => {
    // 사람을 바꾸면 날지 않고 바로 전체 보기
    if (trailRef.current !== trail.id) { trailRef.current = trail.id; camRef.current = overview; setRestCam(overview); onArrive?.(); return undefined }
    const from = camRef.current
    const path = flyPath(from, target)
    // 너무 빠르지도 느리지도 않게 — 가까운 곳 1.6초, 바다를 건너면 4초 남짓
    const ms = reduceMotion() ? 0 : Math.min(4200, Math.max(1600, path.S * 820))
    setFlight(ms)
    if (!ms) { camRef.current = target; setRestCam(target); onArrive?.(); return undefined }
    const camAt = e => ({ ...path.at(e), A: from.A + (target.A - from.A) * e })
    let raf = 0
    let t0 = 0
    const tick = now => {
      if (!t0) t0 = now
      const t = Math.min(1, (now - t0) / ms)
      const c = camAt(ease(t))
      camRef.current = c
      applyCam(svgRef.current, trail, c)
      if (t < 1) raf = requestAnimationFrame(tick)
      else { setRestCam(target); onArrive?.() }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])
  // React 가 다시 그린 직후에도 지금 카메라 자리 그대로
  useLayoutEffect(() => { applyCam(svgRef.current, trail, camRef.current) })

  const layers = useMemo(() => {
    const ids = [...new Set([...RENDER_ORDER.slice(0, RENDER_ORDER.indexOf(tb.id) + 1 || RENDER_ORDER.length), tb.id])]
    return ids.reverse().map(id => ({ id, base: BASES[id], m: layerMatrix(BASES[id], tb) }))
  }, [tb])
  const cam = restCam
  const k = cam.w / tb.refWidth
  const view = { x: cam.cx - cam.w / 2, y: cam.cy - (cam.w * cam.A) / 2, w: cam.w, h: cam.w * cam.A }
  const xy = trail.stops.map(s => tb.project(s.lat, s.lon))
  // 붙어 있는 자리(같은 도시에 다시 온 경우 등)는 번호 동그라미를 둘레로 벌려 겹치지 않게 — 선은 실제 자리에서 출발
  const marks = []
  xy.forEach(([x, y]) => {
    const near = marks.filter(([mx, my]) => Math.hypot(mx - x, my - y) < 26 * k).length
    const a = -Math.PI / 2 + near * (Math.PI / 2.2)
    marks.push(near ? [x + Math.cos(a) * 26 * k, y + Math.sin(a) * 26 * k, true] : [x, y, false])
  })
  // 길은 한 구간씩 살짝 휜 활 모양(배·기차로 오간 느낌) — 휨은 실제 거리에 비례해서 줌이 바뀌어도 같은 모양
  const arc = (from, to) => {
    const [x1, y1] = from; const [x2, y2] = to
    const d = Math.hypot(x2 - x1, y2 - y1)
    if (d < 1e-6) return ''
    const bend = d * 0.16
    const cx = (x1 + x2) / 2 - ((y2 - y1) / d) * bend
    const cy = (y1 + y2) / 2 + ((x2 - x1) / d) * bend
    return `Q${cx.toFixed(4)},${cy.toFixed(4)} ${x2.toFixed(4)},${y2.toFixed(4)}`
  }
  const pathOf = pts => 'M' + pts[0].map(v => v.toFixed(4)).join(',') + pts.slice(1).map((p, i) => arc(pts[i], p)).join('')
  const walked = xy.slice(0, at + 1)
  const fixed = { transform: 'scale(var(--k))' }
  const [lx, ly] = marks[at]
  const right = lx < view.x + view.w * 0.62
  return (
    <div className="hmap-map htm-map">
      <svg ref={svgRef} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} style={{ '--k': k }} role="img" aria-label={`${trail.name}의 발자취`}>
        <defs>
          <marker id={`trail-arrow-${trail.id}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0,0L10,5L0,10Z" fill="#4338ca" />
          </marker>
        </defs>
        <rect className="htm-sea" x={-20000} y={-20000} width={40000} height={40000} />
        {layers.map(({ id, base, m }) => (
          <g key={id} className="htr-layer" data-base={id} transform={m ?? undefined}>
            <path className="htm-land" d={base.land} />
            <path className="htm-land" d={base.korea} />
            <path className="htm-coast is-faint" d={base.land} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 0.8 }} />
            <path className="htm-coast" d={base.korea} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 1.1 }} />
          </g>
        ))}
        <path d={pathOf(xy)} className="htr-ghost" style={{ strokeWidth: 'calc(2.2px * var(--k))', strokeDasharray: 'calc(3px * var(--k)) calc(6px * var(--k))' }} />
        {at > 0 ? <path key={`${trail.id}-${at}`} d={pathOf(walked)} className="htr-path" style={{ strokeWidth: 'calc(4.2px * var(--k))', animationDuration: `${Math.round(flight * 0.9)}ms` }} markerEnd={`url(#trail-arrow-${trail.id})`} pathLength="1" /> : null}
        {trail.stops.map((stop, i) => {
          const [x, y, moved] = marks[i]
          const state = i === at ? 'now' : i < at ? 'past' : 'next'
          return (
            <g key={i}>
              {moved ? <line x1={xy[i][0]} y1={xy[i][1]} x2={x} y2={y} className="htr-stop__lead" style={{ strokeWidth: 'calc(1.4px * var(--k))' }} /> : null}
              <g className={`htr-stop is-${state}`} transform={`translate(${x.toFixed(4)} ${y.toFixed(4)})`} onClick={() => onStop(i)} role="button" tabIndex={0} aria-label={`${i + 1}. ${stop.name}`} onKeyDown={e => { if (e.key === 'Enter') onStop(i) }}>
                <g style={fixed}>
                  <circle r={20} className="htr-stop__hit" />
                  {stop.sure === false && state === 'now' ? <circle r={24} className="htr-stop__unsure" style={{ strokeWidth: 2, strokeDasharray: '4 3' }} /> : null}
                  <circle r={state === 'now' ? 15 : 11} className="htr-stop__dot" style={{ strokeWidth: 2.4 }} />
                  <text dy="0.36em" textAnchor="middle" className="htr-stop__n" style={{ fontSize: state === 'now' ? 16 : 13 }}>{i + 1}</text>
                </g>
              </g>
            </g>
          )
        })}
        <g transform={`translate(${lx.toFixed(4)} ${ly.toFixed(4)})`}>
          <g style={fixed}>
            <text key={`l${at}`} x={right ? 22 : -22} dy="0.36em" textAnchor={right ? 'start' : 'end'} className="htr-label" style={{ fontSize: 22, strokeWidth: 7 }}>
              {trail.stops[at].name}
            </text>
          </g>
        </g>
      </svg>
    </div>
  )
}

export default function HistoryPersonTrails({ examsById, isExamLocked, onOpenExam, onOpenPerson, initialId = null }) {
  const [trailId, setTrailId] = useState(() => (TRAILS.some(t => t.id === initialId) ? initialId : (TRAILS.find(t => !t.locked) ?? TRAILS[0])?.id))
  const trail = TRAILS.find(t => t.id === trailId) ?? TRAILS[0]
  const eras = TRAIL_ERAS.filter(era => TRAILS.some(t => t.era === era))
  const [era, setEra] = useState(trail.era)
  const shown = TRAILS.filter(t => t.era === era)
  const [rawAt, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  // follow: 카메라가 지금 곳을 따라간다(재생하거나 곳을 고르면). 처음과 「전체 보기」는 온 발자취를 한눈에
  const [follow, setFollow] = useState(false)
  const [arrived, setArrived] = useState(0)
  const n = trail.stops.length
  // 사람을 바꾼 첫 그림에서 앞사람의 칸 번호가 남아 있어도 넘치지 않게
  const at = Math.min(rawAt, n - 1)
  useEffect(() => { setAt(0); setPlaying(false); setFollow(false) }, [trailId])
  // 재생 — 카메라가 내려앉은 뒤 잠시 머물렀다가 다음 곳으로
  useEffect(() => {
    if (!playing || !arrived) return undefined
    const t = setTimeout(() => { if (at + 1 < n) { setArrived(0); setAt(at + 1) } else setPlaying(false) }, 2300)
    return () => clearTimeout(t)
  }, [playing, arrived, at, n])
  const go = i => { setArrived(0); setAt(i); setFollow(true); setPlaying(false) }
  const stop = trail.stops[at]
  const examTotal = new Set(trail.stops.flatMap(s => s.exams)).size

  return (
    <section className="htr">
      <div className="htr-eras" role="tablist" aria-label="시대">
        {eras.map(e => (
          <button key={e} type="button" role="tab" aria-selected={e === era} className={`htr-era${e === era ? ' is-on' : ''}`} onClick={() => { setEra(e); const first = TRAILS.find(t => t.era === e && !t.locked) ?? TRAILS.find(t => t.era === e); if (first && trail.era !== e) setTrailId(first.id) }}>
            {e}<small>{TRAILS.filter(t => t.era === e).length}명</small>
          </button>
        ))}
      </div>
      <div className="htr-people" role="tablist" aria-label="인물">
        {shown.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === trail.id} className={`htr-person${t.id === trail.id ? ' is-on' : ''}${t.locked ? ' is-locked' : ''}`} onClick={() => setTrailId(t.id)}>
            <b>{t.name}</b><small>{t.locked ? 'PRO' : new Set(t.stops.flatMap(s => s.exams)).size}</small>
          </button>
        ))}
      </div>

      <div className="htr-head">
        <p className="htr-head__k">{trail.life} · 발자취 {trail.locked ? trail.stopCount : n}곳 · 기출 {trail.locked ? trail.examCount : examTotal}문항</p>
        <h2 className="htr-head__t">{trail.name}{trail.hanja ? <span lang="ko-Hani">{trail.hanja}</span> : null}</h2>
        <p className="htr-head__d">{trail.summary}</p>
        {trail.person && onOpenPerson ? <button type="button" className="hpd-ev__map" onClick={() => onOpenPerson(trail.person)}>인물 사전에서 {trail.name} 보기 ›</button> : null}
      </div>

      {trail.locked ? <LockNotice what={`${trail.name}의 발자취`} /> : <>
      <div className="htr-mapwrap">
        <TrailMap trail={trail} at={at} follow={follow} onStop={go} onArrive={() => setArrived(Date.now())} />
        {follow ? <button type="button" className="htr-overview" onClick={() => { setArrived(0); setFollow(false); setPlaying(false) }}>전체 보기</button> : null}
      </div>

      <div className="hpd-tt__panel htr-panel">
        <div className="hpd-tt__head">
          <span className="hpd-tt__k">따라가기</span>
          <span className="hpd-tt__n">{at + 1} / {n}</span>
          <button type="button" className="hpd-tt__play" onClick={() => {
            if (playing) { setPlaying(false); return }
            // 이미 그 곳에 내려앉아 있으면 바로 다음으로, 아니면 날아간 뒤 출발
            if (at + 1 >= n) { setArrived(0); setAt(0) } else if (!follow) setArrived(0)
            setFollow(true)
            setPlaying(true)
          }}>{playing ? '❚❚ 멈추기' : '▶ 길 따라가기'}</button>
        </div>
        <div className="htr-card" key={`${trail.id}-${at}`}>
          <p className="htr-card__where"><b>{stop.year}</b> {stop.name}{stop.sure === false ? <em>자리는 대략</em> : null}</p>
          <p className="htr-card__t">{stop.text}</p>
          {stop.point ? <p className="htr-point"><span>시험 포인트</span>{stop.point}</p> : null}
          {stop.exams.length ? <ExamChips ids={stop.exams} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /> : <p className="htr-card__none">길을 잇는 곳이라 걸린 기출은 없어요.</p>}
        </div>
        <div className="htr-nav">
          <button type="button" className="hmap-navbtn" disabled={at === 0} onClick={() => go(at - 1)}>← 앞</button>
          <button type="button" className="hmap-navbtn hmap-navbtn--next" disabled={at === n - 1} onClick={() => go(at + 1)}>다음 →</button>
        </div>
      </div>

      <ol className="htr-list">
        {trail.stops.map((s, i) => (
          <li key={i} className={i === at ? 'is-on' : ''}>
            <button type="button" onClick={() => go(i)}>
              <span className="htr-list__n">{i + 1}</span>
              <span className="htr-list__b"><b>{s.year} · {s.name}</b><span>{s.text}</span></span>
              {s.exams.length ? <span className="htr-list__c">기출 {s.exams.length}</span> : null}
            </button>
          </li>
        ))}
      </ol>

      <details className="htm-sources">
        <summary>이 발자취의 근거 {trail.sources.length}건</summary>
        <ul>
          {trail.sources.map(source => (
            <li key={source.url + source.claim}>
              <span className={`htm-src__v htm-src__v--${source.verdict}`}>{source.verdictLabel}</span>
              <span className="htm-src__c">{source.claim}</span>
              <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
            </li>
          ))}
        </ul>
      </details>
      </>}
    </section>
  )
}

export { TRAILS as ALL_TRAIL_LIST }
export const trailCount = () => TRAILS.length
