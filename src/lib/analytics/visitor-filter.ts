/**
 * Decides which incoming analytics events are real readers.
 *
 * Crawlers, link-preview fetchers and headless browsers execute JavaScript too,
 * and the site's own editor previews every piece many times a day. Counting
 * either inflates views, drags completion rates down and puts data-centre
 * towns (Sandston VA, Fort Worth TX…) on the audience map.
 */

const BOT_UA =
  /bot|crawl|spider|slurp|preview|fetch|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|python|curl|wget|axios|node-fetch|go-http|java\/|okhttp|scrapy|phantom|selenium|puppeteer|playwright|facebookexternalhit|whatsapp|telegram|discord|slack|skype|vercel/i;

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true; // real browsers always send one
  return BOT_UA.test(userAgent);
}

/** A browser holding an admin session belongs to the editor, not a reader. */
export function isAdminBrowser(cookieHeader: string | null | undefined): boolean {
  if (!cookieHeader) return false;
  return /(?:^|;\s*)(tw_refresh|tw_access|tw_session)=/.test(cookieHeader);
}

/** Vercel sends geo headers URL-encoded ("Fort%20Worth"). */
export function decodeGeoHeader(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value).trim() || null;
  } catch {
    return value.trim() || null;
  }
}
