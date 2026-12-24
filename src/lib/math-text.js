// 공인중개사 앱(civil-cell) src/utils/mathText.js 를 그대로 옮긴 것 — 앱과 같은 규칙으로 해설 속 `$…$` 수식을 다룬다.
/**
 * 해설 글 속 수식 — `$…$` 구간.
 *
 * 데이터는 수·단위·쉼표·×·−·÷ 를 사람이 읽는 그대로 두고, 분수·지수·제곱근만 TeX 로 적는다.
 *   「월 감채기금계수 $\frac{i}{(1+i)^{n}−1}×1억원$으로」
 *   「$지분수익률=총수익률+(총수익률−차입금리)×\frac{부채}{지분}$」
 * 그래서 수 대조 검사기·검색이 숫자를 그대로 찾는다. 그리는 쪽(`components/MathInline.jsx`)은
 * `prepareTex` 로 한글을 \text{} 로, 여러 글자 영문(NOI·TR)을 \mathrm{} 로, 수 속 쉼표를 {,} 로 고쳐 KaTeX 에 넘긴다.
 *
 * 화면이 아닌 곳(읽어 주기·복사·검색·AI 문맥)은 `stripMath`(평문)·`speakMath`(소리 내어 읽을 글)를 쓴다.
 */

// 앱과 한 곳만 다르다: 달러 금액(「$10,000에 취득 … $12,000」「1,000원/$」)은 수식이 아니다.
// 닫는 $ 바로 앞이 빈칸·/·( 이거나 바로 뒤가 숫자면 금액으로 보고 글 그대로 둔다.
const MATH_SPAN = /\$(?!\s)([^$\n]*[^$\s/(])\$(?!\d)/g

/** 글에 `$…$` 수식 구간이 있는가 */
export function hasMath(text) {
  return typeof text === 'string' && text.includes('$') && text.search(MATH_SPAN) >= 0
}

/**
 * 글을 평문·수식 조각으로 나눈다.
 * @returns {{ math: boolean, text: string }[]} math 조각의 text 는 `$` 를 뗀 TeX
 */
export function splitMath(text) {
  const s = String(text ?? '')
  if (!hasMath(s)) return [{ math: false, text: s }]
  const out = []
  let last = 0
  for (const m of s.matchAll(MATH_SPAN)) {
    if (m.index > last) out.push({ math: false, text: s.slice(last, m.index) })
    out.push({ math: true, text: m[1] })
    last = m.index + m[0].length
  }
  if (last < s.length) out.push({ math: false, text: s.slice(last) })
  return out
}

// ── TeX 를 작은 나무로 읽는다(\frac·\sqrt·^·_·\text·\left/\right 정도만) ──────────────

/** i 자리의 `{…}` 묶음을 읽는다 — 짝이 맞는 닫는 괄호 다음 자리를 돌려준다 */
function readGroup(s, i) {
  if (s[i] !== '{') {
    // 한 글자(또는 \명령) 인자
    if (s[i] === '\\') {
      const m = /^\\[A-Za-z]+|^\\./.exec(s.slice(i))
      return { body: m[0], end: i + m[0].length }
    }
    return { body: s[i] ?? '', end: i + 1 }
  }
  let depth = 0
  for (let j = i; j < s.length; j += 1) {
    if (s[j] === '\\') { j += 1; continue }
    if (s[j] === '{') depth += 1
    else if (s[j] === '}') {
      depth -= 1
      if (depth === 0) return { body: s.slice(i + 1, j), end: j + 1 }
    }
  }
  return { body: s.slice(i + 1), end: s.length }
}

const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', n: 'ⁿ', '−': '⁻', '-': '⁻', '+': '⁺' }

/** 연산자가 들어 있어 평문 분수로 쓸 때 괄호가 필요한가 */
function needsParen(plain) {
  return /[+−\-×÷=/ ]/.test(plain) && !/^\(.*\)$/.test(plain)
}

/** 읽을 말 조각이 여러 항인가(더하기·빼기·곱하기·나누기·등호·분수가 들어 있다) */
// 이미 「… 묶음」·「…인 분수」로 묶은 조각은 \u0001…\u0002 로 감싸 두어, 바깥에서 다시 여러 항으로 세지 않는다
function isCompoundSpeech(text) {
  let t = String(text ?? '')
  while (/\u0001[^\u0001\u0002]*\u0002/.test(t)) t = t.replace(/\u0001[^\u0001\u0002]*\u0002/g, ' 덩이 ')
  return /[+−\-×÷=·]|분의/.test(t.trim().replace(/^[−-]/, ''))
}

/** s[i] 의 ( 또는 [ 에 짝이 맞는 닫는 괄호 자리(없으면 -1). `\` 다음 글자는 건너뛴다 */
function findClose(s, i) {
  const open = s[i]
  const close = open === '(' ? ')' : ']'
  let depth = 0
  for (let j = i; j < s.length; j += 1) {
    if (s[j] === '\\') { j += 1; continue }
    if (s[j] === open) depth += 1
    else if (s[j] === close) {
      depth -= 1
      if (depth === 0) return j
    }
  }
  return -1
}

/**
 * TeX → 평문. mode 'plain' 은 「i/((1+i)ⁿ−1)」 처럼 한 줄 글로, 'speech' 는 「(1+i)의 n제곱 빼기 1 분의 i」 처럼 읽을 말로.
 */
function walk(tex, mode) {
  const s = String(tex ?? '')
  let out = ''
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (c === '\\') {
      const m = /^\\([A-Za-z]+)/.exec(s.slice(i))
      if (!m) {
        // \  \, \{ \} \% 같은 한 글자 명령
        const ch = s[i + 1] ?? ''
        // \\ (여러 줄 분자의 줄바꿈)도 빈칸으로
        out += ch === ' ' || ch === ',' || ch === ';' || ch === '\\' ? ' ' : ch
        i += 2
        continue
      }
      const name = m[1]
      i += m[0].length
      if (name === 'frac') {
        const a = readGroup(s, i)
        const b = readGroup(s, a.end)
        i = b.end
        const A = walk(a.body, mode)
        const B = walk(b.body, mode)
        if (mode === 'speech') {
          // 분자·분모가 여러 항이면 「B 분의 A」로 읽을 때 묶음이 사라져 뜻이 바뀐다(「1 더하기 i 의 n제곱 빼기 1 분의 i」) —
          // 그때는 「분모 …, 분자 …인 분수」로 갈라 읽는다
          out += isCompoundSpeech(A) || isCompoundSpeech(B) ? ` \u0001분모 ${B.trim()}, 분자 ${A.trim()}인 분수\u0002 ` : ` ${B.trim()} 분의 ${A.trim()} `
        } else out += `${needsParen(A) ? `(${A})` : A}/${needsParen(B) ? `(${B})` : B}`
        continue
      }
      if (name === 'sqrt') {
        const a = readGroup(s, i)
        i = a.end
        const A = walk(a.body, mode)
        if (mode === 'speech') out += isCompoundSpeech(A) ? ` \u0001루트 ${A.trim()} 묶음\u0002 ` : ` 루트 ${A.trim()} `
        else out += `√${needsParen(A) ? `(${A})` : A}`
        continue
      }
      if (name === 'text' || name === 'mathrm' || name === 'mathit' || name === 'textrm') {
        const a = readGroup(s, i)
        i = a.end
        out += walk(a.body, mode)
        continue
      }
      if (name === 'begin' || name === 'end') {
        // \begin{gathered} … \end{gathered} — 환경 이름은 읽지 않는다
        i = readGroup(s, i).end
        continue
      }
      if (name === 'left' || name === 'right') {
        const ch = s[i] === '\\' ? s[i + 1] : s[i]
        i += s[i] === '\\' ? 2 : 1
        out += ch === '.' ? '' : ch
        continue
      }
      const SYM = { times: '×', div: '÷', cdot: '·', Delta: mode === 'speech' ? ' 델타 ' : 'Δ', approx: '≈', le: '≤', leq: '≤', ge: '≥', geq: '≥', propto: '∝', ne: '≠', sum: 'Σ', quad: ' ', qquad: ' ' }
      out += SYM[name] ?? ''
      continue
    }
    if (c === '^' || c === '_') {
      const a = readGroup(s, i + 1)
      i = a.end
      const A = walk(a.body, mode)
      if (c === '_') {
        out += A
        continue
      }
      if (mode === 'speech') {
        out = out.replace(/\s+$/, '')
        out += A.trim() === '2' ? '의 제곱' : `의 ${A.trim()}제곱`
        continue
      }
      const mapped = [...A].map(ch => SUP[ch])
      out += mapped.every(Boolean) ? mapped.join('') : `^${A.length > 1 ? `(${A})` : A}`
      continue
    }
    if (c === '{' || c === '}') {
      i += 1
      continue
    }
    if (mode === 'speech' && (c === '(' || c === '[')) {
      // 여러 항을 묶은 괄호는 「… 묶음」으로 읽는다 — 「(1+i)^n」 을 「1 더하기 i 의 n제곱」으로 읽으면 i 만 제곱한 말이 된다
      const close = findClose(s, i)
      if (close > i) {
        const inner = walk(s.slice(i + 1, close), mode)
        out += isCompoundSpeech(inner) ? ` \u0001${inner.trim()} 묶음\u0002 ` : inner
        i = close + 1
        continue
      }
    }
    out += c
    i += 1
  }
  return out
}

