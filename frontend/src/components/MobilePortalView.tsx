"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  ScanLine,
  Bot,
  Download,
} from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { downloadBlankDocumentForm } from "@/lib/blankFormDownload";
import {
  BENEFIT_STATUS_LABELS,
  EMPLOYMENT_LABELS,
  STATUS_LABELS,
  WORKMODE_LABELS,
  type NewHireSummary,
  type PortalHomeData,
} from "@/lib/types";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";
import { PORTAL_VIEW_KEY, pollWhileVisible, readView, saveView } from "@/lib/viewState";
import { PortalAiBuddy, type PortalTabId } from "./PortalAiBuddy";
import { PortalCalendarView } from "./PortalCalendarView";
import { PortalDocOcrModal } from "./PortalDocOcrModal";
import { DocStatusChip } from "./DocStatusChip";
import { BringOriginalsCard, ContactManagerCard, ParkingRequestCard } from "./PortalExtras";
import { PortalActivityBell } from "./PortalActivityBell";
import { PortalQrCard } from "./PortalQrCard";
import { PulseCheckCard } from "./PulseCheckCard";

const DEMO_HIRES = [
  { id: "EMP-DEMO-0001", short: "กิต", tag: "ประจำ · ออฟฟิศ" },
  { id: "EMP-DEMO-0002", short: "บีม", tag: "สัญญาจ้าง · ไซต์งาน" },
  { id: "EMP-DEMO-0003", short: "ฟ้า", tag: "ฝึกงาน · ออฟฟิศ" },
];

type PortalTab = PortalTabId;



interface MobilePortalViewProps {
  standalone?: boolean;
  /** รายชื่อจริงในระบบ (หลังบ้านส่งมา) ไม่มี = ใช้ 3 คนตัวอย่าง */
  hires?: NewHireSummary[];
  /** เมื่อสลับบัญชีเข้าใช้งานในนามพนักงานใหม่โดยตรง */
  forcedEmployeeId?: string | null;
  forcedEmployeeLabel?: string | null;
}

const isApproved = (status: string) => ["approved", "waived"].includes(status);
const isSent = (status: string) =>
  isApproved(status) || ["submitted", "under_review"].includes(status);

const PORTAL_STATUSES = [
  "pending_confirmation",
  "preboarding",
  "onboarding",
  "probation_extended",
  "passed",
];

