"use client";

import React, { useState } from "react";
import { Box, Chip, LinearProgress, Slider, Stack, Typography, useTheme } from "@mui/material";

export interface RadarAxisItem {
  key: string;
  label: string;
  /** คะแนน 0 ถึง 5 */
  value: number;
  /** มีคะแนนจริงแล้วหรือไม่ (ถ้ายังไม่มีจะแสดงแบบจาง) */
  evaluated?: boolean;
  caption?: string;
}

interface PerformanceRadarChartProps {
  axes: RadarAxisItem[];
  title?: string;
  subtitle?: string;
  compact?: boolean;
  badgeLabel?: string;
  /** ถ้าส่งฟังก์ชันนี้มา แถบคะแนนด้านขวาจะลากปรับคะแนน (1–5) ได้โดยตรง */
  onChangeScore?: (key: string, value: number) => void;
}

const MAX_SCORE = 5;
const RINGS = [1, 2, 3, 4, 5];

function polarToCartesian(cx: number, cy: number, radius: number, angleRad: number) {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function gradeFromScore(avg: number, hasAnyScore: boolean) {
  if (!hasAnyScore) return { label: "รอผลประเมิน", tone: "neutral" as const };
  if (avg >= 4.5) return { label: "ดีเยี่ยม (S)", tone: "gold" as const };
  if (avg >= 4.0) return { label: "ดีมาก (A)", tone: "gold" as const };
  if (avg >= 3.3) return { label: "ดี / ผ่านเกณฑ์ (B)", tone: "navy" as const };
  if (avg >= 2.5) return { label: "พอใช้ (C)", tone: "warn" as const };
  if (avg >= 1.8) return { label: "ต้องพัฒนาเพิ่ม (D)", tone: "orange" as const };
  return { label: "ต้องปรับปรุงเร่งด่วน (E)", tone: "danger" as const };
}

/**
 * Supalai Prestige 6-Axis Hexagon Radar Chart (Pure SVG + MUI 7)
 * Visualizes 4 probation evaluation criteria + 2 live onboarding metrics.
 */
export const PerformanceRadarChart = React.memo(function PerformanceRadarChart({
  axes,
  title,
  subtitle,
  compact = false,
  badgeLabel,
  onChangeScore,
}: PerformanceRadarChartProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const count = Math.max(3, axes.length);
  const svgW = compact ? 278 : 336;
  const svgH = compact ? 222 : 272;
  const cx = svgW / 2;
  const cy = svgH / 2;
  const maxR = compact ? 66 : 86;
  const labelR = maxR + (compact ? 16 : 20);

  const primaryAxes = axes.filter((a) => a.evaluated !== false);
  const hasReviewScore = primaryAxes.length > 0;
  const avgScore = hasReviewScore
    ? primaryAxes.reduce((sum, a) => sum + a.value, 0) / primaryAxes.length
    : 0;
  const grade = gradeFromScore(avgScore, hasReviewScore);

  const angleFor = (index: number) =>
    -Math.PI / 2 + (index * 2 * Math.PI) / count;

  const ringPolygons = RINGS.map((level) => {
    const r = (level / MAX_SCORE) * maxR;
    return axes
      .map((_, i) => {
        const pt = polarToCartesian(cx, cy, r, angleFor(i));
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");
  });

  const dataPoints = axes.map((a, i) => {
    const clamped = Math.max(0, Math.min(MAX_SCORE, a.value));
    const r = (clamped / MAX_SCORE) * maxR;
    return polarToCartesian(cx, cy, r, angleFor(i));
  });

  const dataPolygonStr = dataPoints
    .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const activeAxis = hoveredIdx !== null ? axes[hoveredIdx] : null;
  const gradId = compact ? "supalaiRadarCompact" : "supalaiRadarFull";

  return (
    <Box>
      {(title || subtitle) && (
        <Stack
          direction="row"
          alignItems="flex-start"
          justifyContent="space-between"
          spacing={1.5}
          sx={{ mb: 1.5 }}
        >
          <Box>
            {title && (
              <Typography
                sx={{
                  fontSize: compact ? 13 : 14.5,
                  fontWeight: 700,
                  color: isDark ? "#FFFFFF" : "#0D2545",
                }}
              >
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                {subtitle}
              </Typography>
            )}
          </Box>

          <Chip
            size="small"
            className="tabular-nums"
            label={
              badgeLabel ??
              (hasReviewScore
                ? `${avgScore.toFixed(1)} / 5.0 · ${grade.label}`
                : "รอผลประเมิน 6 ด้าน")
            }
            sx={{
              height: 24,
              fontSize: 11,
              fontWeight: 700,
              flexShrink: 0,
              ...(grade.tone === "gold"
                ? {
                    background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                    color: "#08182E",
                  }
                : grade.tone === "navy"
                ? {
                    bgcolor: isDark ? "rgba(212,175,55,0.22)" : "#0D2545",
                    color: "#F0D588",
                  }
                : grade.tone === "warn"
                ? {
                    bgcolor: "rgba(245,158,11,0.18)",
                    color: isDark ? "#FCD34D" : "#B45309",
                  }
                : grade.tone === "orange"
                ? {
                    bgcolor: "rgba(249,115,22,0.18)",
                    color: isDark ? "#FDBA74" : "#C2410C",
                  }
                : grade.tone === "danger"
                ? {
                    bgcolor: "rgba(239,68,68,0.18)",
                    color: isDark ? "#FCA5A5" : "#B91C1C",
                  }
                : {
                    bgcolor: isDark
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(13,37,69,0.07)",
                    color: "text.secondary",
                  }),
            }}
          />
        </Stack>
      )}

      <Stack
        direction={{ xs: "column", sm: compact ? "row" : "row" }}
        alignItems="center"
        spacing={compact ? 2 : 2.5}
      >
        {/* Hexagon Radar SVG */}
        <Box
          sx={{
            position: "relative",
            width: svgW,
            height: svgH,
            flexShrink: 0,
            mx: "auto",
            userSelect: "none",
          }}
        >
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            width={svgW}
            height={svgH}
            role="img"
            aria-label="กราฟเรดาร์สถิติการทำงาน 6 ด้าน"
            style={{ overflow: "visible", display: "block" }}
          >
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop
                  offset="0%"
                  stopColor={isDark ? "#F5DF99" : "#0D2545"}
                  stopOpacity={isDark ? 0.42 : 0.34}
                />
                <stop
                  offset="100%"
                  stopColor="#D4AF37"
                  stopOpacity={isDark ? 0.24 : 0.32}
                />
              </linearGradient>
            </defs>

            {/* Concentric Hexagon Rings (1..5) */}
            {ringPolygons.map((pts, idx) => (
              <polygon
                key={idx}
                points={pts}
                fill={
                  idx % 2 === 0
                    ? isDark
                      ? "rgba(255,255,255,0.025)"
                      : "rgba(13,37,69,0.022)"
                    : "none"
                }
                stroke={
                  idx === RINGS.length - 1
                    ? isDark
                      ? "rgba(212,175,55,0.34)"
                      : "rgba(13,37,69,0.18)"
                    : isDark
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(13,37,69,0.09)"
                }
                strokeWidth={idx === RINGS.length - 1 ? 1.25 : 0.9}
              />
            ))}

            {/* Axis Spokes */}
            {axes.map((_, i) => {
              const end = polarToCartesian(cx, cy, maxR, angleFor(i));
              return (
                <line
                  key={i}
                  x1={cx}
                  y1={cy}
                  x2={end.x}
                  y2={end.y}
                  stroke={
                    hoveredIdx === i
                      ? "#D4AF37"
                      : isDark
                      ? "rgba(255,255,255,0.12)"
                      : "rgba(13,37,69,0.1)"
                  }
                  strokeWidth={hoveredIdx === i ? 1.4 : 0.9}
                />
              );
            })}

            {/* Scale Labels (1..5) along top vertical spoke */}
            {!compact &&
              [2, 4, 5].map((lv) => {
                const y = cy - (lv / MAX_SCORE) * maxR;
                return (
                  <text
                    key={lv}
                    x={cx + 5}
                    y={y + 3}
                    fontSize={9}
                    fill={isDark ? "rgba(148,163,184,0.7)" : "rgba(100,116,139,0.75)"}
                  >
                    {lv}
                  </text>
                );
              })}

            {/* Filled Data Polygon */}
            <polygon
              points={dataPolygonStr}
              fill={`url(#${gradId})`}
              stroke={isDark ? "#F0D588" : "#0D2545"}
              strokeWidth={2.2}
              strokeLinejoin="round"
              style={{
                transition: "all 280ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />

            {/* Interactive Vertex Nodes */}
            {dataPoints.map((pt, i) => {
              const isHover = hoveredIdx === i;
              const isEvaluated = axes[i].evaluated !== false;
              return (
                <g
                  key={axes[i].key}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {isHover && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={10}
                      fill="rgba(212, 175, 55, 0.28)"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHover ? 5.5 : 4}
                    fill={
                      isEvaluated
                        ? isDark
                          ? "#F5DF99"
                          : "#D4AF37"
                        : isDark
                        ? "#475569"
                        : "#94A3B8"
                    }
                    stroke={isDark ? "#08182E" : "#0D2545"}
                    strokeWidth={1.75}
                    style={{
                      transition: "all 240ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  />
                </g>
              );
            })}

            {/* Axis Labels around Perimeter */}
            {axes.map((axis, i) => {
              const angle = angleFor(i);
              const pt = polarToCartesian(cx, cy, labelR, angle);
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              const anchor =
                Math.abs(cos) < 0.25 ? "middle" : cos > 0 ? "start" : "end";
              const dy = sin < -0.5 ? -2 : sin > 0.5 ? 10 : 4;
              const isHover = hoveredIdx === i;

              return (
                <text
                  key={axis.key}
                  x={pt.x}
                  y={pt.y + dy}
                  textAnchor={anchor}
                  fontSize={compact ? 10 : 11}
                  fontWeight={isHover ? 700 : 600}
                  fill={
                    isHover
                      ? "#C89B3C"
                      : isDark
                      ? "#E2E8F0"
                      : "#0D2545"
                  }
                  style={{ cursor: "pointer", transition: "fill 160ms ease" }}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {axis.label}
                </text>
              );
            })}
          </svg>

          {/* Center Floating Value Readout on Hover */}
          {activeAxis && (
            <Box
              sx={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none",
                px: 1.25,
                py: 0.5,
                borderRadius: "10px",
                bgcolor: "#0D2545",
                color: "#F5DF99",
                border: "1px solid rgba(212,175,55,0.45)",
                boxShadow: "0 8px 20px rgba(0,0,0,0.35)",
                textAlign: "center",
              }}
            >
              <Typography
                className="tabular-nums"
                sx={{ fontSize: 13, fontWeight: 800, lineHeight: 1.1 }}
              >
                {activeAxis.value.toFixed(1)} / 5
              </Typography>
            </Box>
          )}
        </Box>

        {/* Per-Axis Score Breakdown Bars / Interactive Sliders */}
        <Stack spacing={onChangeScore ? 0.5 : 1} sx={{ flex: 1, width: "100%", minWidth: 0 }}>
          {axes.map((axis, i) => {
            const pct = Math.max(0, Math.min(100, (axis.value / MAX_SCORE) * 100));
            const isHover = hoveredIdx === i;
            const isEvaluated = axis.evaluated !== false;
            return (
              <Box
                key={axis.key}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                sx={{
                  px: 1.25,
                  py: onChangeScore ? 0.5 : 0.75,
                  borderRadius: "12px",
                  cursor: onChangeScore ? "default" : "pointer",
                  bgcolor: isHover
                    ? isDark
                      ? "rgba(212,175,55,0.12)"
                      : "rgba(13,37,69,0.05)"
                    : "transparent",
                  transition: "background-color 160ms ease",
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mb: onChangeScore ? 0 : 0.4 }}
                >
                  <Typography
                    noWrap
                    sx={{
                      fontSize: compact ? 11.5 : 12,
                      fontWeight: isHover ? 700 : 600,
                      color: isEvaluated
                        ? isDark
                          ? "#F5F3EE"
                          : "#0D2545"
                        : "text.secondary",
                    }}
                  >
                    {axis.label}
                  </Typography>
                  <Typography
                    className="tabular-nums"
                    sx={{
                      fontSize: compact ? 11.5 : 12,
                      fontWeight: 700,
                      color: isEvaluated
                        ? isDark
                          ? "#F0D588"
                          : "#9A7422"
                        : "text.secondary",
                    }}
                  >
                    {isEvaluated
                      ? onChangeScore
                        ? `${Math.round(axis.value)} / 5`
                        : `${axis.value.toFixed(1)} / 5`
                      : "รอประเมิน"}
                  </Typography>
                </Stack>

                {onChangeScore ? (
                  <Slider
                    size="small"
                    min={1}
                    max={5}
                    step={1}
                    marks
                    value={Math.max(1, Math.min(5, Math.round(axis.value) || 1))}
                    aria-label={axis.label}
                    onChange={(_, val) => {
                      const next = Array.isArray(val) ? val[0] : val;
                      setHoveredIdx(i);
                      onChangeScore(axis.key, next);
                    }}
                    sx={{
                      py: 0.75,
                      color: isDark ? "#F0D588" : "#0D2545",
                      "& .MuiSlider-rail": {
                        height: 6,
                        borderRadius: 99,
                        opacity: 1,
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.1)"
                          : "rgba(13,37,69,0.1)",
                      },
                      "& .MuiSlider-track": {
                        height: 6,
                        borderRadius: 99,
                        border: "none",
                        background: isDark
                          ? "linear-gradient(90deg, #C89B3C, #F5DF99)"
                          : "linear-gradient(90deg, #0D2545, #C89B3C)",
                      },
                      "& .MuiSlider-mark": {
                        width: 4,
                        height: 4,
                        borderRadius: "50%",
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.28)"
                          : "rgba(13,37,69,0.22)",
                      },
                      "& .MuiSlider-markActive": {
                        bgcolor: "rgba(255,255,255,0.65)",
                      },
                      "& .MuiSlider-thumb": {
                        width: 16,
                        height: 16,
                        bgcolor: isDark ? "#F5DF99" : "#FFFFFF",
                        border: "2.5px solid",
                        borderColor: isDark ? "#08182E" : "#C89B3C",
                        boxShadow: "0 2px 8px rgba(13,37,69,0.28)",
                        "&:hover, &.Mui-focusVisible, &.Mui-active": {
                          boxShadow: "0 0 0 6px rgba(212,175,55,0.24)",
                        },
                      },
                    }}
                  />
                ) : (
                  <LinearProgress
                    variant="determinate"
                    value={pct}
                    sx={{
                      height: 6,
                      borderRadius: 99,
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(13,37,69,0.08)",
                      "& .MuiLinearProgress-bar": {
                        borderRadius: 99,
                        background: isEvaluated
                          ? isDark
                            ? "linear-gradient(90deg, #C89B3C, #F5DF99)"
                            : "linear-gradient(90deg, #0D2545, #C89B3C)"
                          : "rgba(148,163,184,0.4)",
                      },
                    }}
                  />
                )}
                {axis.caption && !compact && (
                  <Typography sx={{ mt: 0.25, fontSize: 10.5, color: "text.secondary" }}>
                    {axis.caption}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Stack>
      </Stack>
    </Box>
  );
});
