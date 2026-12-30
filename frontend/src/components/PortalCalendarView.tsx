"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  ButtonBase,
  Chip,
  Grid,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Gift,
  Sparkles,
  Users,
  ArrowRight,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  type PortalHomeData,
} from "@/lib/types";
import type { PortalTabId } from "./PortalAiBuddy";

export type CalendarCategory = "milestone" | "doc" | "benefit" | "checkin";

export interface PortalCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle: string;
  category: CalendarCategory;
  done?: boolean;
  important?: boolean;
  action?: {
    label: string;
    tab: PortalTabId;
  };
}

interface PortalCalendarViewProps {
  data: PortalHomeData;
  lightPhone: boolean;
  onNavigateTab: (tab: PortalTabId) => void;
  /** "compact" สำหรับมือถือ/การ์ดข้าง, "desktop" สำหรับตารางสี่เหลี่ยมเต็มหน้าจอ */
  variant?: "compact" | "desktop";
}

const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

const CATEGORY_META: Record<
  CalendarCategory,
  { label: string; dot: string; bgLight: string; bgDark: string; textLight: string; textDark: string }
> = {
  milestone: {
    label: "หมุดหมาย / ครบโปร",
    dot: "#D4AF37",
    bgLight: "rgba(212,175,55,0.16)",
    bgDark: "rgba(212,175,55,0.22)",
    textLight: "#8C6D23",
    textDark: "#F5DF99",
  },
  doc: {
    label: "ส่งเอกสาร / งาน",
    dot: "#E11D48",
    bgLight: "rgba(225,29,72,0.1)",
    bgDark: "rgba(251,113,133,0.18)",
    textLight: "#BE123C",
    textDark: "#FDA4AF",
  },
  benefit: {
    label: "สิทธิ์สวัสดิการ",
    dot: "#10B981",
    bgLight: "rgba(16,185,129,0.12)",
    bgDark: "rgba(52,211,153,0.18)",
    textLight: "#047857",
    textDark: "#6EE7B7",
  },
  checkin: {
    label: "Check-in ทีม",
    dot: "#2563EB",
    bgLight: "rgba(37,99,235,0.11)",
    bgDark: "rgba(96,165,250,0.2)",
    textLight: "#1D4ED8",
    textDark: "#93C5FD",
  },
};

function parseIso(iso: string): { year: number; month: number; day: number } | null {
  const m = iso?.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) };
}

function toIso(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const p = parseIso(baseIso);
  if (!p) return baseIso;
  const d = new Date(p.year, p.month, p.day + deltaDays);
  return toIso(d.getFullYear(), d.getMonth(), d.getDate());
}

