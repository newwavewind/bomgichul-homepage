'use client'
// 홈페이지 역사 지도 — 앱의 HistoryMapScreen 을 그대로 띄우고, 화면 상태를 주소(?map=…)와 브라우저 뒤로 가기에 잇는다.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { setMapData, examHref } from './mapData'
import HistoryMapScreen from './HistoryMapScreen'

const KEYS = ['mapId', 'tab', 'quiz', 'hunt', 'trails', 'trailId', 'placeKey']
const toQuery = state => {
  const q = new URLSearchParams()
  if (state.mapId) q.set('map', state.mapId)
  if (state.tab && state.tab !== 'maps') q.set('tab', state.tab)
  if (state.quiz) q.set('quiz', state.quiz)
  if (state.hunt) q.set('hunt', '1')
  if (state.trails) q.set('trails', state.trailId || '1')
  if (state.placeKey) q.set('place', state.placeKey)
  const s = q.toString()
  return s ? `?${s}` : location.pathname
}
export const fromQuery = search => {
  const q = new URLSearchParams(search)
  const trails = q.get('trails')
  return {
    mapId: q.get('map'), tab: q.get('tab') ?? 'maps', quiz: q.get('quiz'), hunt: q.get('hunt') === '1',
    trails: Boolean(trails), trailId: trails && trails !== '1' ? trails : null, placeKey: q.get('place'),
  }
}
const sameScreen = (a, b) => KEYS.every(k => (a[k] ?? null) === (b[k] ?? null))
const noop = () => () => {}
const openNew = href => { if (href) window.open(href, '_blank', 'noopener') }

export function HistoryMapApp({ payload, search = '' }) {
  setMapData(payload) // 부품이 그리기 전에(같은 렌더 안에서) 넣는다
  const [state, setState] = useState(() => fromQuery(search)) // 서버가 준 주소로 첫 화면을 맞춘다
  const current = useRef(null)
  // 지도 문제·장소 찾기는 문제를 무작위로 뽑으므로 서버에서 그리지 않고 브라우저에서만 그린다(그림이 어긋나지 않게)
  const hydrated = useSyncExternalStore(noop, () => true, () => false)
  const shown = hydrated || !(state.quiz || state.hunt) ? state : { ...state, quiz: null, hunt: false }

  useEffect(() => {
    const onPop = () => {
      const next = { ...(current.current ?? {}), ...fromQuery(location.search), placeId: null }
      current.current = next
      setState(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // 주소 바꾸기는 그리기 밖에서(Next 라우터가 history 를 지켜보므로 setState 안에서 하면 경고가 난다)
  const onChange = change => {
    const prev = current.current ?? state
    const next = { ...prev, ...change }
    current.current = next
    if (!sameScreen(prev, next)) history.pushState(null, '', toQuery(next))
    setState(next)
  }

  return (
    <div className="hmap-web">
      <div className="cc-d4-inner hmw-crumbwrap">
        <p className="hmw-crumb"><Link href="/history">‹ 한국사 기출문제</Link></p>
      </div>
      <HistoryMapScreen
        state={shown}
        onChange={onChange}
        onBack={() => { location.href = '/history' }}
        isExamLocked={() => false}
        onOpenExam={id => openNew(examHref(id))}
        onOpenPerson={id => openNew(`/history/library?view=people&id=${encodeURIComponent(id)}`)}
        onOpenSaryo={id => openNew(`/history/library?view=sources&id=${encodeURIComponent(id)}`)}
      />
    </div>
  )
}