const SPEECH_OPS = [
  [/×/g, ' 곱하기 '],
  [/÷/g, ' 나누기 '],
  [/(\S)\s*\+\s*/g, '$1 더하기 '],
  [/(\S)\s*[−-]\s*/g, '$1 빼기 '],
  [/^\s*[−-]/, '마이너스 '],
  [/≈/g, ' 약 '],
  [/≥/g, ' 이상 '],
  [/≤/g, ' 이하 '],
  [/∝/g, ' 비례 '],
  [/%/g, '퍼센트'],
  [/[(){}[\]]/g, ' '],
]

function josaEunNeun(ch) {
  if (!ch) return '는'
  const code = ch.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? '은' : '는'
  // 숫자·영문은 읽는 소리의 받침으로: 0 영·1 일·3 삼·6 육·7 칠·8 팔·L 엘·M 엠·N 엔·R 알
  return /[013678LMNRlmnr]/.test(ch) ? '은' : '는'
}

/** TeX 한 구간 → 평문(복사·검색·AI 문맥용) */
export function mathToPlain(tex) {
  return walk(tex, 'plain').replace(/\s{2,}/g, ' ').trim()
}

/** TeX 한 구간 → 소리 내어 읽을 말(음성·화면 읽기용) */
export function mathToSpeech(tex) {
  // \left( … \right) 는 맨 괄호로 — 괄호 묶음(「… 묶음」) 판정이 같은 길을 타게
  const flat = String(tex ?? '').replace(/\\(?:left|right)\s*\./g, '').replace(/\\(?:left|right)\s*\\?([()[\]{}|])/g, '$1')
  let out = walk(flat, 'speech').replace(/[\u0001\u0002]/g, '')
  // = 는 앞 글자 받침에 따라 「은/는」으로 읽는다
  out = out.replace(/(\S?)\s*=\s*/g, (_, prev) => `${prev}${josaEunNeun(prev)} `)
  for (const [re, to] of SPEECH_OPS) out = out.replace(re, to)
  return out.replace(/\s{2,}/g, ' ').trim()
}

