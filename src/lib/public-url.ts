/**
 * Whether the server may send a request to an address someone typed in.
 *
 * Only `https` addresses with an ordinary domain name pass. `URL` has already
 * turned disguised forms such as `https://2130706433` into a plain IP address,
 * so refusing every IP address covers private ones too. A domain can still
 * resolve to a private address; on Workers, `global_fetch_strictly_public`
 * keeps such a request off the internal network.
 */
export function isPublicHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;

  const host = url.hostname.replace(/\.$/, "");
  const isIp = host.startsWith("[") || /^[\d.]+$/.test(host);
  return !isIp && host.includes(".") && !/\.(localhost|local|internal|lan|home|arpa)$/.test(host);
}
