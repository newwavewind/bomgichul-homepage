// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 역사 지도 — 고려 영토 변화(견본). 해안선은 실측(Natural Earth), 나라 사이 선만 기준점을 이어 그린다.
// 영역(area)은 바다까지 넉넉히 그리고 화면에서 땅 모양으로 잘라 낸다 → 해안선이 실측 그대로 남는다.
// 점은 [위도, 경도]. 기준점(anchors)마다 근거 주소를 단다. sure: false 인 선·영역은 점선·빗금(추정·학설 갈림).

export const GORYEO_POLITIES = {
  goryeo: { name: '고려', color: '#c2410c' },
  khitan: { name: '거란(요)', color: '#64748b' },
  jurchen: { name: '여진', color: '#a16207' },
  yuan: { name: '원 직할', color: '#475569' },
  disputed: { name: '위치 학설 갈림', color: '#7c3aed' },
}

// 시험에 나오는 기준점(지금 지명으로 자리를 잡는다)
export const GORYEO_ANCHORS = {
  uiju: { name: '의주(압록강 어귀)', lat: 40.20, lon: 124.53 },
  gwaksan: { name: '곽주(곽산)', lat: 39.68, lon: 125.08 },
  guju: { name: '귀주(구성)', lat: 39.98, lon: 125.25 },
  cheongcheon: { name: '청천강', lat: 39.62, lon: 125.62 },
  doryeonpo: { name: '도련포(정평)', lat: 39.79, lon: 127.48 },
  yeongheung: { name: '화주(영흥)', lat: 39.55, lon: 127.25 },
  hamju: { name: '함주(함흥)', lat: 39.92, lon: 127.54 },
  gilju: { name: '길주', lat: 40.96, lon: 129.33 },
  bukcheong: { name: '북청', lat: 40.04, lon: 128.33 },
  jabiryeong: { name: '자비령', lat: 38.58, lon: 125.95 },
  cheollyeong: { name: '철령', lat: 38.96, lon: 127.30 },
  seogyeong: { name: '서경(평양)', lat: 39.02, lon: 125.75 },
  gaegyeong: { name: '개경', lat: 37.97, lon: 126.55 },
  tamna: { name: '탐라(제주)', lat: 33.40, lon: 126.55 },
}

// 천리장성 — 압록강 어귀에서 도련포까지(중간 점은 지나는 지역을 잇는 대략선)
const CHEOLLI = [[40.12, 124.40], [40.25, 124.75], [40.30, 125.25], [40.12, 125.75], [39.95, 126.25], [39.80, 126.70], [39.72, 127.05], [39.79, 127.48]]
// 압록강 하류(강동 6주 북쪽 끝)에서 바다 쪽으로 닫는 서쪽 모서리
const WEST_SEA = [[39.6, 123.6], [40.12, 124.40]]
const EAST_SEA_FROM_DORYEONPO = [[39.79, 127.48], [39.85, 128.6]]
const FAR_SOUTH = [[38.2, 131.5], [32.4, 131.5], [32.4, 123.0], [39.6, 123.0]]

const goryeoAfter1044 = [...WEST_SEA, ...CHEOLLI.slice(1), ...EAST_SEA_FROM_DORYEONPO, ...FAR_SOUTH]
const northOfWall = [[40.12, 124.40], ...CHEOLLI.slice(1), [39.85, 128.6], [43.8, 131.8], [43.8, 125.6], [41.3, 125.6]]
const khitanLand = [[39.6, 121.0], [39.6, 123.6], [40.12, 124.40], [41.3, 125.6], [43.8, 125.6], [43.8, 118.0], [38.4, 118.0]]

// 원 간섭기 — 자비령·철령을 잇는 선 북쪽이 원 직할
const JABI_CHEOL = [[38.45, 124.4], [38.58, 125.95], [38.75, 126.55], [38.96, 127.30], [38.88, 128.2]]
const goryeo1280 = [...JABI_CHEOL, [38.2, 131.5], [32.4, 131.5], [32.4, 123.0], [38.45, 123.0]]
const dongnyeongbu = [[38.45, 124.4], [38.58, 125.95], [38.75, 126.55], [38.96, 127.30], [39.4, 127.0], [39.72, 127.05], [39.80, 126.70], [39.95, 126.25], [40.12, 125.75], [40.30, 125.25], [40.25, 124.75], [40.12, 124.40], [39.6, 123.6], [38.45, 123.0]]
const ssangseong = [[38.96, 127.30], [38.88, 128.2], [39.85, 128.6], [39.79, 127.48], [39.72, 127.05], [39.4, 127.0]]
const tamnaArea = [[33.65, 126.05], [33.65, 127.05], [33.1, 127.05], [33.1, 126.05]]

