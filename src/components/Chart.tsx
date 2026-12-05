import type { AnalyticsDay } from "../types";
import { fmtMoney } from "../lib/format";

export function RevenueChart({
  days,
  height = 190,
}: {
  days: AnalyticsDay[];
  height?: number;
}) {
  if (!days.length) {
    return <div className="chart chart--empty">Нет данных за период</div>;
  }

  const width = 760;
  const pad = 8;
  const values = days.map((day) => day.earned?.amount_minor ?? 0);
  const max = Math.max(1, ...values);
  const gap = days.length > 24 ? 3 : days.length > 14 ? 5 : 8;
  const maxBarWidth = days.length === 1 ? 56 : 96;
  const barWidth = Math.min(
    maxBarWidth,
    Math.max(2, (width - pad * 2 - gap * (days.length - 1)) / days.length),
  );
  const totalWidth = barWidth * days.length + gap * (days.length - 1);
  const offsetX = (width - totalWidth) / 2;

  return (
    <div className="chart">
      <svg
        className="chart__svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Динамика дохода"
      >
        <defs>
          <linearGradient id="bar-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2ee6a0" />
            <stop offset="100%" stopColor="#0a8f5e" />
          </linearGradient>
          <linearGradient id="bar-fill-dim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a2a30" />
            <stop offset="100%" stopColor="#202024" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((t) => (
          <line
            key={t}
            x1={pad}
            x2={width - pad}
            y1={height - t * (height - 12)}
            y2={height - t * (height - 12)}
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="3 5"
          />
        ))}

        {values.map((value, index) => {
          const ratio = value / max;
          const barHeight = value > 0 ? Math.max(4, ratio * (height - 14)) : 3;
          const x = offsetX + index * (barWidth + gap);
          const y = height - barHeight;
          const day = days[index];
          const tooltip = `${day.date}: ${fmtMoney(day.earned, { compact: true })} · ${day.sales ?? 0} продаж`;
          return (
            <g key={day.date ?? index}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={Math.min(4, barWidth / 2)}
                fill={value > 0 ? "url(#bar-fill)" : "url(#bar-fill-dim)"}
                className="chart__bar"
              >
                <title>{tooltip}</title>
              </rect>
            </g>
          );
        })}
      </svg>
      <div
        className={
          days.length === 1 ? "chart__axis chart__axis--single" : "chart__axis"
        }
      >
        <span>{days[0]?.date?.slice(5).split("-").reverse().join(".")}</span>
        {days.length > 1 && (
          <span>
            {days[days.length - 1]?.date?.slice(5).split("-").reverse().join(".")}
          </span>
        )}
      </div>
    </div>
  );
}
