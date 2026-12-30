'use client'
// 앱(사료한국사)에서 옮긴 파일 — scripts/sync-history-flow.mjs 로 다시 만든다. 손으로 고치지 않는다.
// 흐름·비교 — 기출로만 정리가 안 되는 것을 비교표·사건 흐름으로 다시 묶은 화면(2026-12-30)
// 판형: C 필기 노트(모눈종이·형광펜·포스트잇). 지도의 만화 판형과 일부러 다르게 — 「내 필기 노트」처럼 읽히게
import { Suspense, lazy, useMemo, useState } from 'react'
import ScreenHeaderD4, { useNativeBackHandler, withScreenBoundary, LockNotice } from '../map/webShims'
import FlowMore from './FlowMore'
import { useImageSrc } from '../map/webShims'
import FC_PICS from '../../../lib/history-flow/data/pics.json'
import { FC_ERA_LABELS, FC_ERA_ORDER, FC_SHEETS, FC_EXAM_TOTAL, fcSheetById, FLOW_ACCESS } from './flowData'

const shuffle = list => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
// date 가 「1946.2」처럼 연도까지 담고 있으면 연도를 다시 붙이지 않는다(「1946.1946.2」 방지)
// 마디 그림 — 사료 사진·인물 초상(scripts/flow-compare-pics.mjs 가 만든 pics.json). 누르면 사료 카드·인물 사전으로
const FlowMap = () => null
const picKey = ref => (ref.saryo ? `s:${ref.saryo}:${ref.i ?? 0}` : `p:${ref.person}`)
function NodePics({ p, ctx }) {
  const list = [p.pic, ...(p.pics ?? [])].filter(Boolean).map(ref => FC_PICS[picKey(ref)]).filter(Boolean)
  if (!list.length) return null
  return (
    <div className={`fcn-pics${list.length > 1 ? ' is-multi' : ''}`}>
      {list.map(pic => {
        const open = pic.saryo ? ctx.onOpenSaryo && (() => ctx.onOpenSaryo(pic.saryo)) : ctx.onOpenPerson && (() => ctx.onOpenPerson(pic.person))
        const Tag = open ? 'button' : 'figure'
        return (
          <Tag key={pic.src} {...(open ? { type: 'button', onClick: open } : {})} className={`fcn-pic${pic.person ? ' is-person' : ''}`}>
            <img src={useImageSrc(pic.src)} alt={pic.alt} loading="lazy" decoding="async" />
            <span className="fcn-pic__c">
              <b>{pic.cap}</b>
              {pic.credit ? <small>{pic.credit}</small> : null}
              {open ? <em>{pic.saryo ? '사료 카드 보기 ›' : '인물 사전 보기 ›'}</em> : null}
            </span>
          </Tag>
        )
      })}
    </div>
  )
}

const yearText = (year, date) => {
  const y = year < 0 ? `기원전 ${-year}` : String(year)
  if (!date) return y
  const d = String(date)
  return year > 0 && (d === y || d.startsWith(`${y}.`) || d.startsWith(`${y}~`)) ? d : `${y}.${d}`
}

// 칸 글에서 시험에 갈리는 말(key)을 형광펜으로
function Marked({ t, k }) {
  const i = k ? t.indexOf(k) : -1
  if (i < 0) return t
  return <>{t.slice(0, i)}<mark>{k}</mark>{t.slice(i + k.length)}</>
}

function examLabel(id) {
  const m = id.match(/-(\d+)-Q(\d+)$/)
  return m ? `${m[1]}회 ${m[2]}번` : id
}

// 기출 칩 — 접어 두었다가 누르면 회차·번호가 펼쳐진다
function NoteExams({ ids, ctx, label = '기출' }) {
  const [open, setOpen] = useState(false)
  if (!ids?.length) return null
  return (
    <div className={`fcn-exams${open ? ' is-open' : ''}`}>
      <button type="button" className="fcn-exams__k" aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(v => !v) }}>
        {label} {ids.length}<span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open ? ids.map(id => {
        const exam = ctx.examsById.get(id)
        const locked = exam ? Boolean(ctx.isExamLocked?.(exam)) : false
        return (
          <button key={id} type="button" className={`fcn-chip${locked ? ' is-locked' : ''}`} onClick={e => { e.stopPropagation(); ctx.onOpenExam?.(id) }}>
            {examLabel(id)}{locked ? ' 🔒' : ''}
          </button>
        )
      }) : null}
    </div>
  )
}

