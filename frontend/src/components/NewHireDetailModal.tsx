"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  Divider,
  Grid,
  Grow,
  IconButton,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import {
  X,
  Eye,
  ShieldCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Sparkles,
  Award,
  UserCheck,
  HeartPulse,
  User,
  BarChart3,
  CheckSquare,
  FileText,
  History,
  Lock,
  Pencil,
} from "lucide-react";
import { api, formatThaiDate, formatThaiDateTime } from "@/lib/api";
import { HireStatusChip, PassedBanner } from "@/components/HireStatusChip";
import { DocumentReviewList } from "@/components/DocumentReviewList";
import { GlassDatePicker } from "@/components/GlassDatePicker";
import { ProbationGate } from "@/components/ProbationGate";
import { AddPlanTaskForm, EditPlanTaskForm } from "@/components/PlanEditor";
import { HireAvatar } from "@/components/HireAvatar";
import { TaskAckNote } from "@/components/TaskAckNote";
import { TaskDoneNote } from "@/components/TaskDoneNote";
import { TaskIssueActions, TaskIssueNote, type IssueAction } from "@/components/TaskIssueNote";
import {
  PerformanceRadarChart,
  type RadarAxisItem,
} from "@/components/PerformanceRadarChart";
import {
  BENEFIT_STATUS_LABELS,
  EMPLOYMENT_LABELS,
  STATUS_LABELS,
  WORKMODE_LABELS,
  type DemoPersona,
  type HireFocus,
  type NewHireDetail,
  type OnboardingTask,
} from "@/lib/types";
import {
  canCompleteTask,
  countTasks,
  hireExtras,
  isManagerPersona,
  isOpenTask,
  isReviewTask,
  linkButtonLabel,
  needsAck,
  taskOwnerLabel,
} from "@/lib/taskAccess";
import { pollWhileVisible } from "@/lib/viewState";

const OUTCOME_LABELS = {
  pass: "ผ่านทดลองงาน",
  extend: "ขยายเวลาทดลองงาน",
  fail: "ไม่ผ่านทดลองงาน",
} as const;

const SCORE_LABELS = {
  GOALS: "ผลงานตามเป้า",
  LEARNING: "เรียนรู้ระบบงาน",
  TEAMWORK: "ทำงานกับทีม",
  DISCIPLINE: "วินัย/การมาทำงาน",
  COMMUNICATION: "การสื่อสาร",
  PROBLEM_SOLVING: "การแก้ปัญหา",
} as const;

const SCORE_SHORT_LABELS: Record<keyof typeof SCORE_LABELS, string> = {
  GOALS: "ผลงานตามเป้า",
  LEARNING: "เรียนรู้ระบบงาน",
  TEAMWORK: "ทำงานกับทีม",
  DISCIPLINE: "วินัย/มาทำงาน",
  COMMUNICATION: "การสื่อสาร",
  PROBLEM_SOLVING: "การแก้ปัญหา",
};

const SCORE_HINTS: Record<keyof typeof SCORE_LABELS, string> = {
  GOALS: "ส่งมอบงานได้ตามเป้าหมายและคุณภาพที่กำหนด",
  LEARNING: "เข้าใจระบบ เครื่องมือ และขั้นตอนการทำงานของทีม",
  TEAMWORK: "ร่วมมือ ช่วยเหลือ และปรับตัวเข้ากับเพื่อนร่วมงาน",
  DISCIPLINE: "ตรงต่อเวลา ความรับผิดชอบ และการมาทำงาน",
  COMMUNICATION: "สื่อสารชัดเจน รายงานความคืบหน้าและประสานงานได้ดี",
  PROBLEM_SOLVING: "คิดวิเคราะห์ รับมือและแก้ไขปัญหาเฉพาะหน้าได้",
};

const PASS_COMMENT = "ปรับตัวได้ดี ทำงานร่วมกับทีมได้ราบรื่น ผ่านเกณฑ์ทดลองงาน";

interface Props {
  hireId: string | null;
  persona: DemoPersona;
  taskPatch: {
    taskId: string;
    status: "done" | "blocked" | "in_progress";
    openIssue: string | null;
    acknowledgedAt?: string | null;
    acknowledgedBy?: string | null;
    task?: Partial<OnboardingTask>;
  } | null;
  /** สั่งเปิดแท็บ (เปลี่ยน object ทุกครั้งที่สั่ง) */
  focusTab: { tab: HireFocus } | null;
  /** demo: ข้ามไปวันที่กำหนด */
  onJumpToDate: (iso: string) => Promise<void>;
  onClose: () => void;
  onChanged: (toastMessage: string) => void;
  onOpenTaskComplete: (task: OnboardingTask) => void;
  onAcknowledge: (tasks: OnboardingTask[]) => Promise<void>;
  onIssueAction: (task: OnboardingTask, action: IssueAction) => void;
  onGenerateActionLink: (task: OnboardingTask) => void;
}

