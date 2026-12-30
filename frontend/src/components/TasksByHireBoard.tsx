"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  Grid,
  Grow,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  X,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import { TaskDoneNote } from "@/components/TaskDoneNote";
import { TaskIssueNote } from "@/components/TaskIssueNote";
import {
  canCompleteTask,
  isOpenTask,
  isReviewTask,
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
  onOpenHireDetail,
}: TasksByHireBoardProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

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

  function openCardPopup(key: string, _el?: HTMLElement | null) {
    setSelectedKey(key);
  }

  function closeCardPopup() {
    setSelectedKey(null);
  }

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

  function renderTaskRow(t: OnboardingTask, idx: number, showHireName: boolean) {
    const isDone = t.status === "done" || t.status === "skipped";
    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
    const canAct = canCompleteTask(t, currentPersona);
    const canTick = isOpenTask(t) && canAct && !blocked && !t.lockReason;
    const needsExtraInfo = Boolean(t.evidenceType && t.evidenceType !== "none");
    const isBusy = busyTaskId === t.id;

    const lockTooltip = !isOpenTask(t)
      ? t.status === "skipped"
        ? "ข้ามงานนี้แล้ว"
        : "ปิดงานเรียบร้อยแล้ว"
      : !canAct
      ? "งานนี้รับผิดชอบโดยฝ่ายอื่น"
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
          transition: "background-color 160ms ease, border-color 160ms ease",
          bgcolor: isDone
            ? isDark
              ? "rgba(52, 211, 153, 0.05)"
              : "rgba(16, 185, 129, 0.04)"
            : isDark
            ? "rgba(255, 255, 255, 0.03)"
            : "rgba(255, 255, 255, 0.92)",
          borderColor: isDark
            ? "rgba(255, 255, 255, 0.09)"
            : "rgba(13, 37, 69, 0.09)",
          "&:hover": {
            borderColor: isDark
              ? "rgba(212, 175, 55, 0.3)"
              : "rgba(13, 37, 69, 0.18)",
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
              <TaskIssueNote task={t} />
              <TaskDoneNote task={t} />
            </Box>
          </Stack>

          {/* Right: Compact Secondary Actions (Review / Report Issue) */}
          {isOpenTask(t) && (
            <Stack direction="row" spacing={0.75} alignItems="center" flexShrink={0}>
              {isReviewTask(t) && canAct && t.newHireId && (
                <Button
                  size="small"
                  variant="contained"
                  color="secondary"
                  startIcon={<Award size={14} />}
                  onClick={() => {
                    setSelectedKey(null);
                    onOpenHireDetail(t.newHireId!);
                  }}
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
      </Paper>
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
          <Grid container spacing={2}>
            {groups.map((g, idx) => {
              const allDone = g.openCount === 0 && g.totalCount > 0;
              return (
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={g.key}>
                  <Paper
                    variant="outlined"
                    onClick={() => {
                      if (g.hireId) {
                        onOpenHireDetail(g.hireId);
                      } else {
                        openCardPopup(g.key);
                      }
                    }}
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
                      transition:
                        "transform 200ms cubic-bezier(0.22,1,0.36,1), opacity 160ms ease, border-color 200ms ease, box-shadow 200ms ease",
                      "&:hover": {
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

          {/* Centered Frosted Glass Popup (เหมือน NewHireDetailModal ไม่มีอนิเมชันพลิกการ์ด) */}
          <Dialog
            open={Boolean(activeGroup)}
            onClose={closeCardPopup}
            fullWidth
            maxWidth="md"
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
                  maxWidth: 840,
                  maxHeight: "min(84vh, 750px)",
                  borderRadius: "28px",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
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
            {activeGroup && (
              <>
                {/* Popup Header (สไตล์กระจกใสเข้ากับ NewHireDetailModal) */}
                <Box
                  sx={{
                    px: { xs: 2.25, sm: 3.25 },
                    py: 2.25,
                    borderBottom: "1px solid",
                    borderColor: isDark
                      ? "rgba(255, 255, 255, 0.09)"
                      : "rgba(13, 37, 69, 0.08)",
                    bgcolor: isDark
                      ? "rgba(12, 24, 44, 0.55)"
                      : "rgba(255, 255, 255, 0.45)",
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
                          width: 48,
                          height: 48,
                          flexShrink: 0,
                          borderRadius: "50%",
                          p: "2px",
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
                            fontSize: 16,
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
                              fontSize: { xs: 18, sm: 20 },
                              fontWeight: 700,
                              letterSpacing: "-0.02em",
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
                                  ? "rgba(16, 185, 129, 0.16)"
                                  : isDark
                                  ? "rgba(212, 175, 55, 0.18)"
                                  : "rgba(13, 37, 69, 0.08)",
                              color:
                                activeGroup.openCount === 0
                                  ? isDark
                                    ? "#34D399"
                                    : "#047857"
                                  : isDark
                                  ? "#F0D588"
                                  : "#0D2545",
                            }}
                          />
                        </Stack>
                        <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
                          {activeGroup.position || "พนักงานใหม่"}
                          {activeGroup.orgUnit ? ` · ${activeGroup.orgUnit}` : ""}
                          {activeGroup.startDate
                            ? ` · เริ่มงาน ${formatThaiDate(activeGroup.startDate)}`
                            : ""}
                        </Typography>
                      </Box>
                    </Stack>

                    <IconButton
                      onClick={closeCardPopup}
                      aria-label="ปิดหน้าต่างเช็กลิสต์"
                      sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        bgcolor: isDark
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(255,255,255,0.7)",
                      }}
                    >
                      <X size={18} />
                    </IconButton>
                  </Stack>
                </Box>

                {/* Scrollable Checkbox Checklist Body */}
                <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2.25, sm: 3.25 } }}>
                  {/* Section Title & Progress */}
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1}
                    sx={{ mb: 1.25 }}
                  >
                    <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
                      {currentPersona.isHr
                        ? `งานทั้งหมด (${activeGroup.doneCount}/${activeGroup.totalCount})`
                        : `งานของฉัน (${activeGroup.doneCount}/${activeGroup.totalCount})`}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      {!currentPersona.isHr && (
                        <Chip
                          size="small"
                          label={`เฉพาะหน้าที่ ${currentPersona.roleLabel}`}
                          sx={{ height: 22, fontSize: 11 }}
                        />
                      )}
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
                  </Stack>

                  <LinearProgress
                    variant="determinate"
                    value={activeGroup.pct}
                    sx={{
                      mb: 2,
                      height: 6,
                      borderRadius: 99,
                      bgcolor: isDark
                        ? "rgba(255,255,255,0.09)"
                        : "rgba(13,37,69,0.08)",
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

                  {(activeGroup.allTasks.length > 0
                    ? activeGroup.allTasks
                    : activeGroup.visibleTasks
                  ).length === 0 ? (
                    <Paper
                      variant="outlined"
                      sx={{ p: 4, borderRadius: "20px", textAlign: "center" }}
                    >
                      <CheckCircle2 size={32} color="#10B981" />
                      <Typography sx={{ mt: 1, fontSize: 14, fontWeight: 600 }}>
                        ไม่มีงานค้างสำหรับน้องคนนี้แล้ว
                      </Typography>
                    </Paper>
                  ) : (
                    <Stack spacing={1.25}>
                      {activeGroup.allTasks.map((t, idx) =>
                        renderTaskRow(t, idx, false)
                      )}
                    </Stack>
                  )}
                </Box>

                {/* Popup Footer */}
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1.5}
                  sx={{
                    px: { xs: 2.25, sm: 3.25 },
                    py: 1.75,
                    borderTop: "1px solid",
                    borderColor: isDark
                      ? "rgba(255, 255, 255, 0.09)"
                      : "rgba(13, 37, 69, 0.08)",
                    bgcolor: isDark
                      ? "rgba(12, 24, 44, 0.55)"
                      : "rgba(255, 255, 255, 0.45)",
                  }}
                >
                  <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                    ติ๊กช่องสี่เหลี่ยมหน้างานเพื่อทำเสร็จได้เลย
                  </Typography>
                  <Stack direction="row" spacing={1}>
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
              </>
            )}
          </Dialog>
        </>
      )}
    </Stack>
  );
}
