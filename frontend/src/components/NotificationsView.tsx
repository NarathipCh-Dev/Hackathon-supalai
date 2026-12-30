"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  Bell,
  ClipboardList,
  Clock,
  AlertTriangle,
  Flame,
  HeartPulse,
  Sparkles,
  Award,
  MessageSquareWarning,
  Mail,
  Smartphone,
  Play,
  Calendar,
  User,
  Users,
} from "lucide-react";
import { formatThaiDate, formatThaiDateTime } from "@/lib/api";
import { countTodo, notificationGroupKey } from "@/lib/taskAccess";
import type { HireFocus, NewHireSummary, NotificationItem } from "@/lib/types";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

type Scope = "todo" | "mine" | "all";
type NotifFilter = "all" | "urgent" | "assigned" | "milestone";

export interface FormattedNotif {
  category: Exclude<NotifFilter, "all">;
  badge: string;
  title: string;
  description: string;
  newHire?: string;
  dueText?: string;
  tone: "navy" | "gold" | "rose" | "amber";
  icon: React.ComponentType<{ size?: number }>;
}

const TEAM_NAMES: Record<string, string> = {
  HR: "ฝ่าย HR",
  IT: "ฝ่าย IT",
  GA: "ฝ่ายธุรการ (GA)",
  PAYROLL: "ฝ่าย Payroll",
  TRAINING: "ฝ่ายฝึกอบรม",
  SAFETY: "ฝ่าย จป. ความปลอดภัย",
};

const TEAM_DUTY_PHRASES: Record<string, string> = {
  IT: "จัดเตรียมบัญชีและอุปกรณ์ IT",
  GA: "จัดเตรียมบัตรพนักงาน โต๊ะทำงาน และอุปกรณ์",
  HR: "จัดเตรียมเอกสารและแผนต้อนรับ",
  PAYROLL: "จัดเตรียมข้อมูลเงินเดือนและประกันสังคม",
  TRAINING: "จัดเตรียมคอร์สฝึกอบรมและปฐมนิเทศ",
  SAFETY: "จัดเตรียมอุปกรณ์ความปลอดภัยและการอบรม จป.",
};

