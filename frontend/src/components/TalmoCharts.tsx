"use client";

import React, { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Chip, Paper, Stack, Typography, useTheme } from "@mui/material";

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

/** Smooth ease-out count-up animation for KPI figures */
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

/** MUI 7 Paper + Liquid RAF-Morphed Area Spline Chart (Supalai Navy & Gold) */
export const MonochromeAreaChart = React.memo(function MonochromeAreaChart({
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
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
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

  const targetValues = safePoints.map((p) => Math.min(p.value, maxVal) / maxVal);
  const targetBaselines = safePoints.map((p) =>
    p.baseline !== undefined ? Math.min(p.baseline, maxVal) / maxVal : null
  );
  const targetKey = `${targetValues.map((v) => v.toFixed(3)).join(",")}|${targetBaselines
    .map((v) => (v === null ? "x" : v.toFixed(3)))
    .join(",")}`;

  const [animValues, setAnimValues] = useState<number[]>(targetValues);
  const [animBaselines, setAnimBaselines] = useState<Array<number | null>>(
    targetBaselines
  );
  const prevValsRef = useRef<number[]>(targetValues);
  const prevBasesRef = useRef<Array<number | null>>(targetBaselines);
  const prevKeyRef = useRef<string>(targetKey);

  useEffect(() => {
    // Skip animation entirely on initial mount or identical data (zero wasted RAF frames!)
    if (prevKeyRef.current === targetKey) return;
    prevKeyRef.current = targetKey;

    const resample = (arr: number[], len: number): number[] => {
      if (arr.length === len) return arr;
      if (arr.length === 0) return Array(len).fill(0);
      return Array.from({ length: len }, (_, i) => {
        const pos = (i / Math.max(len - 1, 1)) * (arr.length - 1);
        const lo = Math.floor(pos);
        const hi = Math.min(arr.length - 1, Math.ceil(pos));
        const frac = pos - lo;
        return arr[lo] + (arr[hi] - arr[lo]) * frac;
      });
    };

    const startV = resample(prevValsRef.current, targetValues.length);
    const hasBase = targetBaselines.some((b) => b !== null);
    const prevBaseNums = prevBasesRef.current.map((b, i) =>
      b !== null ? b : prevValsRef.current[i] ?? 0
    );
    const startB = hasBase ? resample(prevBaseNums, targetBaselines.length) : [];

    const duration = 440;
    const t0 = performance.now();
    let rafId = 0;

    function step(now: number) {
      const p = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - p, 4);
      const nextV = targetValues.map((tv, i) => startV[i] + (tv - startV[i]) * e);
      const nextB = targetBaselines.map((tb, i) =>
        tb === null ? null : startB[i] + (tb - startB[i]) * e
      );
      setAnimValues(nextV);
      setAnimBaselines(nextB);
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevValsRef.current = targetValues;
        prevBasesRef.current = targetBaselines;
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  const coords = safePoints.map((p, i) => {
    const x = padL + (i / (safePoints.length - 1)) * plotW;
    const vRatio = animValues[i] ?? targetValues[i] ?? 0;
    const bRatio = animBaselines[i] ?? targetBaselines[i];
    const y = padT + plotH - vRatio * plotH;
    const by =
      bRatio !== null && bRatio !== undefined
        ? padT + plotH - bRatio * plotH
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
  const labelStride = Math.max(1, Math.floor((coords.length - 1) / 5));

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        borderRadius: "20px",
        borderColor: "divider",
        transition: "border-color 220ms ease",
        "&:hover": { borderColor: "rgba(200, 155, 60, 0.35)" },
      }}
    >
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        spacing={2}
        sx={{ mb: 1.5 }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "-0.015em",
              color: isDark ? "#FFFFFF" : "#0D2545",
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
            {subtitle}
          </Typography>
        </Box>
        {activePoint && (
          <Chip
            size="small"
            className="tabular-nums"
            label={`${activePoint.label} · ${activePoint.value}${unit}${
              activePoint.baseline !== undefined
                ? ` (เป้า ${activePoint.baseline}${unit})`
                : ""
            }`}
            sx={{
              bgcolor: isDark ? "#D4AF37" : "#0D2545",
              color: isDark ? "#08182E" : "#F0D588",
              fontSize: 11.5,
              fontWeight: 600,
            }}
          />
        )}
      </Stack>

      <Box sx={{ position: "relative", width: "100%" }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ height: 238, width: "100%", overflow: "visible" }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="supalaiAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={isDark ? "#D4AF37" : "#0D2545"}
                stopOpacity="0.11"
              />
              <stop
                offset="100%"
                stopColor={isDark ? "#D4AF37" : "#0D2545"}
                stopOpacity="0.02"
              />
            </linearGradient>
          </defs>

          {yTicks.map((tick, idx) => {
            const y = padT + plotH - (tick / maxVal) * plotH;
            return (
              <g key={`${tick}-${idx}`}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke={
                    isDark ? "rgba(255,255,255,0.07)" : "rgba(13,37,69,0.07)"
                  }
                  strokeWidth="1"
                />
                <text
                  x={padL - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={isDark ? "#64748B" : "#8E99AA"}
                  fontSize="10.5"
                >
                  {tick}
                  {unit}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#supalaiAreaFill)" />

          {baselinePath && (
            <path
              d={baselinePath}
              fill="none"
              stroke={isDark ? "rgba(139,155,180,0.65)" : "rgba(184,141,49,0.78)"}
              strokeWidth="1.35"
              strokeDasharray="3.5 3.5"
            />
          )}

          <path
            d={linePath}
            fill="none"
            stroke={isDark ? "#E6C567" : "#0D2545"}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padT}
                y2={padT + plotH}
                stroke="rgba(212,175,55,0.5)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="5"
                fill={isDark ? "#F0D588" : "#D4AF37"}
                stroke={isDark ? "#0D1726" : "#0D2545"}
                strokeWidth="2.2"
              />
            </g>
          )}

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
                    fill={
                      hoverIdx === i
                        ? isDark
                          ? "#F0D588"
                          : "#0D2545"
                        : isDark
                        ? "#64748B"
                        : "#8E99AA"
                    }
                    fontWeight={hoverIdx === i ? 600 : 400}
                    fontSize="10.5"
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
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>
      </Box>
    </Paper>
  );
});

/** MUI 7 Paper + 12-Bar Weekly Chart (Supalai Slate-Navy & Gold Highlight) */
export const MonochromeBarChart = React.memo(function MonochromeBarChart({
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
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const maxVal = Math.max(1, ...items.map((it) => it.value));
  const midVal = Math.round(maxVal / 2);
  const activeItem = items.find((it) => it.key === hoveredKey) ?? null;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        borderRadius: "20px",
        borderColor: "divider",
        transition: "border-color 220ms ease",
        "&:hover": { borderColor: "rgba(200, 155, 60, 0.35)" },
      }}
    >
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        spacing={1}
        sx={{ mb: 1.5 }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "-0.015em",
              color: isDark ? "#FFFFFF" : "#0D2545",
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
            {activeItem
              ? `${activeItem.sublabel || activeItem.label}: ${activeItem.value}${unit}`
              : subtitle}
          </Typography>
        </Box>
        {activeItem && (
          <Chip
            size="small"
            className="tabular-nums"
            label={`${activeItem.value}${unit}`}
            sx={{
              bgcolor: isDark ? "#D4AF37" : "#0D2545",
              color: isDark ? "#08182E" : "#F0D588",
              fontSize: 11.5,
              fontWeight: 600,
            }}
          />
        )}
      </Stack>

      <Box
        sx={{
          position: "relative",
          mt: 1,
          height: 226,
          display: "flex",
          alignItems: "flex-end",
          pl: 5,
          pb: 3,
        }}
      >
        {[
          { val: maxVal, top: "0%" },
          { val: midVal, top: "50%" },
          { val: 0, top: "100%" },
        ].map((line) => (
          <Box
            key={line.top}
            sx={{
              pointerEvents: "none",
              position: "absolute",
              left: 0,
              right: 0,
              top: line.top,
              display: "flex",
              alignItems: "center",
            }}
          >
            <Typography
              className="tabular-nums"
              sx={{
                width: 34,
                pr: 1,
                textAlign: "right",
                fontSize: 10,
                color: isDark ? "#64748B" : "#8E99AA",
                transform: "translateY(-50%)",
              }}
            >
              {line.val}
              {unit}
            </Typography>
            <Box
              sx={{
                height: "1px",
                flex: 1,
                bgcolor: isDark
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(13,37,69,0.07)",
              }}
            />
          </Box>
        ))}

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            alignItems: "flex-end",
            width: "100%",
            height: "100%",
            gap: "7px",
            pl: 0.5,
          }}
        >
          {items.map((item, idx) => {
            const pct = Math.max(item.value > 0 ? 8 : 1, Math.round((item.value / maxVal) * 100));
            const isHovered = hoveredKey === item.key;
            const isLatest = hoveredKey === null && idx === items.length - 1;
            const isHighlight = isHovered || isLatest;

            return (
              <ButtonBase
                key={item.key}
                disableRipple
                onMouseEnter={() => setHoveredKey(item.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => onSelectBar?.(item.key)}
                sx={{
                  position: "relative",
                  height: "100%",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "flex-end",
                }}
              >
                <Box
                  sx={{
                    width: "100%",
                    height: `${pct}%`,
                    borderRadius: "6px 6px 0 0",
                    transition:
                      "height 420ms cubic-bezier(0.16, 1.15, 0.3, 1), background 200ms ease",
                    background: isHighlight
                      ? isDark
                        ? "linear-gradient(180deg, #F0D588 0%, #B8892B 100%)"
                        : "linear-gradient(180deg, #C89B3C 0%, #153A6B 48%, #0D2545 100%)"
                      : isDark
                      ? "#23395B"
                      : "rgba(141, 153, 171, 0.82)",
                  }}
                />
                <Typography
                  className="tabular-nums"
                  sx={{
                    position: "absolute",
                    bottom: -24,
                    fontSize: 10,
                    fontWeight: isHighlight ? 600 : 400,
                    color: isHighlight
                      ? isDark
                        ? "#F0D588"
                        : "#0D2545"
                      : isDark
                      ? "#64748B"
                      : "#7B8696",
                  }}
                >
                  {item.label}
                </Typography>
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
    </Paper>
  );
});
