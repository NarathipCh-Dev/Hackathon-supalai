"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Chip,
  Dialog,
  Divider,
  FormControlLabel,
  Grid,
  Grow,
  IconButton,
  InputBase,
  LinearProgress,
  Paper,
  Snackbar,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import {
  Download,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  Link2,
  UserCheck,
  Sparkles,
  Search,
  X,
  RefreshCw,
  Bell,
  LayoutDashboard,
  Users,
  CheckSquare,
  Smartphone,
  FileWarning,
  Award,
  AlertTriangle,
  SkipForward,
  CalendarDays,
} from "lucide-react";
import { api, addDaysIso, formatThaiDate } from "@/lib/api";
import { useColorMode } from "@/theme/ThemeRegistry";
import {
  DEMO_PERSONAS,
  EMPLOYMENT_LABELS,
  OWNER_TYPE_LABELS,
  STATUS_LABELS,
  TEAM_CODES,
  WORKMODE_LABELS,
  type ClockInfo,
  type DashboardData,
  type DemoPersona,
  type NewHireSummary,
  type NotificationItem,
  type OnboardingTask,
  type StaffProfile,
} from "@/lib/types";
import { DemoSimulatorBar } from "@/components/DemoSimulatorBar";
import { GlassSidebar, type ActiveTab } from "@/components/GlassSidebar";
import { TopPillBar } from "@/components/TopPillBar";
import { AnimatedNumber } from "@/components/TalmoCharts";
import { NewHireDetailModal } from "@/components/NewHireDetailModal";
import { ImportHireModal } from "@/components/ImportHireModal";
import {
  ConfirmHireModal,
  type ConfirmHireTarget,
} from "@/components/ConfirmHireModal";
import {
  ReasonActionModal,
  type ReasonActionConfig,
} from "@/components/ReasonActionModal";
import {
  ActionLinkResultModal,
  CompleteTaskModal,
} from "@/components/TaskActionModal";
import { MobilePortalView } from "@/components/MobilePortalView";
import { NotificationsView } from "@/components/NotificationsView";

type HireFilter =
  | "all"
  | "pending_confirmation"
  | "preboarding"
  | "onboarding"
  | "passed"
  | "docs_pending"
  | "review_pending";

