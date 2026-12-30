// 사료한국사 앱의 「역사 지도」(지도·장소 사전·인물 발자취·지도 문제)를 홈페이지로 옮긴다.
//   node scripts/sync-history-map.mjs <앱 체크아웃 경로>
// - 데이터: 앱 src/data/subjects/history/historyMap → src/lib/history-map/data (서버에서 읽고, 무료·구매 범위만 화면으로 내려보낸다)
// - 화면: 앱 지도 부품 7개 → src/components/history/map (앱과 같은 화면·만화 판형. import 만 홈페이지용으로 바꾼다)
// - 스타일: 앱 historyMap.css·lux.css → src/components/history/map/history-map.css (.hmap-web 안으로 가둔다)
// 앱 원본은 고치지 않는다. 손으로 고칠 것은 mapData.js·webShims.jsx·HistoryMapApp.jsx(이 스크립트가 덮어쓰지 않음)에 둔다.
import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'

const APP = path.resolve(process.argv[2] ?? '')
if (!fs.existsSync(path.join(APP, 'src/data/subjects/history/historyMap/catalog.js'))) {
  console.error('앱 체크아웃 경로를 주세요: node scripts/sync-history-map.mjs <앱 경로>')
  process.exit(1)
}
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const DATA_SRC = path.join(APP, 'src/data/subjects/history/historyMap')
const DATA_OUT = path.join(ROOT, 'src/lib/history-map/data')
const COMP_SRC = path.join(APP, 'src/components/subjects/history')
const COMP_OUT = path.join(ROOT, 'src/components/history/map')

// 1) 데이터 — 통째로 복사(지도 판정 원장 plan.json 등 포함). 서버 전용 파일만 이 폴더를 읽는다.
fs.rmSync(DATA_OUT, { recursive: true, force: true })
fs.cpSync(DATA_SRC, DATA_OUT, { recursive: true })
let dataFiles = 0
for (const f of fs.readdirSync(DATA_OUT, { recursive: true })) {
  const p = path.join(DATA_OUT, f)
  if (!p.endsWith('.js')) continue
  dataFiles++
  fs.writeFileSync(p, '// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.\n' + fs.readFileSync(p, 'utf8'))
}