// 공민왕 수복 뒤 — 동북면이 함주를 지나 북청 부근까지(북쪽 끝은 추정)
const NORTHEAST_1356 = [[39.72, 127.05], [40.08, 127.45], [40.15, 127.95], [40.05, 128.6]]
const goryeoAfter1356 = [...WEST_SEA, ...CHEOLLI.slice(1, 7), ...NORTHEAST_1356, [39.9, 129.4], ...FAR_SOUTH]
const recovered1356 = [[38.96, 127.30], [38.88, 128.2], [39.9, 129.4], [40.05, 128.6], [40.15, 127.95], [40.08, 127.45], [39.72, 127.05], [39.4, 127.0]]

const ninefort = [[39.79, 127.48], [40.25, 127.35], [40.75, 128.1], [41.15, 128.85], [41.2, 129.4], [40.95, 129.9], [39.85, 128.6]]

export const GORYEO_SLICES = [
  {
    id: '1044', year: 1044, short: '천리장성', title: '천리장성 완성',
    caption: '서희가 거란 소손녕과 담판해(993) 압록강 동쪽 땅을 인정받았고, 이듬해부터 흥화·용주·통주·철주·구주·곽주의 강동 6주를 쌓았어요. 거란·여진을 막으려 압록강 어귀에서 동해안 도련포(정평)까지 천리장성을 쌓았어요(1033~1044).',
    note: '천리장성 완성 연도와 동쪽 끝은 사전 항목끼리도 조금 달라요(정종 항목: 1044년·도련포 / 천리장성 항목: 1041년·영흥 부근). 시험은 1044년·도련포로 내요. 성벽 선은 지나는 지역을 이은 대략선이에요.',
    areas: [
      { polity: 'goryeo', ring: goryeoAfter1044, sure: true },
      { polity: 'khitan', ring: khitanLand, sure: true, soft: true },
      { polity: 'jurchen', ring: northOfWall, sure: true, soft: true },
    ],
    lines: [{ name: '천리장성', points: CHEOLLI, kind: 'wall', sure: true }],
    labels: [
      { text: '고려', lat: 36.6, lon: 127.6, polity: 'goryeo', big: true },
      { text: '거란(요)', lat: 41.35, lon: 124.9, polity: 'khitan' },
      { text: '여진', lat: 41.6, lon: 128.4, polity: 'jurchen' },
      { text: '강동 6주', lat: 39.85, lon: 124.95, polity: 'goryeo', small: true },
      { text: '천리장성', lat: 40.42, lon: 126.15, small: true, line: true },
    ],
    points: ['uiju', 'doryeonpo', 'gaegyeong', 'seogyeong'],
  },
  {
    id: '1107', year: 1107, short: '동북 9성', title: '윤관의 동북 9성',
    caption: '윤관이 별무반을 이끌고 여진을 몰아낸 뒤 동북쪽에 9성을 쌓았어요(1107~1108). 여진의 간청과 지키기 어려움 때문에 1109년에 돌려주었어요.',
    note: '9성의 위치는 함흥평야설·길주설·두만강 이북설로 갈려요. 사전은 길주설을 유력하게 보아, 함흥평야~길주를 빗금으로 보였어요.',
    areas: [
      { polity: 'goryeo', ring: goryeoAfter1044, sure: true },
      { polity: 'khitan', ring: khitanLand, sure: true, soft: true },
      { polity: 'jurchen', ring: northOfWall, sure: true, soft: true },
      { polity: 'disputed', ring: ninefort, sure: false, note: '동북 9성 — 함흥평야설·길주설(유력)·두만강 이북설' },
    ],
    lines: [{ name: '천리장성', points: CHEOLLI, kind: 'wall', sure: true }],
    labels: [
      { text: '고려', lat: 36.6, lon: 127.6, polity: 'goryeo', big: true },
      { text: '여진', lat: 41.25, lon: 127.4, polity: 'jurchen' },
      { text: '동북 9성(학설 갈림)', lat: 40.35, lon: 128.55, polity: 'disputed', small: true },
    ],
    points: ['hamju', 'gilju', 'gaegyeong'],
  },
  {
    id: '1280', year: 1280, short: '원 간섭기', title: '원 간섭기 — 동녕부·쌍성총관부·탐라총관부',
    caption: '원은 화주(영흥)에 쌍성총관부(1258)를 두어 그 북쪽을, 서경에 동녕부(1270)를 두어 자비령 이북을 직접 다스렸어요. 삼별초를 누른 뒤에는 제주에 탐라총관부(1273)를 두었어요. 동녕부는 1290년, 탐라는 1294년에 돌려받았어요.',
    note: '쌍성총관부 범위를 사전은 「화주 이북」, 교과서는 「철령 이북」으로 써요. 철령은 회양과 안변 사이 고개, 자비령은 황주·봉산·서흥 사이 고개예요.',
    areas: [
      { polity: 'goryeo', ring: goryeo1280, sure: true },
      { polity: 'yuan', ring: dongnyeongbu, sure: true, name: '동녕부' },
      { polity: 'yuan', ring: ssangseong, sure: true, name: '쌍성총관부' },
      { polity: 'yuan', ring: tamnaArea, sure: true, name: '탐라총관부' },
      { polity: 'jurchen', ring: northOfWall, sure: true, soft: true },
      { polity: 'khitan', ring: khitanLand, sure: true, soft: true, name: '원' },
    ],
    lines: [{ name: '자비령–철령', points: JABI_CHEOL.slice(1, 4), kind: 'pass', sure: true }],
    labels: [
      { text: '고려', lat: 36.6, lon: 127.6, polity: 'goryeo', big: true },
      { text: '동녕부', lat: 39.45, lon: 125.6, polity: 'yuan' },
      { text: '쌍성총관부', lat: 39.95, lon: 128.25, polity: 'yuan', small: true },
      { text: '탐라총관부', lat: 32.95, lon: 126.55, polity: 'yuan', small: true },
      { text: '원', lat: 41.35, lon: 124.6, polity: 'khitan' },
    ],
    points: ['jabiryeong', 'cheollyeong', 'yeongheung', 'seogyeong', 'gaegyeong'],
  },
  {
    id: '1356', year: 1356, short: '쌍성총관부 수복', title: '공민왕의 쌍성총관부 수복',
    caption: '공민왕은 반원 개혁을 펴며 유인우를 보내 쌍성총관부를 무너뜨리고(이자춘이 안에서 호응) 철령 이북 땅을 되찾았어요(1356). 같은 해 압록강 서쪽의 원 역참도 공격했어요.',
    note: '사전으로 받칠 수 있는 수복 범위는 화주(영흥)~함주(함흥)까지예요. 그 북쪽 끝은 점선(추정)으로 보였어요.',
    areas: [
      { polity: 'goryeo', ring: goryeoAfter1356, sure: true },
      { polity: 'goryeo', ring: recovered1356, sure: true, highlight: true, name: '되찾은 땅' },
      { polity: 'jurchen', ring: northOfWall, sure: true, soft: true },
      { polity: 'khitan', ring: khitanLand, sure: true, soft: true, name: '원' },
    ],
    lines: [{ name: '수복 뒤 동북 경계(추정)', points: NORTHEAST_1356, kind: 'border', sure: false }],
    labels: [
      { text: '고려', lat: 36.6, lon: 127.6, polity: 'goryeo', big: true },
      { text: '되찾은 땅', lat: 39.2, lon: 128.75, polity: 'goryeo', small: true },
      { text: '원', lat: 41.35, lon: 124.6, polity: 'khitan' },
      { text: '여진', lat: 41.25, lon: 127.9, polity: 'jurchen' },
    ],
    points: ['cheollyeong', 'yeongheung', 'hamju', 'gaegyeong'],
  },
]

