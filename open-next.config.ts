import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

// KV holds rendered pages, the queue handles timed revalidation, and the tag cache
// records revalidatePath() calls so an edit in the admin reaches readers at once.
// All three are free without a payment card. R2 would need one.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  queue: doQueue,
  // One shard, so a page view costs one of the 100,000 free Durable Object requests a day.
  tagCache: doShardedTagCache({ baseShardSize: 1 }),
  // Sends stored pages without starting the Next.js server, which alone uses more
  // than the free plan's 10 ms of CPU. Must be off if PPR is ever turned on.
  enableCacheInterception: true,
});
