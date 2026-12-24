import { daysBetween, formatDate } from "@/lib/dates.ts";

const W = 300;
const H = 120;
const PAD = { left: 28, right: 16, top: 14, bottom: 24 };

/** Weight over time. Points show their value on hover or focus; the timeline lists them all. */
export function WeightChart({ points, unit }: { points: { date: string; value: number }[]; unit: string }) {
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const values = points.map((p) => p.value);
  const spread = Math.max(Math.max(...values) - Math.min(...values), 2);
  const low = Math.max(0, Math.floor(Math.min(...values) - spread * 0.25));
  const high = Math.ceil(Math.max(...values) + spread * 0.25);
  const span = daysBetween(first.date, last.date) || 1;

  const x = (date: string) => PAD.left + (daysBetween(first.date, date) / span) * (W - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + ((high - value) / (high - low)) * (H - PAD.top - PAD.bottom);

  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label={`Weight from ${first.value} ${unit} on ${formatDate(first.date)} to ${last.value} ${unit} on ${formatDate(last.date)}`}
    >
      {[low, high].map((v) => (
        <g key={v}>
          <line className="grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
          <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <text x={PAD.left} y={H - 6}>
        {formatDate(first.date)}
      </text>
      <text x={W - PAD.right} y={H - 6} textAnchor="end">
        {formatDate(last.date)}
      </text>
      <polyline className="line" points={points.map((p) => `${x(p.date)},${y(p.value)}`).join(" ")} />
      {points.map((p) => {
        const tipX = Math.min(Math.max(x(p.date), PAD.left + 62), W - PAD.right - 62);
        const above = y(p.value) > 48;
        const tipY = above ? y(p.value) - 34 : y(p.value) + 12;
        const label = `${p.value} ${unit}, ${formatDate(p.date)}`;
        return (
          <g key={p.date + p.value} className="point" tabIndex={0} role="img" aria-label={label}>
            <circle className="hit" cx={x(p.date)} cy={y(p.value)} r={14} />
            <circle className="dot" cx={x(p.date)} cy={y(p.value)} r={4.5} />
            <g className="tip" aria-hidden="true">
              <rect x={tipX - 66} y={tipY} width={132} height={22} rx={4} />
              <text x={tipX} y={tipY + 15} textAnchor="middle">
                {label}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
