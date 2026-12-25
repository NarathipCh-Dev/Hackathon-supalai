"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  Grid,
  Grow,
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
  FileText,
  Gift,
  Sparkles,
  Link2,
  Award,
  UserCheck,
  XCircle,
  UserX,
  SkipForward,
  Check,
  RotateCcw,
  Send,
  ScanLine,
  Ban,
} from "lucide-react";
import { api, addDaysIso, formatThaiDate } from "@/lib/api";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";
import type { ConfirmHireTarget } from "@/components/ConfirmHireModal";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  EMPLOYMENT_LABELS,
  OUTCOME_LABELS,
  OWNER_TYPE_LABELS,
  REVIEW_CRITERIA_META,
  STATUS_LABELS,
  WORKMODE_LABELS,
  type NewHireDetail,
  type NewHireDocumentItem,
  type OnboardingTask,
  type PersonaRoleType,
} from "@/lib/types";

interface Props {
  hireId: string | null;
  demoUser: string;
  isHr: boolean;
  roleType: PersonaRoleType;
  currentUserId?: string | null;
  currentTeams?: string[];
  canEvaluateProbation: boolean;
  refreshKey?: number;
  onClose: () => void;
  onChanged: (toastMessage: string) => void;
  onOpenTaskComplete: (task: OnboardingTask) => void;
  onOpenSkipTask: (task: OnboardingTask) => void;
  onGenerateActionLink: (task: OnboardingTask) => void;
  onOpenConfirmModal: (hire: ConfirmHireTarget) => void;
  onOpenRejectHire: (hire: { id: string; name: string }) => void;
  onOpenWithdrawHire: (hire: { id: string; name: string }) => void;
  onOpenRejectDoc: (hireId: string, docCode: string, docName: string) => void;
  onOpenWaiveDoc: (hireId: string, docCode: string, docName: string) => void;
}