function Sources({ sources }) {
  if (!sources?.length) return null
  return (
    <details className="fcn-src">
      <summary>이 장의 근거 {sources.length}건</summary>
      <ul>{sources.map(s => <li key={s.url + s.t}><a href={s.url} target="_blank" rel="noreferrer">{s.t}</a></li>)}</ul>
    </details>
  )
}

// ── 목록 ──
function SheetList({ filter, onFilter, onOpen }) {
  const list = FC_SHEETS.filter(s => filter === 'all' || s.kind === filter)
  const groups = FC_ERA_ORDER.map(era => [era, list.filter(s => s.era === era)]).filter(([, l]) => l.length)
  const compareCount = FC_SHEETS.filter(s => s.kind === 'compare').length
  return (
    <>
      <div className="fcn-intro">
        <p className="fcn-k">기출로만 정리가 안 되는 것을 다시 묶었어요</p>
        <h2 className="fcn-h1"><span>비교표 {compareCount}장 · 흐름 {FC_SHEETS.length - compareCount}장</span></h2>
        <p className="fcn-intro__d">비슷한 것끼리 나란히 놓은 <b>비교표</b>와, 앞뒤 사건을 이은 <b>흐름</b>이에요. 기출 {FC_EXAM_TOTAL}문항이 이 {FC_SHEETS.length}장에 이어져 있어요.</p>
      </div>
      <div className="fcn-seg" role="tablist" aria-label="종류">
        {[['all', '전체'], ['compare', '비교표'], ['flow', '흐름']].map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? 'is-on' : ''} onClick={() => onFilter(id)}>{name}</button>
        ))}
      </div>
      {groups.map(([era, sheets]) => (
        <section key={era} className="fcn-group">
          <p className="fcn-group__k">{FC_ERA_LABELS[era]}</p>
          {sheets.map(s => (
            <button key={s.id} type="button" className={`fcn-card fcn-card--${s.kind}${s.locked ? ' is-locked' : ''}`} onClick={() => onOpen(s.id)}>
              <span className="fcn-tape">{s.kind === 'compare' ? `비교표 · ${s.cols?.length ?? s.colCount}열` : `흐름 · ${s.panels?.length ?? s.panelCount}칸`}</span>
              <span className="fcn-card__t">{s.title}</span>
              {s.sub ? <span className="fcn-card__s">{s.sub}</span> : null}
              <span className="fcn-card__n">{s.locked ? <em className="hmw-pro">PRO</em> : null}<b>{s.exams.length}</b>문항</span>
            </button>
          ))}
        </section>
      ))}
    </>
  )
}