/** 글 속 `$…$` 를 모두 평문으로 — 화면 밖(복사·검색·AI·평문 칸)에서 쓴다 */
export function stripMath(text) {
  if (!hasMath(text)) return text
  return String(text).replace(MATH_SPAN, (_, tex) => mathToPlain(tex))
}

/** 글 속 `$…$` 를 읽을 말로 — 기기 음성(TTS)에 넘기기 전에 쓴다 */
export function speakMath(text) {
  if (!hasMath(text)) return text
  return String(text).replace(MATH_SPAN, (_, tex) => ` ${mathToSpeech(tex)} `).replace(/\s{2,}/g, ' ').trim()
}

/** 문항 하나의 해설 글을 평문으로 바꾼 사본(수식이 없으면 그대로) — 검색 색인처럼 공용 부품에 넘길 때 */
const plainCache = new WeakMap()
export function plainMathExam(exam) {
  if (!exam || typeof exam !== 'object') return exam
  if (plainCache.has(exam)) return plainCache.get(exam)
  const touched = hasMath(exam.explanation_summary) || hasMath(exam.explanation)
    || (exam.items ?? []).some(it => hasMath(it?.explanation))
  const out = touched
    ? {
        ...exam,
        explanation_summary: stripMath(exam.explanation_summary),
        explanation: stripMath(exam.explanation),
        items: (exam.items ?? []).map(it => (hasMath(it?.explanation) ? { ...it, explanation: stripMath(it.explanation) } : it)),
      }
    : exam
  plainCache.set(exam, out)
  return out
}

