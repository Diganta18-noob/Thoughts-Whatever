import { unstable_cache } from "next/cache";
import { getFilterFacets } from "@/lib/pieces";

/**
 * The archive's filter menu, shared between requests.
 *
 * A filtered archive URL is rendered on every visit, and four of its queries
 * only rebuild this menu, which is the same for every filter. Crawlers walking
 * the filter combinations used 82% of a day's Hyperdrive queries that way.
 *
 * Call it only while rendering `/archive`: Next.js then drops the entry on
 * `revalidatePath("/archive")`, which every admin edit already triggers. The
 * hour covers writes that skip it, such as scripts and imports.
 */
export const getArchiveFacets = unstable_cache(() => getFilterFacets(), ["archive-facets-v2"], {
  revalidate: 3600,
});
