/**
 * Runtime detection shared by code that behaves differently on Cloudflare
 * Workers, Vercel functions and a plain Node process.
 */

type WorkersContext = {
  env: Record<string, unknown> & {
    HYPERDRIVE?: { connectionString: string };
    ASSETS?: { fetch(input: string | URL | Request): Promise<Response> };
  };
  ctx: { waitUntil(promise: Promise<unknown>): void };
  cf?: { country?: string; region?: string; city?: string };
};

export function isWorkers(): boolean {
  return globalThis.navigator?.userAgent === "Cloudflare-Workers";
}

/** True where the project directory is read-only and local files do not persist. */
export function isServerless(): boolean {
  return isWorkers() || !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME;
}

/**
 * The current request's bindings, or undefined outside a Workers request.
 *
 * Same lookup as OpenNext's getCloudflareContext(), without pulling that
 * package into the Node build or throwing when there is no context.
 */
export function workersContext(): WorkersContext | undefined {
  return (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] as
    | WorkersContext
    | undefined;
}

/**
 * Lets un-awaited work finish. Workers cancels anything still pending once the
 * response is sent, which would silently drop audit entries.
 */
export function runAfterResponse(task: Promise<unknown>): void {
  const settled = task.catch((error) => console.error("[Background task] failed:", error));
  if (isWorkers()) workersContext()?.ctx.waitUntil(settled);
}

/**
 * Client IP. Cloudflare appends to a caller-supplied X-Forwarded-For, so its
 * first entry can be forged there; only CF-Connecting-IP is trustworthy.
 */
export function clientIp(headers: Pick<Headers, "get">): string | undefined {
  if (isWorkers()) return headers.get("cf-connecting-ip")?.trim() || undefined;
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    undefined
  );
}
