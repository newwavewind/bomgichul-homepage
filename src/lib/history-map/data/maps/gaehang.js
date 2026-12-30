// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 개항기·대한 제국 사건 지도(1863~1910) — 다른 지도와 같은 꼴(spec)로 그린다(2026-12-30).
// 사건·장소 자료는 historyMap/gaehang.js 를 그대로 쓰고, 여기서는 장면 네 개(흥선 대원군 → 개항과 개화 → 동학·갑오개혁 → 대한 제국)로 나눠
// 핀(그 시기 사건이 있었던 곳)·연표(그 시기 사건)·장소 설명(사건별 항목과 기출)을 만든다.
// 사건 흐름·제도 비교표는 지도에서 뺐다(따로 전체를 아우르는 화면으로 만들 예정 — 자료 GAEHANG_EVENTS·GAEHANG_INSTITUTIONS 는 gaehang.js 에 남겨 둠).
// 기출·관련 사료·인물: 사건에 이어 둔 사료(saryo.json)에서 scripts/gen-gaehang-links.mjs 가 모아 gaehangLinks.generated.js 에 쓴다
// (손으로 적던 표를 2026-12-30 자동 생성으로 바꿈 — 사료를 고치면 그 스크립트를 다시 돌리고, 테스트가 최신인지 본다)
import { GAEHANG_ABROAD, GAEHANG_ERA, GAEHANG_EVENTS, GAEHANG_PLACES } from '../gaehang.js'
import { GAEHANG_LINKS } from './gaehangLinks.generated.js'

const E = (...ids) => ids.map(id => `한국사심화-${id}`)

// 사료에는 없지만 옛 지도 판정 묶음(plan.json)에 있던 문항 — 그 사건 쪽에 단다
const EXTRA_EXAMS = {
  boeun: ['66-Q32', '75-Q29'], // 동학(2대 교주 최시형·교조 신원 운동)을 묻는 문항
  imo: ['73-Q32'], // 조청상민수륙무역장정(임오군란 뒤)을 배경으로 묻는 문항
  // 2026-12-30 다듬기: 사료가 없어 기출이 비어 있던 사건에, 그 사건이 선지로 나온 문항을 단다(선지 글로 찾음)
  unyo: ['65-Q29', '66-Q29', '69-Q29', '70-Q28', '72-Q30', '77-Q29'],
  tianjin: ['75-Q28', '71-Q29', '79-Q31'],
  geomundo: ['65-Q29', '70-Q28', '71-Q29', '72-Q30', '73-Q35', '74-Q31', '76-Q29', '78-Q33', '79-Q28', '81-Q31'],
  bangok: ['71-Q39', '75-Q40', '79-Q38', '76-Q30', '80-Q29'],
  jaganghoe: ['78-Q39'],
  gando: ['79-Q30'],
  // 2026-12-30 2차 다듬기: 병합 조약 앞 단계(기유각서 1909·경찰권 위탁 1910)와 초대 총독 데라우치를 보기로 낸 문항
  byeonghap: ['67-Q36', '69-Q34', '78-Q33', '81-Q34'],
}
const examsOf = event => [...new Set([...(GAEHANG_LINKS[event.id]?.exams ?? []), ...E(...(EXTRA_EXAMS[event.id] ?? []))])]
// 관련 인물·사료 단추(옛 개항기 화면의 사건 시트에 있던 것)
const linksOf = event => {
  const l = GAEHANG_LINKS[event.id]
  return l && (l.people.length || l.saryo.length) ? { links: { people: l.people, saryo: l.saryo } } : {}
}
// 시험 포인트 — 기출 선지·해설에서 그 사건이 어떻게 나왔는지(사건 자료에 없는 것만 여기 적는다)
const EVENT_POINTS = {
  unyo: '시험에는 「운요호가 강화도와 영종도를 공격」(1875)이 병인양요·신미양요·갑신정변·조미 조약을 묻는 문제에 틀린 보기로 자주 나와요. 운요호 사건을 빌미로 맺은 것은 1876년 강화도 조약이라, 「운요호 사건을 빌미로 일어남」을 병인양요에 붙이면 틀려요.',
  tianjin: '시험에는 갑신정변(1884)의 결과로 「청일 간에 톈진 조약이 체결되는 계기」가 정답으로 나와요. 임오군란(1882)·을미개혁(1895) 문제에 나오면 시기가 달라 틀린 보기예요.',
  geomundo: '시험에는 「영국이 러시아를 견제한다는 구실로 거문도를 불법 점령」(1885~1887)이 흥선 대원군·병인양요·신미양요·임오군란·러일 전쟁 등을 묻는 문제에 틀린 보기로 아주 자주 나와요. 갑신정변 이듬해 일로 잡아 두면 앞뒤를 가릴 수 있어요.',
  bangok: '시험에는 「방곡령을 선포할 수 있는 근거(조건)를 명시」가 강화도 조약·조청상민수륙무역장정 문제에 틀린 보기로 나와요. 그 근거는 1883년 조일 통상 장정이에요. 「함경도·황해도에서 방곡령 선포」는 1889~1890년 개항기 일이라 일제 강점기 농민·노동 운동 문제에서는 틀려요.',
  jaganghoe: '「대한 자강회가 해산된 배경」은 1907년 고종 강제 퇴위 반대 운동이에요. 형평 운동(1923) 같은 일제 강점기 자료의 탐구 주제로 나오면 틀린 보기예요.',
  byeonghap: '병합 바로 앞 단계가 자주 나와요. 1909년 기유각서로 사법권(감옥 사무 포함)을, 1910년 6월 각서로 경찰권을 빼앗겼어요. 69회는 군대 해산(1907) 「이후」 일로 「기유각서로 사법권 박탈」을 정답으로 골랐고, 군대 해산이나 13도 창의군(1908)보다 「앞」 일을 묻는 67·78회에는 기유각서와 「데라우치가 초대 총독으로 부임」(1910.10)이 뒤의 일이라 틀린 보기예요.',
  gando: '「이범윤을 간도 관리사로 파견」은 1903년 대한 제국 정부의 일이에요. 개항 초 통리기무아문 같은 다른 기구의 정책으로 나오면 틀린 보기예요.',
}

