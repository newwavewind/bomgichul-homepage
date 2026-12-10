// 한국사 패턴 기본서 절 머리 연표 — 앱(사료 한국사 1.3.20) patternBookCore.centuryOf·EraBand 와 같은 규칙.

/** 시대 띠 — 1~8편(제9편 통합·테마 제외) 차례 */
export const ERA_BAND = ["선사·고조선", "삼국·남북국", "고려", "조선 전기", "조선 후기", "근대", "일제 강점기", "현대"] as const;
/** 띠 밑 글은 좁아서 줄인 이름(편 이름과 같은 차례) */
export const ERA_BAND_SHORT = ["선사", "삼국", "고려", "조선 전기", "조선 후기", "근대", "일제", "현대"] as const;

/**
 * 연도 글에서 세기 이름 — 「331~384년」 → 「4세기」. 이미 세기 꼴이거나 어림(무렵·만 년·전후·이후)이면 null.
 * 괄호 속 글(재위·왕 몇 년)은 셈하지 않는다.
 */
export function centuryOf(text: string | undefined) {
  const value = String(text ?? "");
  if (!value || /세기|무렵|만 년|전후|이후/u.test(value)) return null;
  const plain = value.replace(/\([^)]*\)|（[^）]*）/gu, " ");
  const years: number[] = [];
  for (const m of plain.matchAll(/(기원전\s*)?(\d{1,4})\s*(?=년|~)/gu)) {
    const n = Number(m[2]);
    if (!n) continue;
    years.push(m[1] ? -n : n);
  }
  if (!years.length) return null;
  const centuries = [...new Set(years.map(y => (y < 0 ? -Math.ceil(-y / 100) : Math.ceil(y / 100))))].sort((a, b) => a - b);
  const name = (c: number) => (c < 0 ? `기원전 ${-c}세기` : `${c}세기`);
  const first = centuries[0];
  const last = centuries[centuries.length - 1];
  if (first === last) return name(first);
  if (first < 0 && last > 0) return `${name(first)}~${name(last)}`;
  return first < 0 ? `기원전 ${-first}~${-last}세기` : `${first}~${last}세기`;
}
