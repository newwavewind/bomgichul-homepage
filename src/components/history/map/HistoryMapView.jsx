'use client'
// @ts-nocheck — 앱(사료한국사) HistoryMapView.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 역사 지도 한 장 — 영토(영역)·경로(화살표)·장소(핀)·기출을 한 형식(spec)으로 그린다.
// 해안선은 실측 바탕(bases.js) 그대로, 나라 영역은 땅 모양으로 잘라 칠한다.
// sure: false 인 영역·선은 점선, 학설이 갈리는 곳(disputed)은 빗금 → 「추정」을 드러낸다.
import { useEffect, useId, useRef, useState } from 'react'
import { BASES } from '@/lib/history-map/data/bases'
import { SEOUL_CITY } from '@/lib/history-map/data/seoulCity'
import { useImageSrc } from './webShims'

const fmt = v => v.toFixed(3) // 서울 시내처럼 아주 좁은 장면도 선이 뭉개지지 않게

function examLabelOf(id, exam) {
  if (exam) return `${exam.round ?? exam.year}회 ${exam.question_no}번`
  const m = /-(\d+)-Q(\d+)$/.exec(id)
  return m ? `${m[1]}회 ${m[2]}번` : id
}

// 기출 단추 — 처음엔 「기출 N」만 보이고, 누르면 펼쳐져 문항 단추가 나온다(2026-12-29).
// 잠긴 문항은 흐리게만, 자물쇠는 줄 끝에 한 번. 아래 「이 지도에 걸린 기출」 묶음은 처음부터 펼친다(open)
export function ExamChips({ ids, examsById, isExamLocked, onOpenExam, open: openInitially = false }) {
  const [open, setOpen] = useState(openInitially)
  const rows = ids.map(id => {
    const exam = examsById?.get(id)
    return { id, exam, locked: exam ? Boolean(isExamLocked?.(exam)) : false }
  })
  const lockedCount = rows.filter(r => r.locked).length
  return (
    <div className={`hmap-chips hmap-chips--exam${open ? ' is-open' : ''}`}>
      <button type="button" className="hmap-chips__k" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        기출 {rows.length}
        <svg viewBox="0 0 12 12" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m3 4.5 3 3 3-3" /></svg>
      </button>
      {open ? (
        <>
          {rows.map(({ id, exam, locked }) => (
            <button key={id} type="button" className={`hmap-chip hmap-chip--exam${locked ? ' is-locked' : ''}`} onClick={() => onOpenExam?.(id)} aria-label={`${examLabelOf(id, exam)}${locked ? ' (잠김)' : ''}`}>
              {examLabelOf(id, exam)}
            </button>
          ))}
          {lockedCount ? (
            <span className="hmap-chips__lock" title={`잠긴 문항 ${lockedCount}개`}>
              <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><rect x="3" y="7" width="10" height="7" rx="1.6" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>
              {lockedCount === rows.length ? '잠김' : lockedCount}
            </span>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

// 싸움터 표시 — 엇갈린 두 칼(「✕」는 「틀림·안 됨」으로 읽혀서 바꿈, 2026-12-29)
// 칼 한 자루(위를 향함): 날·코등이·손잡이·끝 장식 — 두 자루를 ±45도로 엇갈려 놓는다
function Sword({ angle }) {
  return (
    <g transform={`rotate(${angle})`}>
      <path d="M-1.5,4L-1.5,-8.2L0,-11.2L1.5,-8.2L1.5,4Z" className="htm-swords__blade" />
      <rect x={-4.4} y={3.6} width={8.8} height={2} rx={0.9} className="htm-swords__hilt" />
      <rect x={-1} y={5.6} width={2} height={3.8} rx={0.6} className="htm-swords__hilt" />
      <circle cy={10.3} r={1.4} className="htm-swords__hilt" />
    </g>
  )
}
export function BattleMark({ k = 1, size = 1.3 }) {
  return (
    <g className="htm-swords" transform={`scale(${k * size})`}>
      <Sword angle={-42} />
      <Sword angle={42} />
    </g>
  )
}
// 싸움이 아닌 일(비석·설치·창설·협정·철수 등) — 동그라미 표시. 칼은 싸움터에만 쓴다
export function EventMark({ k = 1 }) {
  return (
    <g className="htm-event" transform={`scale(${k})`}>
      <circle r={7.5} className="htm-event__ring" />
      <circle r={3} className="htm-event__dot" />
    </g>
  )
}
export function EventIcon() {
  return <svg viewBox="-10 -10 20 20" width="16" height="16" aria-hidden><EventMark /></svg>
}
export function BattleIcon() {
  return <svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden><BattleMark size={1} /></svg>
}

// 핀 이름표 자리: 점에서 방향(dir)으로 dist 만큼 떨어진 알약
const DIRS = { r: [1, 0], l: [-1, 0], t: [0, -1], b: [0, 1], tr: [1, -1], tl: [-1, -1], br: [1, 1], bl: [-1, 1] }
function textWidth(text, size) {
  let w = 0
  for (const ch of text) w += /[가-힣]/.test(ch) ? size * 0.98 : size * 0.56
  return w
}

function Pin({ pin, project, k, selected, count, onSelect }) {
  const [x, y] = project(pin.lat, pin.lon)
  const font = 21 * k
  const h = 36 * k
  const padX = 12 * k
  const countText = count ? String(count) : ''
  const w = padX * 2 + textWidth(pin.name, font) + (countText ? 8 * k + textWidth(countText, font * 0.82) : 0)
  const [ux, uy] = DIRS[pin.dir ?? 'r']
  const dist = (pin.dist ?? 26) * k
  const cx = ux * dist
  const cy = uy * dist * 0.8
  const px = ux > 0 ? cx : ux < 0 ? cx - w : cx - w / 2
  const py = uy > 0 ? cy : uy < 0 ? cy - h : cy - h / 2
  const nearX = Math.max(px, Math.min(0, px + w))
  const nearY = Math.max(py, Math.min(0, py + h))
  return (
    <g
      className={`hmap-pin${selected ? ' is-on' : ''}${onSelect ? '' : ' is-static'}`}
      transform={`translate(${fmt(x)} ${fmt(y)})`}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-label={pin.name}
      aria-pressed={onSelect ? selected : undefined}
      onClick={onSelect ? () => onSelect(pin) : undefined}
      onKeyDown={onSelect ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(pin) } } : undefined}
    >
      <rect className="hmap-pin__hit" x={px - 4 * k} y={py - 4 * k} width={w + 8 * k} height={h + 8 * k} />
      <circle className="hmap-pin__hit" r={16 * k} />
      <line className="hmap-pin__lead" x1={0} y1={0} x2={nearX} y2={nearY} style={{ strokeWidth: 1.6 * k }} />
      <circle className="hmap-pin__ring" r={selected ? 13 * k : 0} />
      <circle className="hmap-pin__dot" r={7 * k} style={{ strokeWidth: 2.6 * k }} />
      <g transform={`translate(${fmt(px)} ${fmt(py)})`}>
        <rect className="hmap-pin__pill" width={w} height={h} rx={h / 2} style={{ strokeWidth: 1.2 * k }} />
        <text className="hmap-pin__label" x={padX} y={h / 2} dy="0.36em" style={{ fontSize: font }}>{pin.name}</text>
        {countText ? <text className="hmap-pin__n" x={w - padX} y={h / 2} dy="0.36em" textAnchor="end" style={{ fontSize: font * 0.82 }}>{countText}</text> : null}
      </g>
    </g>
  )
}

function placeExamIds(place) {
  const ids = new Set()
  for (const item of place.items ?? []) for (const id of item.exams ?? []) ids.add(id)
  return [...ids]
}

// 유산 사진 — 그 유산이 실제로 나온 기출 그림. 누르면 그 문항을 푼다
function PlacePhoto({ photo, onOpenExam }) {
  const src = useImageSrc(photo.src)
  return (
    <button type="button" className="hmap-photo" onClick={() => onOpenExam?.(photo.exam)}>
      {src ? <img src={src} alt={photo.caption} loading="lazy" /> : <span className="hmap-photo__ph" aria-hidden />}
      <span className="hmap-photo__cap">기출 사진 · {photo.caption} <b>문제 풀기 ›</b></span>
    </button>
  )
}

// 장면 하나의 틀 — 바탕·보는 칸·글자 배율·투영
export function sliceFrame(spec, slice, zoom = 1, pan = null) {
  const base = BASES[slice.base ?? spec.base ?? 'korea']
  const VIEW0 = slice.view ?? spec.view ?? { x: 0, y: 0, w: base.width, h: base.height }
  const VIEW = zoomView(base, VIEW0, zoom, pan)
  return { base, VIEW, VIEW0, k: VIEW.w / base.refWidth, project: base.project, maxZoom: maxZoomOf(base, VIEW0) }
}

// 확대·축소 — 장면 화면(VIEW0)의 가운데를 지키며 넓히고, 바탕 밖으로는 나가지 않게 한다
export function maxZoomOf(base, v) { return Math.max(1, Math.min(base.width / v.w, base.height / v.h) * 1.02) }
function zoomView(base, v, zoom, pan = null) {
  if (zoom === 1 && !pan) return v
  const z = Math.min(zoom, maxZoomOf(base, v))
  const w = v.w * z, h = v.h * z
  const clamp = (c, size, full) => (size >= full ? full / 2 : Math.min(full - size / 2, Math.max(size / 2, c)))
  // pan: 손가락으로 끌어 옮긴 만큼(지도 좌표) — 바탕 밖으로는 나가지 않게 같은 틀 안에 묶는다
  const cx = clamp(v.x + v.w / 2 + (pan?.x ?? 0), w, base.width), cy = clamp(v.y + v.h / 2 + (pan?.y ?? 0), h, base.height)
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}

// 지도 오른쪽 위 확대·축소 단추와, 넓게 볼 때 지금 자리를 알려 주는 작은 한반도 지도
export function ZoomControls({ zoom, maxZoom, onZoom }) {
  if (maxZoom <= 1.05) return null
  const steps = [0.5, 1, 2, 4, 8, 16].filter(z => z <= maxZoom + 0.01)
  const atMax = zoom >= maxZoom - 0.01
  const out = () => onZoom(steps.find(z => z > zoom + 0.01) ?? maxZoom)
  const inn = () => onZoom([...steps].reverse().find(z => z < zoom - 0.01) ?? 0.5)
  return (
    <div className="hmap-zoom" role="group" aria-label="지도 확대·축소">
      <button type="button" onClick={inn} disabled={zoom <= 0.5} aria-label="확대">＋</button>
      <button type="button" onClick={out} disabled={atMax} aria-label="축소">－</button>
      <button type="button" className="hmap-zoom__all" onClick={() => onZoom(atMax ? 1 : maxZoom)}>{atMax ? '원래대로' : '전체 보기'}</button>
    </div>
  )
}

function Locator({ base, view }) {
  if (view.w > base.width * 0.6 && view.h > base.height * 0.6) return null
  const pad = Math.max(view.w, view.h) * 0.08
  return (
    <span className="hmap-locwrap">
    <svg className="hmap-locator" viewBox={`0 0 ${base.width} ${base.height}`} aria-hidden="true">
      <rect x="0" y="0" width={base.width} height={base.height} className="hmap-locator__sea" />
      <path d={base.land} className="hmap-locator__land" />
      <path d={base.korea} className="hmap-locator__land is-korea" />
      <rect x={view.x - pad} y={view.y - pad} width={view.w + pad * 2} height={view.h + pad * 2} className="hmap-locator__box" />
    </svg>
    <small>빨간 네모가 지금 보는 곳</small>
    </span>
  )
}

// 바탕(바다·땅·영역·해안선·선)까지 그리고, 그 위 표시는 children 으로 받는다 — 지도 보기와 지도 문제가 같이 쓴다
export function MapCanvas({ spec, slice, ariaLabel, children, svgRef, zoom = 1, onZoom = null, pan = null, onPan = null }) {
  const uid = useId().replace(/:/g, '')
  const { base, VIEW, VIEW0, k, project, maxZoom } = sliceFrame(spec, slice, zoom, pan)
  // 확대·축소한 상태에서는 지도를 끌어 옮긴다. 4px 넘게 끌었으면 손을 뗄 때 이름표가 눌리지 않게 막는다
  const drag = useRef(null)
  const canPan = !!onPan && zoom !== 1
  const dragProps = canPan ? {
    onPointerDown: e => {
      if (e.button !== undefined && e.button !== 0) return
      drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: VIEW.x + VIEW.w / 2, cy: VIEW.y + VIEW.h / 2, moved: false, scale: VIEW.w / e.currentTarget.getBoundingClientRect().width }
    },
    onPointerMove: e => {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy
      if (!d.moved && Math.hypot(dx, dy) < 4) return
      if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture?.(e.pointerId) }
      const cx = d.cx - dx * d.scale, cy = d.cy - dy * d.scale
      const z = Math.min(zoom, maxZoomOf(base, VIEW0)), w = VIEW0.w * z, h = VIEW0.h * z
      const clamp = (c, size, full) => (size >= full ? full / 2 : Math.min(full - size / 2, Math.max(size / 2, c)))
      onPan({ x: clamp(cx, w, base.width) - (VIEW0.x + VIEW0.w / 2), y: clamp(cy, h, base.height) - (VIEW0.y + VIEW0.h / 2) })
    },
    onPointerUp: e => { const d = drag.current; if (d?.moved) { d.block = true; setTimeout(() => { drag.current = null }, 0) } else drag.current = null },
    onPointerCancel: () => { drag.current = null },
    onClickCapture: e => { if (drag.current?.block) { e.stopPropagation(); e.preventDefault() } },
  } : {}
  const ringPath = ring => 'M' + ring.map(([lat, lon]) => project(lat, lon).map(fmt).join(',')).join('L') + 'Z'
  const linePath = points => 'M' + points.map(([lat, lon]) => project(lat, lon).map(fmt).join(',')).join('L')
  const polities = spec.polities ?? {}
  const areas = slice.areas ?? []
  const lines = slice.lines ?? []
  // 시내만 크게 보는 장면(서울)에는 도성·물길·큰길을 바탕으로 깐다
  const [scx, scy] = project(37.57, 126.985)
  const city = VIEW0.w < 40 && scx > VIEW0.x - 10 && scx < VIEW0.x + VIEW0.w + 10 && scy > VIEW0.y - 10 && scy < VIEW0.y + VIEW0.h + 10
  const routeColors = [...new Set(lines.filter(line => line.kind === 'route').map(line => line.color ?? '#b91c1c'))]
  return (
    <div className="hmap-mapwrap">
    <div className={`hmap-map htm-map${zoom >= 2.5 ? ' is-wide' : ''}${canPan ? ' is-pan' : ''}`}>
      <svg {...dragProps} ref={svgRef} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} style={{ '--k': k }} role="img" aria-label={ariaLabel}>
        <defs>
          <clipPath id={`land-${uid}`}>
            <path d={base.korea} />
            <path d={base.land} />
          </clipPath>
          <pattern id={`hatch-${uid}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform={`rotate(45) scale(${k})`}>
            <rect width="14" height="14" fill="rgba(124, 58, 237, 0.16)" />
            <line x1="0" y1="0" x2="0" y2="14" stroke="rgba(124, 58, 237, 0.7)" strokeWidth="4.5" />
          </pattern>
          {routeColors.map(color => (
            <marker key={color} id={`arrow-${uid}-${color.slice(1)}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
              <path d="M0,0L10,5L0,10Z" fill={color} />
            </marker>
          ))}
        </defs>
        <rect className="htm-sea" x={VIEW.x - VIEW.w} y={VIEW.y - VIEW.h} width={VIEW.w * 3} height={VIEW.h * 3} />
        <path className="htm-land" d={base.land} />
        <path className="htm-land" d={base.korea} />
        <g clipPath={`url(#land-${uid})`}>
          {areas.map((area, i) => {
            const polity = polities[area.polity] ?? { color: '#78716c' }
            const fill = area.polity === 'disputed' ? `url(#hatch-${uid})` : polity.color
            return (
              <path
                key={i}
                d={ringPath(area.ring)}
                className={`htm-area${area.soft ? ' is-soft' : ''}${area.highlight ? ' is-highlight' : ''}${area.sure === false ? ' is-unsure' : ''}`}
                style={{ fill, stroke: area.polity === 'disputed' ? '#7c3aed' : polity.color }}
              />
            )
          })}
        </g>
        <path className="htm-coast is-faint" d={base.land} />
        <path className="htm-coast" d={base.korea} />
        {city ? (
          <g className="hmap-city" aria-hidden="true">
            {SEOUL_CITY.palaces.map(p => <path key={p.name} className="hmap-city__palace" d={ringPath(p.ring)} />)}
            {SEOUL_CITY.rivers.map(r => <path key={r.name} className={`hmap-city__river${r.big ? ' is-big' : ''}`} d={linePath(r.points)} />)}
            {SEOUL_CITY.roads.map(r => <path key={r.name} className="hmap-city__road" d={linePath(r.points)} />)}
            <path className="hmap-city__wall" d={linePath(SEOUL_CITY.wall)} />
            {SEOUL_CITY.gates.map(g => { const [x, y] = project(...g.at); return <rect key={g.name} className="hmap-city__gate" x={x - 0.035} y={y - 0.035} width="0.07" height="0.07" /> })}
            {[...SEOUL_CITY.palaces.map(p => ({ name: p.name, at: [(p.ring[0][0] + p.ring[2][0]) / 2, (p.ring[0][1] + p.ring[1][1]) / 2] })), ...SEOUL_CITY.gates, { name: '청계천', at: [37.5693, 126.9950] }, { name: '한강', at: [37.5235, 126.9800] }]
              .filter(t => !(slice.labels ?? []).some(l => l.text === t.name) && !(slice.pins ?? []).some(pin => (pin.name ?? pin.label ?? '').includes(t.name)))
              .map(t => ({ ...t, xy: project(...t.at) }))
              // 핀 이름표 둘레(핀 오른쪽·왼쪽으로 이름표가 붙는다)에 걸리는 바탕 글자는 뺀다
              .filter(t => !(slice.pins ?? []).some(pin => { const [px, py] = project(pin.lat, pin.lon); return Math.abs(py - t.xy[1]) < VIEW.h * 0.07 && Math.abs(px - t.xy[0]) < VIEW.w * 0.42 }))
              .map(t => { const [x, y] = t.xy; return <text key={'t' + t.name} x={x} y={y + (t.road ? -0.025 : 0.05)} textAnchor="middle" className="hmap-city__label">{t.name}</text> })}
          </g>
        ) : null}
        {lines.map((line, i) => {
          const color = line.color ?? (line.kind === 'route' ? '#b91c1c' : undefined)
          return (
            <path
              key={line.name + i}
              d={linePath(line.points)}
              className={`htm-line htm-line--${line.kind}${line.sure === false ? ' is-unsure' : ''}`}
              style={color ? { stroke: color } : undefined}
              markerEnd={line.kind === 'route' && line.arrow !== false ? `url(#arrow-${uid}-${color.slice(1)})` : undefined}
            />
          )
        })}
        {zoom > 1.2 ? <rect className="hmap-focus" x={VIEW0.x} y={VIEW0.y} width={VIEW0.w} height={VIEW0.h} style={{ strokeWidth: 2.5 * k }} /> : null}
        {children}
      </svg>
    </div>
    {onZoom ? (
      <div className="hmap-mapbar">
        <Locator base={base} view={VIEW} />
        <ZoomControls zoom={zoom} maxZoom={maxZoom} onZoom={onZoom} />
      </div>
    ) : null}
    </div>
  )
}

