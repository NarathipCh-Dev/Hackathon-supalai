"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Portal,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  X,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import { TaskAckNote } from "@/components/TaskAckNote";
import { TaskDoneNote } from "@/components/TaskDoneNote";
import { TaskIssueNote } from "@/components/TaskIssueNote";
import {
  canCompleteTask,
  isOpenTask,
  isReviewTask,
  linkButtonLabel,
  needsAck,
  taskOwnerLabel,
} from "@/lib/taskAccess";
import type {
  DemoPersona,
  NewHireSummary,
  OnboardingTask,
} from "@/lib/types";

interface TasksByHireBoardProps {
  rawTasks: OnboardingTask[];
  displayedTasks: OnboardingTask[];
  newHires: NewHireSummary[];
  currentPersona: DemoPersona;
  canOpenHireDetail?: boolean;
  onGenerateActionLink: (task: OnboardingTask) => void;
  onQuickCompleteTask: (task: OnboardingTask) => Promise<void>;
  onCompleteTask: (task: OnboardingTask) => void;
  onReportIssue: (task: OnboardingTask) => void;
  onAcknowledge: (tasks: OnboardingTask[]) => Promise<void>;
  onOpenHireDetail: (hireId: string) => void;
}

interface HireTaskGroup {
  key: string;
  hireId: string | null;
  name: string;
  position: string | null;
  orgUnit: string | null;
  startDate: string | null;
  totalCount: number;
  doneCount: number;
  openCount: number;
  overdueCount: number;
  pct: number;
  visibleTasks: OnboardingTask[];
  allTasks: OnboardingTask[];
}

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #102D54 0%, #1C4B8A 55%, #C89B3C 100%)",
  "linear-gradient(135deg, #163B6B 0%, #0D2545 60%, #E6C567 100%)",
  "linear-gradient(135deg, #C89B3C 0%, #9A7422 52%, #0D2545 100%)",
  "linear-gradient(135deg, #1E40AF 0%, #0F2749 60%, #D4AF37 100%)",
];

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return "SP";
  return clean.slice(0, 2);
}

