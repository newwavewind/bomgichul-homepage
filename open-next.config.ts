// Cloudflare Workers(OpenNext) 빌드 설정. Vercel 빌드에는 쓰이지 않는다.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

const config = defineCloudflareConfig({
  // ISR(revalidate) 페이지와 revalidatePath 를 Vercel 과 같게 돌린다.
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 4 }),
  enableCacheInterception: true,
});

// Turbopack 은 경로마다 같은 코드를 따로 묶어 서버 코드가 커진다. Cloudflare 는 webpack 으로 빌드한다(워커 압축 10MB 한도).
config.buildCommand = "npx next build --webpack && node scripts/verify-release-routes.mjs";

export default config;
