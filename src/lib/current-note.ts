/** 해설에서 「여기부터는 시험 뒤에 바뀐 지금 이야기」임을 알리는 꼬리표. 앱 자료에는 「[판례 변경]」처럼 띄어 쓴 것도 있다. */
export const CURRENT_NOTE = /\[(?:개정|판례\s*변경)\]/;

export type CurrentNote = { label: "개정 · 현행" | "판례 변경"; text: string };

/** 해설을 꼬리표 앞 글과 꼬리표마다의 글로 가른다. 꼬리표가 여러 번 나오면 나온 차례대로 모두 가른다. */
export function splitCurrentNotes(text: string): { head: string; notes: CurrentNote[] } {
  const [head, ...rest] = text.split(/(?=\[(?:개정|판례\s*변경)\])/);
  const parts = CURRENT_NOTE.test(head) ? [head, ...rest] : rest;
  return {
    head: parts.length === rest.length ? head : "",
    notes: parts.map((part) => ({
      label: part.startsWith("[개정]") ? "개정 · 현행" : "판례 변경",
      text: part.replace(CURRENT_NOTE, "").trim(),
    })),
  };
}