const firstSentence = text => (text.match(/^.*?요\.(?=\s|$)/)?.[0] ?? text)
const eventsById = new Map(GAEHANG_EVENTS.map(event => [event.id, event]))
const placeById = new Map(GAEHANG_PLACES.map(place => [place.id, place]))
const abroadById = new Map(GAEHANG_ABROAD.map(place => [place.id, place]))
// 원인 → 전개 → 결과(→ 이어진 사건)를 한 글로
const whyOf = event => {
  const next = (event.leadsTo ?? []).map(id => eventsById.get(id)).filter(Boolean).map(item => `${item.title}(${item.year})`)
  return `원인 — ${event.cause} 전개 — ${event.course} 결과 — ${event.result}${next.length ? ` 이어진 일 — ${next.join(', ')}.` : ''}`
}
// 지도에 없는 곳(나라 밖·전국)은 연표 글에 곳 이름을 붙인다
const whereTag = event => {
  const out = event.places.filter(id => !placeById.has(id)).map(id => abroadById.get(id)?.name).filter(Boolean)
  return out.length ? ` (${out.join('·')})` : ''
}

// 장면 — period 는 GAEHANG_ERA.periods 의 id. pins: 그 장면에 핀을 꽂을 곳과 이름표 자리
const SCENES = [
  {
    period: 'daewongun',
    yearLabel: '1863~1875',
    title: '1863~1875 — 흥선 대원군의 개혁과 통상 수교 거부',
    caption: '1863년 어린 고종이 왕위에 오르자 아버지 흥선 대원군이 나라를 이끌었어요. 경복궁을 다시 짓고 서원을 정리해 왕실의 권위와 나라 살림을 세우려 했지요. 병인양요(1866)와 신미양요(1871)로 프랑스·미국 군함이 강화도에 쳐들어오자 전국에 척화비를 세우고 서양과의 통상 수교를 거부했어요.',
    view: { x: 420, y: 360, w: 340, h: 330 },
    pins: [
      { place: 'hanseong', dir: 'r' },
      { place: 'ganghwa', dir: 'l' },
      { place: 'pyeongyang', dir: 'r' },
      { place: 'deoksan', dir: 'r' },
    ],
    labels: [
      { text: '황해', lat: 36.9, lon: 125.4, color: '#7895a8' },
    ],
  },
  {
    period: 'gaehang',
    yearLabel: '1876~1893',
    title: '1876~1893 — 문호 개방과 개화 정책, 임오군란·갑신정변',
    caption: '운요호 사건을 구실로 일본이 강화도 조약(1876)을 강요하면서 부산·원산·인천이 차례로 열렸어요. 정부는 통리기무아문을 두고 수신사·영선사·보빙사를 보내 개화를 추진하고 미국 등 서양과도 조약을 맺었어요. 그러나 임오군란(1882)과 갑신정변(1884)을 거치며 청의 간섭이 커졌고, 열강의 다툼 속에 영국이 거문도를 차지하기도 했어요.',
    view: { x: 440, y: 360, w: 450, h: 560 },
    pins: [
      { place: 'hanseong', dir: 'r' },
      { place: 'ganghwa', dir: 'tl' },
      { place: 'jemulpo', dir: 'bl' },
      { place: 'wonsan', dir: 'r' },
      { place: 'boeun', dir: 'r' },
      { place: 'busan', dir: 'r' },
      { place: 'geomundo', dir: 'r' },
    ],
    labels: [
      { text: '황해', lat: 36.3, lon: 125.4, color: '#7895a8' },
      { text: '동해', lat: 38.2, lon: 129.8, color: '#7895a8' },
    ],
  },
  {
    period: 'donghak',
    yearLabel: '1894~1896',
    title: '1894~1896 — 동학 농민 운동과 갑오·을미개혁',
    caption: '1894년 고부에서 시작된 동학 농민 운동은 황토현 승리와 전주성 점령, 전주 화약으로 이어졌어요. 청과 일본이 군대를 보내 청일 전쟁이 일어났고, 경복궁을 점령한 일본의 간섭 속에 갑오개혁이 추진됐어요. 다시 일어난 농민군은 공주 우금치에서 크게 졌어요. 을미사변 뒤 고종은 러시아 공사관으로 거처를 옮겼어요(아관 파천).',
    view: { x: 470, y: 500, w: 300, h: 290 },
    pins: [
      { place: 'hanseong', dir: 'r' },
      { place: 'ugeumchi', dir: 'r' },
      { place: 'jeonju', dir: 'r' },
      { places: ['gobu', 'baeksan'], name: '고부·백산', dir: 'l', lat: 35.71, lon: 126.81 },
    ],
    labels: [
      { text: '황해', lat: 36.1, lon: 125.9, color: '#7895a8' },
    ],
  },
  {
    period: 'empire',
    yearLabel: '1897~1910',
    title: '1897~1910 — 대한 제국과 국권 침탈, 국권 수호 운동',
    caption: '1897년 고종은 경운궁으로 돌아와 대한 제국을 선포하고 광무개혁을 폈어요. 러일 전쟁(1904)을 일으킨 일본은 한일 의정서·을사늑약(1905)·한일 신협약(1907)으로 차례로 주권을 빼앗았어요. 국채 보상 운동과 애국 계몽 운동, 의병이 맞섰지만 1910년 한국 병합 조약으로 나라를 잃었어요.',
    view: { x: 380, y: 40, w: 620, h: 790 },
    pins: [
      { place: 'hanseong', dir: 'r' },
      { place: 'jemulpo', dir: 'l' },
      { place: 'pyeongyang', dir: 'l' },
      { place: 'yongampo', dir: 'r' },
      { place: 'gando', dir: 'l' },
      { place: 'daegu', dir: 'l' },
      { place: 'busan', dir: 'r' },
      { place: 'ulleungdo', dir: 't' },
      { place: 'dokdo', dir: 'bl' },
    ],
    labels: [
      { text: '청', lat: 42.3, lon: 125.2, color: '#78716c' },
      { text: '러시아', lat: 42.6, lon: 131.1, color: '#78716c' },
      { text: '동해', lat: 39.0, lon: 130.6, color: '#7895a8' },
      { text: '황해', lat: 36.4, lon: 124.9, color: '#7895a8' },
    ],
  },
]