// ── 비교표 ──
function CompareSheet({ sheet, ctx }) {
  const { cols, rows } = sheet
  const [pick, setPick] = useState(() => cols.slice(0, Math.min(2, cols.length)).map(c => c.id))
  const [all, setAll] = useState(cols.length <= 3)
  const [hide, setHide] = useState(false)
  const [shown, setShown] = useState(() => new Set())
  const [openCell, setOpenCell] = useState(null)
  const visible = all ? cols : cols.filter(c => pick.includes(c.id))
  const toggle = id => setPick(prev => prev.includes(id) ? (prev.length > 1 ? prev.filter(x => x !== id) : prev) : [...prev, id].slice(-3))
  const reveal = key => setShown(prev => new Set(prev).add(key))

  return (
    <>
      <div className="fcn-ctrl">
        {!all ? (
          <div className="fcn-pick" aria-label="견줄 열 고르기(세 개까지)">
            {cols.map(c => (
              <button key={c.id} type="button" className={pick.includes(c.id) ? 'is-on' : ''} aria-pressed={pick.includes(c.id)} onClick={() => toggle(c.id)}>{c.label}</button>
            ))}
          </div>
        ) : null}
        <div className="fcn-ctrl__row">
          {cols.length > 3 ? <button type="button" className="fcn-tbtn" onClick={() => setAll(v => !v)}>{all ? '골라 견주기' : `${cols.length}열 다 펼치기`}</button> : null}
          <button type="button" className={`fcn-tbtn${hide ? ' is-on' : ''}`} onClick={() => { setHide(v => !v); setShown(new Set()) }}>{hide ? '가림 풀기' : '칸 가리고 외우기'}</button>
        </div>
      </div>

      <div className={`fcn-table${all && cols.length > 3 ? ' is-wide' : ''}`}>
        <div className="fcn-grid" style={{ gridTemplateColumns: `var(--fcn-rl-w, 64px) repeat(${visible.length}, minmax(${all && cols.length > 3 ? 150 : 0}px, 1fr))` }}>
          <div className="fcn-th fcn-th--corner" />
          {visible.map(c => (
            <div key={c.id} className="fcn-th"><b>{c.label}</b>{c.sub ? <small>{c.sub}</small> : null}</div>
          ))}
          {rows.map(row => (
            <RowCells key={row.id} row={row} visible={visible} hide={hide} shown={shown} reveal={reveal} openCell={openCell} setOpenCell={setOpenCell} ctx={ctx} />
          ))}
        </div>
      </div>
      {hide ? <p className="fcn-tip">가린 칸을 누르면 하나씩 열려요. 열 이름만 보고 떠올려 보세요.</p> : <p className="fcn-tip">칸을 누르면 그 칸이 나온 기출이 열려요. <mark>형광펜</mark>은 정답을 고르는 열쇠가 되는 말이에요.</p>}

      {sheet.traps?.length ? (
        <section className="fcn-traps">
          <h3 className="fcn-h3 fcn-h3--trap"><span className="fcn-h3__m">이것과 저것</span>시험이 노리는 함정<small>{sheet.traps.length}가지</small></h3>
          {sheet.traps.map((tr, i) => (
            <div key={i} className="fcn-postit" style={{ '--r': `${i % 2 ? 0.8 : -1}deg` }}>
              <p className="fcn-postit__ab"><b>{tr.a}</b><span aria-hidden> ↔ </span><b>{tr.b}</b></p>
              <p className="fcn-postit__t">{tr.t}</p>
              <NoteExams ids={tr.exams} ctx={ctx} />
            </div>
          ))}
        </section>
      ) : null}
    </>
  )
}

function RowCells({ row, visible, hide, shown, reveal, openCell, setOpenCell, ctx }) {
  const texts = visible.map(c => row.cells[c.id]?.t)
  return (
    <>
      <div className="fcn-rl">{row.label}</div>
      {visible.map((c, i) => {
        const cell = row.cells[c.id]
        const key = `${row.id}:${c.id}`
        if (!cell) return <div key={c.id} className="fcn-td is-empty">—</div>
        const hidden = hide && !shown.has(key)
        const same = texts.filter(t => t === cell.t).length > 1 && i > 0 && texts[i - 1] === cell.t
        return (
          <div key={c.id} className={`fcn-td${hidden ? ' is-hidden' : ''}${same ? ' is-same' : ''}${openCell === key ? ' is-open' : ''}`}
            role="button" tabIndex={0}
            onClick={() => hidden ? reveal(key) : setOpenCell(openCell === key ? null : key)}
            onKeyDown={e => { if (e.key === 'Enter') hidden ? reveal(key) : setOpenCell(openCell === key ? null : key) }}>
            {hidden ? <span className="fcn-td__hide">눌러서 보기</span> : (
              <>
                <span><Marked t={cell.t} k={cell.key} /></span>
                                {cell.exams?.length ? (openCell === key ? <NoteExams ids={cell.exams} ctx={ctx} /> : <span className="fcn-td__n">기출 {cell.exams.length}</span>) : null}
              </>
            )}
          </div>
        )
      })}
    </>
  )
}

// ── 사건 흐름 ──
const LINKS = { then: '그래서', meanwhile: '한편 같은 무렵', later: '몇 해 뒤' }

