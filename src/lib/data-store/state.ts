/**
 * Cloudflare Workers 에서 src/data/*.json 을 서버 코드에 묶지 않고 R2 에서 읽기 위한 공용 상태.
 *
 * - Cloudflare 빌드(NEXT_PUBLIC_HOSTING=cloudflare)에서만 src/data/*.json import 가
 *   cloudflare/data-stub-loader.cjs 를 거쳐 lazyData(...) 로 바뀐다(next.config.ts 의 turbopack.rules).
 * - Vercel 빌드는 이 파일을 쓰지 않는다. 예전처럼 JSON 이 번들에 들어간다.
 * - 워커(cloudflare/worker.ts)가 요청마다 필요한 묶음을 R2 에서 미리 읽어(preload) 이 상태에 넣고,
 *   lazyData 는 그것을 동기로 꺼낸다. 미리 읽지 않은 묶음을 만나면 misses 에 적고 오류를 던진다.
 *   워커는 그 묶음을 읽어 요청을 다시 처리한다(GET), 그리고 경로별로 기억해 다음부터 미리 읽는다.
 *
 * 워커 번들과 Next 번들이 서로 다른 모듈 사본을 가지므로 globalThis 의 Symbol 하나로 상태를 나눈다.
 */
import { AsyncLocalStorage } from "node:async_hooks";

export type DataRequestScope = {
  /** 이 요청이 쓰는 묶음(강한 참조 — 요청 중에 전역 캐시에서 밀려나도 안전) */
  loaded: Map<string, unknown>;
  /** 미리 읽지 않아 못 꺼낸 묶음 */
  misses: Set<string>;
};

export type DataStoreState = {
  /** "workers" 면 파일 시스템이 없어 미리 읽은 것만 꺼낼 수 있다. */
  mode: "workers" | "node";
  als: AsyncLocalStorage<DataRequestScope>;
  /** 전역 LRU(삽입 순서 = 최근 사용 순서) */
  cache: Map<string, { value: unknown; bytes: number }>;
  cachedBytes: number;
  budgetBytes: number;
  /** 요청 범위 밖(분리된 비동기 작업 등)에서 못 꺼낸 묶음. 워커가 다음 시도 때 함께 읽는다. */
  orphanMisses: Set<string>;
  /** 최근에 못 꺼낸 묶음(요청 범위와 상관없이, 최대 200개). 기록이 요청에 안 남은 채 500 이 나면 워커가 이것을 읽고 다시 처리한다. */
  recentMisses?: Set<string>;
};

const KEY = Symbol.for("bomgichul.data-store");

export function dataStoreState(): DataStoreState {
  const holder = globalThis as unknown as Record<symbol, DataStoreState | undefined>;
  return (holder[KEY] ??= {
    mode: "node",
    als: new AsyncLocalStorage<DataRequestScope>(),
    cache: new Map(),
    cachedBytes: 0,
    budgetBytes: 40 * 1024 * 1024,
    orphanMisses: new Set(),
    recentMisses: new Set(),
  });
}

export class DataNotLoadedError extends Error {
  constructor(readonly key: string) {
    super(`src/data/${key} 를 미리 읽지 않았다(Cloudflare). 워커가 읽은 뒤 다시 처리한다.`);
    this.name = "DataNotLoadedError";
  }
}

/** 전역 캐시에 넣고 예산을 넘으면 오래된 것부터 뺀다. */
export function rememberData(key: string, value: unknown, bytes: number) {
  const state = dataStoreState();
  const previous = state.cache.get(key);
  if (previous) {
    state.cache.delete(key);
    state.cachedBytes -= previous.bytes;
  }
  state.cache.set(key, { value, bytes });
  state.cachedBytes += bytes;
  for (const [oldKey, entry] of state.cache) {
    if (state.cachedBytes <= state.budgetBytes || oldKey === key) break;
    state.cache.delete(oldKey);
    state.cachedBytes -= entry.bytes;
  }
}

/** 동기로 꺼낸다. 요청 범위 → 전역 캐시 순. 없으면 undefined. */
export function peekData(key: string): { value: unknown } | undefined {
  const state = dataStoreState();
  const scope = state.als.getStore();
  if (scope?.loaded.has(key)) return { value: scope.loaded.get(key) };
  const entry = state.cache.get(key);
  if (!entry) return undefined;
  // 최근 사용으로 올린다.
  state.cache.delete(key);
  state.cache.set(key, entry);
  scope?.loaded.set(key, entry.value);
  return { value: entry.value };
}
