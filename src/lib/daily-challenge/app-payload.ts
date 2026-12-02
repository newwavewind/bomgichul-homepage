import { stripMath } from "@/lib/math-text";

/**
 * 앱(/api/daily/app)으로 보내는 글은 해설 속 `$…$` 수식을 평문(「i/((1+i)ⁿ−1)」)으로 바꿔 보낸다.
 * 스토어의 옛 앱은 `$` 를 그리지 못하고, 새 앱도 평문을 그대로 보인다. 웹 화면은 수식을 그린다.
 */
export function plainMathDeep<T>(value: T): T {
  if (typeof value === "string") return stripMath(value) as T;
  if (Array.isArray(value)) return value.map(plainMathDeep) as T;
  if (value && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return Object.fromEntries(Object.entries(value).map(([key, row]) => [key, plainMathDeep(row)])) as T;
  }
  return value;
}

/**
 * 앱으로 보낼 발문과 지문.
 *
 * 공무원 영어는 지문 대부분을 시험지 그림(material.passageTextIsTranscript)으로 보이고, 그 문항의 stem 은 발문만
 * 들고 있다. 영어 앱(DailyTenPanel)은 같은 문항을 앱 안 데이터에서 찾으면 그 발문·그림을 그리고 서버의 passage 를
 * 「그 위에 한 번 더」 붙이며, 못 찾으면 서버 stem·passage 를 그린다. 그래서
 *   - 서버가 지문을 passage 로 보내면 새 앱은 그림 위에 지문 글을, 지문이 발문에 든 옛 앱은 지문을 두 번 보인다.
 *   - 지문을 아예 빼면 앱 안에서 문항을 못 찾은 경우 지문이 사라진다.
 * 그림 지문 이전과 똑같이 「발문 + 빈 줄 + 지문」을 stem 에 담고 passage 는 비워 보낸다(이전 응답과 같은 글자).
 * 다른 시험(국어 등)은 이 응답 모양에 맞춘 앱이 따로 있으므로 손대지 않는다.
 */
export function appStemAndPassage(
  examSlug: string,
  stem: string,
  presentation: {
    passage?: string;
    passageText?: string;
    material?: { passageTextIsTranscript?: boolean };
  },
): { stem: string; passage: string } {
  const passage =
    (typeof presentation.passageText === "string" && presentation.passageText) ||
    (typeof presentation.passage === "string" && presentation.passage) ||
    "";
  if (examSlug === "english" && presentation.material?.passageTextIsTranscript && presentation.passageText?.trim()) {
    return { stem: `${stem}\n\n${presentation.passageText}`, passage: "" };
  }
  return { stem, passage };
}
