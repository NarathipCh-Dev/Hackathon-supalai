"use client";

import React, { useEffect, useRef, useState } from "react";

export interface TrendPoint {
  label: string;
  value: number;
  baseline?: number;
}

export interface BarItem {
  key: string;
  label: string;
  value: number;
  sublabel?: string;
}

/**
 * Smooth ease-out count-up animation for Talmo KPI figures (Video 1 00:01 -> 00:03!)
 */
export function AnimatedNumber({
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    function tick(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString("en-US");

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * 99% Talmo Monochrome Area Spline Chart (Video 1 left chart:
 * 4 crisp horizontal reference lines, solid matte charcoal spline,
 * soft flat editorial gray fill, dashed comparison curve, and interactive hover!)
 */
export function MonochromeAreaChart({
  title,
  subtitle,
  unit = "%",
  points,
  maxOverride,
}: {
  title: string;
  subtitle: string;
  unit?: string;
  points: TrendPoint[];
  maxOverride?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const height = 248;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 34;

  const safePoints =
    points.length >= 2
      ? points
      : [
          { label: "W1", value: 40, baseline: 30 },
          { label: "W2", value: 60, baseline: 45 },
        ];

  const rawMax = Math.max(
    1,
    ...safePoints.map((p) => Math.max(p.value, p.baseline ?? 0))
  );
  const maxVal = maxOverride ?? Math.ceil(rawMax * 1.15);

  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const coords = safePoints.map((p, i) => {
    const x = padL + (i / (safePoints.length - 1)) * plotW;
    const y = padT + plotH - (Math.min(p.value, maxVal) / maxVal) * plotH;
    const by =
      p.baseline !== undefined
        ? padT + plotH - (Math.min(p.baseline, maxVal) / maxVal) * plotH
        : null;
    return { x, y, by, ...p };
  });

  function smoothPath(pts: Array<{ x: number; y: number }>) {
    if (pts.length === 0) return "";
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${mx} ${p0.y.toFixed(1)}, ${mx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(
        1
      )} ${p1.y.toFixed(1)}`;
    }
    return d;
  }

  const linePath = smoothPath(coords);
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const baselineCoords = coords
    .filter((c) => c.by !== null)
    .map((c) => ({ x: c.x, y: c.by as number }));
  const baselinePath =
    baselineCoords.length >= 2 ? smoothPath(baselineCoords) : "";

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;
  const yTicks = [
    0,
    Math.round(maxVal * 0.33),
    Math.round(maxVal * 0.66),
    maxVal,
  ];

  // Show ~6 evenly spaced X-axis labels just like Talmo (31 Aug, 14 Sept, 28 Sept, ...)
  const labelStride = Math.max(1, Math.floor((coords.length - 1) / 5));

  return (
    <div className="talmo-card p-6">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#121212] dark:text-white">
            {title}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#7A7A74] dark:text-neutral-400">
            {subtitle}
          </p>
        </div>
        {activePoint && (
          <div className="rounded-full bg-[#111111] px-3 py-1 text-[11.5px] font-semibold text-white tabular-nums shadow-xs dark:bg-white dark:text-[#111111]">
            {activePoint.label} · {activePoint.value}
            {unit}
            {activePoint.baseline !== undefined &&
              ` (เป้า ${activePoint.baseline}${unit})`}
          </div>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[238px] w-full overflow-visible"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="talmoEditorialFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.09" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {/* 4 Subtle horizontal gridlines */}
          {yTicks.map((tick, idx) => {
            const y = padT + plotH - (tick / maxVal) * plotH;
            return (
              <g key={`${tick}-${idx}`}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  className="stroke-black/[0.06] dark:stroke-white/[0.07]"
                  strokeWidth="1"
                />
                <text
                  x={padL - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#8E8E88] text-[10.5px] tabular-nums dark:fill-neutral-500"
                >
                  {tick}
                  {unit}
                </text>
              </g>
            );
          })}

          {/* Soft Editorial Gray Fill */}
          <path
            d={areaPath}
            className="text-[#121212] transition-all duration-500 dark:text-emerald-400"
            fill="url(#talmoEditorialFill)"
          />

          {/* Dashed Comparison Curve (Talmo 00:01 signature!) */}
          {baselinePath && (
            <path
              d={baselinePath}
              fill="none"
              className="stroke-[#686862] transition-all duration-500 dark:stroke-neutral-500"
              strokeWidth="1.25"
              strokeDasharray="3.5 3.5"
            />
          )}

          {/* Crisp Solid Charcoal Spline */}
          <path
            d={linePath}
            fill="none"
            className="stroke-[#141414] transition-all duration-500 dark:stroke-white"
            strokeWidth="1.75"
            strokeLinecap="round"
          />

          {/* Interactive Hover Vertical Crosshair + Dot */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padT}
                y2={padT + plotH}
                className="stroke-black/20 dark:stroke-white/25"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4.5"
                className="fill-[#111111] stroke-white dark:fill-[#1DB954] dark:stroke-[#14161A]"
                strokeWidth="2.2"
              />
            </g>
          )}

          {/* X-axis Labels + Hover Hit Columns */}
          {coords.map((c, i) => {
            const sliceW = plotW / Math.max(coords.length - 1, 1);
            const showLabel =
              i === 0 ||
              i === coords.length - 1 ||
              i % labelStride === 0 ||
              hoverIdx === i;
            return (
              <g key={`${c.label}-${i}`}>
                {showLabel && (
                  <text
                    x={c.x}
                    y={height - 8}
                    textAnchor={
                      i === 0
                        ? "start"
                        : i === coords.length - 1
                        ? "end"
                        : "middle"
                    }
                    className={`text-[10.5px] transition-colors ${
                      hoverIdx === i
                        ? "fill-[#111111] font-semibold dark:fill-white"
                        : "fill-[#8E8E88] dark:fill-neutral-500"
                    }`}
                  >
                    {c.label}
                  </text>
                )}
                <rect
                  x={c.x - sliceW / 2}
                  y={padT}
                  width={sliceW}
                  height={plotH + padB}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * 99% Talmo Monochrome 12-Bar Chart ("By week · Hover a bar to read it" — Video 1 right chart:
 * 3 faint horizontal gridlines with Y-axis labels, 6 or 12 slim rounded-top bars,
 * resting neutral gray #747470, latest or hovered bar solid pitch black #111111!)
 */
export function MonochromeBarChart({
  title,
  subtitle,
  unit = "",
  items,
  onSelectBar,
}: {
  title: string;
  subtitle: string;
  unit?: string;
  items: BarItem[];
  onSelectBar?: (key: string) => void;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const maxVal = Math.max(1, ...items.map((it) => it.value));
  const midVal = Math.round(maxVal / 2);
  const activeItem = items.find((it) => it.key === hoveredKey) ?? null;

  return (
    <div className="talmo-card flex flex-col justify-between p-6">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#121212] dark:text-white">
            {title}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#7A7A74] dark:text-neutral-400">
            {activeItem
              ? `${activeItem.sublabel || activeItem.label}: ${activeItem.value}${unit}`
              : subtitle}
          </p>
        </div>
        {activeItem && (
          <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[11.5px] font-semibold text-white tabular-nums dark:bg-[#1DB954] dark:text-neutral-950">
            {activeItem.value}
            {unit}
          </span>
        )}
      </div>

      {/* Chart Area with 3 horizontal gridlines + Y-axis labels (EXACT Video 1!) */}
      <div className="relative mt-2 flex h-[226px] items-end pl-10 pb-6">
        {/* Horizontal Gridlines & Left Labels */}
        {[
          { val: maxVal, top: "0%" },
          { val: midVal, top: "50%" },
          { val: 0, top: "100%" },
        ].map((line) => (
          <div
            key={line.top}
            style={{ top: line.top }}
            className="pointer-events-none absolute inset-x-0 flex items-center"
          >
            <span className="w-8 -translate-y-1/2 pr-2 text-right text-[10px] text-[#8E8E88] tabular-nums dark:fill-neutral-500">
              {line.val}
              {unit}
            </span>
            <div className="h-px flex-1 bg-black/[0.06] dark:bg-white/[0.07]" />
          </div>
        ))}

        {/* Slim Rounded-Top Vertical Bars */}
        <div className="relative z-10 flex h-full w-full items-end gap-[7px] pl-1">
          {items.map((item, idx) => {
            const pct = Math.max(8, Math.round((item.value / maxVal) * 100));
            const isHovered = hoveredKey === item.key;
            const isLatest = hoveredKey === null && idx === items.length - 1;
            const isBlack = isHovered || isLatest;

            return (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => setHoveredKey(item.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => onSelectBar?.(item.key)}
                className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
              >
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-t-[6px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isBlack
                      ? "bg-[#111111] dark:bg-white"
                      : "bg-[#767672] group-hover:bg-[#111111] dark:bg-white/28 dark:group-hover:bg-white"
                  }`}
                />
                <span
                  className={`absolute -bottom-6 text-[10px] tabular-nums transition-colors ${
                    isBlack
                      ? "font-semibold text-[#111111] dark:text-white"
                      : "text-[#8E8E88] dark:text-neutral-500"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
