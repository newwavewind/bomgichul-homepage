// 사료한국사 앱의 「흐름·비교 노트」(비교표·사건 흐름)를 홈페이지로 옮긴다.
//   node scripts/sync-history-flow.mjs <앱 체크아웃 경로>
// - 데이터: 앱 src/data/subjects/history/flowCompare → src/lib/history-flow/data (서버에서 읽고, 무료·구매 범위만 내려보낸다)
// - 화면: 앱 FlowCompareScreen.jsx → src/components/history/flow (C 필기 노트 판형 그대로, import 만 바꾼다)
// - 스타일: 앱 flowCompare.css → src/components/history/flow/flow-compare.css (다크 모드 선택자만 홈페이지 것으로)
// 손으로 고칠 것은 flowData.js·FlowCompareApp.jsx 에 둔다(이 스크립트가 덮어쓰지 않음).
import fs from 'node:fs'
import path from 'node:path'

const APP = path.resolve(process.argv[2] ?? '')
const SRC = path.join(APP, 'src/data/subjects/history/flowCompare')
if (!fs.existsSync(path.join(SRC, 'index.js'))) {
  console.error('앱 체크아웃 경로를 주세요: node scripts/sync-history-flow.mjs <앱 경로>')
  process.exit(1)
}
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const DATA_OUT = path.join(ROOT, 'src/lib/history-flow/data')
const COMP_OUT = path.join(ROOT, 'src/components/history/flow')

fs.rmSync(DATA_OUT, { recursive: true, force: true })
fs.cpSync(SRC, DATA_OUT, { recursive: true })
let n = 0
for (const f of fs.readdirSync(DATA_OUT, { recursive: true })) {
  const p = path.join(DATA_OUT, f)
  if (!p.endsWith('.js')) continue
  n++
  fs.writeFileSync(p, '// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-flow.mjs 로 다시 만든다.\n' + fs.readFileSync(p, 'utf8'))
}

const rep = (s, a, b) => {
  if (!s.includes(a)) throw new Error(`고칠 자리를 못 찾음 — ${a.slice(0, 70)}`)
  return s.split(a).join(b)
}
let s = fs.readFileSync(path.join(APP, 'src/components/subjects/history/FlowCompareScreen.jsx'), 'utf8')
s = rep(s, "import ScreenHeaderD4 from '../../ScreenHeaderD4'\nimport { useNativeBackHandler } from '../../../hooks/useNativeBackHandler'\nimport { withScreenBoundary } from '../../ScreenBoundary'\n",
  "import ScreenHeaderD4, { useNativeBackHandler, withScreenBoundary, LockNotice } from '../map/webShims'\n")
s = rep(s, "fcSheetById } from '../../../data/subjects/history/flowCompare/index.js'", "fcSheetById, FLOW_ACCESS } from './flowData'")
s = s.replace(/^import '\.\.\/\.\.\/\.\.\/styles\/[\w-]+\.css'\n/m, '')
// 그림 표(pics.json)는 옮긴 데이터 폴더에서, 사료 그림은 R2 주소로. 마디 지도는 앱에서 뺐다(2026-12-30) — 홈페이지는 지도 부품 없이
s = rep(s, "import FC_PICS from '../../../data/subjects/history/flowCompare/pics.json'", "import FC_PICS from '../../../lib/history-flow/data/pics.json'")
s = rep(s, "const FlowMap = lazy(() => import('./FlowMap'))", 'const FlowMap = () => null')
s = rep(s, '<img src={pic.src}', '<img src={useImageSrc(pic.src)}')
s = rep(s, "import FC_PICS from", "import { useImageSrc } from '../map/webShims'\nimport FC_PICS from")
// PRO 장 — 목록에 다 보이고(PRO 표시), 열면 앱 다운로드 안내
s = rep(s, "`비교표 · ${s.cols.length}열` : `흐름 · ${s.panels.length}칸`", "`비교표 · ${s.cols?.length ?? s.colCount}열` : `흐름 · ${s.panels?.length ?? s.panelCount}칸`")
s = rep(s, "className={`fcn-card fcn-card--${s.kind}`}", "className={`fcn-card fcn-card--${s.kind}${s.locked ? ' is-locked' : ''}`}")
s = rep(s, '<span className="fcn-card__n"><b>{s.exams.length}</b>문항</span>', '<span className="fcn-card__n">{s.locked ? <em className="hmw-pro">PRO</em> : null}<b>{s.exams.length}</b>문항</span>')
s = rep(s, 'function FlowCompareScreen(', `function LockedSheet({ sheet }) {
  return (
    <article className="fcn-sheet">
      <p className="fcn-k">{FC_ERA_LABELS[sheet.era]} · {sheet.kind === 'compare' ? '비교표' : '흐름'} · 기출 {sheet.exams.length}문항</p>
      <h2 className="fcn-h1"><span>{sheet.title}</span></h2>
      {sheet.sub ? <p className="fcn-sub">{sheet.sub}</p> : null}
      <p className="fcn-postit fcn-why" style={{ '--r': '-0.8deg' }}><b>왜 보나요?</b> {sheet.why}</p>
      <LockNotice what={\`「\${sheet.title}」\`} desc={FLOW_ACCESS.desc} next="/history/flow" state={FLOW_ACCESS.state} />
    </article>
  )
}

function FlowCompareScreen(`)
s = rep(s, '        {sheet ? (\n          <SheetView', '        {sheet?.locked ? <LockedSheet sheet={sheet} /> : sheet ? (\n          <SheetView')
s = rep(s, '<SheetList filter=', '<FlowMore />\n          <SheetList filter=')
s = rep(s, ") : (\n          <FlowMore />", ") : (<>\n          <FlowMore />")
s = rep(s, "window.scrollTo?.(0, 0) }} />\n        )}", "window.scrollTo?.(0, 0) }} />\n        </>)}")
s = rep(s, "import ScreenHeaderD4, { useNativeBackHandler, withScreenBoundary, LockNotice } from '../map/webShims'\n", "import ScreenHeaderD4, { useNativeBackHandler, withScreenBoundary, LockNotice } from '../map/webShims'\nimport FlowMore from './FlowMore'\n")
fs.writeFileSync(path.join(COMP_OUT, 'FlowCompareScreen.jsx'), "'use client'\n// 앱(사료한국사)에서 옮긴 파일 — scripts/sync-history-flow.mjs 로 다시 만든다. 손으로 고치지 않는다.\n" + s)

let css = fs.readFileSync(path.join(APP, 'src/styles/flowCompare.css'), 'utf8')
css = css.replaceAll('html.dark #root ', '[data-theme="dark"] ')
fs.writeFileSync(path.join(COMP_OUT, 'flow-compare.css'), '/* 앱 flowCompare.css 에서 옮김 — scripts/sync-history-flow.mjs */\n' + css)
console.log(`데이터 파일 ${n}개, 화면 1개, 스타일을 옮겼어요.`)