const periodOf = id => GAEHANG_ERA.periods.find(item => item.id === id)
const inPeriod = (event, period) => event.year >= period.range[0] && event.year <= period.range[1]

const PLACES = {}
const SLICES = SCENES.map(scene => {
  const period = periodOf(scene.period)
  const events = GAEHANG_EVENTS.filter(event => inPeriod(event, period)).sort((a, b) => a.year - b.year)
  // 장소 설명 — 이 장면에서 그곳에 있었던 사건마다 한 항목
  for (const place of GAEHANG_PLACES) {
    const here = events.filter(event => event.places.includes(place.id))
    if (!here.length) continue
    PLACES[`${scene.period}-${place.id}`] = {
      name: place.name,
      hanja: place.hanja,
      note: place.note,
      items: here.map(event => ({ year: event.year, text: `${event.title} — ${firstSentence(event.course)}`, why: whyOf(event), ...(EVENT_POINTS[event.id] ? { point: EVENT_POINTS[event.id] } : {}), exams: examsOf(event), ...linksOf(event) })),
    }
  }
  const pins = scene.pins.map(pin => {
    const ids = pin.places ?? [pin.place]
    const first = placeById.get(ids[0])
    return {
      id: `${scene.period}-${ids.join('-')}`,
      name: pin.name ?? first.name,
      ...(ids.length > 1 ? { places: ids.map(id => `${scene.period}-${id}`) } : { place: `${scene.period}-${ids[0]}` }),
      lat: pin.lat ?? first.lat,
      lon: pin.lon ?? first.lon,
      dir: pin.dir,
      dist: pin.dist ?? 22,
    }
  })
  // 지도 밖(나라 밖)·전국에서 있었던 일은 장면 글에 곳의 설명을 옮겨 둔다
  const outside = [...new Set(events.flatMap(event => event.places.filter(id => abroadById.has(id))))]
    .map(id => abroadById.get(id))
    .map(place => `${place.name} — ${place.id === 'nationwide' ? events.filter(event => event.places.includes('nationwide')).map(event => `${event.title}(${event.year})`).join(', ') : place.note}`)
  return {
    id: scene.period,
    year: period.range[0],
    yearLabel: scene.yearLabel,
    short: period.label,
    title: scene.title,
    caption: scene.caption,
    ...(outside.length ? { note: `지도 밖·여러 곳에서 있었던 일: ${outside.join(' / ')}` } : {}),
    view: scene.view,
    pins,
    labels: scene.labels,
    timeline: events.map(event => {
      const exams = examsOf(event)
      return { year: event.year, text: `${event.title}${whereTag(event)} — ${firstSentence(event.result)}`, why: whyOf(event), ...(EVENT_POINTS[event.id] ? { examPoint: EVENT_POINTS[event.id] } : {}), ...(exams.length ? { exams } : {}) }
    }),
  }
})

