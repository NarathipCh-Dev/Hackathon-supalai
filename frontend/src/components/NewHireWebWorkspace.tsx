"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  Dialog,
  DialogContent,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  AlertCircle,
  ArrowRight,
  Backpack,
  Bot,
  CalendarDays,
  Car,
  CheckCheck,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Gift,
  MapPin,
  QrCode,
  RefreshCw,
  ScanLine,
  Shirt,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { downloadBlankDocumentForm } from "@/lib/blankFormDownload";
import {
  BENEFIT_STATUS_LABELS,
  STATUS_LABELS,
  type PortalHomeData,
} from "@/lib/types";
import { pollWhileVisible } from "@/lib/viewState";
import { DocStatusChip } from "./DocStatusChip";
import { OnboardingJourneyStepper } from "./OnboardingJourneyStepper";
import { PortalAiBuddy, type PortalTabId } from "./PortalAiBuddy";
import { PortalCalendarView } from "./PortalCalendarView";
import { PortalDocOcrModal } from "./PortalDocOcrModal";
import { BringOriginalsCard, ContactManagerCard, ParkingRequestCard } from "./PortalExtras";
import { PortalQrCard } from "./PortalQrCard";
import { PulseCheckCard } from "./PulseCheckCard";

interface NewHireWebWorkspaceProps {
  employeeId: string;
  employeeLabel: string;
  roleLabel: string;
  activeTab: PortalTabId;
  onSelectTab: (tab: PortalTabId) => void;
}

const isApproved = (status: string) => ["approved", "waived"].includes(status);
const isSent = (status: string) =>
  isApproved(status) || ["submitted", "under_review"].includes(status);

