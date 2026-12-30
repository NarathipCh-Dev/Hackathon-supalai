"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Link2,
  List,
  X,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import { TaskAckNote } from "@/components/TaskAckNote";
import { TaskDoneNote } from "@/components/TaskDoneNote";
import { TaskIssueNote } from "@/components/TaskIssueNote";
import {
  canCompleteTask,
  canCreateLink,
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
  onGenerateActionLink: (task: OnboardingTask) => void;
  onCompleteTask: (task: OnboardingTask) => void;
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
}

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #745127 0%, #B07B3B 55%, #C89B3C 100%)",
  "linear-gradient(135deg, #956832 0%, #604320 60%, #E6C567 100%)",
  "linear-gradient(135deg, #C89B3C 0%, #9A7422 52%, #604320 100%)",
  "linear-gradient(135deg, #B07B3B 0%, #674822 60%, #D4AF37 100%)",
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
  onGenerateActionLink,
  onCompleteTask,
  onAcknowledge,
  onOpenHireDetail,
}: TasksByHireBoardProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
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
      });
    }

    // Sort: employees with open tasks first, then by start date / name
    return list.sort((a, b) => {
      if (a.openCount === 0 && b.openCount > 0) return 1;
      if (b.openCount === 0 && a.openCount > 0) return -1;
      if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
      return a.name.localeCompare(b.name, "th");
    });
  }, [rawTasks, displayedTasks, hireMap]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.key === selectedKey) ?? null,
    [groups, selectedKey]
  );

  const ackable = (activeGroup?.visibleTasks ?? []).filter(
    (t) => needsAck(t) && canCompleteTask(t, currentPersona)
  );

  function renderTaskRow(t: OnboardingTask, idx: number, showHireName: boolean) {
    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
    return (
      <React.Fragment key={t.id}>
        {idx > 0 && <Divider />}
        <Stack
          direction="row"
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
          gap={2}
          sx={{ px: 3, py: 2 }}
        >
          <Box sx={{ flex: 1, minWidth: 240 }}>
            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
              {t.status === "done" ? (
                <CheckCircle2 size={16} color="#C89B3C" />
              ) : (
                <Clock size={16} color="#B1A79B" />
              )}
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 600,
                  textDecoration: t.status === "done" ? "line-through" : "none",
                  color: t.status === "done" ? "text.secondary" : "text.primary",
                }}
              >
                {t.title}
              </Typography>
              <Chip
                size="small"
                label={taskOwnerLabel(t)}
                sx={{ height: 22, fontSize: 10.5 }}
              />
              {t.blocksDay1 && (
                <Chip
                  size="small"
                  label="สำคัญวันแรก"
                  sx={{
                    height: 22,
                    fontSize: 10.5,
                    bgcolor: isDark
                      ? "rgba(212,175,55,0.2)"
                      : "rgba(96, 67, 32,0.08)",
                    color: isDark ? "#F0D588" : "#604320",
                  }}
                />
              )}
            </Stack>
            <Typography sx={{ mt: 0.5, pl: 3, fontSize: 12, color: "text.secondary" }}>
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

          {isOpenTask(t) && (
            <Stack direction="row" spacing={1}>
              {canCreateLink(t, currentPersona) && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Link2 size={14} />}
                  onClick={() => onGenerateActionLink(t)}
                >
                  {linkButtonLabel(t, currentPersona)}
                </Button>
              )}
              {isReviewTask(t) && canCompleteTask(t, currentPersona) && (
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => t.newHireId && onOpenHireDetail(t.newHireId)}
                >
                  เปิดหน้าประเมิน
                </Button>
              )}
              {needsAck(t) && canCompleteTask(t, currentPersona) && (
                <Button size="small" variant="contained" disabled={acking} onClick={() => acknowledge([t])}>
                  รับทราบงาน
                </Button>
              )}
              {canCompleteTask(t, currentPersona) && !t.lockReason && !needsAck(t) ? (
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => onCompleteTask(t)}
                >
                  ปิดงาน / แจ้งปัญหา
                </Button>
              ) : (
                (currentPersona.isHr ||
                  (canCompleteTask(t, currentPersona) && !isReviewTask(t))) && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onCompleteTask(t)}
                  >
                    แจ้งปัญหา
                  </Button>
                )
              )}
            </Stack>
          )}
        </Stack>
      </React.Fragment>
    );
  }

  return (
    <Stack spacing={2.25}>
      {/* Compact View Mode Toggle Bar */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={1}
      >
        <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
          {viewMode === "cards"
            ? `แยกตามพนักงานใหม่ ${groups.length} คน · คลิกที่การ์ดของน้องเพื่อดูและปิดงาน`
            : `แสดงทั้งหมด ${displayedTasks.length} รายการ`}
        </Typography>

        <Stack direction="row" spacing={0.75}>
          <Button
            size="small"
            variant={viewMode === "cards" ? "contained" : "outlined"}
            startIcon={<LayoutGrid size={14} />}
            onClick={() => setViewMode("cards")}
            sx={{ fontSize: 12 }}
          >
            แยกตามน้อง
          </Button>
          <Button
            size="small"
            variant={viewMode === "list" ? "contained" : "outlined"}
            startIcon={<List size={14} />}
            onClick={() => setViewMode("list")}
            sx={{ fontSize: 12 }}
          >
            รายการรวม
          </Button>
        </Stack>
      </Stack>

      {viewMode === "list" ? (
        <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }}>
          {displayedTasks.length === 0 ? (
            <Typography sx={{ py: 6, textAlign: "center", fontSize: 13.5, color: "text.secondary" }}>
              ไม่มีงานค้างในหมวดนี้
            </Typography>
          ) : (
            displayedTasks.map((t, idx) => renderTaskRow(t, idx, true))
          )}
        </Paper>
      ) : groups.length === 0 ? (
        <Paper variant="outlined" sx={{ borderRadius: "20px", py: 6, textAlign: "center" }}>
          <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
            ไม่มีงานในหมวดนี้
          </Typography>
        </Paper>
      ) : (
        <>
          {/* 4-Column Employee Cards Grid (Matching User Wireframe) */}
          <Grid container spacing={2}>
            {groups.map((g, idx) => {
              const isSelected = activeGroup?.key === g.key;
              const allDone = g.openCount === 0 && g.totalCount > 0;
              return (
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={g.key}>
                  <Paper
                    variant="outlined"
                    onClick={() =>
                      setSelectedKey((prev) => (prev === g.key ? null : g.key))
                    }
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
                      borderWidth: isSelected ? 2 : 1,
                      borderColor: isSelected
                        ? isDark
                          ? "#E6C567"
                          : "#604320"
                        : undefined,
                      boxShadow: isSelected
                        ? isDark
                          ? "0 16px 36px -10px rgba(212, 175, 55, 0.3)"
                          : "0 16px 38px -12px rgba(96, 67, 32, 0.24)"
                        : undefined,
                      transition:
                        "transform 200ms cubic-bezier(0.22,1,0.36,1), border-color 200ms ease, box-shadow 200ms ease",
                      "&:hover": {
                        transform: "translateY(-3px)",
                        borderColor: isSelected
                          ? isDark
                            ? "#F0D588"
                            : "#604320"
                          : "rgba(212, 175, 55, 0.55)",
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
                                color: "#362612",
                              }
                            : g.overdueCount > 0
                            ? {
                                bgcolor: "rgba(244, 63, 94, 0.14)",
                                color: isDark ? "#FDA4AF" : "#BE123C",
                              }
                            : {
                                bgcolor: isDark
                                  ? "rgba(212,175,55,0.18)"
                                  : "rgba(96, 67, 32,0.08)",
                                color: isDark ? "#F0D588" : "#604320",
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
                          : isSelected
                          ? "linear-gradient(135deg, #E6C567, #604320)"
                          : isDark
                          ? "linear-gradient(135deg, rgba(212,175,55,0.5), rgba(255,255,255,0.14))"
                          : "linear-gradient(135deg, rgba(96, 67, 32,0.22), rgba(212,175,55,0.45))",
                        boxShadow: isDark
                          ? "0 12px 28px -8px rgba(0,0,0,0.65)"
                          : "0 12px 26px -10px rgba(96, 67, 32,0.24)",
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
                          borderColor: isDark ? "#342411" : "rgba(255,255,255,0.92)",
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
                        color: isDark ? "#FFFFFF" : "#604320",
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
                      {g.position || (g.startDate ? `เริ่มงาน ${formatThaiDate(g.startDate)}` : "พนักงานใหม่")}
                    </Typography>

                    {/* Bottom Progress Bar (Matching Sketch) */}
                    <Box sx={{ mt: "auto", pt: 2.25, width: "100%" }}>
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
                            color: isDark ? "#F0D588" : "#604320",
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
                            : "rgba(96, 67, 32,0.09)",
                          "& .MuiLinearProgress-bar": {
                            borderRadius: 99,
                            background: isDark
                              ? "linear-gradient(90deg, #C89B3C, #F5DF99)"
                              : "linear-gradient(90deg, #604320, #C89B3C)",
                          },
                        }}
                      />
                    </Box>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>

          {/* Expanded Task List for Selected Employee */}
          {activeGroup && (
            <Paper
              key={activeGroup.key}
              variant="outlined"
              className="animate-view-enter"
              sx={{
                borderRadius: "22px",
                overflow: "hidden",
                borderColor: isDark
                  ? "rgba(212, 175, 55, 0.38)"
                  : "rgba(96, 67, 32, 0.16)",
              }}
            >
              <Stack
                direction="row"
                flexWrap="wrap"
                alignItems="center"
                justifyContent="space-between"
                gap={1.5}
                sx={{
                  px: 3,
                  py: 2,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  bgcolor: isDark
                    ? "rgba(212,175,55,0.06)"
                    : "rgba(96, 67, 32,0.03)",
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box
                    sx={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      background: AVATAR_GRADIENTS[0],
                      color: "#FFF",
                      fontSize: 14,
                      fontWeight: 800,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {getInitials(activeGroup.name)}
                  </Box>
                  <Box>
                    <Typography
                      sx={{
                        fontSize: 15.5,
                        fontWeight: 700,
                        color: isDark ? "#FFF" : "#604320",
                      }}
                    >
                      งานของ {activeGroup.name}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                      เสร็จแล้ว {activeGroup.doneCount}/{activeGroup.totalCount} งาน ({activeGroup.pct}%)
                      {activeGroup.startDate
                        ? ` · เริ่มงาน ${formatThaiDate(activeGroup.startDate)}`
                        : ""}
                    </Typography>
                  </Box>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="center">
                  {ackable.length > 1 && (
                    <Button size="small" variant="contained" disabled={acking} onClick={() => acknowledge(ackable)}>
                      รับทราบทั้งหมด ({ackable.length})
                    </Button>
                  )}
                  {activeGroup.hireId && (
                    <Button
                      size="small"
                      variant="outlined"
                      endIcon={<ArrowUpRight size={14} />}
                      onClick={() => onOpenHireDetail(activeGroup.hireId!)}
                    >
                      ดูรายละเอียดแผน 119 วัน
                    </Button>
                  )}
                  <IconButton
                    size="small"
                    onClick={() => setSelectedKey(null)}
                    aria-label="ปิดรายการงานของพนักงานคนนี้"
                    sx={{ border: "1px solid", borderColor: "divider" }}
                  >
                    <X size={16} />
                  </IconButton>
                </Stack>
              </Stack>

              {activeGroup.visibleTasks.length === 0 ? (
                <Typography
                  sx={{ py: 5, textAlign: "center", fontSize: 13.5, color: "text.secondary" }}
                >
                  ปิดงานครบทุกข้อในหมวดนี้แล้ว (ติ๊ก &ldquo;แสดงงานที่เสร็จแล้ว&rdquo; เพื่อดูงานที่ทำเสร็จ)
                </Typography>
              ) : (
                activeGroup.visibleTasks.map((t, idx) =>
                  renderTaskRow(t, idx, false)
                )
              )}
            </Paper>
          )}
        </>
      )}
    </Stack>
  );
}