export default function OnboardingApp() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const { darkMode, toggleDarkMode } = useColorMode();

  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [currentPersona, setCurrentPersona] = useState<DemoPersona>(
    DEMO_PERSONAS[0]
  );

  // Filters
  const [hireFilter, setHireFilter] = useState<HireFilter>("all");
  const [selectedTeam, setSelectedTeam] = useState<string>("ALL");
  const [includeDoneTasks, setIncludeDoneTasks] = useState(false);

  // Backend data & Virtual Clock
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [clock, setClock] = useState<ClockInfo | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [newHires, setNewHires] = useState<NewHireSummary[]>([]);
  const [myTasks, setMyTasks] = useState<OnboardingTask[]>([]);
  const [allTasks, setAllTasks] = useState<OnboardingTask[]>([]);
  const [teamTasksMap, setTeamTasksMap] = useState<
    Record<string, OnboardingTask[]>
  >({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [simulatingClock, setSimulatingClock] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);

  // Modals & Toast
  const [selectedHireId, setSelectedHireId] = useState<string | null>(null);
  const [confirmingHire, setConfirmingHire] =
    useState<ConfirmHireTarget | null>(null);
  const [reasonAction, setReasonAction] = useState<ReasonActionConfig | null>(
    null
  );
  const [importOpen, setImportOpen] = useState(false);
  const [completingTask, setCompletingTask] = useState<OnboardingTask | null>(
    null
  );
  const [actionLinkData, setActionLinkData] = useState<{
    taskTitle: string;
    token: string;
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => setToast(msg), []);
  const bumpDetail = useCallback(() => setDetailRefreshKey((k) => k + 1), []);

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setSidebarExpanded(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadAll = useCallback(
    async (persona: DemoPersona = currentPersona) => {
      setLoading(true);
      setBackendError(null);
      try {
        const [me, clockInfo, myT] = await Promise.all([
          api.getMe(persona.email),
          api.getClock(),
          api.getMyTasks(persona.email),
        ]);
        setStaffProfile(me);
        setClock(clockInfo);
        setMyTasks(myT ?? []);

        if (persona.roleType === "HR") {
          const [dash, hires, notifs, everything, ...teamLists] =
            await Promise.all([
              api.getDashboard(persona.email),
              api.getNewHires(persona.email),
              api.getNotifications(persona.email, 80),
              api.getAllTasks(persona.email, true),
              ...TEAM_CODES.map((tc) =>
                api.getTeamTasks(persona.email, tc.code, true)
              ),
            ]);
          setDashboard(dash);
          setNewHires(hires ?? []);
          setNotifications(notifs ?? []);
          setAllTasks(everything ?? []);
          const nextMap: Record<string, OnboardingTask[]> = {};
          TEAM_CODES.forEach((tc, idx) => {
            nextMap[tc.code] = teamLists[idx] ?? [];
          });
          setTeamTasksMap(nextMap);
        } else if (
          persona.roleType === "MANAGER" ||
          persona.roleType === "BUDDY"
        ) {
          const hires = await api.getNewHires(persona.email);
          setNewHires(hires ?? []);
          setDashboard(null);
          setNotifications([]);
          setAllTasks([]);
          setTeamTasksMap({});
        } else {
          const nextMap: Record<string, OnboardingTask[]> = {};
          if (persona.defaultTeam) {
            const list = await api.getTeamTasks(
              persona.email,
              persona.defaultTeam,
              true
            );
            nextMap[persona.defaultTeam] = list ?? [];
          }
          setTeamTasksMap(nextMap);
          setNewHires([]);
          setDashboard(null);
          setNotifications([]);
          setAllTasks([]);
        }
      } catch (err) {
        setBackendError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [currentPersona]
  );

  useEffect(() => {
    loadAll(currentPersona);
  }, [currentPersona, loadAll]);

  // Clear ALL stale state immediately when switching Demo role!
  const handleSelectPersona = useCallback(
    (p: DemoPersona) => {
      setStaffProfile(null);
      setDashboard(null);
      setNewHires([]);
      setMyTasks([]);
      setAllTasks([]);
      setTeamTasksMap({});
      setNotifications([]);
      setSelectedHireId(null);
      setConfirmingHire(null);
      setCompletingTask(null);
      setActionLinkData(null);
      setReasonAction(null);
      setSearchOpen(false);
      setSearchQuery("");
      setHireFilter("all");
      setBackendError(null);

      setCurrentPersona(p);
      if (p.roleType === "HR") {
        setActiveTab("overview");
        setSelectedTeam("ALL");
      } else if (p.roleType === "SUPPORT") {
        setActiveTab("tasks");
        setSelectedTeam(p.defaultTeam ?? "MY");
      } else {
        setActiveTab("new-hires");
        setSelectedTeam("MY");
      }
      showToast(`สลับมุมมองเป็น ${p.label} (${p.roleLabel}) — ล้างข้อมูลเดิมแล้ว`);
    },
    [showToast]
  );

  const handleAdvanceClock = useCallback(
    async (days: number) => {
      setSimulatingClock(true);
      try {
        const res = await api.advanceClock(currentPersona.email, { days });
        setClock(res);
        await loadAll(currentPersona);
        bumpDetail();
        const jobs = res.jobResult ?? {};
        showToast(
          `เลื่อนเวลา +${days} วัน → ${formatThaiDate(res.today)} · เริ่มงาน ${
            jobs.started ?? 0
          } · เตือน ${jobs.reminders ?? 0} · ยกระดับ ${
            Number(jobs.escalatedToTeamLead ?? 0) +
            Number(jobs.escalatedToHr ?? 0)
          }`
        );
      } catch (err) {
        showToast((err as Error).message);
      } finally {
        setSimulatingClock(false);
      }
    },
    [currentPersona, loadAll, bumpDetail, showToast]
  );

  const handleResetClock = useCallback(async () => {
    setSimulatingClock(true);
    try {
      const res = await api.advanceClock(currentPersona.email, { reset: true });
      setClock(res);
      await loadAll(currentPersona);
      bumpDetail();
      showToast(`รีเซ็ตนาฬิกาจำลองกลับเป็นวันจริง (${formatThaiDate(res.today)})`);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSimulatingClock(false);
    }
  }, [currentPersona, loadAll, bumpDetail, showToast]);

  async function handleGenerateActionLink(task: OnboardingTask) {
    try {
      const res = await api.createActionLink(currentPersona.email, task.id);
      setActionLinkData({ taskTitle: task.title, token: res.token });
      showToast(`สร้างลิงก์กดทำเสร็จสำหรับ "${task.title}" แล้ว`);
    } catch (err) {
      showToast((err as Error).message);
    }
  }

  function openRejectHireModal(hire: { id: string; name: string }) {
    setReasonAction({
      title: "ปฏิเสธการรับเข้า (Reject)",
      subtitle: hire.name,
      label: "เหตุผลที่ปฏิเสธ",
      placeholder: "เช่น ยกเลิกอัตรากำลัง / ไม่ผ่านเงื่อนไขก่อนเริ่มงาน",
      confirmText: "ยืนยันปฏิเสธ",
      confirmColor: "error",
      onConfirm: async (reason) => {
        await api.rejectNewHire(currentPersona.email, hire.id, reason);
        await loadAll();
        bumpDetail();
        showToast(`ปฏิเสธ "${hire.name}" เรียบร้อย`);
      },
    });
  }

  function openWithdrawHireModal(hire: { id: string; name: string }) {
    setReasonAction({
      title: "บันทึกถอนตัว / ไม่มาเริ่มงาน",
      subtitle: hire.name,
      label: "เหตุผลการถอนตัว",
      placeholder: "เช่น ผู้สมัครแจ้งสละสิทธิ์ / ติดต่อไม่ได้วันเริ่มงาน",
      confirmText: "ยืนยันถอนตัว & ปิดแผน",
      confirmColor: "error",
      onConfirm: async (reason) => {
        await api.withdrawNewHire(currentPersona.email, hire.id, reason);
        await loadAll();
        bumpDetail();
        showToast(`บันทึก "${hire.name}" ถอนตัวและปิดแผนเรียบร้อย`);
      },
    });
  }

  function openSkipTaskModal(task: OnboardingTask) {
    setReasonAction({
      title: "ข้ามงาน (Skip Task)",
      subtitle: `${task.title}${task.newHire ? ` · ${task.newHire}` : ""}`,
      label: "เหตุผลที่ขอยกเว้น/ข้ามงานนี้",
      placeholder: "เช่น ใช้อุปกรณ์เดิมของพนักงาน / ยกเว้นเฉพาะเคสนี้",
      confirmText: "ยืนยันข้ามงาน",
      confirmColor: "warning",
      onConfirm: async (reason) => {
        await api.skipTask(currentPersona.email, task.id, reason);
        await loadAll();
        bumpDetail();
        showToast(`ข้ามงาน "${task.title}" เรียบร้อย`);
      },
    });
  }

  function openRejectDocModal(hireId: string, docCode: string, docName: string) {
    setReasonAction({
      title: "ตีกลับเอกสารให้พนักงานส่งใหม่",
      subtitle: docName,
      label: "เหตุผลที่ตีกลับ",
      placeholder: "เช่น ภาพไม่ชัดเจน กรุณาถ่ายใหม่ให้เห็นครบทุกมุม",
      confirmText: "ยืนยันตีกลับ",
      confirmColor: "error",
      onConfirm: async (reason) => {
        await api.reviewDocument(
          currentPersona.email,
          hireId,
          docCode,
          "rejected",
          reason
        );
        await loadAll();
        bumpDetail();
        showToast(`ตีกลับเอกสาร "${docName}" ให้พนักงานส่งใหม่แล้ว`);
      },
    });
  }

  function openWaiveDocModal(hireId: string, docCode: string, docName: string) {
    setReasonAction({
      title: "ยกเว้นเอกสาร (Waive)",
      subtitle: docName,
      label: "เหตุผลที่ขอยกเว้นเอกสาร",
      placeholder: "เช่น พนักงานยื่นเอกสารตัวจริงกับ HR แล้ว / ไม่จำเป็นสำหรับตำแหน่งนี้",
      confirmText: "ยืนยันยกเว้น",
      confirmColor: "warning",
      onConfirm: async (reason) => {
        const res = await api.reviewDocument(
          currentPersona.email,
          hireId,
          docCode,
          "waived",
          reason
        );
        await loadAll();
        bumpDetail();
        showToast(
          res.uploadTaskCompleted
            ? `ยกเว้นเอกสาร "${docName}" แล้ว · เอกสารครบทั้งหมด → ปิดงาน NH_UPLOAD_DOCS และปลดล็อก PAYROLL_SETUP อัตโนมัติ!`
            : `ยกเว้นเอกสาร "${docName}" เรียบร้อย`
        );
      },
    });
  }

  function handleExportCsv() {
    const header = [
      "ชื่อ-นามสกุล",
      "ตำแหน่ง",
      "หน่วยงาน",
      "ประเภท",
      "รูปแบบ",
      "สถานะ",
      "วันเริ่มงาน",
      "ความพร้อมวันแรก(%)",
      "งานค้าง",
    ];
    const rows = newHires.map((h) => [
      h.name,
      h.position ?? "",
      h.orgUnit ?? "",
      EMPLOYMENT_LABELS[h.employmentType] ?? h.employmentType,
      WORKMODE_LABELS[h.workMode] ?? h.workMode,
      STATUS_LABELS[h.status] ?? h.status,
      h.startDate,
      String(h.readinessPct ?? 0),
      String(h.overdueTasks ?? 0),
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((r) =>
          r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")
        )
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `c2c-onboarding-${clock?.today ?? addDaysIso(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`ส่งออกรายงาน CSV (${newHires.length} รายการ) เรียบร้อย`);
  }

  // Real DB Aggregates
  const byStatus = dashboard?.byStatus ?? {};
  const pendingCount = dashboard?.pendingConfirmation ?? newHires.filter((h) => h.status === "pending_confirmation").length;
  const openTaskCount = useMemo(() => {
    if (currentPersona.isHr) {
      return dashboard?.openTasks ?? allTasks.filter((t) => ["pending", "in_progress", "blocked"].includes(t.status)).length;
    }
    if (currentPersona.roleType === "SUPPORT" && currentPersona.defaultTeam) {
      return (teamTasksMap[currentPersona.defaultTeam] ?? []).filter((t) =>
        ["pending", "in_progress", "blocked"].includes(t.status)
      ).length;
    }
    return myTasks.length;
  }, [currentPersona, dashboard, allTasks, teamTasksMap, myTasks]);

  const pipelineStages = useMemo(() => {
    const cPending = byStatus.pending_confirmation ?? 0;
    const cPre = byStatus.preboarding ?? 0;
    const cOnb = (byStatus.onboarding ?? 0) + (byStatus.probation_extended ?? 0);
    const cPassed = (byStatus.passed ?? 0) + (byStatus.completed ?? 0);
    const maxStage = Math.max(1, cPending, cPre, cOnb, cPassed);
    return [
      {
        id: "pending_confirmation" as HireFilter,
        step: "1",
        label: "รอยืนยัน",
        desc: "Manpower ส่งมา รอ HR ยืนยัน",
        count: cPending,
        pct: Math.round((cPending / maxStage) * 100),
        color: "#D97706",
      },
      {
        id: "preboarding" as HireFilter,
        step: "2",
        label: "เตรียมรับ",
        desc: "สร้างแผนแล้ว ก่อนวันเริ่มงาน",
        count: cPre,
        pct: Math.round((cPre / maxStage) * 100),
        color: "#2563EB",
      },
      {
        id: "onboarding" as HireFilter,
        step: "3",
        label: "ทดลองงาน",
        desc: "เริ่มงานแล้ว (Day 1–119)",
        count: cOnb,
        pct: Math.round((cOnb / maxStage) * 100),
        color: "#C89B3C",
      },
      {
        id: "passed" as HireFilter,
        step: "4",
        label: "ผ่านโปร",
        desc: "อัตรากำลังเต็ม & แจ้ง Manpower",
        count: cPassed,
        pct: Math.round((cPassed / maxStage) * 100),
        color: "#16A34A",
      },
    ];
  }, [byStatus]);

  const filteredHires = useMemo(() => {
    switch (hireFilter) {
      case "pending_confirmation":
        return newHires.filter((h) => h.status === "pending_confirmation");
      case "preboarding":
        return newHires.filter((h) => h.status === "preboarding");
      case "onboarding":
        return newHires.filter((h) =>
          ["onboarding", "probation_extended"].includes(h.status)
        );
      case "passed":
        return newHires.filter((h) =>
          ["passed", "completed"].includes(h.status)
        );
      case "docs_pending":
        return newHires.filter((h) => (h.pendingDocs ?? 0) > 0);
      case "review_pending":
        return newHires.filter((h) => Boolean(h.pendingReviewId));
      default:
        return newHires;
    }
  }, [newHires, hireFilter]);

  const filterVisible = useCallback(
    (list: OnboardingTask[]) =>
      includeDoneTasks
        ? list
        : list.filter((t) => t.status !== "done" && t.status !== "skipped"),
    [includeDoneTasks]
  );

  const nonTeamTasks = useMemo(
    () => allTasks.filter((t) => ["manager", "buddy", "new_hire"].includes(t.ownerType)),
    [allTasks]
  );

  const displayedTasks = useMemo(() => {
    let raw: OnboardingTask[] = [];
    if (selectedTeam === "MY") raw = myTasks;
    else if (selectedTeam === "ALL") raw = allTasks;
    else if (selectedTeam === "NON_TEAM") raw = nonTeamTasks;
    else if (selectedTeam === "OVERDUE")
      raw = allTasks.filter((t) => t.daysOverdue > 0);
    else raw = teamTasksMap[selectedTeam] ?? [];

    if (selectedTeam === "OVERDUE") return raw;
    return filterVisible(raw);
  }, [selectedTeam, myTasks, allTasks, nonTeamTasks, teamTasksMap, filterVisible]);

  const currentTeams = staffProfile?.teams ?? (currentPersona.defaultTeam ? [currentPersona.defaultTeam] : []);
  const canCompleteTask = useCallback(
    (t: OnboardingTask) =>
      Boolean(currentPersona.isHr) ||
      Boolean(t.assigneeUserId && staffProfile?.id && t.assigneeUserId === staffProfile.id) ||
      Boolean(t.team && currentTeams.includes(t.team)),
    [currentPersona.isHr, staffProfile?.id, currentTeams]
  );
  const canCreateActionLink = useCallback(
    (t: OnboardingTask) =>
      Boolean(currentPersona.isHr) ||
      (currentPersona.roleType === "SUPPORT" && Boolean(t.team && currentTeams.includes(t.team))),
    [currentPersona.isHr, currentPersona.roleType, currentTeams]
  );

  const searchableTasks = currentPersona.isHr
    ? allTasks
    : currentPersona.defaultTeam
    ? teamTasksMap[currentPersona.defaultTeam] ?? myTasks
    : myTasks;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const openSearchable = searchableTasks.filter(
      (t) => t.status !== "done" && t.status !== "skipped"
    );
    if (!q) {
      return {
        hires: newHires.slice(0, 4),
        tasks: openSearchable.slice(0, 4),
      };
    }
    return {
      hires: newHires.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          (h.position ?? "").toLowerCase().includes(q) ||
          (h.orgUnit ?? "").toLowerCase().includes(q)
      ),
      tasks: openSearchable
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.newHire ?? "").toLowerCase().includes(q) ||
            (t.team ?? "").toLowerCase().includes(q)
        )
        .slice(0, 6),
    };
  }, [searchQuery, newHires, searchableTasks]);

  const mobileNavItems = useMemo(() => {
    if (currentPersona.roleType === "HR") {
      return [
        { id: "overview" as ActiveTab, label: "ภาพรวม", icon: LayoutDashboard },
        { id: "new-hires" as ActiveTab, label: "พนักงาน", icon: Users },
        { id: "tasks" as ActiveTab, label: "งาน", icon: CheckSquare },
        { id: "notifications" as ActiveTab, label: "เตือน", icon: Bell },
        { id: "portal" as ActiveTab, label: "พอร์ทัล", icon: Smartphone },
      ];
    }
    if (
      currentPersona.roleType === "MANAGER" ||
      currentPersona.roleType === "BUDDY"
    ) {
      return [
        { id: "new-hires" as ActiveTab, label: "ทีมฉัน", icon: Users },
        { id: "tasks" as ActiveTab, label: "งานฉัน", icon: CheckSquare },
      ];
    }
    return [
      { id: "tasks" as ActiveTab, label: `ทีม ${currentPersona.defaultTeam ?? ""}`, icon: CheckSquare },
    ];
  }, [currentPersona.roleType, currentPersona.defaultTeam]);

  const canEvaluateProbation =
    currentPersona.roleType === "HR" || currentPersona.roleType === "MANAGER";

  const handleToggleSidebar = useCallback(
    () => setSidebarExpanded((v) => !v),
    []
  );
  const handleOpenSearch = useCallback(() => setSearchOpen(true), []);
  const handleOpenImport = useCallback(() => setImportOpen(true), []);

  function jumpToHireFilter(filter: HireFilter) {
    setHireFilter(filter);
    setActiveTab("new-hires");
  }

  return (
    <Box sx={{ position: "relative", minHeight: "100vh", width: "100%" }}>
      <Box aria-hidden className="ambient-aura" />

      {/* Clearly Separated Demo Simulator Bar (Always on top) */}
      <DemoSimulatorBar
        currentPersona={currentPersona}
        onSelectPersona={handleSelectPersona}
        clock={clock}
        simulatingClock={simulatingClock}
        onAdvanceClock={handleAdvanceClock}
        onResetClock={handleResetClock}
        onOpenImportModal={handleOpenImport}
      />

      {/* Single Primary Navigation Sidebar (Role-Based) */}
      <GlassSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        expanded={sidebarExpanded}
        onToggleExpand={handleToggleSidebar}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        currentPersona={currentPersona}
        pendingCount={pendingCount}
        openTaskCount={openTaskCount}
        notifCount={notifications.length}
      />

      {/* Main Content Shell */}
      <Box
        className={`workspace-shell ${
          sidebarExpanded ? "is-expanded" : "is-collapsed"
        }`}
      >
        <TopPillBar
          activeTab={activeTab}
          currentPersona={currentPersona}
          onOpenSearch={handleOpenSearch}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
        />

        <Box
          component="main"
          sx={{
            mx: "auto",
            maxWidth: 1380,
            px: { xs: 2, sm: 3, lg: 4 },
            pt: 2.5,
            pb: 12,
          }}
        >
          {backendError && (
            <Alert
              severity="error"
              sx={{ mb: 2.5, borderRadius: "18px" }}
              action={
                <Button size="small" color="error" onClick={() => loadAll()}>
                  ลองใหม่
                </Button>
              }
            >
              เชื่อมต่อ Backend ไม่สำเร็จ: {backendError}
            </Alert>
          )}

          {/* ==================== HR COMMAND CENTER (100% REAL DB DATA) ==================== */}
          {activeTab === "overview" && currentPersona.isHr && (
            <Stack key="tab-overview" spacing={3} className="animate-view-enter">
              {/* Top Action Strip */}
              <Stack
                direction="row"
                flexWrap="wrap"
                alignItems="center"
                justifyContent="space-between"
                gap={1.5}
              >
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  {clock?.isSimulated && (
                    <Chip
                      icon={<CalendarDays size={13} />}
                      label={`กำลังจำลองวันที่ ${formatThaiDate(clock.today)} (วันจริง ${formatThaiDate(clock.realToday)})`}
                      color="warning"
                      size="small"
                      sx={{ fontWeight: 600 }}
                    />
                  )}
                  <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                    {loading
                      ? "กำลังโหลดข้อมูลล่าสุด..."
                      : `อัปเดตสดจากฐานข้อมูล · ${dashboard?.totalHires ?? newHires.length} พนักงาน`}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<RefreshCw size={14} />}
                    onClick={() => loadAll()}
                  >
                    รีเฟรช
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<Download size={14} />}
                    onClick={handleExportCsv}
                  >
                    Export CSV
                  </Button>
                </Stack>
              </Stack>

              {/* Row 1: Action Queue (4 Real Actionable Queues) */}
              <Box>
                <Typography
                  sx={{
                    mb: 1.25,
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "text.secondary",
                  }}
                >
                  Action Queue · รายการรอ HR ดำเนินการ
                </Typography>
                <Grid container spacing={2}>
                  {[
                    {
                      label: "รอยืนยันแผนรับเข้า",
                      value: dashboard?.pendingConfirmation ?? 0,
                      suffix: " คน",
                      caption: "Manpower ส่งมา รอเลือกหัวหน้า/Buddy",
                      icon: UserCheck,
                      tone: "#D97706",
                      onClick: () => jumpToHireFilter("pending_confirmation"),
                    },
                    {
                      label: "งานค้างเกินกำหนด",
                      value: dashboard?.overdueTasks ?? 0,
                      suffix: " งาน",
                      caption:
                        (dashboard?.overdueTasks ?? 0) === 0
                          ? "ทุกฝ่ายอยู่ในกำหนด SLA"
                          : "กดเพื่อดูรายการงานเลยกำหนด",
                      icon: AlertTriangle,
                      tone: "#E11D48",
                      onClick: () => {
                        setSelectedTeam("OVERDUE");
                        setActiveTab("tasks");
                      },
                    },
                    {
                      label: "เอกสารรอตรวจ",
                      value: dashboard?.pendingDocuments ?? 0,
                      suffix: " ฉบับ",
                      caption: "พนักงานส่งจาก /portal รออนุมัติ",
                      icon: FileWarning,
                      tone: "#2563EB",
                      onClick: () => jumpToHireFilter("docs_pending"),
                    },
                    {
                      label: "ผลโปรรอยืนยัน",
                      value: dashboard?.pendingProbationReviews ?? 0,
                      suffix: " เคส",
                      caption: "หัวหน้าส่งผลแล้ว รอ HR ปิดผล",
                      icon: Award,
                      tone: "#7C3AED",
                      onClick: () => jumpToHireFilter("review_pending"),
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = item.value > 0;
                    return (
                      <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={item.label}>
                        <Paper
                          variant="outlined"
                          onClick={item.onClick}
                          sx={{
                            p: 2.5,
                            borderRadius: "20px",
                            cursor: "pointer",
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            borderColor: active ? `${item.tone}55` : "divider",
                            transition: "transform 180ms ease, border-color 180ms ease",
                            "&:hover": {
                              transform: "translateY(-2px)",
                              borderColor: item.tone,
                            },
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
                              {item.label}
                            </Typography>
                            <Box
                              sx={{
                                width: 32,
                                height: 32,
                                borderRadius: "10px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                bgcolor: `${item.tone}1C`,
                                color: item.tone,
                              }}
                            >
                              <Icon size={16} />
                            </Box>
                          </Stack>
                          <Typography
                            sx={{
                              mt: 1.5,
                              fontSize: 32,
                              fontWeight: 700,
                              lineHeight: 1,
                              color: active ? item.tone : "text.primary",
                            }}
                          >
                            <AnimatedNumber value={item.value} suffix={item.suffix} />
                          </Typography>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}>
                            <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                              {item.caption}
                            </Typography>
                            <ArrowUpRight size={14} color={item.tone} />
                          </Stack>
                        </Paper>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>

              {/* Row 2: 4-Stage Onboarding Pipeline (Real DB Counts) */}
              <Paper variant="outlined" sx={{ p: 3, borderRadius: "22px" }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.25 }} flexWrap="wrap" gap={1}>
                  <Box>
                    <Typography sx={{ fontSize: 16, fontWeight: 700, color: isDark ? "#FFF" : "#0D2545" }}>
                      Pipeline 4 ระยะ (รับเข้า → ผ่านทดลองงาน 119 วัน)
                    </Typography>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      คลิกแต่ละระยะเพื่อกรองดูรายชื่อพนักงานจริงในฐานข้อมูล
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={`ความพร้อมวันแรกเฉลี่ย ${dashboard?.avgReadiness ?? 0}%`}
                    sx={{
                      fontWeight: 700,
                      bgcolor: isDark ? "rgba(212,175,55,0.2)" : "#0D2545",
                      color: isDark ? "#F5DF99" : "#F5DF99",
                    }}
                  />
                </Stack>

                <Grid container spacing={2} alignItems="stretch">
                  {pipelineStages.map((stage, idx) => (
                    <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={stage.id}>
                      <Box
                        onClick={() => jumpToHireFilter(stage.id)}
                        sx={{
                          p: 2,
                          height: "100%",
                          borderRadius: "16px",
                          cursor: "pointer",
                          border: "1px solid",
                          borderColor: "divider",
                          bgcolor: isDark ? "rgba(255,255,255,0.02)" : "rgba(13,37,69,0.015)",
                          transition: "border-color 180ms ease, background-color 180ms ease",
                          "&:hover": {
                            borderColor: stage.color,
                            bgcolor: `${stage.color}0C`,
                          },
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Box
                              sx={{
                                width: 24,
                                height: 24,
                                borderRadius: "50%",
                                bgcolor: stage.color,
                                color: "#FFF",
                                fontSize: 11.5,
                                fontWeight: 700,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {stage.step}
                            </Box>
                            <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                              {stage.label}
                            </Typography>
                          </Stack>
                          {idx < pipelineStages.length - 1 && (
                            <ArrowRight size={14} color="#94A3B8" />
                          )}
                        </Stack>

                        <Typography
                          className="tabular-nums"
                          sx={{ mt: 1.5, fontSize: 30, fontWeight: 700, lineHeight: 1 }}
                        >
                          <AnimatedNumber value={stage.count} suffix=" คน" />
                        </Typography>
                        <Typography sx={{ mt: 0.5, fontSize: 11.5, color: "text.secondary" }}>
                          {stage.desc}
                        </Typography>
                        <LinearProgress
                          variant="determinate"
                          value={stage.pct}
                          sx={{
                            mt: 1.5,
                            height: 6,
                            borderRadius: 99,
                            bgcolor: isDark ? "rgba(255,255,255,0.08)" : "rgba(13,37,69,0.08)",
                            "& .MuiLinearProgress-bar": {
                              borderRadius: 99,
                              bgcolor: stage.color,
                            },
                          }}
                        />
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </Paper>

              {/* Row 3: Live KPI Summary + Overdue by Team + Starting Soon */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, lg: 5 }}>
                  <Paper variant="outlined" sx={{ p: 2.75, borderRadius: "20px", height: "100%" }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, mb: 0.5 }}>
                      ตัวชี้วัดสดจากฐานข้อมูล
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: "text.secondary", mb: 2 }}>
                      คำนวณจากตาราง tasks, new_hires และ integration_outbox ณ{" "}
                      {formatThaiDate(dashboard?.today ?? clock?.today)}
                    </Typography>

                    <Stack spacing={1.5}>
                      {[
                        { label: "งานที่เปิดอยู่ (ทุกฝ่าย + หัวหน้า/Buddy/น้องใหม่)", val: `${dashboard?.openTasks ?? 0} งาน` },
                        { label: "งานที่ปิดเสร็จแล้ว", val: `${dashboard?.doneTasks ?? 0} งาน` },
                        { label: "ครบทดลองงานใน 14 วัน", val: `${dashboard?.probationDueIn14Days ?? 0} คน` },
                        { label: "ยังไม่พร้อมวันแรก (เริ่ม ≤ 3 วัน)", val: `${dashboard?.notReadyForDay1 ?? 0} คน` },
                        { label: "ข้อผิดพลาดเชื่อม Manpower", val: `${dashboard?.integrationFailures ?? 0} รายการ` },
                      ].map((row) => (
                        <Stack key={row.label} direction="row" justifyContent="space-between" alignItems="center">
                          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{row.label}</Typography>
                          <Typography className="tabular-nums" sx={{ fontSize: 13.5, fontWeight: 700 }}>
                            {row.val}
                          </Typography>
                        </Stack>
                      ))}
                    </Stack>

                    <Divider sx={{ my: 2 }} />

                    <Typography sx={{ fontSize: 12.5, fontWeight: 700, mb: 1 }}>
                      งานเลยกำหนดแยกตามทีม
                    </Typography>
                    {Object.keys(dashboard?.overdueByTeam ?? {}).length === 0 ? (
                      <Typography sx={{ fontSize: 12.5, color: "success.main" }}>
                        ไม่มีงานเลยกำหนดในทุกทีม ✓
                      </Typography>
                    ) : (
                      <Stack direction="row" flexWrap="wrap" gap={0.75}>
                        {Object.entries(dashboard?.overdueByTeam ?? {}).map(([team, count]) => (
                          <Chip
                            key={team}
                            clickable
                            color="error"
                            variant="outlined"
                            size="small"
                            label={`${OWNER_TYPE_LABELS[team] ?? team}: ${count}`}
                            onClick={() => {
                              setSelectedTeam(
                                TEAM_CODES.some((tc) => tc.code === team) ? team : "OVERDUE"
                              );
                              setActiveTab("tasks");
                            }}
                          />
                        ))}
                      </Stack>
                    )}
                  </Paper>
                </Grid>

                <Grid size={{ xs: 12, lg: 7 }}>
                  <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden", height: "100%" }}>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      sx={{ px: 2.75, py: 2, borderBottom: "1px solid", borderColor: "divider" }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: 15, fontWeight: 700 }}>
                          เริ่มงานใน 14 วันข้างหน้า ({dashboard?.startingIn14Days?.length ?? 0} คน)
                        </Typography>
                        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                          เรียงตามวันเริ่มงานจริงเทียบกับนาฬิกาจำลอง
                        </Typography>
                      </Box>
                      <Button size="small" variant="outlined" onClick={() => jumpToHireFilter("all")}>
                        ดูพนักงานทั้งหมด
                      </Button>
                    </Stack>

                    {!dashboard?.startingIn14Days?.length ? (
                      <Stack alignItems="center" sx={{ py: 5, px: 3, textAlign: "center" }}>
                        <Sparkles size={28} color="#C89B3C" />
                        <Typography sx={{ mt: 1.25, fontSize: 14, fontWeight: 600 }}>
                          {newHires.length === 0
                            ? "ยังไม่มีพนักงานใหม่ในระบบ"
                            : "ไม่มีพนักงานที่จะเริ่มงานภายใน 14 วันข้างหน้า"}
                        </Typography>
                        {newHires.length === 0 && (
                          <Button
                            variant="contained"
                            size="small"
                            sx={{ mt: 1.5 }}
                            onClick={() => setImportOpen(true)}
                          >
                            + จำลอง Manpower นำเข้า 3 คน
                          </Button>
                        )}
                      </Stack>
                    ) : (
                      dashboard.startingIn14Days.map((item, idx) => (
                        <React.Fragment key={item.id}>
                          {idx > 0 && <Divider />}
                          <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            gap={2}
                            onClick={() => setSelectedHireId(item.id)}
                            sx={{
                              px: 2.75,
                              py: 1.75,
                              cursor: "pointer",
                              "&:hover": { bgcolor: "action.hover" },
                            }}
                          >
                            <Box>
                              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{item.name}</Typography>
                              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                                เริ่มงาน {formatThaiDate(item.startDate)}
                              </Typography>
                            </Box>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                              <Box sx={{ width: 120 }}>
                                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.4 }}>
                                  <Typography sx={{ fontSize: 11, color: "text.secondary" }}>พร้อม</Typography>
                                  <Typography className="tabular-nums" sx={{ fontSize: 11, fontWeight: 700 }}>
                                    {item.readinessPct ?? 0}%
                                  </Typography>
                                </Stack>
                                <LinearProgress
                                  variant="determinate"
                                  value={item.readinessPct ?? 0}
                                  sx={{ height: 6, borderRadius: 99 }}
                                />
                              </Box>
                              <ArrowUpRight size={16} color="#94A3B8" />
                            </Stack>
                          </Stack>
                        </React.Fragment>
                      ))
                    )}
                  </Paper>
                </Grid>
              </Grid>
            </Stack>
          )}

          {/* ==================== NEW HIRES TAB (HR + MANAGER + BUDDY) ==================== */}
          {activeTab === "new-hires" && (
            <Stack key="tab-hires" spacing={2.5} className="animate-view-enter">
              <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5}>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {(
                    [
                      { id: "all", label: `ทั้งหมด (${newHires.length})` },
                      ...(currentPersona.isHr
                        ? [
                            { id: "pending_confirmation", label: "รอยืนยัน" },
                            { id: "preboarding", label: "เตรียมรับ" },
                          ]
                        : []),
                      { id: "onboarding", label: "ทดลองงาน" },
                      { id: "passed", label: "ผ่านโปร" },
                      ...(currentPersona.isHr
                        ? [
                            { id: "docs_pending", label: "เอกสารรอตรวจ" },
                            { id: "review_pending", label: "ผลโปรรอยืนยัน" },
                          ]
                        : []),
                    ] as Array<{ id: HireFilter; label: string }>
                  ).map((f) => (
                    <Chip
                      key={f.id}
                      clickable
                      label={f.label}
                      color={hireFilter === f.id ? "primary" : "default"}
                      variant={hireFilter === f.id ? "filled" : "outlined"}
                      onClick={() => setHireFilter(f.id)}
                      sx={{ fontWeight: hireFilter === f.id ? 700 : 500 }}
                    />
                  ))}
                </Stack>

                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<RefreshCw size={14} />}
                    onClick={() => loadAll()}
                  >
                    รีเฟรช
                  </Button>
                  {currentPersona.isHr && (
                    <Button size="small" variant="contained" onClick={() => setImportOpen(true)}>
                      + รับพนักงานใหม่
                    </Button>
                  )}
                </Stack>
              </Stack>

              {filteredHires.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 6, borderRadius: "20px", textAlign: "center" }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                    {currentPersona.isHr
                      ? "ไม่พบพนักงานในตัวกรองนี้"
                      : "ยังไม่มีพนักงานใหม่ที่คุณดูแลในระบบ"}
                  </Typography>
                  <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
                    {currentPersona.isHr
                      ? "กดจำลอง Manpower ใน Demo Bar ด้านบน หรือเปลี่ยนตัวกรอง"
                      : "เมื่อ HR ยืนยันพนักงานและระบุชื่อคุณเป็นหัวหน้าหรือ Buddy รายชื่อจะแสดงที่นี่ทันที"}
                  </Typography>
                </Paper>
              ) : (
                <Grid container spacing={2}>
                  {filteredHires.map((h) => (
                    <Grid size={{ xs: 12, md: 6, xl: 4 }} key={h.id}>
                      <Paper
                        variant="outlined"
                        onClick={() => setSelectedHireId(h.id)}
                        sx={{
                          p: 2.75,
                          borderRadius: "20px",
                          cursor: "pointer",
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          transition: "transform 180ms ease, border-color 180ms ease",
                          "&:hover": {
                            transform: "translateY(-2px)",
                            borderColor: "rgba(200,155,60,0.45)",
                          },
                        }}
                      >
                        <Box>
                          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontSize: 15.5, fontWeight: 700 }} noWrap>
                                {h.name}
                              </Typography>
                              <Typography sx={{ fontSize: 12.5, color: "text.secondary" }} noWrap>
                                {h.position || "—"} · {h.orgUnit || "—"}
                              </Typography>
                            </Box>
                            <Chip
                              size="small"
                              label={STATUS_LABELS[h.status] ?? h.status}
                              sx={{
                                bgcolor: isDark ? "#D4AF37" : "#0D2545",
                                color: isDark ? "#08182E" : "#F0D588",
                                fontSize: 11,
                              }}
                            />
                          </Stack>

                          <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.75 }}>
                            <Chip size="small" label={EMPLOYMENT_LABELS[h.employmentType] ?? h.employmentType} sx={{ fontSize: 11 }} />
                            <Chip size="small" label={WORKMODE_LABELS[h.workMode] ?? h.workMode} sx={{ fontSize: 11 }} />
                            <Chip size="small" label={`เริ่ม ${formatThaiDate(h.startDate)}`} sx={{ fontSize: 11 }} />
                            {h.isUrgent && (
                              <Chip size="small" color="warning" label="เร่งด่วน" sx={{ fontSize: 11 }} />
                            )}
                            {(h.pendingDocs ?? 0) > 0 && (
                              <Chip size="small" color="info" label={`เอกสารรอตรวจ ${h.pendingDocs}`} sx={{ fontSize: 11 }} />
                            )}
                            {h.pendingReviewId && (
                              <Chip size="small" color="secondary" label="ผลโปรรอยืนยัน" sx={{ fontSize: 11 }} />
                            )}
                          </Stack>

                          <Box sx={{ mt: 2 }}>
                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                              <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>ความพร้อมวันแรก</Typography>
                              <Typography className="tabular-nums" sx={{ fontSize: 11.5, fontWeight: 700 }}>
                                {h.readinessPct ?? 0}%
                              </Typography>
                            </Stack>
                            <LinearProgress
                              variant="determinate"
                              value={h.readinessPct ?? 0}
                              sx={{
                                height: 6,
                                borderRadius: 99,
                                "& .MuiLinearProgress-bar": {
                                  borderRadius: 99,
                                  background: isDark
                                    ? "linear-gradient(90deg, #C89B3C, #F0D588)"
                                    : "linear-gradient(90deg, #0D2545, #C89B3C)",
                                },
                              }}
                            />
                          </Box>
                        </Box>

                        {currentPersona.isHr && h.status === "pending_confirmation" && (
                          <Button
                            fullWidth
                            size="small"
                            variant="contained"
                            startIcon={<UserCheck size={14} />}
                            sx={{ mt: 2 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmingHire({
                                id: h.id,
                                name: h.name,
                                startDate: h.startDate,
                                position: h.position,
                                orgUnit: h.orgUnit,
                                managerId: h.managerId,
                                buddyId: h.buddyId,
                              });
                            }}
                          >
                            ยืนยัน &amp; เลือกหัวหน้า/Buddy
                          </Button>
                        )}
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              )}
            </Stack>
          )}

          {/* ==================== TASKS TAB ==================== */}
          {activeTab === "tasks" && (
            <Stack key="tab-tasks" spacing={2.5} className="animate-view-enter">
              <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5}>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {currentPersona.isHr && (
                    <>
                      <Button
                        size="small"
                        variant={selectedTeam === "ALL" ? "contained" : "outlined"}
                        onClick={() => setSelectedTeam("ALL")}
                      >
                        งานทั้งหมด ({filterVisible(allTasks).length})
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        variant={selectedTeam === "OVERDUE" ? "contained" : "outlined"}
                        onClick={() => setSelectedTeam("OVERDUE")}
                      >
                        เลยกำหนด ({allTasks.filter((t) => t.daysOverdue > 0).length})
                      </Button>
                      <Button
                        size="small"
                        variant={selectedTeam === "NON_TEAM" ? "contained" : "outlined"}
                        onClick={() => setSelectedTeam("NON_TEAM")}
                      >
                        หัวหน้า/Buddy/น้องใหม่ ({filterVisible(nonTeamTasks).length})
                      </Button>
                    </>
                  )}
                  <Button
                    size="small"
                    variant={selectedTeam === "MY" ? "contained" : "outlined"}
                    onClick={() => setSelectedTeam("MY")}
                  >
                    งานของฉัน ({filterVisible(myTasks).length})
                  </Button>
                  {TEAM_CODES.filter(
                    (tc) =>
                      currentPersona.isHr ||
                      currentPersona.defaultTeam === tc.code
                  ).map((tc) => (
                    <Button
                      key={tc.code}
                      size="small"
                      variant={selectedTeam === tc.code ? "contained" : "outlined"}
                      onClick={() => setSelectedTeam(tc.code)}
                    >
                      {tc.label} ({filterVisible(teamTasksMap[tc.code] ?? []).length})
                    </Button>
                  ))}
                </Stack>

                <Paper variant="outlined" sx={{ px: 1.5, borderRadius: 9999 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={includeDoneTasks}
                        onChange={(e) => setIncludeDoneTasks(e.target.checked)}
                      />
                    }
                    label={<Typography sx={{ fontSize: 12.5 }}>แสดงงานที่เสร็จ/ข้ามแล้ว</Typography>}
                    sx={{ m: 0 }}
                  />
                </Paper>
              </Stack>

              <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }}>
                {displayedTasks.length === 0 ? (
                  <Typography sx={{ py: 6, textAlign: "center", fontSize: 13.5, color: "text.secondary" }}>
                    ไม่มีงานค้างในหมวดนี้
                  </Typography>
                ) : (
                  displayedTasks.map((t, idx) => {
                    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
                    const closed = t.status === "done" || t.status === "skipped";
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
                                <CheckCircle2 size={16} color="#16A34A" />
                              ) : t.status === "skipped" ? (
                                <SkipForward size={16} color="#94A3B8" />
                              ) : (
                                <Clock size={16} color={t.daysOverdue > 0 ? "#E11D48" : "#94A3B8"} />
                              )}
                              <Typography
                                sx={{
                                  fontSize: 14,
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
                                sx={{ height: 22, fontSize: 10.5 }}
                              />
                              {t.blocksDay1 && (
                                <Chip
                                  size="small"
                                  label="สำคัญวันแรก"
                                  sx={{
                                    height: 22,
                                    fontSize: 10.5,
                                    bgcolor: isDark ? "rgba(212,175,55,0.2)" : "rgba(13,37,69,0.08)",
                                    color: isDark ? "#F0D588" : "#0D2545",
                                  }}
                                />
                              )}
                            </Stack>
                            <Typography sx={{ mt: 0.5, pl: 3, fontSize: 12, color: "text.secondary" }}>
                              {t.newHire ? `พนักงาน: ${t.newHire} · ` : ""}
                              กำหนดส่ง {formatThaiDate(t.dueDate)}
                              {t.daysOverdue > 0 && ` · เกิน ${t.daysOverdue} วัน`}
                              {blocked && ` · รอ: ${t.waitingFor!.join(", ")}`}
                              {t.skipReason && ` · ข้ามเพราะ: ${t.skipReason}`}
                              {t.openIssue && ` · ปัญหา: ${t.openIssue}`}
                            </Typography>
                          </Box>

                          {!closed && (currentPersona.isHr || canCreateActionLink(t) || canCompleteTask(t)) && (
                            <Stack direction="row" spacing={0.75} flexWrap="wrap">
                              {currentPersona.isHr && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="warning"
                                  startIcon={<SkipForward size={14} />}
                                  onClick={() => openSkipTaskModal(t)}
                                >
                                  ข้ามงาน
                                </Button>
                              )}
                              {canCreateActionLink(t) && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<Link2 size={14} />}
                                  onClick={() => handleGenerateActionLink(t)}
                                >
                                  ลิงก์ทำเสร็จ
                                </Button>
                              )}
                              {canCompleteTask(t) && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  onClick={() => setCompletingTask(t)}
                                >
                                  ปิดงาน / แจ้งปัญหา
                                </Button>
                              )}
                            </Stack>
                          )}
                        </Stack>
                      </React.Fragment>
                    );
                  })
                )}
              </Paper>
            </Stack>
          )}

          {/* ==================== NOTIFICATIONS TAB (HR ONLY) ==================== */}
          {activeTab === "notifications" && currentPersona.isHr && (
            <Box key="tab-notifs" className="animate-view-enter">
              <NotificationsView
                notifications={notifications}
                isHr={Boolean(currentPersona.isHr)}
                simulating={simulatingClock}
                currentToday={clock?.today}
                isSimulatedClock={clock?.isSimulated}
                onRunDailyJobs={() => handleAdvanceClock(7)}
              />
            </Box>
          )}

          {/* ==================== MOBILE PORTAL TAB (HR ONLY) ==================== */}
          {activeTab === "portal" && currentPersona.isHr && (
            <Box key="tab-portal" className="animate-view-enter">
              <MobilePortalView
                clockKey={clock?.today}
                onChanged={() => {
                  void loadAll();
                  bumpDetail();
                }}
              />
            </Box>
          )}
        </Box>
      </Box>

      {/* Modals & Drawer */}
      <NewHireDetailModal
        hireId={selectedHireId}
        demoUser={currentPersona.email}
        isHr={Boolean(currentPersona.isHr)}
        roleType={currentPersona.roleType}
        currentUserId={staffProfile?.id}
        currentTeams={currentTeams}
        canEvaluateProbation={canEvaluateProbation}
        refreshKey={detailRefreshKey}
        onClose={() => setSelectedHireId(null)}
        onChanged={(msg) => {
          loadAll();
          bumpDetail();
          showToast(msg);
        }}
        onOpenTaskComplete={setCompletingTask}
        onOpenSkipTask={openSkipTaskModal}
        onGenerateActionLink={handleGenerateActionLink}
        onOpenConfirmModal={(h) => setConfirmingHire(h)}
        onOpenRejectHire={openRejectHireModal}
        onOpenWithdrawHire={openWithdrawHireModal}
        onOpenRejectDoc={openRejectDocModal}
        onOpenWaiveDoc={openWaiveDocModal}
      />

      <ConfirmHireModal
        hire={confirmingHire}
        demoUser={currentPersona.email}
        onClose={() => setConfirmingHire(null)}
        onConfirmed={(msg) => {
          loadAll();
          bumpDetail();
          showToast(msg);
        }}
      />

      <ReasonActionModal
        config={reasonAction}
        onClose={() => setReasonAction(null)}
      />

      <ImportHireModal
        open={importOpen}
        clockToday={clock?.today}
        onClose={() => setImportOpen(false)}
        onImported={(msg) => {
          loadAll();
          showToast(msg);
        }}
      />

      <CompleteTaskModal
        task={completingTask}
        demoUser={currentPersona.email}
        onClose={() => setCompletingTask(null)}
        onDone={(msg) => {
          loadAll();
          bumpDetail();
          showToast(msg);
        }}
      />

      <ActionLinkResultModal
        linkData={actionLinkData}
        onClose={() => setActionLinkData(null)}
      />

      {/* Command Palette Search */}
      <Dialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        fullWidth
        maxWidth="sm"
        slots={{ transition: Grow }}
        transitionDuration={200}
        aria-label="ค้นหาด่วน"
        slotProps={{
          paper: {
            sx: {
              alignSelf: "flex-start",
              mt: 10,
              overflow: "hidden",
            },
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.5}
          sx={{ px: 2.25, py: 1.5, borderBottom: "1px solid", borderColor: "divider" }}
        >
          <Search size={18} color="#94A3B8" />
          <InputBase
            autoFocus
            fullWidth
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อพนักงาน, ตำแหน่ง, หรืองาน..."
            sx={{ fontSize: 14.5 }}
          />
          <IconButton size="small" onClick={() => setSearchOpen(false)} aria-label="ปิดค้นหา">
            <X size={16} />
          </IconButton>
        </Stack>

        <Box sx={{ maxHeight: 340, overflowY: "auto", p: 1.5 }}>
          {searchResults.hires.length === 0 && searchResults.tasks.length === 0 ? (
            <Typography sx={{ py: 4, textAlign: "center", fontSize: 13.5, color: "text.secondary" }}>
              {searchQuery.trim()
                ? `ไม่พบผลลัพธ์สำหรับ "${searchQuery.trim()}"`
                : "ยังไม่มีข้อมูลให้ค้นหา"}
            </Typography>
          ) : (
          <Stack spacing={1.5}>
            {searchResults.hires.length > 0 && (
              <Box>
                <Typography
                  sx={{
                    px: 1,
                    pb: 0.5,
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "text.secondary",
                    textTransform: "uppercase",
                  }}
                >
                  พนักงานใหม่
                </Typography>
                {searchResults.hires.map((h) => (
                  <ButtonBase
                    key={h.id}
                    onClick={() => {
                      setSelectedHireId(h.id);
                      setSearchOpen(false);
                    }}
                    sx={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      px: 1.5,
                      py: 1,
                      borderRadius: "12px",
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{h.name}</Typography>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                      {h.position}
                    </Typography>
                  </ButtonBase>
                ))}
              </Box>
            )}

            {searchResults.tasks.length > 0 && (
              <Box>
                <Typography
                  sx={{
                    px: 1,
                    pb: 0.5,
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "text.secondary",
                    textTransform: "uppercase",
                  }}
                >
                  งานที่ยังไม่เสร็จ
                </Typography>
                {searchResults.tasks.map((t) => (
                  <ButtonBase
                    key={t.id}
                    onClick={() => {
                      if (canCompleteTask(t)) {
                        setCompletingTask(t);
                      } else if (t.newHireId) {
                        setSelectedHireId(t.newHireId);
                      }
                      setSearchOpen(false);
                    }}
                    sx={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      px: 1.5,
                      py: 1,
                      borderRadius: "12px",
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <Typography noWrap sx={{ fontSize: 13, fontWeight: 500 }}>{t.title}</Typography>
                    <Typography sx={{ fontSize: 11.5, color: "text.secondary", ml: 1 }}>
                      {t.team || OWNER_TYPE_LABELS[t.ownerType] || t.ownerType}
                    </Typography>
                  </ButtonBase>
                ))}
              </Box>
            )}
          </Stack>
          )}
        </Box>
      </Dialog>

      {/* Mobile Bottom Nav (Role-based!) */}
      {mobileNavItems.length > 1 && (
        <Paper
          component="nav"
          aria-label="Mobile Navigation"
          sx={{
            display: { xs: "block", lg: "none" },
            position: "fixed",
            left: 12,
            right: 12,
            bottom: 12,
            zIndex: 40,
            borderRadius: "24px",
            p: "6px",
            border: isDark
              ? "1px solid rgba(212,175,55,0.24)"
              : "1px solid rgba(13,37,69,0.1)",
            bgcolor: isDark ? "rgba(13,26,46,0.95)" : "rgba(255,255,255,0.95)",
            backdropFilter: "blur(20px)",
            boxShadow: "0 14px 36px -8px rgba(13,37,69,0.28)",
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: `repeat(${mobileNavItems.length}, 1fr)`,
              gap: "2px",
            }}
          >
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <ButtonBase
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    py: 1,
                    gap: "2px",
                    borderRadius: "18px",
                    background: active
                      ? isDark
                        ? "linear-gradient(90deg, #E6C567, #C89B3C)"
                        : "#0D2545"
                      : "transparent",
                    color: active
                      ? isDark
                        ? "#08182E"
                        : "#F5DF99"
                      : isDark
                      ? "#94A3B8"
                      : "#5C697C",
                  }}
                >
                  <Icon size={18} />
                  <Typography sx={{ fontSize: 10, fontWeight: 600 }}>
                    {item.label}
                  </Typography>
                </ButtonBase>
              );
            })}
          </Box>
        </Paper>
      )}

      {/* Toast */}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={5000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        slots={{ transition: Grow }}
      >
        <Paper
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            minHeight: 48,
            px: 2.25,
            py: 1,
            borderRadius: 9999,
            bgcolor: "#0A1E3A",
            color: "#FFFFFF",
            border: "1px solid rgba(212,175,55,0.38)",
            boxShadow: "0 20px 50px -10px rgba(6,18,36,0.6)",
          }}
        >
          <CheckCircle2 size={16} color="#F0D588" />
          <Typography sx={{ fontSize: 13, fontWeight: 500, maxWidth: "65vw" }}>
            {toast}
          </Typography>
          <Button
            size="small"
            onClick={() => setToast(null)}
            sx={{
              minWidth: "auto",
              px: 1.5,
              py: 0.25,
              fontSize: 11.5,
              bgcolor: "rgba(212,175,55,0.2)",
              color: "#F5DF99",
              "&:hover": { bgcolor: "rgba(212,175,55,0.32)" },
            }}
          >
            ปิด
          </Button>
        </Paper>
      </Snackbar>
    </Box>
  );
}
