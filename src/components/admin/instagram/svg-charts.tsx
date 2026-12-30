import { formatHourIST, formatIN } from "@/lib/instagram/format";

export function DailyViewsChart({ daily }: { daily: [string, number][] }) {
  if (daily.length === 0) {
    return <p className="font-sans text-xs text-content-faint">No finished IST days recorded yet.</p>;
  }

  const maxVal = Math.max(1, ...daily.map(([, v]) => v));
  const width = 640;
  const height = 180;
  const padBottom = 24;
  const plotH = height - padBottom - 10;
  const barW = Math.max(6, Math.floor((width - 16) / daily.length) - 4);
  const step = (width - 16) / daily.length;

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label={`Daily Instagram views across ${daily.length} IST days`}
      >
        {daily.map(([day, val], i) => {
          const h = Math.max(2, Math.round((val / maxVal) * plotH));
          const x = 8 + i * step + (step - barW) / 2;
          const y = plotH + 10 - h;
          const showLabel = daily.length <= 10 || i === 0 || i === daily.length - 1 || i % Math.ceil(daily.length / 6) === 0;
          return (
            <g key={day}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={2}
                className="fill-accent/80 hover:fill-accent transition-colors motion-reduce:transition-none"
              >
                <title>{`${day}: ${formatIN(val)} views`}</title>
              </rect>
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-current text-[10px] font-mono text-content-faint"
                >
                  {day.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <details className="rounded border border-rule bg-surface px-3 py-2 text-xs">
        <summary className="cursor-pointer font-sans text-content-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          View daily numbers as text ({daily.length} days)
        </summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-content-soft sm:grid-cols-4">
          {daily.map(([day, val]) => (
            <li key={day} className="flex justify-between">
              <span>{day}</span>
              <span className="text-content">{formatIN(val)}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function HourlyBarChart({
  data,
  valueKey,
  label,
  highlightHours = [],
}: {
  data: Array<{ hour: number; views: number | null; likes: number | null; comments: number | null }>;
  valueKey: "views" | "likes";
  label: string;
  highlightHours?: number[];
}) {
  const known = data.map((d) => d[valueKey]).filter((v): v is number => v !== null);
  if (known.length === 0) {
    return <p className="font-sans text-xs text-content-faint">Waiting for at least one full 24-hour IST cycle.</p>;
  }

  const maxVal = Math.max(1, ...known);
  const width = 640;
  const height = 160;
  const plotH = height - 28;
  const step = (width - 16) / 24;
  const barW = Math.max(8, step - 4);
  const highlightSet = new Set(highlightHours);

  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={label}>
        {data.map((d) => {
          const val = d[valueKey];
          const x = 8 + d.hour * step + (step - barW) / 2;
          const h = val !== null ? Math.max(2, Math.round((val / maxVal) * plotH)) : 0;
          const y = plotH + 6 - h;
          const isHot = highlightSet.has(d.hour);
          return (
            <g key={d.hour}>
              {val !== null ? (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={2}
                  className={isHot ? "fill-accent" : "fill-content/30 hover:fill-content/60"}
                >
                  <title>{`${formatHourIST(d.hour)}: ${formatIN(val)} avg ${valueKey}`}</title>
                </rect>
              ) : (
                <line x1={x} y1={plotH + 6} x2={x + barW} y2={plotH + 6} className="stroke-rule" strokeWidth={2} />
              )}
              {d.hour % 3 === 0 && (
                <text
                  x={x + barW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-current text-[10px] font-mono text-content-faint"
                >
                  {d.hour}h
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <details className="rounded border border-rule bg-surface px-3 py-2 text-xs">
        <summary className="cursor-pointer font-sans text-content-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          View hourly {valueKey} table
        </summary>
        <ul className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 font-mono text-[11px] text-content-soft sm:grid-cols-6">
          {data.map((d) => (
            <li key={d.hour} className="flex justify-between">
              <span>{formatHourIST(d.hour)}</span>
              <span className="text-content">{formatIN(d[valueKey])}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function ReelTrailChart({ trail }: { trail: [string, number][] }) {
  if (trail.length < 2) {
    return (
      <p className="font-sans text-xs text-content-faint">
        Growth chart appears once at least two daily readings are stored.
      </p>
    );
  }

  const minVal = Math.min(...trail.map(([, v]) => v));
  const maxVal = Math.max(...trail.map(([, v]) => v));
  const span = Math.max(1, maxVal - minVal);
  const width = 560;
  const height = 140;
  const padX = 12;
  const padY = 14;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = trail
    .map(([, val], idx) => {
      const x = padX + (idx / (trail.length - 1)) * plotW;
      const y = padY + plotH - ((val - minVal) / span) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Reel view growth across ${trail.length} days`}
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className="text-accent"
          points={points}
        />
        {trail.map(([day, val], idx) => {
          const x = padX + (idx / (trail.length - 1)) * plotW;
          const y = padY + plotH - ((val - minVal) / span) * plotH;
          return (
            <circle key={day} cx={x} cy={y} r={3} className="fill-accent">
              <title>{`${day}: ${formatIN(val)} views`}</title>
            </circle>
          );
        })}
      </svg>

      <details className="rounded border border-rule bg-surface px-3 py-2 text-xs">
        <summary className="cursor-pointer font-sans text-content-soft">
          View growth readings as text ({trail.length} days)
        </summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-content-soft sm:grid-cols-4">
          {trail.map(([day, val]) => (
            <li key={day} className="flex justify-between">
              <span>{day}</span>
              <span className="text-content">{formatIN(val)}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
