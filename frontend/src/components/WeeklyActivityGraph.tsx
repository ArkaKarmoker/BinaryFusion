"use client";

import { useId, useState } from "react";
import { motion } from "motion/react";

export interface WeeklyActivityPoint {
  date: string;
  day: string;
  count: number;
}

interface Props {
  data: WeeklyActivityPoint[];
}

/**
 * Monotone cubic Hermite spline path (Fritsch-Carlson) so the curve stays
 * smooth and never dips below zero between flat zero-value days.
 */
function buildMonotonePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

  const n = pts.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    dy.push(pts[i + 1].y - pts[i].y);
    m.push(dx[i] === 0 ? 0 : dy[i] / dx[i]);
  }

  const tangents: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents.push(0);
    } else {
      tangents.push((m[i - 1] + m[i]) / 2);
    }
  }
  tangents.push(m[n - 2]);

  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const t = 3 / h;
        tangents[i] = t * a * m[i];
        tangents[i + 1] = t * b * m[i];
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const seg = dx[i] / 3;
    const cp1x = pts[i].x + seg;
    const cp1y = pts[i].y + tangents[i] * seg;
    const cp2x = pts[i + 1].x - seg;
    const cp2y = pts[i + 1].y - tangents[i + 1] * seg;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}

export function WeeklyActivityGraph({ data }: Props) {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 560;
  const height = 180;
  const padLeft = 32;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawMax = Math.max(0, ...data.map((d) => d.count));
  const yMax = rawMax <= 4 ? Math.max(4, rawMax) : Math.ceil(rawMax / 2) * 2;
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const coords = data.map((point, i) => {
    const x =
      data.length <= 1 ? padLeft + plotW / 2 : padLeft + (i / (data.length - 1)) * plotW;
    const ratio = yMax > 0 ? point.count / yMax : 0;
    const y = padTop + plotH - ratio * plotH;
    return { ...point, x, y };
  });

  const linePath = buildMonotonePath(coords);
  const baselineY = padTop + plotH;
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
      : "";

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;
  const colWidth = coords.length > 1 ? plotW / (coords.length - 1) : plotW;

  return (
    <div className="relative select-none">
      {/* Floating Tooltip */}
      {activePoint && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-background/95 px-2.5 py-1.5 shadow-lg backdrop-blur-xs transition-all duration-100"
          style={{
            left: `${Math.min(82, Math.max(16, (activePoint.x / width) * 100))}%`,
          }}
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {activePoint.day} · {activePoint.date}
          </div>
          <div className="font-mono text-xs font-extrabold tabular-nums text-foreground">
            {activePoint.count} {activePoint.count === 1 ? "analysis" : "analyses"}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[180px] overflow-visible text-emerald-500"
        role="img"
        aria-label="7-day weekly analysis activity graph"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="85%" stopColor="currentColor" stopOpacity="0.03" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed gridlines + Y-axis labels */}
        {yTicks.map((tick) => {
          const y = padTop + plotH - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray={tick === 0 ? undefined : "3 4"}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-muted-foreground font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        {areaPath && (
          <motion.path
            d={areaPath}
            fill={`url(#${gradientId})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />
        )}

        {/* Smooth Line */}
        {linePath && (
          <motion.path
            d={linePath}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />
        )}

        {/* Hover vertical guide line */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={padTop}
            x2={activePoint.x}
            y2={baselineY}
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* Data points + X-axis labels + invisible hover columns */}
        {coords.map((pt, idx) => {
          const isHovered = hoverIdx === idx;
          return (
            <g key={pt.date}>
              {/* Outer halo when active */}
              {isHovered && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="8"
                  fill="currentColor"
                  fillOpacity="0.18"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 4.5 : pt.count > 0 ? 3.2 : 2.5}
                fill={isHovered || pt.count > 0 ? "currentColor" : "var(--surface)"}
                stroke="currentColor"
                strokeWidth={isHovered ? 2 : 1.75}
                className="transition-all duration-150"
              />
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                className={
                  isHovered
                    ? "fill-foreground font-mono text-[10.5px] font-bold uppercase"
                    : "fill-muted-foreground font-mono text-[10px] font-semibold uppercase"
                }
              >
                {pt.day}
              </text>

              {/* Wide interactive hover target */}
              <rect
                x={pt.x - colWidth / 2}
                y={padTop - 8}
                width={colWidth}
                height={plotH + padBottom + 8}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
