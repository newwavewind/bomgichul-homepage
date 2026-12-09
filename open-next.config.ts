// Cloudflare Workers(OpenNext) 빌드 설정. Vercel 빌드에는 쓰이지 않는다.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

/**
 * R2 ISR 캐시에 쓰기 전에, 이 요청이 미리 읽지 않은 src/data 묶음을 만났는지 본다.
 * 만났다면 화면이 틀렸을 수 있으므로(예: 코드가 오류를 삼키고 404) 캐시에 남기지 않는다.
 * 워커가 묶음을 읽고 다시 그린 결과가 캐시에 들어간다(cloudflare/worker.ts withData).
 */
function requestMissedData(): boolean {
  // src/lib/data-store/state.ts 의 공용 상태. 이 설정 파일은 node 내장 모듈을 못 불러 Symbol 로 바로 읽는다.
  const state = (globalThis as Record<symbol, unknown>)[Symbol.for("bomgichul.data-store")] as
    | { als: { getStore(): { misses: Set<string> } | undefined }; orphanMisses: Set<string> }
    | undefined;
  if (!state) return false;
  return Boolean(state.als.getStore()?.misses.size) || state.orphanMisses.size > 0;
}

// R2 앞에 지역(Cache API) 캐시를 둔다: 같은 지역의 두 번째 요청부터 R2 를 읽지 않는다.
// long-lived: ISR 항목은 revalidate 까지(없으면 30분) 지역 캐시를 쓰고, 태그 캐시(revalidatePath)는 그대로 확인한다.
const regionalIncrementalCache = withRegionalCache(r2IncrementalCache, { mode: "long-lived" });

const guardedIncrementalCache: typeof regionalIncrementalCache = {
  name: "r2-regional-incremental-cache-guarded",
  get: (...args) => regionalIncrementalCache.get(...args),
  set: async (...args) => {
    if (requestMissedData()) return;
    return regionalIncrementalCache.set(...args);
  },
  delete: (...args) => regionalIncrementalCache.delete(...args),
} as typeof regionalIncrementalCache;

const config = defineCloudflareConfig({
  // ISR(revalidate) 페이지와 revalidatePath 를 Vercel 과 같게 돌린다.
  incrementalCache: guardedIncrementalCache,
  queue: doQueue,
  // 태그 값은 지역 캐시에 5초 둔다(Durable Object 왕복을 줄임). revalidatePath 는 최대 5초 늦게 보인다.
  tagCache: doShardedTagCache({ baseShardSize: 4, regionalCache: true, regionalCacheTtlSec: 5 }),
  enableCacheInterception: true,
});

// Turbopack 은 경로마다 같은 코드를 따로 묶어 서버 코드가 커진다. Cloudflare 는 webpack 으로 빌드한다(워커 압축 10MB 한도).
config.buildCommand = "node scripts/cloudflare/next-build.mjs";

export default config;
