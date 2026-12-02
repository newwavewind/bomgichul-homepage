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
