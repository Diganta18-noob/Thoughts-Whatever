const inNumber = new Intl.NumberFormat("en-IN");
const inDecimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

const istDateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const istDate = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const istTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Format a number with Indian grouping (e.g. 6,38,879). Returns "—" for unknown. */
export function formatIN(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return inNumber.format(Math.round(value));
}

/** Format a signed delta (+1,240 / -12). Returns "—" for unknown. */
export function formatSignedIN(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value);
  if (rounded > 0) return `+${inNumber.format(rounded)}`;
  return inNumber.format(rounded);
}

/** Format a decimal with Indian grouping. Returns "—" for unknown. */
export function formatDecimalIN(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return inDecimal.format(value);
}

/** Format a ratio (0..1) as a percentage. Returns "—" for unknown. */
export function formatPct(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "—";
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** Format a 0..100 percentage directly. Returns "—" for unknown. */
export function formatPct100(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

/** Format seconds into m:ss or Ns. Returns "—" for unknown. */
export function formatSeconds(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return "—";
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}

/** Format Unix seconds in India Standard Time. */
export function formatIST(unixSeconds: number | null | undefined): string {
  if (unixSeconds === null || unixSeconds === undefined || !Number.isFinite(unixSeconds)) return "—";
  return `${istDateTime.format(new Date(unixSeconds * 1000))} IST`;
}

export function formatISTDate(unixSeconds: number | null | undefined): string {
  if (unixSeconds === null || unixSeconds === undefined || !Number.isFinite(unixSeconds)) return "—";
  return istDate.format(new Date(unixSeconds * 1000));
}

export function formatISTTime(unixSeconds: number | null | undefined): string {
  if (unixSeconds === null || unixSeconds === undefined || !Number.isFinite(unixSeconds)) return "—";
  return `${istTime.format(new Date(unixSeconds * 1000))} IST`;
}

export function formatHourIST(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${period}`;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function truncateGraphemes(text: string, limit: number): string {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter("bn", { granularity: "grapheme" });
    const parts = Array.from(segmenter.segment(text), (s) => s.segment);
    if (parts.length <= limit) return text;
    return `${parts.slice(0, Math.max(1, limit - 1)).join("").trimEnd()}…`;
  }
  return text;
}
