import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

// R2 holds rendered pages, the queue handles timed revalidation, and D1 records
// revalidatePath() calls so an edit in the admin reaches readers at once.
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  tagCache: d1NextTagCache,
  // Sends stored pages without starting the Next.js server, which alone uses more
  // than the free plan's 10 ms of CPU. Must be off if PPR is ever turned on.
  enableCacheInterception: true,
});
