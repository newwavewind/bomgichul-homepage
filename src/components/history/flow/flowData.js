// 홈페이지 흐름·비교 노트의 화면 데이터 — 서버(page.tsx)가 무료·구매 범위를 갈라 내려 주면 FlowCompareApp 이 여기에 넣는다.
// 앱 화면(FlowCompareScreen)은 이 모듈에서 FC_SHEETS 등을 읽는다(ES 모듈 live binding).
export let FC_ERA_LABELS = {}
export let FC_ERA_ORDER = []
export let FC_SHEETS = []
export let fcSheetById = new Map()
export let FC_EXAM_TOTAL = 0
export let FLOW_ACCESS = { granted: false, state: 'login', total: 0, open: 0, desc: '' }
export let examHref = () => null

export function setFlowData(data) {
  if (FC_SHEETS === data.sheets) return
  FC_ERA_LABELS = data.eraLabels
  FC_ERA_ORDER = data.eraOrder
  FC_SHEETS = data.sheets
  fcSheetById = new Map(FC_SHEETS.map(s => [s.id, s]))
  FC_EXAM_TOTAL = data.examTotal
  FLOW_ACCESS = {
    ...data.access,
    desc: `사료한국사 앱 PRO에서 흐름·비교 노트 ${data.access.total}장(비교표·사건 흐름)과 칸 맞히기·순서 문제를 모두 볼 수 있어요. 홈페이지에서는 ${data.access.open}장이 무료로 열려 있어요.`,
  }
  const links = data.examLinks ?? {}
  examHref = id => links[id] ?? null
}
