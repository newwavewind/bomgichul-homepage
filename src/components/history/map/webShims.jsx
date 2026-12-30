'use client'
// 앱 부품이 쓰던 앱 전용 도구를 홈페이지에서 대신하는 것들(머리말·뒤로 가기·오류 막이·사진 주소)과 PC Pro 안내
import { Component } from 'react'
import Link from 'next/link'
import { ACCESS } from './mapData'

const R2 = 'https://pub-018addf460ef45fcad17018a675217b0.r2.dev/history-assets'
export const useImageSrc = p => (typeof p === 'string' && (p.startsWith('/exam/history/') || p.startsWith('/saryo/')) ? R2 + p : p)

// 앱의 안드로이드 뒤로 가기 — 웹에서는 브라우저 뒤로 가기를 쓰므로 하지 않는다
export function useNativeBackHandler() {}

export default function ScreenHeaderD4({ titleHighlight, onBack, backLabel = '뒤로 가기' }) {
  return (
    <header className="hmw-head">
      {onBack ? (
        <button type="button" className="hmw-head__back sh-d4-title-back" onClick={onBack} aria-label={backLabel}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
        </button>
      ) : null}
      <h1 className="hmw-head__t">{titleHighlight}</h1>
    </header>
  )
}

class Boundary extends Component {
  constructor(props) { super(props); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <p className="hmw-error" role="alert">화면을 그리다 문제가 생겼어요. 새로 고침해 주세요.</p>
    return this.props.children
  }
}
export function withScreenBoundary(Screen) {
  return function Bounded(props) { return <Boundary><Screen {...props} /></Boundary> }
}

const connectHref = '/pc-pro/history?subject=history-history#history-pc-plan'
export const APP_STORE = 'https://apps.apple.com/kr/app/id6833074462'
export const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.sanghyun.history'

export function StoreButtons() {
  return (
    <div className="hmw-lock__btns">
      <a className="hmw-btn hmw-btn--pri" href={APP_STORE} target="_blank" rel="noopener">App Store에서 받기</a>
      <a className="hmw-btn hmw-btn--pri" href={PLAY_STORE} target="_blank" rel="noopener">Google Play에서 받기</a>
    </div>
  )
}
export function ConnectLine({ next = '/history/map', state = ACCESS.state }) {
  if (state === 'granted') return null
  return (
    <p className="hmw-lock__sub">
      앱을 이미 구매했다면{' '}
      {state === 'login'
        ? <><Link href={`/login?next=${encodeURIComponent(next)}`}>로그인</Link>하고 </>
        : null}
      <Link href={connectHref}>PC Pro로 연결</Link>하면 이 홈페이지에서도 모두 열려요.
    </p>
  )
}

// 잠긴 지도·장소·인물을 열었을 때
export function LockNotice({ what, desc, next, state }) {
  return (
    <section className="hmw-lock htm-card">
      <p className="htm-card__k">PRO</p>
      <h3 className="htm-card__t">{what}는 PRO에서 열려요</h3>
      <p className="htm-card__d">{desc ?? <>사료한국사 앱 PRO에서 지도 {ACCESS.mapTotal}장, 인물 발자취 {ACCESS.trailTotal}명, 장소 사전과 지도 문제를 모두 볼 수 있어요. 홈페이지에서는 지도 {ACCESS.mapOpen}장과 인물 {ACCESS.trailOpen}명이 무료로 열려 있어요.</>}</p>
      <StoreButtons />
      <ConnectLine next={next} state={state} />
    </section>
  )
}

// 목록 위 띠 — 무료 범위 안내
export function LockedMore() {
  if (ACCESS.granted) return null
  return (
    <div className="hmw-more">
      <p><b>지도 {ACCESS.mapTotal}장·인물 발자취 {ACCESS.trailTotal}명</b>이 모두 실려 있어요. 이 가운데 지도 {ACCESS.mapOpen}장·인물 {ACCESS.trailOpen}명은 무료로 바로 열리고, <b>PRO</b> 표시가 붙은 것은 사료한국사 앱 PRO에서 열려요.</p>
      <StoreButtons />
      <ConnectLine />
    </div>
  )
}
