"use client";

import React, { useMemo, useState } from "react";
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
import { countTodo } from "@/lib/taskAccess";
import type { HireFocus, NotificationItem } from "@/lib/types";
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
  HR: "ทีม HR",
  IT: "ทีม IT",
  GA: "ทีมธุรการ (GA)",
  PAYROLL: "ทีม Payroll",
  TRAINING: "ทีมฝึกอบรม",
  SAFETY: "ทีม จป. ความปลอดภัย",
};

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

export function formatNotification(n: NotificationItem): FormattedNotif {
  const p = n.payload ?? {};
  const task = str(p.task);
  const newHire = str(p.newHire);
  const due = str(p.due);
  const days = str(p.days);
  const body = str(p.body);
  const dueText = due ? formatThaiDate(due) : undefined;

  switch (n.template) {
    case "TASK_ASSIGNED":
      return {
        category: "assigned",
        badge: "มอบหมายงานใหม่",
        title: task || "มีงานเตรียมความพร้อมใหม่",
        description: newHire
          ? `มอบหมายงานสำหรับคุณ ${newHire}${dueText ? ` · กำหนดเสร็จ ${dueText}` : ""}`
          : dueText
          ? `กำหนดเสร็จภายใน ${dueText}`
          : "กรุณาดำเนินการตามแผน Onboarding",
        newHire: newHire || undefined,
        dueText,
        tone: "navy",
        icon: ClipboardList,
      };
    case "TASK_DUE_SOON":
      return {
        category: "urgent",
        badge: "ใกล้ครบกำหนด",
        title: task || "งานใกล้ครบกำหนดส่ง",
        description: newHire
          ? `งานของ ${newHire} ใกล้ครบกำหนด${dueText ? ` (${dueText})` : ""}`
          : "กรุณาเร่งดำเนินการก่อนวันครบกำหนด",
        newHire: newHire || undefined,
        dueText,
        tone: "gold",
        icon: Clock,
      };
    case "TASK_OVERDUE":
      return {
        category: "urgent",
        badge: "เลยกำหนด · แจ้งหัวหน้า (L1)",
        title: task || "งานเลยกำหนดส่ง",
        description: `งานของ ${newHire || "พนักงานใหม่"} เลยกำหนดมาแล้ว ${days || "1"} วัน`,
        newHire: newHire || undefined,
        dueText,
        tone: "amber",
        icon: AlertTriangle,
      };
    case "TASK_ESCALATED":
      return {
        category: "urgent",
        badge: "ยกระดับถึง HR (L2)",
        title: task || "งานค้างเกินกำหนด",
        description: `งานของ ${newHire || "พนักงานใหม่"} ค้างเกินกำหนดมาแล้ว ${days || "2+"} วัน ยังไม่มีผู้ดำเนินการ`,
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
        description: `อีก ${days || "7"} วันครบทดลองงาน กรุณาส่งผลประเมิน 4 ด้าน${dueText ? ` ภายใน ${dueText}` : ""}`,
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
  onOpenHire: (hireId: string, tab: HireFocus) => void;
  isHr: boolean;
  simulating: boolean;
  onRunDailyJobs: () => void;
}

export const NotificationsView = React.memo(function NotificationsView({
  notifications,
  onOpenHire,
  isHr,
  simulating,
  onRunDailyJobs,
}: NotificationsViewProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [filter, setFilter] = useState<NotifFilter>("all");
  const [visibleCount, setVisibleCount] = useState(15);

  const [scope, setScope] = useState<Scope>("todo");
  const todoCount = useMemo(() => countTodo(notifications), [notifications]);

  const formattedList = useMemo(() => {
    const seen = new Set<string>();
    return notifications
      .filter((n) => {
        if (scope === "all") return true;
        if (!n.mine) return false;
        if (scope === "mine") return true;
        // เรื่องเดียวเตือนหลายครั้ง แสดงครั้งล่าสุดครั้งเดียว
        const key = n.ref ?? n.id;
        if (!n.open || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((raw) => ({ raw, view: formatNotification(raw) }))
      .sort((a, b) =>
        // แท็บต้องทำ: เรื่องที่คนอื่นรอผลจากเราขึ้นก่อนงานทั่วไป
        scope === "todo" ? urgencyRank(a.raw) - urgencyRank(b.raw) : 0
      );
  }, [notifications, scope]);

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
            sx={{ fontSize: 30, color: isDark ? "#FFF" : "#604320" }}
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

      <Box>
        <LiquidSegmentedControl
          value={scope}
          onChange={(next) => {
            setScope(next);
            setVisibleCount(15);
          }}
          options={[
            { id: "todo" as Scope, label: `ต้องทำ (${todoCount})` },
            { id: "mine" as Scope, label: "ส่งถึงฉันทั้งหมด" },
            ...(isHr ? [{ id: "all" as Scope, label: "ของทุกฝ่าย" }] : []),
          ]}
        />
      </Box>

      <Box>
        <LiquidSegmentedControl
          size="sm"
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setVisibleCount(15);
          }}
          options={[
            { id: "all", label: `ทั้งหมด (${counts.all})` },
            { id: "urgent", label: `เร่งด่วน / เกินกำหนด (${counts.urgent})` },
            { id: "assigned", label: `มอบหมายงาน (${counts.assigned})` },
            { id: "milestone", label: `เริ่มงาน & โปร (${counts.milestone})` },
          ]}
        />
      </Box>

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
                bgcolor: isDark ? "rgba(212,175,55,0.15)" : "rgba(96, 67, 32,0.06)",
                color: isDark ? "#F0D588" : "#604320",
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
                bg: isDark ? "rgba(134, 94, 45,0.9)" : "rgba(96, 67, 32,0.08)",
                fg: isDark ? "#F0D588" : "#604320",
              },
            }[view.tone];

            return (
              <React.Fragment key={raw.id}>
                {idx > 0 && <Divider />}
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  alignItems={{ sm: "flex-start" }}
                  justifyContent="space-between"
                  spacing={2}
                  sx={{
                    px: 3,
                    py: 2,
                    transition: "background-color 180ms ease",
                    "&:hover": {
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.025)"
                        : "rgba(96, 67, 32,0.02)",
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
                    spacing={1}
                    alignItems={{ xs: "flex-start", sm: "flex-end" }}
                    sx={{ flexShrink: 0, pl: { xs: 7, sm: 0 } }}
                  >
                    <Typography
                      className="tabular-nums"
                      sx={{ fontSize: 11.5, color: "text.secondary" }}
                    >
                      {formatThaiDateTime(raw.createdAt)}
                    </Typography>
                    {raw.newHireId && raw.area && (
                      <Button
                        size="small"
                        variant={raw.mine && raw.open ? "contained" : "outlined"}
                        onClick={() => onOpenHire(raw.newHireId!, raw.area!)}
                      >
                        {raw.area === "review"
                          ? raw.open
                            ? "ยืนยันผล"
                            : "ดูผล"
                          : raw.area === "documents"
                          ? raw.open
                            ? "ตรวจเอกสาร"
                            : "ดูเอกสาร"
                          : "ดูงาน"}
                      </Button>
                    )}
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
