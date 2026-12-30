"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Drawer,
  Grid,
  IconButton,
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
  CheckCircle2,
  Clock,
  Gift,
  Sparkles,
  Link2,
  Award,
  UserCheck,
  HeartPulse,
  Pencil,
} from "lucide-react";
import { api, formatThaiDate, formatThaiDateTime } from "@/lib/api";
import { HireStatusChip, PassedBanner } from "@/components/HireStatusChip";
import { DocumentReviewList } from "@/components/DocumentReviewList";
import { GlassDatePicker } from "@/components/GlassDatePicker";
import { ProbationGate } from "@/components/ProbationGate";
import { AddPlanTaskForm, EditPlanTaskForm } from "@/components/PlanEditor";
import { TaskAckNote } from "@/components/TaskAckNote";
import { TaskDoneNote } from "@/components/TaskDoneNote";
import { TaskIssueNote } from "@/components/TaskIssueNote";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";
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
  canCreateLink,
  countTasks,
  hireExtras,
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
  } | null;
  /** สั่งเปิดแท็บ (เปลี่ยน object ทุกครั้งที่สั่ง) */
  focusTab: { tab: HireFocus } | null;
  /** demo: ข้ามไปวันที่กำหนด */
  onJumpToDate: (iso: string) => Promise<void>;
  onClose: () => void;
  onChanged: (toastMessage: string) => void;
  onOpenTaskComplete: (task: OnboardingTask) => void;
  onAcknowledge: (tasks: OnboardingTask[]) => Promise<void>;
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
    "tasks" | "stats" | "milestones" | "documents" | "benefits" | "history"
  >("tasks");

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
  const [editingPlan, setEditingPlan] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const loadSeq = useRef(0);

  useEffect(() => {
    if (focusTab && focusTab.tab !== "review") setSubTab(focusTab.tab);
  }, [focusTab]);

  // เปิดจากแจ้งเตือนผลประเมิน: เลื่อนไปที่ปุ่มยืนยันทันทีที่ข้อมูลมา
  const reviewRef = useRef<HTMLDivElement | null>(null);
  const reviewReady = Boolean(hireId && detail?.id === hireId && detail.pendingReview);
  useEffect(() => {
    if (focusTab?.tab !== "review" || !reviewReady) return;
    const timer = window.setTimeout(
      () => reviewRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }),
      350 // รอหน้าต่างเลื่อนเข้ามาจนสุด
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
      let buddyId: string | undefined;
      try {
        const buddy = await api.getMe("buddy@demo.local");
        buddyId = buddy.id;
      } catch {
        // optional
      }
      const res = await api.confirmNewHire(demoUser, detail.id, { buddyId });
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

  const planSaved = (msg: string) => {
    setEditingTaskId(null);
    refreshDetail().catch(() => {});
    onChanged(msg);
  };
  const waitingAck = (detail?.tasks ?? []).filter(needsAck).length;
  const canEditPlan =
    isHr && ["preboarding", "onboarding", "probation_extended"].includes(detail?.status ?? "");

  const taskCount = countTasks(detail?.tasks ?? null);
  const day1Tasks = (detail?.tasks ?? []).filter(
    (t) => t.blocksDay1 && !["cancelled", "skipped"].includes(t.status)
  );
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

  function toggleProbationForm() {
    if (!probationOpen)
      pickOutcome(outcomeAllowed.pass ? "pass" : outcomeAllowed.extend ? "extend" : "fail");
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

  return (
    <Drawer
      anchor="right"
      open={Boolean(hireId)}
      onClose={onClose}
      transitionDuration={320}
      slotProps={{
        paper: {
          sx: {
            width: "100%",
            maxWidth: 680,
            display: "flex",
            flexDirection: "column",
          },
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 3,
          py: 2.5,
          bgcolor: "background.paper",
          borderBottom: "1px solid",
          borderColor: "divider",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {detail ? (
            <>
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                <Typography
                  sx={{
                    fontSize: 20,
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: isDark ? "#FFF" : "#604320",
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
              <Typography sx={{ mt: 0.5, fontSize: 13, color: "text.secondary" }}>
                {detail.position || "—"} · {detail.orgUnit || "—"} ·{" "}
                {EMPLOYMENT_LABELS[detail.employmentType] ?? detail.employmentType} /{" "}
                {WORKMODE_LABELS[detail.workMode] ?? detail.workMode}
              </Typography>
            </>
          ) : (
            <Skeleton width={200} height={32} />
          )}
        </Box>
        <IconButton onClick={onClose} sx={{ border: "1px solid", borderColor: "divider" }}>
          <X size={18} />
        </IconButton>
      </Box>

      {/* Body */}
      <Box sx={{ flex: 1, overflowY: "auto", p: 3 }}>
        <Stack spacing={2.5}>
          {error && (
            <Alert severity="error" sx={{ borderRadius: "16px" }}>
              {error}
            </Alert>
          )}

          {loading && !detail ? (
            <Stack spacing={1.5}>
              <Skeleton variant="rounded" height={110} sx={{ borderRadius: "20px" }} />
              <Skeleton variant="rounded" height={200} sx={{ borderRadius: "20px" }} />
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

              {/* Summary Cards */}
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Box className="talmo-hero-card" sx={{ p: 2, height: "100%" }}>
                    <Typography sx={{ fontSize: 11, color: "#FFF4D9" }}>
                      ความพร้อมวันแรก
                    </Typography>
                    <Typography
                      className="tabular-nums"
                      sx={{ mt: 0.5, fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}
                    >
                      {detail.status === "pending_confirmation" ? "—" : `${detail.readiness?.pct ?? 0}%`}
                    </Typography>
                    <Typography sx={{ mt: 0.75, fontSize: 11.5, color: "#FFF4D9" }}>
                      {detail.readiness && detail.status !== "pending_confirmation"
                        ? `เสร็จแล้ว ${detail.readiness.done}/${detail.readiness.total} งานสำคัญวันแรก`
                        : "รอ HR ยืนยันสร้างแผน"}
                    </Typography>
                    {taskCount.tasksTotal > 0 && (
                      <Typography sx={{ mt: 0.25, fontSize: 11.5, color: "#FFF4D9" }}>
                        งานทั้งแผน {taskCount.tasksDone}/{taskCount.tasksTotal}
                      </Typography>
                    )}
                  </Box>
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: "18px", height: "100%" }}>
                    <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                      วันเริ่มงาน / ครบโปร
                    </Typography>
                    <Typography sx={{ mt: 0.75, fontSize: 15, fontWeight: 700 }}>
                      {formatThaiDate(detail.startDate)}
                    </Typography>
                    <Typography sx={{ mt: 0.5, fontSize: 11.5, color: "text.secondary" }}>
                      ครบโปร:{" "}
                      {detail.probationEndDate
                        ? formatThaiDate(detail.probationEndDate)
                        : "ไม่มีทดลองงาน"}
                    </Typography>
                  </Paper>
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: "18px", height: "100%" }}>
                    <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                      หัวหน้างาน · Buddy
                    </Typography>
                    <Typography noWrap sx={{ mt: 0.75, fontSize: 13.5, fontWeight: 600 }}>
                      {detail.manager || "—"}
                    </Typography>
                    <Typography noWrap sx={{ mt: 0.5, fontSize: 12, color: "text.secondary" }}>
                      Buddy: {detail.buddy || "ยังไม่กำหนด"}
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>

              {/* งานที่ต้องเสร็จก่อนวันแรก: ที่มาของ % ความพร้อม */}
              {day1Tasks.length > 0 && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: "18px" }}>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                    ต้องเสร็จก่อนวันแรก ({day1Tasks.filter((t) => t.status === "done").length}/
                    {day1Tasks.length})
                  </Typography>
                  <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                    หลอดความพร้อมนับเฉพาะงานเหล่านี้ เอกสารของน้องนับอยู่ในงานทั้งแผน
                  </Typography>
                  <Stack spacing={0.75} sx={{ mt: 1.25 }}>
                    {day1Tasks.map((t) => (
                      <Stack key={t.id} direction="row" alignItems="center" spacing={1}>
                        {t.status === "done" ? (
                          <CheckCircle2 size={15} color="#C89B3C" style={{ flexShrink: 0 }} />
                        ) : (
                          <Clock size={15} color="#B1A79B" style={{ flexShrink: 0 }} />
                        )}
                        <Typography
                          sx={{
                            flex: 1,
                            fontSize: 12.5,
                            color: t.status === "done" ? "text.secondary" : "text.primary",
                          }}
                        >
                          {t.title}
                        </Typography>
                        <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                          {taskOwnerLabel(t)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
              )}

              {/* Pulse Check Sentiment Card (Alert or Latest Mood) */}
              {detail.pulses && detail.pulses.length > 0 && (() => {
                const latestPulse = detail.pulses[0];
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
                      p: 2,
                      borderRadius: "18px",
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
                            width: 34,
                            height: 34,
                            flexShrink: 0,
                            borderRadius: "10px",
                            bgcolor: needsCare
                              ? "rgba(229,72,77,0.18)"
                              : isDark
                              ? "rgba(212,175,55,0.18)"
                              : "rgba(96, 67, 32,0.08)",
                            color: needsCare
                              ? "#E5484D"
                              : isDark
                              ? "#F0D588"
                              : "#604320",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <HeartPulse size={17} />
                        </Box>
                        <Box>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                            <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
                              Pulse Check ({latestPulse.checkpointName}): {moodText}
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
                                  bgcolor: "#97692B",
                                  color: "#FFF6DC",
                                }}
                              />
                            )}
                          </Stack>
                          {latestPulse.comment && (
                            <Typography sx={{ mt: 0.4, fontSize: 12.5, color: "text.primary" }}>
                              &ldquo;{latestPulse.comment}&rdquo;
                            </Typography>
                          )}
                          <Typography sx={{ mt: 0.35, fontSize: 11, color: "text.secondary" }}>
                            ส่งเมื่อ {formatThaiDateTime(latestPulse.respondedAt)}
                            {latestPulse.followUpNote ? ` · ${latestPulse.followUpNote}` : ""}
                          </Typography>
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

              {/* PDPA Card */}
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: "18px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Stack spacing={0.5} sx={{ fontSize: 12.5 }}>
                  <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
                    <ShieldCheck size={16} color="#C89B3C" />
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      รหัสพนักงาน:
                    </Typography>
                    <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                      {detail.employeeId}
                    </Typography>
                    {detail.companyEmail && (
                      <Typography sx={{ fontSize: 12.5, color: isDark ? "#F0D588" : "#8C6D23" }}>
                        · {detail.companyEmail}
                      </Typography>
                    )}
                  </Stack>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      เลขบัตรประชาชน (PDPA):
                    </Typography>
                    <Box
                      component="code"
                      sx={{
                        px: 1,
                        py: 0.25,
                        borderRadius: 1,
                        fontSize: 12,
                        fontWeight: 700,
                        bgcolor: "action.hover",
                      }}
                    >
                      {revealedId || detail.nationalIdMasked || "ไม่มีข้อมูล"}
                    </Box>
                  </Stack>
                </Stack>

                {isHr && detail.nationalIdMasked && !revealedId && (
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

              {/* Action Buttons */}
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {isHr && detail.status === "pending_confirmation" && (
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

                {isHr &&
                  ["pending_confirmation", "preboarding"].includes(detail.status) && (
                    <Button
                      variant="outlined"
                      startIcon={<CalendarClock size={16} />}
                      onClick={() => setRescheduleOpen((v) => !v)}
                    >
                      เลื่อนวันเริ่มงาน
                    </Button>
                  )}

                {canReview && (
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<Award size={16} />}
                    onClick={toggleProbationForm}
                  >
                    ประเมินทดลองงาน
                  </Button>
                )}
              </Stack>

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
                <Paper ref={reviewRef} variant="outlined" sx={{ p: 2, borderRadius: "18px", borderColor: "secondary.main" }}>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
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
                      <Typography key={i} sx={{ mt: 1, fontSize: 12.5 }}>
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

              {/* Reschedule Form */}
              <Collapse in={rescheduleOpen}>
                <Paper
                  component="form"
                  onSubmit={handleReschedule}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: "18px" }}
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

              {/* Probation Review Form */}
              <Collapse in={probationOpen && canReview}>
                <Paper
                  component="form"
                  onSubmit={handleSubmitProbation}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: "18px" }}
                >
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600, mb: 1.5 }}>
                    ประเมินทดลองงาน (คะแนน 1-5) · HR จะยืนยันผลอีกครั้ง
                  </Typography>
                  <Box
                    sx={{
                      mb: 1.75,
                      p: 1.75,
                      borderRadius: "16px",
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.03)"
                        : "rgba(96, 67, 32,0.03)",
                      border: "1px solid",
                      borderColor: "divider",
                    }}
                  >
                    <PerformanceRadarChart
                      compact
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
                    sx={{ mb: 1.75 }}
                    value={probationComment}
                    onChange={(e) => setProbationComment(e.target.value)}
                  />
                  <Box sx={{ mb: 1.5 }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 600, color: "text.secondary", mb: 1 }}>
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
                    <Button type="submit" size="small" variant="contained" disabled={busy || !outcomeAllowed[outcome]}>
                      ส่งผลให้ HR ยืนยัน
                    </Button>
                  </Stack>
                </Paper>
              </Collapse>

              {/* Sub-tabs */}
              <Box sx={{ overflowX: "auto", pb: 0.5 }}>
                <LiquidSegmentedControl
                  value={subTab}
                  onChange={setSubTab}
                  rebindKey={`${detail.id}-${Boolean(hireId)}`}
                  options={[
                    { id: "tasks", label: `งาน (${taskCount.tasksDone}/${taskCount.tasksTotal})` },
                    { id: "stats", label: activeReview ? "สถิติ ★" : "สถิติ" },
                    { id: "milestones", label: `ไทม์ไลน์ (${detail.milestones?.length ?? 0})` },
                    {
                      id: "documents",
                      label: waitingDocs ? `เอกสาร (รอตรวจ ${waitingDocs})` : `เอกสาร (${detail.documents?.length ?? 0})`,
                      dot: waitingDocs > 0,
                    },
                    { id: "benefits", label: `สวัสดิการ (${detail.benefits?.length ?? 0})` },
                    { id: "history", label: "ประวัติ" },
                  ]}
                />
              </Box>

              {/* Sub-tab Content */}
              {subTab === "stats" && (
                <Stack spacing={1.75} className="animate-view-enter">
                  <Paper variant="outlined" sx={{ p: 2.5, borderRadius: "20px" }}>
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
                        p: 2,
                        borderRadius: "18px",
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
                        <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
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
                                ? "#97692B"
                                : "rgba(212,175,55,0.18)",
                            color:
                              activeReview.status === "hr_confirmed"
                                ? "#FFF6DC"
                                : isDark
                                ? "#FFF6DC"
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
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: "18px" }}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        alignItems={{ sm: "center" }}
                        justifyContent="space-between"
                        spacing={1.5}
                      >
                        <Box>
                          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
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
                            onClick={() => setProbationOpen(true)}
                            sx={{ flexShrink: 0 }}
                          >
                            เปิดฟอร์มประเมิน
                          </Button>
                        )}
                      </Stack>
                    </Paper>
                  )}
                </Stack>
              )}

              {subTab === "tasks" && (
                <Stack spacing={1} className="animate-view-enter">
                  {Boolean(detail.tasks?.length) && (
                    <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                      <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                        {waitingAck > 0 ? `ยังไม่รับทราบ ${waitingAck} งาน` : "ทุกฝ่ายรับทราบงานแล้ว"}
                      </Typography>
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
                  )}
                  {canEditPlan && editingPlan && (
                    <AddPlanTaskForm
                      demoUser={demoUser}
                      hireId={detail.id}
                      canBlockDay1={detail.status === "preboarding"}
                      onSaved={planSaved}
                    />
                  )}
                  {detail.tasks && detail.tasks.length > 0 ? (
                    detail.tasks.map((t) => (
                      <Paper
                        key={t.id}
                        variant="outlined"
                        sx={{
                          p: 1.75,
                          borderRadius: "16px",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1.5,
                        }}
                      >
                        <Box sx={{ flex: 1, minWidth: 200 }}>
                          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75}>
                            {t.status === "done" ? (
                              <CheckCircle2 size={16} color="#C89B3C" />
                            ) : (
                              <Clock size={16} color="#B1A79B" />
                            )}
                            <Typography
                              sx={{
                                fontSize: 13.5,
                                fontWeight: 600,
                                textDecoration: t.status === "done" ? "line-through" : "none",
                                color: t.status === "done" ? "text.secondary" : "text.primary",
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
                                    : "rgba(96, 67, 32,0.08)",
                                  color: isDark ? "#F0D588" : "#604320",
                                }}
                              />
                            )}
                          </Stack>
                          <Typography sx={{ mt: 0.5, pl: 3, fontSize: 11.5, color: "text.secondary" }}>
                            กำหนดส่ง {formatThaiDate(t.dueDate)}
                            {t.daysOverdue > 0 && ` · เกิน ${t.daysOverdue} วัน`}
                            {t.waitingFor && t.waitingFor.length > 0 && ` · รอ: ${t.waitingFor.join(", ")}`}
                            {t.lockReason && ` · ${t.lockReason}`}
                          </Typography>
                          <TaskAckNote task={t} />
                          <TaskIssueNote task={t} />
                          <TaskDoneNote task={t} />
                        </Box>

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
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            {canCreateLink(t, persona) && (
                              <Tooltip title={`${linkButtonLabel(t, persona)} (ไม่ต้อง login)`}>
                                <IconButton
                                  size="small"
                                  onClick={() => onGenerateActionLink(t)}
                                  sx={{ border: "1px solid", borderColor: "divider" }}
                                >
                                  <Link2 size={14} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {canCompleteTask(t, persona) && needsAck(t) && (
                              <Button size="small" variant="contained" onClick={() => onAcknowledge([t])}>
                                รับทราบงาน
                              </Button>
                            )}
                            {canCompleteTask(t, persona) && !t.lockReason && !needsAck(t) && (
                              <Button
                                size="small"
                                variant="contained"
                                onClick={() => onOpenTaskComplete(t)}
                              >
                                ทำเสร็จ
                              </Button>
                            )}
                          </Stack>
                        )}
                      </Paper>
                    ))
                  ) : (
                    <Paper variant="outlined" sx={{ p: 3, borderRadius: "18px", textAlign: "center" }}>
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        ยังไม่มีแผนงาน — กดปุ่ม &ldquo;ยืนยัน &amp; สร้างแผน 119 วัน&rdquo; ด้านบนเพื่อให้ระบบแจกงานทุกฝ่ายอัตโนมัติ
                      </Typography>
                    </Paper>
                  )}
                </Stack>
              )}

              {subTab === "milestones" && (
                <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }} className="animate-view-enter">
                  {detail.milestones?.length ? (
                    detail.milestones.map((m, idx) => (
                      <React.Fragment key={m.code}>
                        {idx > 0 && <Divider />}
                        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.25, py: 1.75 }}>
                          <Stack direction="row" alignItems="center" spacing={1.25}>
                            <Sparkles size={16} color={m.reachedAt ? "#C89B3C" : "#B1A79B"} />
                            <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>{m.name}</Typography>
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
              )}

              {subTab === "documents" && (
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
              )}

              {subTab === "benefits" && (
                <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }} className="animate-view-enter">
                  {detail.benefits?.length ? (
                    detail.benefits.map((b, idx) => (
                      <React.Fragment key={b.code}>
                        {idx > 0 && <Divider />}
                        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.25, py: 1.75 }}>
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

              {subTab === "history" && (
                <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }} className="animate-view-enter">
                  {detail.statusHistory?.length ? (
                    detail.statusHistory.map((s, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && <Divider />}
                        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ px: 2.25, py: 1.5 }}>
                          <Typography sx={{ fontSize: 12.5 }}>
                            <strong>{STATUS_LABELS[s.to] ?? s.to}</strong>
                            {s.reason && ` — ${s.reason}`}
                          </Typography>
                          <Typography className="tabular-nums" sx={{ fontSize: 11, color: "text.secondary", flexShrink: 0 }}>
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
    </Drawer>
  );
}