export function MobilePortalView({
  standalone = false,
  hires,
  forcedEmployeeId = null,
  forcedEmployeeLabel = null,
}: MobilePortalViewProps) {
  const theme = useTheme();
  const outerDark = theme.palette.mode === "dark";

  const [employeeId, setEmployeeId] = useState(forcedEmployeeId || "EMP-DEMO-0001");
  const [tab, setTab] = useState<PortalTab>("home");
  const [lightPhone, setLightPhone] = useState(true);
  const [data, setData] = useState<PortalHomeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  // เปิดจาก QR/ลิงก์ของคนใดคนหนึ่ง: เห็นแค่ของตัวเอง ไม่มีปุ่มสลับคน
  const [personalLink, setPersonalLink] = useState(false);
  const loadSeq = useRef(0);

  // Feature 1 states: AI Buddy + OCR Document Scanner + Blank Form Download toast
  const [aiOpen, setAiOpen] = useState(false);
  const [ocrDocName, setOcrDocName] = useState<string | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);

  // Sync employeeId immediately when logged in as a specific New Hire persona
  useEffect(() => {
    if (forcedEmployeeId) {
      setEmployeeId(forcedEmployeeId);
    }
  }, [forcedEmployeeId]);

  // Support deep-link ?emp=EMP-DEMO-000X when scanning QR code on real phone
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const emp = params.get("emp");
    const v = readView<{ employeeId: string; tab: PortalTab }>(PORTAL_VIEW_KEY);
    if (v.tab) setTab(v.tab);
    if (forcedEmployeeId) {
      setEmployeeId(forcedEmployeeId);
    } else if (emp && emp.trim()) {
      setEmployeeId(emp.trim());
      setPersonalLink(true);
    } else if (v.employeeId) {
      setEmployeeId(v.employeeId);
    }
    setRestored(true);
  }, [forcedEmployeeId]);

  useEffect(() => {
    if (restored) saveView(PORTAL_VIEW_KEY, { employeeId, tab });
  }, [restored, employeeId, tab]);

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

  async function loadPortal(empId: string, silent = false) {
    const seq = ++loadSeq.current;
    const stale = () => seq !== loadSeq.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      // Use same-origin proxy first so mobile phones on Wi-Fi LAN work with zero CORS issues
      const proxyRes = await fetch(
        `/api/portal-home?emp=${encodeURIComponent(empId)}`,
        { cache: "no-store" }
      );
      if (proxyRes.ok) {
        const json = (await proxyRes.json()) as PortalHomeData;
        if (stale()) return;
        setData(json);
        setError(null);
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
        if (stale()) return;
        setData(res);
        setError(null);
      } catch (err) {
        if (stale() || silent) return;
        setData(null);
        setError((err as Error).message);
      }
    } finally {
      if (!stale()) setLoading(false);
    }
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
    await loadPortal(employeeId, true);
  }

  async function submitFile(docName: string, file: File) {
    const code = data?.documents?.find((d) => d.name === docName)?.code;
    if (!code) throw new Error("Backend ยังเป็นรุ่นเก่า รัน docker compose up -d --build ก่อน");
    const res = await fetch(
      `/api/portal-document?emp=${encodeURIComponent(employeeId)}&code=${encodeURIComponent(code)}`,
      {
        method: "POST",
        headers: { "X-File-Name": encodeURIComponent(file.name) },
        body: file,
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "ส่งเอกสารไม่สำเร็จ");
    }
    await loadPortal(employeeId, true);
    setDownloadedNotice(`ส่ง "${docName}" ให้ HR แล้ว`);
    window.setTimeout(() => setDownloadedNotice(null), 2800);
  }

  const hireOptions = useMemo(() => {
    const live = (hires ?? []).filter(
      (h) => h.employeeId && PORTAL_STATUSES.includes(h.status)
    );
    if (live.length === 0) return DEMO_HIRES;
    return live.map((h) => ({
      id: h.employeeId!,
      short: h.name.split(" ")[0],
      tag:
        h.status === "pending_confirmation"
          ? "รอ HR ยืนยัน"
          : `${EMPLOYMENT_LABELS[h.employmentType] ?? h.employmentType} · ${
              WORKMODE_LABELS[h.workMode] ?? h.workMode
            }`,
    }));
  }, [hires]);

  useEffect(() => {
    if (!restored) return;
    loadPortal(employeeId);
    return pollWhileVisible(() => loadPortal(employeeId, true));
  }, [restored, employeeId]);

  const preparedDone = data?.preparedForYou?.filter((p) => p.done).length ?? 0;
  const preparedTotal = data?.preparedForYou?.length ?? 0;
  const readyPct =
    preparedTotal > 0 ? Math.round((preparedDone / preparedTotal) * 100) : 0;


  // ส่งแล้ว (รอ HR ตรวจ) หรือตรวจผ่านแล้ว
  const docsDone = data?.documents?.filter((d) => isSent(d.status)).length ?? 0;
  const docsTotal = data?.documents?.length ?? 0;
  // ยังไม่ส่ง หรือ HR ให้ส่งใหม่
  const docsTodo = docsTotal - docsDone;

  const activeHireMeta =
    hireOptions.find((h) => h.id === employeeId) ?? {
      id: employeeId,
      short: data?.name?.split(" ")[0] ?? employeeId,
      tag: "พนักงานใหม่",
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
        backgroundImage: "none",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
        border: "1px solid rgba(13, 37, 69, 0.08)",
        boxShadow: "0 2px 12px -4px rgba(13, 37, 69, 0.06)",
      }
    : {
        bgcolor: "rgba(14, 28, 51, 0.96)",
        backgroundImage: "none",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
        border: "1px solid rgba(212, 175, 55, 0.22)",
        boxShadow: "0 8px 24px -8px rgba(0, 0, 0, 0.45)",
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
          {data && (
            <PortalActivityBell
              key={employeeId}
              employeeId={employeeId}
              activity={data.activity}
              lightPhone={lightPhone}
              onOpenDocs={() => setTab("docs")}
            />
          )}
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

      {/* Quick Demo Switcher on Standalone /portal */}
      {standalone && !personalLink && (
        <Stack
          direction="row"
          spacing={0.75}
          sx={{ overflowX: "auto", px: 2.5, pt: 1.5, pb: 0.5 }}
        >
          {hireOptions.map((h) => (
            <Chip
              key={h.id}
              clickable
              size="small"
              label={`${h.short} (${h.tag.split(" · ")[1]})`}
              onClick={() => setEmployeeId(h.id)}
              sx={{
                fontSize: 12,
                bgcolor:
                  employeeId === h.id
                    ? "#0D2545"
                    : lightPhone
                    ? "#FFFFFF"
                    : "rgba(255,255,255,0.1)",
                color:
                  employeeId === h.id
                    ? "#F0D588"
                    : lightPhone
                    ? "#526075"
                    : "#CBD5E1",
                border:
                  employeeId === h.id
                    ? "1px solid rgba(212,175,55,0.4)"
                    : "1px solid rgba(13,37,69,0.1)",
              }}
            />
          ))}
        </Stack>
      )}

      {/* Scrollable Mobile Content */}
      <Box sx={{ flex: 1, overflowY: "auto", px: 2, pt: 1.75, pb: 12 }}>
        {error ? (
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
                        {data.status === "passed"
                          ? "ผ่าน"
                          : data.daysToStart > 0
                          ? `D-${data.daysToStart}`
                          : data.daysToStart === 0
                          ? "วันนี้!"
                          : `D+${Math.abs(data.daysToStart)}`}
                      </Typography>
                      <Typography sx={{ mt: 0.5, fontSize: 10, color: "rgba(255,255,255,0.75)" }}>
                        {data.status === "passed"
                          ? "ทดลองงาน"
                          : data.daysToStart > 0
                          ? `อีก ${data.daysToStart} วัน`
                          : "เริ่มงานแล้ว"}
                      </Typography>
                    </Box>
                  </Stack>

                  {data.status === "passed" && (
                    <Box sx={{ mt: 2, p: 1.5, borderRadius: "16px", bgcolor: "#E3F1E7", color: "#2F6B45" }}>
                      <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                        ยินดีด้วย คุณผ่านทดลองงานแล้ว
                      </Typography>
                      <Typography sx={{ fontSize: 12 }}>
                        ดูสวัสดิการที่เริ่มใช้ได้ที่แท็บสิทธิ์
                      </Typography>
                    </Box>
                  )}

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

                <ContactManagerCard data={data} dark={!lightPhone} cardSx={cardSx} />

                {/* Quick Jump Shortcuts */}
                <Grid container spacing={1.25}>
                  <Grid size={6} sx={{ display: "flex" }}>
                    <ButtonBase
                      onClick={() => setTab("day1")}
                      sx={{
                        width: "100%",
                        height: "100%",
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
                      aria-label={
                        docsTodo > 0 ? `เอกสาร ต้องส่งอีก ${docsTodo} รายการ` : "เอกสาร ส่งครบแล้ว"
                      }
                      sx={{
                        position: "relative",
                        width: "100%",
                        height: "100%",
                        p: 1.75,
                        borderRadius: "18px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "stretch",
                        justifyContent: "space-between",
                        gap: 1,
                        ...cardSx,
                        ...(docsTodo > 0 && {
                          bgcolor: lightPhone ? "#FDEDED" : "rgba(229,72,77,0.16)",
                          border: "1.5px solid #E5484D",
                        }),
                      }}
                    >
                      <Stack direction="row" alignItems="center" justifyContent="space-between">
                        <Box sx={{ textAlign: "left" }}>
                          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: strongColor, lineHeight: 1.25 }}>
                            เอกสาร
                          </Typography>
                          <Typography className="tabular-nums" sx={{ fontSize: 10.5, fontWeight: 600, color: docsTodo > 0 ? "#C92A32" : "#3F8F5F" }}>
                            {docsDone}/{docsTotal} รายการ
                          </Typography>
                        </Box>
                        {docsTodo > 0 ? (
                          <FileText size={19} color="#E5484D" />
                        ) : (
                          <CheckCircle2 size={19} color="#3F8F5F" />
                        )}
                      </Stack>
                      {/* หลอดความคืบหน้าเอกสาร */}
                      <Box
                        aria-hidden
                        sx={{
                          position: "relative",
                          width: "100%",
                          height: 7,
                          borderRadius: 9999,
                          overflow: "hidden",
                          bgcolor:
                            docsTodo > 0
                              ? lightPhone
                                ? "rgba(229, 72, 77, 0.22)"
                                : "rgba(255, 255, 255, 0.14)"
                              : "rgba(63, 143, 95, 0.2)",
                        }}
                      >
                        <Box
                          sx={{
                            height: "100%",
                            width: `${docsTotal > 0 ? Math.round((docsDone / docsTotal) * 100) : 0}%`,
                            borderRadius: 9999,
                            background:
                              docsTodo === 0
                                ? "linear-gradient(90deg, #34D399, #2E8B57)"
                                : "linear-gradient(90deg, #E6C567, #3F8F5F)",
                            transition: "width 450ms cubic-bezier(0.22, 1, 0.36, 1)",
                          }}
                        />
                      </Box>
                      {docsTodo > 0 && (
                        <Box
                          component="span"
                          aria-hidden
                          className="tabular-nums"
                          sx={{
                            position: "absolute",
                            top: -8,
                            right: -6,
                            minWidth: 24,
                            height: 24,
                            px: 0.75,
                            borderRadius: 99,
                            display: "grid",
                            placeItems: "center",
                            bgcolor: "#D9363E",
                            color: "#FFF",
                            fontSize: 13,
                            fontWeight: 800,
                            boxShadow: `0 0 0 2.5px ${phoneBg}`,
                          }}
                        >
                          {docsTodo}
                        </Box>
                      )}
                    </ButtonBase>
                  </Grid>
                  <Grid size={12}>
                    <ButtonBase
                      onClick={() => setTab("calendar")}
                      sx={{
                        width: "100%",
                        px: 1.75,
                        py: 1.4,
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
                          ปฏิทินกำหนดการ & เดดไลน์
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: mutedColor }}>
                          ดูวันส่งเอกสาร · วันเริ่มงาน · Check-in · วันครบโปร 119 วัน
                        </Typography>
                      </Box>
                      <CalendarDays size={19} color="#C89B3C" />
                    </ButtonBase>
                  </Grid>
                </Grid>

                {/* Mobile Pulse Check */}
                <PulseCheckCard
                  pulse={data.pulse}
                  lightSurface={lightPhone}
                  compact
                  onSubmit={submitPulse}
                />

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

            {/* TAB 2: ONBOARDING CALENDAR */}
            {tab === "calendar" && (
              <PortalCalendarView
                data={data}
                lightPhone={lightPhone}
                onNavigateTab={setTab}
              />
            )}

            {/* TAB 3: DAY 1 & TIMELINE */}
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
              <Stack spacing={1.5}>
              <BringOriginalsCard data={data} dark={!lightPhone} cardSx={cardSx} />
              <Paper sx={{ p: 2, borderRadius: "24px", ...cardSx }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Box>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: strongColor }}>
                      เอกสารที่ต้องเตรียมส่ง
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: mutedColor }}>
                      ส่งแล้ว {docsDone} จาก {docsTotal} รายการ
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    icon={<ScanLine size={13} />}
                    label="OCR จำลอง"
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
                    const ok = isApproved(d.status);
                    const sent = isSent(d.status);
                    return (
                      <Box key={i} sx={{ p: 1.75, borderRadius: "16px", bgcolor: softTileBg }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: strongColor }}>
                              {d.name}
                            </Typography>
                            {d.status === "rejected" && d.rejectReason ? (
                              <Typography sx={{ mt: 0.25, fontSize: 11.5, fontWeight: 600, color: "#E11D48" }}>
                                HR ให้ส่งใหม่: {d.rejectReason}
                              </Typography>
                            ) : d.fileName ? (
                              <Typography noWrap sx={{ mt: 0.25, fontSize: 11, color: mutedColor }}>
                                {d.fileName}
                              </Typography>
                            ) : d.dueDate ? (
                              <Typography sx={{ mt: 0.25, fontSize: 11.5, color: mutedColor }}>
                                ส่งภายใน {formatThaiDate(d.dueDate)}
                              </Typography>
                            ) : null}
                            {d.note && !sent && (
                              <Typography sx={{ mt: 0.25, fontSize: 11.5, color: mutedColor }}>{d.note}</Typography>
                            )}
                          </Box>
                          <DocStatusChip status={d.status} dark={!lightPhone} />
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
                              setDownloadedNotice(`ดาวน์โหลดแบบฟอร์ม "${d.name}" แล้ว`);
                              window.setTimeout(
                                () => setDownloadedNotice(null),
                                2800
                              );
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

                          {!ok && (
                            <ButtonBase
                              onClick={() => setOcrDocName(d.name)}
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
                                ...(sent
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
                              <ScanLine size={12.5} />
                              <span>
                                {d.status === "not_submitted" ? "อัปโหลดเอกสาร" : "ส่งใหม่"}
                              </span>
                            </ButtonBase>
                          )}
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </Paper>
              <ParkingRequestCard
                key={employeeId}
                data={data}
                employeeId={employeeId}
                dark={!lightPhone}
                cardSx={cardSx}
                onSent={() => loadPortal(employeeId, true)}
              />
              </Stack>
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
        uploadedDocsCount={docsDone - (data?.documents?.filter((d) => isApproved(d.status)).length ?? 0)}
        onNavigateTab={(nextTab) => setTab(nextTab)}
      />

      {/* In-Phone Document Upload & OCR Scanner Sheet */}
      <PortalDocOcrModal
        open={Boolean(ocrDocName)}
        docName={ocrDocName}
        employeeName={data?.name ?? activeHireMeta.short}
        lightPhone={lightPhone}
        standalone={standalone}
        onClose={() => setOcrDocName(null)}
        onSubmitFile={submitFile}
      />

      {/* Thumb-Friendly Bottom 5-Tab Bar with Liquid Water-Flow Pill */}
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
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: "2px",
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
              { id: "calendar", label: "ปฏิทิน", icon: CalendarDays },
              { id: "day1", label: "วันแรก", icon: MapPin },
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
                <Box sx={{ position: "relative", display: "flex" }}>
                  <Icon size={17} />
                  {item.id === "docs" && docsTodo > 0 && (
                    <Box
                      component="span"
                      aria-hidden
                      sx={{
                        position: "absolute",
                        top: -3,
                        right: -5,
                        width: 9,
                        height: 9,
                        borderRadius: "50%",
                        bgcolor: "#E5484D",
                      }}
                    />
                  )}
                </Box>
                <Typography sx={{ fontSize: 10, fontWeight: 600 }}>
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
            พอร์ทัลของฉัน (หน้าจอมือถือ)
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: 13, color: "text.secondary" }}>
            ออกแบบสำหรับหน้าจอมือถือโดยเฉพาะ แบ่ง 5 แท็บพร้อมปฏิทินกำหนดการ · เปิดเต็มจอได้ที่{" "}
            <Link
              href={`/portal?emp=${encodeURIComponent(employeeId)}&view=phone`}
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
          {forcedEmployeeId ? (
            <Chip
              label={`เข้าสู่ระบบในนาม: ${forcedEmployeeLabel ?? activeHireMeta.short} (${forcedEmployeeId})`}
              sx={{
                fontWeight: 600,
                bgcolor: outerDark ? "rgba(212,175,55,0.2)" : "#0D2545",
                color: "#F0D588",
                border: "1px solid rgba(212,175,55,0.35)",
              }}
            />
          ) : (
            hireOptions.map((h) => (
              <Button
                key={h.id}
                size="small"
                variant={employeeId === h.id ? "contained" : "outlined"}
                color="primary"
                onClick={() => setEmployeeId(h.id)}
                sx={{ fontSize: 12.5 }}
              >
                {h.short} · {h.tag}
              </Button>
            ))
          )}
          <Button
            component={Link}
            href={`/portal?emp=${encodeURIComponent(employeeId)}&view=phone`}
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
            employeeId={employeeId}
            employeeLabel={`${activeHireMeta.short} (${activeHireMeta.tag})`}
            onOpenAiDemo={() => setAiOpen(true)}
            onOpenDocsDemo={() => {
              setTab("docs");
              const firstPending = data?.documents?.find(
                (d) => !isSent(d.status)
              );
              if (firstPending) {
                setOcrDocName(firstPending.name);
              } else if (data?.documents?.[0]) {
                setOcrDocName(data.documents[0].name);
              }
            }}
          />
        </Stack>
      </Box>
    </Stack>
  );
}