export function NewHireWebWorkspace({
  employeeId,
  employeeLabel,
  roleLabel,
  activeTab,
  onSelectTab,
}: NewHireWebWorkspaceProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const lightSurface = !isDark;

  const [data, setData] = useState<PortalHomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [ocrDocName, setOcrDocName] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const loadPortal = useCallback(
    async (silent = false) => {
      const seq = ++loadSeq.current;
      const stale = () => seq !== loadSeq.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const proxyRes = await fetch(
          `/api/portal-home?emp=${encodeURIComponent(employeeId)}`,
          { cache: "no-store" }
        );
        if (proxyRes.ok) {
          const json = (await proxyRes.json()) as PortalHomeData;
          if (!stale()) {
            setData(json);
            setError(null);
          }
        } else {
          const body = (await proxyRes.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            body.error || `โหลดข้อมูลไม่สำเร็จ (${proxyRes.status})`
          );
        }
      } catch {
        try {
          const res = await api.getPortalHome(employeeId);
          if (!stale()) {
            setData(res);
            setError(null);
          }
        } catch (err) {
          if (!stale() && !silent) {
            setData(null);
            setError((err as Error).message);
          }
        }
      } finally {
        if (!stale()) setLoading(false);
      }
    },
    [employeeId]
  );

  useEffect(() => {
    loadPortal(false);
    return pollWhileVisible(() => loadPortal(true));
  }, [loadPortal]);

  async function submitFile(docName: string, file: File) {
    const code = data?.documents?.find((d) => d.name === docName)?.code;
    if (!code) {
      throw new Error("ไม่พบรหัสเอกสารในระบบ");
    }
    const res = await fetch(
      `/api/portal-document?emp=${encodeURIComponent(
        employeeId
      )}&code=${encodeURIComponent(code)}`,
      {
        method: "POST",
        headers: { "X-File-Name": encodeURIComponent(file.name) },
        body: file,
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(body?.error ?? "ส่งเอกสารไม่สำเร็จ");
    }
    await loadPortal(true);
    setToast(`ส่ง "${docName}" ให้ HR ตรวจสอบแล้ว`);
  }

  async function submitPulse(payload: {
    checkpointCode?: string;
    moodScore: 1 | 2 | 3;
    comment: string;
  }) {
    const res = await fetch(
      `/api/portal-pulse?emp=${encodeURIComponent(employeeId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "ส่งความรู้สึกไม่สำเร็จ");
    }
    await loadPortal(true);
    setToast(
      payload.moodScore === 1
        ? "ส่งสัญญาณถึง HR และหัวหน้าแล้ว ทีมจะรีบติดต่อดูแลคุณครับ"
        : "บันทึกความรู้สึกของคุณเรียบร้อยแล้วครับ"
    );
  }

  const preparedDone = data?.preparedForYou?.filter((p) => p.done).length ?? 0;
  const preparedTotal = data?.preparedForYou?.length ?? 0;
  const readyPct =
    preparedTotal > 0 ? Math.round((preparedDone / preparedTotal) * 100) : 0;

  const docsTotal = data?.documents?.length ?? 0;
  const docsSent = data?.documents?.filter((d) => isSent(d.status)).length ?? 0;
  const docsApproved =
    data?.documents?.filter((d) => isApproved(d.status)).length ?? 0;

  const probationMilestone = useMemo(
    () => data?.timeline?.find((m) => m.code === "DAY119") ?? null,
    [data]
  );

  const bringList: string[] = Array.isArray(data?.day1?.bring)
    ? data.day1.bring
    : typeof data?.day1?.bring === "string" && data.day1.bring.trim()
    ? data.day1.bring
        .split(/[,、\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const firstName = (data?.name || employeeLabel).split(" ")[0];

  return (
    <Box sx={{ position: "relative" }}>
      <Stack spacing={2.5} className="animate-view-enter">
        {/* Top Welcome Header Row */}
        <Stack
          direction="row"
          flexWrap="wrap"
          alignItems="flex-end"
          justifyContent="space-between"
          gap={2}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography
                variant="h1"
                sx={{ fontSize: { xs: 26, sm: 32 }, color: isDark ? "#FFF" : "#604320" }}
              >
                สวัสดี, {firstName}
              </Typography>
              {data && (
                <Chip
                  size="small"
                  label={STATUS_LABELS[data.status] ?? data.status}
                  sx={{
                    height: 24,
                    fontSize: 11,
                    fontWeight: 700,
                    bgcolor: isDark ? "#D4AF37" : "#604320",
                    color: isDark ? "#362612" : "#F5DF99",
                  }}
                />
              )}
            </Stack>
            <Typography sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
              {roleLabel} · รหัสพนักงาน {employeeId}
              {data?.startDate ? ` · วันเริ่มงาน ${formatThaiDate(data.startDate)}` : ""}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshCw size={14} />}
              onClick={() => loadPortal(false)}
            >
              รีเฟรช
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<QrCode size={14} />}
              onClick={() => setQrOpen(true)}
            >
              เปิดบนมือถือ (QR)
            </Button>
          </Stack>
        </Stack>

        {error ? (
          <Paper
            variant="outlined"
            sx={{ p: 4, borderRadius: "24px", textAlign: "center" }}
          >
            <AlertCircle size={40} color="#C89B3C" style={{ margin: "0 auto" }} />
            <Typography sx={{ mt: 1.5, fontSize: 16, fontWeight: 700 }}>
              {error}
            </Typography>
            <Typography sx={{ mt: 0.75, fontSize: 13, color: "text.secondary" }}>
              บัญชีพอร์ทัลจะพร้อมใช้งานทันทีเมื่อ HR กดยืนยันสร้างแผนงานให้คุณครับ
            </Typography>
          </Paper>
        ) : loading && !data ? (
          <Stack spacing={2}>
            <Grid container spacing={2}>
              {[0, 1, 2, 3].map((n) => (
                <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={n}>
                  <Skeleton variant="rounded" height={140} sx={{ borderRadius: "20px" }} />
                </Grid>
              ))}
            </Grid>
            <Skeleton variant="rounded" height={320} sx={{ borderRadius: "24px" }} />
          </Stack>
        ) : data ? (
          <>
            {/* ==================== TAB 1: HOME ==================== */}
            {activeTab === "home" && (
              <Stack spacing={2.5} key="nh-home" className="animate-view-enter">
                {/* 4 KPI Cards Row */}
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
                    <Box className="talmo-hero-card" sx={{ p: 2.5, height: "100%" }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                        <Box>
                          <Typography sx={{ fontSize: 11.5, color: "#D5CBBF" }}>
                            บริษัทเตรียมพร้อมให้คุณ
                          </Typography>
                          <Typography
                            className="tabular-nums"
                            sx={{ mt: 0.75, fontSize: 32, fontWeight: 700, lineHeight: 1 }}
                          >
                            {readyPct}%
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          className="tabular-nums"
                          label={
                            data.daysToStart > 0
                              ? `D-${data.daysToStart}`
                              : data.daysToStart === 0
                              ? "วันนี้!"
                              : `D+${Math.abs(data.daysToStart)}`
                          }
                          sx={{
                            bgcolor: "rgba(212,175,55,0.22)",
                            color: "#F5DF99",
                            fontWeight: 700,
                            border: "1px solid rgba(212,175,55,0.38)",
                          }}
                        />
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={readyPct}
                        sx={{
                          mt: 2,
                          height: 7,
                          borderRadius: 99,
                          bgcolor: "rgba(255,255,255,0.16)",
                          "& .MuiLinearProgress-bar": {
                            borderRadius: 99,
                            background: "linear-gradient(90deg, #C89B3C, #F5DF99)",
                          },
                        }}
                      />
                      <Typography sx={{ mt: 1, fontSize: 11.5, color: "#F0D588" }}>
                        พร้อมแล้ว {preparedDone} จาก {preparedTotal} รายการสำคัญวันแรก
                      </Typography>
                    </Box>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
                    <Paper
                      variant="outlined"
                      onClick={() => onSelectTab("docs")}
                      sx={{
                        p: 2.5,
                        height: "100%",
                        borderRadius: "20px",
                        cursor: "pointer",
                        transition: "transform 180ms ease, border-color 180ms ease",
                        "&:hover": { transform: "translateY(-2px)", borderColor: "rgba(212,175,55,0.5)" },
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                          เอกสารที่ต้องส่ง
                        </Typography>
                        <FileText size={17} color="#C89B3C" />
                      </Stack>
                      <Typography
                        className="tabular-nums"
                        sx={{ mt: 1, fontSize: 30, fontWeight: 700, color: isDark ? "#FFF" : "#604320" }}
                      >
                        {docsSent}/{docsTotal}
                      </Typography>
                      <Typography sx={{ mt: 1.5, fontSize: 11.5, color: "text.secondary" }}>
                        ตรวจผ่านแล้ว {docsApproved} รายการ · คลิกเพื่อส่ง/สแกน OCR
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
                    <Paper
                      variant="outlined"
                      onClick={() => onSelectTab("calendar")}
                      sx={{
                        p: 2.5,
                        height: "100%",
                        borderRadius: "20px",
                        cursor: "pointer",
                        transition: "transform 180ms ease, border-color 180ms ease",
                        "&:hover": { transform: "translateY(-2px)", borderColor: "rgba(212,175,55,0.5)" },
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                          วันเริ่มงาน / ครบโปร
                        </Typography>
                        <CalendarDays size={17} color="#C89B3C" />
                      </Stack>
                      <Typography
                        sx={{ mt: 1, fontSize: 20, fontWeight: 700, color: isDark ? "#FFF" : "#604320" }}
                      >
                        {formatThaiDate(data.startDate)}
                      </Typography>
                      <Typography sx={{ mt: 1.5, fontSize: 11.5, color: "text.secondary" }}>
                        {probationMilestone
                          ? `ครบโปร 119 วัน: ${formatThaiDate(probationMilestone.dueDate)}`
                          : "คลิกดูปฏิทินกำหนดการทั้งหมด"}
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
                    <Paper variant="outlined" sx={{ p: 2.5, height: "100%", borderRadius: "20px" }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                          หัวหน้างาน & Buddy
                        </Typography>
                        <Users size={17} color="#C89B3C" />
                      </Stack>
                      <Typography noWrap sx={{ mt: 1, fontSize: 15, fontWeight: 700 }}>
                        {data.manager || "กำลังยืนยัน"}
                      </Typography>
                      <Typography noWrap sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
                        Buddy: {data.buddy || "กำลังจับคู่ให้คุณ"}
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>

                <ContactManagerCard data={data} dark={isDark} />

                {/* Main 2-Column Overview Grid */}
                <Grid container spacing={2.5}>
                  {/* Left: Prepared for You + My Tasks */}
                  <Grid size={{ xs: 12, lg: 7 }}>
                    <Stack spacing={2.5}>
                      <Paper variant="outlined" sx={{ p: 2.75, borderRadius: "24px" }}>
                        <Stack
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{ mb: 2 }}
                        >
                          <Stack direction="row" spacing={1} alignItems="center">
                            <CheckCheck size={18} color="#C89B3C" />
                            <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
                              สิ่งที่บริษัทเตรียมไว้ให้คุณก่อนวันแรก
                            </Typography>
                          </Stack>
                          <Chip
                            size="small"
                            className="tabular-nums"
                            label={`${preparedDone}/${preparedTotal} พร้อมแล้ว`}
                            sx={{
                              bgcolor: isDark ? "rgba(212,175,55,0.2)" : "#604320",
                              color: "#F0D588",
                              fontWeight: 700,
                            }}
                          />
                        </Stack>

                        <Stack spacing={1}>
                          {(data.preparedForYou ?? []).map((item, idx) => (
                            <Stack
                              key={idx}
                              direction="row"
                              alignItems="center"
                              spacing={1.5}
                              sx={{
                                px: 2,
                                py: 1.4,
                                borderRadius: "14px",
                                bgcolor: isDark
                                  ? "rgba(255,255,255,0.04)"
                                  : "rgba(96, 67, 32,0.035)",
                              }}
                            >
                              {item.done ? (
                                <CheckCircle2 size={18} color="#C89B3C" />
                              ) : (
                                <Circle size={18} color="#B1A79B" />
                              )}
                              <Typography
                                sx={{
                                  flex: 1,
                                  fontSize: 13.5,
                                  fontWeight: 500,
                                  color: item.done ? "text.primary" : "text.secondary",
                                }}
                              >
                                {item.title}
                              </Typography>
                              <Chip
                                size="small"
                                label={item.done ? "พร้อมแล้ว" : "กำลังเตรียม"}
                                sx={{
                                  height: 22,
                                  fontSize: 11,
                                  bgcolor: item.done
                                    ? isDark
                                      ? "rgba(212,175,55,0.22)"
                                      : "rgba(96, 67, 32,0.08)"
                                    : "transparent",
                                  color: item.done
                                    ? isDark
                                      ? "#F5DF99"
                                      : "#604320"
                                    : "text.secondary",
                                }}
                              />
                            </Stack>
                          ))}
                        </Stack>
                      </Paper>

                      {/* Quick Action Cards */}
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Paper
                            variant="outlined"
                            onClick={() => onSelectTab("day1")}
                            sx={{
                              p: 2.25,
                              borderRadius: "20px",
                              cursor: "pointer",
                              "&:hover": { borderColor: "rgba(212,175,55,0.5)" },
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
                                คู่มือเริ่มงานวันแรก
                              </Typography>
                              <MapPin size={18} color="#C89B3C" />
                            </Stack>
                            <Typography sx={{ mt: 0.75, fontSize: 12.5, color: "text.secondary" }}>
                              {data.day1?.arrivalTime
                                ? `รายงานตัว ${data.day1.arrivalTime.slice(0, 5)} น. · ${data.day1.dressCode || "ดูการแต่งกายและที่จอดรถ"}`
                                : "จุดนัดพบ การแต่งกาย และที่จอดรถ"}
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Paper
                            variant="outlined"
                            onClick={() => onSelectTab("benefits")}
                            sx={{
                              p: 2.25,
                              borderRadius: "20px",
                              cursor: "pointer",
                              "&:hover": { borderColor: "rgba(212,175,55,0.5)" },
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center">
                              <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
                                สิทธิสวัสดิการ ({data.benefits?.length ?? 0})
                              </Typography>
                              <Gift size={18} color="#C89B3C" />
                            </Stack>
                            <Typography sx={{ mt: 0.75, fontSize: 12.5, color: "text.secondary" }}>
                              ดูวันรับเงินเดือน ประกันสังคม และสิทธิ์หลังผ่านโปร
                            </Typography>
                          </Paper>
                        </Grid>
                      </Grid>

                      {/* New Hire Pulse Check Card */}
                      <PulseCheckCard
                        pulse={data.pulse}
                        lightSurface={lightSurface}
                        onSubmit={submitPulse}
                      />
                    </Stack>
                  </Grid>

                  {/* Right: Mini Calendar Preview */}
                  <Grid size={{ xs: 12, lg: 5 }}>
                    <PortalCalendarView
                      data={data}
                      lightPhone={lightSurface}
                      onNavigateTab={onSelectTab}
                    />
                  </Grid>
                </Grid>
              </Stack>
            )}

            {/* ==================== TAB 2: FULL CALENDAR ==================== */}
            {activeTab === "calendar" && (
              <Box key="nh-cal" className="animate-view-enter">
                <PortalCalendarView
                  data={data}
                  lightPhone={lightSurface}
                  onNavigateTab={onSelectTab}
                  variant="desktop"
                />
              </Box>
            )}

            {/* ==================== TAB 3: DAY 1 & 119-DAY TIMELINE ==================== */}
            {activeTab === "day1" && (
              <Stack spacing={2.5} key="nh-day1" className="animate-view-enter">
                {/* 119-Day Circular Progress Ring Stepper */}
                <OnboardingJourneyStepper
                  timeline={data.timeline ?? []}
                  startDate={data.startDate}
                  daysToStart={data.daysToStart}
                />

                {/* Day 1 Arrival Guide */}
                <Paper variant="outlined" sx={{ p: 3, borderRadius: "24px" }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                    <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                      คู่มือเริ่มงานวันแรก (Day 1)
                    </Typography>
                    <Chip
                      size="small"
                      label={formatThaiDate(data.startDate)}
                      sx={{ bgcolor: "#604320", color: "#F0D588", fontWeight: 600 }}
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
                                      : "rgba(96, 67, 32,0.035)",
                                  }}
                                >
                                  <Box
                                    sx={{
                                      width: 40,
                                      height: 40,
                                      flexShrink: 0,
                                      borderRadius: "12px",
                                      bgcolor: "#604320",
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
                              : "rgba(96, 67, 32,0.035)",
                          }}
                        >
                          <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            sx={{ color: isDark ? "#F0D588" : "#9A7422", fontSize: 12.5, fontWeight: 700 }}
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
                    <Typography sx={{ py: 4, textAlign: "center", color: "text.secondary" }}>
                      กำลังจัดเตรียมข้อมูลวันแรกให้คุณ
                    </Typography>
                  )}
                </Paper>
              </Stack>
            )}

            {/* ==================== TAB 4: DOCUMENTS & OCR UPLOAD ==================== */}
            {activeTab === "docs" && (
              <Stack spacing={2} key="nh-docs" className="animate-view-enter">
                <BringOriginalsCard data={data} dark={isDark} />
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: "24px" }}>
                  <Stack
                    direction="row"
                    flexWrap="wrap"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={1.5}
                  >
                    <Box>
                      <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
                        เอกสารที่ต้องเตรียมส่ง ({docsSent}/{docsTotal})
                      </Typography>
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                        ดาวน์โหลดแบบฟอร์มเปล่า A4 ของศุภาลัย หรืออัปโหลดไฟล์ส่งตรงถึง HR พร้อมสแกน OCR อัตโนมัติ (ตรวจผ่านแล้ว {docsApproved} รายการ)
                      </Typography>
                    </Box>
                    <Chip
                      icon={<ScanLine size={14} />}
                      label="Mistral OCR Ready"
                      sx={{
                        bgcolor: "#604320",
                        color: "#F0D588",
                        fontWeight: 600,
                        "& .MuiChip-icon": { color: "#F0D588" },
                      }}
                    />
                  </Stack>
                </Paper>

                <Grid container spacing={2}>
                  {(data.documents ?? []).map((d, idx) => {
                    const approved = isApproved(d.status);
                    const rejected = d.status === "rejected";
                    const waiting = ["submitted", "under_review"].includes(d.status);
                    return (
                      <Grid size={{ xs: 12, md: 6 }} key={d.code ?? idx}>
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 2.25,
                            height: "100%",
                            borderRadius: "20px",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            gap: 1.75,
                            borderColor: rejected ? "error.main" : undefined,
                          }}
                        >
                          <Box>
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
                              <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ minWidth: 0 }}>
                                <Box
                                  sx={{
                                    width: 36,
                                    height: 36,
                                    flexShrink: 0,
                                    borderRadius: "11px",
                                    bgcolor: approved
                                      ? "#604320"
                                      : isDark
                                      ? "rgba(212,175,55,0.14)"
                                      : "rgba(96, 67, 32,0.06)",
                                    color: approved
                                      ? "#F0D588"
                                      : isDark
                                      ? "#F0D588"
                                      : "#604320",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <FileText size={17} />
                                </Box>
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
                                    {d.name}
                                  </Typography>
                                  {d.fileName ? (
                                    <Typography
                                      noWrap
                                      sx={{ mt: 0.35, fontSize: 12, color: isDark ? "#F0D588" : "#8C6D23" }}
                                    >
                                      ไฟล์ล่าสุด: {d.fileName}
                                    </Typography>
                                  ) : (
                                    <Typography sx={{ mt: 0.35, fontSize: 12, color: "text.secondary" }}>
                                      รองรับไฟล์ภาพและ PDF · ตรวจอัตโนมัติด้วย OCR
                                    </Typography>
                                  )}
                                </Box>
                              </Stack>
                              <DocStatusChip status={d.status} dark={isDark} />
                            </Stack>

                            {rejected && d.rejectReason && (
                              <Alert severity="error" sx={{ mt: 1.25, py: 0.25, borderRadius: "12px", fontSize: 12 }}>
                                เหตุผลที่ต้องส่งใหม่: {d.rejectReason}
                              </Alert>
                            )}
                          </Box>

                          <Stack
                            direction={{ xs: "column", sm: "row" }}
                            alignItems={{ xs: "stretch", sm: "center" }}
                            justifyContent="space-between"
                            gap={1.25}
                            sx={{
                              pt: 1.5,
                              borderTop: "1px solid",
                              borderColor: "divider",
                            }}
                          >
                            <Stack direction="row" spacing={0.65} alignItems="center" sx={{ color: "text.secondary" }}>
                              <Clock size={13.5} />
                              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                                {approved
                                  ? "ตรวจสอบเรียบร้อยแล้ว"
                                  : d.dueDate
                                  ? `ส่งภายใน ${formatThaiDate(d.dueDate)}`
                                  : "ส่งก่อนวันเริ่มงาน"}
                              </Typography>
                            </Stack>

                            <Stack direction="row" spacing={1} justifyContent="flex-end" flexShrink={0}>
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<Download size={14} />}
                                onClick={() => {
                                  downloadBlankDocumentForm({
                                    docName: d.name,
                                    employeeName: data.name,
                                    dueDateLabel: d.dueDate
                                      ? formatThaiDate(d.dueDate)
                                      : undefined,
                                  });
                                  setToast(`ดาวน์โหลดแบบฟอร์มเปล่า "${d.name}" แล้ว`);
                                }}
                                sx={{ height: 34, px: 1.75, fontSize: 12 }}
                              >
                                โหลดแบบฟอร์ม
                              </Button>

                              {!approved && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  startIcon={<ScanLine size={14} />}
                                  onClick={() => setOcrDocName(d.name)}
                                  sx={{
                                    height: 34,
                                    px: 2,
                                    fontSize: 12,
                                    background:
                                      "linear-gradient(90deg, #E6C567, #C89B3C)",
                                    color: "#362612",
                                    "&:hover": {
                                      background:
                                        "linear-gradient(90deg, #F0D588, #D4AF37)",
                                    },
                                  }}
                                >
                                  {rejected
                                    ? "ส่งใหม่ (OCR)"
                                    : waiting
                                    ? "ส่งแทนไฟล์เดิม"
                                    : "อัปโหลด / OCR"}
                                </Button>
                              )}
                            </Stack>
                          </Stack>
                        </Paper>
                      </Grid>
                    );
                  })}
                </Grid>
                <ParkingRequestCard
                  key={employeeId}
                  data={data}
                  employeeId={employeeId}
                  dark={isDark}
                  onSent={() => loadPortal(true)}
                />
              </Stack>
            )}

            {/* ==================== TAB 5: BENEFITS ==================== */}
            {activeTab === "benefits" && (
              <Grid container spacing={2} key="nh-benefits" className="animate-view-enter">
                {(data.benefits ?? []).map((b, idx) => {
                  const active = ["eligible", "enrolled"].includes(b.status);
                  return (
                    <Grid size={{ xs: 12, sm: 6, lg: 4 }} key={idx}>
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2.75,
                          height: "100%",
                          borderRadius: "22px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 2,
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                          <Box
                            sx={{
                              width: 42,
                              height: 42,
                              borderRadius: "14px",
                              bgcolor: active ? "#604320" : "rgba(212,175,55,0.16)",
                              color: active ? "#F0D588" : "#C89B3C",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Gift size={20} />
                          </Box>
                          <Chip
                            size="small"
                            label={BENEFIT_STATUS_LABELS[b.status] ?? b.status}
                            sx={{
                              bgcolor: active ? "#604320" : "rgba(212,175,55,0.16)",
                              color: active
                                ? "#F0D588"
                                : isDark
                                ? "#F0D588"
                                : "#8C6D23",
                              fontWeight: 600,
                            }}
                          />
                        </Stack>

                        <Box>
                          <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
                            {b.name}
                          </Typography>
                          <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
                            {b.eligibleDate
                              ? `เริ่มใช้สิทธิ์วันที่ ${formatThaiDate(b.eligibleDate)}`
                              : b.note || BENEFIT_STATUS_LABELS[b.status] || b.status}
                          </Typography>
                        </Box>
                      </Paper>
                    </Grid>
                  );
                })}
              </Grid>
            )}
          </>
        ) : null}
      </Stack>

      {/* Floating Bottom-Right AI Buddy Toggle Pill */}
      <ButtonBase
        onClick={() => setAiOpen((v) => !v)}
        aria-label={aiOpen ? "ปิดแชท AI Buddy" : "ถาม AI Buddy"}
        sx={{
          position: "fixed",
          right: { xs: 16, md: 28 },
          bottom: { xs: 88, md: 28 },
          zIndex: 1210,
          px: 2.25,
          py: 1.25,
          borderRadius: 9999,
          display: "flex",
          alignItems: "center",
          gap: 1,
          fontFamily: "inherit",
          background: isDark
            ? "linear-gradient(135deg, #E6C567 0%, #C89B3C 100%)"
            : "linear-gradient(135deg, #604320 0%, #956832 100%)",
          color: isDark ? "#362612" : "#F5DF99",
          border: isDark
            ? "1px solid rgba(255, 245, 210, 0.55)"
            : "1px solid rgba(212, 175, 55, 0.55)",
          boxShadow: isDark
            ? "0 14px 32px -6px rgba(212, 175, 55, 0.45), 0 4px 12px rgba(0,0,0,0.4)"
            : "0 16px 34px -8px rgba(54, 38, 18, 0.5), 0 0 0 1px rgba(255,255,255,0.22) inset",
          transition:
            "transform 180ms cubic-bezier(0.22,1,0.36,1), box-shadow 180ms ease",
          "&:hover": {
            transform: "translateY(-2px) scale(1.02)",
            boxShadow: isDark
              ? "0 18px 36px -6px rgba(212, 175, 55, 0.58), 0 6px 16px rgba(0,0,0,0.45)"
              : "0 20px 38px -8px rgba(54, 38, 18, 0.6), 0 0 0 1px rgba(240,213,136,0.45) inset",
          },
          "&:active": {
            transform: "translateY(0) scale(0.98)",
          },
        }}
      >
        {aiOpen ? <X size={18} /> : <Bot size={18} />}
        <Typography
          component="span"
          sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1 }}
        >
          {aiOpen ? "ปิดแชท" : "ถาม AI Buddy"}
        </Typography>
      </ButtonBase>

      {/* AI Onboarding Buddy Floating Corner Popup */}
      <PortalAiBuddy
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        data={data}
        lightPhone={lightSurface}
        standalone
        placement="corner"
        uploadedDocsCount={docsSent - docsApproved}
        onNavigateTab={onSelectTab}
      />

      {/* Document Upload & Mistral OCR Modal */}
      <PortalDocOcrModal
        open={Boolean(ocrDocName)}
        docName={ocrDocName}
        employeeName={data?.name ?? employeeLabel}
        lightPhone={lightSurface}
        standalone
        onClose={() => setOcrDocName(null)}
        onSubmitFile={submitFile}
      />

      {/* QR Code Dialog to open on real phone */}
      <Dialog open={qrOpen} onClose={() => setQrOpen(false)} maxWidth="xs" fullWidth>
        <DialogContent sx={{ p: 2.5, bgcolor: "#372712" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5, color: "#FFF" }}>
            <Typography sx={{ fontSize: 15, fontWeight: 700 }}>
              ใช้งานต่อบนมือถือจริง
            </Typography>
            <IconButton size="small" onClick={() => setQrOpen(false)} sx={{ color: "#FFF" }}>
              <X size={18} />
            </IconButton>
          </Stack>
          <Box sx={{ display: "flex", justifyContent: "center" }}>
            <PortalQrCard
              employeeId={employeeId}
              employeeLabel={data?.name ?? employeeLabel}
              onOpenAiDemo={() => {
                setQrOpen(false);
                setAiOpen(true);
              }}
              onOpenDocsDemo={() => {
                setQrOpen(false);
                onSelectTab("docs");
              }}
            />
          </Box>
          <Button
            component={Link}
            href={`/portal?emp=${encodeURIComponent(employeeId)}`}
            target="_blank"
            fullWidth
            variant="outlined"
            endIcon={<ExternalLink size={14} />}
            sx={{ mt: 1.5, color: "#F0D588", borderColor: "rgba(212,175,55,0.4)" }}
          >
            เปิดหน้าพอร์ทัลเต็มจอ (/portal)
          </Button>
        </DialogContent>
      </Dialog>

      {/* Toast */}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3200}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Paper
          sx={{
            px: 2.5,
            py: 1.25,
            borderRadius: 9999,
            bgcolor: "#442F17",
            backgroundImage: "none",
            color: "#FFFFFF",
            border: "1px solid rgba(212,175,55,0.45)",
            display: "flex",
            alignItems: "center",
            gap: 1,
          }}
        >
          <Sparkles size={15} color="#F0D588" />
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{toast}</Typography>
          <ButtonBase
            onClick={() => onSelectTab("docs")}
            sx={{ ml: 0.5, color: "#F0D588", display: "none" }}
          >
            <ArrowRight size={14} />
          </ButtonBase>
        </Paper>
      </Snackbar>
    </Box>
  );
}
