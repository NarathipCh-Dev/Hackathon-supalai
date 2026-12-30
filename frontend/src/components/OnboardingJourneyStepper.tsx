"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  ButtonBase,
  Chip,
  Paper,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import { Clock, Flag, Sparkles } from "lucide-react";
import { formatThaiDate } from "@/lib/api";

export interface JourneyMilestone {
  code: string;
  name: string;
  dueDate: string;
  done: boolean;
}

interface OnboardingJourneyStepperProps {
  timeline: JourneyMilestone[];
  startDate: string;
  daysToStart: number;
}

const DAY_MS = 86_400_000;

function parseIsoUtc(iso: string): number {
  const parts = iso.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return Date.now();
  }
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function toIsoUtc(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const MILESTONE_HINTS: Record<string, string> = {
  PRE_DOCS: "เซ็นสัญญาจ้างและอัปโหลดเอกสารสำคัญให้ HR ตรวจสอบก่อนเริ่มงาน",
  PRE_READY: "ฝ่าย IT และธุรการเตรียมอีเมลบริษัท อุปกรณ์ บัตรพนักงาน และจุดปฏิบัติงาน",
  DAY1: "รายงานตัว ปฐมนิเทศ รับอุปกรณ์ และพบ Buddy ประจำตัวในวันแรก",
  DAY30: "Check-in ครบ 30 วันแรก ปรับตัวเข้ากับทีมและทบทวนเป้าหมายการทำงาน",
  DAY60: "ติดตามความคืบหน้ากลางช่วงทดลองงานและรับฟีดแบ็กจากหัวหน้างาน",
  DAY90: "ประเมินความพร้อมรอบ 90 วัน เตรียมปิดจุดที่ต้องพัฒนาเพิ่มเติม",
  DAY119: "ประเมินผลทดลองงาน 6 ด้านครบ 119 วัน เพื่อบรรจุและเปิดสิทธิสวัสดิการเต็มรูปแบบ",
};

/**
 * เส้นทาง Onboarding 119 วันแบบหลอดวงกลมเชื่อมต่อกัน
 * วงกลมแต่ละด่านและหลอดเชื่อมจะค่อยๆ เติมและเลื่อนไปทีละหลอดตามเวลาจริงในระบบ
 */
export function OnboardingJourneyStepper({
  timeline,
  startDate,
  daysToStart,
}: OnboardingJourneyStepperProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  // ใช้ animate จาก 0 -> ค่าจริงทีละหลอดเมื่อเปิดหน้า
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    setAnimated(false);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setAnimated(true));
    });
    return () => cancelAnimationFrame(id);
  }, [timeline.length, startDate, daysToStart]);

  const computed = useMemo(() => {
    const startMs = parseIsoUtc(startDate);
    const todayMs = startMs - daysToStart * DAY_MS;
    const todayIso = toIsoUtc(todayMs);

    const items = timeline.map((m, idx) => {
      const dueMs = parseIsoUtc(m.dueDate);
      const prevMs =
        idx === 0
          ? dueMs - 14 * DAY_MS
          : parseIsoUtc(timeline[idx - 1].dueDate);
      const reachedByTime = todayMs >= dueMs;
      const isCompleted = m.done || reachedByTime;
      const daysDiff = Math.round((dueMs - todayMs) / DAY_MS);

      return {
        ...m,
        idx,
        dueMs,
        prevMs,
        reachedByTime,
        isCompleted,
        daysDiff,
      };
    });

    // ด่านปัจจุบันที่กำลังเดินทางไปถึง (ด่านแรกที่ยังไม่ครบทั้งสถานะและเวลา)
    let activeIdx = items.findIndex((it) => !it.isCompleted);
    const allCompleted = activeIdx === -1 && items.length > 0;
    if (allCompleted) activeIdx = items.length - 1;

    // คำนวณ % การเติมของวงกลมและหลอดเชื่อมแต่ละช่วงตามเวลา
    const nodes = items.map((it, i) => {
      let ringFill = 0; // 0..1
      let state: "done" | "active" | "upcoming" = "upcoming";

      if (it.isCompleted) {
        ringFill = 1;
        state = "done";
      } else if (i === activeIdx) {
        state = "active";
        const span = Math.max(DAY_MS, it.dueMs - it.prevMs);
        const elapsed = todayMs - it.prevMs;
        ringFill = clamp(elapsed / span, 0.14, 0.96);
      } else {
        ringFill = 0;
        state = "upcoming";
      }

      // หลอดเชื่อมจาก node i ไป node i+1
      let connectorFill = 0;
      if (i < items.length - 1) {
        const next = items[i + 1];
        if (next.isCompleted) {
          connectorFill = 1;
        } else if (i + 1 === activeIdx) {
          const span = Math.max(DAY_MS, next.dueMs - it.dueMs);
          const elapsed = todayMs - it.dueMs;
          connectorFill = clamp(elapsed / span, 0.12, 0.96);
        } else if (it.isCompleted && i + 1 < activeIdx) {
          connectorFill = 1;
        }
      }

      return {
        ...it,
        ringFill,
        connectorFill,
        state,
      };
    });

    // ความคืบหน้ารวมตลอดเส้นทาง
    const firstMs = items[0] ? items[0].dueMs - 7 * DAY_MS : todayMs;
    const lastMs = items[items.length - 1]?.dueMs ?? todayMs;
    const overallPct = allCompleted
      ? 100
      : Math.round(
          clamp(
            (todayMs - firstMs) / Math.max(DAY_MS, lastMs - firstMs),
            0.04,
            0.99
          ) * 100
        );

    const completedCount = nodes.filter((n) => n.state === "done").length;

    return {
      todayIso,
      nodes,
      activeIdx: Math.max(0, activeIdx),
      allCompleted,
      overallPct,
      completedCount,
    };
  }, [timeline, startDate, daysToStart]);

  const [selectedIdx, setSelectedIdx] = useState<number>(computed.activeIdx);
  useEffect(() => {
    setSelectedIdx(computed.activeIdx);
  }, [computed.activeIdx]);

  const focusedNode = computed.nodes[selectedIdx] ?? computed.nodes[0] ?? null;

  // ขนาด SVG วงกลมแต่ละด่าน
  const RING_SIZE = 68;
  const STROKE = 4.5;
  const RADIUS = (RING_SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  if (timeline.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 3, borderRadius: "24px" }}>
        <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
          เส้นทาง Onboarding 119 วันของคุณ
        </Typography>
        <Typography sx={{ mt: 1.5, fontSize: 13.5, color: "text.secondary" }}>
          ยังไม่มีข้อมูลหมุดหมายในแผนของคุณ
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2.25, sm: 3 }, borderRadius: "24px" }}>
      {/* Header Row */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "flex-start", sm: "center" }}
        justifyContent="space-between"
        gap={1.5}
        sx={{ mb: 3 }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Flag size={18} color="#C89B3C" />
            <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
              เส้นทาง Onboarding 119 วันของคุณ
            </Typography>
          </Stack>
          <Typography sx={{ mt: 0.35, fontSize: 12.5, color: "text.secondary" }}>
            เลื่อนความคืบหน้าทีละหลอดตามกำหนดเวลาจริง · วันนี้{" "}
            {formatThaiDate(computed.todayIso)}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Chip
            size="small"
            className="tabular-nums"
            label={`ผ่านแล้ว ${computed.completedCount}/${computed.nodes.length} ช่วง`}
            sx={{
              height: 26,
              fontSize: 11.5,
              fontWeight: 700,
              bgcolor: isDark
                ? "rgba(212,175,55,0.18)"
                : "rgba(96, 67, 32,0.08)",
              color: isDark ? "#F5DF99" : "#604320",
            }}
          />
          <Chip
            size="small"
            className="tabular-nums"
            label={`คืบหน้าตามเวลา ${computed.overallPct}%`}
            sx={{
              height: 26,
              fontSize: 11.5,
              fontWeight: 700,
              bgcolor: "#604320",
              color: "#F5DF99",
            }}
          />
        </Stack>
      </Stack>

      {/* Horizontal Connected Circular-Ring Progress Track */}
      <Box
        sx={{
          overflowX: "auto",
          pb: 1,
          mx: { xs: -0.5, sm: 0 },
          px: { xs: 0.5, sm: 0 },
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            minWidth: { xs: 620, md: "100%" },
          }}
        >
          {computed.nodes.map((node, i) => {
            const isSelected = selectedIdx === i;
            const isDone = node.state === "done";
            const isActive = node.state === "active";
            const fillRatio = animated ? node.ringFill : 0;
            const dashOffset = CIRCUMFERENCE * (1 - fillRatio);
            const connPct = animated ? Math.round(node.connectorFill * 100) : 0;
            // หน่วงเวลาทีละหลอดเพื่อให้เห็นการเลื่อนต่อกันอย่างนุ่มนวล
            const ringDelayMs = i * 160;
            const connDelayMs = i * 160 + 110;
            const gradId = `journey-ring-${node.code}-${i}`;

            return (
              <React.Fragment key={node.code}>
                {/* Circular Node Column */}
                <ButtonBase
                  onClick={() => setSelectedIdx(i)}
                  sx={{
                    position: "relative",
                    zIndex: 2,
                    flex: "0 0 auto",
                    width: { xs: 112, sm: 132, md: 148 },
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    px: 1,
                    py: 1.25,
                    borderRadius: "16px",
                    fontFamily: "inherit",
                    bgcolor: isSelected
                      ? isDark
                        ? "rgba(255,255,255,0.035)"
                        : "rgba(96, 67, 32,0.035)"
                      : "transparent",
                    transition: "background-color 180ms ease, transform 180ms ease",
                    "&:hover": {
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.045)"
                        : "rgba(96, 67, 32,0.04)",
                      transform: "translateY(-2px)",
                    },
                  }}
                >
                  {/* Circular Gauge Ring ("หลอดวงกลม") */}
                  <Box
                    sx={{
                      position: "relative",
                      width: RING_SIZE,
                      height: RING_SIZE,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: "50%",
                      boxShadow: isActive
                        ? isDark
                          ? "0 0 0 5px rgba(212, 175, 55, 0.14), 0 8px 22px -6px rgba(212, 175, 55, 0.32)"
                          : "0 0 0 5px rgba(200, 155, 60, 0.16), 0 8px 20px -8px rgba(96, 67, 32, 0.22)"
                        : isDone
                        ? isDark
                          ? "0 0 0 4px rgba(52, 211, 153, 0.12), 0 8px 20px -6px rgba(16, 185, 129, 0.3)"
                          : "0 0 0 4px rgba(16, 185, 129, 0.12), 0 8px 18px -8px rgba(16, 185, 129, 0.26)"
                        : "none",
                      transition: "box-shadow 300ms ease",
                    }}
                  >
                    <svg
                      width={RING_SIZE}
                      height={RING_SIZE}
                      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                      style={{
                        transform: "rotate(-90deg)",
                        display: "block",
                      }}
                    >
                      <defs>
                        <linearGradient
                          id={gradId}
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          {isDone ? (
                            <>
                              <stop offset="0%" stopColor="#6EE7B7" />
                              <stop offset="55%" stopColor="#34D399" />
                              <stop offset="100%" stopColor="#059669" />
                            </>
                          ) : (
                            <>
                              <stop offset="0%" stopColor="#F5DF99" />
                              <stop offset="55%" stopColor="#D4AF37" />
                              <stop offset="100%" stopColor="#B8892B" />
                            </>
                          )}
                        </linearGradient>
                      </defs>

                      {/* Background Track Circle */}
                      <circle
                        cx={RING_SIZE / 2}
                        cy={RING_SIZE / 2}
                        r={RADIUS}
                        fill={
                          isDone
                            ? isDark
                              ? "rgba(51, 35, 17, 0.96)"
                              : "rgba(96, 67, 32, 0.96)"
                            : isActive
                            ? isDark
                              ? "rgba(90, 63, 30, 0.96)"
                              : "rgba(255, 255, 255, 0.96)"
                            : isDark
                            ? "rgba(255, 255, 255, 0.03)"
                            : "rgba(96, 67, 32, 0.035)"
                        }
                        stroke={
                          isDark
                            ? "rgba(255, 255, 255, 0.1)"
                            : "rgba(96, 67, 32, 0.11)"
                        }
                        strokeWidth={STROKE}
                      />

                      {/* Animated Progress Ring */}
                      <circle
                        cx={RING_SIZE / 2}
                        cy={RING_SIZE / 2}
                        r={RADIUS}
                        fill="none"
                        stroke={`url(#${gradId})`}
                        strokeWidth={STROKE}
                        strokeLinecap="round"
                        strokeDasharray={CIRCUMFERENCE}
                        strokeDashoffset={dashOffset}
                        style={{
                          transition: `stroke-dashoffset 780ms cubic-bezier(0.22, 1, 0.36, 1) ${ringDelayMs}ms`,
                        }}
                      />
                    </svg>

                    {/* Center Content inside Circle */}
                    <Box
                      sx={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {isDone ? (
                        /* ไฟสถานะมรกตแบบหรูเข้าธีม Navy & Gold */
                        <Box
                          sx={{
                            width: 26,
                            height: 26,
                            borderRadius: "50%",
                            bgcolor: "rgba(52, 211, 153, 0.16)",
                            border: "1px solid rgba(110, 231, 183, 0.35)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: "50%",
                              bgcolor: "#34D399",
                              boxShadow:
                                "0 0 10px rgba(52, 211, 153, 0.85), 0 0 18px rgba(16, 185, 129, 0.45)",
                            }}
                          />
                        </Box>
                      ) : isActive ? (
                        <>
                          <Typography
                            className="tabular-nums"
                            sx={{
                              fontSize: node.daysDiff === 0 ? 12.5 : 19,
                              fontWeight: 800,
                              lineHeight: 1,
                              color: isDark ? "#F5DF99" : "#604320",
                            }}
                          >
                            {node.daysDiff === 0 ? "วันนี้" : node.daysDiff}
                          </Typography>
                          <Typography
                            sx={{
                              mt: 0.3,
                              fontSize: 9.5,
                              fontWeight: 700,
                              color: isDark ? "#D4AF37" : "#9A7422",
                            }}
                          >
                            {node.daysDiff === 0 ? "ถึงกำหนด" : "วันที่เหลือ"}
                          </Typography>
                        </>
                      ) : (
                        <Typography
                          className="tabular-nums"
                          sx={{
                            fontSize: 15,
                            fontWeight: 700,
                            color: "text.secondary",
                          }}
                        >
                          {i + 1}
                        </Typography>
                      )}
                    </Box>
                  </Box>

                  {/* Title & Date below Circle */}
                  <Typography
                    sx={{
                      mt: 1.25,
                      fontSize: 13,
                      fontWeight: isActive || isSelected ? 700 : 600,
                      lineHeight: 1.3,
                      color:
                        isDone || isActive ? "text.primary" : "text.secondary",
                    }}
                  >
                    {node.name}
                  </Typography>

                  <Typography
                    className="tabular-nums"
                    sx={{
                      mt: 0.35,
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: isDone
                        ? isDark
                          ? "#6EE7B7"
                          : "#059669"
                        : isActive
                        ? isDark
                          ? "#F5DF99"
                          : "#8C6D23"
                        : "text.secondary",
                    }}
                  >
                    {formatThaiDate(node.dueDate)}
                  </Typography>

                  <Box sx={{ mt: 0.6 }}>
                    <Typography
                      className="tabular-nums"
                      sx={{
                        px: 1.1,
                        py: 0.25,
                        borderRadius: 9999,
                        fontSize: 10.5,
                        fontWeight: 700,
                        bgcolor: isDone
                          ? isDark
                            ? "rgba(52, 211, 153, 0.12)"
                            : "rgba(16, 185, 129, 0.1)"
                          : isActive
                          ? isDark
                            ? "rgba(212, 175, 55, 0.18)"
                            : "rgba(212, 175, 55, 0.2)"
                          : "transparent",
                        color: isDone
                          ? isDark
                            ? "#6EE7B7"
                            : "#047857"
                          : isActive
                          ? isDark
                            ? "#F5DF99"
                            : "#8C6D23"
                          : "text.secondary",
                      }}
                    >
                      {isDone
                        ? node.done
                          ? "เสร็จแล้ว"
                          : "ถึงกำหนดแล้ว"
                        : isActive
                        ? "กำลังจะถึง"
                        : `อีก ${node.daysDiff} วัน`}
                    </Typography>
                  </Box>
                </ButtonBase>

                {/* Connecting Progress Tube between Circles */}
                {i < computed.nodes.length - 1 && (
                  <Box
                    sx={{
                      flex: 1,
                      minWidth: 28,
                      mx: { xs: -2, sm: -3, md: -3.75 },
                      pt: `${RING_SIZE / 2 + 8}px`,
                      zIndex: 1,
                    }}
                  >
                    <Box
                      sx={{
                        position: "relative",
                        height: 4,
                        width: "100%",
                        borderRadius: 9999,
                        overflow: "hidden",
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.09)"
                          : "rgba(96, 67, 32,0.1)",
                      }}
                    >
                      <Box
                        sx={{
                          position: "absolute",
                          left: 0,
                          top: 0,
                          bottom: 0,
                          width: `${connPct}%`,
                          borderRadius: 9999,
                          background:
                            computed.nodes[i + 1]?.state === "done"
                              ? "linear-gradient(90deg, #059669 0%, #34D399 100%)"
                              : "linear-gradient(90deg, #34D399 0%, #D4AF37 100%)",
                          boxShadow:
                            connPct > 0
                              ? "0 0 8px rgba(52, 211, 153, 0.4)"
                              : "none",
                          transition: `width 720ms cubic-bezier(0.22, 1, 0.36, 1) ${connDelayMs}ms`,
                        }}
                      />
                    </Box>
                  </Box>
                )}
              </React.Fragment>
            );
          })}
        </Box>
      </Box>

      {/* Focused Milestone Detail Strip */}
      {focusedNode && (
        <Box
          sx={{
            mt: 2.25,
            p: 2,
            borderRadius: "16px",
            bgcolor: isDark
              ? "rgba(255,255,255,0.04)"
              : "rgba(96, 67, 32,0.035)",
            border: "1px solid",
            borderColor: isDark
              ? "rgba(212,175,55,0.2)"
              : "rgba(96, 67, 32,0.08)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ flex: 1, minWidth: 240 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                flexShrink: 0,
                borderRadius: "11px",
                bgcolor:
                  focusedNode.state === "done"
                    ? "#604320"
                    : "rgba(212,175,55,0.18)",
                color:
                  focusedNode.state === "done"
                    ? "#F5DF99"
                    : isDark
                    ? "#F5DF99"
                    : "#8C6D23",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {focusedNode.state === "done" ? (
                <Sparkles size={17} />
              ) : (
                <Clock size={17} />
              )}
            </Box>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                  ด่านที่ {focusedNode.idx + 1}: {focusedNode.name}
                </Typography>
                <Chip
                  size="small"
                  label={
                    focusedNode.state === "done"
                      ? focusedNode.done
                        ? "ผ่านด่านนี้แล้ว"
                        : "ถึงกำหนดเวลาแล้ว"
                      : focusedNode.state === "active"
                      ? `กำลังอยู่ในช่วงนี้ · อีก ${focusedNode.daysDiff} วัน`
                      : `กำลังจะมาถึง · อีก ${focusedNode.daysDiff} วัน`
                  }
                  sx={{
                    height: 21,
                    fontSize: 10.5,
                    fontWeight: 700,
                    bgcolor:
                      focusedNode.state === "done"
                        ? "#604320"
                        : focusedNode.state === "active"
                        ? "rgba(212,175,55,0.22)"
                        : isDark
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(96, 67, 32,0.07)",
                    color:
                      focusedNode.state === "done"
                        ? "#F5DF99"
                        : focusedNode.state === "active"
                        ? isDark
                          ? "#F5DF99"
                          : "#8C6D23"
                        : "text.secondary",
                  }}
                />
              </Stack>
              <Typography sx={{ mt: 0.4, fontSize: 12.5, color: "text.secondary" }}>
                {MILESTONE_HINTS[focusedNode.code] ??
                  "ติดตามกำหนดการและเอกสารที่เกี่ยวข้องในปฏิทินของคุณ"}
              </Typography>
            </Box>
          </Stack>

          <Typography
            className="tabular-nums"
            sx={{
              fontSize: 12.5,
              fontWeight: 700,
              color: isDark ? "#F0D588" : "#8C6D23",
              flexShrink: 0,
            }}
          >
            กำหนดการ: {formatThaiDate(focusedNode.dueDate)}
          </Typography>
        </Box>
      )}
    </Paper>
  );
}
