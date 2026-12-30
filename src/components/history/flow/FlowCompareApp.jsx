'use client'
// 홈페이지 흐름·비교 노트 — 앱의 FlowCompareScreen 을 그대로 띄우고, 화면 상태를 주소(?sheet=…)와 브라우저 뒤로 가기에 잇는다.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { setFlowData, examHref } from './flowData'
import FlowCompareScreen from './FlowCompareScreen'

const toQuery = state => {
  const q = new URLSearchParams()
  if (state.sheetId) q.set('sheet', state.sheetId)
  if (state.quiz) q.set('quiz', '1')
  if (state.filter && state.filter !== 'all') q.set('filter', state.filter)
  const s = q.toString()
  return s ? `?${s}` : location.pathname
}
const fromQuery = search => {
  const q = new URLSearchParams(search)
  return { sheetId: q.get('sheet'), quiz: q.get('quiz') === '1', filter: q.get('filter') ?? 'all' }
}
const noop = () => () => {}

export function FlowCompareApp({ payload, search = '' }) {
  setFlowData(payload)
  const [state, setState] = useState(() => fromQuery(search))
  const current = useRef(null)
  // 문제는 무작위로 뽑으므로 브라우저에서만 그린다
  const hydrated = useSyncExternalStore(noop, () => true, () => false)
  const shown = hydrated || !state.quiz ? state : { ...state, quiz: false }

  useEffect(() => {
    const onPop = () => { const next = fromQuery(location.search); current.current = next; setState(next) }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const onChange = change => {
    const prev = current.current ?? state
    const next = { ...prev, ...change }
    current.current = next
    const a = toQuery(prev), b = toQuery(next)
    if (a !== b) history.pushState(null, '', b)
    setState(next)
  }

  return (
    <div className="hmap-web hflow-web">
      <div className="cc-d4-inner hmw-crumbwrap">
        <p className="hmw-crumb"><Link href="/history">‹ 한국사 기출문제</Link></p>
      </div>
      <FlowCompareScreen
        state={shown}
        onChange={onChange}
        onBack={() => { location.href = '/history' }}
        isExamLocked={() => false}
        onOpenExam={id => { const href = examHref(id); if (href) window.open(href, '_blank', 'noopener') }}
      />
    </div>
  )
}
