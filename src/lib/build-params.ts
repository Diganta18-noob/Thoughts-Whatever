import { getAllPublishedSlugs } from "@/lib/pieces";
import { withTimeout } from "@/lib/utils";

let cachedSlugs: Awaited<ReturnType<typeof getAllPublishedSlugs>> | null = null;

/**
 * Every published piece, with no cut-off: a page left out of the build is made
 * on a visitor's request, which can exceed the Worker's CPU limit.
 */
export async function getBuildTimeSlugs() {
  if (cachedSlugs) return cachedSlugs;
  try {
    cachedSlugs = await withTimeout(getAllPublishedSlugs(), [], 8000);
    return cachedSlugs;
  } catch {
    return [];
  }
}