// 근거 — 검증 뒤 채운다(사전 항목 주소와 확인한 내용)
const E = id => `https://encykorea.aks.ac.kr/Article/${id}`
export const GORYEO_SOURCES = [
  { verdict: 'ok', verdictLabel: '맞음', claim: '고려 초 서북 경계 청천강, 태조 말년 동북은 영흥까지', label: '한국민족문화대백과 「북진 정책」', url: E('E0024747') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '993 서희 담판, 994년부터 강동 6주(흥화·용주·통주·철주·구주·곽주, 지금 평안북도)', label: '한국민족문화대백과 「강동육주」', url: E('E0001049') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '1044년(정종 10) 천리장성 완성, 압록강 어귀~도련포(정평)', label: '한국민족문화대백과 「정종」', url: E('E0050883') },
  { verdict: 'split', verdictLabel: '이견', claim: '천리장성 항목은 1033~1041년, 동쪽 끝을 영흥(화주) 부근으로 씀', label: '한국민족문화대백과 「천리장성」', url: E('E0055848') },
  { verdict: 'split', verdictLabel: '학설', claim: '동북 9성 1107~1109, 위치는 함흥평야설·길주설·두만강 이북설(길주설 유력)', label: '한국민족문화대백과 「동북9성」', url: E('E0005847') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '1270 서경에 동녕부, 자비령 이북 원 소유, 1290 돌려받음', label: '한국민족문화대백과 「동녕부」', url: E('E0016332') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '자비령: 황주·봉산·서흥 사이 고개', label: '한국민족문화대백과 「자비령」', url: E('E0047934') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '1258 화주(영흥)에 쌍성총관부, 화주 이북 관할, 1356 유인우가 수복', label: '한국민족문화대백과 「쌍성총관부」', url: E('E0034141') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '철령: 안변(고산)과 회양 사이 고개', label: '한국민족문화대백과 「철령」', url: E('E0056120') },
  { verdict: 'ok', verdictLabel: '맞음', claim: '1273 탐라에 원 관청(초토사→총관부), 1294 돌려받음', label: '한국민족문화대백과 「탐라만호부」', url: E('E0070577') },
  { verdict: 'split', verdictLabel: '추정', claim: '1356 수복은 함주(합란)까지 근거 있음, 그 북쪽 끝은 사전에 없음', label: '한국민족문화대백과 「합란」', url: E('E0062315') },
]
