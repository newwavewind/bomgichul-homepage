// Cloudflare Workers(OpenNext) 빌드 설정. Vercel 빌드에는 쓰이지 않는다.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

export default defineCloudflareConfig({
  // ISR(revalidate) 페이지와 revalidatePath 를 Vercel 과 같게 돌린다.
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 4 }),
  enableCacheInterception: true,
});