export default function HistoryMapView({ spec, sliceId, onSlice, placeId, onPlace, examsById, isExamLocked, onOpenExam, onOpenPerson, onOpenSaryo }) {
  const slice = spec.slices.find(item => item.id === sliceId) ?? spec.slices[0]
  const index = spec.slices.indexOf(slice)
  const [zoom, setZoomRaw] = useState(1)
  const [pan, setPan] = useState(null)
  const setZoom = z => { setZoomRaw(z); if (z === 1) setPan(null) }
  useEffect(() => { setZoomRaw(1); setPan(null) }, [spec.id, slice.id])
  const { k, project } = sliceFrame(spec, slice, zoom, pan)
  const polities = spec.polities ?? {}
  const areas = slice.areas ?? []
  const lines = slice.lines ?? []
  const usedPolities = [...new Set(areas.map(area => area.polity))]
  const places = spec.places ?? {}
  const pinPlaceIds = pin => pin.places ?? (pin.place ? [pin.place] : [])
  const selectedPin = (slice.pins ?? []).find(pin => pin.id === placeId)
  const selectedPlaces = selectedPin ? pinPlaceIds(selectedPin).map(id => places[id]).filter(Boolean) : []
  const examCount = pin => new Set(pinPlaceIds(pin).flatMap(id => (places[id] ? placeExamIds(places[id]) : []))).size
  const linked = spec.exams ?? { core: [], help: [], weak: [] }
  const hasBattle = (slice.timeline ?? []).some(item => item.point && item.mark !== 'event' && spec.anchors?.[item.point])
  const hasEvent = (slice.timeline ?? []).some(item => item.point && item.mark === 'event' && spec.anchors?.[item.point])
  const linkedTotal = linked.core.length + linked.help.length + linked.weak.length

  return (
    <section className="htm">
      {spec.slices.length > 1 ? (
        <div className="htm-steps" role="tablist" aria-label="시기" style={{ gridTemplateColumns: `repeat(${spec.slices.length <= 3 ? spec.slices.length : spec.slices.length === 4 ? 2 : 3}, 1fr)` }}>
          {spec.slices.map(item => (
            <button key={item.id} type="button" role="tab" aria-selected={item.id === slice.id} className={`htm-step${item.id === slice.id ? ' is-on' : ''}`} onClick={() => onSlice(item.id)}>
              <span className="htm-step__y">{item.yearLabel ?? item.year}</span>
              <span className="htm-step__t">{item.short ?? item.title.split(' — ')[0]}</span>
            </button>
          ))}
        </div>
      ) : null}

      <MapCanvas spec={spec} slice={slice} zoom={zoom} onZoom={setZoom} pan={pan} onPan={setPan} ariaLabel={`${slice.yearLabel ?? slice.year} ${slice.title}`}>
          {(slice.points ?? []).map(id => {
            const anchor = spec.anchors?.[id]
            if (!anchor) return null
            const [x, y] = project(anchor.lat, anchor.lon)
            return (
              <g key={id} className="htm-point" transform={`translate(${fmt(x)} ${fmt(y)})`}>
                <circle r={6.5 * k} />
                {anchor.side === 'below'
                  ? <text y={22 * k} dy="0.36em" textAnchor="middle">{anchor.name.split(' — ')[0]}</text>
                  : <text x={(anchor.side === 'left' ? -12 : 12) * k} dy="0.36em" textAnchor={anchor.side === 'left' ? 'end' : undefined}>{anchor.name.split(' — ')[0]}</text>}
              </g>
            )
          })}
          {slice.timeline?.filter(item => item.point).map(item => {
            const anchor = spec.anchors?.[item.point]
            if (!anchor) return null
            const [x, y] = project(anchor.lat, anchor.lon)
            return (
              <g key={item.point} className="htm-battle" transform={`translate(${fmt(x)} ${fmt(y)})`}>
                {item.mark === 'event' ? <EventMark k={k} /> : <BattleMark k={k} />}
                <text x={(item.side === 'left' ? (item.mark === 'event' ? -13 : -18) : (item.mark === 'event' ? 13 : 18)) * k} dy="0.36em" textAnchor={item.side === 'left' ? 'end' : undefined}>{spec.battleNames ? `${anchor.name.split(' — ')[0]} ${item.year}` : item.year}</text>
              </g>
            )
          })}
          {(slice.labels ?? []).map(label => {
            const [x, y] = project(label.lat, label.lon)
            const color = label.color ?? (label.polity ? polities[label.polity]?.color : '#57534e')
            return (
              <text key={label.text + label.lat} x={x} y={y} textAnchor="middle" className={`htm-label${label.big ? ' is-big' : ''}${label.small ? ' is-small' : ''}`} style={{ fill: color }}>
                {label.text}
              </text>
            )
          })}
          {[...(slice.pins ?? [])].sort((a, b) => (a.id === placeId) - (b.id === placeId)).map(pin => (
            <Pin
              key={pin.id}
              pin={pin}
              project={project}
              k={k}
              selected={pin.id === placeId}
              count={pinPlaceIds(pin).length ? examCount(pin) : 0}
              onSelect={pinPlaceIds(pin).length ? p => onPlace(p.id === placeId ? null : p.id) : null}
            />
          ))}
      </MapCanvas>

      {usedPolities.length || hasBattle || hasEvent || lines.some(line => line.sure === false) || areas.some(area => area.sure === false) ? (
        <div className="htm-legend">
          {usedPolities.map(id => (
            <span key={id} className="htm-legend__item">
              <i style={id === 'disputed' ? undefined : { background: polities[id]?.color }} className={id === 'disputed' ? 'is-hatch' : undefined} />
              {areas.find(area => area.polity === id && area.legend)?.legend ?? polities[id]?.name}
            </span>
          ))}
          {hasBattle ? <span className="htm-legend__item"><BattleIcon />전투·싸움이 벌어진 곳</span> : null}
          {hasEvent ? <span className="htm-legend__item"><EventIcon />그 밖의 일이 일어난 곳</span> : null}
          {areas.some(area => area.sure === false) || lines.some(line => line.sure === false) ? (
            <span className="htm-legend__item"><i className="is-dash" />추정·대략 경계</span>
          ) : null}
        </div>
      ) : null}
      {slice.pins?.some(pin => pinPlaceIds(pin).length) ? (
        <p className="hmap-tip">이름표를 누르면 그곳의 활동과 기출이 열려요. 숫자는 이어진 기출 문항 수예요.</p>
      ) : null}

      {selectedPlaces.length ? (
        <div className="hmap-place">
          {selectedPlaces.map(place => (
            <div key={place.name} className="htm-placeblock">
              <h3 className="hmap-place__t">{place.name}{place.hanja ? <span lang="ko-Hani">{place.hanja}</span> : null}</h3>
              {place.note ? <p className="hmap-place__d">{place.note}</p> : null}
              {place.photo ? <PlacePhoto photo={place.photo} onOpenExam={onOpenExam} /> : null}
              <ol className="htm-items">
                {(place.items ?? []).map(item => (
                  <li key={item.text}>
                    <p className="htm-items__t">{item.year ? <b>{item.year}</b> : null}{item.text}</p>
                    {item.point ? <p className="hmap-point"><span>시험 포인트</span>{item.point}</p> : null}
                    {item.exams?.length ? <ExamChips ids={item.exams} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /> : null}
                    {(item.links?.people?.length && onOpenPerson) || (item.links?.saryo?.length && onOpenSaryo) ? (
                      <div className="hmap-chips hmap-chips--links">
                        {onOpenPerson ? item.links.people.map(person => (
                          <button key={person.id} type="button" className="hmap-chip" onClick={() => onOpenPerson(person.id)}>인물 · {person.name}</button>
                        )) : null}
                        {onOpenSaryo ? (item.links.saryo ?? []).map(source => (
                          <button key={source.id} type="button" className="hmap-chip hmap-chip--saryo" onClick={() => onOpenSaryo(source.id)}>사료 · {source.title}</button>
                        )) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      ) : null}

      <div className="htm-card">
        <p className="htm-card__k">{slice.yearLabel ?? slice.year}{spec.slices.length > 1 ? ` · ${index + 1}/${spec.slices.length}` : ''}</p>
        <h3 className="htm-card__t">{slice.title}</h3>
        <p className="htm-card__d">{slice.caption}</p>
        {slice.note ? <p className="htm-card__note">{slice.note}</p> : null}
        {slice.timeline ? (
          <ol className="htm-timeline">
            {slice.timeline.map(item => (
              <li key={item.year + item.text}>
                <b>{item.year}</b>
                <span className="htm-timeline__body">
                  {item.text}
                  {item.examPoint ? <span className="hmap-point hmap-point--tl"><span>시험 포인트</span>{item.examPoint}</span> : null}
                  {item.exams?.length ? <ExamChips ids={item.exams} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /> : null}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        {spec.slices.length > 1 ? (
          <div className="hmap-modal__nav">
            <button type="button" className="hmap-navbtn" disabled={index === 0} onClick={() => onSlice(spec.slices[index - 1].id)}>
              {index > 0 ? <>← {spec.slices[index - 1].short ?? spec.slices[index - 1].year}</> : '처음'}
            </button>
            <button type="button" className="hmap-navbtn hmap-navbtn--next" disabled={index === spec.slices.length - 1} onClick={() => onSlice(spec.slices[index + 1].id)}>
              {index < spec.slices.length - 1 ? <>{spec.slices[index + 1].short ?? spec.slices[index + 1].year} →</> : '끝'}
            </button>
          </div>
        ) : null}
      </div>

      {linkedTotal ? (
        <div className="htm-exams">
          <p className="htm-exams__t">이 지도에 걸린 기출 {linkedTotal}문항</p>
          {linked.core.length ? (<><p className="htm-exams__k">지도로 바로 푸는 문항 {linked.core.length}</p><ExamChips open ids={linked.core} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /></>) : null}
          {linked.help.length ? (<><p className="htm-exams__k">지도로 보면 쉬워지는 문항 {linked.help.length}</p><ExamChips open ids={linked.help} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /></>) : null}
          {linked.weak.length ? (<><p className="htm-exams__k">이 지역이 나오는 문항 {linked.weak.length}</p><ExamChips open ids={linked.weak} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /></>) : null}
          {linked.also?.length ? (<><p className="htm-exams__k">다른 단원 문제에 이 지도 내용이 함께 나오는 문항 {linked.also.length} <span className="htm-exams__note">— 주로 이 지도의 사실이 보기(틀린 보기 포함)로 섞여 나와요</span></p><ExamChips ids={linked.also} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} /></>) : null}
        </div>
      ) : null}

      <details className="htm-sources">
        <summary>이 지도의 근거 {spec.sources?.length ? `${spec.sources.length}건` : ''}</summary>
        {spec.sources?.length ? (
          <ul>
            {spec.sources.map(source => (
              <li key={source.url + source.claim}>
                <span className={`htm-src__v htm-src__v--${source.verdict}`}>{source.verdictLabel}</span>
                <span className="htm-src__c">{source.claim}</span>
                <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
              </li>
            ))}
          </ul>
        ) : <p>사전 원문 대조를 마친 뒤 채워요.</p>}
      </details>
    </section>
  )
}