function FlowSheet({ sheet, ctx }) {
  const { panels, periods } = sheet
  const min = panels[0].year
  const max = panels[panels.length - 1].year
  const span = Math.max(1, max - min)
  return (
    <>
      {periods?.length ? (
        <div className="fcn-band" aria-label="시기">
          {periods.map(p => (
            <span key={p.label} style={{ flexGrow: Math.max(1, Math.min(p.to, max) - Math.max(p.from, min)) / span }}><b>{p.label}</b><small>{p.from}~{p.to}</small></span>
          ))}
        </div>
      ) : null}
      <ol className="fcn-tl">
        {panels.map((p, i) => (
          <li key={p.id} className="fcn-pn">
            <p className="fcn-yr">{yearText(p.year, p.date)}</p>
            <h3 className="fcn-pn__t"><mark>{p.title}</mark></h3>
            {p.cause ? <p className="fcn-cr"><span className="fcn-cr__k">까닭</span>{p.cause}</p> : null}
            {p.result ? <p className="fcn-cr"><span className="fcn-cr__k fcn-cr__k--r">결과</span>{p.result}</p> : null}
            <NodePics p={p} ctx={ctx} />
            {p.map ? <Suspense fallback={<div className="fcn-map is-loading" />}><FlowMap map={p.map} /></Suspense> : null}
            {p.bubble ? (
              <p className="fcn-postit fcn-postit--sm" style={{ '--r': `${i % 2 ? 0.7 : -1}deg` }}>
                「{p.bubble}」{p.speaker ? <small> — {p.speaker}</small> : null}
              </p>
            ) : null}
            {p.confuse ? <p className="fcn-confuse"><span>헷갈림</span>{p.confuse}</p> : null}
            <NoteExams ids={p.exams} ctx={ctx} />
            {i < panels.length - 1 && p.link ? <p className={`fcn-ln fcn-ln--${p.link}`}>{LINKS[p.link] ?? ''}</p> : null}
          </li>
        ))}
      </ol>
    </>
  )
}

// ── 문제: 비교표는 「어느 열의 칸일까」, 흐름은 「순서 맞추기」·「사이에 끼우기」 ──
function buildQuiz(sheet) {
  const qs = []
  if (sheet.kind === 'compare') {
    const cells = sheet.rows.flatMap(r => sheet.cols.filter(c => r.cells[c.id]).map(c => ({ row: r, col: c, cell: r.cells[c.id] })))
    for (const { row, col, cell } of shuffle(cells).slice(0, 8)) {
      const others = shuffle(sheet.cols.filter(c => c.id !== col.id && r(row, c) !== cell.t)).slice(0, 3)
      qs.push({ type: 'col', prompt: cell.t, k: row.label, answer: col.label, options: shuffle([col, ...others]).map(c => c.label) })
    }
  } else {
    const ps = sheet.panels
    for (let n = 0; n < 4 && ps.length >= 4; n++) {
      const pick = shuffle(ps.map((_, i) => i)).slice(0, 4).sort((a, b) => a - b)
      if (new Set(pick.map(i => ps[i].year)).size < 4) continue
      qs.push({ type: 'order', items: shuffle(pick.map(i => ps[i])), answer: pick.map(i => ps[i].id) })
    }
    for (let n = 0; n < 4 && ps.length >= 5; n++) {
      const a = Math.floor(Math.random() * (ps.length - 2))
      const c = a + 2 + Math.floor(Math.random() * Math.min(3, ps.length - a - 2))
      const inside = ps.slice(a + 1, c).filter(p => p.year > ps[a].year && p.year < ps[c].year)
      const outside = ps.filter((p, i) => (i < a || i > c) && (p.year < ps[a].year || p.year > ps[c].year))
      if (!inside.length || outside.length < 2) continue
      const right = shuffle(inside)[0]
      qs.push({ type: 'between', a: ps[a], c: ps[c], answer: right.id, options: shuffle([right, ...shuffle(outside).slice(0, 3)]) })
    }
  }
  return shuffle(qs).slice(0, 8)
}
const r = (row, col) => row.cells[col.id]?.t