function startCountdownText(hire?: NewHireSummary): string | null {
  if (!hire?.startDate) return null;
  const start = new Date(`${hire.startDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((start.getTime() - today.getTime()) / 86_400_000);
  if (diffDays > 0) return `เริ่มทำงานในอีก ${diffDays} วัน`;
  if (diffDays === 0) return "เริ่มทำงานวันนี้";
  return `เริ่มทำงานแล้ว (${formatThaiDate(hire.startDate)})`;
}

const CHANNEL_LABELS: Record<string, string> = {
  email: "อีเมล",
  portal: "พอร์ทัล",
  chat: "Google Chat",
};

const DELIVERY_STATUS_LABELS: Record<string, string> = {
  sent: "ส่งแล้ว",
  queued: "รอส่ง",
  failed: "ส่งไม่สำเร็จ",
};

function str(val: unknown): string {
  return typeof val === "string" || typeof val === "number" ? String(val) : "";
}

export function formatNotification(
  n: NotificationItem,
  hire?: NewHireSummary
): FormattedNotif {
  const p = n.payload ?? {};
  const task = str(p.task);
  const newHire = str(p.newHire) || hire?.name || "";
  const due = str(p.due);
  const days = str(p.days);
  const body = str(p.body);
  const dueText = due ? formatThaiDate(due) : undefined;
  const teamLabel = n.toTeam
    ? TEAM_NAMES[n.toTeam] ?? `ฝ่าย ${n.toTeam}`
    : n.toUser
    ? `คุณ${n.toUser}`
    : "ผู้รับผิดชอบ";
  const dutyPhrase =
    (n.toTeam && TEAM_DUTY_PHRASES[n.toTeam]) || "จัดเตรียมอุปกรณ์และความพร้อม";
  const startText = startCountdownText(hire);

  switch (n.template) {
    case "TASK_ASSIGNED":
      return {
        category: "assigned",
        badge: "มอบหมายงานใหม่",
        title: newHire
          ? `จะมีพนักงานใหม่ "${newHire}" ${startText ?? "เข้าเริ่มงานเร็วๆ นี้"}`
          : task || "มีงานเตรียมความพร้อมใหม่",
        description: `ขอให้${teamLabel}${dutyPhrase}สำหรับพนักงานใหม่: ${
          task || "ดำเนินการตามแผน Onboarding"
        }${dueText ? ` (ภายใน ${dueText})` : ""}`,
        newHire: newHire || undefined,
        dueText,
        tone: "navy",
        icon: ClipboardList,
      };
    case "TASK_DUE_SOON":
      return {
        category: "urgent",
        badge: "ใกล้ครบกำหนด",
        title: newHire
          ? `จะมีพนักงานใหม่ "${newHire}" ${startText ?? "ใกล้เริ่มงานแล้ว"}`
          : task || "งานใกล้ครบกำหนดส่ง",
        description: `ขอให้${teamLabel}เร่ง${dutyPhrase}สำหรับพนักงานใหม่: ${
          task || "งานเตรียมความพร้อม"
        }${dueText ? ` (ครบกำหนด ${dueText})` : ""}`,
        newHire: newHire || undefined,
        dueText,
        tone: "gold",
        icon: Clock,
      };
    case "TASK_OVERDUE":
      return {
        category: "urgent",
        badge: "เลยกำหนด · แจ้งหัวหน้า (L1)",
        title: newHire
          ? `งานเตรียมรับ "${newHire}" เลยกำหนด ${days || "1"} วัน${
              startText ? ` (${startText})` : ""
            }`
          : task || "งานเลยกำหนดส่ง",
        description: `ขอให้${teamLabel}เร่ง${dutyPhrase}: ${
          task || "งานค้าง"
        } สำหรับพนักงานใหม่`,
        newHire: newHire || undefined,
        dueText,
        tone: "amber",
        icon: AlertTriangle,
      };
    case "TASK_ESCALATED":
      return {
        category: "urgent",
        badge: "ยกระดับถึง HR (L2)",
        title: newHire
          ? `งานเตรียมรับ "${newHire}" ค้างเกินกำหนด ${days || "2+"} วัน`
          : task || "งานค้างเกินกำหนด",
        description: `${teamLabel}ยังไม่ปิดงาน "${
          task || "เตรียมความพร้อม"
        }"${startText ? ` · พนักงาน${startText}` : ""}`,
        newHire: newHire || undefined,
        dueText,
        tone: "rose",
        icon: Flame,
      };
    case "TASK_ISSUE":
      return {
        category: "urgent",
        badge: "แจ้งปัญหาในงาน",
        title: task || "พบปัญหาในการดำเนินงาน",
        description: body || "ผู้รับงานแจ้งปัญหาเข้ามา กรุณาตรวจสอบ",
        newHire: newHire || undefined,
        tone: "rose",
        icon: MessageSquareWarning,
      };
    case "ISSUE_RESOLVED":
      return {
        category: "milestone",
        badge: "แก้ปัญหาแล้ว",
        title: task || "แก้ปัญหาในงานแล้ว",
        description: `${str(p.by) ? `${str(p.by)}: ` : ""}${str(p.resolution)}`,
        newHire: newHire || undefined,
        tone: "gold",
        icon: Award,
      };
    case "PULSE_ALERT":
      return {
        category: "urgent",
        badge: "เตือนความรู้สึกน้องใหม่",
        title: `Pulse Check: ${newHire || "พนักงานใหม่"} ต้องการความช่วยเหลือ`,
        description: `${str(p.checkpoint) ? `[${str(p.checkpoint)}] ` : ""}${
          body || "น้องกดส่งสัญญาณกังวล กรุณาติดต่อดูแลน้อง"
        }`,
        newHire: newHire || undefined,
        tone: "rose",
        icon: HeartPulse,
      };
    case "REVIEW_SUBMITTED": {
      const outcome =
        { pass: "ผ่านทดลองงาน", extend: "ขยายเวลา", fail: "ไม่ผ่าน" }[str(p.outcome)] ?? "";
      return {
        category: "milestone",
        badge: "ผลประเมินรอยืนยัน",
        title: `ผลทดลองงาน: ${newHire || "พนักงานใหม่"}`,
        description: `${str(p.reviewer) || "หัวหน้า"} ส่งผลประเมินแล้ว${
          outcome ? ` (${outcome})` : ""
        } รอ HR ยืนยันเพื่อส่งกลับ Manpower`,
        newHire: newHire || undefined,
        tone: "gold",
        icon: Award,
      };
    }
    case "DOC_SUBMITTED":
      return {
        category: "assigned",
        badge: "เอกสารรอตรวจ",
        title: str(p.document) || "มีเอกสารรอตรวจ",
        description: `${newHire || "พนักงานใหม่"} ส่งเอกสารแล้ว เปิดดูและตรวจได้ที่แท็บเอกสารในหน้าพนักงาน`,
        newHire: newHire || undefined,
        tone: "gold",
        icon: ClipboardList,
      };
    case "NEW_HIRE_STARTED":
      return {
        category: "milestone",
        badge: "เริ่มงานวันนี้",
        title: `${newHire || "พนักงานใหม่"} เริ่มงานวันนี้`,
        description:
          "ระบบเปลี่ยนสถานะเป็นกำลังทดลองงานอัตโนมัติ พร้อมส่งแจ้งเตือนไปยังหัวหน้าและ Manpower",
        newHire: newHire || undefined,
        tone: "gold",
        icon: Sparkles,
      };
    case "PROBATION_REMINDER":
      return {
        category: "milestone",
        badge: "เตือนประเมินทดลองงาน",
        title: `ประเมินทดลองงาน: ${newHire || "พนักงานใหม่"}`,
        description: `อีก ${days || "7"} วันครบทดลองงาน กรุณาส่งผลประเมิน 6 ด้าน${dueText ? ` ภายใน ${dueText}` : ""}`,
        newHire: newHire || undefined,
        dueText,
        tone: "gold",
        icon: Award,
      };
    default: {
      const readablePairs = Object.entries(p)
        .filter(([, v]) => typeof v === "string" || typeof v === "number")
        .map(([, v]) => String(v))
        .join(" · ");
      return {
        category: "milestone",
        badge: "แจ้งเตือนระบบ",
        title: task || newHire || "อัปเดตสถานะ Onboarding",
        description: readablePairs || "มีการอัปเดตข้อมูลในระบบ Onboarding",
        newHire: newHire || undefined,
        dueText,
        tone: "navy",
        icon: Bell,
      };
    }
  }
}