export function NewHireDetailModal({
  hireId,
  persona,
  taskPatch,
  focusTab,
  onJumpToDate,
  onClose,
  onChanged,
  onOpenTaskComplete,
  onAcknowledge,
  onIssueAction,
  onGenerateActionLink,
}: Props) {
  const demoUser = persona.email;
  const isHr = Boolean(persona.isHr);
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [detail, setDetail] = useState<NewHireDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<
    "profile" | "stats" | "readiness" | "tasks" | "documents" | "benefits" | "history"
  >("profile");

  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newStartDate, setNewStartDate] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("เลื่อนตามกำหนดพร้อมเริ่มงาน");

  const [probationOpen, setProbationOpen] = useState(false);
  const [outcome, setOutcome] = useState<"pass" | "extend" | "fail">("pass");
  const [scores, setScores] = useState({
    GOALS: 4,
    LEARNING: 4,
    TEAMWORK: 5,
    DISCIPLINE: 5,
    COMMUNICATION: 4,
    PROBLEM_SOLVING: 4,
  });
  const [probationComment, setProbationComment] = useState(PASS_COMMENT);
  const [extendUntil, setExtendUntil] = useState("");
  const [extensionGoals, setExtensionGoals] = useState("");
  const [failReason, setFailReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const loadSeq = useRef(0);

  useEffect(() => {
    if (!focusTab) return;
    if (focusTab.tab === "review") {
      setSubTab("stats");
    } else if (focusTab.tab === "documents") {
      setSubTab("documents");
    } else if (focusTab.tab === "tasks") {
      setSubTab("tasks");
    }
  }, [focusTab]);

  // เปิดจากแจ้งเตือนผลประเมิน: เลื่อนไปที่ปุ่มยืนยันทันทีที่ข้อมูลมา
  const reviewRef = useRef<HTMLDivElement | null>(null);
  const reviewReady = Boolean(hireId && detail?.id === hireId && detail.pendingReview);
  useEffect(() => {
    if (focusTab?.tab !== "review" || !reviewReady) return;
    const timer = window.setTimeout(
      () => reviewRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }),
      320
    );
    return () => window.clearTimeout(timer);
  }, [focusTab, reviewReady]);

  useEffect(() => {
    if (!hireId) return;
    let cancelled = false;
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    setDetail((prev) => (prev?.id === hireId ? prev : null));
    if (!focusTab) setSubTab("profile");
    setRevealedId(null);
    setRescheduleOpen(false);
    setProbationOpen(false);
    setEditingPlan(false);
    setEditingTaskId(null);
    api
      .getNewHireDetail(demoUser, hireId)
      .then((d) => {
        if (!cancelled) {
          if (seq === loadSeq.current) setDetail(d);
          setNewStartDate(d.startDate);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hireId, demoUser]);

  // โหลดใหม่เบื้องหลัง ไม่แตะฟอร์มที่กำลังกรอก และทิ้งผลที่มาช้ากว่ารอบใหม่
  const refreshDetail = useCallback(async () => {
    if (!hireId) return null;
    const seq = ++loadSeq.current;
    const d = await api.getNewHireDetail(demoUser, hireId);
    if (seq === loadSeq.current) setDetail(d);
    return d;
  }, [hireId, demoUser]);

  async function refresh() {
    const d = await refreshDetail();
    if (d) setNewStartDate(d.startDate);
  }

  // ฝ่ายอื่นปิดงานจากเครื่องอื่น ก็เห็นโดยไม่ต้องกดรีเฟรช
  useEffect(() => {
    if (!hireId) return;
    return pollWhileVisible(() => {
      refreshDetail().catch(() => {});
    });
  }, [hireId, refreshDetail]);

  // ปิดงานแล้วปุ่มหายทันที จากนั้นค่อยโหลด % ความพร้อมและงานที่ปลดล็อก
  useEffect(() => {
    if (!taskPatch) return;
    setDetail(
      (prev) =>
        prev && {
          ...prev,
          tasks:
            prev.tasks?.map((t) =>
              t.id === taskPatch.taskId
                ? {
                    ...t,
                    ...taskPatch.task,
                    status: taskPatch.status,
                    openIssue: taskPatch.openIssue,
                    acknowledgedAt: taskPatch.acknowledgedAt ?? t.acknowledgedAt,
                    acknowledgedBy: taskPatch.acknowledgedBy ?? t.acknowledgedBy,
                  }
                : t
            ) ?? null,
        }
    );
    refreshDetail().catch(() => {});
    // ทำเฉพาะตอนมีงานเพิ่งปิด
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskPatch]);

  async function handleConfirm() {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await api.confirmNewHire(demoUser, detail.id, {});
      await refresh();
      onChanged(
        `ยืนยัน ${detail.name} สำเร็จ · สร้างแผนอัตโนมัติ ${res.tasks} งาน${
          res.isUrgent ? " (แผนเร่งด่วน)" : ""
        }`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevealNationalId() {
    if (!detail) return;
    setRevealing(true);
    try {
      const res = await api.revealNationalId(demoUser, detail.id);
      setRevealedId(res.nationalId);
      onChanged("แสดงเลขบัตรประชาชนแล้ว (บันทึก Audit Log เรียบร้อย)");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRevealing(false);
    }
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !newStartDate) return;
    setBusy(true);
    try {
      const res = await api.changeStartDate(
        demoUser,
        detail.id,
        newStartDate,
        rescheduleReason
      );
      setRescheduleOpen(false);
      await refresh();
      onChanged(
        `เลื่อนวันเริ่มงานเป็น ${formatThaiDate(newStartDate)} · ปรับวันส่ง ${
          res.tasksShifted
        } งานอัตโนมัติ`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitProbation(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    try {
      await api.submitProbationReview(demoUser, detail.id, {
        outcome,
        scores,
        comment: probationComment,
        ...(outcome === "extend" ? { extendUntil, extensionGoals } : {}),
        ...(outcome === "fail" ? { failReason } : {}),
      });
      onChanged("ส่งผลประเมินให้ HR ยืนยันแล้ว");
      setProbationOpen(false);
      setSubTab("stats");
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReview() {
    if (!detail?.pendingReview) return;
    setBusy(true);
    setError(null);
    try {
      await api.confirmProbationReview(demoUser, detail.pendingReview.id, "HR ยืนยันผล");
      await refresh();
      onChanged(
        `ยืนยันผล "${OUTCOME_LABELS[detail.pendingReview.outcome]}" ของ ${detail.name} แล้ว · เข้าคิวส่งกลับ Manpower`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResolvePulse(pulseId: string) {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      await api.resolvePulseFollowUp(
        demoUser,
        pulseId,
        "resolved",
        `${persona.label} ติดต่อดูแลและรับฟังน้องแล้ว`
      );
      await refresh();
      onChanged(`บันทึกการติดต่อดูแลความรู้สึกของ ${detail.name} เรียบร้อยแล้ว`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckboxToggle(t: OnboardingTask) {
    if (busyTaskId) return;
    if (!isOpenTask(t)) return;
    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
    if (!canCompleteTask(t, persona) || blocked || t.lockReason) return;

    if (t.evidenceType && t.evidenceType !== "none") {
      onOpenTaskComplete(t);
      return;
    }

    setBusyTaskId(t.id);
    setError(null);
    try {
      await api.completeTask(demoUser, t.id, {});
      await refresh();
      onChanged(`ปิดงาน "${t.title}" เรียบร้อยแล้ว`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyTaskId(null);
    }
  }

  const isManager = isManagerPersona(persona);
  const visibleTasks = (detail?.tasks ?? []).filter(
    (t) => isHr || canCompleteTask(t, persona)
  );
  const taskCount = countTasks(visibleTasks);
  const planSaved = (msg: string) => {
    setEditingTaskId(null);
    refreshDetail().catch(() => {});
    onChanged(msg);
  };
  const ackable = visibleTasks.filter((t) => needsAck(t) && canCompleteTask(t, persona));
  async function acknowledge(tasks: OnboardingTask[]) {
    setBusy(true);
    await onAcknowledge(tasks);
    await refreshDetail().catch(() => {});
    setBusy(false);
  }
  const waitingAck = visibleTasks.filter(needsAck).length;
  const canEditPlan =
    isHr && ["preboarding", "onboarding", "probation_extended"].includes(detail?.status ?? "");

  const allDay1Tasks = (detail?.tasks ?? []).filter(
    (t) => t.blocksDay1 && !["cancelled", "skipped"].includes(t.status)
  );
  const allowedSubTabs: Array<typeof subTab> = isHr
    ? ["profile", "stats", "readiness", "tasks", "documents", "benefits", "history"]
    : isManager
    ? ["profile", "stats", "readiness", "tasks"]
    : ["profile", "tasks"];
  const effectiveSubTab = allowedSubTabs.includes(subTab) ? subTab : "profile";
  const waitingDocs = (detail?.documents ?? []).filter((d) =>
    ["submitted", "under_review"].includes(d.status)
  ).length;
  const inProbation =
    detail !== null && ["onboarding", "probation_extended"].includes(detail.status);
  const canReview =
    inProbation &&
    !detail?.pendingReview &&
    Boolean(
      detail?.tasks?.some(
        (t) => isReviewTask(t) && isOpenTask(t) && canCompleteTask(t, persona)
      )
    );
  // ฐานข้อมูลรุ่นเก่าไม่มี probation: ไม่กั้นที่หน้าเว็บ
  const gate = detail?.probation ?? null;
  const reviewOpen = gate?.isOpen ?? true;
  const passBlockers = (detail?.tasks ?? []).filter((t) => gate?.blockers.includes(t.id));
  const outcomeAllowed = {
    pass: reviewOpen && passBlockers.length === 0,
    extend: reviewOpen,
    fail: true,
  };
  const confirmBlocked = detail?.pendingReview?.outcome === "pass" && passBlockers.length > 0;

  function pickOutcome(o: typeof outcome) {
    setOutcome(o);
    setProbationComment((c) => (o === "pass" ? c || PASS_COMMENT : c === PASS_COMMENT ? "" : c));
  }

  function openProbationInStats() {
    pickOutcome(outcomeAllowed.pass ? "pass" : outcomeAllowed.extend ? "extend" : "fail");
    setProbationOpen(true);
    setSubTab("stats");
  }

  function toggleProbationForm() {
    if (!probationOpen) {
      pickOutcome(outcomeAllowed.pass ? "pass" : outcomeAllowed.extend ? "extend" : "fail");
    }
    setProbationOpen((v) => !v);
  }

  const activeReview = detail?.latestReview ?? detail?.pendingReview ?? null;

  function buildRadarAxes(
    overrideScores?: Record<keyof typeof SCORE_LABELS, number>
  ): RadarAxisItem[] {
    const keys = Object.keys(SCORE_LABELS) as Array<keyof typeof SCORE_LABELS>;
    return keys.map((code) => {
      if (overrideScores) {
        return {
          key: code,
          label: SCORE_SHORT_LABELS[code],
          value: Number(overrideScores[code]) || 0,
          evaluated: true,
          caption: SCORE_HINTS[code],
        };
      }
      const found = activeReview?.scores?.find(
        (s) => s.code === code || s.name === SCORE_LABELS[code]
      );
      return {
        key: code,
        label: SCORE_SHORT_LABELS[code],
        value: found ? Number(found.score) || 0 : 0,
        evaluated: Boolean(found),
        caption: SCORE_HINTS[code],
      };
    });
  }

  const savedRadarAxes = buildRadarAxes();
  const draftRadarAxes = buildRadarAxes(scores);

  const primaryNavItems: Array<{
    id: typeof subTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
    dot?: boolean;
  }> = [
    {
      id: "profile" as const,
      label: "Profile",
      icon: <User size={18} />,
    },
    {
      id: "stats" as const,
      label: "สถิติ",
      icon: <BarChart3 size={18} />,
      badge: activeReview ? "★" : undefined,
      dot: Boolean(detail?.pendingReview || canReview),
    },
    {
      id: "readiness" as const,
      label: "ความพร้อม",
      icon: <ShieldCheck size={18} />,
      badge:
        detail && detail.status !== "pending_confirmation"
          ? `${detail.readiness?.pct ?? 0}%`
          : undefined,
    },
    {
      id: "tasks" as const,
      label: isHr ? "งานทั้งหมด" : "งานของฉัน",
      icon: <CheckSquare size={18} />,
      badge: `${taskCount.tasksDone}/${taskCount.tasksTotal}`,
    },
  ].filter((item) => allowedSubTabs.includes(item.id));

  const hrExtraNavItems: Array<{
    id: typeof subTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
    dot?: boolean;
  }> = isHr
    ? [
        {
          id: "documents",
          label: "เอกสาร",
          icon: <FileText size={17} />,
          badge: waitingDocs > 0 ? `รอตรวจ ${waitingDocs}` : detail?.documents?.length ?? 0,
          dot: waitingDocs > 0,
        },
        {
          id: "benefits",
          label: "สวัสดิการ",
          icon: <Gift size={17} />,
          badge: detail?.benefits?.length ?? 0,
        },
        {
          id: "history",
          label: "ประวัติ",
          icon: <History size={17} />,
        },
      ]
    : [];

  const allNavItems = [...primaryNavItems, ...hrExtraNavItems];
  const readinessPct =
    detail && detail.status !== "pending_confirmation" ? detail.readiness?.pct ?? 0 : 0;

  return (
    <Dialog
      open={Boolean(hireId)}
      onClose={onClose}
      fullWidth
      maxWidth="lg"
      slots={{ transition: Grow }}
      transitionDuration={260}
      slotProps={{
        backdrop: {
          sx: {
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            backgroundColor: isDark
              ? "rgba(4, 10, 20, 0.72)"
              : "rgba(13, 37, 69, 0.28)",
          },
        },
        paper: {
          sx: {
            width: "100%",
            maxWidth: 1060,
            height: { xs: "92vh", md: "min(84vh, 750px)" },
            borderRadius: "28px",
            overflow: "hidden",
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            bgcolor: isDark
              ? "rgba(10, 21, 39, 0.94)"
              : "rgba(249, 251, 255, 0.92)",
            backdropFilter: "blur(24px) saturate(160%)",
            WebkitBackdropFilter: "blur(24px) saturate(160%)",
            border: "1px solid",
            borderColor: isDark
              ? "rgba(255, 255, 255, 0.12)"
              : "rgba(255, 255, 255, 0.85)",
            boxShadow: isDark
              ? "0 32px 80px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,255,255,0.08)"
              : "0 28px 72px rgba(13, 37, 69, 0.22), inset 0 1px 0 rgba(255,255,255,0.95)",
          },
        },
      }}
    >
      {/* Left Navigation Rail (ตรงตามโครงสร้าง Popup 2 คอลัมน์) */}
      <Box
        sx={{
          width: { xs: "100%", md: 232 },
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          borderRight: {
            xs: "none",
            md: `1px solid ${isDark ? "rgba(255, 255, 255, 0.09)" : "rgba(13, 37, 69, 0.08)"}`,
          },
          borderBottom: {
            xs: `1px solid ${isDark ? "rgba(255, 255, 255, 0.09)" : "rgba(13, 37, 69, 0.08)"}`,
            md: "none",
          },
          bgcolor: isDark
            ? "rgba(7, 15, 28, 0.72)"
            : "rgba(255, 255, 255, 0.56)",
        }}
      >
        {/* Desktop vertical menu */}
        <Box
          sx={{
            display: { xs: "none", md: "flex" },
            flexDirection: "column",
            flex: 1,
            overflowY: "auto",
            p: 1.25,
            gap: 0.5,
          }}
        >
          {primaryNavItems.map((item, idx) => {
            const active = effectiveSubTab === item.id;
            return (
              <React.Fragment key={item.id}>
                {idx > 0 && (
                  <Divider
                    sx={{
                      mx: 1,
                      borderColor: isDark
                        ? "rgba(255, 255, 255, 0.07)"
                        : "rgba(13, 37, 69, 0.07)",
                    }}
                  />
                )}
                <Box
                  component="button"
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  sx={{
                    appearance: "none",
                    outline: "none",
                    border: "none",
                    borderRadius: "14px",
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    px: 1.75,
                    py: 1.75,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.25,
                    position: "relative",
                    transition: "background-color 180ms ease, color 180ms ease",
                    bgcolor: active
                      ? isDark
                        ? "rgba(212, 175, 55, 0.14)"
                        : "rgba(13, 37, 69, 0.07)"
                      : "transparent",
                    color: active
                      ? isDark
                        ? "#F5DF98"
                        : "#0D2545"
                      : "text.secondary",
                    fontFamily: "inherit",
                    "&:hover": {
                      bgcolor: active
                        ? isDark
                          ? "rgba(212, 175, 55, 0.18)"
                          : "rgba(13, 37, 69, 0.1)"
                        : isDark
                        ? "rgba(255,255,255,0.04)"
                        : "rgba(13, 37, 69, 0.04)",
                      color: isDark ? "#FFF" : "#0D2545",
                    },
                    "&::before": active
                      ? {
                          content: '""',
                          position: "absolute",
                          left: 4,
                          top: 11,
                          bottom: 11,
                          width: 3.5,
                          borderRadius: "99px",
                          bgcolor: isDark ? "#E5C158" : "#C89B3C",
                        }
                      : undefined,
                  }}
                >
                  <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0, pl: 0.5 }}>
                    <Box sx={{ display: "flex", color: "inherit", flexShrink: 0 }}>
                      {item.icon}
                    </Box>
                    <Typography
                      sx={{
                        fontSize: 15,
                        fontWeight: active ? 700 : 600,
                        letterSpacing: "-0.01em",
                        color: "inherit",
                      }}
                    >
                      {item.label}
                    </Typography>
                  </Stack>

                  <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
                    {item.dot && (
                      <Box
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          bgcolor: "#D97706",
                          boxShadow: "0 0 8px rgba(217,119,6,0.7)",
                        }}
                      />
                    )}
                    {item.badge !== undefined && (
                      <Typography
                        className="tabular-nums"
                        sx={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          px: 0.9,
                          py: 0.2,
                          borderRadius: "999px",
                          bgcolor: active
                            ? isDark
                              ? "rgba(245, 223, 152, 0.18)"
                              : "#0D2545"
                            : isDark
                            ? "rgba(255,255,255,0.08)"
                            : "rgba(13,37,69,0.07)",
                          color: active
                            ? isDark
                              ? "#F5DF98"
                              : "#F0D588"
                            : "text.secondary",
                        }}
                      >
                        {item.badge}
                      </Typography>
                    )}
                  </Stack>
                </Box>
              </React.Fragment>
            );
          })}

          {hrExtraNavItems.length > 0 && (
            <>
              <Divider
                sx={{
                  my: 1,
                  mx: 1,
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.08)"
                    : "rgba(13, 37, 69, 0.08)",
                }}
              />
              <Typography
                sx={{
                  px: 1.75,
                  pt: 0.5,
                  pb: 0.5,
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "text.secondary",
                }}
              >
                สำหรับ HR
              </Typography>
              {hrExtraNavItems.map((item) => {
                const active = effectiveSubTab === item.id;
                return (
                  <Box
                    key={item.id}
                    component="button"
                    type="button"
                    onClick={() => setSubTab(item.id)}
                    sx={{
                      appearance: "none",
                      outline: "none",
                      border: "none",
                      borderRadius: "14px",
                      width: "100%",
                      textAlign: "left",
                      cursor: "pointer",
                      px: 1.75,
                      py: 1.35,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                      position: "relative",
                      transition: "background-color 180ms ease, color 180ms ease",
                      bgcolor: active
                        ? isDark
                          ? "rgba(212, 175, 55, 0.14)"
                          : "rgba(13, 37, 69, 0.07)"
                        : "transparent",
                      color: active
                        ? isDark
                          ? "#F5DF98"
                          : "#0D2545"
                        : "text.secondary",
                      fontFamily: "inherit",
                      "&:hover": {
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(13, 37, 69, 0.04)",
                        color: isDark ? "#FFF" : "#0D2545",
                      },
                      "&::before": active
                        ? {
                            content: '""',
                            position: "absolute",
                            left: 4,
                            top: 9,
                            bottom: 9,
                            width: 3.5,
                            borderRadius: "99px",
                            bgcolor: isDark ? "#E5C158" : "#C89B3C",
                          }
                        : undefined,
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1.2} sx={{ pl: 0.5 }}>
                      {item.icon}
                      <Typography sx={{ fontSize: 14, fontWeight: active ? 700 : 500, color: "inherit" }}>
                        {item.label}
                      </Typography>
                    </Stack>
                    {item.badge !== undefined && (
                      <Typography
                        className="tabular-nums"
                        sx={{
                          fontSize: 11,
                          fontWeight: 700,
                          px: 0.8,
                          py: 0.15,
                          borderRadius: "999px",
                          bgcolor: item.dot
                            ? "rgba(217,119,6,0.16)"
                            : isDark
                            ? "rgba(255,255,255,0.08)"
                            : "rgba(13,37,69,0.07)",
                          color: item.dot
                            ? isDark
                              ? "#FBBF24"
                              : "#B45309"
                            : "text.secondary",
                        }}
                      >
                        {item.badge}
                      </Typography>
                    )}
                  </Box>
                );
              })}
            </>
          )}
        </Box>

        {/* Mobile horizontal nav bar */}
        <Stack
          direction="row"
          spacing={0.75}
          sx={{
            display: { xs: "flex", md: "none" },
            overflowX: "auto",
            px: 1.5,
            py: 1.25,
          }}
        >
          {allNavItems.map((item) => {
            const active = effectiveSubTab === item.id;
            return (
              <Button
                key={item.id}
                size="small"
                variant={active ? "contained" : "outlined"}
                startIcon={item.icon}
                onClick={() => setSubTab(item.id)}
                sx={{
                  flexShrink: 0,
                  borderRadius: "999px",
                  px: 1.75,
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {item.label}
              </Button>
            );
          })}
        </Stack>
      </Box>

      {/* Right Content Panel */}
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {/* Header Bar */}
        <Box
          sx={{
            px: { xs: 2.25, md: 3.25 },
            py: 2,
            borderBottom: "1px solid",
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            bgcolor: isDark
              ? "rgba(12, 24, 44, 0.55)"
              : "rgba(255, 255, 255, 0.45)",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            {detail ? (
              <>
                <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                  <Typography
                    sx={{
                      fontSize: { xs: 18, md: 21 },
                      fontWeight: 700,
                      letterSpacing: "-0.02em",
                      color: isDark ? "#FFF" : "#0D2545",
                    }}
                  >
                    {detail.name}
                  </Typography>
                  <HireStatusChip status={detail.status} dark={isDark} />
                  {detail.isUrgent && (
                    <Chip
                      size="small"
                      label="แผนเร่งด่วน"
                      sx={{
                        bgcolor: "rgba(217, 119, 6, 0.14)",
                        color: isDark ? "#FBBF24" : "#B45309",
                        fontSize: 11,
                      }}
                    />
                  )}
                </Stack>
                <Typography sx={{ mt: 0.35, fontSize: 13, color: "text.secondary" }}>
                  {detail.position || "—"} · {detail.orgUnit || "—"}
                </Typography>
              </>
            ) : (
              <Skeleton width={220} height={30} />
            )}
          </Box>
          <IconButton
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            sx={{
              border: "1px solid",
              borderColor: "divider",
              bgcolor: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.7)",
            }}
          >
            <X size={18} />
          </IconButton>
        </Box>

        {/* Scrollable Content */}
        <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2.25, md: 3.25 } }}>
          <Stack spacing={2.5}>
            {error && (
              <Alert severity="error" sx={{ borderRadius: "16px" }}>
                {error}
              </Alert>
            )}

            {loading && !detail ? (
              <Stack spacing={1.75}>
                <Skeleton variant="rounded" height={120} sx={{ borderRadius: "20px" }} />
                <Skeleton variant="rounded" height={240} sx={{ borderRadius: "20px" }} />
              </Stack>
            ) : detail ? (
              <>
                {detail.status === "passed" && (
                  <PassedBanner
                    passedAt={hireExtras(detail).passedAt}
                    tasksLeft={taskCount.tasksTotal - taskCount.tasksDone}
                    dark={isDark}
                  />
                )}

                {/* TAB 1: PROFILE */}
                {effectiveSubTab === "profile" && (
                  <Stack spacing={2.25} className="animate-view-enter">
                    {/* Employee Identity Card */}
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2.5,
                        borderRadius: "22px",
                        display: "flex",
                        flexDirection: { xs: "column", sm: "row" },
                        alignItems: { xs: "flex-start", sm: "center" },
                        justifyContent: "space-between",
                        gap: 2,
                      }}
                    >
                      <Stack direction="row" spacing={2} alignItems="center">
                        <HireAvatar name={detail.name} size={64} gold dark={isDark} />
                        <Box>
                          <Typography sx={{ fontSize: 18, fontWeight: 700 }}>
                            {detail.name}
                          </Typography>
                          <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
                            {detail.position || "—"} · {detail.orgUnit || "—"}
                          </Typography>
                          <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 0.9 }}>
                            <Chip
                              size="small"
                              label={detail.employeeId}
                              sx={{ fontSize: 11, fontWeight: 700, height: 22 }}
                            />
                            <Chip
                              size="small"
                              label={`${EMPLOYMENT_LABELS[detail.employmentType] ?? detail.employmentType} / ${WORKMODE_LABELS[detail.workMode] ?? detail.workMode}`}
                              sx={{ fontSize: 11, height: 22 }}
                            />
                            {detail.companyEmail && (
                              <Chip
                                size="small"
                                label={detail.companyEmail}
                                sx={{
                                  fontSize: 11,
                                  height: 22,
                                  bgcolor: isDark
                                    ? "rgba(212,175,55,0.16)"
                                    : "rgba(13,37,69,0.06)",
                                  color: isDark ? "#F0D588" : "#0D2545",
                                }}
                              />
                            )}
                          </Stack>
                        </Box>
                      </Stack>

                      {canReview && (
                        <Button
                          variant="contained"
                          color="secondary"
                          startIcon={<Award size={16} />}
                          onClick={openProbationInStats}
                          sx={{ flexShrink: 0 }}
                        >
                          ประเมินทดลองงาน
                        </Button>
                      )}
                    </Paper>

                    {/* Key Dates & Supervision */}
                    <Grid container spacing={1.75}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Paper variant="outlined" sx={{ p: 2.25, borderRadius: "20px", height: "100%" }}>
                          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                            วันเริ่มงาน / ครบกำหนดทดลองงาน
                          </Typography>
                          <Typography sx={{ mt: 0.75, fontSize: 18, fontWeight: 700 }}>
                            {formatThaiDate(detail.startDate)}
                          </Typography>
                          <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
                            ครบโปร:{" "}
                            {detail.probationEndDate
                              ? formatThaiDate(detail.probationEndDate)
                              : "ไม่มีทดลองงาน"}
                          </Typography>
                        </Paper>
                      </Grid>

                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Paper variant="outlined" sx={{ p: 2.25, borderRadius: "20px", height: "100%" }}>
                          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                            หัวหน้างาน
                          </Typography>
                          <Typography sx={{ mt: 0.75, fontSize: 16, fontWeight: 700 }}>
                            {detail.manager || "—"}
                          </Typography>
                          <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
                            {detail.orgUnit || "ผู้ดูแลและประเมินผลทดลองงาน"}
                          </Typography>
                        </Paper>
                      </Grid>
                    </Grid>

                    {/* Pulse Check Sentiment Card (HR & Manager) */}
                    {(isHr || isManager) && detail.pulses && detail.pulses.length > 0 && (() => {
                      // เรื่องกังวลที่ยังไม่มีคนดูแลขึ้นก่อน แม้น้องจะเช็กอินใหม่แล้ว
                      const latestPulse = detail.pulses.find((x) => x.followUpStatus === "needed") ?? detail.pulses[0];
                      const trend = detail.pulses.slice(0, 7).reverse();
                      const needsCare = latestPulse.followUpStatus === "needed";
                      const moodText =
                        latestPulse.moodScore === 3
                          ? "😊 สบายดี / ปรับตัวราบรื่น"
                          : latestPulse.moodScore === 2
                          ? "😐 เฉยๆ / พอไหว"
                          : "😟 กังวล / ต้องการความช่วยเหลือ";
                      return (
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 2.25,
                            borderRadius: "20px",
                            borderColor: needsCare ? "error.main" : "divider",
                            bgcolor: needsCare
                              ? isDark
                                ? "rgba(229,72,77,0.14)"
                                : "rgba(229,72,77,0.06)"
                              : undefined,
                          }}
                        >
                          <Stack
                            direction={{ xs: "column", sm: "row" }}
                            alignItems={{ xs: "flex-start", sm: "center" }}
                            justifyContent="space-between"
                            gap={1.25}
                          >
                            <Stack direction="row" spacing={1.25} alignItems="flex-start">
                              <Box
                                sx={{
                                  width: 36,
                                  height: 36,
                                  flexShrink: 0,
                                  borderRadius: "10px",
                                  bgcolor: needsCare
                                    ? "rgba(229,72,77,0.18)"
                                    : isDark
                                    ? "rgba(212,175,55,0.18)"
                                    : "rgba(13,37,69,0.08)",
                                  color: needsCare
                                    ? "#E5484D"
                                    : isDark
                                    ? "#F0D588"
                                    : "#0D2545",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <HeartPulse size={18} />
                              </Box>
                              <Box>
                                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                                  <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
                                    เช็กอินความรู้สึก: {moodText}
                                  </Typography>
                                  {needsCare && (
                                    <Chip
                                      size="small"
                                      color="error"
                                      label="รอ HR/หัวหน้า ดูแล"
                                      sx={{ height: 20, fontSize: 10.5, fontWeight: 700 }}
                                    />
                                  )}
                                  {latestPulse.followUpStatus === "resolved" && (
                                    <Chip
                                      size="small"
                                      label={`ดูแลแล้วโดย ${latestPulse.followUpBy ?? "HR"}`}
                                      sx={{
                                        height: 20,
                                        fontSize: 10.5,
                                        fontWeight: 700,
                                        bgcolor: "#0D2545",
                                        color: "#F0D588",
                                      }}
                                    />
                                  )}
                                </Stack>
                                {latestPulse.comment && (
                                  <Typography sx={{ mt: 0.4, fontSize: 12.5, color: "text.primary" }}>
                                    &ldquo;{latestPulse.comment}&rdquo;
                                  </Typography>
                                )}
                                <Typography sx={{ mt: 0.35, fontSize: 11.5, color: "text.secondary" }}>
                                  ส่งเมื่อ {formatThaiDateTime(latestPulse.respondedAt)}
                                  {latestPulse.followUpNote ? ` · ${latestPulse.followUpNote}` : ""}
                                </Typography>
                                {trend.length > 1 && (
                                  <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>ย้อนหลัง {trend.length} ครั้ง</Typography>
                                    {trend.map((x) => {
                                      const mood = x.moodScore === 3 ? "😊" : x.moodScore === 2 ? "😐" : "😟";
                                      const text = `${formatThaiDateTime(x.respondedAt)}${x.comment ? ` · ${x.comment}` : ""}`;
                                      return (
                                        <Tooltip key={x.id} title={text} arrow>
                                          <Box component="span" role="img" aria-label={text} sx={{ fontSize: 17, lineHeight: 1 }}>{mood}</Box>
                                        </Tooltip>
                                      );
                                    })}
                                  </Stack>
                                )}
                              </Box>
                            </Stack>

                            {needsCare && (isHr || persona.email.startsWith("manager.")) && (
                              <Button
                                size="small"
                                variant="contained"
                                color="error"
                                disabled={busy}
                                onClick={() => handleResolvePulse(latestPulse.id)}
                                sx={{ flexShrink: 0 }}
                              >
                                ติดต่อดูแลน้องแล้ว
                              </Button>
                            )}
                          </Stack>
                        </Paper>
                      );
                    })()}

                    {/* PDPA Card (เฉพาะ HR) */}
                    {isHr && (
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2.25,
                          borderRadius: "20px",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1.5,
                        }}
                      >
                        <Stack spacing={0.5}>
                          <Stack direction="row" alignItems="center" spacing={1}>
                            <ShieldCheck size={16} color="#C89B3C" />
                            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
                              ข้อมูลส่วนบุคคล (PDPA)
                            </Typography>
                          </Stack>
                          <Stack direction="row" alignItems="center" spacing={1}>
                            <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                              เลขบัตรประชาชน:
                            </Typography>
                            <Box
                              component="code"
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: 1,
                                fontSize: 12.5,
                                fontWeight: 700,
                                bgcolor: "action.hover",
                              }}
                            >
                              {revealedId || detail.nationalIdMasked || "ไม่มีข้อมูล"}
                            </Box>
                          </Stack>
                        </Stack>

                        {detail.nationalIdMasked && !revealedId && (
                          <Button
                            variant="outlined"
                            size="small"
                            disabled={revealing}
                            startIcon={<Eye size={14} />}
                            onClick={handleRevealNationalId}
                          >
                            {revealing ? "กำลังถอดรหัส..." : "ดูเลขเต็ม (Audit)"}
                          </Button>
                        )}
                      </Paper>
                    )}

                    {/* HR Action Buttons */}
                    {isHr && (
                      <Stack direction="row" flexWrap="wrap" gap={1.25}>
                        {detail.status === "pending_confirmation" && (
                          <Button
                            variant="contained"
                            color="primary"
                            disabled={busy}
                            startIcon={<UserCheck size={16} />}
                            onClick={handleConfirm}
                          >
                            {busy ? "กำลังสร้างแผน..." : "ยืนยัน & สร้างแผน 119 วัน"}
                          </Button>
                        )}

                        {["pending_confirmation", "preboarding"].includes(detail.status) && (
                          <Button
                            variant="outlined"
                            startIcon={<CalendarClock size={16} />}
                            onClick={() => setRescheduleOpen((v) => !v)}
                          >
                            เลื่อนวันเริ่มงาน
                          </Button>
                        )}
                      </Stack>
                    )}

                    {/* Reschedule Form */}
                    <Collapse in={rescheduleOpen}>
                      <Paper
                        component="form"
                        onSubmit={handleReschedule}
                        variant="outlined"
                        sx={{ p: 2.25, borderRadius: "20px" }}
                      >
                        <Typography sx={{ fontSize: 13.5, fontWeight: 600, mb: 1.5 }}>
                          เลื่อนวันเริ่มงาน (งานและสวัสดิการจะเลื่อนตามอัตโนมัติ)
                        </Typography>
                        <Grid container spacing={1.5}>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <GlassDatePicker
                              label="วันเริ่มงานใหม่"
                              required
                              fullWidth
                              size="small"
                              value={newStartDate}
                              onChange={setNewStartDate}
                            />
                          </Grid>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                              fullWidth
                              size="small"
                              placeholder="เหตุผลการเลื่อนวัน"
                              value={rescheduleReason}
                              onChange={(e) => setRescheduleReason(e.target.value)}
                            />
                          </Grid>
                        </Grid>
                        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 1.5 }}>
                          <Button size="small" onClick={() => setRescheduleOpen(false)}>
                            ยกเลิก
                          </Button>
                          <Button type="submit" size="small" variant="contained" disabled={busy}>
                            บันทึกวันใหม่
                          </Button>
                        </Stack>
                      </Paper>
                    </Collapse>
                  </Stack>
                )}

                {/* TAB 2: สถิติ & การประเมิน 6 ด้าน */}
                {effectiveSubTab === "stats" && (
                  <Stack spacing={2} className="animate-view-enter">
                    {gate &&
                      (isHr || canReview) &&
                      ["preboarding", "onboarding", "probation_extended"].includes(detail.status) &&
                      (!detail.pendingReview || confirmBlocked) &&
                      !(probationOpen && canReview) && (
                        <ProbationGate
                          opensOn={gate.opensOn}
                          isOpen={reviewOpen}
                          blockers={passBlockers}
                          isHr={isHr}
                          demoUser={demoUser}
                          onJump={async () => {
                            await onJumpToDate(gate.opensOn);
                            await refresh();
                          }}
                          onSkipped={(msg) => {
                            refreshDetail().catch(() => {});
                            onChanged(msg);
                          }}
                        />
                      )}

                    {/* ผลที่หัวหน้าส่งแล้ว รอ HR ยืนยัน */}
                    {detail.pendingReview && (
                      <Paper
                        ref={reviewRef}
                        variant="outlined"
                        sx={{ p: 2.25, borderRadius: "20px", borderColor: "secondary.main" }}
                      >
                        <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                          ผลประเมิน: {OUTCOME_LABELS[detail.pendingReview.outcome]} · รอ HR ยืนยัน
                        </Typography>
                        <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
                          ประเมินโดย {detail.pendingReview.reviewer ?? "—"}
                          {detail.pendingReview.extendUntil &&
                            ` · ขยายถึง ${formatThaiDate(detail.pendingReview.extendUntil)}`}
                        </Typography>
                        <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.25 }}>
                          {detail.pendingReview.scores?.map((s) => (
                            <Chip key={s.name} size="small" label={`${s.name} ${s.score}/5`} sx={{ fontSize: 11 }} />
                          ))}
                        </Stack>
                        {[
                          detail.pendingReview.comment,
                          detail.pendingReview.extensionGoals,
                          detail.pendingReview.failReason,
                        ]
                          .filter(Boolean)
                          .map((text, i) => (
                            <Typography key={i} sx={{ mt: 1, fontSize: 13 }}>
                              {text}
                            </Typography>
                          ))}
                        {isHr && (
                          <Button
                            variant="contained"
                            size="small"
                            sx={{ mt: 1.5 }}
                            disabled={busy || confirmBlocked}
                            startIcon={<UserCheck size={14} />}
                            onClick={handleConfirmReview}
                          >
                            {busy
                              ? "กำลังยืนยัน..."
                              : confirmBlocked
                              ? `ยังยืนยันไม่ได้ เหลืองานค้าง ${passBlockers.length} งาน`
                              : "ยืนยันผลและส่งกลับ Manpower"}
                          </Button>
                        )}
                      </Paper>
                    )}

                    {/* ฟอร์มประเมินทดลองงาน 6 ด้าน (แบบลาก Slider) */}
                    {probationOpen && canReview ? (
                      <Paper
                        component="form"
                        onSubmit={handleSubmitProbation}
                        variant="outlined"
                        sx={{ p: 2.5, borderRadius: "22px" }}
                      >
                        <Stack
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{ mb: 1.75 }}
                        >
                          <Typography sx={{ fontSize: 15, fontWeight: 700 }}>
                            แบบประเมินทดลองงาน 6 ด้าน · {detail.name}
                          </Typography>
                          <Button size="small" onClick={() => setProbationOpen(false)}>
                            ปิดฟอร์ม
                          </Button>
                        </Stack>

                        <Box
                          sx={{
                            mb: 2,
                            p: 2,
                            borderRadius: "18px",
                            bgcolor: isDark
                              ? "rgba(255,255,255,0.03)"
                              : "rgba(13,37,69,0.03)",
                            border: "1px solid",
                            borderColor: "divider",
                          }}
                        >
                          <PerformanceRadarChart
                            axes={draftRadarAxes}
                            title="ให้คะแนนประสิทธิภาพการทำงาน 6 ด้าน"
                            subtitle="ลากหรือคลิกบนแถบคะแนน (1–5) ด้านขวา กราฟจะขยับตามทันที"
                            onChangeScore={(key, val) =>
                              setScores((prev) => ({
                                ...prev,
                                [key]: Math.max(1, Math.min(5, val)),
                              }))
                            }
                          />
                        </Box>

                        <TextField
                          multiline
                          rows={2}
                          fullWidth
                          size="small"
                          label="ความเห็นของหัวหน้า"
                          sx={{ mb: 2 }}
                          value={probationComment}
                          onChange={(e) => setProbationComment(e.target.value)}
                        />

                        <Box sx={{ mb: 1.75 }}>
                          <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: "text.secondary", mb: 1 }}>
                            สรุปผลการประเมินทดลองงาน
                          </Typography>
                          <Stack direction="row" flexWrap="wrap" gap={1}>
                            {(["pass", "extend", "fail"] as const).map((o) => (
                              <Button
                                key={o}
                                size="small"
                                variant={outcome === o ? "contained" : "outlined"}
                                disabled={!outcomeAllowed[o]}
                                onClick={() => pickOutcome(o)}
                              >
                                {o === "pass" ? "ผ่านทดลองงาน" : o === "extend" ? "ขยายเวลา" : "ไม่ผ่าน"}
                              </Button>
                            ))}
                          </Stack>
                          {!outcomeAllowed.pass && (
                            <Typography sx={{ mt: 1, fontSize: 12, color: "text.secondary" }}>
                              {reviewOpen
                                ? `ให้ผ่านได้เมื่องานในแผนครบ ตอนนี้เหลือ ${passBlockers.length} งาน`
                                : "ก่อนถึงช่วงประเมิน ส่งได้เฉพาะผลไม่ผ่าน"}
                            </Typography>
                          )}
                        </Box>

                        {outcome === "extend" && (
                          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mb: 1.5 }}>
                            <GlassDatePicker
                              required
                              size="small"
                              label="ขยายถึงวันที่"
                              value={extendUntil}
                              onChange={setExtendUntil}
                            />
                            <TextField
                              required
                              fullWidth
                              size="small"
                              label="เป้าหมายช่วงที่ขยาย"
                              value={extensionGoals}
                              onChange={(e) => setExtensionGoals(e.target.value)}
                            />
                          </Stack>
                        )}
                        {outcome === "fail" && (
                          <TextField
                            required
                            fullWidth
                            size="small"
                            label="เหตุผลที่ไม่ผ่าน"
                            sx={{ mb: 1.5 }}
                            value={failReason}
                            onChange={(e) => setFailReason(e.target.value)}
                          />
                        )}

                        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 1.5 }}>
                          <Button size="small" onClick={() => setProbationOpen(false)}>
                            ยกเลิก
                          </Button>
                          <Button
                            type="submit"
                            size="small"
                            variant="contained"
                            disabled={busy || !outcomeAllowed[outcome]}
                          >
                            ส่งผลให้ HR ยืนยัน
                          </Button>
                        </Stack>
                      </Paper>
                    ) : (
                      <>
                        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: "22px" }}>
                          <PerformanceRadarChart
                            axes={savedRadarAxes}
                            title={`ประสิทธิภาพการทำงาน · ${detail.name}`}
                            subtitle={
                              activeReview
                                ? `ผลประเมินประสิทธิภาพการทำงาน 6 ด้าน โดย ${activeReview.reviewer ?? "หัวหน้างาน"}`
                                : "กราฟเรดาร์ 6 ด้านวัดประสิทธิภาพการทำงานของพนักงาน (ชี้ที่จุดเพื่อดูคะแนน)"
                            }
                          />
                        </Paper>

                        {activeReview ? (
                          <Paper
                            variant="outlined"
                            sx={{
                              p: 2.25,
                              borderRadius: "20px",
                              borderColor:
                                activeReview.status === "hr_confirmed"
                                  ? "rgba(212,175,55,0.45)"
                                  : "divider",
                            }}
                          >
                            <Stack
                              direction="row"
                              alignItems="center"
                              justifyContent="space-between"
                              flexWrap="wrap"
                              gap={1}
                            >
                              <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                                สรุปผลประเมิน: {OUTCOME_LABELS[activeReview.outcome]}
                              </Typography>
                              <Chip
                                size="small"
                                label={
                                  activeReview.status === "hr_confirmed"
                                    ? "HR ยืนยันผลแล้ว"
                                    : "รอ HR ยืนยัน"
                                }
                                sx={{
                                  height: 22,
                                  fontSize: 11,
                                  bgcolor:
                                    activeReview.status === "hr_confirmed"
                                      ? "#0D2545"
                                      : "rgba(212,175,55,0.18)",
                                  color:
                                    activeReview.status === "hr_confirmed"
                                      ? "#F0D588"
                                      : isDark
                                      ? "#F0D588"
                                      : "#8C6D23",
                                }}
                              />
                            </Stack>
                            <Typography sx={{ mt: 0.5, fontSize: 12, color: "text.secondary" }}>
                              ประเมินโดย {activeReview.reviewer ?? "หัวหน้างาน"}
                              {activeReview.submittedAt
                                ? ` · ส่งผล ${formatThaiDate(activeReview.submittedAt)}`
                                : ""}
                            </Typography>
                            {activeReview.comment && (
                              <Typography sx={{ mt: 1, fontSize: 13 }}>
                                &ldquo;{activeReview.comment}&rdquo;
                              </Typography>
                            )}
                          </Paper>
                        ) : (
                          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: "20px" }}>
                            <Stack
                              direction={{ xs: "column", sm: "row" }}
                              alignItems={{ sm: "center" }}
                              justifyContent="space-between"
                              spacing={1.5}
                            >
                              <Box>
                                <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
                                  ยังไม่มีคะแนนประเมินประสิทธิภาพการทำงาน 6 ด้าน
                                </Typography>
                                <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
                                  เมื่อหัวหน้างานส่งแบบประเมินทดลองงาน 6 ด้าน (ผลงาน, เรียนรู้, ทีมเวิร์ก, วินัย, สื่อสาร, แก้ปัญหา) กราฟเรดาร์จะแสดงผลอัตโนมัติ
                                </Typography>
                              </Box>
                              {canReview && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="secondary"
                                  startIcon={<Award size={14} />}
                                  onClick={toggleProbationForm}
                                  sx={{ flexShrink: 0 }}
                                >
                                  เปิดฟอร์มประเมิน
                                </Button>
                              )}
                            </Stack>
                          </Paper>
                        )}
                      </>
                    )}
                  </Stack>
                )}

                {/* TAB 3: ความพร้อม (Day-1 Readiness + 119-Day Milestones) */}
                {effectiveSubTab === "readiness" && (
                  <Stack spacing={2.25} className="animate-view-enter">
                    <Box className="talmo-hero-card" sx={{ p: 2.75 }}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        alignItems={{ xs: "flex-start", sm: "center" }}
                        justifyContent="space-between"
                        gap={2}
                      >
                        <Box>
                          <Typography sx={{ fontSize: 12.5, color: "#B8C7DC" }}>
                            ความพร้อมวันแรก (Day-1 Readiness)
                          </Typography>
                          <Typography
                            className="tabular-nums"
                            sx={{ mt: 0.5, fontSize: 38, fontWeight: 700, lineHeight: 1.05 }}
                          >
                            {detail.status === "pending_confirmation" ? "—" : `${readinessPct}%`}
                          </Typography>
                          <Typography sx={{ mt: 0.75, fontSize: 13, color: "#F0D588" }}>
                            {detail.readiness && detail.status !== "pending_confirmation"
                              ? `เสร็จแล้ว ${detail.readiness.done}/${detail.readiness.total} รายการสำคัญก่อนเริ่มงาน`
                              : "รอ HR ยืนยันสร้างแผน"}
                          </Typography>
                        </Box>
                        <Box sx={{ width: { xs: "100%", sm: 240 } }}>
                          <LinearProgress
                            variant="determinate"
                            value={readinessPct}
                            sx={{
                              height: 10,
                              borderRadius: 99,
                              bgcolor: "rgba(255,255,255,0.16)",
                              "& .MuiLinearProgress-bar": {
                                borderRadius: 99,
                                background: "linear-gradient(90deg, #D4AF37 0%, #F5DF98 100%)",
                              },
                            }}
                          />
                          <Typography sx={{ mt: 0.85, fontSize: 12, color: "#B8C7DC" }}>
                            งานในหน้าที่ของคุณ: {taskCount.tasksDone}/{taskCount.tasksTotal} งาน
                          </Typography>
                        </Box>
                      </Stack>
                    </Box>

                    {/* รายการที่ต้องเสร็จก่อนวันแรก */}
                    <Paper variant="outlined" sx={{ p: 2.25, borderRadius: "20px" }}>
                      <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
                        รายการอุปกรณ์และสิทธิ์ก่อนเริ่มงาน ({allDay1Tasks.filter((t) => t.status === "done").length}/{allDay1Tasks.length})
                      </Typography>
                      <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
                        หลอดความพร้อมวันแรกนับจากรายการสำคัญเหล่านี้ที่ทุกฝ่ายต้องเตรียมให้ครบ
                      </Typography>
                      {allDay1Tasks.length > 0 ? (
                        <Stack spacing={1} sx={{ mt: 1.75 }}>
                          {allDay1Tasks.map((t) => (
                            <Stack
                              key={t.id}
                              direction="row"
                              alignItems="center"
                              justifyContent="space-between"
                              spacing={1.5}
                              sx={{
                                px: 1.5,
                                py: 1,
                                borderRadius: "12px",
                                bgcolor: isDark
                                  ? "rgba(255,255,255,0.03)"
                                  : "rgba(13,37,69,0.03)",
                              }}
                            >
                              <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
                                {t.status === "done" ? (
                                  <CheckCircle2 size={16} color="#10B981" style={{ flexShrink: 0 }} />
                                ) : (
                                  <Clock size={16} color="#94A3B8" style={{ flexShrink: 0 }} />
                                )}
                                <Typography
                                  sx={{
                                    fontSize: 13,
                                    fontWeight: 500,
                                    textDecoration: t.status === "done" ? "line-through" : "none",
                                    color: t.status === "done" ? "text.secondary" : "text.primary",
                                  }}
                                >
                                  {t.title}
                                </Typography>
                              </Stack>
                              <Chip
                                size="small"
                                label={taskOwnerLabel(t)}
                                sx={{ height: 22, fontSize: 11, flexShrink: 0 }}
                              />
                            </Stack>
                          ))}
                        </Stack>
                      ) : (
                        <Typography sx={{ mt: 1.5, fontSize: 12.5, color: "text.secondary" }}>
                          ยังไม่มีรายการเตรียมความพร้อมวันแรก
                        </Typography>
                      )}
                    </Paper>

                    {/* ไทม์ไลน์ 119 วัน */}
                    <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }}>
                      <Box sx={{ px: 2.25, py: 1.75, borderBottom: "1px solid", borderColor: "divider" }}>
                        <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
                          ไทม์ไลน์ 119 วัน ({detail.milestones?.length ?? 0} ช่วง)
                        </Typography>
                      </Box>
                      {detail.milestones?.length ? (
                        detail.milestones.map((m, idx) => (
                          <React.Fragment key={m.code}>
                            {idx > 0 && <Divider />}
                            <Stack
                              direction="row"
                              alignItems="center"
                              justifyContent="space-between"
                              sx={{ px: 2.25, py: 1.6 }}
                            >
                              <Stack direction="row" alignItems="center" spacing={1.25}>
                                <Sparkles size={16} color={m.reachedAt ? "#C89B3C" : "#94A3B8"} />
                                <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>
                                  {m.name}
                                </Typography>
                              </Stack>
                              <Typography className="tabular-nums" sx={{ fontSize: 12, color: "text.secondary" }}>
                                {formatThaiDate(m.dueDate)}
                              </Typography>
                            </Stack>
                          </React.Fragment>
                        ))
                      ) : (
                        <Typography sx={{ p: 3, textAlign: "center", fontSize: 13, color: "text.secondary" }}>
                          ยังไม่มีไทม์ไลน์
                        </Typography>
                      )}
                    </Paper>
                  </Stack>
                )}

                {/* TAB 4: งานของฉัน (หรือ งานทั้งหมด สำหรับ HR) */}
                {effectiveSubTab === "tasks" && (
                  <Stack spacing={1.25} className="animate-view-enter">
                    <Stack direction="row" alignItems="center" justifyContent="space-between">
                      <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
                        {isHr
                          ? `งานทั้งหมดในแผน (${taskCount.tasksDone}/${taskCount.tasksTotal})`
                          : `งานของฉัน (${taskCount.tasksDone}/${taskCount.tasksTotal})`}
                      </Typography>
                      {!isHr && (
                        <Chip
                          size="small"
                          label={`เฉพาะหน้าที่ ${persona.roleLabel}`}
                          sx={{ height: 22, fontSize: 11 }}
                        />
                      )}
                    </Stack>
                    {visibleTasks.length > 0 && (
                      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                        <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                          {waitingAck > 0 ? `ยังไม่รับทราบ ${waitingAck} งาน` : "รับทราบครบทุกงานแล้ว"}
                        </Typography>
                        <Stack direction="row" spacing={1}>
                        {ackable.length > 1 && !editingPlan && (
                          <Button size="small" variant="contained" disabled={busy} onClick={() => acknowledge(ackable)}>
                            รับทราบทั้งหมด ({ackable.length})
                          </Button>
                        )}
                        {canEditPlan && (
                          <Button
                            size="small"
                            variant={editingPlan ? "contained" : "outlined"}
                            startIcon={<Pencil size={14} />}
                            onClick={() => {
                              setEditingPlan((v) => !v);
                              setEditingTaskId(null);
                            }}
                          >
                            {editingPlan ? "เสร็จแล้ว" : "แก้ไขแผนงาน"}
                          </Button>
                        )}
                        </Stack>
                      </Stack>
                    )}
                    {canEditPlan && editingPlan && (
                      <AddPlanTaskForm
                        demoUser={demoUser}
                        hireId={detail.id}
                        canBlockDay1={detail.status === "preboarding"}
                        onSaved={planSaved}
                      />
                    )}

                    {visibleTasks.length > 0 ? (
                      visibleTasks.map((t) => {
                        const isDone = t.status === "done" || t.status === "skipped";
                        const blocked = Boolean(t.waitingFor && t.waitingFor.length);
                        const canAct = canCompleteTask(t, persona);
                        const reviewTask = isReviewTask(t);
                        const canTick =
                          !reviewTask &&
                          isOpenTask(t) &&
                          canAct &&
                          !needsAck(t) &&
                          !blocked &&
                          !t.lockReason;
                        const needsExtraInfo = Boolean(
                          t.evidenceType && t.evidenceType !== "none"
                        );
                        const isBusyTask = busyTaskId === t.id;

                        const lockTooltip = !isOpenTask(t)
                          ? t.status === "skipped"
                            ? "ข้ามงานนี้แล้ว"
                            : "ปิดงานเรียบร้อยแล้ว"
                          : reviewTask
                          ? "งานประเมินทดลองงาน — กดปุ่มเปิดหน้าประเมินด้านขวา"
                          : !canAct
                          ? "งานนี้รับผิดชอบโดยฝ่ายอื่น"
                          : needsAck(t)
                          ? "กดรับทราบงานก่อน จึงจะปิดงานได้"
                          : blocked
                          ? `ต้องทำ "${t.waitingFor!.join(", ")}" ให้เสร็จก่อน`
                          : t.lockReason
                          ? t.lockReason
                          : needsExtraInfo
                          ? "คลิกเพื่อกรอกข้อมูลยืนยันและติ๊กปิดงาน"
                          : "คลิกเพื่อติ๊กปิดงานทันที";

                        return (
                          <Paper
                            key={t.id}
                            variant="outlined"
                            sx={{
                              p: 1.75,
                              borderRadius: "18px",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 1.5,
                              transition: "background-color 160ms ease",
                              bgcolor: isDone
                                ? isDark
                                  ? "rgba(52, 211, 153, 0.05)"
                                  : "rgba(16, 185, 129, 0.04)"
                                : undefined,
                            }}
                          >
                            <Stack
                              direction="row"
                              spacing={1.25}
                              alignItems="flex-start"
                              sx={{ flex: 1, minWidth: 220 }}
                            >
                              <Tooltip title={lockTooltip} placement="top" arrow>
                                <Box sx={{ mt: -0.35, flexShrink: 0 }}>
                                  {isBusyTask ? (
                                    <Box
                                      sx={{
                                        width: 34,
                                        height: 34,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                      }}
                                    >
                                      <CircularProgress size={18} sx={{ color: "#C89B3C" }} />
                                    </Box>
                                  ) : (
                                    <Checkbox
                                      checked={isDone}
                                      disabled={!isDone && !canTick}
                                      onChange={() => handleCheckboxToggle(t)}
                                      inputProps={{
                                        "aria-label": `ติ๊กปิดงาน ${t.title}`,
                                      }}
                                      icon={
                                        <Box
                                          sx={{
                                            width: 22,
                                            height: 22,
                                            borderRadius: "7px",
                                            border: "2px solid",
                                            borderColor: canTick
                                              ? isDark
                                                ? "rgba(230, 197, 103, 0.72)"
                                                : "rgba(13, 37, 69, 0.36)"
                                              : "divider",
                                            bgcolor: canTick
                                              ? isDark
                                                ? "rgba(255,255,255,0.04)"
                                                : "rgba(255,255,255,0.9)"
                                              : isDark
                                              ? "rgba(255,255,255,0.03)"
                                              : "rgba(13,37,69,0.04)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            transition: "all 150ms ease",
                                          }}
                                        >
                                          {!canTick && (reviewTask || blocked || t.lockReason) && (
                                            <Lock size={11} color="#94A3B8" />
                                          )}
                                        </Box>
                                      }
                                      checkedIcon={
                                        <Box
                                          sx={{
                                            width: 22,
                                            height: 22,
                                            borderRadius: "7px",
                                            bgcolor: "#10B981",
                                            color: "#052E16",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            boxShadow: "0 2px 8px rgba(16,185,129,0.38)",
                                          }}
                                        >
                                          <Check size={14} strokeWidth={3} />
                                        </Box>
                                      }
                                      sx={{
                                        p: 0.65,
                                        "&:hover": {
                                          bgcolor: canTick
                                            ? isDark
                                              ? "rgba(212,175,55,0.12)"
                                              : "rgba(13,37,69,0.06)"
                                            : "transparent",
                                        },
                                      }}
                                    />
                                  )}
                                </Box>
                              </Tooltip>

                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75}>
                                  <Typography
                                    sx={{
                                      fontSize: 14,
                                      fontWeight: 600,
                                      textDecoration: isDone ? "line-through" : "none",
                                      color: isDone ? "text.secondary" : "text.primary",
                                    }}
                                  >
                                    {t.title}
                                  </Typography>
                                  <Chip size="small" label={taskOwnerLabel(t)} sx={{ height: 20, fontSize: 10.5 }} />
                                  {t.blocksDay1 && (
                                    <Chip
                                      size="small"
                                      label="สำคัญวันแรก"
                                      sx={{
                                        height: 20,
                                        fontSize: 10,
                                        bgcolor: isDark
                                          ? "rgba(212,175,55,0.2)"
                                          : "rgba(13,37,69,0.08)",
                                        color: isDark ? "#F0D588" : "#0D2545",
                                      }}
                                    />
                                  )}
                                  {isOpenTask(t) && canTick && needsExtraInfo && (
                                    <Chip
                                      size="small"
                                      label="แนบข้อมูลเมื่อติ๊ก"
                                      sx={{
                                        height: 20,
                                        fontSize: 10,
                                        bgcolor: isDark
                                          ? "rgba(56, 189, 248, 0.16)"
                                          : "rgba(14, 116, 144, 0.1)",
                                        color: isDark ? "#7DD3FC" : "#0E7490",
                                      }}
                                    />
                                  )}
                                </Stack>
                                <Typography sx={{ mt: 0.45, fontSize: 12, color: "text.secondary" }}>
                                  กำหนดส่ง {formatThaiDate(t.dueDate)}
                                  {t.daysOverdue > 0 && ` · เกิน ${t.daysOverdue} วัน`}
                                  {t.waitingFor && t.waitingFor.length > 0 && ` · รอ: ${t.waitingFor.join(", ")}`}
                                  {t.lockReason && ` · ${t.lockReason}`}
                                </Typography>
                                <TaskAckNote task={t} />
                                <TaskIssueNote task={t} />
                                <TaskDoneNote task={t} />
                              </Box>
                            </Stack>

                            {isOpenTask(t) && editingPlan && editingTaskId !== t.id && (
                              <Button size="small" variant="outlined" startIcon={<Pencil size={13} />} onClick={() => setEditingTaskId(t.id)}>
                                แก้ไข
                              </Button>
                            )}
                            {editingPlan && editingTaskId === t.id && (
                              <EditPlanTaskForm
                                demoUser={demoUser}
                                task={t}
                                onSaved={planSaved}
                                onCancel={() => setEditingTaskId(null)}
                              />
                            )}
                            {isOpenTask(t) && !editingPlan && (
                              <Stack direction="row" spacing={0.75} alignItems="center" flexShrink={0}>
                                {canAct && needsAck(t) && t.status !== "blocked" && (
                                  <Button size="small" variant="contained" disabled={busy} onClick={() => acknowledge([t])}>
                                    รับทราบงาน
                                  </Button>
                                )}
                                {reviewTask && canReview && (
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="secondary"
                                    startIcon={<Award size={14} />}
                                    onClick={openProbationInStats}
                                  >
                                    เปิดหน้าประเมิน
                                  </Button>
                                )}
                                <TaskIssueActions task={t} persona={persona} busy={busy} onAction={onIssueAction} />
                              </Stack>
                            )}
                          </Paper>
                        );
                      })
                    ) : (
                      <Paper variant="outlined" sx={{ p: 3.5, borderRadius: "20px", textAlign: "center" }}>
                        <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
                          {isHr
                            ? 'ยังไม่มีแผนงาน — ไปที่แท็บ Profile แล้วกด "ยืนยัน & สร้างแผน 119 วัน"'
                            : `ไม่มีงานในหน้าที่ของ ${persona.roleLabel} สำหรับพนักงานคนนี้`}
                        </Typography>
                      </Paper>
                    )}
                  </Stack>
                )}

                {/* HR-ONLY TABS: เอกสาร / สวัสดิการ / ประวัติ */}
                {effectiveSubTab === "documents" && (
                  <Box className="animate-view-enter">
                    <DocumentReviewList
                      key={detail.id}
                      detail={detail}
                      demoUser={demoUser}
                      isHr={isHr}
                      onReviewed={(msg) => {
                        refreshDetail().catch(() => {});
                        onChanged(msg);
                      }}
                    />
                  </Box>
                )}

                {effectiveSubTab === "benefits" && (
                  <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }} className="animate-view-enter">
                    {detail.benefits?.length ? (
                      detail.benefits.map((b, idx) => (
                        <React.Fragment key={b.code}>
                          {idx > 0 && <Divider />}
                          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, py: 1.85 }}>
                            <Stack direction="row" alignItems="center" spacing={1.25}>
                              <Gift size={16} color="#C89B3C" />
                              <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>{b.name}</Typography>
                            </Stack>
                            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                              {b.eligibleDate
                                ? formatThaiDate(b.eligibleDate)
                                : BENEFIT_STATUS_LABELS[b.status] ?? b.status}
                            </Typography>
                          </Stack>
                        </React.Fragment>
                      ))
                    ) : (
                      <Typography sx={{ p: 3, textAlign: "center", fontSize: 13, color: "text.secondary" }}>
                        ยังไม่มีรายการสวัสดิการ
                      </Typography>
                    )}
                  </Paper>
                )}

                {effectiveSubTab === "history" && (
                  <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }} className="animate-view-enter">
                    {detail.statusHistory?.length ? (
                      detail.statusHistory.map((s, idx) => (
                        <React.Fragment key={idx}>
                          {idx > 0 && <Divider />}
                          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ px: 2.5, py: 1.6 }}>
                            <Typography sx={{ fontSize: 13 }}>
                              <strong>{STATUS_LABELS[s.to] ?? s.to}</strong>
                              {s.reason && ` — ${s.reason}`}
                            </Typography>
                            <Typography className="tabular-nums" sx={{ fontSize: 11.5, color: "text.secondary", flexShrink: 0 }}>
                              {formatThaiDate(s.at)}
                            </Typography>
                          </Stack>
                        </React.Fragment>
                      ))
                    ) : (
                      <Typography sx={{ p: 3, textAlign: "center", fontSize: 13, color: "text.secondary" }}>
                        ไม่มีประวัติสถานะ
                      </Typography>
                    )}
                  </Paper>
                )}
              </>
            ) : null}
          </Stack>
        </Box>
      </Box>
    </Dialog>
  );
}
