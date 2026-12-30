"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  Dialog,
  DialogContent,
  Divider,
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
  CheckCircle2,
  Clock,
  Link2,
  UserCheck,
  Sparkles,
  Search,
  X,
  Play,
  RefreshCw,
  Bell,
  BarChart3,
  Users,
  CheckSquare,
  Smartphone,
  Home,
  CalendarDays,
  MapPin,
  FileText,
  Gift,
} from "lucide-react";
import { api, addDaysIso, formatThaiDate } from "@/lib/api";
import { useColorMode } from "@/theme/ThemeRegistry";
import {
  canCompleteTask,
  canCreateLink,
  countTodo,
  getAllowedTabs,
  getDefaultTab,
  getRoleScopeLabel,
  hireExtras,
  isManagerPersona,
  isOpenTask,
  needsAck,
  isReviewTask,
  linkButtonLabel,
  needsHr,
  readinessText,
  summaryFromDetail,
  taskOwnerLabel,
  withRealReadiness,
  withReviewNotices,
} from "@/lib/taskAccess";
import { pollWhileVisible, readView, saveView } from "@/lib/viewState";
import {
  DB_VERSION,
  DEMO_PERSONAS,
  NEW_HIRE_PERSONAS,
  EMPLOYMENT_LABELS,
  STATUS_LABELS,
  TEAM_CODES,
  WORKMODE_LABELS,
  type DashboardData,
  type DemoPersona,
  type HireFocus,
  type NewHireSummary,
  type NotificationItem,
  type OnboardingTask,
} from "@/lib/types";
import { GlassSidebar, type ActiveTab } from "@/components/GlassSidebar";
import { MobileTopBar } from "@/components/MobileTopBar";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";
import {
  AnimatedNumber,
  MonochromeAreaChart,
  MonochromeBarChart,
} from "@/components/TalmoCharts";
import { NewHireDetailModal } from "@/components/NewHireDetailModal";
import { TaskDoneNote } from "@/components/TaskDoneNote";
import {
  DEFAULT_TASK_FILTER,
  TaskFilters,
  filterTasks,
  type TaskFilter,
} from "@/components/TaskFilters";
import { TaskIssueNote } from "@/components/TaskIssueNote";
import { HireStatusChip, PassedBanner } from "@/components/HireStatusChip";
import { HireAttention } from "@/components/HireAttention";
import { ImportHireModal } from "@/components/ImportHireModal";
import { GlassDatePicker } from "@/components/GlassDatePicker";
import {
  ActionLinkResultModal,
  CompleteTaskModal,
} from "@/components/TaskActionModal";
import { MobilePortalView } from "@/components/MobilePortalView";
import { NewHireWebWorkspace } from "@/components/NewHireWebWorkspace";
import type { PortalTabId } from "@/components/PortalAiBuddy";
import { NotificationsView, formatNotification } from "@/components/NotificationsView";
import { TasksByHireBoard } from "@/components/TasksByHireBoard";

type ReportMetricTab = "readiness" | "tasks" | "ontime" | "plan119";

/** เรื่องที่คนอื่นส่งมาให้ทำต่อ */
const POPUP_TEMPLATES = ["REVIEW_SUBMITTED", "DOC_SUBMITTED", "TASK_ISSUE", "PULSE_ALERT"];

const VIEW_KEY = "c2c-onboarding:view";
const TABS: ActiveTab[] = ["overview", "new-hires", "tasks", "notifications", "portal"];

interface SavedView {
  tab: ActiveTab;
  persona: string;
  team: string;
  taskFilter: TaskFilter;
  metric: ReportMetricTab;
  weeks: 6 | 12;
  hireId: string | null;
  sidebar: boolean;
  simDays: number;
}

/** งานที่เพิ่งปิด/แจ้งปัญหา ใช้อัปเดตหน้าจอทันทีโดยไม่ต้องรอโหลดใหม่ */
interface TaskPatch {
  taskId: string;
  status: "done" | "blocked" | "in_progress";
  openIssue: string | null;
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
}