const urgencyRank = (n: NotificationItem) =>
  n.area === "review" ? 0 : n.area === "documents" ? 1 : 2;

interface NotificationsViewProps {
  notifications: NotificationItem[];
  newHires?: NewHireSummary[];
  onOpenHire: (hireId: string, tab: HireFocus) => void;
  isHr: boolean;
  simulating: boolean;
  onRunDailyJobs: () => void;
}

const READ_STORAGE_KEY = "c2c-onboarding:read-notifs";

export const NotificationsView = React.memo(function NotificationsView({
  notifications,
  newHires = [],
  onOpenHire,
  isHr,
  simulating,
  onRunDailyJobs,
}: NotificationsViewProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [filter, setFilter] = useState<NotifFilter>("all");
  const [visibleCount, setVisibleCount] = useState(15);
  const [readKeys, setReadKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(READ_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setReadKeys(new Set(parsed.filter((x) => typeof x === "string")));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function markAsRead(key: string) {
    setReadKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      try {
        window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const [scope, setScope] = useState<Scope>("todo");
  const todoCount = useMemo(() => countTodo(notifications), [notifications]);

  const hireById = useMemo(() => {
    const map = new Map<string, NewHireSummary>();
    for (const h of newHires) map.set(h.id, h);
    return map;
  }, [newHires]);

  const hireByName = useMemo(() => {
    const map = new Map<string, NewHireSummary>();
    for (const h of newHires) map.set(h.name, h);
    return map;
  }, [newHires]);

  const formattedList = useMemo(() => {
    const filtered = notifications.filter((n) => {
      if (scope === "all") return true;
      if (!n.mine) return false;
      if (scope === "mine") return true;
      return Boolean(n.open);
    });

    // รวมแจ้งเตือนงานของพนักงานคนเดียวกันในฝ่ายเดียวกันเป็น 1 แจ้งเตือนเดียว
    const grouped = new Map<
      string,
      { raw: NotificationItem; tasks: string[]; earliestDue?: string }
    >();

    for (const n of filtered) {
      const key = notificationGroupKey(n);
      const taskTitle = str(n.payload?.task);
      const due = str(n.payload?.due);
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, {
          raw: n,
          tasks: taskTitle ? [taskTitle] : [],
          earliestDue: due || undefined,
        });
      } else {
        if (taskTitle && !existing.tasks.includes(taskTitle)) {
          existing.tasks.push(taskTitle);
        }
        if (due && (!existing.earliestDue || due < existing.earliestDue)) {
          existing.earliestDue = due;
        }
      }
    }

    return [...grouped.values()]
      .map(({ raw, tasks, earliestDue }) => {
        const mergedRaw: NotificationItem =
          tasks.length > 1 || earliestDue !== str(raw.payload?.due)
            ? {
                ...raw,
                payload: {
                  ...(raw.payload ?? {}),
                  ...(tasks.length > 0 ? { task: tasks.join(", ") } : {}),
                  ...(earliestDue ? { due: earliestDue } : {}),
                },
              }
            : raw;
        const hire =
          (mergedRaw.newHireId ? hireById.get(mergedRaw.newHireId) : undefined) ??
          (mergedRaw.newHireName ? hireByName.get(mergedRaw.newHireName) : undefined) ??
          (typeof mergedRaw.payload?.newHire === "string"
            ? hireByName.get(mergedRaw.payload.newHire)
            : undefined);
        return { raw: mergedRaw, view: formatNotification(mergedRaw, hire) };
      })
      .sort((a, b) =>
        // แท็บต้องทำ: เรื่องที่คนอื่นรอผลจากเราขึ้นก่อนงานทั่วไป
        scope === "todo" ? urgencyRank(a.raw) - urgencyRank(b.raw) : 0
      );
  }, [notifications, scope, hireById, hireByName]);

  const counts = useMemo(() => {
    let urgent = 0;
    let assigned = 0;
    let milestone = 0;
    for (const item of formattedList) {
      if (item.view.category === "urgent") urgent++;
      else if (item.view.category === "assigned") assigned++;
      else milestone++;
    }
    return { all: formattedList.length, urgent, assigned, milestone };
  }, [formattedList]);

  const visibleList = useMemo(() => {
    const filtered =
      filter === "all"
        ? formattedList
        : formattedList.filter((item) => item.view.category === filter);
    return filtered;
  }, [formattedList, filter]);

  const pagedList = useMemo(
    () => visibleList.slice(0, visibleCount),
    [visibleList, visibleCount]
  );

  return (
    <Stack spacing={2.5}>
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="flex-end"
        justifyContent="space-between"
        gap={2}
      >
        <Box>
          <Typography
            variant="h1"
            sx={{ fontSize: 30, color: isDark ? "#FFF" : "#0D2545" }}
          >
            แจ้งเตือน
          </Typography>
          <Typography sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
            {todoCount > 0
              ? `มี ${todoCount} เรื่องที่รอคุณจัดการ กดที่รายการเพื่อไปทำได้เลย`
              : "ไม่มีเรื่องค้างของคุณ"}
          </Typography>
        </Box>

        {isHr && (
          <Button
            variant="contained"
            color="primary"
            disabled={simulating}
            startIcon={<Play size={14} fill="currentColor" />}
            onClick={onRunDailyJobs}
            sx={{ height: 42 }}
          >
            {simulating ? "กำลังจำลอง..." : "รันงานรายวัน (+10 วัน)"}
          </Button>
        )}
      </Stack>

      <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }}>
        {visibleList.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 7, px: 3, textAlign: "center" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: isDark ? "rgba(212,175,55,0.15)" : "rgba(13,37,69,0.06)",
                color: isDark ? "#F0D588" : "#0D2545",
              }}
            >
              <Bell size={22} />
            </Box>
            <Typography sx={{ mt: 1.5, fontSize: 15, fontWeight: 600 }}>
              {scope === "todo" ? "ไม่มีเรื่องค้างในหมวดนี้" : "ยังไม่มีการแจ้งเตือนในหมวดนี้"}
            </Typography>
            <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
              ระบบเตือนก่อนครบกำหนด 3 วัน เลยกำหนดแจ้งหัวหน้าฝ่าย และค้างเกิน 2 วันแจ้ง HR
            </Typography>
          </Stack>
        ) : (
          <>
            {pagedList.map(({ raw, view }, idx) => {
            const Icon = view.icon;
            const recipient =
              raw.toUser ||
              (raw.toTeam ? TEAM_NAMES[raw.toTeam] ?? `ทีม ${raw.toTeam}` : raw.to) ||
              "ผู้รับผิดชอบงาน";
            const channelLabel = CHANNEL_LABELS[raw.channel] ?? raw.channel;
            const statusLabel = DELIVERY_STATUS_LABELS[raw.status] ?? raw.status;

            const toneMap = {
              rose: {
                bg: isDark ? "rgba(244,63,94,0.2)" : "rgba(244,63,94,0.12)",
                fg: isDark ? "#FDA4AF" : "#BE123C",
              },
              amber: {
                bg: isDark ? "rgba(245,158,11,0.2)" : "rgba(245,158,11,0.14)",
                fg: isDark ? "#FCD34D" : "#B45309",
              },
              gold: {
                bg: isDark ? "rgba(212,175,55,0.22)" : "rgba(212,175,55,0.18)",
                fg: isDark ? "#F5DF99" : "#8C6D23",
              },
              navy: {
                bg: isDark ? "rgba(25,52,91,0.9)" : "rgba(13,37,69,0.08)",
                fg: isDark ? "#F0D588" : "#0D2545",
              },
            }[view.tone];

            const groupKey = notificationGroupKey(raw);
            const isRead = readKeys.has(groupKey) || raw.open === false;
            const clickable = Boolean(raw.newHireId && raw.area);

            return (
              <React.Fragment key={raw.id}>
                {idx > 0 && <Divider />}
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  alignItems={{ sm: "flex-start" }}
                  justifyContent="space-between"
                  spacing={2}
                  role={clickable ? "button" : undefined}
                  tabIndex={clickable ? 0 : undefined}
                  onClick={() => {
                    markAsRead(groupKey);
                    if (raw.newHireId && raw.area) {
                      onOpenHire(raw.newHireId, raw.area);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      markAsRead(groupKey);
                      if (raw.newHireId && raw.area) {
                        onOpenHire(raw.newHireId, raw.area);
                      }
                    }
                  }}
                  sx={{
                    px: 3,
                    py: 2,
                    cursor: clickable ? "pointer" : "default",
                    opacity: isRead ? 0.58 : 1,
                    bgcolor: isRead
                      ? isDark
                        ? "rgba(255,255,255,0.03)"
                        : "rgba(13,37,69,0.045)"
                      : "transparent",
                    transition: "background-color 180ms ease, opacity 180ms ease",
                    "&:hover": {
                      opacity: isRead ? 0.78 : 1,
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.05)"
                        : "rgba(13,37,69,0.06)",
                    },
                  }}
                >
                  <Stack direction="row" spacing={1.75} alignItems="flex-start" sx={{ minWidth: 0 }}>
                    <Box
                      sx={{
                        mt: 0.25,
                        width: 40,
                        height: 40,
                        flexShrink: 0,
                        borderRadius: "14px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bgcolor: toneMap.bg,
                        color: toneMap.fg,
                      }}
                    >
                      <Icon size={18} />
                    </Box>

                    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
                      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                        <Chip
                          size="small"
                          label={view.badge}
                          sx={{
                            height: 22,
                            fontSize: 11,
                            bgcolor: toneMap.bg,
                            color: toneMap.fg,
                          }}
                        />
                        <Typography sx={{ fontSize: 14.5, fontWeight: 600 }}>
                          {view.title}
                        </Typography>
                      </Stack>

                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        {view.description}
                      </Typography>

                      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ pt: 0.25 }}>
                        <Chip
                          size="small"
                          variant="outlined"
                          icon={
                            raw.toTeam ? (
                              <Users size={12} color="#C89B3C" style={{ marginLeft: 6 }} />
                            ) : (
                              <User size={12} color="#C89B3C" style={{ marginLeft: 6 }} />
                            )
                          }
                          label={raw.mine ? `ถึงคุณ (${recipient})` : `ถึง: ${recipient}`}
                          sx={{ height: 24, fontSize: 11.5, fontWeight: 500 }}
                        />
                        {raw.newHireName && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`พนักงาน: ${raw.newHireName}`}
                            sx={{ height: 24, fontSize: 11.5, fontWeight: 500 }}
                          />
                        )}
                        {raw.area && raw.open === false && (
                          <Chip size="small" label="เสร็จแล้ว" sx={{ height: 24, fontSize: 11.5 }} />
                        )}
                        {view.dueText && (
                          <Chip
                            size="small"
                            variant="outlined"
                            icon={<Calendar size={12} style={{ marginLeft: 6 }} />}
                            label={`ครบกำหนด ${view.dueText}`}
                            sx={{ height: 24, fontSize: 11.5, fontWeight: 400 }}
                          />
                        )}
                        <Chip
                          size="small"
                          variant="outlined"
                          icon={
                            raw.channel === "portal" ? (
                              <Smartphone size={12} style={{ marginLeft: 6 }} />
                            ) : (
                              <Mail size={12} style={{ marginLeft: 6 }} />
                            )
                          }
                          label={`${channelLabel} · ${statusLabel}`}
                          sx={{ height: 24, fontSize: 11.5, fontWeight: 400 }}
                        />
                      </Stack>
                    </Stack>
                  </Stack>

                  <Stack
                    spacing={0.75}
                    alignItems={{ xs: "flex-start", sm: "flex-end" }}
                    sx={{ flexShrink: 0, pl: { xs: 7, sm: 0 } }}
                  >
                    <Stack direction="row" spacing={0.85} alignItems="center">
                      {!isRead && (
                        <Box
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            bgcolor: "#D4AF37",
                            boxShadow: "0 0 8px rgba(212, 175, 55, 0.75)",
                          }}
                        />
                      )}
                      <Typography
                        className="tabular-nums"
                        sx={{ fontSize: 11.5, color: "text.secondary" }}
                      >
                        {formatThaiDateTime(raw.createdAt)}
                      </Typography>
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: 11,
                        fontWeight: isRead ? 500 : 600,
                        color: isRead
                          ? "text.secondary"
                          : isDark
                          ? "#F0D588"
                          : "#0D2545",
                      }}
                    >
                      {isRead ? "อ่านแล้ว" : "คลิกเพื่อดูงาน →"}
                    </Typography>
                  </Stack>
                </Stack>
              </React.Fragment>
            );
          })}
          {visibleList.length > visibleCount && (
            <Box sx={{ p: 2, textAlign: "center", borderTop: "1px solid", borderColor: "divider" }}>
              <Button
                variant="outlined"
                size="small"
                onClick={() => setVisibleCount((c) => c + 20)}
              >
                โหลดเพิ่มอีก ({visibleList.length - visibleCount} รายการ)
              </Button>
            </Box>
          )}
          </>
        )}
      </Paper>
    </Stack>
  );
});