/** 문항 목록 전체를 평문 사본으로 — 같은 목록이면 같은 배열을 돌려줘 받는 쪽 useMemo 가 다시 돌지 않게 한다 */
const listCache = new WeakMap()
export function plainMathExams(list) {
  if (!Array.isArray(list)) return list
  if (listCache.has(list)) return listCache.get(list)
  const mapped = list.map(plainMathExam)
  const out = mapped.every((e, i) => e === list[i]) ? list : mapped
  listCache.set(list, out)
  return out
}

// ── KaTeX 에 넘기기 전 손질 ──────────────────────────────────────────────

const HANGUL_RUN = /[가-힣ㄱ-ㅎ㈀-㈾①-⑳甲乙丙丁戊·]+(?:[ ][가-힣ㄱ-ㅎ㈀-㈾①-⑳甲乙丙丁戊·]+)*/g

/**
 * 데이터의 TeX 를 KaTeX 가 그릴 수 있게 손질한다.
 *  - 한글 덩어리(띄어쓰기 포함) → \text{…}  (수식 글꼴에는 한글이 없다)
 *  - 두 글자 이상 영문(NOI·TR·QdM) → \mathrm{…}  (기울임 낱자로 흩어지지 않게)
 *  - 수 속 쉼표 1,440 → 1{,}440  (수식의 쉼표는 뒤에 빈칸이 붙는다)
 *  - % → \%  (TeX 주석 기호)
 */
export function prepareTex(tex) {
  let s = String(tex ?? '')
  // \text{} 안은 건드리지 않도록 먼저 떼어 둔다
  const kept = []
  s = s.replace(/\\(?:text|mathrm|begin|end)\{[^{}]*\}/g, m => {
    kept.push(m)
    return `\u0000${kept.length - 1}\u0000`
  })
  s = s.replace(/(\d),(?=\d)/g, '$1{,}')
  // 데이터는 「2억 7,000만원」「표준편차 0.02」처럼 보통 빈칸으로 둔다(수 대조 검사기가 그대로 읽게).
  // 수식 안에서는 빈칸이 사라지므로, 한글과 수·괄호가 맞닿는 빈칸만 TeX 빈칸(\ )으로 살린다.
  s = s.replace(/([가-힣])\s+(?=[\d(])/g, '$1\\ ').replace(/(\d)\s+(?=[가-힣])/g, '$1\\ ')
  s = s.replace(/(^|[^\\])%/g, '$1\\%')
  s = s.replace(/(\\[A-Za-z]+)|([A-Za-z]{2,})/g, (m, cmd, word) => (cmd ? cmd : `\\mathrm{${word}}`))
  // ㎡ 는 수식 글꼴에 없다 — m² 로 그린다
  s = s.replace(/㎡/g, '\\mathrm{m}^{2}')
  s = s.replace(HANGUL_RUN, m => `\\text{${m}}`)
  s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[Number(n)])
  return s
}