export default function OnboardingApp() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const { darkMode, toggleDarkMode } = useColorMode();

  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [newHireTab, setNewHireTab] = useState<PortalTabId>("home");
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [currentPersona, setCurrentPersona] = useState<DemoPersona>(
    DEMO_PERSONAS[0]
  );

  // Reports controls
  const [reportMetric, setReportMetric] = useState<ReportMetricTab>("readiness");
  const [weeksSpan, setWeeksSpan] = useState<6 | 12>(12);
  const [selectedTeam, setSelectedTeam] = useState<string>("MY");
  const [taskFilter, setTaskFilter] = useState<TaskFilter>(DEFAULT_TASK_FILTER);

  // Backend data
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [newHires, setNewHires] = useState<NewHireSummary[]>([]);
  const [myTasks, setMyTasks] = useState<OnboardingTask[]>([]);
  const [teamTasksMap, setTeamTasksMap] = useState<
    Record<string, OnboardingTask[]>
  >({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  // รายการแจ้งเตือนชุดนี้เป็นของบัญชีไหน (ตอนเพิ่งสลับบัญชี ข้อมูลเก่ายังค้างอยู่ครู่หนึ่ง)
  const [notificationsOwner, setNotificationsOwner] = useState("");
  const [simulating, setSimulating] = useState(false);
  // วันที่จำลองล่าสุด นับจากวันนี้ (กดข้ามซ้ำแล้วเดินหน้าต่อ)
  const [simDays, setSimDays] = useState(0);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [dbOutdated, setDbOutdated] = useState(false);

  // Modals & MUI Snackbar Toast
  const [selectedHireId, setSelectedHireId] = useState<string | null>(null);
  // เปิดรายละเอียดตรงแท็บที่เกี่ยวข้อง (จากแจ้งเตือนหรือป้ายบนการ์ด)
  const [focusTab, setFocusTab] = useState<{ tab: HireFocus } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [confirmingHire, setConfirmingHire] = useState<NewHireSummary | null>(null);
  const [confirmStartDate, setConfirmStartDate] = useState<string>(addDaysIso(14));
  const [confirmingBusy, setConfirmingBusy] = useState(false);
  const [completingTask, setCompletingTask] = useState<OnboardingTask | null>(
    null
  );
  const [completingMode, setCompletingMode] = useState<"complete" | "issue">(
    "complete"
  );
  const [actionLinkData, setActionLinkData] = useState<{
    taskTitle: string;
    token: string;
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [taskPatch, setTaskPatch] = useState<TaskPatch | null>(null);
  const [restored, setRestored] = useState(false);
  const loadSeq = useRef(0);

  // กด F5 แล้วกลับมาหน้าเดิม (อ่านหลัง mount เพื่อไม่ให้ HTML จาก server ต่างจาก client)
  useEffect(() => {
    const v = readView<SavedView>(VIEW_KEY);
    const persona =
      DEMO_PERSONAS.find((x) => x.email === v.persona) ??
      NEW_HIRE_PERSONAS.find((x) => x.email === v.persona) ??
      (v.persona?.startsWith("newhire:")
        ? {
            email: v.persona,
            label: v.persona.replace(/^newhire:/, ""),
            roleLabel: "พนักงานใหม่ · พอร์ทัลน้องใหม่",
            shortCode: "NH",
            accent: "from-amber-400 to-blue-900",
            isNewHire: true,
            employeeId: v.persona.replace(/^newhire:/, ""),
          }
        : undefined);
    if (persona) {
      setCurrentPersona(persona);
      const allowed = getAllowedTabs(persona);
      if (persona.isNewHire) {
        setActiveTab("portal");
      } else if (v.tab && allowed.includes(v.tab)) {
        setActiveTab(v.tab);
      } else {
        setActiveTab(getDefaultTab(persona));
      }
      if (!persona.isHr) {
        setSelectedTeam("MY");
      } else if (v.team) {
        setSelectedTeam(v.team);
      }
    } else {
      if (v.tab && TABS.includes(v.tab)) setActiveTab(v.tab);
      if (v.team) setSelectedTeam(v.team);
    }
    if (v.taskFilter) setTaskFilter({ ...DEFAULT_TASK_FILTER, ...v.taskFilter });
    if (v.metric) setReportMetric(v.metric);
    if (v.weeks === 6 || v.weeks === 12) setWeeksSpan(v.weeks);
    if (v.hireId) setSelectedHireId(v.hireId);
    // จอแคบเริ่มแบบย่อ จะได้มีที่ให้เนื้อหา
    if (typeof v.simDays === "number") setSimDays(v.simDays);
    setSidebarExpanded(v.sidebar ?? window.innerWidth >= 1200);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const view: SavedView = {
      tab: activeTab,
      persona: currentPersona.email,
      team: selectedTeam,
      taskFilter,
      metric: reportMetric,
      weeks: weeksSpan,
      hireId: selectedHireId,
      sidebar: sidebarExpanded,
      simDays,
    };
    saveView(VIEW_KEY, view);
  }, [
    restored,
    activeTab,
    currentPersona.email,
    selectedTeam,
    taskFilter,
    reportMetric,
    weeksSpan,
    selectedHireId,
    sidebarExpanded,
    simDays,
  ]);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadAll = useCallback(
    async (persona: DemoPersona = currentPersona, silent = false) => {
      // บัญชีพนักงานใหม่ใช้งานเฉพาะพอร์ทัล ไม่ต้องเรียก API หลังบ้านของเจ้าหน้าที่
      if (persona.isNewHire) {
        setBackendError(null);
        return;
      }
      // ถ้ามีการโหลดรอบใหม่กว่า ให้ทิ้งผลรอบเก่า ไม่ให้ข้อมูลเก่าทับของใหม่
      const seq = ++loadSeq.current;
      const stale = () => seq !== loadSeq.current;
      if (!silent) setBackendError(null);
      try {
        const myT = (await api.getMyTasks(persona.email)) ?? [];
        if (stale()) return;

        if (persona.isHr) {
          const [dash, hires, notifs, ...teamLists] = await Promise.all([
            api.getDashboard(persona.email),
            api.getNewHires(persona.email),
            api.getNotifications(persona.email, 200),
            ...TEAM_CODES.map((tc) =>
              api.getTeamTasks(persona.email, tc.code, true)
            ),
          ]);
          // ฟังก์ชันในฐานข้อมูลรุ่นเก่าไม่ส่งรหัสพนักงานกับจำนวนงานมาในรายชื่อ: เติมจากรายละเอียดรายคน
          const fullHires = await Promise.all(
            (hires ?? []).map(async (h) => {
              if (h.employeeId && h.reviewPending !== undefined) return h;
              const d = await api.getNewHireDetail(persona.email, h.id);
              return { ...h, employeeId: d.employeeId, ...hireExtras(d) };
            })
          );
          if (stale()) return;
          setMyTasks(myT);
          setDashboard(dash);
          setNewHires(fullHires.map(withRealReadiness));
          setNotifications(withReviewNotices(notifs ?? [], fullHires));
          setDbOutdated((hires ?? []).some((h) => (h.dbVersion ?? 0) < DB_VERSION));
          setNotificationsOwner(persona.email);
          const nextMap: Record<string, OnboardingTask[]> = {};
          TEAM_CODES.forEach((tc, idx) => {
            nextMap[tc.code] = teamLists[idx] ?? [];
          });
          setTeamTasksMap(nextMap);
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
          const hireIds = new Set(
            [...myT, ...Object.values(nextMap).flat()].flatMap((t) =>
              t.newHireId ? [t.newHireId] : []
            )
          );
          const [notifs, ...details] = await Promise.all([
            // backend รุ่นเก่าให้เฉพาะ HR ดูแจ้งเตือน
            api.getNotifications(persona.email, 200).catch(() => []),
            ...[...hireIds].map((id) => api.getNewHireDetail(persona.email, id)),
          ]);
          if (stale()) return;
          setMyTasks(myT);
          setTeamTasksMap(nextMap);
          setNewHires(
            details
              .map((d) => withRealReadiness(summaryFromDetail(d)))
              .sort((a, b) => a.startDate.localeCompare(b.startDate))
          );
          // ข้อมูลชุดนี้เป็นของ HR เท่านั้น ห้ามค้างจากบัญชีก่อนหน้า
          setDashboard(null);
          setNotifications(notifs ?? []);
          setNotificationsOwner(persona.email);
        }
        setBackendError(null);
      } catch (err) {
        // รอบอัปเดตเบื้องหลังล้มเหลว: คงข้อมูลเดิมไว้ รอบหน้าลองใหม่เอง
        if (!stale() && !silent) setBackendError((err as Error).message);
      }
    },
    [currentPersona]
  );

  useEffect(() => {
    if (!restored) return;
    loadAll(currentPersona);
    return pollWhileVisible(() => loadAll(currentPersona, true));
  }, [restored, currentPersona, loadAll]);

  const handleTaskDone = useCallback(
    (msg: string, patch: TaskPatch) => {
      const apply = (t: OnboardingTask) =>
        t.id === patch.taskId
          ? {
              ...t,
              status: patch.status,
              openIssue: patch.openIssue,
              ...(patch.acknowledgedAt && {
                acknowledgedAt: patch.acknowledgedAt,
                acknowledgedBy: patch.acknowledgedBy,
              }),
              completedAt: patch.status === "done" ? new Date().toISOString() : t.completedAt,
            }
          : t;
      setMyTasks((prev) => prev.map(apply));
      setTeamTasksMap((prev) =>
        Object.fromEntries(
          Object.entries(prev).map(([k, list]) => [k, list.map(apply)])
        )
      );
      setTaskPatch(patch);
      loadAll();
      showToast(msg);
    },
    [loadAll, showToast]
  );

  async function handleAcknowledge(tasks: OnboardingTask[]) {
    try {
      for (const t of tasks) {
        const res = await api.acknowledgeTask(currentPersona.email, t.id);
        handleTaskDone(
          tasks.length > 1 ? `รับทราบแล้ว ${tasks.length} งาน` : `รับทราบงาน "${t.title}" แล้ว`,
          {
            taskId: t.id,
            status: res.status as TaskPatch["status"],
            openIssue: res.openIssue,
            acknowledgedAt: res.acknowledgedAt,
            acknowledgedBy: res.acknowledgedBy,
          }
        );
      }
    } catch (err) {
      showToast((err as Error).message);
    }
  }

  const handleSelectPersona = useCallback(
    (p: DemoPersona) => {
      setCurrentPersona(p);
      const allowed = getAllowedTabs(p);
      if (p.isNewHire) {
        setSelectedHireId(null);
        setActiveTab("portal");
        showToast(`สลับบัญชีเป็น ${p.label} (${p.roleLabel})`);
        return;
      }
      if (!p.isHr) {
        // โรลที่ไม่ใช่ HR ดูเฉพาะ "งานของฉัน" เท่านั้น (ไม่มีปุ่มฝ่ายซ้ำ)
        setSelectedTeam("MY");
        setActiveTab((prev) =>
          allowed.includes(prev) ? prev : getDefaultTab(p)
        );
      } else {
        setSelectedTeam("MY");
      }
      showToast(`สลับบัญชีเป็น ${p.label} (${p.roleLabel})`);
    },
    [showToast]
  );

  const handleQuickCompleteTask = useCallback(
    async (task: OnboardingTask) => {
      try {
        await api.completeTask(currentPersona.email, task.id);
        handleTaskDone(`ปิดงาน "${task.title}" เรียบร้อยแล้ว ✓`, {
          taskId: task.id,
          status: "done",
          openIssue: null,
        });
      } catch (err) {
        showToast((err as Error).message);
      }
    },
    [currentPersona.email, handleTaskDone, showToast]
  );

  async function handleConfirmHireQuick(hire: NewHireSummary, chosenStartDate?: string) {
    setConfirmingBusy(true);
    try {
      let buddyId: string | undefined;
      try {
        const b = await api.getMe("buddy@demo.local");
        buddyId = b.id;
      } catch {
        // optional
      }
      const res = await api.confirmNewHire(currentPersona.email, hire.id, {
        startDate: chosenStartDate || hire.startDate,
        buddyId,
      });
      setConfirmingHire(null);
      await loadAll();
      showToast(
        `ยืนยัน ${hire.name} (เริ่ม ${formatThaiDate(
          chosenStartDate || hire.startDate
        )}) สำเร็จ → สร้างแผน ${res.tasks} งานอัตโนมัติ`
      );
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setConfirmingBusy(false);
    }
  }

  async function handleGenerateActionLink(task: OnboardingTask) {
    try {
      const res = await api.createActionLink(currentPersona.email, task.id);
      setActionLinkData({ taskTitle: task.title, token: res.token });
      showToast(`สร้างลิงก์กดทำเสร็จสำหรับ "${task.title}" แล้ว`);
    } catch (err) {
      showToast((err as Error).message);
    }
  }

  /** ข้ามไปวันที่กำหนด (วันที่จำลองไม่ย้อนกลับ) */
  function handleJumpToDate(iso: string) {
    const base = confirmedCount === 0 ? 0 : simDays;
    const days = Math.round((Date.parse(iso) - Date.parse(addDaysIso(0))) / 86_400_000);
    return handleRunDailyJobs(Math.max(days - base, 0));
  }

  async function handleRunDailyJobs(step = 10) {
    setSimulating(true);
    try {
      // ล้างฐานข้อมูลแล้วเริ่มใหม่ = ยังไม่มีใครมีแผน ให้นับจากวันนี้อีกครั้ง
      const base = confirmedCount === 0 ? 0 : simDays;
      const targetDate = addDaysIso(base + step);
      const res = await api.runDailyJobs(currentPersona.email, targetDate);
      setSimDays(base + step);
      await loadAll();
      showToast(
        `จำลองถึงวันที่ ${formatThaiDate(targetDate)}: เริ่มงาน ${
          res.started ?? 0
        } · เตือน ${res.reminders ?? 0} · ยกระดับ ${
          Number(res.escalatedToTeamLead ?? 0) + Number(res.escalatedToHr ?? 0)
        }`
      );
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSimulating(false);
    }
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
      h.readinessPct === null ? "ยังไม่มีแผน" : String(h.readinessPct),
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
    a.download = `c2c-onboarding-${addDaysIso(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`ส่งออกรายงาน CSV (${newHires.length} รายการ) เรียบร้อย`);
  }

  // Live Aggregate Stats
  const pendingCount = useMemo(
    () => newHires.filter((h) => h.status === "pending_confirmation").length,
    [newHires]
  );
  // หน้าพนักงานใหม่: คนที่รอ HR จัดการขึ้นก่อน คนที่ผ่านทดลองงานแล้วอยู่ท้าย
  const hiresInOrder = useMemo(() => {
    const rank = (h: NewHireSummary) =>
      currentPersona.isHr && needsHr(h) ? 0 : h.status === "passed" ? 2 : 1;
    return [...newHires].sort((a, b) => rank(a) - rank(b));
  }, [newHires, currentPersona.isHr]);
  const confirmedCount = useMemo(
    () => newHires.filter((h) => h.status !== "pending_confirmation").length,
    [newHires]
  );
  const avgReadiness = useMemo(() => {
    const active = newHires.filter(
      (h) => h.readinessPct !== null && h.readinessPct !== undefined
    );
    if (active.length === 0) return 0;
    return Math.round(
      active.reduce((acc, h) => acc + (h.readinessPct ?? 0), 0) / active.length
    );
  }, [newHires]);

  const allTeamTasks = useMemo(
    () => Object.values(teamTasksMap).flat(),
    [teamTasksMap]
  );
  const doneTaskCount = useMemo(
    () => allTeamTasks.filter((t) => t.status === "done").length,
    [allTeamTasks]
  );
  const openTaskCount = useMemo(() => {
    const source = currentPersona.isHr ? allTeamTasks : myTasks;
    return source.filter((t) =>
      ["pending", "in_progress", "blocked"].includes(t.status)
    ).length;
  }, [allTeamTasks, myTasks, currentPersona.isHr]);
  const totalOverdue = useMemo(
    () => allTeamTasks.filter((t) => isOpenTask(t) && t.daysOverdue > 0).length,
    [allTeamTasks]
  );
  const onTimePct = useMemo(() => {
    const total = allTeamTasks.length;
    if (total === 0) return 100;
    return Math.max(0, Math.round(((total - totalOverdue) / total) * 100));
  }, [allTeamTasks.length, totalOverdue]);

  const reportView = useMemo(() => {
    // ตัวเลขการ์ดและกราฟแท่งคำนวณจากข้อมูลจริงทั้งหมด
    // กราฟเส้นย้อนหลังเป็นข้อมูลตัวอย่าง (ระบบเพิ่งเริ่มใช้) ยกเว้นจุดสุดท้ายที่เป็นค่าปัจจุบัน
    const today = new Date();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const trend = (history: number[], live: number, baseline?: number[]) =>
      [...history, live]
        .map((value, i) => {
          const d = new Date(monday);
          d.setDate(monday.getDate() - (11 - i) * 7);
          return {
            label: d.toLocaleDateString("th-TH", { day: "numeric", month: "short" }),
            value,
            ...(baseline ? { baseline: baseline[i] } : {}),
          };
        })
        .slice(-weeksSpan);
    const SAMPLE = "ข้อมูลตัวอย่าง ยกเว้นจุดสุดท้ายคือค่าปัจจุบัน";

    const planned = newHires.filter((h) => h.readinessPct !== null);
    const readyCount = planned.filter((h) => h.readinessPct === 100).length;
    const byTeam = (value: (list: OnboardingTask[]) => number) =>
      TEAM_CODES.map((tc) => ({
        key: tc.code,
        label: tc.label,
        sublabel: tc.label,
        value: value(teamTasksMap[tc.code] ?? []),
      }));
    const shortName = (name: string) => name.split(" ")[0];

    if (reportMetric === "readiness") {
      return {
        heroLabel: "ความพร้อมวันแรกเฉลี่ย",
        heroValue: avgReadiness,
        heroSuffix: "%",
        heroDelta: `มีแผนแล้ว ${planned.length} คน`,
        heroFootnote: `รอยืนยัน ${pendingCount} คน`,
        card2: { label: "พร้อมครบ 100%", value: readyCount, suffix: " คน", caption: `จาก ${planned.length} คนที่มีแผน` },
        card3: {
          label: "เริ่มงานใน 14 วัน",
          value: dashboard?.startingIn14Days?.length ?? 0,
          suffix: " คน",
          caption: `ใกล้เริ่มงานแต่ยังไม่พร้อม ${dashboard?.notReadyForDay1 ?? 0} คน`,
        },
        card4: {
          label: "งานฝ่ายสนับสนุนต่อคน",
          value: planned.length > 0 ? allTeamTasks.length / planned.length : 0,
          decimals: 1,
          suffix: " งาน",
          caption: "ตามแผน Onboarding 119 วัน",
        },
        areaTitle: "แนวโน้มความพร้อมวันแรก",
        areaSubtitle: SAMPLE,
        areaUnit: "%",
        areaMax: 100,
        areaPoints: trend([76, 78, 77, 81, 79, 82, 80, 84, 86, 89, 87], avgReadiness),
        barTitle: "ความพร้อมรายคน",
        barSubtitle: "ข้อมูลจริง · นับเฉพาะงานสำคัญวันแรก",
        barUnit: "%",
        barItems: planned.slice(0, 12).map((h) => ({
          key: h.id,
          label: shortName(h.name),
          sublabel: h.name,
          value: h.readinessPct ?? 0,
        })),
      };
    }

    if (reportMetric === "tasks") {
      const open = allTeamTasks.filter(isOpenTask).length;
      return {
        heroLabel: "งานฝ่ายสนับสนุนทั้งหมด",
        heroValue: allTeamTasks.length,
        heroSuffix: " งาน",
        heroDelta: `เสร็จแล้ว ${doneTaskCount}`,
        heroFootnote: `ค้างดำเนินการ ${open} งาน`,
        card2: { label: "งานที่เปิดอยู่", value: open, suffix: " งาน", caption: "รวม 6 ฝ่ายสนับสนุน" },
        card3: { label: "ปิดงานแล้ว", value: doneTaskCount, suffix: " งาน", caption: "ปิดโดยผู้รับผิดชอบ" },
        card4: {
          label: "งานเกินกำหนด",
          value: totalOverdue,
          suffix: " งาน",
          caption: totalOverdue === 0 ? "ไม่มีงานเลยกำหนด" : "ระบบแจ้งหัวหน้าฝ่าย แล้วยกระดับถึง HR",
        },
        areaTitle: "แนวโน้มจำนวนงาน",
        areaSubtitle: SAMPLE,
        areaUnit: "",
        areaMax: undefined,
        areaPoints: trend([18, 22, 19, 25, 21, 24, 22, 26, 28, 31, 27], allTeamTasks.length),
        barTitle: "งานค้างแยกตามฝ่าย",
        barSubtitle: "ข้อมูลจริง · ชี้ที่แท่งเพื่ออ่านค่า",
        barUnit: " งาน",
        barItems: byTeam((list) => list.filter(isOpenTask).length),
      };
    }

    if (reportMetric === "ontime") {
      return {
        heroLabel: "งานที่ไม่เลยกำหนด",
        heroValue: onTimePct,
        heroSuffix: "%",
        heroDelta: `เลยกำหนด ${totalOverdue}`,
        heroFootnote: `จาก ${allTeamTasks.length} งานฝ่ายสนับสนุน`,
        card2: { label: "ปิดงานแล้ว", value: doneTaskCount, suffix: " งาน", caption: `จากทั้งหมด ${allTeamTasks.length} งาน` },
        card3: { label: "แจ้งเตือนที่สร้างแล้ว", value: notifications.length, suffix: " รายการ", caption: "เตือนอัตโนมัติก่อนครบกำหนด 3 วัน" },
        card4: { label: "งานเกินกำหนด", value: totalOverdue, suffix: " งาน", caption: "ยกระดับอัตโนมัติถึงหัวหน้า/HR" },
        areaTitle: "แนวโน้มงานตรงเวลา",
        areaSubtitle: SAMPLE,
        areaUnit: "%",
        areaMax: 100,
        areaPoints: trend([88, 91, 89, 93, 92, 90, 94, 95, 93, 96, 95], onTimePct),
        barTitle: "งานเลยกำหนดแยกตามฝ่าย",
        barSubtitle: "ข้อมูลจริง · ชี้ที่แท่งเพื่ออ่านค่า",
        barUnit: " งาน",
        barItems: byTeam((list) => list.filter((t) => isOpenTask(t) && t.daysOverdue > 0).length),
      };
    }

    const progress = planned.map((h) => {
      const list = allTeamTasks.filter((t) => t.newHireId === h.id);
      const done = list.filter((t) => t.status === "done" || t.status === "skipped").length;
      return {
        key: h.id,
        label: shortName(h.name),
        sublabel: h.name,
        value: list.length ? Math.round((done / list.length) * 100) : 0,
      };
    });
    const avgProgress = progress.length
      ? Math.round(progress.reduce((sum, x) => sum + x.value, 0) / progress.length)
      : 0;
    return {
      heroLabel: "พนักงานใหม่ในระบบ",
      heroValue: newHires.length,
      heroSuffix: " คน",
      heroDelta: `รอยืนยัน ${pendingCount}`,
      heroFootnote: `มีแผนแล้ว ${planned.length} คน`,
      card2: { label: "ใกล้ครบทดลองงาน", value: dashboard?.probationDueIn14Days ?? 0, suffix: " คน", caption: "ภายใน 14 วันข้างหน้า" },
      card3: {
        label: "ผ่านทดลองงานแล้ว",
        value: newHires.filter((h) => h.status === "passed").length,
        suffix: " คน",
        caption: "ส่งผลกลับ Manpower อัตโนมัติ",
      },
      card4: {
        label: "เชื่อมต่อ Manpower ผิดพลาด",
        value: dashboard?.integrationFailures ?? 0,
        suffix: " รายการ",
        caption: dashboard?.integrationFailures ? "มีรายการที่ต้องตรวจสอบ" : "ไม่มีข้อผิดพลาด",
      },
      areaTitle: "แนวโน้มความคืบหน้าแผน 119 วัน",
      areaSubtitle: SAMPLE,
      areaUnit: "%",
      areaMax: 100,
      areaPoints: trend([52, 58, 63, 66, 71, 74, 78, 82, 85, 89, 92], avgProgress),
      barTitle: "งานที่เสร็จรายคน",
      barSubtitle: "ข้อมูลจริง (งานฝ่ายสนับสนุน) · ชี้ที่แท่งเพื่ออ่านค่า",
      barUnit: "%",
      barItems: progress.slice(0, 12),
    };
  }, [
    reportMetric,
    weeksSpan,
    avgReadiness,
    allTeamTasks,
    teamTasksMap,
    doneTaskCount,
    totalOverdue,
    onTimePct,
    newHires,
    pendingCount,
    dashboard,
    notifications.length,
  ]);

  const todoCount = useMemo(() => countTodo(notifications), [notifications]);

  // มีคนส่งเรื่องมาให้ระหว่างเปิดหน้าไหนอยู่ก็ตาม: เด้งบอกบนจอ
  const knownTodo = useRef<{ email: string; ids: Set<string> } | null>(null);
  useEffect(() => {
    if (notificationsOwner !== currentPersona.email) return;
    const incoming = notifications.filter(
      (n) => n.mine && n.open && POPUP_TEMPLATES.includes(n.template)
    );
    const known = knownTodo.current;
    knownTodo.current = {
      email: currentPersona.email,
      ids: new Set(incoming.map((n) => n.id)),
    };
    if (known?.email !== currentPersona.email) return; // โหลดครั้งแรกของบัญชีนี้
    const fresh = incoming.filter((n) => !known.ids.has(n.id));
    if (fresh.length === 0) return;
    const view = formatNotification(fresh[0]);
    showToast(
      fresh.length === 1
        ? `${view.badge} · ${view.title}`
        : `มีเรื่องใหม่รอคุณ ${fresh.length} เรื่อง ดูที่เมนูแจ้งเตือน`
    );
  }, [notifications, notificationsOwner, currentPersona.email, showToast]);

  const openHire = useCallback((hireId: string, tab: HireFocus) => {
    setFocusTab({ tab });
    setSelectedHireId(hireId);
  }, []);

  const allowedTabs = useMemo(
    () => getAllowedTabs(currentPersona),
    [currentPersona]
  );
  const effectiveTab: ActiveTab = allowedTabs.includes(activeTab)
    ? activeTab
    : getDefaultTab(currentPersona);

  const visibleHiresInOrder = useMemo(() => {
    if (isManagerPersona(currentPersona)) {
      const mine = hiresInOrder.filter((h) => h.manager === currentPersona.label);
      return mine.length > 0 ? mine : hiresInOrder;
    }
    return hiresInOrder;
  }, [hiresInOrder, currentPersona]);

  const scopeTasks = useMemo(() => {
    if (!currentPersona.isHr) return myTasks;
    return selectedTeam === "MY"
      ? myTasks
      : selectedTeam === "ALL"
      ? allTeamTasks
      : teamTasksMap[selectedTeam] ?? [];
  }, [currentPersona.isHr, selectedTeam, myTasks, allTeamTasks, teamTasksMap]);

  const displayedTasks = useMemo(
    () => filterTasks(scopeTasks, taskFilter),
    [scopeTasks, taskFilter]
  );
  // ตัวเลขบนปุ่มฝ่าย = จำนวนที่จะเห็นเมื่อกด ตามตัวกรองที่เลือกอยู่
  const countShown = (list: OnboardingTask[]) => filterTasks(list, taskFilter).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q)
      return { hires: newHires.slice(0, 4), tasks: allTeamTasks.slice(0, 4) };
    return {
      hires: newHires.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          (h.position ?? "").toLowerCase().includes(q) ||
          (h.orgUnit ?? "").toLowerCase().includes(q)
      ),
      tasks: allTeamTasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.newHire ?? "").toLowerCase().includes(q) ||
            (t.team ?? "").toLowerCase().includes(q)
        )
        .slice(0, 6),
    };
  }, [searchQuery, newHires, allTeamTasks]);

  const handleToggleSidebar = useCallback(
    () => setSidebarExpanded((v) => !v),
    []
  );
  const handleOpenSearch = useCallback(() => setSearchOpen(true), []);
  const handleOpenImport = useCallback(() => setImportOpen(true), []);

  return (
    <Box
      sx={{
        position: "relative",
        minHeight: "100vh",
        width: "100%",
        // ซ่อนจนกว่าจะรู้หน้าล่าสุด ไม่ให้หน้า Reports แวบขึ้นมาก่อน
        visibility: restored ? "visible" : "hidden",
      }}
    >
      {/* Ambient Supalai Prestige Gold & Navy Mist */}
      <Box aria-hidden className="ambient-aura" />

      {/* Supalai Smoked Navy Glass Sidebar (Pure MUI 7) */}
      <GlassSidebar
        activeTab={effectiveTab}
        onSelectTab={setActiveTab}
        newHireTab={newHireTab}
        onSelectNewHireTab={setNewHireTab}
        expanded={sidebarExpanded}
        onToggleExpand={handleToggleSidebar}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        currentPersona={currentPersona}
        onSelectPersona={handleSelectPersona}
        newHires={newHires}
        onSelectHire={setSelectedHireId}
        hrWaitingCount={currentPersona.isHr ? newHires.filter(needsHr).length : 0}
        openTaskCount={openTaskCount}
        notifCount={todoCount}
        avgReadiness={avgReadiness}
        onOpenSearch={handleOpenSearch}
        onOpenImportModal={handleOpenImport}
      />

      {/* Main Editorial Canvas */}
      <Box
        className={`workspace-shell ${
          sidebarExpanded ? "is-expanded" : "is-collapsed"
        }`}
      >
        <MobileTopBar
          onSelectTab={setActiveTab}
          notifCount={currentPersona.isNewHire ? 0 : todoCount}
          currentPersona={currentPersona}
          newHires={newHires}
          onSelectPersona={handleSelectPersona}
          onOpenSearch={handleOpenSearch}
          onOpenImportModal={handleOpenImport}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
        />

        <Box
          component="main"
          sx={{
            mx: "auto",
            maxWidth: 1380,
            px: { xs: 2, sm: 3, lg: 4 },
            pt: 3,
            pb: 12,
          }}
        >
          {dbOutdated && currentPersona.isHr && (
            <Alert severity="warning" sx={{ mb: 2.5, borderRadius: "18px" }}>
              ฐานข้อมูลยังเป็นรุ่นเก่า บางอย่างจึงยังไม่ทำงาน เปิด Git Bash ที่โฟลเดอร์โปรเจกต์แล้วรัน{" "}
              <code>docker compose up -d --build</code> (ข้อมูลไม่หาย)
            </Alert>
          )}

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

          {/* ==================== DEDICATED NEW HIRE WEB PORTAL ==================== */}
          {currentPersona.isNewHire ? (
            <NewHireWebWorkspace
              employeeId={currentPersona.employeeId || "EMP-DEMO-0001"}
              employeeLabel={currentPersona.label}
              roleLabel={currentPersona.roleLabel}
              activeTab={newHireTab}
              onSelectTab={setNewHireTab}
            />
          ) : (
            <>
              {/* ==================== OVERVIEW (TALMO REPORTS) ==================== */}
              {effectiveTab === "overview" && (
            <Stack key="tab-overview" spacing={2.5} className="animate-view-enter">
              <Stack
                direction="row"
                flexWrap="wrap"
                alignItems="flex-end"
                justifyContent="space-between"
                gap={2}
              >
                <Box>
                  <Typography
                    variant="h1"
                    sx={{ fontSize: 32, color: isDark ? "#FFF" : "#0D2545" }}
                  >
                    Reports
                  </Typography>
                  <Typography sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
                    ติดตามความพร้อมพนักงานใหม่ตั้งแต่รับเข้าถึงผ่านทดลองงาน 119 วัน
                  </Typography>
                </Box>

                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<Download size={15} />}
                  onClick={handleExportCsv}
                  sx={{ height: 40, px: 2.5 }}
                >
                  Export CSV
                </Button>
              </Stack>

              {/* Liquid Segmented Filter Controls */}
              <Stack
                direction="row"
                flexWrap="wrap"
                alignItems="center"
                justifyContent="space-between"
                gap={1.5}
                sx={{ pt: 0.5 }}
              >
                <LiquidSegmentedControl
                  value={reportMetric}
                  onChange={setReportMetric}
                  options={[
                    { id: "readiness", label: "ความพร้อมวันแรก" },
                    { id: "tasks", label: "งานเตรียมพร้อม" },
                    { id: "ontime", label: "ตรงเวลา" },
                    { id: "plan119", label: "แผน 119 วัน" },
                  ]}
                />

                <LiquidSegmentedControl
                  size="sm"
                  value={String(weeksSpan) as "6" | "12"}
                  onChange={(v) => setWeeksSpan(v === "6" ? 6 : 12)}
                  options={[
                    { id: "6", label: "6 สัปดาห์" },
                    { id: "12", label: "12 สัปดาห์" },
                  ]}
                />
              </Stack>

              {/* 4-Column KPI Row using MUI v7 Grid */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
                  <Box
                    className="talmo-hero-card"
                    sx={{
                      p: 2.75,
                      minHeight: 146,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontSize: 12, fontWeight: 500, color: "#B8C7DC" }}>
                        {reportView.heroLabel}
                      </Typography>
                      <Typography
                        sx={{
                          mt: 1,
                          fontSize: 32,
                          fontWeight: 600,
                          lineHeight: 1,
                          letterSpacing: "-0.03em",
                          color: "#FFF",
                        }}
                      >
                        <AnimatedNumber
                          value={reportView.heroValue}
                          suffix={reportView.heroSuffix}
                        />
                      </Typography>
                    </Box>
                    <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 2.5 }}>
                      <Chip
                        size="small"
                        label={reportView.heroDelta}
                        sx={{
                          height: 22,
                          fontSize: 11.5,
                          bgcolor: "rgba(212,175,55,0.2)",
                          color: "#F5DF99",
                          border: "1px solid rgba(212,175,55,0.3)",
                        }}
                      />
                      <Typography sx={{ fontSize: 11.5, color: "#9AB0CE" }}>
                        {reportView.heroFootnote}
                      </Typography>
                    </Stack>
                  </Box>
                </Grid>

                {[reportView.card2, reportView.card3, reportView.card4].map(
                  (card, idx) => (
                    <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={idx}>
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2.75,
                          minHeight: 146,
                          borderRadius: "20px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          transition: "border-color 220ms ease",
                          "&:hover": { borderColor: "rgba(200,155,60,0.35)" },
                        }}
                      >
                        <Box>
                          <Typography sx={{ fontSize: 12, fontWeight: 500, color: "text.secondary" }}>
                            {card.label}
                          </Typography>
                          <Typography
                            sx={{
                              mt: 1,
                              fontSize: 30,
                              fontWeight: 600,
                              lineHeight: 1,
                              letterSpacing: "-0.03em",
                              color: isDark ? "#FFF" : "#0D2545",
                            }}
                          >
                            <AnimatedNumber
                              value={card.value}
                              decimals={"decimals" in card ? (card.decimals as number) : 0}
                              suffix={card.suffix}
                            />
                          </Typography>
                        </Box>
                        <Typography sx={{ mt: 2.5, fontSize: 11.5, color: "text.secondary" }}>
                          {card.caption}
                        </Typography>
                      </Paper>
                    </Grid>
                  )
                )}
              </Grid>

              {/* 2-Column Charts Row */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, lg: 7 }}>
                  <MonochromeAreaChart
                    title={reportView.areaTitle}
                    subtitle={reportView.areaSubtitle}
                    unit={reportView.areaUnit}
                    maxOverride={reportView.areaMax}
                    points={reportView.areaPoints}
                  />
                </Grid>
                <Grid size={{ xs: 12, lg: 5 }}>
                  <MonochromeBarChart
                    title={reportView.barTitle}
                    subtitle={reportView.barSubtitle}
                    unit={reportView.barUnit}
                    items={reportView.barItems}
                  />
                </Grid>
              </Grid>

              {/* Pipeline List Card */}
              <Paper variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden" }}>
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
                  }}
                >
                  <Box>
                    <Typography
                      sx={{
                        fontSize: 15,
                        fontWeight: 600,
                        color: isDark ? "#FFF" : "#0D2545",
                      }}
                    >
                      ความคืบหน้าพนักงานใหม่รายคน
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                      พร้อมวันแรก = งานของ IT ธุรการ และหัวหน้าที่ติดป้าย "สำคัญวันแรก" (ไม่รวมเอกสารของน้อง)
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    {currentPersona.isHr && (
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={simulating}
                        startIcon={<Play size={12} fill="currentColor" />}
                        onClick={() => handleRunDailyJobs(10)}
                      >
                        {simulating ? "กำลังจำลอง..." : "ข้าม 10 วัน"}
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<RefreshCw size={12} />}
                      onClick={() => loadAll()}
                    >
                      รีเฟรช
                    </Button>
                  </Stack>
                </Stack>

                {newHires.length === 0 ? (
                  <Stack alignItems="center" sx={{ py: 6, px: 3, textAlign: "center" }}>
                    <Box
                      sx={{
                        width: 46,
                        height: 46,
                        borderRadius: "50%",
                        bgcolor: isDark ? "#D4AF37" : "#0D2545",
                        color: isDark ? "#08182E" : "#F0D588",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Sparkles size={20} />
                    </Box>
                    <Typography sx={{ mt: 1.5, fontSize: 15, fontWeight: 600 }}>
                      ยังไม่มีพนักงานใหม่ในระบบ
                    </Typography>
                    <Typography sx={{ mt: 0.5, maxWidth: 420, fontSize: 12.5, color: "text.secondary" }}>
                      {currentPersona.isHr
                        ? "จำลองระบบ Manpower ส่งพนักงานตัวอย่าง 3 คน (กิต · บีม · ฟ้า) เข้ามาทดสอบได้ทันที"
                        : "เมื่อ HR รับพนักงานและยืนยันแผนแล้ว คนที่คุณมีงานจะแสดงที่นี่"}
                    </Typography>
                    {currentPersona.isHr && (
                      <Button
                        variant="contained"
                        sx={{ mt: 2 }}
                        onClick={() => setImportOpen(true)}
                      >
                        + นำเข้าพนักงานตัวอย่าง 3 คน
                      </Button>
                    )}
                  </Stack>
                ) : (
                  newHires.map((h, idx) => (
                    <React.Fragment key={h.id}>
                      {idx > 0 && <Divider />}
                      <Stack
                        direction="row"
                        flexWrap="wrap"
                        alignItems="center"
                        justifyContent="space-between"
                        gap={2}
                        onClick={() => setSelectedHireId(h.id)}
                        sx={{
                          px: 3,
                          py: 1.75,
                          cursor: "pointer",
                          transition: "background-color 180ms ease",
                          "&:hover": {
                            bgcolor: isDark
                              ? "rgba(255,255,255,0.03)"
                              : "rgba(13,37,69,0.02)",
                          },
                        }}
                      >
                        <Box sx={{ flex: 1, minWidth: 220 }}>
                          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                              {h.name}
                            </Typography>
                            <HireStatusChip status={h.status} dark={isDark} />
                            {h.isUrgent && (
                              <Chip
                                size="small"
                                label="เร่งด่วน"
                                sx={{
                                  height: 22,
                                  fontSize: 10.5,
                                  bgcolor: "rgba(245,158,11,0.16)",
                                  color: isDark ? "#FCD34D" : "#B45309",
                                }}
                              />
                            )}
                            {h.overdueTasks > 0 && (
                              <Chip
                                size="small"
                                label={`ค้าง ${h.overdueTasks} งาน`}
                                sx={{
                                  height: 22,
                                  fontSize: 10.5,
                                  bgcolor: "rgba(244,63,94,0.14)",
                                  color: isDark ? "#FDA4AF" : "#BE123C",
                                }}
                              />
                            )}
                          </Stack>
                          <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
                            {h.position || "—"} · {h.orgUnit || "—"} ·{" "}
                            {EMPLOYMENT_LABELS[h.employmentType] ?? h.employmentType} /{" "}
                            {WORKMODE_LABELS[h.workMode] ?? h.workMode} · เริ่ม{" "}
                            {formatThaiDate(h.startDate)}
                          </Typography>
                        </Box>

                        <Box sx={{ width: 160 }}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            sx={{ mb: 0.5, fontSize: 11 }}
                          >
                            <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                              พร้อมวันแรก
                            </Typography>
                            <Typography className="tabular-nums" sx={{ fontSize: 11, fontWeight: 600 }}>
                              {readinessText(h)}
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={h.readinessPct ?? 0}
                            sx={{
                              height: 6,
                              borderRadius: 99,
                              bgcolor: isDark ? "rgba(255,255,255,0.1)" : "rgba(13,37,69,0.08)",
                              "& .MuiLinearProgress-bar": {
                                borderRadius: 99,
                                background:
                                  h.overdueTasks > 0
                                    ? "#E11D48"
                                    : isDark
                                    ? "linear-gradient(90deg, #C89B3C, #F0D588)"
                                    : "linear-gradient(90deg, #0D2545, #C89B3C)",
                              },
                            }}
                          />
                          <HireAttention hire={h} onOpen={(tab) => openHire(h.id, tab)} />
                        </Box>

                        <Stack
                          direction="row"
                          spacing={1}
                          alignItems="center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {currentPersona.isHr &&
                            h.status === "pending_confirmation" && (
                              <Button
                                size="small"
                                variant="contained"
                                startIcon={<UserCheck size={14} />}
                                onClick={() => handleConfirmHireQuick(h)}
                              >
                                ยืนยันสร้างแผน
                              </Button>
                            )}
                          <IconButton
                            size="small"
                            onClick={() => setSelectedHireId(h.id)}
                            sx={{
                              border: "1px solid",
                              borderColor: "divider",
                              "&:hover": {
                                bgcolor: isDark ? "#D4AF37" : "#0D2545",
                                color: isDark ? "#08182E" : "#F0D588",
                              },
                            }}
                          >
                            <ArrowUpRight size={16} />
                          </IconButton>
                        </Stack>
                      </Stack>
                    </React.Fragment>
                  ))
                )}
              </Paper>
            </Stack>
          )}

          {/* ==================== NEW HIRES TAB ==================== */}
          {effectiveTab === "new-hires" && (
            <Stack key="tab-hires" spacing={2.5} className="animate-view-enter">
              <Stack direction="row" flexWrap="wrap" alignItems="flex-end" justifyContent="space-between" gap={2}>
                <Box>
                  <Typography variant="h1" sx={{ fontSize: 30, color: isDark ? "#FFF" : "#0D2545" }}>
                    {isManagerPersona(currentPersona)
                      ? "พนักงานใหม่ในความดูแล"
                      : "พนักงานใหม่"}
                  </Typography>
                  <Typography sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
                    {getRoleScopeLabel(currentPersona)}
                  </Typography>
                </Box>
                {currentPersona.isHr && (
                  <Button variant="contained" onClick={() => setImportOpen(true)}>
                    + รับพนักงานใหม่
                  </Button>
                )}
              </Stack>

              <Grid container spacing={2}>
                {visibleHiresInOrder.map((h) => (
                  <Grid size={{ xs: 12, md: 6, xl: 4 }} key={h.id}>
                    <Paper
                      variant="outlined"
                      onClick={() => setSelectedHireId(h.id)}
                      sx={{
                        p: 2.75,
                        borderRadius: "20px",
                        cursor: "pointer",
                        ...(h.status === "passed" && {
                          borderColor: isDark ? "rgba(110,190,140,0.45)" : "#A9D3B6",
                          borderWidth: 2,
                        }),
                        transition: "transform 200ms ease, border-color 200ms ease",
                        "&:hover": {
                          transform: "translateY(-2px)",
                          borderColor: "rgba(200,155,60,0.4)",
                        },
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                        <Box>
                          <Typography sx={{ fontSize: 15.5, fontWeight: 600 }}>
                            {h.name}
                          </Typography>
                          <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                            {h.position || "—"} · {h.orgUnit || "—"}
                          </Typography>
                        </Box>
                        <HireStatusChip status={h.status} dark={isDark} />
                      </Stack>

                      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 2 }}>
                        {h.orgUnit && (
                          <Chip size="small" label={h.orgUnit} sx={{ fontSize: 11 }} />
                        )}
                        <Chip
                          size="small"
                          label={
                            h.status === "pending_confirmation"
                              ? "รอ HR กำหนดวันเริ่มงาน"
                              : `เริ่ม ${formatThaiDate(h.startDate)}`
                          }
                          sx={{ fontSize: 11 }}
                        />
                      </Stack>

                      {h.status === "passed" ? (
                        <Box sx={{ mt: 2 }}>
                          <PassedBanner
                            passedAt={h.passedAt}
                            tasksLeft={(h.tasksTotal ?? 0) - (h.tasksDone ?? 0)}
                            dark={isDark}
                          />
                        </Box>
                      ) : (
                        <Box sx={{ mt: 2 }}>
                          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5, fontSize: 11.5 }}>
                            <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>ความพร้อมวันแรก</Typography>
                            <Typography className="tabular-nums" sx={{ fontSize: 11.5, fontWeight: 600 }}>
                              {readinessText(h)}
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
                          <HireAttention hire={h} onOpen={(tab) => openHire(h.id, tab)} />
                        </Box>
                      )}

                      {currentPersona.isHr && h.status === "pending_confirmation" && (
                        <Button
                          fullWidth
                          size="small"
                          variant="contained"
                          sx={{ mt: 2 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmStartDate(h.startDate || addDaysIso(14));
                            setConfirmingHire(h);
                          }}
                        >
                          กำหนดวันเริ่มงาน &amp; สร้างแผนอัตโนมัติ
                        </Button>
                      )}
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Stack>
          )}

          {/* ==================== TASKS TAB ==================== */}
          {effectiveTab === "tasks" && (
            <Stack key="tab-tasks" spacing={2.5} className="animate-view-enter">
              <Stack direction="row" flexWrap="wrap" alignItems="flex-end" justifyContent="space-between" gap={2}>
                <Box>
                  <Typography variant="h1" sx={{ fontSize: 30, color: isDark ? "#FFF" : "#0D2545" }}>
                    งานเตรียมความพร้อม
                  </Typography>
                  <Typography sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
                    มุมมองของ {currentPersona.label} ({currentPersona.roleLabel}) ·{" "}
                    {getRoleScopeLabel(currentPersona)}
                  </Typography>
                </Box>
              </Stack>

              <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
                <Button
                  size="small"
                  variant={selectedTeam === "MY" || !currentPersona.isHr ? "contained" : "outlined"}
                  onClick={() => setSelectedTeam("MY")}
                >
                  งานของฉัน ({countShown(myTasks)})
                </Button>
                {currentPersona.isHr && (
                  <>
                    <Button
                      size="small"
                      variant={selectedTeam === "ALL" ? "contained" : "outlined"}
                      onClick={() => setSelectedTeam("ALL")}
                    >
                      ทุกฝ่าย ({countShown(allTeamTasks)})
                    </Button>
                    {TEAM_CODES.map((tc) => (
                      <Button
                        key={tc.code}
                        size="small"
                        variant={selectedTeam === tc.code ? "contained" : "outlined"}
                        onClick={() => setSelectedTeam(tc.code)}
                      >
                        {tc.label} ({countShown(teamTasksMap[tc.code] ?? [])})
                      </Button>
                    ))}
                  </>
                )}
              </Stack>

              <TasksByHireBoard
                rawTasks={scopeTasks}
                displayedTasks={scopeTasks}
                newHires={newHires}
                currentPersona={currentPersona}
                canOpenHireDetail={Boolean(
                  currentPersona.isHr || isManagerPersona(currentPersona)
                )}
                onGenerateActionLink={handleGenerateActionLink}
                onQuickCompleteTask={handleQuickCompleteTask}
                onCompleteTask={(t) => {
                  setCompletingMode("complete");
                  setCompletingTask(t);
                }}
                onReportIssue={(t) => {
                  setCompletingMode("issue");
                  setCompletingTask(t);
                }}
                onAcknowledge={handleAcknowledge}
                onOpenHireDetail={(hireId) => setSelectedHireId(hireId)}
              />
            </Stack>
          )}

          {/* ==================== NOTIFICATIONS TAB ==================== */}
          {effectiveTab === "notifications" && (
            <Box key="tab-notifs" className="animate-view-enter">
              <NotificationsView
                notifications={notifications}
                newHires={newHires}
                onOpenHire={openHire}
                isHr={Boolean(currentPersona.isHr)}
                simulating={simulating}
                onRunDailyJobs={() => handleRunDailyJobs(10)}
              />
            </Box>
          )}

              {/* ==================== MOBILE PORTAL TAB ==================== */}
              {effectiveTab === "portal" && (
                <Box key="tab-portal" className="animate-view-enter">
                  <MobilePortalView hires={newHires} />
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>

      {/* Modals & Drawer (All Pure MUI 7 Dialog / Drawer!) */}
      <NewHireDetailModal
        hireId={selectedHireId}
        persona={currentPersona}
        taskPatch={taskPatch}
        focusTab={focusTab}
        onJumpToDate={handleJumpToDate}
        onClose={() => setSelectedHireId(null)}
        onChanged={(msg) => {
          loadAll();
          showToast(msg);
        }}
        onOpenTaskComplete={(t) => {
          setCompletingMode("complete");
          setCompletingTask(t);
        }}
        onAcknowledge={handleAcknowledge}
        onGenerateActionLink={handleGenerateActionLink}
      />

      <ImportHireModal
        open={importOpen && Boolean(currentPersona.isHr)}
        demoUser={currentPersona.email}
        onClose={() => setImportOpen(false)}
        onImported={(msg) => {
          loadAll();
          showToast(msg);
        }}
      />

      {/* HR Confirm Start Date & Generate Department-Linked Plan Dialog */}
      <Dialog
        open={Boolean(confirmingHire)}
        onClose={() => !confirmingBusy && setConfirmingHire(null)}
        fullWidth
        maxWidth="xs"
        slots={{ transition: Grow }}
        transitionDuration={240}
      >
        <DialogContent sx={{ p: 3 }}>
          <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
            กำหนดวันเริ่มงาน &amp; สร้างแผน 119 วัน
          </Typography>
          <Typography sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
            {confirmingHire?.name} · {confirmingHire?.position || "พนักงานใหม่"}{" "}
            {confirmingHire?.orgUnit ? `(${confirmingHire.orgUnit})` : ""}
          </Typography>

          <Box sx={{ mt: 2.25 }}>
            <GlassDatePicker
              label="วันเริ่มงาน (HR กำหนด)"
              required
              fullWidth
              size="small"
              value={confirmStartDate}
              onChange={setConfirmStartDate}
            />
          </Box>

          <Typography sx={{ mt: 1.25, fontSize: 11.5, color: "text.secondary" }}>
            ระบบจะแจกงานเตรียมอุปกรณ์พื้นฐาน 5 อย่างและอุปกรณ์เฉพาะฝ่ายของ{" "}
            <strong>{confirmingHire?.orgUnit || "ฝ่ายนี้"}</strong> ไปยังทุกฝ่ายที่เกี่ยวข้องอัตโนมัติ
          </Typography>

          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2.5 }}>
            <Button
              size="small"
              disabled={confirmingBusy}
              onClick={() => setConfirmingHire(null)}
            >
              ยกเลิก
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={confirmingBusy || !confirmStartDate}
              onClick={() =>
                confirmingHire &&
                handleConfirmHireQuick(confirmingHire, confirmStartDate)
              }
            >
              {confirmingBusy ? "กำลังสร้างแผน..." : "ยืนยัน & สร้างแผน"}
            </Button>
          </Stack>
        </DialogContent>
      </Dialog>

      <CompleteTaskModal
        task={completingTask}
        demoUser={currentPersona.email}
        lockedMode={completingMode}
        issueOnly={Boolean(
          completingTask &&
            (Boolean(completingTask.lockReason) ||
              needsAck(completingTask) ||
              !canCompleteTask(completingTask, currentPersona))
        )}
        onClose={() => setCompletingTask(null)}
        onDone={handleTaskDone}
      />

      <ActionLinkResultModal
        linkData={actionLinkData}
        onClose={() => setActionLinkData(null)}
      />

      {/* Command Palette Search Modal (MUI 7 Dialog!) */}
      <Dialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        fullWidth
        maxWidth="sm"
        slots={{ transition: Grow }}
        transitionDuration={220}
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
          sx={{
            px: 2.25,
            py: 1.5,
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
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
          <IconButton size="small" onClick={() => setSearchOpen(false)}>
            <X size={16} />
          </IconButton>
        </Stack>

        <Box sx={{ maxHeight: 340, overflowY: "auto", p: 1.5 }}>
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
                  งานที่เกี่ยวข้อง
                </Typography>
                {searchResults.tasks.map((t) => (
                  <ButtonBase
                    key={t.id}
                    onClick={() => {
                      if (isOpenTask(t)) setCompletingTask(t);
                      else if (t.newHireId) setSelectedHireId(t.newHireId);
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
                      {t.team}
                    </Typography>
                  </ButtonBase>
                ))}
              </Box>
            )}
          </Stack>
        </Box>
      </Dialog>

      {/* Mobile Sticky Bottom Navigation (Phones < 768px) */}
      <Paper
        component="nav"
        aria-label="Mobile Navigation"
        sx={{
          display: { xs: "block", md: "none" },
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
            gridTemplateColumns: `repeat(${
              currentPersona.isNewHire ? 5 : allowedTabs.length
            }, 1fr)`,
            gap: "2px",
          }}
        >
          {(currentPersona.isNewHire
            ? ([
                { id: "home", label: "หน้าหลัก", icon: Home },
                { id: "calendar", label: "ปฏิทิน", icon: CalendarDays },
                { id: "day1", label: "ไทม์ไลน์", icon: MapPin },
                { id: "docs", label: "เอกสาร", icon: FileText },
                { id: "benefits", label: "สิทธิ์", icon: Gift },
              ] as const)
            : ([
                { id: "overview", label: "Reports", icon: BarChart3 },
                { id: "new-hires", label: "พนักงาน", icon: Users },
                { id: "tasks", label: "งานของฉัน", icon: CheckSquare },
                { id: "notifications", label: "เตือน", icon: Bell },
                { id: "portal", label: "พอร์ทัล", icon: Smartphone },
              ] as const).filter((it) => allowedTabs.includes(it.id))
          ).map((item) => {
            const Icon = item.icon;
            const active = currentPersona.isNewHire
              ? newHireTab === item.id
              : effectiveTab === item.id;
            return (
              <ButtonBase
                key={item.id}
                onClick={() => {
                  if (currentPersona.isNewHire) {
                    setNewHireTab(item.id as PortalTabId);
                  } else {
                    setActiveTab(item.id as ActiveTab);
                  }
                }}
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
                <Typography sx={{ fontSize: 10, fontWeight: 600 }}>{item.label}</Typography>
              </ButtonBase>
            );
          })}
        </Box>
      </Paper>

      {/* Supalai Prestige Floating Bottom Toast (MUI 7 Snackbar!) */}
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
            height: 48,
            px: 2.25,
            borderRadius: 9999,
            bgcolor: "#0A1E3A",
            color: "#FFFFFF",
            border: "1px solid rgba(212,175,55,0.38)",
            boxShadow: "0 20px 50px -10px rgba(6,18,36,0.6)",
          }}
        >
          <CheckCircle2 size={16} color="#F0D588" />
          <Typography sx={{ fontSize: 13, fontWeight: 500, maxWidth: "65vw" }} noWrap>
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
