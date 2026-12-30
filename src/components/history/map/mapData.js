// 홈페이지 역사 지도의 화면 데이터 — 서버(page.tsx)가 무료·구매 범위만 골라 내려 주면 HistoryMapApp 이 여기에 넣는다.
// 앱 부품은 이 모듈에서 MAP_CATALOG·mapById·ALL_TRAILS 를 읽는다(ES 모듈 live binding 이라 넣은 뒤 값이 보인다).
export const ERA_LABELS = {
  prehistory: '선사', gojoseon: '고조선·여러 나라', samguk: '삼국', nambuk: '남북국', husamguk: '후삼국',
  goryeo: '고려', joseon1: '조선 전기', joseon2: '조선 후기', gaehang: '개항기·대한 제국',
  japan: '일제 강점기', modern: '현대', local: '지역사',
}
export const ERA_ORDER = Object.keys(ERA_LABELS)
export const TRAIL_ERAS = ['고대', '고려', '조선', '근현대']

export let MAP_CATALOG = []
export let mapById = new Map()
export let ALL_TRAILS = []
export let LOCKED_PLACES = []
export let ACCESS = { granted: false, state: 'login', mapTotal: 0, mapOpen: 0, trailTotal: 0, trailOpen: 0 }
export let examHref = () => null

export function setMapData(data) {
  if (MAP_CATALOG === data.catalog) return
  MAP_CATALOG = data.catalog
  mapById = new Map(MAP_CATALOG.map(item => [item.id, item]))
  ALL_TRAILS = data.trails
  LOCKED_PLACES = data.lockedPlaces ?? []
  ACCESS = data.access
  const links = data.examLinks ?? {}
  examHref = id => links[id] ?? null
}