export const GAEHANG_MAP = {
  id: 'gaehang',
  title: '개항기·대한 제국 사건 지도',
  base: 'korea',
  view: SCENES[0].view,
  polities: {},
  anchors: {},
  places: PLACES,
  slices: SLICES,
  // 사전 원문 대조 전 — 사건마다 이어 둔 사료의 원문 출처를 근거로 둔다
  sources: [
    { claim: "1865 경복궁 중건 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 2년(1865) 4월 2일 기사", url: "https://zh.wikisource.org/wiki/朝鮮王朝實錄/高宗實錄/二年", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1866 병인양요 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 권3, 고종 3년(1866) 10월 5일 기사", url: "https://sillok.history.go.kr/id/kza_10310005_002", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1866 제너럴셔먼호 사건 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 권3, 고종 3년(1866) 7월 27일 기사 — 평안 감사 박규수의 장계", url: "https://sillok.history.go.kr/id/kza_10307027_001", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1871 신미양요 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 8년(1871) 4월 28일 진무사 정기원의 보고", url: "https://sillok.history.go.kr/id/kza_10804028_002", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1871 척화비 건립 — 이 사건에 이어 둔 사료의 원문", label: "척화비 비문(1871)", url: "https://encykorea.aks.ac.kr/Article/E0055752", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1871 서원 철폐 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 8년(1871) 3월 20일", url: "https://sillok.history.go.kr/id/kza_10803020_004", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1865 만동묘 철폐, 1871 사액 서원 훼철 — 47곳만 남김(두 해를 나눠 적음)", label: "한국민족문화대백과사전 「서원훼철령」·「만동묘」", url: "https://encykorea.aks.ac.kr/Article/E0076385", verdict: 'fix', verdictLabel: '고침' },
    { claim: "1876 강화도 조약(조일 수호 조규) — 이 사건에 이어 둔 사료의 원문", label: "「조일 수호 조규」 제1관·제10관(1876)", url: "https://zh.wikisource.org/wiki/%E6%B1%9F%E8%8F%AF%E5%B3%B6%E6%A2%9D%E7%B4%84", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1876 1차 수신사 파견 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 권13, 고종 13년(1876) 6월 1일", url: "https://sillok.history.go.kr/id/kza_11306001_001", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1880 『조선책략』 유입과 영남 만인소 — 이 사건에 이어 둔 사료의 원문", label: "황준헌, 『조선책략(사의조선책략)』", url: "https://zh.wikisource.org/wiki/%E6%9C%9D%E9%AE%AE%E7%AD%96%E7%95%A5", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1882 조미 수호 통상 조약 — 이 사건에 이어 둔 사료의 원문", label: "「조미 수호 통상 조약」 제1관·제5관(1882)", url: "https://zh.wikisource.org/wiki/%E6%9C%9D%E7%BE%8E%E4%BF%AE%E5%A5%BD%E9%80%9A%E5%95%86%E6%A2%9D%E7%B4%84", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1882 임오군란 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 19년(1882) 6월 10일 기사", url: "https://zh.wikisource.org/wiki/朝鮮王朝實錄/高宗實錄/十九年", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1883 보빙사 파견 — 이 사건에 이어 둔 사료의 원문", label: "유길준, 『서유견문』 서(序)", url: "https://ko.wikisource.org/wiki/%EC%84%9C%EC%9C%A0%EA%B2%AC%EB%AC%B8/%EC%84%9C", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1885 톈진 조약 — 이 사건에 이어 둔 사료의 원문", label: "「중일 천진회의전조(톈진 조약)」(1885)", url: "https://zh.wikisource.org/wiki/%E4%B8%AD%E6%97%A5%E6%9C%9D%E9%AE%AE%E6%92%A4%E5%85%B5%E6%A2%9D%E7%B4%84", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1886 육영공원 설립 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 23년(1886) 6월 17일·8월 1일 기사(육영공원 설학 절목)", url: "https://zh.wikisource.org/wiki/朝鮮王朝實錄/高宗實錄/二十三年", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1893 교조 신원 운동과 보은 집회 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 30년(1893) 3월 30일 기사 — 양호 선무사 어윤중의 장계", url: "https://zh.wikisource.org/wiki/%E6%9C%9D%E9%AE%AE%E7%8E%8B%E6%9C%9D%E5%AF%A6%E9%8C%84/%E9%AB%98%E5%AE%97%E5%AF%A6%E9%8C%84/%E4%B8%89%E5%8D%81%E5%B9%B4", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1894 갑오개혁 — 이 사건에 이어 둔 사료의 원문", label: "『관보』 1894년(갑오) 6월 28일 군국기무처 의안", url: "https://ko.wikisource.org/wiki/%EA%B4%80%EB%B3%B4_(%EC%A1%B0%EC%84%A0)/1894%EB%85%84/6%EC%9B%94/28%EC%9D%BC/%EC%9D%98%EC%95%88", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1895 을미사변과 을미개혁 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 32년(1895) 11월 15일", url: "https://ko.wikisource.org/wiki/%EC%A1%B0%EC%84%A0%EC%99%95%EC%A1%B0%EC%8B%A4%EB%A1%9D/%EA%B3%A0%EC%A2%85%EC%88%9C%EC%B2%9C%EC%9C%B5%EC%9A%B4%EC%A1%B0%EA%B7%B9%EB%8F%88%EB%A5%9C%EC%A0%95%EC%84%B1%EA%B4%91%EC%9D%98%EB%AA%85%EA%B3%B5%EB%8C%80%EB%8D%95%EC%9A%94%EC%A4%80%EC%88%9C%ED%9C%98%EC%9A%B0%EB%AA%A8%ED%83%95%EA%B2%BD%EC%9D%91%EB%AA%85%EC%9E%85%EA%B8%B0%EC%A7%80%ED%99%94%EC%8B%A0%EC%97%B4%EC%99%B8%ED%9B%88%ED%99%8D%EC%97%85%EA%B3%84%EA%B8%B0%EC%84%A0%EB%A0%A5%EA%B1%B4%ED%96%89%EA%B3%A4%EC%A0%95%EC%98%81%EC%9D%98%ED%99%8D%ED%9C%B4%EC%88%98%EA%B0%95%EB%AC%B8%ED%97%8C%EB%AC%B4%EC%9E%A5%EC%9D%B8%EC%9D%B5%EC%A0%95%ED%9A%A8%ED%83%9C%ED%99%A9%EC%A0%9C%EC%8B%A4%EB%A1%9D/32%EB%85%84", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1896 을미의병 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 33년(1896) 2월 18일, 내부대신 훈시", url: "https://sillok.history.go.kr/id/kza_13302018_002", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1896 아관 파천 — 이 사건에 이어 둔 사료의 원문", label: "『고종실록』 고종 33년(1896) 2월 11일 기사", url: "https://zh.wikisource.org/wiki/%E6%9C%9D%E9%AE%AE%E7%8E%8B%E6%9C%9D%E5%AF%A6%E9%8C%84/%E9%AB%98%E5%AE%97%E5%AF%A6%E9%8C%84/%E4%B8%89%E5%8D%81%E4%B8%89%E5%B9%B4", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1896 『독립신문』과 독립 협회 — 이 사건에 이어 둔 사료의 원문", label: "『독립신문』 창간호(1896년 4월 7일) 논설", url: "https://ko.wikisource.org/wiki/%EB%8F%85%EB%A6%BD%EC%8B%A0%EB%AC%B8/1896%EB%85%84/4%EC%9B%94/7%EC%9D%BC", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1897 대한 제국 선포와 광무개혁 — 이 사건에 이어 둔 사료의 원문", label: "「대한국 국제」 제1조·제5조(1899년 8월 17일)", url: "https://ko.wikisource.org/wiki/%EB%8C%80%ED%95%9C%EA%B5%AD%20%EA%B5%AD%EC%A0%9C", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1900 대한 제국 칙령 제41호 — 이 사건에 이어 둔 사료의 원문", label: "대한 제국 칙령 제41호(광무 4년, 1900년 10월 25일) 제1·2조", url: "https://ko.wikisource.org/wiki/%EA%B4%91%EB%AC%B4_4%EB%85%84_%EC%B9%99%EB%A0%B9_%EC%A0%9C41%ED%98%B8", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1904 한일 의정서와 제1차 한일 협약 — 이 사건에 이어 둔 사료의 원문", label: "「日韓議定書」 제3조·제4조(1904년 2월 23일)", url: "https://ja.wikisource.org/wiki/%E6%97%A5%E9%9F%93%E8%AD%B0%E5%AE%9A%E6%9B%B8", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1904 『대한매일신보』 창간 — 이 사건에 이어 둔 사료의 원문", label: "『대한매일신보』 1904년 8월 4일자(제16호) 본사 고백·사고", url: "https://ko.wikisource.org/wiki/%EB%8C%80%ED%95%9C%EB%A7%A4%EC%9D%BC%EC%8B%A0%EB%B3%B4/1904%EB%85%84/8%EC%9B%94/4%EC%9D%BC", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1905 을사늑약(제2차 한일 협약) — 이 사건에 이어 둔 사료의 원문", label: "「한일 협약(제2차 한일 협약)」 일본어 본 제1조·제3조(1905)", url: "https://ja.wikisource.org/wiki/%E7%AC%AC%E4%BA%8C%E6%AC%A1%E6%97%A5%E9%9F%93%E5%8D%94%E7%B4%84", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1907 헤이그 특사 — 이 사건에 이어 둔 사료의 원문", label: "『순종실록』 순종 즉위년(1907) 7월 20일 조칙", url: "https://zh.wikisource.org/wiki/朝鮮王朝實錄/純宗實錄/卽位年", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1907 한일 신협약과 군대 해산 · 정미의병 — 이 사건에 이어 둔 사료의 원문", label: "「한일 신협약」 제1·2·5조, 『대한제국 관보』 1907년 7월 25일 호외", url: "https://ko.wikisource.org/wiki/%ED%95%9C%EC%9D%BC%EC%8B%A0%ED%98%91%EC%95%BD", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1909 간도 협약 — 이 사건에 이어 둔 사료의 원문", label: "「도문강중한계무조관(圖們江中韓界務條款)」(간도 협약) 제1·3관, 1909", url: "https://zh.wikisource.org/wiki/%E5%9C%96%E5%80%91%E6%B1%9F%E4%B8%AD%E9%9F%93%E7%95%8C%E5%8B%99%E6%A2%9D%E6%AC%BE", verdict: 'split', verdictLabel: '사전 대조 전' },
    { claim: "1910 한국 병합 조약 — 이 사건에 이어 둔 사료의 원문", label: "「한일 병합 조약」 제1·2조(1910년 8월 22일)", url: "https://ko.wikisource.org/wiki/%ED%95%9C%EC%9D%BC%EB%B3%91%ED%95%A9%EC%A1%B0%EC%95%BD", verdict: 'split', verdictLabel: '사전 대조 전' },
  ],
}
