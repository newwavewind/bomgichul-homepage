'use client'
// 흐름·비교 목록 위 띠 — 무료 범위와 앱 PRO 안내
import { StoreButtons, ConnectLine } from '../map/webShims'
import { FLOW_ACCESS } from './flowData'

export default function FlowMore() {
  if (FLOW_ACCESS.granted) return null
  return (
    <div className="hmw-more">
      <p><b>흐름·비교 노트 {FLOW_ACCESS.total}장</b>이 모두 실려 있어요. 이 가운데 {FLOW_ACCESS.open}장은 무료로 바로 열리고, <b>PRO</b> 표시가 붙은 장은 사료한국사 앱 PRO에서 열려요.</p>
      <StoreButtons />
      <ConnectLine next="/history/flow" state={FLOW_ACCESS.state} />
    </div>
  )
}