function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function buildPortalEvents(data: PortalHomeData): PortalCalendarEvent[] {
  const events: PortalCalendarEvent[] = [];

  // 1. Timeline Milestones (D-14, D-7, DAY1, MONTH1, DAY119)
  const timeline = data.timeline ?? [];
  const hasDay1InTimeline = timeline.some((m) => m.code === "DAY1");
  const probationMilestone = timeline.find((m) => m.code === "DAY119");

  for (const m of timeline) {
    if (!m.dueDate) continue;
    const isDay1 = m.code === "DAY1";
    const isProbation = m.code === "DAY119";
    events.push({
      id: `ms-${m.code}`,
      date: m.dueDate.slice(0, 10),
      title: isDay1
        ? "วันเริ่มงานวันแรก (Day 1)"
        : isProbation
        ? "วันครบทดลองงาน 119 วัน (ประเมินผ่านโปร)"
        : `หมุดหมาย: ${m.name}`,
      subtitle: isDay1
        ? data.day1?.arrivalTime
          ? `รายงานตัว ${data.day1.arrivalTime.slice(0, 5)} น. · ${data.day1.meetingPoint || "ตามจุดนัดพบ"}`
          : "ปฐมนิเทศและพบ Buddy พี่เลี้ยง"
        : isProbation
        ? "หัวหน้าประเมินผลงาน 6 ด้าน และปลดล็อกสิทธิ์หลังผ่านโปร"
        : m.done
        ? "ผ่านช่วงนี้เรียบร้อยแล้ว"
        : "กำหนดการตามแผน Onboarding 119 วัน",
      category: "milestone",
      done: m.done,
      important: isDay1 || isProbation,
      action: isDay1 ? { label: "ดูคู่มือวันแรก", tab: "day1" } : undefined,
    });
  }

  if (!hasDay1InTimeline && data.startDate) {
    events.push({
      id: "ms-start",
      date: data.startDate.slice(0, 10),
      title: "วันเริ่มงานวันแรก (Day 1)",
      subtitle: data.day1?.meetingPoint || "ปฐมนิเทศและพบ Buddy พี่เลี้ยง",
      category: "milestone",
      important: true,
      action: { label: "ดูคู่มือวันแรก", tab: "day1" },
    });
  }

  // 2. My Tasks (e.g., อัปโหลดเอกสาร + กรอกข้อมูลที่ขาด)
  for (const t of data.myTasks ?? []) {
    if (!t.dueDate) continue;
    events.push({
      id: `task-${t.id}`,
      date: t.dueDate.slice(0, 10),
      title: t.title,
      subtitle: t.status === "done" ? "ทำเสร็จเรียบร้อยแล้ว" : "งานที่น้องต้องดำเนินการให้เสร็จภายในวันนี้",
      category: "doc",
      done: t.status === "done",
      important: t.status !== "done",
      action: { label: "ไปจัดการเอกสาร", tab: "docs" },
    });
  }

  // 3. Document Deadlines (grouped by dueDate so 8 docs on same day stay super clean!)
  const docsByDate = new Map<string, NonNullable<PortalHomeData["documents"]>>();
  for (const d of data.documents ?? []) {
    if (!d.dueDate) continue;
    const key = d.dueDate.slice(0, 10);
    const list = docsByDate.get(key);
    if (list) list.push(d);
    else docsByDate.set(key, [d]);
  }
  for (const [date, list] of docsByDate.entries()) {
    const doneCount = list.filter((d) =>
      ["submitted", "under_review", "verified", "approved", "waived"].includes(d.status)
    ).length;
    const allDone = doneCount === list.length;
    const rejected = list.filter((d) => d.status === "rejected").length;
    events.push({
      id: `docs-${date}`,
      date,
      title: `เดดไลน์ส่งเอกสาร (${doneCount}/${list.length} รายการ)`,
      subtitle: allDone
        ? "ส่งเอกสารครบทุกรายการแล้ว"
        : rejected > 0
        ? `มีเอกสารต้องส่งใหม่ ${rejected} รายการ · กดเพื่ออัปโหลดผ่าน OCR`
        : list
            .filter((d) => !["verified", "approved", "waived"].includes(d.status))
            .slice(0, 3)
            .map((d) => `${d.name} (${DOC_STATUS_LABELS[d.status] ?? d.status})`)
            .join(", "),
      category: "doc",
      done: allDone,
      important: !allDone,
      action: { label: "ไปหน้าส่งเอกสาร", tab: "docs" },
    });
  }

  // 4. Benefits Eligibility Dates
  for (const b of data.benefits ?? []) {
    if (!b.eligibleDate) continue;
    const active = ["eligible", "enrolled"].includes(b.status);
    events.push({
      id: `ben-${b.name}-${b.eligibleDate}`,
      date: b.eligibleDate.slice(0, 10),
      title: `เริ่มใช้สิทธิ์: ${b.name}`,
      subtitle: b.note || BENEFIT_STATUS_LABELS[b.status] || "สิทธิสวัสดิการตามรอบบริษัท",
      category: "benefit",
      done: active,
      action: { label: "ดูสิทธิ์สวัสดิการ", tab: "benefits" },
    });
  }

  // 5. Guided Check-in Checkpoints (Week 1 Buddy + Day 60 / Day 90 Manager Check-ins)
  if (data.startDate) {
    const base = data.startDate.slice(0, 10);
    events.push({
      id: "chk-week1",
      date: shiftIsoDate(base, 5),
      title: "Check-in สัปดาห์แรกกับ Buddy",
      subtitle: `พูดคุยการปรับตัวสัปดาห์แรกกับ ${data.buddy || "Buddy พี่เลี้ยง"}`,
      category: "checkin",
    });

    if (probationMilestone) {
      events.push({
        id: "chk-day60",
        date: shiftIsoDate(base, 60),
        title: "Check-in 60 วันกับหัวหน้างาน",
        subtitle: `ติดตามความคืบหน้าและเป้าหมายกับ ${data.manager || "หัวหน้างาน"}`,
        category: "checkin",
      });
      events.push({
        id: "chk-day90",
        date: shiftIsoDate(base, 90),
        title: "Check-in 90 วัน · เตรียมความพร้อมก่อนผ่านโปร",
        subtitle: `ทบทวนผลงาน 6 ด้านก่อนประเมินครบ 119 วันกับ ${data.manager || "หัวหน้างาน"}`,
        category: "checkin",
      });
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}

export function PortalCalendarView({
  data,
  lightPhone,
  onNavigateTab,
  variant = "compact",
}: PortalCalendarViewProps) {
  const isDesktopGrid = variant === "desktop";
  const allEvents = useMemo(() => buildPortalEvents(data), [data]);
  const [filter, setFilter] = useState<"all" | CalendarCategory>("all");

  const filteredEvents = useMemo(
    () =>
      filter === "all"
        ? allEvents
        : allEvents.filter((e) => e.category === filter),
    [allEvents, filter]
  );

  // Pick initial focus date: earliest upcoming event or startDate
  const initialFocus = useMemo(() => {
    const today = todayIso();
    const upcoming = allEvents.find((e) => e.date >= today && !e.done);
    return upcoming?.date ?? data.startDate?.slice(0, 10) ?? today;
  }, [allEvents, data.startDate]);

  const parsedInit = parseIso(initialFocus) ?? {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    day: new Date().getDate(),
  };

  const [viewYear, setViewYear] = useState(parsedInit.year);
  const [viewMonth, setViewMonth] = useState(parsedInit.month);
  const [selectedDate, setSelectedDate] = useState(initialFocus);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, PortalCalendarEvent[]>();
    for (const ev of filteredEvents) {
      const arr = map.get(ev.date);
      if (arr) arr.push(ev);
      else map.set(ev.date, [ev]);
    }
    return map;
  }, [filteredEvents]);

  const jumpToDate = (iso: string) => {
    const p = parseIso(iso);
    if (!p) return;
    setViewYear(p.year);
    setViewMonth(p.month);
    setSelectedDate(iso);
  };

  // Key quick-jump shortcuts
  const docDeadline = allEvents.find((e) => e.category === "doc");
  const day1Event = allEvents.find((e) => e.id === "ms-DAY1" || e.id === "ms-start");
  const probationEvent = allEvents.find((e) => e.id === "ms-DAY119");

  // Build calendar cells for viewYear / viewMonth
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const today = todayIso();

  const cardSx = lightPhone
    ? {
        bgcolor: "#FFFFFF",
        backgroundImage: "none",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
        border: "1px solid rgba(96, 67, 32, 0.08)",
        boxShadow: "0 2px 12px -4px rgba(96, 67, 32, 0.06)",
      }
    : {
        bgcolor: "rgba(65, 45, 22, 0.96)",
        backgroundImage: "none",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
        border: "1px solid rgba(212, 175, 55, 0.22)",
        boxShadow: "0 8px 24px -8px rgba(0, 0, 0, 0.45)",
      };
  const softTileBg = lightPhone ? "#F6F4EF" : "rgba(255,255,255,0.05)";
  const strongColor = lightPhone ? "#604320" : "#FFFFFF";
  const mutedColor = lightPhone ? "#756C63" : "#B1A79B";

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function categoryIcon(cat: CalendarCategory) {
    if (cat === "milestone") return <Award size={15} />;
    if (cat === "doc") return <FileText size={15} />;
    if (cat === "benefit") return <Gift size={15} />;
    return <Users size={15} />;
  }

  const calendarCard = (
    <Paper sx={{ p: isDesktopGrid ? 2.5 : 2, borderRadius: "24px", ...cardSx }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 1.75 }}
      >
        <Stack direction="row" spacing={0.85} alignItems="center">
          <CalendarDays size={isDesktopGrid ? 20 : 17} color="#C89B3C" />
          <Typography
            sx={{
              fontSize: isDesktopGrid ? 18 : 15,
              fontWeight: 700,
              color: strongColor,
            }}
          >
            {THAI_MONTHS[viewMonth]} {viewYear + 543}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={0.5} alignItems="center">
          <ButtonBase
            onClick={() => jumpToDate(today)}
            sx={{
              px: 1.25,
              py: 0.45,
              borderRadius: 99,
              fontSize: 11,
              fontWeight: 600,
              bgcolor: softTileBg,
              color: strongColor,
            }}
          >
            วันนี้
          </ButtonBase>
          <IconButton
            size="small"
            onClick={prevMonth}
            aria-label="เดือนก่อนหน้า"
            sx={{ width: 30, height: 30, bgcolor: softTileBg, color: strongColor }}
          >
            <ChevronLeft size={16} />
          </IconButton>
          <IconButton
            size="small"
            onClick={nextMonth}
            aria-label="เดือนถัดไป"
            sx={{ width: 30, height: 30, bgcolor: softTileBg, color: strongColor }}
          >
            <ChevronRight size={16} />
          </IconButton>
        </Stack>
      </Stack>

      {/* Weekday Headers */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          textAlign: "center",
          mb: isDesktopGrid ? 0 : 0.75,
          ...(isDesktopGrid
            ? {
                borderTopLeftRadius: "14px",
                borderTopRightRadius: "14px",
                border: lightPhone
                  ? "1px solid rgba(96, 67, 32,0.1)"
                  : "1px solid rgba(212,175,55,0.2)",
                borderBottom: "none",
                bgcolor: lightPhone
                  ? "rgba(96, 67, 32,0.035)"
                  : "rgba(255,255,255,0.04)",
                py: 1,
              }
            : {}),
        }}
      >
        {WEEKDAYS.map((d, idx) => (
          <Typography
            key={d}
            sx={{
              fontSize: isDesktopGrid ? 12 : 10.5,
              fontWeight: 700,
              color: idx === 0 || idx === 6 ? "#C89B3C" : mutedColor,
            }}
          >
            {d}
          </Typography>
        ))}
      </Box>

      {/* Date Grid */}
      {isDesktopGrid ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            borderLeft: lightPhone
              ? "1px solid rgba(96, 67, 32,0.1)"
              : "1px solid rgba(212,175,55,0.2)",
            borderTop: lightPhone
              ? "1px solid rgba(96, 67, 32,0.1)"
              : "1px solid rgba(212,175,55,0.2)",
            borderBottomLeftRadius: "14px",
            borderBottomRightRadius: "14px",
            overflow: "hidden",
          }}
        >
          {cells.map((day, idx) => {
            const cellBorder = lightPhone
              ? "1px solid rgba(96, 67, 32,0.1)"
              : "1px solid rgba(212,175,55,0.18)";
            if (!day) {
              return (
                <Box
                  key={`empty-${idx}`}
                  sx={{
                    aspectRatio: "1 / 1",
                    minHeight: 92,
                    borderRight: cellBorder,
                    borderBottom: cellBorder,
                    bgcolor: lightPhone
                      ? "rgba(96, 67, 32,0.02)"
                      : "rgba(255,255,255,0.015)",
                  }}
                />
              );
            }

            const iso = toIso(viewYear, viewMonth, day);
            const dayEvents = eventsByDate.get(iso) ?? [];
            const isSelected = selectedDate === iso;
            const isToday = today === iso;

            return (
              <ButtonBase
                key={iso}
                onClick={() => setSelectedDate(iso)}
                sx={{
                  aspectRatio: "1 / 1",
                  minHeight: 92,
                  p: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  justifyContent: "flex-start",
                  textAlign: "left",
                  gap: 0.5,
                  fontFamily: "inherit",
                  borderRight: cellBorder,
                  borderBottom: cellBorder,
                  bgcolor: isSelected
                    ? lightPhone
                      ? "rgba(96, 67, 32,0.08)"
                      : "rgba(212,175,55,0.16)"
                    : dayEvents.length > 0
                    ? lightPhone
                      ? "rgba(212,175,55,0.06)"
                      : "rgba(212,175,55,0.07)"
                    : "transparent",
                  boxShadow: isSelected
                    ? `inset 0 0 0 2px ${lightPhone ? "#604320" : "#D4AF37"}`
                    : "none",
                  transition: "background-color 150ms ease",
                  "&:hover": {
                    bgcolor: isSelected
                      ? lightPhone
                        ? "rgba(96, 67, 32,0.11)"
                        : "rgba(212,175,55,0.2)"
                      : lightPhone
                      ? "rgba(96, 67, 32,0.04)"
                      : "rgba(255,255,255,0.06)",
                  },
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box
                    className="tabular-nums"
                    sx={{
                      width: 26,
                      height: 26,
                      borderRadius: "8px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12.5,
                      fontWeight: isSelected || isToday || dayEvents.length > 0 ? 700 : 500,
                      bgcolor: isSelected
                        ? lightPhone
                          ? "#97692B"
                          : "#D4AF37"
                        : isToday
                        ? "rgba(212,175,55,0.22)"
                        : "transparent",
                      color: isSelected
                        ? lightPhone
                          ? "#FFF6DC"
                          : "#362612"
                        : strongColor,
                      border:
                        isToday && !isSelected
                          ? "1.5px solid #C89B3C"
                          : "1px solid transparent",
                    }}
                  >
                    {day}
                  </Box>
                  {dayEvents.length > 2 && (
                    <Typography
                      className="tabular-nums"
                      sx={{ fontSize: 10, fontWeight: 700, color: mutedColor }}
                    >
                      +{dayEvents.length - 2}
                    </Typography>
                  )}
                </Stack>

                <Stack spacing={0.35} sx={{ mt: 0.25, minWidth: 0 }}>
                  {dayEvents.slice(0, 2).map((ev) => {
                    const meta = CATEGORY_META[ev.category];
                    return (
                      <Box
                        key={ev.id}
                        sx={{
                          px: 0.65,
                          py: 0.25,
                          borderRadius: "6px",
                          bgcolor: lightPhone ? meta.bgLight : meta.bgDark,
                          color: lightPhone ? meta.textLight : meta.textDark,
                          fontSize: 10,
                          fontWeight: 700,
                          lineHeight: 1.25,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          borderLeft: `2.5px solid ${meta.dot}`,
                        }}
                      >
                        {ev.title}
                      </Box>
                    );
                  })}
                </Stack>
              </ButtonBase>
            );
          })}
        </Box>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: "4px",
          }}
        >
          {cells.map((day, idx) => {
            if (!day) return <Box key={`empty-${idx}`} sx={{ height: 38 }} />;
            const iso = toIso(viewYear, viewMonth, day);
            const dayEvents = eventsByDate.get(iso) ?? [];
            const isSelected = selectedDate === iso;
            const isToday = today === iso;
            const uniqueDots = Array.from(
              new Set(dayEvents.map((e) => CATEGORY_META[e.category].dot))
            ).slice(0, 3);

            return (
              <ButtonBase
                key={iso}
                onClick={() => setSelectedDate(iso)}
                sx={{
                  height: 38,
                  borderRadius: "10px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "2px",
                  position: "relative",
                  fontFamily: "inherit",
                  bgcolor: isSelected
                    ? lightPhone
                      ? "#97692B"
                      : "#D4AF37"
                    : dayEvents.length > 0
                    ? lightPhone
                      ? "rgba(212,175,55,0.1)"
                      : "rgba(212,175,55,0.16)"
                    : "transparent",
                  color: isSelected
                    ? lightPhone
                      ? "#F5DF99"
                      : "#362612"
                    : strongColor,
                  border:
                    isToday && !isSelected
                      ? "1.5px solid #C89B3C"
                      : isSelected
                      ? "1px solid rgba(240,213,136,0.65)"
                      : "1px solid transparent",
                  "&:hover": {
                    bgcolor: isSelected
                      ? lightPhone
                        ? "#97692B"
                        : "#E6C567"
                      : lightPhone
                      ? "rgba(96, 67, 32,0.06)"
                      : "rgba(255,255,255,0.1)",
                  },
                }}
              >
                <Typography
                  className="tabular-nums"
                  sx={{
                    fontSize: 12,
                    fontWeight: isSelected || dayEvents.length > 0 ? 700 : 500,
                    lineHeight: 1,
                  }}
                >
                  {day}
                </Typography>
                <Stack direction="row" spacing="2px" sx={{ height: 5, alignItems: "center" }}>
                  {uniqueDots.map((color) => (
                    <Box
                      key={color}
                      sx={{
                        width: 4.5,
                        height: 4.5,
                        borderRadius: "50%",
                        bgcolor: isSelected
                          ? lightPhone
                            ? "#F5DF99"
                            : "#362612"
                          : color,
                      }}
                    />
                  ))}
                </Stack>
              </ButtonBase>
            );
          })}
        </Box>
      )}

      {/* Category Filter Pills */}
      <Stack
        direction="row"
        flexWrap="wrap"
        gap={0.65}
        sx={{
          mt: 1.5,
          pt: 1.25,
          borderTop: lightPhone
            ? "1px solid rgba(96, 67, 32,0.06)"
            : "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {(
          [
            { id: "all", label: "ทั้งหมด" },
            { id: "doc", label: "เอกสาร/งาน" },
            { id: "milestone", label: "หมุดหมาย/โปร" },
            { id: "benefit", label: "สวัสดิการ" },
            { id: "checkin", label: "Check-in" },
          ] as const
        ).map((item) => {
          const active = filter === item.id;
          const dot =
            item.id !== "all" ? CATEGORY_META[item.id].dot : undefined;
          return (
            <ButtonBase
              key={item.id}
              onClick={() => setFilter(item.id)}
              sx={{
                px: 1.15,
                py: 0.45,
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
                bgcolor: active
                  ? lightPhone
                    ? "#97692B"
                    : "#D4AF37"
                  : softTileBg,
                color: active
                  ? lightPhone
                    ? "#FFF6DC"
                    : "#362612"
                  : mutedColor,
              }}
            >
              {dot && (
                <Box
                  sx={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    bgcolor: dot,
                  }}
                />
              )}
              <span>{item.label}</span>
            </ButtonBase>
          );
        })}
      </Stack>
    </Paper>
  );

  const agendaCard = (
    <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 1.25 }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 700, color: strongColor }}>
          กำหนดการวันที่ {formatThaiDate(selectedDate)}
        </Typography>
        <Chip
          size="small"
          className="tabular-nums"
          label={`${selectedEvents.length} รายการ`}
          sx={{
            height: 22,
            fontSize: 10.5,
            bgcolor: softTileBg,
            color: strongColor,
          }}
        />
      </Stack>

      {selectedEvents.length === 0 ? (
        <Typography sx={{ py: 2.5, textAlign: "center", fontSize: 12.5, color: mutedColor }}>
          ไม่มีกำหนดส่งหรือกิจกรรมในวันนี้ · กดเลือกช่องวันที่มีรายการบนปฏิทินได้เลยครับ
        </Typography>
      ) : (
        <Stack spacing={1}>
          {selectedEvents.map((ev) => {
            const meta = CATEGORY_META[ev.category];
            return (
              <Box
                key={ev.id}
                sx={{
                  p: 1.5,
                  borderRadius: "16px",
                  bgcolor: softTileBg,
                  borderLeft: `3.5px solid ${meta.dot}`,
                }}
              >
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: "9px",
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      bgcolor: lightPhone ? meta.bgLight : meta.bgDark,
                      color: lightPhone ? meta.textLight : meta.textDark,
                    }}
                  >
                    {ev.done ? <CheckCircle2 size={15} /> : categoryIcon(ev.category)}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: strongColor }}>
                      {ev.title}
                    </Typography>
                    <Typography sx={{ mt: 0.25, fontSize: 11.5, color: mutedColor }}>
                      {ev.subtitle}
                    </Typography>
                    {ev.action && (
                      <ButtonBase
                        onClick={() => onNavigateTab(ev.action!.tab)}
                        sx={{
                          mt: 0.85,
                          px: 1.25,
                          py: 0.45,
                          borderRadius: 99,
                          fontSize: 11,
                          fontWeight: 700,
                          background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                          color: "#362612",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 0.5,
                        }}
                      >
                        <span>{ev.action.label}</span>
                        <ArrowRight size={12} />
                      </ButtonBase>
                    )}
                  </Box>
                </Stack>
              </Box>
            );
          })}
        </Stack>
      )}
    </Paper>
  );

  const roadmapCard = (
    <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
      <Stack direction="row" alignItems="center" spacing={0.85} sx={{ mb: 1.25 }}>
        <Clock size={15} color="#C89B3C" />
        <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: strongColor }}>
          กำหนดการสำคัญทั้งหมด ({filteredEvents.length})
        </Typography>
      </Stack>

      <Stack spacing={0.85} sx={{ maxHeight: isDesktopGrid ? 360 : undefined, overflowY: isDesktopGrid ? "auto" : undefined }}>
        {filteredEvents.map((ev) => {
          const meta = CATEGORY_META[ev.category];
          const isActive = ev.date === selectedDate;
          return (
            <ButtonBase
              key={`list-${ev.id}`}
              onClick={() => jumpToDate(ev.date)}
              sx={{
                width: "100%",
                p: 1.25,
                borderRadius: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.25,
                textAlign: "left",
                bgcolor: isActive
                  ? lightPhone
                    ? "rgba(96, 67, 32,0.08)"
                    : "rgba(212,175,55,0.14)"
                  : softTileBg,
                border: isActive
                  ? "1px solid rgba(212,175,55,0.45)"
                  : "1px solid transparent",
              }}
            >
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  flexShrink: 0,
                  bgcolor: meta.dot,
                }}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: strongColor }}>
                  {ev.title}
                </Typography>
                <Typography noWrap sx={{ fontSize: 10.5, color: mutedColor }}>
                  {meta.label}
                </Typography>
              </Box>
              <Typography
                className="tabular-nums"
                sx={{
                  fontSize: 11,
                  fontWeight: 700,
                  flexShrink: 0,
                  color: lightPhone ? "#9A7422" : "#F0D588",
                }}
              >
                {formatThaiDate(ev.date)}
              </Typography>
            </ButtonBase>
          );
        })}
      </Stack>
    </Paper>
  );

  return (
    <Stack spacing={2}>
      {/* Top Quick-Jump Key Dates Strip */}
      <Stack direction="row" flexWrap="wrap" gap={0.75}>
        {[
          docDeadline
            ? {
                key: "doc",
                date: docDeadline.date,
                label: `ส่งเอกสาร · ${formatThaiDate(docDeadline.date)}`,
                icon: FileText,
                accent: "#FB7185",
                border: "rgba(225,29,72,0.38)",
              }
            : null,
          day1Event
            ? {
                key: "day1",
                date: day1Event.date,
                label: `วันแรก · ${formatThaiDate(day1Event.date)}`,
                icon: Sparkles,
                accent: "#E6C567",
                border: "rgba(212,175,55,0.45)",
              }
            : null,
          probationEvent
            ? {
                key: "probation",
                date: probationEvent.date,
                label: `ครบโปร · ${formatThaiDate(probationEvent.date)}`,
                icon: Award,
                accent: "#E6C567",
                border: "rgba(212,175,55,0.45)",
              }
            : null,
        ]
          .filter((item): item is NonNullable<typeof item> => Boolean(item))
          .map((item) => {
            const Icon = item.icon;
            const active = selectedDate === item.date;
            const activeBg = lightPhone ? "#604320" : "#D4AF37";
            const idleBg = lightPhone ? "#FFFFFF" : "rgba(96, 67, 32,0.95)";
            return (
              <ButtonBase
                key={item.key}
                onClick={() => jumpToDate(item.date)}
                sx={{
                  px: 1.35,
                  py: 0.6,
                  borderRadius: 9999,
                  fontSize: 11,
                  fontWeight: 700,
                  fontFamily: "inherit",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.6,
                  bgcolor: active ? activeBg : idleBg,
                  color: active
                    ? lightPhone
                      ? "#F5DF99"
                      : "#362612"
                    : strongColor,
                  border: `1px solid ${active ? activeBg : item.border}`,
                  transition: "background-color 160ms ease, transform 140ms ease",
                  "&:hover": {
                    bgcolor: active
                      ? lightPhone
                        ? "#875F2D"
                        : "#E6C567"
                      : lightPhone
                      ? "rgba(96, 67, 32,0.06)"
                      : "rgba(130, 91, 43,0.98)",
                  },
                }}
              >
                <Icon
                  size={12.5}
                  color={
                    active
                      ? lightPhone
                        ? "#F5DF99"
                        : "#362612"
                      : item.accent
                  }
                />
                <span>{item.label}</span>
              </ButtonBase>
            );
          })}
      </Stack>

      {isDesktopGrid ? (
        <Grid container spacing={2.5} alignItems="flex-start">
          <Grid size={{ xs: 12, lg: 8 }}>{calendarCard}</Grid>
          <Grid size={{ xs: 12, lg: 4 }}>
            <Stack spacing={2}>
              {agendaCard}
              {roadmapCard}
            </Stack>
          </Grid>
        </Grid>
      ) : (
        <>
          {calendarCard}
          {agendaCard}
          {roadmapCard}
        </>
      )}
    </Stack>
  );
}
