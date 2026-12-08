// Cloudflare Workers(OpenNext) 빌드 설정. Vercel 빌드에는 쓰이지 않는다.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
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

const guardedIncrementalCache: typeof r2IncrementalCache = {
  name: "r2-incremental-cache-guarded",
  get: (...args) => r2IncrementalCache.get(...args),
  set: async (...args) => {
    if (requestMissedData()) return;
    return r2IncrementalCache.set(...args);
  },
  delete: (...args) => r2IncrementalCache.delete(...args),
} as typeof r2IncrementalCache;

const config = defineCloudflareConfig({
  // ISR(revalidate) 페이지와 revalidatePath 를 Vercel 과 같게 돌린다.
  incrementalCache: guardedIncrementalCache,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 4 }),
  enableCacheInterception: true,
});

// Turbopack 은 경로마다 같은 코드를 따로 묶어 서버 코드가 커진다. Cloudflare 는 webpack 으로 빌드한다(워커 압축 10MB 한도).
config.buildCommand = "npx next build --webpack && node scripts/verify-release-routes.mjs";

export default config;