// 2) 화면 부품
const COMPONENTS = ['HistoryMapScreen', 'HistoryMapView', 'HistoryMapQuiz', 'HistoryPlaceDict', 'HistoryPlaceHunt', 'HistoryPersonTrails', 'MapMiniQuiz']
const D = '../../../data/subjects/history/historyMap/'
const swaps = [
  [`'${D}catalog'`, `'./mapData'`],
  [`'${D}trailsAll'`, `'./mapData'`],
  [/'\.\.\/\.\.\/\.\.\/data\/subjects\/history\/historyMap\/([\w-]+)'/g, `'@/lib/history-map/data/$1'`],
  [`'../../ScreenHeaderD4'`, `'./webShims'`],
  [`'../../../hooks/useNativeBackHandler'`, `'./webShims'`],
  [`'../../ScreenBoundary'`, `'./webShims'`],
  [`'../../../utils/remoteImageCache'`, `'./webShims'`],
  [/^import '\.\.\/\.\.\/\.\.\/styles\/[\w-]+\.css'\n/gm, ''],
]
// 화면 데이터가 서버에서 늦게 들어와도(무료/구매 범위가 바뀌어도) 다시 계산하게 — 모듈에 한 번 굳혀 두던 값들
const PLACE_LINE = '<PlaceDetail place={placeEntry} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenMap={openMapAt} onGoPlace={id => onChange({ placeKey: id })} />'
const patchAll = { HistoryMapScreen: [[PLACE_LINE, 'placeEntry.locked ? <LockNotice what={`「${placeEntry.name}」`} /> : ' + PLACE_LINE]] }
const patches = {
  HistoryPlaceDict: [
    // PC Pro 지도에만 있는 장소도 목록에는 보이게(이름·문항 수만, 누르면 PRO 안내)
    ["import { ERA_LABELS, ERA_ORDER, MAP_CATALOG } from './mapData'", "import { ERA_LABELS, ERA_ORDER, MAP_CATALOG, LOCKED_PLACES } from './mapData'\nimport { LockNotice } from './webShims'"],
    ['let orderCached = null\n', 'let orderCached = null\nexport const placeIndexAll = () => [...placeIndex(), ...LOCKED_PLACES].sort((a, b) => b.examCount - a.examCount)\n'],
    ['  const all = placeIndex()\n  const [query', '  const all = useMemo(() => placeIndexAll(), [])\n  const [query'],
    ['<span className="hpd-row__n"><b>{place.examCount}</b>문항</span>', '<span className="hpd-row__n">{place.locked ? <em className="hmw-pro">PRO</em> : null}<b>{place.examCount}</b>문항</span>'],
    ['let cached = null\n', 'let cached = null\nlet cachedFor = null\n'],
    ['  if (!cached) cached = buildPlaceIndex(MAP_CATALOG)\n', '  if (!cached || cachedFor !== MAP_CATALOG) { cached = buildPlaceIndex(MAP_CATALOG); cachedFor = MAP_CATALOG; orderCached = null }\n'],
  ],
  // PC 에서 지도와 확대 단추를 한 덩이로 붙여 왼쪽에 따라 내려오게
  HistoryMapView: [
    ["    <>\n    <div className={`hmap-map htm-map", "    <div className=\"hmap-mapwrap\">\n    <div className={`hmap-map htm-map"],
    ["    ) : null}\n    </>\n  )\n}\n\nexport default function HistoryMapView", "    ) : null}\n    </div>\n  )\n}\n\nexport default function HistoryMapView"],
  ],
  HistoryPersonTrails: [
    ['export const TRAIL_COUNT = TRAILS.length', 'export const trailCount = () => TRAILS.length'],
    // PC Pro 인물 — 목록에 다 보이고, 고르면 이름·한 줄 소개와 PRO 안내
    ["import { ALL_TRAILS as TRAILS, TRAIL_ERAS } from './mapData'", "import { ALL_TRAILS as TRAILS, TRAIL_ERAS } from './mapData'\nimport { LockNotice } from './webShims'"],
    ['useState(() => (TRAILS.some(t => t.id === initialId) ? initialId : TRAILS[0]?.id))', 'useState(() => (TRAILS.some(t => t.id === initialId) ? initialId : (TRAILS.find(t => !t.locked) ?? TRAILS[0])?.id))'],
    ['const first = TRAILS.find(t => t.era === e)', 'const first = TRAILS.find(t => t.era === e && !t.locked) ?? TRAILS.find(t => t.era === e)'],
    ["className={`htr-person${t.id === trail.id ? ' is-on' : ''}`}", "className={`htr-person${t.id === trail.id ? ' is-on' : ''}${t.locked ? ' is-locked' : ''}`}"],
    ['<b>{t.name}</b><small>{new Set(t.stops.flatMap(s => s.exams)).size}</small>', '<b>{t.name}</b><small>{t.locked ? \'PRO\' : new Set(t.stops.flatMap(s => s.exams)).size}</small>'],
    ['· 발자취 {n}곳 · 기출 {examTotal}문항', '· 발자취 {trail.locked ? trail.stopCount : n}곳 · 기출 {trail.locked ? trail.examCount : examTotal}문항'],
    ['\n      <div className="htr-mapwrap">', '\n      {trail.locked ? <LockNotice what={`${trail.name}의 발자취`} /> : <>\n      <div className="htr-mapwrap">'],
    ['      </details>\n    </section>\n  )\n}', '      </details>\n      </>}\n    </section>\n  )\n}'],
  ],
  HistoryMapScreen: [
    ["import HistoryPlaceDict, { PlaceDetail, placeIndex } from './HistoryPlaceDict'", "import HistoryPlaceDict, { PlaceDetail, placeIndex, placeIndexAll } from './HistoryPlaceDict'"],
    ['(placeKey ? placeIndex().find(p => p.id === placeKey) : null)', '(placeKey ? placeIndexAll().find(p => p.id === placeKey) : null)'],
    ["`${placeIndex().length}곳`", "`${placeIndexAll().length}곳`"],
    ['import HistoryPersonTrails, { TRAIL_COUNT }', 'import HistoryPersonTrails, { trailCount }'],
    ['`${TRAIL_COUNT}명`', '`${trailCount()}명`'],
    // 잠긴 지도(PC Pro) — 카드는 보이고, 열면 안내
    ['        ) : current?.spec ? (<>', '        ) : current?.locked ? (\n          <LockNotice what={`「${current.title}」 지도`} />\n        ) : current?.spec ? (<>'],
    ["import { withScreenBoundary } from './webShims'", "import { withScreenBoundary, LockNotice, LockedMore } from './webShims'"],
    ["{item.ready ? null : <em>준비 중</em>}", "{item.locked ? <em>PRO</em> : item.ready ? null : <em>준비 중</em>}"],
    ["className={`hmc-card${item.ready ? '' : ' is-soon'}`}", "className={`hmc-card${item.ready ? '' : ' is-soon'}${item.locked ? ' is-locked' : ''}`}"],
    ['        {!current ? (\n          <>\n          <div className="hpd-tabs"', '        {!current ? (\n          <>\n          <LockedMore />\n          <div className="hpd-tabs"'],
  ],
}
fs.mkdirSync(COMP_OUT, { recursive: true })
for (const name of COMPONENTS) {
  let s = fs.readFileSync(path.join(COMP_SRC, `${name}.jsx`), 'utf8')
  for (const [a, b] of swaps) s = typeof a === 'string' ? s.split(a).join(b) : s.replace(a, b)
  for (const [a, b] of patches[name] ?? []) {
    if (!s.includes(a)) throw new Error(`${name}: 고칠 자리를 못 찾음 — ${a.slice(0, 60)}`)
    s = s.replace(a, b)
  }
  for (const [a, b] of patchAll[name] ?? []) {
    if (!s.includes(a)) throw new Error(`${name}: 고칠 자리를 못 찾음 — ${a.slice(0, 60)}`)
    s = s.split(a).join(b)
  }
  if (/data\/subjects|\.\.\/\.\.\//.test(s.replace(/@\/lib\/history-map\/data\/[\w-]+/g, ''))) throw new Error(`${name}: 옮기지 못한 import 가 남음`)
  fs.writeFileSync(path.join(COMP_OUT, `${name}.jsx`), `'use client'\n// @ts-nocheck — 앱(사료한국사) ${name}.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.\n${s}`)
}

// 3) 스타일 — 모든 선택자를 .hmap-web 안으로, 앱의 어두운 화면(html.dark #root)은 홈페이지의 [data-theme="dark"] 로
const SCOPE = '.hmap-web'
const scopeSel = sel => {
  sel = sel.trim()
  const dark = /^html\.dark(\s+#root)?\s*/
  if (dark.test(sel)) {
    const rest = sel.replace(dark, '')
    return `[data-theme="dark"] ${SCOPE}${rest ? ' ' + rest : ''}`
  }
  if (/^(html|body|:root|#root)$/.test(sel)) return SCOPE
  sel = sel.replace(/^(html|body|#root)\s+/, '')
  return `${SCOPE} ${sel}`
}
const scopePlugin = {
  postcssPlugin: 'scope-hmap',
  Rule(rule) {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return
    if (rule.selector.startsWith(SCOPE) || rule.selector.startsWith('[data-theme="dark"] ' + SCOPE)) return
    rule.selectors = rule.selectors.map(scopeSel)
  },
}
let css = ''
for (const f of ['lux.css', 'historyMap.css']) {
  const src = fs.readFileSync(path.join(APP, 'src/styles', f), 'utf8')
  css += `/* ── 앱 ${f} ── */\n` + (await postcss([scopePlugin]).process(src, { from: undefined })).css + '\n'
}
fs.writeFileSync(path.join(COMP_OUT, 'history-map.css'), `/* 앱(사료한국사) 스타일을 scripts/sync-history-map.mjs 가 .hmap-web 안으로 가둬 옮긴 파일. 여기서 고치지 말 것(PC 배치는 history-map-pc.css). */\n${css}`)

console.log(`데이터 파일 ${dataFiles}개, 화면 부품 ${COMPONENTS.length}개, 스타일 ${Math.round(css.length / 1024)}KB 를 옮겼어요.`)