export function NewHireDetailModal({
  hireId,
  demoUser,
  isHr,
  roleType,
  currentUserId,
  currentTeams = [],
  canEvaluateProbation,
  refreshKey = 0,
  onClose,
  onChanged,
  onOpenTaskComplete,
  onOpenSkipTask,
  onGenerateActionLink,
  onOpenConfirmModal,
  onOpenRejectHire,
  onOpenWithdrawHire,
  onOpenRejectDoc,
  onOpenWaiveDoc,
}: Props) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [detail, setDetail] = useState<NewHireDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<
    "tasks" | "milestones" | "documents" | "benefits" | "probation" | "history"
  >("tasks");

  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newStartDate, setNewStartDate] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("เลื่อนตามกำหนดพร้อมเริ่มงาน");

  const [probationOpen, setProbationOpen] = useState(false);
  const [outcome, setOutcome] = useState<"pass" | "extend" | "fail">("pass");
  const [scores, setScores] = useState<Record<string, number>>({
    GOALS: 4,
    LEARNING: 4,
    TEAMWORK: 5,
    DISCIPLINE: 5,
  });
  const [extendUntil, setExtendUntil] = useState(addDaysIso(30));
  const [extensionGoals, setExtensionGoals] = useState("");
  const [failReason, setFailReason] = useState("");
  const [probationComment, setProbationComment] = useState(
    "ปรับตัวได้ดี ทำงานร่วมกับทีมได้ราบรื่น"
  );
  const [hrConfirmNote, setHrConfirmNote] = useState("HR ตรวจสอบและยืนยันผลส่งกลับ Manpower");
  const [ocrPreviewDoc, setOcrPreviewDoc] = useState<NewHireDocumentItem | null>(null);
  const [busy, setBusy] = useState(false);

  const canCompleteTask = (t: OnboardingTask) =>
    isHr ||
    Boolean(t.assigneeUserId && currentUserId && t.assigneeUserId === currentUserId) ||
    Boolean(t.team && currentTeams.includes(t.team));

  const canCreateActionLink = (t: OnboardingTask) =>
    isHr ||
    (roleType === "SUPPORT" && Boolean(t.team && currentTeams.includes(t.team)));

  const fetchDetail = useCallback(
    async (id: string, userEmail: string, showSpinner = false) => {
      if (showSpinner) setLoading(true);
      setError(null);
      try {
        const d = await api.getNewHireDetail(userEmail, id);
        setDetail(d);
        setNewStartDate(d.startDate);
        if (d.probationEndDate) {
          setExtendUntil(addDaysIso(30, d.probationEndDate));
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!hireId) {
      setDetail(null);
      return;
    }
    setRevealedId(null);
    setRescheduleOpen(false);
    setProbationOpen(false);
    fetchDetail(hireId, demoUser, !detail || detail.id !== hireId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hireId, demoUser, refreshKey, fetchDetail]);

  const pendingReview =
    detail?.probationReviews?.find((r) => r.status === "submitted") ?? null;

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
    setError(null);
    try {
      const res = await api.changeStartDate(
        demoUser,
        detail.id,
        newStartDate,
        rescheduleReason
      );
      setRescheduleOpen(false);
      await fetchDetail(detail.id, demoUser);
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

  async function handleApproveDoc(docCode: string, docName: string) {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.reviewDocument(demoUser, detail.id, docCode, "approved");
      await fetchDetail(detail.id, demoUser);
      onChanged(
        res.uploadTaskCompleted
          ? `อนุมัติ "${docName}" แล้ว · เอกสารครบทั้งหมด → ปิดงาน NH_UPLOAD_DOCS และปลดล็อก PAYROLL_SETUP อัตโนมัติ!`
          : `อนุมัติเอกสาร "${docName}" เรียบร้อย`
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
    setError(null);

    if (outcome === "extend" && (!extendUntil || !extensionGoals.trim())) {
      setError("กรณีขยายทดลองงาน กรุณาระบุวันที่ขยายและเป้าหมายที่ต้องปรับปรุง");
      return;
    }
    if (outcome === "fail" && !failReason.trim()) {
      setError("กรณีไม่ผ่านทดลองงาน กรุณาระบุเหตุผล");
      return;
    }

    setBusy(true);
    try {
      await api.submitProbationReview(demoUser, detail.id, {
        outcome,
        scores,
        comment: probationComment,
        extendUntil: outcome === "extend" ? extendUntil : undefined,
        extensionGoals: outcome === "extend" ? extensionGoals.trim() : undefined,
        failReason: outcome === "fail" ? failReason.trim() : undefined,
      });
      setProbationOpen(false);
      setSubTab("probation");
      await fetchDetail(detail.id, demoUser);
      onChanged(
        "ส่งผลประเมินทดลองงานเรียบร้อย (ขั้นตอน 1/2) — รอ HR กดยืนยันผล"
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmProbation(reviewId: string) {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      const confirmed = await api.confirmProbationReview(
        demoUser,
        reviewId,
        hrConfirmNote.trim() || "HR ยืนยันผลประเมิน"
      );
      await fetchDetail(detail.id, demoUser);
      onChanged(
        `ยืนยันผลทดลองงาน (${OUTCOME_LABELS[confirmed.outcome] ?? confirmed.outcome}) และสร้าง Outbox "${confirmed.outboxEvent}" เรียบร้อย`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pendingDocsCount =
    detail?.documents?.filter((d) =>
      ["submitted", "under_review"].includes(d.status)
    ).length ?? 0;

  return (
    <Drawer
      anchor="right"
      open={Boolean(hireId)}
      onClose={onClose}
      transitionDuration={280}
      slotProps={{
        paper: {
          sx: {
            width: "100%",
            maxWidth: 720,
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
                    color: isDark ? "#FFF" : "#0D2545",
                  }}
                >
                  {detail.name}
                </Typography>
                <Chip
                  size="small"
                  label={STATUS_LABELS[detail.status] ?? detail.status}
                  sx={{
                    bgcolor: isDark ? "#D4AF37" : "#0D2545",
                    color: isDark ? "#08182E" : "#F0D588",
                    fontSize: 11,
                  }}
                />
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
                {pendingReview && (
                  <Chip
                    size="small"
                    label="ผลโปรรอยืนยัน"
                    color="warning"
                    sx={{ fontSize: 11, fontWeight: 700 }}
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
        <IconButton
          onClick={onClose}
          aria-label="ปิดรายละเอียดพนักงาน"
          sx={{ border: "1px solid", borderColor: "divider" }}
        >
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
              {/* Summary Cards */}
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Box className="talmo-hero-card" sx={{ p: 2, height: "100%" }}>
                    <Typography sx={{ fontSize: 11, color: "#B8C7DC" }}>
                      ความพร้อมวันแรก
                    </Typography>
                    <Typography
                      className="tabular-nums"
                      sx={{ mt: 0.5, fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}
                    >
                      {detail.readiness ? `${detail.readiness.pct}%` : "0%"}
                    </Typography>
                    <Typography sx={{ mt: 0.75, fontSize: 11.5, color: "#F0D588" }}>
                      {detail.readiness
                        ? `เสร็จแล้ว ${detail.readiness.done}/${detail.readiness.total} รายการสำคัญ`
                        : "รอ HR ยืนยันสร้างแผน"}
                    </Typography>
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

              {/* Highlighted Pending Probation Review Banner (Step 2/2 for HR) */}
              {pendingReview && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: "18px",
                    borderColor: "warning.main",
                    bgcolor: isDark
                      ? "rgba(245,158,11,0.12)"
                      : "rgba(245,158,11,0.08)",
                  }}
                >
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ sm: "center" }}
                    gap={1.5}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Award size={17} color="#D97706" />
                        <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                          ผลประเมินทดลองงานรอบ {pendingReview.roundNo}:{" "}
                          {OUTCOME_LABELS[pendingReview.outcome] ?? pendingReview.outcome}
                        </Typography>
                      </Stack>
                      <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
                        ส่งโดย {pendingReview.reviewer || "หัวหน้างาน"} ·{" "}
                        {isHr
                          ? "กรุณาตรวจสอบคะแนนและกดยืนยันเพื่อส่งผลกลับ Manpower"
                          : "รอ HR ยืนยันผล (ขั้นตอน 2/2)"}
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      variant={isHr ? "contained" : "outlined"}
                      color="warning"
                      onClick={() => setSubTab("probation")}
                    >
                      {isHr ? "ตรวจสอบ & ยืนยัน" : "ดูผลที่ส่งแล้ว"}
                    </Button>
                  </Stack>
                </Paper>
              )}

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

              {/* Role-Aware Action Buttons */}
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {isHr && detail.status === "pending_confirmation" && (
                  <>
                    <Button
                      variant="contained"
                      color="primary"
                      startIcon={<UserCheck size={16} />}
                      onClick={() =>
                        onOpenConfirmModal({
                          id: detail.id,
                          name: detail.name,
                          startDate: detail.startDate,
                          position: detail.position,
                          orgUnit: detail.orgUnit,
                          managerId: detail.managerId,
                          buddyId: detail.buddyId,
                        })
                      }
                    >
                      ยืนยัน &amp; สร้างแผน 119 วัน
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      startIcon={<XCircle size={15} />}
                      onClick={() =>
                        onOpenRejectHire({ id: detail.id, name: detail.name })
                      }
                    >
                      ปฏิเสธ (Reject)
                    </Button>
                  </>
                )}

                {isHr &&
                  ["pending_confirmation", "preboarding"].includes(detail.status) && (
                    <>
                      <Button
                        variant="outlined"
                        startIcon={<CalendarClock size={16} />}
                        onClick={() => setRescheduleOpen((v) => !v)}
                      >
                        เลื่อนวันเริ่มงาน
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        startIcon={<UserX size={15} />}
                        onClick={() =>
                          onOpenWithdrawHire({ id: detail.id, name: detail.name })
                        }
                      >
                        ถอนตัว (Withdraw)
                      </Button>
                    </>
                  )}

                {canEvaluateProbation &&
                  ["onboarding", "probation_extended"].includes(detail.status) &&
                  detail.probationEndDate &&
                  !pendingReview && (
                    <Button
                      variant="contained"
                      color="secondary"
                      startIcon={<Award size={16} />}
                      onClick={() => setProbationOpen((v) => !v)}
                    >
                      ส่งผลประเมินทดลองงาน (ขั้น 1/2)
                    </Button>
                  )}
              </Stack>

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
                      <TextField
                        type="date"
                        label="วันเริ่มงานใหม่"
                        slotProps={{ inputLabel: { shrink: true } }}
                        required
                        fullWidth
                        size="small"
                        value={newStartDate}
                        onChange={(e) => setNewStartDate(e.target.value)}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label="เหตุผล"
                        value={rescheduleReason}
                        onChange={(e) => setRescheduleReason(e.target.value)}
                      />
                    </Grid>
                  </Grid>
                  <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 1.5 }}>
                    <Button type="button" size="small" onClick={() => setRescheduleOpen(false)}>
                      ยกเลิก
                    </Button>
                    <Button type="submit" size="small" variant="contained" disabled={busy}>
                      บันทึกวันใหม่
                    </Button>
                  </Stack>
                </Paper>
              </Collapse>

              {/* Probation Review Submission Form (Step 1/2) */}
              <Collapse in={probationOpen}>
                <Paper
                  component="form"
                  onSubmit={handleSubmitProbation}
                  variant="outlined"
                  sx={{ p: 2.25, borderRadius: "18px" }}
                >
                  <Typography sx={{ fontSize: 14, fontWeight: 700, mb: 0.5 }}>
                    ส่งผลประเมินทดลองงาน (ขั้นตอน 1/2: หัวหน้าส่งผล)
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary", mb: 1.5 }}>
                    หลังส่งแล้วผลจะเข้าคิวรอ HR ยืนยันในขั้นตอน 2/2 ก่อนส่งกลับ Manpower
                  </Typography>

                  <Stack direction="row" flexWrap="wrap" spacing={1} sx={{ mb: 2 }}>
                    {(["pass", "extend", "fail"] as const).map((o) => (
                      <Button
                        key={o}
                        type="button"
                        size="small"
                        color={o === "fail" ? "error" : o === "extend" ? "warning" : "primary"}
                        variant={outcome === o ? "contained" : "outlined"}
                        onClick={() => setOutcome(o)}
                      >
                        {OUTCOME_LABELS[o]}
                      </Button>
                    ))}
                  </Stack>

                  <Grid container spacing={1.25} sx={{ mb: 1.75 }}>
                    {REVIEW_CRITERIA_META.map((c) => (
                      <Grid size={{ xs: 12, sm: 6 }} key={c.code}>
                        <TextField
                          type="number"
                          label={c.label}
                          helperText={`${c.hint} (คะแนน 1–5)`}
                          size="small"
                          fullWidth
                          slotProps={{ htmlInput: { min: 1, max: 5, step: 1 } }}
                          value={scores[c.code] ?? 4}
                          onChange={(e) =>
                            setScores({
                              ...scores,
                              [c.code]: Math.min(5, Math.max(1, Number(e.target.value))),
                            })
                          }
                        />
                      </Grid>
                    ))}
                  </Grid>

                  {outcome === "extend" && (
                    <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
                      <Grid size={{ xs: 12, sm: 5 }}>
                        <TextField
                          type="date"
                          required
                          fullWidth
                          size="small"
                          label="ขยายทดลองงานถึงวันที่"
                          slotProps={{ inputLabel: { shrink: true } }}
                          value={extendUntil}
                          onChange={(e) => setExtendUntil(e.target.value)}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 7 }}>
                        <TextField
                          required
                          fullWidth
                          size="small"
                          label="เป้าหมายที่ต้องปรับปรุงในช่วงขยายเวลา"
                          placeholder="เช่น ส่งงาน Sprint ตรงกำหนดและลด bug ระดับสูง"
                          value={extensionGoals}
                          onChange={(e) => setExtensionGoals(e.target.value)}
                        />
                      </Grid>
                    </Grid>
                  )}

                  {outcome === "fail" && (
                    <TextField
                      required
                      multiline
                      rows={2}
                      fullWidth
                      size="small"
                      label="เหตุผลที่ไม่ผ่านทดลองงาน"
                      placeholder="ระบุข้อเท็จจริงและผลการประเมินประกอบ..."
                      sx={{ mb: 1.5 }}
                      value={failReason}
                      onChange={(e) => setFailReason(e.target.value)}
                    />
                  )}

                  <TextField
                    multiline
                    rows={2}
                    fullWidth
                    size="small"
                    label="ความเห็นเพิ่มเติมของหัวหน้างาน"
                    value={probationComment}
                    onChange={(e) => setProbationComment(e.target.value)}
                  />
                  <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 1.75 }}>
                    <Button type="button" size="small" onClick={() => setProbationOpen(false)}>
                      ยกเลิก
                    </Button>
                    <Button
                      type="submit"
                      size="small"
                      variant="contained"
                      disabled={busy}
                      startIcon={<Send size={14} />}
                    >
                      ส่งผลประเมินให้ HR ยืนยัน
                    </Button>
                  </Stack>
                </Paper>
              </Collapse>

              {/* Sub-tabs */}
              <Box sx={{ overflowX: "auto", pb: 0.5 }}>
                <LiquidSegmentedControl
                  size="sm"
                  value={subTab}
                  onChange={setSubTab}
                  rebindKey={`${detail.id}-${Boolean(hireId)}-${detail.probationReviews?.length ?? 0}`}
                  options={[
                    { id: "tasks", label: `งาน (${detail.tasks?.length ?? 0})` },
                    {
                      id: "documents",
                      label: `เอกสาร${pendingDocsCount > 0 ? ` (${pendingDocsCount} รอตรวจ)` : ` (${detail.documents?.length ?? 0})`}`,
                    },
                    {
                      id: "probation",
                      label: `ประเมินโปร${pendingReview ? " (!)" : ""}`,
                    },
                    { id: "milestones", label: `ไทม์ไลน์` },
                    { id: "benefits", label: `สวัสดิการ` },
                    { id: "history", label: "ประวัติ & Outbox" },
                  ]}
                />
              </Box>

              {/* TASKS */}
              {subTab === "tasks" && (
                <Stack spacing={1} className="animate-view-enter">
                  {detail.tasks && detail.tasks.length > 0 ? (
                    detail.tasks.map((t) => {
                      const closed = t.status === "done" || t.status === "skipped";
                      const ev = t.evidence;
                      const evSummary = ev
                        ? ev.companyEmail
                          ? `อีเมล: ${String(ev.companyEmail)}`
                          : ev.score !== undefined
                          ? `คะแนน: ${String(ev.score)}`
                          : ev.serial
                          ? `Serial: ${String(ev.serial)}`
                          : ev.note
                          ? `บันทึก: ${String(ev.note)}`
                          : null
                        : null;
                      return (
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
                                <CheckCircle2 size={16} color="#16A34A" />
                              ) : t.status === "skipped" ? (
                                <SkipForward size={16} color="#94A3B8" />
                              ) : (
                                <Clock size={16} color={t.daysOverdue > 0 ? "#E11D48" : "#94A3B8"} />
                              )}
                              <Typography
                                sx={{
                                  fontSize: 13.5,
                                  fontWeight: 600,
                                  textDecoration: closed ? "line-through" : "none",
                                  color: closed ? "text.secondary" : "text.primary",
                                }}
                              >
                                {t.title}
                              </Typography>
                              <Chip
                                size="small"
                                label={t.team || OWNER_TYPE_LABELS[t.ownerType] || t.ownerType}
                                sx={{ height: 20, fontSize: 10.5 }}
                              />
                              {t.blocksDay1 && (
                                <Chip
                                  size="small"
                                  label="สำคัญวันแรก"
                                  sx={{
                                    height: 20,
                                    fontSize: 10,
                                    bgcolor: isDark ? "rgba(212,175,55,0.2)" : "rgba(13,37,69,0.08)",
                                    color: isDark ? "#F0D588" : "#0D2545",
                                  }}
                                />
                              )}
                            </Stack>
                            <Typography sx={{ mt: 0.5, pl: 3, fontSize: 11.5, color: "text.secondary" }}>
                              กำหนดส่ง {formatThaiDate(t.dueDate)}
                              {t.daysOverdue > 0 && ` · เกิน ${t.daysOverdue} วัน`}
                              {t.waitingFor && t.waitingFor.length > 0 && ` · รอ: ${t.waitingFor.join(", ")}`}
                              {t.skipReason && ` · ข้ามเพราะ: ${t.skipReason}`}
                              {evSummary && ` · ${evSummary}`}
                              {t.openIssue && ` · ปัญหา: ${t.openIssue}`}
                            </Typography>
                          </Box>

                          {!closed && (canCompleteTask(t) || canCreateActionLink(t) || isHr) && (
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              {isHr && (
                                <Tooltip title="ข้ามงานนี้ (HR)">
                                  <IconButton
                                    size="small"
                                    aria-label={`ข้ามงาน ${t.title}`}
                                    onClick={() => onOpenSkipTask(t)}
                                    sx={{ border: "1px solid", borderColor: "divider" }}
                                  >
                                    <SkipForward size={14} />
                                  </IconButton>
                                </Tooltip>
                              )}
                              {canCreateActionLink(t) && (
                                <Tooltip title="สร้างลิงก์กดทำเสร็จ (ไม่ต้อง login)">
                                  <IconButton
                                    size="small"
                                    aria-label={`สร้างลิงก์ ${t.title}`}
                                    onClick={() => onGenerateActionLink(t)}
                                    sx={{ border: "1px solid", borderColor: "divider" }}
                                  >
                                    <Link2 size={14} />
                                  </IconButton>
                                </Tooltip>
                              )}
                              {canCompleteTask(t) && (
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
                      );
                    })
                  ) : (
                    <Paper variant="outlined" sx={{ p: 3, borderRadius: "18px", textAlign: "center" }}>
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        ยังไม่มีแผนงาน — กดปุ่ม &ldquo;ยืนยัน &amp; สร้างแผน 119 วัน&rdquo; ด้านบนเพื่อให้ระบบแจกงานทุกฝ่ายอัตโนมัติ
                      </Typography>
                    </Paper>
                  )}
                </Stack>
              )}

              {/* DOCUMENTS (HR APPROVE / REJECT LOOP) */}
              {subTab === "documents" && (
                <Stack spacing={1} className="animate-view-enter">
                  {detail.documents?.length ? (
                    detail.documents.map((d) => {
                      const isSubmitted = ["submitted", "under_review"].includes(d.status);
                      const canWaive = isHr && !["approved", "waived"].includes(d.status);
                      const hasOcr = Boolean(d.latestFile?.ocrResult);
                      const ocrConf = d.latestFile?.ocrResult?.confidence;
                      return (
                        <Paper
                          key={d.code}
                          variant="outlined"
                          sx={{ p: 1.75, borderRadius: "16px" }}
                        >
                          <Stack
                            direction={{ xs: "column", sm: "row" }}
                            alignItems={{ sm: "center" }}
                            justifyContent="space-between"
                            gap={1.25}
                          >
                            <Stack direction="row" alignItems="flex-start" spacing={1.25} sx={{ minWidth: 0 }}>
                              <FileText size={16} color={d.status === "approved" ? "#16A34A" : "#94A3B8"} style={{ marginTop: 2 }} />
                              <Box sx={{ minWidth: 0 }}>
                                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                                  <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                                    {d.name}
                                  </Typography>
                                  <Chip
                                    size="small"
                                    label={DOC_STATUS_LABELS[d.status] ?? d.status}
                                    color={
                                      d.status === "approved" || d.status === "waived"
                                        ? "success"
                                        : d.status === "rejected"
                                        ? "error"
                                        : isSubmitted
                                        ? "warning"
                                        : "default"
                                    }
                                    sx={{ height: 21, fontSize: 10.5 }}
                                  />
                                </Stack>
                                {d.latestFile && (
                                  <Typography sx={{ mt: 0.25, fontSize: 11.5, color: isDark ? "#F0D588" : "#8C6D23" }}>
                                    ไฟล์ล่าสุด: {d.latestFile.fileName}
                                    {ocrConf ? ` · OCR ${ocrConf}%` : ""}
                                  </Typography>
                                )}
                                {d.rejectReason && (
                                  <Typography sx={{ mt: 0.25, fontSize: 11.5, color: "error.main" }}>
                                    เหตุผลที่ตีกลับ: {d.rejectReason}
                                  </Typography>
                                )}
                                {d.waivedReason && (
                                  <Typography sx={{ mt: 0.25, fontSize: 11.5, color: "text.secondary" }}>
                                    เหตุผลที่ยกเว้น: {d.waivedReason}
                                  </Typography>
                                )}
                                {d.dueDate && !d.latestFile && !d.rejectReason && !d.waivedReason && (
                                  <Typography sx={{ mt: 0.25, fontSize: 11.5, color: "text.secondary" }}>
                                    ครบกำหนด {formatThaiDate(d.dueDate)}
                                  </Typography>
                                )}
                              </Box>
                            </Stack>

                            <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ flexShrink: 0 }}>
                              {hasOcr && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<ScanLine size={13} />}
                                  onClick={() => setOcrPreviewDoc(d)}
                                >
                                  ดูผล OCR
                                </Button>
                              )}
                              {isHr && isSubmitted && (
                                <>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    disabled={busy}
                                    startIcon={<RotateCcw size={13} />}
                                    onClick={() =>
                                      onOpenRejectDoc(detail.id, d.code, d.name)
                                    }
                                  >
                                    ตีกลับ
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    disabled={busy}
                                    startIcon={<Check size={13} />}
                                    onClick={() => handleApproveDoc(d.code, d.name)}
                                  >
                                    อนุมัติ
                                  </Button>
                                </>
                              )}
                              {canWaive && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="warning"
                                  disabled={busy}
                                  startIcon={<Ban size={13} />}
                                  onClick={() =>
                                    onOpenWaiveDoc(detail.id, d.code, d.name)
                                  }
                                >
                                  ยกเว้น
                                </Button>
                              )}
                            </Stack>
                          </Stack>
                        </Paper>
                      );
                    })
                  ) : (
                    <Paper variant="outlined" sx={{ p: 3, borderRadius: "18px", textAlign: "center" }}>
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        ยังไม่มีรายการเอกสาร
                      </Typography>
                    </Paper>
                  )}
                </Stack>
              )}

              {/* PROBATION 2-STEP REVIEWS */}
              {subTab === "probation" && (
                <Stack spacing={1.5} className="animate-view-enter">
                  {detail.probationReviews?.length ? (
                    detail.probationReviews.map((r) => (
                      <Paper
                        key={r.id}
                        variant="outlined"
                        sx={{
                          p: 2,
                          borderRadius: "18px",
                          borderColor:
                            r.status === "submitted" ? "warning.main" : "divider",
                        }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          flexWrap="wrap"
                          gap={1}
                        >
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                              รอบที่ {r.roundNo} · {OUTCOME_LABELS[r.outcome] ?? r.outcome}
                            </Typography>
                            <Chip
                              size="small"
                              color={
                                r.status === "hr_confirmed"
                                  ? "success"
                                  : r.status === "submitted"
                                  ? "warning"
                                  : "default"
                              }
                              label={
                                r.status === "hr_confirmed"
                                  ? "HR ยืนยันแล้ว"
                                  : r.status === "submitted"
                                  ? "รอ HR ยืนยัน (ขั้น 2/2)"
                                  : r.status
                              }
                              sx={{ height: 22, fontSize: 11 }}
                            />
                          </Stack>
                          <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                            ผู้ประเมิน: {r.reviewer || "—"}
                          </Typography>
                        </Stack>

                        {r.scores?.length > 0 && (
                          <Grid container spacing={1} sx={{ mt: 1.25 }}>
                            {r.scores.map((s) => (
                              <Grid size={{ xs: 6, sm: 3 }} key={s.code}>
                                <Paper variant="outlined" sx={{ p: 1, borderRadius: "12px", textAlign: "center" }}>
                                  <Typography sx={{ fontSize: 11, color: "text.secondary" }} noWrap>
                                    {s.name}
                                  </Typography>
                                  <Typography className="tabular-nums" sx={{ fontSize: 16, fontWeight: 700 }}>
                                    {s.score}/5
                                  </Typography>
                                </Paper>
                              </Grid>
                            ))}
                          </Grid>
                        )}

                        {r.managerComment && (
                          <Typography sx={{ mt: 1.25, fontSize: 12.5 }}>
                            <strong>ความเห็นหัวหน้า:</strong> {r.managerComment}
                          </Typography>
                        )}
                        {r.outcome === "extend" && (
                          <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "warning.main" }}>
                            <strong>ขยายถึง:</strong> {formatThaiDate(r.extendUntil)} ·{" "}
                            <strong>เป้าหมาย:</strong> {r.extensionGoals}
                          </Typography>
                        )}
                        {r.outcome === "fail" && r.failReason && (
                          <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "error.main" }}>
                            <strong>เหตุผลไม่ผ่าน:</strong> {r.failReason}
                          </Typography>
                        )}

                        {r.status === "submitted" && isHr && (
                          <Stack spacing={1} sx={{ mt: 2, pt: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
                            <TextField
                              size="small"
                              fullWidth
                              label="หมายเหตุการยืนยันของ HR"
                              value={hrConfirmNote}
                              onChange={(e) => setHrConfirmNote(e.target.value)}
                            />
                            <Button
                              variant="contained"
                              color="primary"
                              disabled={busy}
                              startIcon={<CheckCircle2 size={16} />}
                              onClick={() => handleConfirmProbation(r.id)}
                            >
                              ยืนยันผลประเมิน &amp; ส่งกลับ Manpower (Outbox)
                            </Button>
                          </Stack>
                        )}

                        {r.status === "hr_confirmed" && (
                          <Typography sx={{ mt: 1, fontSize: 11.5, color: "text.secondary" }}>
                            ยืนยันโดย {r.hrReviewer || "HR"} เมื่อ {formatThaiDate(r.hrDecidedAt)}
                            {r.hrNote ? ` · ${r.hrNote}` : ""}
                          </Typography>
                        )}
                      </Paper>
                    ))
                  ) : (
                    <Paper variant="outlined" sx={{ p: 3, borderRadius: "18px", textAlign: "center" }}>
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        ยังไม่มีผลประเมินทดลองงาน
                      </Typography>
                    </Paper>
                  )}
                </Stack>
              )}

              {/* MILESTONES */}
              {subTab === "milestones" && (
                <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }} className="animate-view-enter">
                  {detail.milestones?.length ? (
                    detail.milestones.map((m, idx) => (
                      <React.Fragment key={m.code}>
                        {idx > 0 && <Divider />}
                        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.25, py: 1.75 }}>
                          <Stack direction="row" alignItems="center" spacing={1.25}>
                            <Sparkles size={16} color={m.reachedAt ? "#C89B3C" : "#94A3B8"} />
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

              {/* BENEFITS */}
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

              {/* STATUS HISTORY & OUTBOX */}
              {subTab === "history" && (
                <Stack spacing={2} className="animate-view-enter">
                  <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }}>
                    <Typography sx={{ px: 2.25, py: 1.25, fontSize: 12, fontWeight: 700, borderBottom: "1px solid", borderColor: "divider" }}>
                      ประวัติสถานะ
                    </Typography>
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

                  <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }}>
                    <Typography sx={{ px: 2.25, py: 1.25, fontSize: 12, fontWeight: 700, borderBottom: "1px solid", borderColor: "divider" }}>
                      Manpower Outbox Events ({detail.outboxEvents?.length ?? 0})
                    </Typography>
                    {detail.outboxEvents?.length ? (
                      detail.outboxEvents.map((ev, idx) => (
                        <React.Fragment key={ev.id}>
                          {idx > 0 && <Divider />}
                          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ px: 2.25, py: 1.5 }}>
                            <Box sx={{ minWidth: 0 }}>
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <Chip size="small" label={ev.eventType} sx={{ height: 21, fontSize: 10.5, fontFamily: "monospace" }} />
                                <Chip size="small" variant="outlined" label={ev.status} sx={{ height: 20, fontSize: 10 }} />
                              </Stack>
                            </Box>
                            <Typography className="tabular-nums" sx={{ fontSize: 11, color: "text.secondary", flexShrink: 0 }}>
                              {formatThaiDate(ev.createdAt)}
                            </Typography>
                          </Stack>
                        </React.Fragment>
                      ))
                    ) : (
                      <Typography sx={{ p: 2.5, textAlign: "center", fontSize: 12.5, color: "text.secondary" }}>
                        ยังไม่มี event ส่งกลับ Manpower
                      </Typography>
                    )}
                  </Paper>
                </Stack>
              )}
            </>
          ) : null}
        </Stack>
      </Box>

      {/* HR OCR Preview Dialog */}
      <Dialog
        open={Boolean(ocrPreviewDoc)}
        onClose={() => setOcrPreviewDoc(null)}
        fullWidth
        maxWidth="xs"
        slots={{ transition: Grow }}
        aria-labelledby="hr-ocr-preview-title"
      >
        <DialogTitle sx={{ pb: 1, pt: 2.5, px: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Box sx={{ minWidth: 0 }}>
              <Typography id="hr-ocr-preview-title" sx={{ fontSize: 16, fontWeight: 700 }} noWrap>
                ผลตรวจ OCR · {ocrPreviewDoc?.name}
              </Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                {ocrPreviewDoc?.latestFile?.fileName}
                {ocrPreviewDoc?.latestFile?.ocrResult?.confidence
                  ? ` · ความแม่นยำ ${ocrPreviewDoc.latestFile.ocrResult.confidence}%`
                  : ""}
              </Typography>
            </Box>
            <IconButton size="small" onClick={() => setOcrPreviewDoc(null)} aria-label="ปิดผลตรวจ OCR">
              <X size={18} />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 3 }}>
          <Stack spacing={1} sx={{ mt: 1 }}>
            {ocrPreviewDoc?.latestFile?.ocrResult?.fields?.length ? (
              ocrPreviewDoc.latestFile.ocrResult.fields.map((f) => (
                <Paper key={f.label} variant="outlined" sx={{ p: 1.5, borderRadius: "12px" }}>
                  <Typography sx={{ fontSize: 11, color: "text.secondary" }}>{f.label}</Typography>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{f.value}</Typography>
                </Paper>
              ))
            ) : (
              <Typography sx={{ fontSize: 13, color: "text.secondary", textAlign: "center", py: 2 }}>
                ไม่มีฟิลด์ OCR รายละเอียดเพิ่มเติม
              </Typography>
            )}
          </Stack>
        </DialogContent>
      </Dialog>
    </Drawer>
  );
}
