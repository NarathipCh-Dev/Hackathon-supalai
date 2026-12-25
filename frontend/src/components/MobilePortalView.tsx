"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Avatar,
  Box,
  Button,
  ButtonBase,
  Chip,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  Sparkles,
  CheckCircle2,
  Circle,
  MapPin,
  Shirt,
  Car,
  Clock,
  FileText,
  Gift,
  Users,
  RefreshCw,
  Home,
  CalendarDays,
  Backpack,
  ExternalLink,
  Sun,
  Moon,
  AlertCircle,
  CheckCheck,
  ShieldCheck,
  ScanLine,
  Bot,
  Download,
} from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { downloadBlankDocumentForm } from "@/lib/blankFormDownload";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  STATUS_LABELS,
  type PortalHireSummary,
  type PortalHomeData,
} from "@/lib/types";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";
import { PortalAiBuddy, type PortalTabId } from "./PortalAiBuddy";
import {
  PortalDocOcrModal,
  type OcrSubmissionRecord,
} from "./PortalDocOcrModal";
import { PortalQrCard } from "./PortalQrCard";

type PortalTab = PortalTabId;

interface MobilePortalViewProps {
  standalone?: boolean;
  clockKey?: string;
  onChanged?: () => void;
}

export function MobilePortalView({
  standalone = false,
  clockKey,
  onChanged,
}: MobilePortalViewProps) {
  const theme = useTheme();
  const outerDark = theme.palette.mode === "dark";

  const [portalHires, setPortalHires] = useState<PortalHireSummary[]>([]);
  const [employeeId, setEmployeeId] = useState<string>("");
  const [tab, setTab] = useState<PortalTab>("home");
  const [lightPhone, setLightPhone] = useState(true);
  const [data, setData] = useState<PortalHomeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittingTaskId, setSubmittingTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Feature 1 states: AI Buddy + OCR Document Scanner + notices
  const [aiOpen, setAiOpen] = useState(false);
  const [ocrDoc, setOcrDoc] = useState<{
    code: string;
    name: string;
    existingRecord?: OcrSubmissionRecord | null;
  } | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);

  // Fetch real portal-enabled hires from DB (instead of hardcoded 3 demo hires)
  useEffect(() => {
    let active = true;
    const urlEmp =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("emp")?.trim() || ""
        : "";

    async function loadHires() {
      let list: PortalHireSummary[] = [];
      try {
        const res = await fetch("/api/portal-hires", { cache: "no-store" });
        if (res.ok) {
          list = (await res.json()) as PortalHireSummary[];
        }
      } catch {
        try {
          list = await api.getPortalHires();
        } catch {
          list = [];
        }
      }
      if (!active) return;
      setPortalHires(list);
      if (urlEmp) {
        setEmployeeId(urlEmp);
      } else if (list.length > 0) {
        setEmployeeId((prev) => prev || list[0].employeeId);
      }
    }
    loadHires();
    return () => {
      active = false;
    };
  }, [clockKey]);

  const {
    containerRef: tabBarRef,
    indicatorRef: tabIndicatorRef,
    setItemRef: setTabRef,
  } = useLiquidIndicator<PortalTab>(tab, {
    axis: "x",
    leadStiffness: 330,
    leadDamping: 29,
    trailStiffness: 120,
    trailDamping: 18,
    squashFactor: 0.28,
    rebindKey: `${standalone}-${Boolean(data)}`,
  });

  function showNotice(msg: string) {
    setDownloadedNotice(msg);
    window.setTimeout(() => setDownloadedNotice(null), 3200);
  }

  async function loadPortal(empId: string) {
    if (!empId) return;
    setLoading(true);
    setError(null);
    try {
      const proxyRes = await fetch(
        `/api/portal-home?emp=${encodeURIComponent(empId)}`,
        { cache: "no-store" }
      );
      if (proxyRes.ok) {
        const json = (await proxyRes.json()) as PortalHomeData;
        setData(json);
      } else {
        const errBody = await proxyRes.json().catch(() => ({}));
        throw new Error(
          (errBody as { error?: string }).error ||
            `โหลดพอร์ทัลไม่สำเร็จ (${proxyRes.status})`
        );
      }
    } catch {
      try {
        const res = await api.getPortalHome(empId);
        setData(res);
      } catch (err) {
        setData(null);
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (employeeId) loadPortal(employeeId);
  }, [employeeId, clockKey]);

  async function handleSubmitDocument(docCode: string, record: OcrSubmissionRecord) {
    if (!employeeId) return;
    const payload = {
      employeeId,
      docCode,
      fileName: record.fileName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      ocrResult: {
        confidence: record.confidence,
        extractedAt: record.extractedAt,
        fields: record.fields,
      },
    };
    try {
      const res = await fetch("/api/portal-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error((errBody as { error?: string }).error || "ส่งเอกสารไม่สำเร็จ");
      }
      showNotice(`ส่งเอกสาร "${record.docName}" ให้ HR ตรวจแล้ว`);
      await loadPortal(employeeId);
      onChanged?.();
    } catch {
      try {
        await api.submitPortalDocument(employeeId, docCode, {
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          sizeBytes: payload.sizeBytes,
          ocrResult: payload.ocrResult,
        });
        showNotice(`ส่งเอกสาร "${record.docName}" ให้ HR ตรวจแล้ว`);
        await loadPortal(employeeId);
        onChanged?.();
      } catch (err) {
        showNotice((err as Error).message);
      }
    }
  }

  async function handleCompleteMyTask(taskId: string, title: string) {
    if (!employeeId) return;
    setSubmittingTaskId(taskId);
    try {
      const res = await fetch("/api/portal-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, taskId }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error((errBody as { error?: string }).error || "ปิดงานไม่สำเร็จ");
      }
      showNotice(`ยืนยัน "${title}" เรียบร้อย — ปลดล็อกขั้นตอนถัดไปแล้ว`);
      await loadPortal(employeeId);
      onChanged?.();
    } catch {
      try {
        await api.completePortalTask(employeeId, taskId);
        showNotice(`ยืนยัน "${title}" เรียบร้อย — ปลดล็อกขั้นตอนถัดไปแล้ว`);
        await loadPortal(employeeId);
        onChanged?.();
      } catch (err) {
        showNotice((err as Error).message);
      }
    } finally {
      setSubmittingTaskId(null);
    }
  }

  const preparedDone = data?.preparedForYou?.filter((p) => p.done).length ?? 0;
  const preparedTotal = data?.preparedForYou?.length ?? 0;
  const readyPct =
    preparedTotal > 0 ? Math.round((preparedDone / preparedTotal) * 100) : 0;

  const docsApprovedCount =
    data?.documents?.filter((d) =>
      ["verified", "approved", "waived"].includes(d.status)
    ).length ?? 0;
  const docsSubmittedCount =
    data?.documents?.filter((d) =>
      ["submitted", "under_review"].includes(d.status)
    ).length ?? 0;
  const docsTotal = data?.documents?.length ?? 0;

  const activeHireMeta =
    portalHires.find((h) => h.employeeId === employeeId) ?? {
      employeeId,
      name: data?.name ?? employeeId,
      nickname: data?.name?.split(" ")[0] ?? employeeId,
      employmentType: "",
      workMode: "",
      status: data?.status ?? "",
      startDate: data?.startDate ?? "",
      position: "พนักงานใหม่",
      orgUnit: null,
    };

  const bringList: string[] = Array.isArray(data?.day1?.bring)
    ? data.day1.bring
    : typeof data?.day1?.bring === "string" && data.day1.bring.trim()
    ? data.day1.bring
        .split(/[,、\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const phoneBg = lightPhone ? "#F6F4EF" : "#07101E";
  const cardSx = lightPhone
    ? {
        bgcolor: "#FFFFFF",
        border: "1px solid rgba(13, 37, 69, 0.08)",
        boxShadow: "0 2px 12px -4px rgba(13, 37, 69, 0.06)",
      }
    : {
        bgcolor: "rgba(14, 28, 51, 0.92)",
        border: "1px solid rgba(212, 175, 55, 0.18)",
      };
  const softTileBg = lightPhone ? "#F6F4EF" : "rgba(255,255,255,0.05)";
  const strongColor = lightPhone ? "#0D2545" : "#FFFFFF";
  const mutedColor = lightPhone ? "#637082" : "#94A3B8";

  const phoneBody = (
    <Box
      className={standalone ? undefined : "phone-mockup-frame"}
      sx={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        minHeight: standalone ? "100vh" : undefined,
        width: "100%",
        bgcolor: phoneBg,
        color: strongColor,
        transition: "background-color 280ms ease, color 280ms ease",
      }}
    >
      {/* iOS Status Bar + Dynamic Island (Desktop Preview Only) */}
      {!standalone && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            flexShrink: 0,
            px: 3.5,
            pt: 1.5,
            pb: 0.75,
            fontSize: 11,
            fontWeight: 600,
            bgcolor: phoneBg,
            color: strongColor,
          }}
        >
          <span className="tabular-nums">9:41</span>
          <Box
            sx={{
              height: 22,
              width: 88,
              borderRadius: 99,
              bgcolor: "#091220",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          />
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ fontSize: 10, opacity: 0.85 }}>
            <span>5G</span>
            <Box
              sx={{
                width: 16,
                height: 10,
                borderRadius: "3px",
                border: "1px solid currentColor",
                p: "1px",
              }}
            >
              <Box sx={{ width: "100%", height: "100%", borderRadius: "1px", bgcolor: "currentColor" }} />
            </Box>
          </Stack>
        </Stack>
      )}

      {/* Sticky Top App Header */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          flexShrink: 0,
          px: 2.5,
          py: 1.5,
          backdropFilter: "blur(20px)",
          bgcolor: lightPhone ? "rgba(246,244,239,0.9)" : "rgba(7,16,30,0.9)",
          borderBottom: lightPhone
            ? "1px solid rgba(13,37,69,0.06)"
            : "1px solid rgba(212,175,55,0.14)",
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25}>
          <Avatar
            sx={{
              width: 32,
              height: 32,
              fontSize: 11,
              fontWeight: 800,
              bgcolor: "#0D2545",
              color: "#F0D588",
              border: "1px solid rgba(212,175,55,0.4)",
            }}
          >
            SP
          </Avatar>
          <Box sx={{ lineHeight: 1.15 }}>
            <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: strongColor }}>
              Supalai Welcome
            </Typography>
            <Typography
              sx={{
                fontSize: 10.5,
                fontWeight: 600,
                color: lightPhone ? "#9A7422" : "#E6C567",
              }}
            >
              พอร์ทัลพนักงานใหม่
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={0.75}>
          <IconButton
            size="small"
            onClick={() => setLightPhone((v) => !v)}
            sx={{
              width: 32,
              height: 32,
              bgcolor: lightPhone ? "#FFFFFF" : "rgba(255,255,255,0.1)",
              color: lightPhone ? "#0D2545" : "#F0D588",
              border: lightPhone ? "1px solid rgba(13,37,69,0.1)" : "none",
            }}
          >
            {lightPhone ? <Moon size={14} /> : <Sun size={14} />}
          </IconButton>
          <IconButton
            size="small"
            onClick={() => loadPortal(employeeId)}
            sx={{
              width: 32,
              height: 32,
              bgcolor: lightPhone ? "#FFFFFF" : "rgba(255,255,255,0.1)",
              color: lightPhone ? "#0D2545" : "#FFFFFF",
              border: lightPhone ? "1px solid rgba(13,37,69,0.1)" : "none",
            }}
          >
            <RefreshCw size={14} />
          </IconButton>
        </Stack>
      </Stack>

      {/* Quick Demo Switcher on Standalone /portal (Live from DB) */}
      {standalone && portalHires.length > 0 && (
        <Stack
          direction="row"
          spacing={0.75}
          sx={{ overflowX: "auto", px: 2.5, pt: 1.5, pb: 0.5 }}
        >
          {portalHires.map((h) => (
            <Chip
              key={h.employeeId}
              clickable
              size="small"
              label={h.nickname || h.name}
              onClick={() => setEmployeeId(h.employeeId)}
              sx={{
                fontSize: 12,
                bgcolor:
                  employeeId === h.employeeId
                    ? "#0D2545"
                    : lightPhone
                    ? "#FFFFFF"
                    : "rgba(255,255,255,0.1)",
                color:
                  employeeId === h.employeeId
                    ? "#F0D588"
                    : lightPhone
                    ? "#526075"
                    : "#CBD5E1",
                border:
                  employeeId === h.employeeId
                    ? "1px solid rgba(212,175,55,0.4)"
                    : "1px solid rgba(13,37,69,0.1)",
              }}
            />
          ))}
        </Stack>
      )}

      {/* Scrollable Mobile Content */}
      <Box sx={{ flex: 1, overflowY: "auto", px: 2, pt: 1.75, pb: 12 }}>
        {!employeeId && portalHires.length === 0 ? (
          <Paper sx={{ borderRadius: "24px", p: 3, textAlign: "center", ...cardSx }}>
            <AlertCircle size={36} color="#C89B3C" style={{ margin: "0 auto" }} />
            <Typography sx={{ mt: 1.5, fontSize: 15, fontWeight: 700, color: strongColor }}>
              ยังไม่มีพนักงานที่เปิดพอร์ทัล
            </Typography>
            <Typography sx={{ mt: 0.75, fontSize: 12.5, color: mutedColor }}>
              นำเข้าพนักงานจาก Manpower แล้วให้ HR กด &ldquo;ยืนยัน &amp; สร้างแผน&rdquo; เพื่อเปิดบัญชีพอร์ทัลอัตโนมัติครับ
            </Typography>
          </Paper>
        ) : error ? (
          <Paper sx={{ borderRadius: "24px", p: 3, textAlign: "center", ...cardSx }}>
            <AlertCircle size={36} color="#C89B3C" style={{ margin: "0 auto" }} />
            <Typography sx={{ mt: 1.5, fontSize: 15, fontWeight: 700, color: strongColor }}>
              {error}
            </Typography>
            <Typography sx={{ mt: 0.75, fontSize: 12.5, color: mutedColor }}>
              บัญชีพอร์ทัลจะเปิดใช้งานอัตโนมัติทันทีที่ HR กด &ldquo;ยืนยันสร้างแผน&rdquo; ให้พนักงานคนนี้ครับ
            </Typography>
          </Paper>
        ) : loading && !data ? (
          <Stack spacing={1.5}>
            <Skeleton variant="rounded" height={160} sx={{ borderRadius: "26px" }} />
            <Skeleton variant="rounded" height={90} sx={{ borderRadius: "18px" }} />
            <Skeleton variant="rounded" height={130} sx={{ borderRadius: "18px" }} />
          </Stack>
        ) : data ? (
          <Stack
            key={`${employeeId}-${tab}`}
            spacing={1.75}
            className="animate-view-enter"
          >
            {/* TAB 1: HOME */}
            {tab === "home" && (
              <>
                <Box className="talmo-hero-card" sx={{ p: 2.5, borderRadius: "26px" }}>
                  <Stack direction="row" justifyContent="space-between" spacing={1.5}>
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                        <Chip
                          size="small"
                          label={STATUS_LABELS[data.status] ?? data.status}
                          sx={{
                            height: 22,
                            fontSize: 10.5,
                            bgcolor: "rgba(212,175,55,0.2)",
                            color: "#F5DF99",
                            border: "1px solid rgba(212,175,55,0.3)",
                          }}
                        />
                        {data.isSimulatedClock && data.today && (
                          <Chip
                            size="small"
                            label={`เวลาจำลอง: ${formatThaiDate(data.today)}`}
                            sx={{
                              height: 22,
                              fontSize: 10,
                              bgcolor: "rgba(245,158,11,0.28)",
                              color: "#FDE68A",
                            }}
                          />
                        )}
                      </Stack>
                      <Typography sx={{ mt: 1.25, fontSize: 22, fontWeight: 700, color: "#FFF" }}>
                        สวัสดี, {data.name.split(" ")[0]}
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: "#B8C7DC" }}>
                        วันเริ่มงาน {formatThaiDate(data.startDate)}
                      </Typography>
                    </Box>

                    <Box
                      sx={{
                        flexShrink: 0,
                        px: 1.75,
                        py: 1.25,
                        borderRadius: "16px",
                        border: "1px solid rgba(240,213,136,0.3)",
                        bgcolor: "rgba(255,255,255,0.07)",
                        textAlign: "center",
                      }}
                    >
                      <Typography
                        className="tabular-nums"
                        sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color: "#F5DF99" }}
                      >
                        {data.daysToStart > 0
                          ? `D-${data.daysToStart}`
                          : data.daysToStart === 0
                          ? "วันนี้!"
                          : `D+${Math.abs(data.daysToStart)}`}
                      </Typography>
                      <Typography sx={{ mt: 0.5, fontSize: 10, color: "rgba(255,255,255,0.75)" }}>
                        {data.daysToStart > 0 ? `อีก ${data.daysToStart} วัน` : "เริ่มงานแล้ว"}
                      </Typography>
                    </Box>
                  </Stack>

                  <Box sx={{ mt: 2, p: 1.5, borderRadius: "16px", bgcolor: "rgba(0,0,0,0.25)" }}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      sx={{ mb: 0.75, fontSize: 12 }}
                    >
                      <span style={{ color: "rgba(255,255,255,0.8)" }}>
                        บริษัทเตรียมพร้อมให้คุณแล้ว
                      </span>
                      <span
                        className="tabular-nums"
                        style={{ fontWeight: 700, color: "#F5DF99" }}
                      >
                        {readyPct}% ({preparedDone}/{preparedTotal})
                      </span>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={readyPct}
                      sx={{
                        height: 8,
                        borderRadius: 99,
                        bgcolor: "rgba(255,255,255,0.15)",
                        "& .MuiLinearProgress-bar": {
                          borderRadius: 99,
                          background: "linear-gradient(90deg, #C89B3C, #F5DF99)",
                        },
                      }}
                    />
                  </Box>
                </Box>

                {/* Manager & Buddy */}
                <Grid container spacing={1.25}>
                  <Grid size={6}>
                    <Paper sx={{ p: 1.75, borderRadius: "18px", height: "100%", ...cardSx }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: lightPhone ? "#9A7422" : "#E6C567", fontSize: 11, fontWeight: 600 }}>
                        <Users size={14} />
                        <span>หัวหน้างานของคุณ</span>
                      </Stack>
                      <Typography sx={{ mt: 0.75, fontSize: 13.5, fontWeight: 700, color: strongColor }}>
                        {data.manager || "กำลังยืนยัน"}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={6}>
                    <Paper sx={{ p: 1.75, borderRadius: "18px", height: "100%", ...cardSx }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: lightPhone ? "#9A7422" : "#E6C567", fontSize: 11, fontWeight: 600 }}>
                        <Sparkles size={14} />
                        <span>Buddy พี่เลี้ยง</span>
                      </Stack>
                      <Typography sx={{ mt: 0.75, fontSize: 13.5, fontWeight: 700, color: strongColor }}>
                        {data.buddy || "กำลังจับคู่ให้คุณ"}
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>

                {/* Quick Jump Shortcuts */}
                <Grid container spacing={1.25}>
                  <Grid size={6}>
                    <ButtonBase
                      onClick={() => setTab("day1")}
                      sx={{
                        width: "100%",
                        p: 1.75,
                        borderRadius: "18px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        textAlign: "left",
                        ...cardSx,
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: strongColor }}>
                          ข้อมูลวันแรก
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: mutedColor }}>
                          {data.day1?.arrivalTime
                            ? `เข้างาน ${data.day1.arrivalTime.slice(0, 5)} น.`
                            : "จุดนัดพบ · แต่งกาย"}
                        </Typography>
                      </Box>
                      <MapPin size={19} color="#C89B3C" />
                    </ButtonBase>
                  </Grid>
                  <Grid size={6}>
                    <ButtonBase
                      onClick={() => setTab("docs")}
                      sx={{
                        width: "100%",
                        p: 1.75,
                        borderRadius: "18px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        textAlign: "left",
                        ...cardSx,
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: strongColor }}>
                          เอกสาร ({docsApprovedCount}/{docsTotal})
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: mutedColor }}>
                          {docsSubmittedCount > 0
                            ? `รอ HR ตรวจ ${docsSubmittedCount} รายการ`
                            : "ดูรายการที่ต้องเตรียม"}
                        </Typography>
                      </Box>
                      <FileText size={19} color="#C89B3C" />
                    </ButtonBase>
                  </Grid>
                </Grid>

                {/* My Tasks (NH_UPLOAD_DOCS etc.) — unlocks PAYROLL_SETUP */}
                {data.myTasks && data.myTasks.length > 0 && (
                  <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.25 }}>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <FileText size={16} color="#C89B3C" />
                        <Typography sx={{ fontSize: 14, fontWeight: 700, color: strongColor }}>
                          สิ่งที่คุณต้องทำ
                        </Typography>
                      </Stack>
                      <Chip
                        size="small"
                        label={`${data.myTasks.filter((t) => t.status === "done").length}/${data.myTasks.length}`}
                        sx={{
                          height: 22,
                          fontSize: 11,
                          bgcolor: lightPhone ? "rgba(13,37,69,0.07)" : "rgba(212,175,55,0.2)",
                          color: lightPhone ? "#0D2545" : "#F0D588",
                        }}
                      />
                    </Stack>
                    <Stack spacing={1}>
                      {data.myTasks.map((mt) => {
                        const isDone = mt.status === "done" || mt.status === "skipped";
                        return (
                          <Stack
                            key={mt.id}
                            spacing={1}
                            sx={{ p: 1.5, borderRadius: "14px", bgcolor: softTileBg }}
                          >
                            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                              <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
                                {isDone ? (
                                  <CheckCircle2 size={18} color="#16A34A" />
                                ) : (
                                  <Circle size={18} color="#C89B3C" />
                                )}
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography
                                    sx={{
                                      fontSize: 13,
                                      fontWeight: 600,
                                      color: isDone ? mutedColor : strongColor,
                                      textDecoration: isDone ? "line-through" : "none",
                                    }}
                                  >
                                    {mt.title}
                                  </Typography>
                                  <Typography sx={{ fontSize: 11, color: mutedColor }}>
                                    ครบกำหนด {formatThaiDate(mt.dueDate)}
                                    {mt.code === "NH_UPLOAD_DOCS" && !isDone
                                      ? " · ปลดล็อกงาน Payroll หลังส่งครบ"
                                      : ""}
                                  </Typography>
                                </Box>
                              </Stack>
                            </Stack>
                            {!isDone && (
                              <Stack direction="row" spacing={1}>
                                {mt.code === "NH_UPLOAD_DOCS" && (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={() => setTab("docs")}
                                    sx={{ fontSize: 11.5 }}
                                  >
                                    ไปอัปโหลดเอกสาร
                                  </Button>
                                )}
                                <Button
                                  size="small"
                                  variant="contained"
                                  disabled={submittingTaskId === mt.id}
                                  onClick={() => handleCompleteMyTask(mt.id, mt.title)}
                                  sx={{
                                    fontSize: 11.5,
                                    background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                                    color: "#08182E",
                                    fontWeight: 700,
                                  }}
                                >
                                  {submittingTaskId === mt.id ? "กำลังบันทึก..." : "ยืนยันทำเสร็จ"}
                                </Button>
                              </Stack>
                            )}
                          </Stack>
                        );
                      })}
                    </Stack>
                  </Paper>
                )}

                {/* Prepared For You Checklist */}
                <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <CheckCheck size={16} color="#C89B3C" />
                      <Typography sx={{ fontSize: 14, fontWeight: 700, color: strongColor }}>
                        สิ่งที่บริษัทเตรียมไว้ให้คุณ
                      </Typography>
                    </Stack>
                    <Chip
                      size="small"
                      className="tabular-nums"
                      label={`${preparedDone}/${preparedTotal}`}
                      sx={{
                        height: 22,
                        fontSize: 11,
                        bgcolor: lightPhone ? "rgba(13,37,69,0.07)" : "rgba(212,175,55,0.2)",
                        color: lightPhone ? "#0D2545" : "#F0D588",
                      }}
                    />
                  </Stack>

                  <Stack spacing={1}>
                    {data.preparedForYou?.length ? (
                      data.preparedForYou.map((item, idx) => (
                        <Stack
                          key={idx}
                          direction="row"
                          alignItems="center"
                          spacing={1.25}
                          sx={{ px: 1.5, py: 1.25, borderRadius: "14px", bgcolor: softTileBg }}
                        >
                          {item.done ? (
                            <CheckCircle2 size={18} color="#C89B3C" />
                          ) : (
                            <Circle size={18} color="rgba(148,163,184,0.6)" />
                          )}
                          <Typography
                            sx={{
                              flex: 1,
                              fontSize: 13,
                              fontWeight: 500,
                              color: item.done ? strongColor : mutedColor,
                            }}
                          >
                            {item.title}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 11,
                              fontWeight: 600,
                              color: item.done
                                ? lightPhone
                                  ? "#9A7422"
                                  : "#F0D588"
                                : mutedColor,
                            }}
                          >
                            {item.done ? "พร้อมแล้ว" : "กำลังเตรียม"}
                          </Typography>
                        </Stack>
                      ))
                    ) : (
                      <Typography sx={{ py: 2, textAlign: "center", fontSize: 13, color: mutedColor }}>
                        รอ HR ยืนยันแผนงาน
                      </Typography>
                    )}
                  </Stack>
                </Paper>
              </>
            )}

            {/* TAB 2: DAY 1 & TIMELINE */}
            {tab === "day1" && (
              <>
                <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: strongColor }}>
                      คู่มือเริ่มงานวันแรก (Day 1)
                    </Typography>
                    <Chip
                      size="small"
                      label={formatThaiDate(data.startDate)}
                      sx={{ bgcolor: "#0D2545", color: "#F0D588", fontSize: 11 }}
                    />
                  </Stack>

                  {data.day1 ? (
                    <Stack spacing={1.25}>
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
                            <Stack
                              key={row.label}
                              direction="row"
                              spacing={1.5}
                              alignItems="flex-start"
                              sx={{ p: 1.5, borderRadius: "16px", bgcolor: softTileBg }}
                            >
                              <Box
                                sx={{
                                  width: 36,
                                  height: 36,
                                  flexShrink: 0,
                                  borderRadius: "12px",
                                  bgcolor: "#0D2545",
                                  color: "#F0D588",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Icon size={16} />
                              </Box>
                              <Box>
                                <Typography sx={{ fontSize: 11, fontWeight: 600, color: mutedColor }}>
                                  {row.label}
                                </Typography>
                                <Typography sx={{ mt: 0.25, fontSize: 13.5, fontWeight: 600, color: strongColor }}>
                                  {row.value}
                                </Typography>
                              </Box>
                            </Stack>
                          );
                        })}

                      {bringList.length > 0 && (
                        <Box sx={{ p: 1.5, borderRadius: "16px", bgcolor: softTileBg }}>
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ color: lightPhone ? "#9A7422" : "#F0D588", fontSize: 12, fontWeight: 700 }}>
                            <Backpack size={15} />
                            <span>สิ่งที่ต้องนำมาในวันแรก</span>
                          </Stack>
                          <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5, fontSize: 13, color: strongColor }}>
                            {bringList.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </Box>
                        </Box>
                      )}
                    </Stack>
                  ) : (
                    <Typography sx={{ py: 3, textAlign: "center", fontSize: 13, color: mutedColor }}>
                      กำลังจัดเตรียมข้อมูลวันแรกให้คุณ
                    </Typography>
                  )}
                </Paper>

                <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                  <Typography sx={{ mb: 2, fontSize: 15, fontWeight: 700, color: strongColor }}>
                    เส้นทาง 119 วันของคุณ
                  </Typography>
                  {data.timeline && data.timeline.length > 0 ? (
                    <Stack spacing={2} sx={{ position: "relative", pl: 3.5 }}>
                      <Box
                        sx={{
                          position: "absolute",
                          left: 11,
                          top: 8,
                          bottom: 8,
                          width: 2,
                          bgcolor: "rgba(212,175,55,0.32)",
                        }}
                      />
                      {data.timeline.map((m, idx) => (
                        <Stack
                          key={m.code}
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          spacing={1.5}
                          sx={{ position: "relative" }}
                        >
                          <Box
                            sx={{
                              position: "absolute",
                              left: -28,
                              top: 2,
                              width: 24,
                              height: 24,
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 10,
                              fontWeight: 700,
                              bgcolor: m.done ? "#C89B3C" : "#0D2545",
                              color: m.done ? "#08182E" : "#F0D588",
                              border: "2px solid rgba(212,175,55,0.35)",
                            }}
                          >
                            {idx + 1}
                          </Box>
                          <Box>
                            <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: strongColor }}>
                              {m.name}
                            </Typography>
                            <Typography sx={{ fontSize: 11.5, color: mutedColor }}>
                              {m.done ? "ผ่านหมุดหมายนี้แล้ว" : "กำหนดการตามแผน"}
                            </Typography>
                          </Box>
                          <Typography className="tabular-nums" sx={{ fontSize: 11.5, color: mutedColor, flexShrink: 0 }}>
                            {formatThaiDate(m.dueDate)}
                          </Typography>
                        </Stack>
                      ))}
                    </Stack>
                  ) : (
                    <Typography sx={{ py: 2, textAlign: "center", fontSize: 13, color: mutedColor }}>
                      ยังไม่มีข้อมูลไทม์ไลน์
                    </Typography>
                  )}
                </Paper>
              </>
            )}

            {/* TAB 3: DOCUMENTS + MISTRAL OCR SCANNER */}
            {tab === "docs" && (
              <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Box>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: strongColor }}>
                      เอกสารที่ต้องเตรียมส่ง
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: mutedColor }}>
                      อนุมัติแล้ว {docsApprovedCount} · รอ HR ตรวจ {docsSubmittedCount} (ทั้งหมด {docsTotal})
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    icon={<ScanLine size={13} />}
                    label="Mistral OCR"
                    sx={{
                      height: 24,
                      fontSize: 10.5,
                      bgcolor: "#0D2545",
                      color: "#F0D588",
                      "& .MuiChip-icon": { color: "#F0D588" },
                    }}
                  />
                </Stack>
                <Stack spacing={1.25}>
                  {data.documents?.map((d, i) => {
                    const isSubmitted = ["submitted", "under_review"].includes(d.status);
                    const isApproved = ["verified", "approved", "waived"].includes(d.status);
                    const isRejected = d.status === "rejected";
                    const ok = isApproved || isSubmitted;
                    const ocrConf = d.latestFile?.ocrResult?.confidence;
                    const existingRecord: OcrSubmissionRecord | null =
                      d.latestFile?.ocrResult
                        ? {
                            docName: d.name,
                            fileName: d.latestFile.fileName,
                            mimeType: d.latestFile.mimeType || "image/jpeg",
                            sizeBytes: 1024,
                            confidence: d.latestFile.ocrResult.confidence ?? 0,
                            extractedAt: d.latestFile.uploadedAt
                              ? formatThaiDate(d.latestFile.uploadedAt)
                              : "",
                            fields: d.latestFile.ocrResult.fields ?? [],
                          }
                        : null;
                    return (
                      <Box key={d.code || i} sx={{ p: 1.75, borderRadius: "16px", bgcolor: softTileBg }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: strongColor }}>
                              {d.name}
                            </Typography>
                            {isRejected && d.rejectReason && (
                              <Typography sx={{ mt: 0.25, fontSize: 11.5, color: "#E11D48", fontWeight: 600 }}>
                                HR ตีกลับ: {d.rejectReason}
                              </Typography>
                            )}
                            {d.latestFile ? (
                              <Typography sx={{ mt: 0.25, fontSize: 11, color: lightPhone ? "#9A7422" : "#F0D588" }}>
                                ส่งแล้ว: {d.latestFile.fileName}
                                {ocrConf ? ` (OCR ${ocrConf}%)` : ""}
                              </Typography>
                            ) : d.dueDate ? (
                              <Typography sx={{ mt: 0.25, fontSize: 11.5, color: mutedColor }}>
                                ส่งภายใน {formatThaiDate(d.dueDate)}
                              </Typography>
                            ) : null}
                          </Box>
                          <Chip
                            size="small"
                            label={DOC_STATUS_LABELS[d.status] ?? d.status}
                            sx={{
                              height: 24,
                              fontSize: 11,
                              flexShrink: 0,
                              bgcolor: isRejected
                                ? "rgba(244,63,94,0.18)"
                                : ok
                                ? "#0D2545"
                                : "rgba(212,175,55,0.18)",
                              color: isRejected
                                ? "#BE123C"
                                : ok
                                ? "#F0D588"
                                : lightPhone
                                ? "#8C6D23"
                                : "#F0D588",
                            }}
                          />
                        </Stack>

                        <Stack
                          direction="row"
                          spacing={0.85}
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{ mt: 1.25 }}
                        >
                          <ButtonBase
                            onClick={() => {
                              downloadBlankDocumentForm({
                                docName: d.name,
                                employeeName: data.name,
                                dueDateLabel: d.dueDate
                                  ? formatThaiDate(d.dueDate)
                                  : undefined,
                              });
                              showNotice(`ดาวน์โหลดแบบฟอร์ม "${d.name}" แล้ว`);
                            }}
                            sx={{
                              px: 1.25,
                              py: 0.65,
                              borderRadius: 9999,
                              fontSize: 11,
                              fontWeight: 600,
                              fontFamily: "inherit",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 0.55,
                              flexShrink: 0,
                              bgcolor: lightPhone
                                ? "#FFFFFF"
                                : "rgba(255,255,255,0.08)",
                              color: lightPhone ? "#0D2545" : "#E6C567",
                              border: lightPhone
                                ? "1px solid rgba(13,37,69,0.16)"
                                : "1px solid rgba(212,175,55,0.28)",
                              "&:hover": {
                                borderColor: "#C89B3C",
                              },
                            }}
                          >
                            <Download size={12.5} />
                            <span>โหลดเอกสารเปล่า</span>
                          </ButtonBase>

                          {(!isApproved || existingRecord) && (
                            <ButtonBase
                              onClick={() =>
                                setOcrDoc({
                                  code: d.code,
                                  name: d.name,
                                  existingRecord,
                                })
                              }
                              sx={{
                                px: 1.35,
                                py: 0.65,
                                borderRadius: 9999,
                                fontSize: 11,
                                fontWeight: 700,
                                fontFamily: "inherit",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 0.55,
                                flexShrink: 0,
                                ...(isSubmitted || isApproved
                                  ? {
                                      bgcolor: lightPhone
                                        ? "rgba(13,37,69,0.08)"
                                        : "rgba(255,255,255,0.1)",
                                      color: strongColor,
                                    }
                                  : {
                                      background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                                      color: "#08182E",
                                    }),
                              }}
                            >
                              {isSubmitted || isApproved ? (
                                <>
                                  <ShieldCheck size={12.5} />
                                  <span>{existingRecord ? "ดูผลตรวจ OCR" : "อัปโหลดใหม่"}</span>
                                </>
                              ) : (
                                <>
                                  <ScanLine size={12.5} />
                                  <span>{isRejected ? "ส่งใหม่อีกครั้ง" : "อัปโหลด / สแกน OCR"}</span>
                                </>
                              )}
                            </ButtonBase>
                          )}
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </Paper>
            )}

            {/* TAB 4: BENEFITS */}
            {tab === "benefits" && (
              <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Box>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: strongColor }}>
                      สิทธิสวัสดิการของคุณ
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: mutedColor }}>
                      แสดงสิทธิ์ที่ได้รับและวันเริ่มใช้สิทธิ์อัตโนมัติ
                    </Typography>
                  </Box>
                  <Gift size={22} color="#C89B3C" />
                </Stack>
                <Stack spacing={1.25}>
                  {data.benefits?.map((b, i) => {
                    const active = ["eligible", "enrolled"].includes(b.status);
                    return (
                      <Stack
                        key={i}
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        spacing={1.5}
                        sx={{ p: 1.75, borderRadius: "16px", bgcolor: softTileBg }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: strongColor }}>
                            {b.name}
                          </Typography>
                          <Typography sx={{ mt: 0.25, fontSize: 11.5, color: mutedColor }}>
                            {b.eligibleDate
                              ? `เริ่มใช้สิทธิ์ ${formatThaiDate(b.eligibleDate)}`
                              : b.note || BENEFIT_STATUS_LABELS[b.status] || b.status}
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          label={BENEFIT_STATUS_LABELS[b.status] ?? b.status}
                          sx={{
                            height: 24,
                            fontSize: 11,
                            bgcolor: active ? "#0D2545" : "rgba(212,175,55,0.18)",
                            color: active
                              ? "#F0D588"
                              : lightPhone
                              ? "#8C6D23"
                              : "#F0D588",
                          }}
                        />
                      </Stack>
                    );
                  })}
                </Stack>
              </Paper>
            )}
          </Stack>
        ) : null}
      </Box>

      {/* Compact Download Confirmation Toast inside Phone */}
      {downloadedNotice && (
        <Box
          className="animate-view-enter"
          sx={{
            position: standalone ? "fixed" : "absolute",
            left: 16,
            right: 16,
            bottom: 132,
            maxWidth: standalone ? 416 : undefined,
            mx: standalone ? "auto" : undefined,
            zIndex: 38,
            px: 1.75,
            py: 1,
            borderRadius: "14px",
            bgcolor: "#0D2545",
            color: "#F5DF99",
            border: "1px solid rgba(212,175,55,0.45)",
            boxShadow: "0 12px 28px -8px rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            gap: 1,
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={15} color="#F5DF99" />
          <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, color: "#FFF" }}>
            {downloadedNotice}
          </Typography>
        </Box>
      )}

      {/* Floating AI Onboarding Buddy Pill Button */}
      <ButtonBase
        onClick={() => setAiOpen(true)}
        aria-label="เปิดแชท น้องศุภา AI Buddy"
        sx={{
          position: standalone ? "fixed" : "absolute",
          right: standalone ? 16 : 16,
          bottom: 84,
          zIndex: 35,
          px: 1.75,
          py: 1,
          borderRadius: 9999,
          display: "inline-flex",
          alignItems: "center",
          gap: 0.85,
          background: "linear-gradient(135deg, #102D54 0%, #091C36 100%)",
          color: "#F5DF99",
          border: "1px solid rgba(240, 213, 136, 0.55)",
          boxShadow: "0 10px 26px -6px rgba(9, 28, 54, 0.65)",
          fontFamily: "inherit",
          transition: "transform 180ms ease",
          "&:hover": { transform: "scale(1.04)" },
        }}
      >
        <Bot size={16} />
        <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#FFF" }}>
          ถาม AI Buddy
        </Typography>
      </ButtonBase>

      {/* In-Phone AI Onboarding Buddy Chat Sheet */}
      <PortalAiBuddy
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        data={data}
        lightPhone={lightPhone}
        standalone={standalone}
        onNavigateTab={(nextTab) => setTab(nextTab)}
      />

      {/* In-Phone Document Upload & Mistral OCR Scanner Sheet */}
      <PortalDocOcrModal
        open={Boolean(ocrDoc)}
        docName={ocrDoc?.name ?? null}
        employeeName={data?.name ?? activeHireMeta.nickname}
        existingRecord={ocrDoc?.existingRecord ?? null}
        lightPhone={lightPhone}
        standalone={standalone}
        onClose={() => setOcrDoc(null)}
        onConfirmUpload={(record) => {
          if (ocrDoc) {
            void handleSubmitDocument(ocrDoc.code, record);
          }
        }}
      />

      {/* Thumb-Friendly Bottom 4-Tab Bar with Liquid Water-Flow Pill */}
      <Box
        sx={{
          position: standalone ? "fixed" : "absolute",
          left: 12,
          right: 12,
          bottom: 12,
          maxWidth: standalone ? 424 : undefined,
          mx: standalone ? "auto" : undefined,
          zIndex: 30,
          borderRadius: "26px",
          p: "6px",
          backdropFilter: "blur(20px)",
          bgcolor: lightPhone ? "rgba(255,255,255,0.95)" : "rgba(13,28,52,0.95)",
          border: lightPhone
            ? "1px solid rgba(13,37,69,0.1)"
            : "1px solid rgba(212,175,55,0.24)",
          boxShadow: lightPhone
            ? "0 12px 30px -8px rgba(13,37,69,0.22)"
            : "0 14px 34px -8px rgba(0,0,0,0.75)",
        }}
      >
        <Box
          ref={tabBarRef}
          sx={{
            position: "relative",
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "4px",
          }}
        >
          <Box
            ref={tabIndicatorRef}
            aria-hidden
            sx={{
              opacity: 0,
              pointerEvents: "none",
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              zIndex: 0,
              borderRadius: "20px",
              willChange: "transform, width",
              background: lightPhone
                ? "#0D2545"
                : "linear-gradient(90deg, #E6C567, #C89B3C)",
            }}
          />
          {(
            [
              { id: "home", label: "หน้าหลัก", icon: Home },
              { id: "day1", label: "วันแรก", icon: CalendarDays },
              { id: "docs", label: "เอกสาร", icon: FileText },
              { id: "benefits", label: "สิทธิ์", icon: Gift },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <ButtonBase
                key={item.id}
                ref={setTabRef(item.id)}
                onClick={() => setTab(item.id)}
                disableRipple
                sx={{
                  position: "relative",
                  zIndex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "2px",
                  borderRadius: "20px",
                  py: 1,
                  fontFamily: "inherit",
                  color: active
                    ? lightPhone
                      ? "#F5DF99"
                      : "#08182E"
                    : lightPhone
                    ? "#5C697C"
                    : "#94A3B8",
                }}
              >
                <Icon size={18} />
                <Typography sx={{ fontSize: 10.5, fontWeight: 600 }}>
                  {item.label}
                </Typography>
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
    </Box>
  );

  if (standalone) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          width: "100%",
          bgcolor: lightPhone ? "#ECEAE3" : "#040912",
          py: { xs: 0, sm: 3 },
        }}
      >
        <Box
          sx={{
            mx: "auto",
            maxWidth: 448,
            minHeight: { xs: "100vh", sm: 820 },
            overflow: "hidden",
            borderRadius: { xs: 0, sm: "36px" },
            boxShadow: { sm: "0 24px 64px -16px rgba(0,0,0,0.35)" },
          }}
        >
          {phoneBody}
        </Box>
      </Box>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        gap={2}
      >
        <Box>
          <Typography
            variant="h1"
            sx={{ fontSize: 28, color: outerDark ? "#FFF" : "#0D2545" }}
          >
            พอร์ทัลน้องใหม่ (Mobile App)
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: 13, color: "text.secondary" }}>
            ออกแบบสำหรับหน้าจอมือถือโดยเฉพาะ แบ่ง 4 แท็บใช้งานด้วยมือเดียว · เปิดเต็มจอได้ที่{" "}
            <Link
              href="/portal"
              target="_blank"
              style={{
                fontWeight: 600,
                color: outerDark ? "#F0D588" : "#9A7422",
                textDecoration: "underline",
              }}
            >
              /portal
            </Link>
          </Typography>
        </Box>

        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          {portalHires.map((h) => (
            <Button
              key={h.employeeId}
              size="small"
              variant={employeeId === h.employeeId ? "contained" : "outlined"}
              color="primary"
              onClick={() => setEmployeeId(h.employeeId)}
              sx={{ fontSize: 12.5 }}
            >
              {h.nickname || h.name}
            </Button>
          ))}
          <Button
            component={Link}
            href={employeeId ? `/portal?emp=${encodeURIComponent(employeeId)}` : "/portal"}
            target="_blank"
            size="small"
            variant="contained"
            color="primary"
            startIcon={<ExternalLink size={14} />}
            sx={{ fontSize: 12.5 }}
          >
            เปิดเต็มจอมือถือ
          </Button>
        </Stack>
      </Stack>

      <Box
        sx={{
          position: "relative",
          display: "flex",
          justifyContent: "center",
          overflow: "hidden",
          borderRadius: "32px",
          border: "1px solid rgba(212,175,55,0.22)",
          background:
            "linear-gradient(135deg, #0A1A32 0%, #071224 55%, #0C1D38 100%)",
          px: { xs: 2, md: 4 },
          py: 4,
          boxShadow: "0 24px 64px -16px rgba(6,16,32,0.5)",
        }}
      >
        <Box
          aria-hidden
          sx={{
            pointerEvents: "none",
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 26% 24%, rgba(212,175,55,0.22), transparent 50%), radial-gradient(circle at 78% 76%, rgba(30,78,140,0.4), transparent 52%)",
          }}
        />
        <Stack
          direction={{ xs: "column", lg: "row" }}
          spacing={4}
          alignItems="center"
          justifyContent="center"
          sx={{ position: "relative", zIndex: 1, width: "100%" }}
        >
          <Box sx={{ width: "100%", maxWidth: 394, display: "flex", justifyContent: "center" }}>
            {phoneBody}
          </Box>
          <PortalQrCard
            employeeId={employeeId || "EMP-DEMO-0001"}
            employeeLabel={activeHireMeta.name || employeeId}
            onOpenAiDemo={() => setAiOpen(true)}
            onOpenDocsDemo={() => {
              setTab("docs");
              const firstPending = data?.documents?.find(
                (d) => !["submitted", "under_review", "verified", "approved", "waived"].includes(d.status)
              );
              if (firstPending) {
                setOcrDoc({ code: firstPending.code, name: firstPending.name });
              } else if (data?.documents?.[0]) {
                setOcrDoc({ code: data.documents[0].code, name: data.documents[0].name });
              }
            }}
          />
        </Stack>
      </Box>
    </Stack>
  );
}