function SheetQuiz({ sheet, onDone }) {
  const [qs, setQs] = useState(() => buildQuiz(sheet))
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState(null)
  const [order, setOrder] = useState([])
  const [score, setScore] = useState(0)
  const q = qs[at]
  if (!qs.length) return <p className="fcn-tip">이 장은 문제를 만들 칸이 모자라요.</p>
  if (!q) {
    return (
      <div className="fcn-quiz fcn-quiz--done">
        <p className="fcn-k">다 풀었어요</p>
        <h3 className="fcn-h1"><span>{qs.length}문제 중 {score}개</span></h3>
        <div className="fcn-ctrl__row">
          <button type="button" className="fcn-tbtn is-on" onClick={() => { setQs(buildQuiz(sheet)); setAt(0); setScore(0); setPicked(null); setOrder([]) }}>새 문제로 다시</button>
          <button type="button" className="fcn-tbtn" onClick={onDone}>노트로 돌아가기</button>
        </div>
      </div>
    )
  }
  const correct = picked != null && (q.type === 'order' ? picked : picked === q.answer)
  const choose = v => { if (picked != null) return; setPicked(v); if (v === q.answer) setScore(s => s + 1) }
  const tapOrder = id => {
    if (picked != null || order.includes(id)) return
    const next = [...order, id]
    setOrder(next)
    if (next.length === q.answer.length) { const ok = next.every((x, i) => x === q.answer[i]); setPicked(ok); if (ok) setScore(s => s + 1) }
  }
  const nextQ = () => { setAt(a => a + 1); setPicked(null); setOrder([]) }
  return (
    <div className="fcn-quiz">
      <p className="fcn-k">{at + 1} / {qs.length} · 맞힘 {score}</p>
      {q.type === 'col' ? (
        <>
          <p className="fcn-quiz__q">이 칸은 어느 열일까요? <small>({q.k})</small></p>
          <p className="fcn-postit">{q.prompt}</p>
          <div className="fcn-opts">{q.options.map(o => (
            <button key={o} type="button" className={picked != null ? (o === q.answer ? 'is-right' : o === picked ? 'is-wrong' : '') : ''} onClick={() => choose(o)}>{o}</button>
          ))}</div>
        </>
      ) : q.type === 'order' ? (
        <>
          <p className="fcn-quiz__q">일어난 차례대로 눌러 보세요</p>
          <div className="fcn-opts fcn-opts--col">{q.items.map(p => {
            const n = order.indexOf(p.id)
            const done = picked != null
            return (
              <button key={p.id} type="button" className={done ? (q.answer.indexOf(p.id) === n ? 'is-right' : 'is-wrong') : n >= 0 ? 'is-picked' : ''} onClick={() => tapOrder(p.id)}>
                <span className="fcn-opts__n">{n >= 0 ? n + 1 : ''}</span>{p.title}{done ? <small> {yearText(p.year, p.date)}</small> : null}
              </button>
            )
          })}</div>
        </>
      ) : (
        <>
          <p className="fcn-quiz__q">두 사건 <b>사이</b>에 있었던 일은?</p>
          <p className="fcn-between"><span>{q.a.title}<small>{yearText(q.a.year, q.a.date)}</small></span><b aria-hidden>…?…</b><span>{q.c.title}<small>{yearText(q.c.year, q.c.date)}</small></span></p>
          <div className="fcn-opts fcn-opts--col">{q.options.map(p => (
            <button key={p.id} type="button" className={picked != null ? (p.id === q.answer ? 'is-right' : p.id === picked ? 'is-wrong' : '') : ''} onClick={() => choose(p.id)}>
              {p.title}{picked != null ? <small> {yearText(p.year, p.date)}</small> : null}
            </button>
          ))}</div>
        </>
      )}
      {picked != null ? (
        <div className="fcn-quiz__res">
          <p className={correct ? 'is-right' : 'is-wrong'}>{correct ? '맞았어요!' : q.type === 'col' ? `「${q.answer}」 칸이에요` : '아쉬워요 — 연도를 보고 다시 새겨 두세요'}</p>
          <button type="button" className="fcn-tbtn is-on" onClick={nextQ}>{at + 1 < qs.length ? '다음 문제' : '결과 보기'}</button>
        </div>
      ) : null}
    </div>
  )
}