export function TasksByHireBoard({
  rawTasks,
  displayedTasks,
  newHires,
  currentPersona,
  canOpenHireDetail = true,
  onGenerateActionLink,
  onQuickCompleteTask,
  onCompleteTask,
  onReportIssue,
  onAcknowledge,
  onOpenHireDetail,
}: TasksByHireBoardProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [popupPhase, setPopupPhase] = useState<"entering" | "open" | "exiting">("entering");
  const [flipOrigin, setFlipOrigin] = useState<{
    dx: number;
    dy: number;
    scale: number;
  }>({
    dx: 0,
    dy: 0,
    scale: 0.42,
  });
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [acking, setAcking] = useState(false);

  async function acknowledge(tasks: OnboardingTask[]) {
    setAcking(true);
    await onAcknowledge(tasks);
    setAcking(false);
  }

  const hireMap = useMemo(() => {
    const map = new Map<string, NewHireSummary>();
    for (const h of newHires) {
      map.set(h.id, h);
    }
    return map;
  }, [newHires]);

  const groups = useMemo<HireTaskGroup[]>(() => {
    const visibleByKey = new Map<string, OnboardingTask[]>();
    for (const t of displayedTasks) {
      const k = t.newHireId || t.newHire || "other";
      const arr = visibleByKey.get(k);
      if (arr) arr.push(t);
      else visibleByKey.set(k, [t]);
    }

    const bucket = new Map<
      string,
      {
        hireId: string | null;
        name: string;
        startDate: string | null;
        all: OnboardingTask[];
      }
    >();

    for (const t of rawTasks) {
      const k = t.newHireId || t.newHire || "other";
      const existing = bucket.get(k);
      if (existing) {
        existing.all.push(t);
      } else {
        bucket.set(k, {
          hireId: t.newHireId ?? null,
          name: t.newHire || "ไม่ระบุพนักงาน",
          startDate: t.startDate ?? null,
          all: [t],
        });
      }
    }

    const list: HireTaskGroup[] = [];
    for (const [key, entry] of bucket.entries()) {
      const hireInfo = entry.hireId ? hireMap.get(entry.hireId) : undefined;
      const validTasks = entry.all.filter((t) => t.status !== "cancelled");
      const doneCount = validTasks.filter(
        (t) => t.status === "done" || t.status === "skipped"
      ).length;
      const openTasks = validTasks.filter(isOpenTask);
      const overdueCount = openTasks.filter((t) => t.daysOverdue > 0).length;
      const totalCount = validTasks.length;
      const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
      const visibleTasks = visibleByKey.get(key) ?? [];

      list.push({
        key,
        hireId: entry.hireId,
        name: hireInfo?.name ?? entry.name,
        position: hireInfo?.position ?? null,
        orgUnit: hireInfo?.orgUnit ?? null,
        startDate: hireInfo?.startDate ?? entry.startDate,
        totalCount,
        doneCount,
        openCount: openTasks.length,
        overdueCount,
        pct,
        visibleTasks,
        allTasks: validTasks,
      });
    }

    return list.sort((a, b) => {
      if (a.openCount === 0 && b.openCount > 0) return 1;
      if (b.openCount === 0 && a.openCount > 0) return -1;
      if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
      return a.name.localeCompare(b.name, "th");
    });
  }, [rawTasks, displayedTasks, hireMap]);

  const activeGroupIndex = useMemo(
    () => groups.findIndex((g) => g.key === selectedKey),
    [groups, selectedKey]
  );
  const activeGroup = activeGroupIndex >= 0 ? groups[activeGroupIndex] : null;

  function openCardPopup(key: string, el: HTMLElement | null) {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (el && typeof window !== "undefined") {
      const rect = el.getBoundingClientRect();
      const cardCx = rect.left + rect.width / 2;
      const cardCy = rect.top + rect.height / 2;
      const viewCx = window.innerWidth / 2;
      const viewCy = window.innerHeight / 2;
      const targetW = Math.min(700, window.innerWidth - 32);
      const startScale = Math.max(0.32, Math.min(0.65, rect.width / targetW));
      setFlipOrigin({
        dx: Math.round(cardCx - viewCx),
        dy: Math.round(cardCy - viewCy),
        scale: Number(startScale.toFixed(2)),
      });
    } else {
      setFlipOrigin({ dx: 0, dy: 0, scale: 0.42 });
    }
    setPopupPhase("entering");
    setSelectedKey(key);
  }

  function closeCardPopup() {
    if (!selectedKey || popupPhase === "exiting") return;
    setPopupPhase("exiting");
    closeTimerRef.current = window.setTimeout(() => {
      setSelectedKey(null);
      setPopupPhase("entering");
      closeTimerRef.current = null;
    }, 280);
  }

  useEffect(() => {
    if (!selectedKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCardPopup();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  async function handleCheckboxToggle(t: OnboardingTask) {
    if (busyTaskId) return;
    if (!isOpenTask(t)) return;
    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
    if (!canCompleteTask(t, currentPersona) || blocked || t.lockReason) return;

    // ถ้างานต้องแนบข้อมูลเพิ่ม (เช่น อีเมลบริษัท / บันทึกผล) ให้เปิดหน้ากรอกสั้นๆ
    if (t.evidenceType && t.evidenceType !== "none") {
      onCompleteTask(t);
      return;
    }

    setBusyTaskId(t.id);
    try {
      await onQuickCompleteTask(t);
    } finally {
      setBusyTaskId(null);
    }
  }

  const ackable = (activeGroup?.visibleTasks ?? []).filter(
    (t) => needsAck(t) && canCompleteTask(t, currentPersona)
  );

  function renderTaskRow(t: OnboardingTask, idx: number, showHireName: boolean) {
    const isDone = t.status === "done" || t.status === "skipped";
    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
    const canAct = canCompleteTask(t, currentPersona);
    const waitAck = needsAck(t);
    const canTick = isOpenTask(t) && canAct && !waitAck && !blocked && !t.lockReason;
    const needsExtraInfo = Boolean(t.evidenceType && t.evidenceType !== "none");
    const isBusy = busyTaskId === t.id;

    const lockTooltip = !isOpenTask(t)
      ? t.status === "skipped"
        ? "ข้ามงานนี้แล้ว"
        : "ปิดงานเรียบร้อยแล้ว"
      : !canAct
      ? "งานนี้รับผิดชอบโดยฝ่ายอื่น"
      : waitAck
      ? "กดรับทราบงานก่อน จึงจะปิดงานได้"
      : blocked
      ? `ต้องทำ "${t.waitingFor!.join(", ")}" ให้เสร็จก่อน`
      : t.lockReason
      ? t.lockReason
      : needsExtraInfo
      ? "คลิกเพื่อกรอกข้อมูลยืนยันและติ๊กปิดงาน"
      : "คลิกเพื่อติ๊กปิดงานทันที";

    return (
      <React.Fragment key={t.id}>
        {idx > 0 && <Divider />}
        <Stack
          direction="row"
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
          gap={1.5}
          sx={{
            px: { xs: 2, sm: 2.75 },
            py: 1.75,
            transition: "background-color 160ms ease",
            bgcolor: isDone
              ? isDark
                ? "rgba(52, 211, 153, 0.04)"
                : "rgba(16, 185, 129, 0.035)"
              : "transparent",
            "&:hover": {
              bgcolor: isDark
                ? "rgba(255,255,255,0.03)"
                : "rgba(13,37,69,0.025)",
            },
          }}
        >
          {/* Left: Tactile Checkbox + Task Info */}
          <Stack
            direction="row"
            spacing={1.25}
            alignItems="flex-start"
            sx={{ flex: 1, minWidth: 230 }}
          >
            <Tooltip title={lockTooltip} placement="top" arrow>
              <Box sx={{ mt: -0.25, flexShrink: 0 }}>
                {isBusy ? (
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
                        {!canTick && (blocked || t.lockReason) && (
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
                          background:
                            "linear-gradient(135deg, #10B981 0%, #34D399 100%)",
                          boxShadow: "0 4px 12px -2px rgba(16, 185, 129, 0.55)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#062016",
                        }}
                      >
                        <Check size={14} strokeWidth={3} />
                      </Box>
                    }
                    sx={{ p: 0.75 }}
                  />
                )}
              </Box>
            </Tooltip>

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75}>
                <Typography
                  onClick={() => {
                    if (canTick) handleCheckboxToggle(t);
                  }}
                  sx={{
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: canTick ? "pointer" : "default",
                    textDecoration: isDone ? "line-through" : "none",
                    color: isDone ? "text.secondary" : "text.primary",
                  }}
                >
                  {t.title}
                </Typography>
                <Chip
                  size="small"
                  label={taskOwnerLabel(t)}
                  sx={{ height: 21, fontSize: 10.5 }}
                />
                {t.blocksDay1 && (
                  <Chip
                    size="small"
                    label="สำคัญวันแรก"
                    sx={{
                      height: 21,
                      fontSize: 10.5,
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
                        ? "rgba(56,189,248,0.14)"
                        : "rgba(14,116,144,0.08)",
                      color: isDark ? "#7DD3FC" : "#0E7490",
                    }}
                  />
                )}
              </Stack>

              <Typography sx={{ mt: 0.4, fontSize: 12, color: "text.secondary" }}>
                {showHireName && t.newHire ? `พนักงาน: ${t.newHire} · ` : ""}
                กำหนดส่ง {formatThaiDate(t.dueDate)}
                {t.daysOverdue > 0 && ` · เกิน ${t.daysOverdue} วัน`}
                {blocked && ` · รอ: ${t.waitingFor!.join(", ")}`}
                {t.lockReason && ` · ${t.lockReason}`}
              </Typography>
              <TaskAckNote task={t} />
              <TaskIssueNote task={t} />
              <TaskDoneNote task={t} />
            </Box>
          </Stack>

          {/* Right: Compact Secondary Actions (Review / Report Issue) */}
          {isOpenTask(t) && (
            <Stack direction="row" spacing={0.75} alignItems="center" flexShrink={0}>
              {waitAck && canAct && (
                <Button
                  size="small"
                  variant="contained"
                  disabled={acking}
                  onClick={() => acknowledge([t])}
                  sx={{ height: 30, px: 1.5, fontSize: 11.5 }}
                >
                  รับทราบงาน
                </Button>
              )}
              {isReviewTask(t) && canAct && t.newHireId && (
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => {
                    setSelectedKey(null);
                    onOpenHireDetail(t.newHireId!);
                  }}
                  sx={{ height: 30, px: 1.5, fontSize: 11.5 }}
                >
                  เปิดหน้าประเมิน
                </Button>
              )}
              {(currentPersona.isHr || (canAct && !isReviewTask(t))) && (
                <Tooltip title="แจ้งปัญหา / ใส่หมายเหตุ" arrow>
                  <Button
                    size="small"
                    variant="text"
                    color="inherit"
                    startIcon={<AlertTriangle size={13} />}
                    onClick={() => onReportIssue(t)}
                    sx={{
                      height: 30,
                      px: 1.1,
                      fontSize: 11.5,
                      color: "text.secondary",
                      "&:hover": {
                        color: "#E5484D",
                        bgcolor: "rgba(229,72,77,0.08)",
                      },
                    }}
                  >
                    แจ้งปัญหา
                  </Button>
                </Tooltip>
              )}
            </Stack>
          )}
        </Stack>
      </React.Fragment>
    );
  }

  return (
    <Stack spacing={2.25}>
      {groups.length === 0 ? (
        <Paper variant="outlined" sx={{ borderRadius: "20px", py: 6, textAlign: "center" }}>
          <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
            ไม่มีงานในหมวดนี้
          </Typography>
        </Paper>
      ) : (
        <>
          {/* 4-Column Employee Profile Cards Grid */}
          <Grid container spacing={2} sx={{ perspective: "1200px" }}>
            {groups.map((g, idx) => {
              const isFlippedOpen =
                activeGroup?.key === g.key && popupPhase !== "exiting";
              const allDone = g.openCount === 0 && g.totalCount > 0;
              return (
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={g.key}>
                  <Paper
                    variant="outlined"
                    onClick={(e) => openCardPopup(g.key, e.currentTarget)}
                    sx={{
                      p: 2.5,
                      height: "100%",
                      borderRadius: "24px",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                      position: "relative",
                      transform: isFlippedOpen ? "scale(0.96)" : "scale(1)",
                      opacity: isFlippedOpen ? 0.14 : 1,
                      transition:
                        "transform 200ms cubic-bezier(0.22,1,0.36,1), opacity 160ms ease, border-color 200ms ease, box-shadow 200ms ease",
                      "&:hover": isFlippedOpen
                        ? undefined
                        : {
                            transform: "translateY(-4px)",
                            borderColor: "rgba(212, 175, 55, 0.58)",
                            boxShadow: isDark
                              ? "0 18px 36px -12px rgba(212, 175, 55, 0.26)"
                              : "0 18px 36px -12px rgba(13, 37, 69, 0.18)",
                          },
                    }}
                  >
                    {/* Top-right open task badge */}
                    <Box sx={{ position: "absolute", top: 14, right: 14 }}>
                      <Chip
                        size="small"
                        className="tabular-nums"
                        label={
                          allDone
                            ? "ครบแล้ว ✓"
                            : g.overdueCount > 0
                            ? `ค้าง ${g.openCount} · เกิน ${g.overdueCount}`
                            : `ค้าง ${g.openCount} งาน`
                        }
                        sx={{
                          height: 22,
                          fontSize: 10.5,
                          fontWeight: 700,
                          ...(allDone
                            ? {
                                background:
                                  "linear-gradient(90deg, #E6C567, #C89B3C)",
                                color: "#08182E",
                              }
                            : g.overdueCount > 0
                            ? {
                                bgcolor: "rgba(244, 63, 94, 0.14)",
                                color: isDark ? "#FDA4AF" : "#BE123C",
                              }
                            : {
                                bgcolor: isDark
                                  ? "rgba(212,175,55,0.18)"
                                  : "rgba(13,37,69,0.08)",
                                color: isDark ? "#F0D588" : "#0D2545",
                              }),
                        }}
                      />
                    </Box>

                    {/* Large Circular Avatar */}
                    <Box
                      sx={{
                        mt: 2.5,
                        mb: 1.75,
                        width: 86,
                        height: 86,
                        borderRadius: "50%",
                        p: "3px",
                        background: allDone
                          ? "linear-gradient(135deg, #F5DF99, #C89B3C)"
                          : isDark
                          ? "linear-gradient(135deg, rgba(212,175,55,0.5), rgba(255,255,255,0.14))"
                          : "linear-gradient(135deg, rgba(13,37,69,0.22), rgba(212,175,55,0.45))",
                        boxShadow: isDark
                          ? "0 12px 28px -8px rgba(0,0,0,0.65)"
                          : "0 12px 26px -10px rgba(13,37,69,0.24)",
                      }}
                    >
                      <Box
                        sx={{
                          width: "100%",
                          height: "100%",
                          borderRadius: "50%",
                          background: AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length],
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 26,
                          fontWeight: 800,
                          letterSpacing: "-0.03em",
                          color: "#FFFFFF",
                          border: "2px solid",
                          borderColor: isDark ? "#0D1726" : "rgba(255,255,255,0.92)",
                        }}
                      >
                        {getInitials(g.name)}
                      </Box>
                    </Box>

                    {/* Employee Name & Meta */}
                    <Typography
                      noWrap
                      sx={{
                        width: "100%",
                        fontSize: 16,
                        fontWeight: 700,
                        color: isDark ? "#FFFFFF" : "#0D2545",
                      }}
                    >
                      {g.name}
                    </Typography>
                    <Typography
                      noWrap
                      sx={{
                        mt: 0.35,
                        width: "100%",
                        fontSize: 12,
                        color: "text.secondary",
                      }}
                    >
                      {g.position ||
                        (g.startDate
                          ? `เริ่มงาน ${formatThaiDate(g.startDate)}`
                          : "พนักงานใหม่")}
                    </Typography>

                    {/* Subtle Flip Hint */}
                    <Stack
                      direction="row"
                      spacing={0.5}
                      alignItems="center"
                      sx={{
                        mt: 1.25,
                        px: 1.1,
                        py: 0.3,
                        borderRadius: 9999,
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.05)"
                          : "rgba(13,37,69,0.045)",
                        color: "text.secondary",
                      }}
                    >
                      <ClipboardCheck size={12} />
                      <Typography sx={{ fontSize: 10.5, fontWeight: 600 }}>
                        คลิกเพื่อพลิกดูเช็กลิสต์
                      </Typography>
                    </Stack>

                    {/* Bottom Progress Bar */}
                    <Box sx={{ mt: "auto", pt: 2, width: "100%" }}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        sx={{ mb: 0.65 }}
                      >
                        <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                          เสร็จ {g.doneCount}/{g.totalCount} งาน
                        </Typography>
                        <Typography
                          className="tabular-nums"
                          sx={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: isDark ? "#F0D588" : "#0D2545",
                          }}
                        >
                          {g.pct}%
                        </Typography>
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={g.pct}
                        sx={{
                          height: 8,
                          borderRadius: 99,
                          bgcolor: isDark
                            ? "rgba(255,255,255,0.1)"
                            : "rgba(13,37,69,0.09)",
                          "& .MuiLinearProgress-bar": {
                            borderRadius: 99,
                            background: isDark
                              ? "linear-gradient(90deg, #C89B3C, #F5DF99)"
                              : "linear-gradient(90deg, #0D2545, #C89B3C)",
                          },
                        }}
                      />
                    </Box>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>

          {/* True Two-Sided 3D Flipping Profile Card -> Crisp Flat Checkbox Checklist Popup (Mounted in Portal on document.body!) */}
          {activeGroup && (
            <Portal>
              <Box
                className={
                  popupPhase === "exiting"
                    ? "card-flip-backdrop-exit"
                    : "card-flip-backdrop-enter"
                }
                onClick={closeCardPopup}
                sx={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 1250,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  p: { xs: 1.5, sm: 3 },
                  perspective: "1800px",
                  bgcolor: isDark
                    ? "rgba(3, 8, 18, 0.68)"
                    : "rgba(8, 22, 42, 0.38)",
                  backdropFilter: "blur(6px)",
                  WebkitBackdropFilter: "blur(6px)",
                }}
              >
                {/* 3D Two-Sided Container (flattens to crisp 2D when settled in "open" phase!) */}
                <Box
                  key={activeGroup.key}
                  onClick={(e) => e.stopPropagation()}
                  onAnimationEnd={(e) => {
                    if (
                      e.currentTarget === e.target &&
                      popupPhase === "entering"
                    ) {
                      setPopupPhase("open");
                    }
                  }}
                  className={
                    popupPhase === "entering"
                      ? "card-flip-3d-enter"
                      : popupPhase === "exiting"
                      ? "card-flip-3d-exit"
                      : undefined
                  }
                  style={
                    {
                      "--flip-dx": `${flipOrigin.dx}px`,
                      "--flip-dy": `${flipOrigin.dy}px`,
                      "--flip-scale": String(flipOrigin.scale),
                    } as React.CSSProperties
                  }
                  sx={{
                    position: "relative",
                    width: "100%",
                    maxWidth: 700,
                    transformStyle:
                      popupPhase === "open" ? "flat" : "preserve-3d",
                  }}
                >
                  {/* FRONT FACE (0deg): Profile Card visible during 3D flip only */}
                  {popupPhase !== "open" && (
                    <Box
                      sx={{
                        position: "absolute",
                        inset: 0,
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                        transform: "rotateY(0deg) translateZ(2px)",
                        pointerEvents: "none",
                      }}
                    >
                      <Paper
                        sx={{
                          width: "100%",
                          height: "100%",
                          borderRadius: "28px",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          textAlign: "center",
                          p: 4,
                          bgcolor: isDark
                            ? "rgba(13, 25, 45, 0.98)"
                            : "rgba(255, 255, 255, 0.98)",
                          border: isDark
                            ? "1.5px solid rgba(212, 175, 55, 0.45)"
                            : "1.5px solid rgba(212, 175, 55, 0.55)",
                          boxShadow: isDark
                            ? "0 34px 84px -16px rgba(0, 0, 0, 0.85)"
                            : "0 34px 80px -18px rgba(13, 37, 69, 0.35)",
                        }}
                      >
                        <Box
                          sx={{
                            width: 112,
                            height: 112,
                            borderRadius: "50%",
                            p: "4px",
                            background: "linear-gradient(135deg, #F5DF99, #C89B3C)",
                            boxShadow: "0 16px 36px -8px rgba(13,37,69,0.35)",
                          }}
                        >
                          <Box
                            sx={{
                              width: "100%",
                              height: "100%",
                              borderRadius: "50%",
                              background:
                                AVATAR_GRADIENTS[
                                  Math.max(0, activeGroupIndex) %
                                    AVATAR_GRADIENTS.length
                                ],
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 36,
                              fontWeight: 800,
                              color: "#FFF",
                            }}
                          >
                            {getInitials(activeGroup.name)}
                          </Box>
                        </Box>
                        <Typography
                          sx={{
                            mt: 2.25,
                            fontSize: 24,
                            fontWeight: 800,
                            color: isDark ? "#FFF" : "#0D2545",
                          }}
                        >
                          {activeGroup.name}
                        </Typography>
                        <Typography sx={{ mt: 0.5, fontSize: 14, color: "text.secondary" }}>
                          {activeGroup.position || "พนักงานใหม่"}
                        </Typography>
                        <Box sx={{ mt: 3, width: "70%", maxWidth: 320 }}>
                          <LinearProgress
                            variant="determinate"
                            value={activeGroup.pct}
                            sx={{
                              height: 10,
                              borderRadius: 99,
                              bgcolor: isDark
                                ? "rgba(255,255,255,0.12)"
                                : "rgba(13,37,69,0.1)",
                              "& .MuiLinearProgress-bar": {
                                borderRadius: 99,
                                background:
                                  "linear-gradient(90deg, #0D2545, #C89B3C, #F5DF99)",
                              },
                            }}
                          />
                        </Box>
                      </Paper>
                    </Box>
                  )}

                  {/* BACK FACE (180deg while animating -> flat 0deg when settled!): Expanded Checkbox Checklist Popup */}
                  <Box
                    sx={{
                      width: "100%",
                      backfaceVisibility:
                        popupPhase === "open" ? "visible" : "hidden",
                      WebkitBackfaceVisibility:
                        popupPhase === "open" ? "visible" : "hidden",
                      transform:
                        popupPhase === "open"
                          ? "none"
                          : "rotateY(180deg) translateZ(2px)",
                    }}
                  >
                    <Paper
                      sx={{
                        width: "100%",
                        maxHeight: "min(84vh, 720px)",
                        display: "flex",
                        flexDirection: "column",
                        borderRadius: "28px",
                        overflow: "hidden",
                        bgcolor: isDark
                          ? "rgba(11, 21, 38, 0.97)"
                          : "rgba(255, 255, 255, 0.96)",
                        border: isDark
                          ? "1px solid rgba(212, 175, 55, 0.36)"
                          : "1px solid rgba(255, 255, 255, 0.92)",
                        boxShadow: isDark
                          ? "0 34px 84px -16px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(212,175,55,0.18)"
                          : "0 34px 80px -18px rgba(13, 37, 69, 0.38), 0 0 0 1px rgba(13,37,69,0.08)",
                      }}
                    >
                {/* Popup Header (Flipped Back of Profile Card) */}
                <Box
                  sx={{
                    px: { xs: 2.25, sm: 3 },
                    py: 2.25,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    background: isDark
                      ? "linear-gradient(135deg, rgba(16,45,84,0.68) 0%, rgba(11,21,38,0.92) 100%)"
                      : "linear-gradient(135deg, rgba(13,37,69,0.05) 0%, rgba(212,175,55,0.07) 100%)",
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1.5}
                  >
                    <Stack direction="row" spacing={1.75} alignItems="center" sx={{ minWidth: 0 }}>
                      <Box
                        sx={{
                          width: 52,
                          height: 52,
                          flexShrink: 0,
                          borderRadius: "50%",
                          p: "2.5px",
                          background: "linear-gradient(135deg, #F0D588, #C89B3C)",
                        }}
                      >
                        <Box
                          sx={{
                            width: "100%",
                            height: "100%",
                            borderRadius: "50%",
                            background:
                              AVATAR_GRADIENTS[
                                Math.max(0, activeGroupIndex) %
                                  AVATAR_GRADIENTS.length
                              ],
                            color: "#FFF",
                            fontSize: 17,
                            fontWeight: 800,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {getInitials(activeGroup.name)}
                        </Box>
                      </Box>

                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                          <Typography
                            noWrap
                            sx={{
                              fontSize: 18,
                              fontWeight: 700,
                              color: isDark ? "#FFF" : "#0D2545",
                            }}
                          >
                            {activeGroup.name}
                          </Typography>
                          <Chip
                            size="small"
                            className="tabular-nums"
                            label={
                              activeGroup.openCount === 0
                                ? "ครบแล้ว ✓"
                                : `ค้าง ${activeGroup.openCount} งาน`
                            }
                            sx={{
                              height: 22,
                              fontSize: 11,
                              fontWeight: 700,
                              bgcolor:
                                activeGroup.openCount === 0
                                  ? "#10B981"
                                  : "#0D2545",
                              color:
                                activeGroup.openCount === 0
                                  ? "#062016"
                                  : "#F5DF99",
                            }}
                          />
                        </Stack>
                        <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
                          {activeGroup.position || "พนักงานใหม่"}
                          {activeGroup.startDate
                            ? ` · เริ่มงาน ${formatThaiDate(activeGroup.startDate)}`
                            : ""}
                        </Typography>
                      </Box>
                    </Stack>

                    <IconButton
                      size="small"
                      onClick={closeCardPopup}
                      aria-label="ปิดหน้าต่างเช็กลิสต์"
                      sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.06)"
                          : "rgba(255,255,255,0.8)",
                      }}
                    >
                      <X size={17} />
                    </IconButton>
                  </Stack>

                  {/* Live Progress Bar inside Flipped Card */}
                  <Box sx={{ mt: 2 }}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ mb: 0.6 }}
                    >
                      <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                        ความคืบหน้าเช็กลิสต์ · เสร็จแล้ว {activeGroup.doneCount}/
                        {activeGroup.totalCount} งาน
                      </Typography>
                      <Typography
                        className="tabular-nums"
                        sx={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: isDark ? "#F0D588" : "#0D2545",
                        }}
                      >
                        {activeGroup.pct}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={activeGroup.pct}
                      sx={{
                        height: 7,
                        borderRadius: 99,
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.12)"
                          : "rgba(13,37,69,0.1)",
                        "& .MuiLinearProgress-bar": {
                          borderRadius: 99,
                          background:
                            activeGroup.pct === 100
                              ? "linear-gradient(90deg, #10B981, #34D399)"
                              : isDark
                              ? "linear-gradient(90deg, #C89B3C, #F5DF99)"
                              : "linear-gradient(90deg, #0D2545, #C89B3C)",
                        },
                      }}
                    />
                  </Box>
                </Box>

                {/* Scrollable Checkbox Checklist Body */}
                <Box sx={{ flex: 1, overflowY: "auto" }}>
                  {(activeGroup.allTasks.length > 0
                    ? activeGroup.allTasks
                    : activeGroup.visibleTasks
                  ).length === 0 ? (
                    <Stack
                      alignItems="center"
                      spacing={1}
                      sx={{ py: 6, px: 3, textAlign: "center" }}
                    >
                      <CheckCircle2 size={32} color="#10B981" />
                      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                        ไม่มีงานค้างสำหรับน้องคนนี้แล้ว
                      </Typography>
                    </Stack>
                  ) : (
                    activeGroup.allTasks.map((t, idx) =>
                      renderTaskRow(t, idx, false)
                    )
                  )}
                </Box>

                {/* Popup Footer */}
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1.5}
                  sx={{
                    px: { xs: 2.25, sm: 3 },
                    py: 1.5,
                    borderTop: "1px solid",
                    borderColor: "divider",
                    bgcolor: isDark
                      ? "rgba(255,255,255,0.025)"
                      : "rgba(13,37,69,0.025)",
                  }}
                >
                  <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                    กดรับทราบก่อน แล้วติ๊กช่องหน้างานเมื่อทำเสร็จ
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    {ackable.length > 1 && (
                      <Button size="small" variant="contained" disabled={acking} onClick={() => acknowledge(ackable)}>
                        รับทราบทั้งหมด ({ackable.length})
                      </Button>
                    )}
                    {canOpenHireDetail && activeGroup.hireId && (
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<ArrowUpRight size={14} />}
                        onClick={() => {
                          const id = activeGroup.hireId!;
                          setSelectedKey(null);
                          onOpenHireDetail(id);
                        }}
                      >
                        ดูแผน 119 วันเต็ม
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="contained"
                      onClick={closeCardPopup}
                    >
                      เสร็จสิ้น
                    </Button>
                  </Stack>
                </Stack>
                    </Paper>
                  </Box>
                </Box>
              </Box>
            </Portal>
          )}
        </>
      )}
    </Stack>
  );
}
