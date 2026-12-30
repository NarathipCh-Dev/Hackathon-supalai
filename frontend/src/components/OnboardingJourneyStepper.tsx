"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Grid,
  Paper,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  ArrowRight,
  Award,
  Backpack,
  CalendarCheck2,
  Car,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  Gift,
  MapPin,
  Shirt,
  Users,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import type { PortalHomeData } from "@/lib/types";
import type { PortalTabId } from "./PortalAiBuddy";

export type TimelineEventCode =
  | "DOCS"
  | "DAY1"
  | "DAY30"
  | "DAY60"
  | "DAY90"
  | "DAY119";

interface OnboardingJourneyStepperProps {
  data: PortalHomeData;
  bringList: string[];
  onNavigateTab: (tab: PortalTabId) => void;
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

function addDaysIsoUtc(iso: string, offsetDays: number): string {
  return toIsoUtc(parseIsoUtc(iso) + offsetDays * DAY_MS);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const PROBATION_6_AXES = [
  { label: "ผลงานตามเป้า", desc: "ส่งมอบงานได้ตามเป้าหมายและคุณภาพที่กำหนด" },
  { label: "เรียนรู้ระบบงาน", desc: "เข้าใจเครื่องมือ กระบวนการ และระบบงานของทีม" },
  { label: "ทำงานกับทีม", desc: "ร่วมมือ ช่วยเหลือ และปรับตัวเข้ากับเพื่อนร่วมงาน" },
  { label: "วินัย/การมาทำงาน", desc: "ตรงต่อเวลา ความรับผิดชอบ และการมาทำงาน" },
  { label: "การสื่อสาร", desc: "สื่อสารชัดเจน รายงานความคืบหน้าและประสานงานได้ดี" },
  { label: "การแก้ปัญหา", desc: "คิดวิเคราะห์ รับมือและแก้ไขปัญหาเฉพาะหน้าได้" },
];

const CHECKIN_DETAILS: Record<
  "DAY30" | "DAY60" | "DAY90",
  { title: string; subtitle: string; topics: string[] }
> = {
  DAY30: {
    title: "เช็คอินครบ 30 วัน (เดือนแรก)",
    subtitle: "พูดคุยทบทวนการปรับตัวและเป้าหมายการทำงานเดือนแรกกับหัวหน้างาน",
    topics: [
      "การปรับตัวกับวัฒนธรรมองค์กร เพื่อนร่วมงาน และพื้นที่ปฏิบัติงาน",
      "ความคล่องตัวในการใช้เครื่องมือและระบบภายในที่จำเป็น",
      "ทบทวนเป้าหมายงานช่วง 60 วันถัดไป และรับฟีดแบ็กจากหัวหน้า",
    ],
  },
  DAY60: {
    title: "เช็คอินครบ 60 วัน (กลางช่วงทดลองงาน)",
    subtitle: "ติดตามความคืบหน้าผลงานจริงและปรับแผนสนับสนุนหากมีจุดติดขัด",
    topics: [
      "ประเมินความคืบหน้างานหลักที่ได้รับมอบหมายเทียบกับเป้าหมาย",
      "แลกเปลี่ยนปัญหาหรือข้อสงสัยในการประสานงานข้ามฝ่าย",
      "วางแผนพัฒนาทักษะและจุดที่ต้องเสริมก่อนเข้าสู่เดือนสุดท้าย",
    ],
  },
  DAY90: {
    title: "เช็คอินครบ 90 วัน (เตรียมความพร้อมรอบสุดท้าย)",
    subtitle: "สรุปผลงานและตรวจความพร้อมก่อนเข้าสู่การประเมินผ่านทดลองงาน 119 วัน",
    topics: [
      "สรุปผลลัพธ์การทำงานที่ผ่านมาทั้ง 6 ด้านร่วมกับหัวหน้างาน",
      "ปิดงานค้างในแผน Onboarding และหลักสูตรอบรมบังคับทั้งหมด",
      "เตรียมความพร้อมสำหรับการประเมินผ่านทดลองงานครบ 119 วัน",
    ],
  },
};

/**
 * หน้าไทม์ไลน์ Onboarding 119 วัน (6 อีเว้นต์หลัก)
 * หลอดวงกลมเลื่อนเติมทีละด่านตามเวลาจริง + การ์ดด้านล่างแสดงรายละเอียดของแต่ละอีเว้นต์ที่คลิกเลือก
 */
export function OnboardingJourneyStepper({
  data,
  bringList,
  onNavigateTab,
}: OnboardingJourneyStepperProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    setAnimated(false);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setAnimated(true));
    });
    return () => cancelAnimationFrame(id);
  }, [data.startDate, data.daysToStart]);

  const computed = useMemo(() => {
    const startMs = parseIsoUtc(data.startDate);
    const todayMs = startMs - data.daysToStart * DAY_MS;
    const todayIso = toIsoUtc(todayMs);

    const docs = data.documents ?? [];
    const docDates = docs
      .map((d) => d.dueDate)
      .filter((x): x is string => Boolean(x))
      .sort();
    const docsDueDate = docDates[0] ?? addDaysIsoUtc(data.startDate, -10);
    const docsDone =
      docs.length > 0 &&
      docs.every((d) => ["approved", "waived"].includes(d.status));

    const timelineMap = new Map(
      (data.timeline ?? []).map((m) => [m.code, m] as const)
    );

    const day119Date =
      timelineMap.get("DAY119")?.dueDate ?? addDaysIsoUtc(data.startDate, 119);

    const rawEvents: Array<{
      code: TimelineEventCode;
      name: string;
      dueDate: string;
      done: boolean;
    }> = [
      {
        code: "DOCS",
        name: "ส่งเอกสาร",
        dueDate: docsDueDate,
        done: docsDone,
      },
      {
        code: "DAY1",
        name: "เริ่มงานวันแรก",
        dueDate: data.startDate,
        done:
          Boolean(timelineMap.get("DAY1")?.done) ||
          ["onboarding", "probation_extended", "passed"].includes(data.status),
      },
      {
        code: "DAY30",
        name: "เช็คอิน 30 วัน",
        dueDate: addDaysIsoUtc(data.startDate, 30),
        done: Boolean(timelineMap.get("MONTH1")?.done),
      },
      {
        code: "DAY60",
        name: "เช็คอิน 60 วัน",
        dueDate: addDaysIsoUtc(data.startDate, 60),
        done: false,
      },
      {
        code: "DAY90",
        name: "เช็คอิน 90 วัน",
        dueDate: addDaysIsoUtc(data.startDate, 90),
        done: false,
      },
      {
        code: "DAY119",
        name: "ประเมินผ่านทดลองงาน",
        dueDate: day119Date,
        done:
          Boolean(timelineMap.get("DAY119")?.done) || data.status === "passed",
      },
    ];

    const items = rawEvents.map((m, idx) => {
      const dueMs = parseIsoUtc(m.dueDate);
      const prevMs =
        idx === 0
          ? dueMs - 14 * DAY_MS
          : parseIsoUtc(rawEvents[idx - 1].dueDate);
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

    let activeIdx = items.findIndex((it) => !it.isCompleted);
    const allCompleted = activeIdx === -1 && items.length > 0;
    if (allCompleted) activeIdx = items.length - 1;

    const nodes = items.map((it, i) => {
      let ringFill = 0;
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
      overallPct,
      completedCount,
    };
  }, [data]);

  const [selectedIdx, setSelectedIdx] = useState<number>(computed.activeIdx);
  useEffect(() => {
    setSelectedIdx(computed.activeIdx);
  }, [computed.activeIdx]);

  const focusedNode = computed.nodes[selectedIdx] ?? computed.nodes[0];

  const RING_SIZE = 66;
  const STROKE = 4.5;
  const RADIUS = (RING_SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const docs = data.documents ?? [];
  const docsSentCount = docs.filter((d) =>
    ["submitted", "under_review", "approved", "waived"].includes(d.status)
  ).length;
  const docsApprovedCount = docs.filter((d) =>
    ["approved", "waived"].includes(d.status)
  ).length;
  const probationBenefits = (data.benefits ?? []).filter(
    (b) => b.status === "pending" || !b.eligibleDate
  );

  return (
    <Stack spacing={2.5}>
      {/* Top Card: 6-Event Circular Timeline */}
      <Paper variant="outlined" sx={{ p: { xs: 2.25, sm: 3 }, borderRadius: "24px" }}>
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
                ไทม์ไลน์ Onboarding 119 วันของคุณ
              </Typography>
            </Stack>
            <Typography sx={{ mt: 0.35, fontSize: 12.5, color: "text.secondary" }}>
              คลิกที่แต่ละวงกลมเพื่อดูรายละเอียดของอีเว้นต์นั้นด้านล่าง · วันนี้{" "}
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
                  : "rgba(13,37,69,0.08)",
                color: isDark ? "#F5DF99" : "#0D2545",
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
                bgcolor: "#0D2545",
                color: "#F5DF99",
              }}
            />
          </Stack>
        </Stack>

        {/* Horizontal 6-Node Circular Progress Track */}
        <Box sx={{ overflowX: "auto", pb: 1, mx: { xs: -0.5, sm: 0 }, px: { xs: 0.5, sm: 0 } }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "flex-start",
              minWidth: { xs: 720, md: "100%" },
            }}
          >
            {computed.nodes.map((node, i) => {
              const isSelected = selectedIdx === i;
              const isDone = node.state === "done";
              const isActive = node.state === "active";
              const fillRatio = animated ? node.ringFill : 0;
              const dashOffset = CIRCUMFERENCE * (1 - fillRatio);
              const connPct = animated ? Math.round(node.connectorFill * 100) : 0;
              const ringDelayMs = i * 140;
              const connDelayMs = i * 140 + 90;
              const gradId = `journey-ring-${node.code}-${i}`;

              return (
                <React.Fragment key={node.code}>
                  <ButtonBase
                    onClick={() => setSelectedIdx(i)}
                    sx={{
                      position: "relative",
                      zIndex: 2,
                      flex: "0 0 auto",
                      width: { xs: 108, sm: 122, lg: 136 },
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                      px: 0.75,
                      py: 1.25,
                      borderRadius: "16px",
                      fontFamily: "inherit",
                      bgcolor: isSelected
                        ? isDark
                          ? "rgba(212,175,55,0.1)"
                          : "rgba(13,37,69,0.05)"
                        : "transparent",
                      transition: "background-color 180ms ease, transform 180ms ease",
                      "&:hover": {
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.045)"
                          : "rgba(13,37,69,0.04)",
                        transform: "translateY(-2px)",
                      },
                    }}
                  >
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
                            : "0 0 0 5px rgba(200, 155, 60, 0.16), 0 8px 20px -8px rgba(13, 37, 69, 0.22)"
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
                        style={{ transform: "rotate(-90deg)", display: "block" }}
                      >
                        <defs>
                          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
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

                        <circle
                          cx={RING_SIZE / 2}
                          cy={RING_SIZE / 2}
                          r={RADIUS}
                          fill={
                            isDone
                              ? isDark
                                ? "rgba(10, 26, 40, 0.96)"
                                : "rgba(13, 37, 69, 0.96)"
                              : isActive
                              ? isDark
                                ? "rgba(15, 34, 62, 0.96)"
                                : "rgba(255, 255, 255, 0.96)"
                              : isDark
                              ? "rgba(255, 255, 255, 0.03)"
                              : "rgba(13, 37, 69, 0.035)"
                          }
                          stroke={
                            isDark
                              ? "rgba(255, 255, 255, 0.1)"
                              : "rgba(13, 37, 69, 0.11)"
                          }
                          strokeWidth={STROKE}
                        />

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
                            transition: `stroke-dashoffset 740ms cubic-bezier(0.22, 1, 0.36, 1) ${ringDelayMs}ms`,
                          }}
                        />
                      </svg>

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
                          <Box
                            sx={{
                              width: 24,
                              height: 24,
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
                                width: 11,
                                height: 11,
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
                                fontSize: node.daysDiff === 0 ? 12 : 18,
                                fontWeight: 800,
                                lineHeight: 1,
                                color: isDark ? "#F5DF99" : "#0D2545",
                              }}
                            >
                              {node.daysDiff === 0 ? "วันนี้" : node.daysDiff}
                            </Typography>
                            <Typography
                              sx={{
                                mt: 0.25,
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

                    <Typography
                      sx={{
                        mt: 1.2,
                        fontSize: 12.5,
                        fontWeight: isActive || isSelected ? 700 : 600,
                        lineHeight: 1.3,
                        color:
                          isDone || isActive || isSelected
                            ? "text.primary"
                            : "text.secondary",
                      }}
                    >
                      {node.name}
                    </Typography>

                    <Typography
                      className="tabular-nums"
                      sx={{
                        mt: 0.35,
                        fontSize: 11,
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

                    <Box sx={{ mt: 0.55 }}>
                      <Typography
                        className="tabular-nums"
                        sx={{
                          px: 1,
                          py: 0.2,
                          borderRadius: 9999,
                          fontSize: 10,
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

                  {i < computed.nodes.length - 1 && (
                    <Box
                      sx={{
                        flex: 1,
                        minWidth: 20,
                        mx: { xs: -1.75, sm: -2.25, lg: -3 },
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
                            : "rgba(13,37,69,0.1)",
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
                            transition: `width 700ms cubic-bezier(0.22, 1, 0.36, 1) ${connDelayMs}ms`,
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
      </Paper>

      {/* Bottom Dynamic Event Detail Card (Changes based on Selected Timeline Circle!) */}
      {focusedNode && (
        <Paper
          key={focusedNode.code}
          variant="outlined"
          className="animate-view-enter"
          sx={{ p: 3, borderRadius: "24px" }}
        >
          {/* EVENT 1: DOCUMENT DEADLINE */}
          {focusedNode.code === "DOCS" && (
            <Stack spacing={2}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ xs: "flex-start", sm: "center" }}
                justifyContent="space-between"
                gap={1.5}
              >
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "12px",
                      bgcolor: "#0D2545",
                      color: "#F0D588",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <FileText size={19} />
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                      เดดไลน์ส่งเอกสารก่อนเริ่มงาน ({docsSentCount}/{docs.length} รายการ)
                    </Typography>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      ตรวจผ่านแล้ว {docsApprovedCount}/{docs.length} รายการ · กรุณาส่งเอกสารให้ครบก่อนวันเริ่มงาน
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip
                    size="small"
                    label={`กำหนดส่ง ${formatThaiDate(focusedNode.dueDate)}`}
                    sx={{ bgcolor: "#0D2545", color: "#F0D588", fontWeight: 600 }}
                  />
                  <Button
                    size="small"
                    variant="contained"
                    endIcon={<ArrowRight size={14} />}
                    onClick={() => onNavigateTab("docs")}
                    sx={{
                      background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                      color: "#08182E",
                    }}
                  >
                    ไปหน้าส่งเอกสาร
                  </Button>
                </Stack>
              </Stack>

              <Grid container spacing={1.25}>
                {docs.map((d, idx) => {
                  const ok = ["approved", "waived"].includes(d.status);
                  const sent = ok || ["submitted", "under_review"].includes(d.status);
                  return (
                    <Grid size={{ xs: 12, sm: 6 }} key={d.code ?? idx}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={1.25}
                        sx={{
                          px: 1.75,
                          py: 1.25,
                          borderRadius: "14px",
                          bgcolor: isDark
                            ? "rgba(255,255,255,0.04)"
                            : "rgba(13,37,69,0.035)",
                        }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                          <CheckCircle2
                            size={16}
                            color={ok ? "#34D399" : sent ? "#C89B3C" : "#94A3B8"}
                            style={{ flexShrink: 0 }}
                          />
                          <Typography noWrap sx={{ fontSize: 13, fontWeight: 600 }}>
                            {d.name}
                          </Typography>
                        </Stack>
                        <Chip
                          size="small"
                          label={ok ? "ผ่านแล้ว" : sent ? "รอ HR ตรวจ" : "ยังไม่ส่ง"}
                          sx={{ height: 21, fontSize: 10.5, flexShrink: 0 }}
                        />
                      </Stack>
                    </Grid>
                  );
                })}
              </Grid>
            </Stack>
          )}

          {/* EVENT 2: DAY 1 ARRIVAL GUIDE */}
          {focusedNode.code === "DAY1" && (
            <Stack spacing={2}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                <Box>
                  <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                    คู่มือเริ่มงานวันแรก (Day 1)
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                    ข้อมูลการรายงานตัว การแต่งกาย และที่จอดรถสำหรับวันเริ่มงาน
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={formatThaiDate(data.startDate)}
                  sx={{ bgcolor: "#0D2545", color: "#F0D588", fontWeight: 600 }}
                />
              </Stack>

              {data.day1 ? (
                <Stack spacing={2}>
                  <Grid container spacing={1.5}>
                    {[
                      {
                        icon: Clock,
                        label: "เวลามาถึง",
                        value: data.day1.arrivalTime
                          ? `${data.day1.arrivalTime.slice(0, 5)} น.`
                          : "08:30 น.",
                      },
                      { icon: MapPin, label: "จุดนัดพบ", value: data.day1.meetingPoint },
                      { icon: Shirt, label: "การแต่งกาย", value: data.day1.dressCode },
                      { icon: Car, label: "ที่จอดรถ", value: data.day1.parking },
                    ]
                      .filter((r) => Boolean(r.value))
                      .map((row) => {
                        const Icon = row.icon;
                        return (
                          <Grid size={{ xs: 12, sm: 6 }} key={row.label}>
                            <Stack
                              direction="row"
                              spacing={1.75}
                              alignItems="flex-start"
                              sx={{
                                p: 1.75,
                                height: "100%",
                                borderRadius: "16px",
                                bgcolor: isDark
                                  ? "rgba(255,255,255,0.04)"
                                  : "rgba(13,37,69,0.035)",
                              }}
                            >
                              <Box
                                sx={{
                                  width: 40,
                                  height: 40,
                                  flexShrink: 0,
                                  borderRadius: "12px",
                                  bgcolor: "#0D2545",
                                  color: "#F0D588",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Icon size={18} />
                              </Box>
                              <Box>
                                <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                                  {row.label}
                                </Typography>
                                <Typography sx={{ mt: 0.25, fontSize: 14, fontWeight: 600 }}>
                                  {row.value}
                                </Typography>
                              </Box>
                            </Stack>
                          </Grid>
                        );
                      })}
                  </Grid>

                  {bringList.length > 0 && (
                    <Box
                      sx={{
                        p: 1.75,
                        borderRadius: "16px",
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(13,37,69,0.035)",
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        sx={{
                          color: isDark ? "#F0D588" : "#9A7422",
                          fontSize: 12.5,
                          fontWeight: 700,
                        }}
                      >
                        <Backpack size={16} />
                        <span>สิ่งที่ต้องนำมาในวันแรก</span>
                      </Stack>
                      <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5, fontSize: 13.5 }}>
                        {bringList.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </Box>
                    </Box>
                  )}
                </Stack>
              ) : (
                <Typography sx={{ py: 3, textAlign: "center", color: "text.secondary" }}>
                  กำลังจัดเตรียมข้อมูลวันแรกให้คุณ
                </Typography>
              )}
            </Stack>
          )}

          {/* EVENTS 3, 4, 5: CHECK-IN 30 / 60 / 90 DAYS */}
          {(focusedNode.code === "DAY30" ||
            focusedNode.code === "DAY60" ||
            focusedNode.code === "DAY90") && (
            <Stack spacing={2}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "12px",
                      bgcolor: "#0D2545",
                      color: "#F0D588",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <CalendarCheck2 size={19} />
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                      {CHECKIN_DETAILS[focusedNode.code].title}
                    </Typography>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      {CHECKIN_DETAILS[focusedNode.code].subtitle}
                    </Typography>
                  </Box>
                </Stack>
                <Chip
                  size="small"
                  label={`กำหนดการ ${formatThaiDate(focusedNode.dueDate)}`}
                  sx={{ bgcolor: "#0D2545", color: "#F0D588", fontWeight: 600 }}
                />
              </Stack>

              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 5 }}>
                  <Stack
                    spacing={1}
                    sx={{
                      p: 2,
                      height: "100%",
                      borderRadius: "16px",
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.04)"
                        : "rgba(13,37,69,0.035)",
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ color: isDark ? "#F0D588" : "#8C6D23" }}>
                      <Users size={16} />
                      <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                        ผู้ร่วมพูดคุย Check-in
                      </Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 15, fontWeight: 700 }}>
                      {data.manager || "หัวหน้างานประจำฝ่าย"}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                      {focusedNode.daysDiff > 0
                        ? `จะถึงกำหนดในอีก ${focusedNode.daysDiff} วัน`
                        : "ถึงกำหนดการพูดคุย Check-in แล้ว"}
                    </Typography>
                  </Stack>
                </Grid>

                <Grid size={{ xs: 12, sm: 7 }}>
                  <Stack
                    spacing={1}
                    sx={{
                      p: 2,
                      height: "100%",
                      borderRadius: "16px",
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.04)"
                        : "rgba(13,37,69,0.035)",
                    }}
                  >
                    <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: isDark ? "#F0D588" : "#0D2545" }}>
                      หัวข้อที่จะพูดคุยในรอบนี้
                    </Typography>
                    {CHECKIN_DETAILS[focusedNode.code].topics.map((topic, idx) => (
                      <Stack key={idx} direction="row" spacing={1} alignItems="flex-start">
                        <CheckCircle2 size={15} color="#C89B3C" style={{ marginTop: 2, flexShrink: 0 }} />
                        <Typography sx={{ fontSize: 13 }}>{topic}</Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Grid>
              </Grid>
            </Stack>
          )}

          {/* EVENT 6: PROBATION 119-DAY EVALUATION */}
          {focusedNode.code === "DAY119" && (
            <Stack spacing={2}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "12px",
                      bgcolor: "#0D2545",
                      color: "#F0D588",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Award size={19} />
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                      ประเมินผ่านทดลองงาน 119 วัน (6 ด้าน)
                    </Typography>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      ประเมินโดย {data.manager || "หัวหน้างาน"} และยืนยันผลโดย HR เพื่อบรรจุเป็นพนักงานเต็มรูปแบบ
                    </Typography>
                  </Box>
                </Stack>
                <Chip
                  size="small"
                  label={`ครบทดลองงาน ${formatThaiDate(focusedNode.dueDate)}`}
                  sx={{ bgcolor: "#0D2545", color: "#F0D588", fontWeight: 600 }}
                />
              </Stack>

              <Grid container spacing={1.25}>
                {PROBATION_6_AXES.map((axis, idx) => (
                  <Grid size={{ xs: 12, sm: 6, md: 4 }} key={axis.label}>
                    <Box
                      sx={{
                        p: 1.75,
                        height: "100%",
                        borderRadius: "15px",
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(13,37,69,0.035)",
                      }}
                    >
                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                        {idx + 1}. {axis.label}
                      </Typography>
                      <Typography sx={{ mt: 0.4, fontSize: 11.5, color: "text.secondary" }}>
                        {axis.desc}
                      </Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>

              {probationBenefits.length > 0 && (
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  flexWrap="wrap"
                  gap={1}
                  sx={{
                    p: 1.75,
                    borderRadius: "16px",
                    bgcolor: isDark
                      ? "rgba(212,175,55,0.08)"
                      : "rgba(212,175,55,0.1)",
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Gift size={16} color="#C89B3C" />
                    <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                      สิทธิ์ที่จะปลดล็อกเมื่อผ่านทดลองงาน:
                    </Typography>
                    {probationBenefits.map((b, i) => (
                      <Chip key={i} size="small" label={b.name} sx={{ height: 22, fontSize: 11 }} />
                    ))}
                  </Stack>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onNavigateTab("benefits")}
                  >
                    ดูสวัสดิการทั้งหมด
                  </Button>
                </Stack>
              )}
            </Stack>
          )}
        </Paper>
      )}
    </Stack>
  );
}