// ── 한 장 ──
function SheetView({ sheet, ctx, quiz, onQuiz, prev, next, onGo }) {
  return (
    <article className="fcn-sheet">
      <p className="fcn-k">{FC_ERA_LABELS[sheet.era]} · {sheet.kind === 'compare' ? '비교표' : '흐름'} · 기출 {sheet.exams.length}문항</p>
      <h2 className="fcn-h1"><span>{sheet.title}</span></h2>
      {sheet.sub ? <p className="fcn-sub">{sheet.sub}</p> : null}
      <p className="fcn-postit fcn-why" style={{ '--r': '-0.8deg' }}><b>왜 보나요?</b> {sheet.why}</p>
      <div className="fcn-ctrl__row fcn-modes">
        <button type="button" className={`fcn-tbtn${!quiz ? ' is-on' : ''}`} onClick={() => onQuiz(false)}>노트 보기</button>
        <button type="button" className={`fcn-tbtn${quiz ? ' is-on' : ''}`} onClick={() => onQuiz(true)}>{sheet.kind === 'compare' ? '칸 맞히기 문제' : '순서·사이 문제'}</button>
      </div>
      {quiz ? <SheetQuiz key={sheet.id} sheet={sheet} onDone={() => onQuiz(false)} />
        : sheet.kind === 'compare' ? <CompareSheet key={sheet.id} sheet={sheet} ctx={ctx} /> : <FlowSheet sheet={sheet} ctx={ctx} />}
      {!quiz ? (
        <section className="fcn-all">
          <NoteExams ids={sheet.exams} ctx={ctx} label="이 장에 이어진 기출" />
        </section>
      ) : null}
      <Sources sources={sheet.sources} />
      <nav className="fcn-pager" aria-label="다른 장으로">
        {prev ? <button type="button" className="fcn-pager__b" onClick={() => onGo(prev.id)}><small>← 이전 장</small><span>{prev.title}</span></button> : <span />}
        {next ? <button type="button" className="fcn-pager__b fcn-pager__b--next" onClick={() => onGo(next.id)}><small>다음 장 →</small><span>{next.title}</span></button> : <span />}
      </nav>
    </article>
  )
}

function LockedSheet({ sheet }) {
  return (
    <article className="fcn-sheet">
      <p className="fcn-k">{FC_ERA_LABELS[sheet.era]} · {sheet.kind === 'compare' ? '비교표' : '흐름'} · 기출 {sheet.exams.length}문항</p>
      <h2 className="fcn-h1"><span>{sheet.title}</span></h2>
      {sheet.sub ? <p className="fcn-sub">{sheet.sub}</p> : null}
      <p className="fcn-postit fcn-why" style={{ '--r': '-0.8deg' }}><b>왜 보나요?</b> {sheet.why}</p>
      <LockNotice what={`「${sheet.title}」`} desc={FLOW_ACCESS.desc} next="/history/flow" state={FLOW_ACCESS.state} />
    </article>
  )
}

function FlowCompareScreen({ exams = [], settings, state, onChange, onBack, isExamLocked, onOpenExam, onOpenSaryo, onOpenPerson }) {
  const sheet = state?.sheetId ? fcSheetById.get(state.sheetId) : null
  const examsById = useMemo(() => new Map(exams.map(exam => [exam.id, exam])), [exams])
  const ctx = { examsById, isExamLocked, onOpenExam, onOpenSaryo, onOpenPerson }
  const close = () => onChange({ sheetId: null, quiz: false })
  const order = FC_SHEETS.filter(s => (state?.filter ?? 'all') === 'all' || s.kind === state?.filter)
  const at = sheet ? order.findIndex(s => s.id === sheet.id) : -1
  const go = sheetId => { onChange({ sheetId, quiz: false }); window.scrollTo?.(0, 0) }

  useNativeBackHandler(() => {
    if (sheet && state?.quiz) onChange({ quiz: false })
    else if (sheet) close()
    else onBack?.()
  }, true)

  return (
    <div className="app-screen-d4 pb-bottom-nav fcn" data-screen="flow-compare">
      <div className="cc-d4-inner">
        <ScreenHeaderD4
          titleHighlight={sheet ? '흐름·비교 목록' : '흐름·비교'}
          settings={settings}
          onBack={sheet ? close : onBack}
          backLabel={sheet ? '흐름·비교 목록으로' : '뒤로 가기'}
        />
        {sheet?.locked ? <LockedSheet sheet={sheet} /> : sheet ? (
          <SheetView sheet={sheet} ctx={ctx} quiz={Boolean(state?.quiz)} onQuiz={quiz => onChange({ quiz })} prev={at > 0 ? order[at - 1] : null} next={at >= 0 && at < order.length - 1 ? order[at + 1] : null} onGo={go} />
        ) : (<>
          <FlowMore />
          <SheetList filter={state?.filter ?? 'all'} onFilter={filter => onChange({ filter })} onOpen={sheetId => { onChange({ sheetId, quiz: false }); window.scrollTo?.(0, 0) }} />
        </>)}
      </div>
    </div>
  )
}

export default withScreenBoundary(FlowCompareScreen, '흐름·비교')
