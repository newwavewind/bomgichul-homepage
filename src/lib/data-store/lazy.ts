/**
 * Cloudflare 빌드에서 src/data/*.json 의 default export 자리에 들어가는 지연 객체.
 * 뿌리 객체만 Proxy 이고, 그 안의 값(배열·객체)은 진짜 JSON 값이 그대로 나온다.
 * 자세한 흐름은 ./state.ts 머리말.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { DataNotLoadedError, dataStoreState, peekData, rememberData } from "./state";

function projectRoot(): string {
  return (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? ".";
}

/** 묶음 하나를 동기로 꺼낸다. Node(빌드 중 미리 그리기·테스트)는 파일을 읽고, Workers 는 미리 읽은 것만. */
export function resolveData(key: string): unknown {
  const found = peekData(key);
  if (found) return found.value;
  const state = dataStoreState();
  if (state.mode === "workers") {
    const scope = state.als.getStore();
    if (scope) scope.misses.add(key);
    else state.orphanMisses.add(key);
    const recent = (state.recentMisses ??= new Set());
    recent.delete(key);
    recent.add(key);
    if (recent.size > 200) recent.delete(recent.values().next().value as string);
    throw new DataNotLoadedError(key);
  }
  // "@data/…" 는 저장소 뿌리의 data/, "@code/…" 는 export-code-data.mjs 가 만든 .r2-code-data/…json,
  // 나머지는 src/data/ (cloudflare/data-stub-loader.cjs·code-data-loader.cjs)
  const relative = key.startsWith("@data/")
    ? ["data", key.slice(6)]
    : key.startsWith("@code/")
      ? [".r2-code-data", `${key.slice(6)}.json`]
      : ["src", "data", key];
  const text = readFileSync(
    /* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ projectRoot(), ...relative),
    "utf8",
  );
  const value = JSON.parse(text);
  rememberData(key, value, text.length);
  return value;
}

export function lazyData(key: string, kind: "array" | "object"): unknown {
  const target: object = kind === "array" ? [] : {};
  const real = () => resolveData(key) as object;
  return new Proxy(target, {
    get(_target, property) {
      const value = real();
      const result = Reflect.get(value, property, value);
      // 배열 메서드는 진짜 값에 묶어 Proxy 를 거치지 않게 한다(큰 배열 순회가 느려지지 않게).
      return kind === "array" && typeof result === "function" && property !== "constructor"
        ? result.bind(value)
        : result;
    },
    set(_target, property, newValue) {
      const value = real();
      return Reflect.set(value, property, newValue, value);
    },
    has(_target, property) {
      return Reflect.has(real(), property);
    },
    deleteProperty(_target, property) {
      return Reflect.deleteProperty(real(), property);
    },
    ownKeys() {
      return Reflect.ownKeys(real());
    },
    getOwnPropertyDescriptor(_target, property) {
      const descriptor = Reflect.getOwnPropertyDescriptor(real(), property);
      // 배열 length 처럼 빈 target 에도 있는 고정 속성 말고는 configurable 로 알려야 Proxy 규칙에 맞는다.
      if (descriptor && !Reflect.getOwnPropertyDescriptor(target, property)) descriptor.configurable = true;
      return descriptor;
    },
    getPrototypeOf() {
      return Reflect.getPrototypeOf(real());
    },
  });
}
