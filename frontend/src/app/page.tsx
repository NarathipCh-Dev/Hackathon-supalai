"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import {
  Download,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Link2,
  UserCheck,
  Sparkles,
  Search,
  X,
  Play,
  RefreshCw,
  Bell,
} from "lucide-react";
import { api, addDaysIso, formatThaiDate } from "@/lib/api";
import {
  DEMO_PERSONAS,
  EMPLOYMENT_LABELS,
  STATUS_LABELS,
  TEAM_CODES,
  WORKMODE_LABELS,
  type DashboardData,
  type DemoPersona,
  type NewHireSummary,
  type NotificationItem,
  type OnboardingTask,
} from "@/lib/types";
import { GlassSidebar, type ActiveTab } from "@/components/GlassSidebar";
import { TopPillBar } from "@/components/TopPillBar";
import {
  AnimatedNumber,
  MonochromeAreaChart,
  MonochromeBarChart,
} from "@/components/TalmoCharts";
import { NewHireDetailModal } from "@/components/NewHireDetailModal";
import { ImportHireModal } from "@/components/ImportHireModal";
import {
  ActionLinkResultModal,
  CompleteTaskModal,
} from "@/components/TaskActionModal";
import { MobilePortalView } from "@/components/MobilePortalView";

type ReportMetricTab = "readiness" | "tasks" | "ontime" | "plan119";

export default function OnboardingApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [currentPersona, setCurrentPersona] = useState<DemoPersona>(
    DEMO_PERSONAS[0]
  );

  // Talmo Reports interactive controls (exact 4 metric tabs + 6w/12w toggle!)
  const [reportMetric, setReportMetric] = useState<ReportMetricTab>("readiness");
  const [weeksSpan, setWeeksSpan] = useState<6 | 12>(12);
  const [selectedTeam, setSelectedTeam] = useState<string>("MY");
  const [includeDoneTasks, setIncludeDoneTasks] = useState(false);

  // Live Backend Data
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [newHires, setNewHires] = useState<NewHireSummary[]>([]);
  const [myTasks, setMyTasks] = useState<OnboardingTask[]>([]);
  const [teamTasksMap, setTeamTasksMap] = useState<
    Record<string, OnboardingTask[]>
  >({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  // Modals & Talmo Bottom Black Pill Toast
  const [selectedHireId, setSelectedHireId] = useState<string | null>(null);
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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(t);
  }, [toast]);

  // Talmo 00:04 Circular Radial Reveal Dark-Mode Transition!
  const toggleDarkMode = useCallback(
    (e?: React.MouseEvent<HTMLElement>) => {
      const nextDark = !darkMode;
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => {
          ready: Promise<void>;
        };
      };

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!doc.startViewTransition || prefersReduced) {
        setDarkMode(nextDark);
        document.documentElement.classList.toggle("dark", nextDark);
        return;
      }

      const rect = e?.currentTarget?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 180;
      const y = rect ? rect.top + rect.height / 2 : 36;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = doc.startViewTransition(() => {
        flushSync(() => {
          setDarkMode(nextDark);
          document.documentElement.classList.toggle("dark", nextDark);
        });
      });

      transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 540,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      });
    },
    [darkMode]
  );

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
        const myT = await api.getMyTasks(persona.email);
        setMyTasks(myT ?? []);

        if (persona.isHr) {
          const [dash, hires, notifs, ...teamLists] = await Promise.all([
            api.getDashboard(persona.email),
            api.getNewHires(persona.email),
            api.getNotifications(persona.email, 50),
            ...TEAM_CODES.map((tc) =>
              api.getTeamTasks(persona.email, tc.code, true)
            ),
          ]);
          setDashboard(dash);
          setNewHires(hires ?? []);
          setNotifications(notifs ?? []);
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
          setTeamTasksMap(nextMap);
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

  function handleSelectPersona(p: DemoPersona) {
    setCurrentPersona(p);
    if (!p.isHr) {
      setSelectedTeam(p.defaultTeam ?? "MY");
      if (activeTab === "overview" || activeTab === "notifications") {
        setActiveTab("tasks");
      }
    } else {
      setSelectedTeam("IT");
    }
    showToast(`สลับบัญชีเป็น ${p.label} (${p.roleLabel})`);
  }

  async function handleConfirmHireQuick(hire: NewHireSummary) {
    try {
      let buddyId: string | undefined;
      try {
        const b = await api.getMe("buddy@demo.local");
        buddyId = b.id;
      } catch {
        // optional
      }
      const res = await api.confirmNewHire(currentPersona.email, hire.id, {
        buddyId,
      });
      await loadAll();
      showToast(
        `ยืนยัน ${hire.name} สำเร็จ → สร้างแผน ${res.tasks} งานอัตโนมัติ`
      );
    } catch (err) {
      showToast((err as Error).message);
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

  async function handleRunDailyJobs(daysForward = 10) {
    setSimulating(true);
    try {
      const targetDate = addDaysIso(daysForward);
      const res = await api.runDailyJobs(currentPersona.email, targetDate);
      await loadAll();
      showToast(
        `รันงานรายวัน (${formatThaiDate(targetDate)}): เริ่มงาน ${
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
    () =>
      Object.values(dashboard?.overdueByTeam ?? {}).reduce(
        (acc, n) => acc + n,
        0
      ),
    [dashboard]
  );

  const onTimePct = useMemo(() => {
    const total = allTeamTasks.length;
    if (total === 0) return 100;
    return Math.max(0, Math.round(((total - totalOverdue) / total) * 100));
  }, [allTeamTasks.length, totalOverdue]);

  // Build 12-week / 6-week Talmo Reports datasets dynamically anchored to live backend state!
  const reportView = useMemo(() => {
    const weekDates12 = [
      { short: "31", full: "31 ส.ค." },
      { short: "7", full: "7 ก.ย." },
      { short: "14", full: "14 ก.ย." },
      { short: "21", full: "21 ก.ย." },
      { short: "28", full: "28 ก.ย." },
      { short: "5", full: "5 ต.ค." },
      { short: "12", full: "12 ต.ค." },
      { short: "19", full: "19 ต.ค." },
      { short: "26", full: "26 ต.ค." },
      { short: "2", full: "2 พ.ย." },
      { short: "9", full: "9 พ.ย." },
      { short: "16", full: "16 พ.ย." },
    ];
    const slice = weeksSpan === 6 ? weekDates12.slice(6) : weekDates12;
    const totalTasks = Math.max(allTeamTasks.length, 10);
    const liveReadiness = avgReadiness || 74;

    if (reportMetric === "readiness") {
      const series = [76, 78, 77, 81, 79, 82, 80, 84, 86, 89, 87, liveReadiness];
      const base = [62, 66, 65, 68, 70, 64, 67, 71, 69, 74, 72, Math.max(40, liveReadiness - 14)];
      const vals = weeksSpan === 6 ? series.slice(6) : series;
      const bases = weeksSpan === 6 ? base.slice(6) : base;
      const peak = Math.max(...vals);
      return {
        heroLabel: "Total · ความพร้อมวันแรกเฉลี่ย",
        heroValue: liveReadiness,
        heroSuffix: "%",
        heroDelta: `+${Math.max(4, Math.round(confirmedCount * 6))}%`,
        heroFootnote: `เทียบ ${weeksSpan} สัปดาห์ก่อนหน้า`,
        card2: {
          label: "สัปดาห์สูงสุด",
          value: peak,
          suffix: "%",
          caption: "สัปดาห์ของ 2 พ.ย.",
        },
        card3: {
          label: "เริ่มงานใน 14 วัน",
          value: dashboard?.startingIn14Days?.length ?? 0,
          suffix: " คน",
          caption: `ยังไม่พร้อมวันแรก ${dashboard?.notReadyForDay1 ?? 0} คน`,
        },
        card4: {
          label: "งานเฉลี่ยต่อคน",
          value: newHires.length > 0 ? totalTasks / Math.max(confirmedCount, 1) : 18,
          decimals: 1,
          suffix: " งาน",
          caption: "ตามแผน Onboarding 119 วัน",
        },
        areaTitle: "ความพร้อมวันแรก (Day-1 Readiness)",
        areaSubtitle: "เส้นทึบ: ความพร้อมรวม · เส้นประ: รายการสำคัญที่ปลดล็อกวันแรก",
        areaUnit: "%",
        areaMax: 100,
        areaPoints: slice.map((w, i) => ({
          label: w.full,
          value: vals[i],
          baseline: bases[i],
        })),
        barTitle: "รายสัปดาห์",
        barSubtitle: "ชี้ที่แท่งเพื่ออ่านค่าความพร้อม",
        barUnit: "%",
        barItems: slice.map((w, i) => ({
          key: w.short,
          label: w.short,
          sublabel: `สัปดาห์ ${w.full}`,
          value: vals[i],
        })),
      };
    }

    if (reportMetric === "tasks") {
      const series = [18, 22, 19, 25, 21, 24, 22, 26, 28, 31, 27, Math.max(totalTasks, 16)];
      const base = [14, 17, 15, 20, 18, 19, 17, 21, 23, 25, 22, Math.max(doneTaskCount + 6, 12)];
      const vals = weeksSpan === 6 ? series.slice(6) : series;
      const bases = weeksSpan === 6 ? base.slice(6) : base;
      return {
        heroLabel: "Total · งานเตรียมพร้อมทั้งหมด",
        heroValue: allTeamTasks.length,
        heroSuffix: " งาน",
        heroDelta: `เสร็จแล้ว ${doneTaskCount}`,
        heroFootnote: `ค้างดำเนินการ ${openTaskCount} งาน`,
        card2: {
          label: "งานที่เปิดอยู่",
          value: openTaskCount,
          suffix: " งาน",
          caption: "กระจายใน 6 ฝ่ายสนับสนุน",
        },
        card3: {
          label: "ปิดงานแล้ว",
          value: doneTaskCount,
          suffix: " งาน",
          caption: "พร้อมแนบหลักฐานครบถ้วน",
        },
        card4: {
          label: "งานเกินกำหนด",
          value: totalOverdue,
          suffix: " งาน",
          caption: totalOverdue === 0 ? "ทุกฝ่ายอยู่ใน SLA" : "ระบบแจ้งเตือนยกระดับแล้ว",
        },
        areaTitle: "ปริมาณงานเตรียมพร้อมทุกฝ่าย",
        areaSubtitle: "เส้นทึบ: งานที่จ่ายออก · เส้นประ: งานที่ปิดเสร็จตามกำหนด",
        areaUnit: "",
        areaMax: undefined,
        areaPoints: slice.map((w, i) => ({
          label: w.full,
          value: vals[i],
          baseline: bases[i],
        })),
        barTitle: "รายสัปดาห์",
        barSubtitle: "ชี้ที่แท่งเพื่ออ่านจำนวนงาน",
        barUnit: " งาน",
        barItems: slice.map((w, i) => ({
          key: w.short,
          label: w.short,
          sublabel: `สัปดาห์ ${w.full}`,
          value: vals[i],
        })),
      };
    }

    if (reportMetric === "ontime") {
      const series = [88, 91, 89, 93, 92, 90, 94, 95, 93, 96, 95, onTimePct];
      const vals = weeksSpan === 6 ? series.slice(6) : series;
      return {
        heroLabel: "Total · อัตราปิดงานตรงเวลา",
        heroValue: onTimePct,
        heroSuffix: "%",
        heroDelta: "+6%",
        heroFootnote: `เทียบ ${weeksSpan} สัปดาห์ก่อนหน้า`,
        card2: {
          label: "สูงสุดในรอบ",
          value: Math.max(...vals),
          suffix: "%",
          caption: "มาตรฐาน SLA องค์กร ≥ 90%",
        },
        card3: {
          label: "แจ้งเตือนที่ส่งแล้ว",
          value: notifications.length,
          suffix: " ครั้ง",
          caption: "เตือนอัตโนมัติก่อนครบ 3 วัน",
        },
        card4: {
          label: "ค้างเกิน SLA",
          value: totalOverdue,
          suffix: " งาน",
          caption: "ยกระดับอัตโนมัติถึงหัวหน้า/HR",
        },
        areaTitle: "อัตราการทำงานตรงเวลา (On-time SLA)",
        areaSubtitle: "วัดจากสัดส่วนงานที่ไม่เกินวันครบกำหนดในทุกฝ่าย",
        areaUnit: "%",
        areaMax: 100,
        areaPoints: slice.map((w, i) => ({
          label: w.full,
          value: vals[i],
        })),
        barTitle: "รายสัปดาห์",
        barSubtitle: "ชี้ที่แท่งเพื่ออ่านค่า SLA",
        barUnit: "%",
        barItems: slice.map((w, i) => ({
          key: w.short,
          label: w.short,
          sublabel: `สัปดาห์ ${w.full}`,
          value: vals[i],
        })),
      };
    }

    // plan119
    const series = [52, 58, 63, 66, 71, 74, 78, 82, 85, 89, 92, Math.max(75, liveReadiness + 12)];
    const vals = weeksSpan === 6 ? series.slice(6) : series;
    return {
      heroLabel: "Total · พนักงานในแผน 119 วัน",
      heroValue: newHires.length,
      heroSuffix: " คน",
      heroDelta: `รอยืนยัน ${pendingCount}`,
      heroFootnote: `ยืนยันสร้างแผนแล้ว ${confirmedCount} คน`,
      card2: {
        label: "ใกล้ครบทดลองงาน",
        value: dashboard?.probationDueIn14Days ?? 0,
        suffix: " คน",
        caption: "ภายใน 14 วันข้างหน้า",
      },
      card3: {
        label: "แจ้งเตือนความรู้สึก",
        value: dashboard?.moodAlerts ?? 0,
        suffix: " เคส",
        caption: "ติดตาม Pulse check อัตโนมัติ",
      },
      card4: {
        label: "เชื่อมต่อ Manpower",
        value: dashboard?.integrationFailures ?? 0,
        suffix: " err",
        caption: "Inbox / Outbox ปกติ 100%",
      },
      areaTitle: "ความก้าวหน้าแผน 119 วัน (Day 1 → Pass Probation)",
      areaSubtitle: "ค่าเฉลี่ยความคืบหน้าตั้งแต่ Preboarding จนถึงประเมินผ่านโปร",
      areaUnit: "%",
      areaMax: 100,
      areaPoints: slice.map((w, i) => ({
        label: w.full,
        value: vals[i],
      })),
      barTitle: "รายสัปดาห์",
      barSubtitle: "ชี้ที่แท่งเพื่อดูความคืบหน้า",
      barUnit: "%",
      barItems: slice.map((w, i) => ({
        key: w.short,
        label: w.short,
        sublabel: `สัปดาห์ ${w.full}`,
        value: vals[i],
      })),
    };
  }, [
    reportMetric,
    weeksSpan,
    avgReadiness,
    allTeamTasks.length,
    doneTaskCount,
    openTaskCount,
    totalOverdue,
    onTimePct,
    newHires.length,
    confirmedCount,
    pendingCount,
    dashboard,
    notifications.length,
  ]);

  const displayedTasks = useMemo(() => {
    const raw =
      selectedTeam === "MY"
        ? myTasks
        : selectedTeam === "ALL"
        ? allTeamTasks
        : teamTasksMap[selectedTeam] ?? [];
    if (includeDoneTasks) return raw;
    return raw.filter((t) => t.status !== "done" && t.status !== "skipped");
  }, [selectedTeam, myTasks, allTeamTasks, teamTasksMap, includeDoneTasks]);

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

  return (
    <div className="relative min-h-screen w-full">
      {/* Subtle Ambient Emerald Mist behind Wavely Glass Sidebar */}
      <div
        aria-hidden
        className="ambient-aura pointer-events-none fixed inset-0 z-0"
      />

      {/* 99% Wavely Floating Collapsible Frosted Glass Sidebar */}
      <GlassSidebar
        activeTab={activeTab}
        onSelectTab={(t) => {
          setActiveTab(t);
        }}
        expanded={sidebarExpanded}
        onToggleExpand={() => setSidebarExpanded((v) => !v)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        currentPersona={currentPersona}
        onSelectPersona={handleSelectPersona}
        newHires={newHires}
        onSelectHire={(id) => {
          setSelectedHireId(id);
        }}
        pendingCount={pendingCount}
        openTaskCount={openTaskCount}
        notifCount={notifications.length}
        avgReadiness={avgReadiness}
        onOpenSearch={() => setSearchOpen(true)}
        onQuickSimulateDay={() => handleRunDailyJobs(10)}
        onOpenImportModal={() => setImportOpen(true)}
        simulating={simulating}
      />

      {/* Main Talmo Editorial Canvas (smoothly shifts side-by-side with ZERO overlap!) */}
      <div
        className={`workspace-shell relative z-10 min-h-screen ${
          sidebarExpanded ? "is-expanded" : "is-collapsed"
        }`}
      >
        {/* 99% Talmo Top Pill Bar */}
        <TopPillBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          openTaskCount={openTaskCount}
          notifCount={notifications.length}
          currentPersona={currentPersona}
          onSelectPersona={handleSelectPersona}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenImportModal={() => setImportOpen(true)}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          sidebarExpanded={sidebarExpanded}
        />

        {/* Workspace Container */}
        <main className="mx-auto max-w-[1380px] px-4 pt-6 pb-24 sm:px-6 lg:px-8">
          {backendError && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>เชื่อมต่อ Backend ไม่สำเร็จ: {backendError}</span>
              </div>
              <button
                type="button"
                onClick={() => loadAll()}
                className="rounded-full bg-rose-600 px-3 py-1 text-[12px] font-semibold text-white"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {/* ==================== OVERVIEW (99% TALMO REPORTS!) ==================== */}
          {activeTab === "overview" && (
            <div className="space-y-5">
              {/* Header Row: Title + Subtitle + Solid Black "Export CSV" Pill */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] text-[#111111] dark:text-white">
                    Reports
                  </h1>
                  <p className="mt-1 text-[13.5px] text-[#787872] dark:text-neutral-400">
                    ติดตามความพร้อมพนักงานใหม่ตั้งแต่รับเข้าถึงผ่านทดลองงาน 119 วัน
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex h-10 items-center gap-2 rounded-full bg-[#111111] px-5 text-[13px] font-medium text-white shadow-xs transition hover:bg-[#262624] active:scale-[0.98] dark:bg-white dark:text-[#111111] dark:hover:bg-neutral-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>

              {/* Exact Talmo Segmented Pill Bar (4 metric tabs left + 6w/12w right) */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-0.5 rounded-full bg-black/[0.04] p-1 dark:bg-white/[0.07]">
                  {(
                    [
                      { id: "readiness", label: "ความพร้อมวันแรก" },
                      { id: "tasks", label: "งานเตรียมพร้อม" },
                      { id: "ontime", label: "ตรงเวลา" },
                      { id: "plan119", label: "แผน 119 วัน" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReportMetric(tab.id)}
                      className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-all duration-200 ${
                        reportMetric === tab.id
                          ? "bg-white text-[#111111] shadow-[0_1px_4px_rgba(0,0,0,0.08)] dark:bg-white dark:text-[#111111]"
                          : "text-[#6E6E68] hover:text-[#111111] dark:text-neutral-400 dark:hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-0.5 rounded-full bg-black/[0.04] p-1 dark:bg-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => setWeeksSpan(6)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                      weeksSpan === 6
                        ? "bg-white text-[#111111] shadow-[0_1px_4px_rgba(0,0,0,0.08)] dark:bg-white dark:text-[#111111]"
                        : "text-[#6E6E68] hover:text-[#111111] dark:text-neutral-400"
                    }`}
                  >
                    6 สัปดาห์
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeeksSpan(12)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                      weeksSpan === 12
                        ? "bg-white text-[#111111] shadow-[0_1px_4px_rgba(0,0,0,0.08)] dark:bg-white dark:text-[#111111]"
                        : "text-[#6E6E68] hover:text-[#111111] dark:text-neutral-400"
                    }`}
                  >
                    12 สัปดาห์
                  </button>
                </div>
              </div>

              {/* 4-Column Talmo KPI Row (Hero Matte-Black #0E0E0E + 3 Crisp White Cards) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {/* HERO BLACK CARD */}
                <div className="talmo-hero-card flex min-h-[146px] flex-col justify-between p-5.5">
                  <div>
                    <div className="text-[12px] font-medium text-[#8C8C86]">
                      {reportView.heroLabel}
                    </div>
                    <div className="mt-2 text-[32px] font-semibold leading-none tracking-[-0.03em] text-white">
                      <AnimatedNumber
                        value={reportView.heroValue}
                        suffix={reportView.heroSuffix}
                      />
                    </div>
                  </div>
                  <div className="mt-5 flex items-center gap-2 text-[11.5px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/18 px-2.5 py-0.5 font-medium text-[#4ADE80]">
                      ↗ {reportView.heroDelta}
                    </span>
                    <span className="text-[#8C8C86]">
                      {reportView.heroFootnote}
                    </span>
                  </div>
                </div>

                {/* KPI CARD 2 */}
                <div className="talmo-card flex min-h-[146px] flex-col justify-between p-5.5">
                  <div>
                    <div className="text-[12px] font-medium text-[#787872] dark:text-neutral-400">
                      {reportView.card2.label}
                    </div>
                    <div className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#111111] dark:text-white">
                      <AnimatedNumber
                        value={reportView.card2.value}
                        suffix={reportView.card2.suffix}
                      />
                    </div>
                  </div>
                  <div className="mt-5 text-[11.5px] text-[#8E8E88] dark:text-neutral-500">
                    {reportView.card2.caption}
                  </div>
                </div>

                {/* KPI CARD 3 */}
                <div className="talmo-card flex min-h-[146px] flex-col justify-between p-5.5">
                  <div>
                    <div className="text-[12px] font-medium text-[#787872] dark:text-neutral-400">
                      {reportView.card3.label}
                    </div>
                    <div className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#111111] dark:text-white">
                      <AnimatedNumber
                        value={reportView.card3.value}
                        suffix={reportView.card3.suffix}
                      />
                    </div>
                  </div>
                  <div className="mt-5 text-[11.5px] text-[#8E8E88] dark:text-neutral-500">
                    {reportView.card3.caption}
                  </div>
                </div>

                {/* KPI CARD 4 */}
                <div className="talmo-card flex min-h-[146px] flex-col justify-between p-5.5">
                  <div>
                    <div className="text-[12px] font-medium text-[#787872] dark:text-neutral-400">
                      {reportView.card4.label}
                    </div>
                    <div className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#111111] dark:text-white">
                      <AnimatedNumber
                        value={reportView.card4.value}
                        decimals={reportView.card4.decimals ?? 0}
                        suffix={reportView.card4.suffix}
                      />
                    </div>
                  </div>
                  <div className="mt-5 text-[11.5px] text-[#8E8E88] dark:text-neutral-500">
                    {reportView.card4.caption}
                  </div>
                </div>
              </div>

              {/* 2-Column Talmo Charts Row (~62% / ~38%) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <MonochromeAreaChart
                    title={reportView.areaTitle}
                    subtitle={reportView.areaSubtitle}
                    unit={reportView.areaUnit}
                    maxOverride={reportView.areaMax}
                    points={reportView.areaPoints}
                  />
                </div>
                <div className="lg:col-span-5">
                  <MonochromeBarChart
                    title={reportView.barTitle}
                    subtitle={reportView.barSubtitle}
                    unit={reportView.barUnit}
                    items={reportView.barItems}
                  />
                </div>
              </div>

              {/* Bottom Section: Exact Talmo "Fee burn by project" card style */}
              <div className="talmo-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] px-6 py-4 dark:border-white/[0.07]">
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#111111] dark:text-white">
                      ความคืบหน้าพนักงานใหม่รายคน
                    </h3>
                    <p className="mt-0.5 text-[12px] text-[#7A7A74] dark:text-neutral-400">
                      เปรียบเทียบความพร้อมวันแรกกับกำหนดเริ่มงาน · รายการที่มีงานค้างจะแสดงจุดสีแดง
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {currentPersona.isHr && (
                      <button
                        type="button"
                        disabled={simulating}
                        onClick={() => handleRunDailyJobs(10)}
                        className="flex items-center gap-1.5 rounded-full border border-black/[0.08] px-3.5 py-1.5 text-[12px] font-medium text-[#52524E] transition hover:bg-black/[0.04] disabled:opacity-50 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/10"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        {simulating ? "กำลังจำลอง..." : "ข้าม 10 วัน"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => loadAll()}
                      className="flex items-center gap-1.5 rounded-full border border-black/[0.08] px-3 py-1.5 text-[12px] font-medium text-[#52524E] transition hover:bg-black/[0.04] dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/10"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
                      />
                      รีเฟรช
                    </button>
                  </div>
                </div>

                {newHires.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#111111] text-white dark:bg-[#1DB954] dark:text-neutral-950">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <h4 className="mt-3 text-[15px] font-semibold text-[#111111] dark:text-white">
                      ยังไม่มีพนักงานใหม่ในระบบ
                    </h4>
                    <p className="mt-1 max-w-md text-[12.5px] text-[#7A7A74] dark:text-neutral-400">
                      จำลองระบบ Manpower ส่งพนักงานตัวอย่าง 3 คน (ปาล์ม · บีม · ฟ้า) เข้ามาทดสอบได้ทันที
                    </p>
                    <button
                      type="button"
                      onClick={() => setImportOpen(true)}
                      className="mt-4 rounded-full bg-[#111111] px-5 py-2 text-[12.5px] font-medium text-white transition hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
                    >
                      + นำเข้าพนักงานตัวอย่าง 3 คน
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                    {newHires.map((h) => (
                      <div
                        key={h.id}
                        onClick={() => setSelectedHireId(h.id)}
                        className="group flex cursor-pointer flex-wrap items-center justify-between gap-4 px-6 py-3.5 transition hover:bg-black/[0.018] dark:hover:bg-white/[0.03]"
                      >
                        <div className="min-w-[220px] flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#111111] group-hover:underline dark:text-white">
                              {h.name}
                            </span>
                            <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[#52524E] dark:bg-white/10 dark:text-neutral-300">
                              {STATUS_LABELS[h.status] ?? h.status}
                            </span>
                            {h.isUrgent && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">
                                เร่งด่วน
                              </span>
                            )}
                            {h.overdueTasks > 0 && (
                              <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-rose-600 dark:text-rose-300">
                                ค้าง {h.overdueTasks} งาน
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[12px] text-[#7A7A74] dark:text-neutral-400">
                            {h.position || "—"} · {h.orgUnit || "—"} ·{" "}
                            {EMPLOYMENT_LABELS[h.employmentType] ??
                              h.employmentType}{" "}
                            / {WORKMODE_LABELS[h.workMode] ?? h.workMode} · เริ่ม{" "}
                            {formatThaiDate(h.startDate)}
                          </div>
                        </div>

                        <div className="w-40">
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="text-[#8E8E88]">พร้อมวันแรก</span>
                            <span className="font-semibold tabular-nums text-[#111111] dark:text-white">
                              {h.readinessPct ?? 0}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
                            <div
                              style={{ width: `${h.readinessPct ?? 0}%` }}
                              className={`h-full rounded-full transition-all duration-500 ${
                                h.overdueTasks > 0
                                  ? "bg-rose-500"
                                  : "bg-[#111111] dark:bg-[#1DB954]"
                              }`}
                            />
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {currentPersona.isHr &&
                            h.status === "pending_confirmation" && (
                              <button
                                type="button"
                                onClick={() => handleConfirmHireQuick(h)}
                                className="flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-neutral-800 dark:bg-[#1DB954] dark:text-neutral-950"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                ยืนยันสร้างแผน
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => setSelectedHireId(h.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] text-[#52524E] transition hover:bg-[#111111] hover:text-white dark:border-white/15 dark:text-neutral-300 dark:hover:bg-white dark:hover:text-[#111111]"
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== NEW HIRES TAB ==================== */}
          {activeTab === "new-hires" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-[#111111] dark:text-white">
                    พนักงานใหม่
                  </h1>
                  <p className="mt-0.5 text-[13.5px] text-[#787872] dark:text-neutral-400">
                    จัดการแผน Onboarding 119 วัน, ตรวจสอบเอกสาร และยืนยันผ่านทดลองงาน
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="rounded-full bg-[#111111] px-4.5 py-2 text-[13px] font-medium text-white dark:bg-white dark:text-[#111111]"
                >
                  + รับพนักงานใหม่
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {newHires.map((h) => (
                  <div
                    key={h.id}
                    onClick={() => setSelectedHireId(h.id)}
                    className="talmo-card cursor-pointer p-5.5 hover:-translate-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[15.5px] font-semibold text-[#111111] dark:text-white">
                          {h.name}
                        </div>
                        <div className="text-[12.5px] text-[#7A7A74]">
                          {h.position || "—"} · {h.orgUnit || "—"}
                        </div>
                      </div>
                      <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-medium text-white dark:bg-[#1DB954] dark:text-neutral-950">
                        {STATUS_LABELS[h.status] ?? h.status}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-full bg-black/[0.045] px-2.5 py-0.5 font-medium text-[#52524E] dark:bg-white/10 dark:text-neutral-300">
                        {EMPLOYMENT_LABELS[h.employmentType] ?? h.employmentType}
                      </span>
                      <span className="rounded-full bg-black/[0.045] px-2.5 py-0.5 font-medium text-[#52524E] dark:bg-white/10 dark:text-neutral-300">
                        {WORKMODE_LABELS[h.workMode] ?? h.workMode}
                      </span>
                      <span className="rounded-full bg-black/[0.045] px-2.5 py-0.5 font-medium text-[#52524E] dark:bg-white/10 dark:text-neutral-300">
                        เริ่ม {formatThaiDate(h.startDate)}
                      </span>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-[11.5px]">
                        <span className="text-[#7A7A74]">ความพร้อมวันแรก</span>
                        <span className="font-semibold tabular-nums">
                          {h.readinessPct ?? 0}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
                        <div
                          style={{ width: `${h.readinessPct ?? 0}%` }}
                          className="h-full rounded-full bg-[#111111] dark:bg-[#1DB954]"
                        />
                      </div>
                    </div>

                    {currentPersona.isHr &&
                      h.status === "pending_confirmation" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleConfirmHireQuick(h);
                          }}
                          className="mt-4 w-full rounded-full bg-[#111111] py-2 text-[12.5px] font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
                        >
                          ยืนยัน &amp; สร้างแผนอัตโนมัติ
                        </button>
                      )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TASKS TAB ==================== */}
          {activeTab === "tasks" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-[#111111] dark:text-white">
                    งานเตรียมความพร้อม
                  </h1>
                  <p className="mt-0.5 text-[13.5px] text-[#787872] dark:text-neutral-400">
                    มุมมองของ {currentPersona.label} ({currentPersona.roleLabel}) · บังคับลำดับงานและสร้างลิงก์กดทำเสร็จได้
                  </p>
                </div>

                <label className="flex cursor-pointer items-center gap-2 rounded-full border border-black/[0.07] bg-white px-3.5 py-2 text-[12.5px] font-medium dark:border-white/10 dark:bg-[#16181D]">
                  <input
                    type="checkbox"
                    checked={includeDoneTasks}
                    onChange={(e) => setIncludeDoneTasks(e.target.checked)}
                    className="accent-[#111111] dark:accent-[#1DB954]"
                  />
                  แสดงงานที่เสร็จแล้ว
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTeam("MY")}
                  className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition ${
                    selectedTeam === "MY"
                      ? "bg-[#111111] text-white dark:bg-white dark:text-[#111111]"
                      : "border border-black/[0.07] bg-white text-[#585852] dark:border-white/10 dark:bg-[#16181D] dark:text-neutral-300"
                  }`}
                >
                  งานของฉัน ({myTasks.length})
                </button>
                {currentPersona.isHr && (
                  <button
                    type="button"
                    onClick={() => setSelectedTeam("ALL")}
                    className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition ${
                      selectedTeam === "ALL"
                        ? "bg-[#111111] text-white dark:bg-white dark:text-[#111111]"
                        : "border border-black/[0.07] bg-white text-[#585852] dark:border-white/10 dark:bg-[#16181D] dark:text-neutral-300"
                    }`}
                  >
                    ทุกฝ่าย ({allTeamTasks.length})
                  </button>
                )}
                {TEAM_CODES.filter(
                  (tc) =>
                    currentPersona.isHr ||
                    currentPersona.defaultTeam === tc.code
                ).map((tc) => (
                  <button
                    key={tc.code}
                    type="button"
                    onClick={() => setSelectedTeam(tc.code)}
                    className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium transition ${
                      selectedTeam === tc.code
                        ? "bg-[#111111] text-white dark:bg-[#1DB954] dark:text-neutral-950"
                        : "border border-black/[0.07] bg-white text-[#585852] dark:border-white/10 dark:bg-[#16181D] dark:text-neutral-300"
                    }`}
                  >
                    {tc.label} ({(teamTasksMap[tc.code] ?? []).length})
                  </button>
                ))}
              </div>

              <div className="talmo-card divide-y divide-black/[0.05] overflow-hidden dark:divide-white/[0.07]">
                {displayedTasks.length === 0 ? (
                  <div className="p-10 text-center text-[13.5px] text-[#7A7A74]">
                    ไม่มีงานค้างในหมวดนี้
                  </div>
                ) : (
                  displayedTasks.map((t) => {
                    const blocked = Boolean(t.waitingFor && t.waitingFor.length);
                    return (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                      >
                        <div className="min-w-[240px] flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {t.status === "done" ? (
                              <CheckCircle2 className="h-4 w-4 text-[#1DB954]" />
                            ) : (
                              <Clock className="h-4 w-4 text-neutral-400" />
                            )}
                            <span
                              className={`text-[14px] font-semibold ${
                                t.status === "done"
                                  ? "line-through text-neutral-400"
                                  : "text-[#111111] dark:text-white"
                              }`}
                            >
                              {t.title}
                            </span>
                            {t.team && (
                              <span className="rounded-md bg-black/[0.05] px-2 py-0.5 text-[10.5px] font-semibold text-[#52524E] dark:bg-white/10 dark:text-neutral-300">
                                {t.team}
                              </span>
                            )}
                            {t.blocksDay1 && (
                              <span className="rounded-md bg-[#111111]/10 px-2 py-0.5 text-[10.5px] font-medium text-[#111111] dark:bg-[#1DB954]/20 dark:text-[#4ADE80]">
                                สำคัญวันแรก
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 pl-6 text-[12px] text-[#7A7A74] dark:text-neutral-400">
                            {t.newHire && <span>พนักงาน: {t.newHire}</span>}
                            <span>· กำหนดส่ง {formatThaiDate(t.dueDate)}</span>
                            {t.daysOverdue > 0 && (
                              <span className="font-semibold text-rose-500">
                                · เกิน {t.daysOverdue} วัน
                              </span>
                            )}
                            {blocked && (
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                · รอ: {t.waitingFor!.join(", ")}
                              </span>
                            )}
                          </div>
                        </div>

                        {t.status !== "done" && t.status !== "skipped" && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleGenerateActionLink(t)}
                              className="flex items-center gap-1.5 rounded-full border border-black/[0.08] px-3 py-1.5 text-[12px] font-medium text-[#52524E] hover:bg-black/[0.04] dark:border-white/15 dark:text-neutral-200 dark:hover:bg-white/10"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              ลิงก์ทำเสร็จ
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompletingTask(t)}
                              className="rounded-full bg-[#111111] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
                            >
                              ปิดงาน / แจ้งปัญหา
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ==================== NOTIFICATIONS TAB ==================== */}
          {activeTab === "notifications" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-[#111111] dark:text-white">
                    แจ้งเตือนอัตโนมัติ
                  </h1>
                  <p className="mt-0.5 text-[13.5px] text-[#787872] dark:text-neutral-400">
                    เตือนก่อนครบกำหนด 3 วัน · เลยกำหนดแจ้งหัวหน้าฝ่าย (L1) · ค้างเกิน 2 วันยกระดับถึง HR (L2)
                  </p>
                </div>
                {currentPersona.isHr && (
                  <button
                    type="button"
                    disabled={simulating}
                    onClick={() => handleRunDailyJobs(10)}
                    className="flex items-center gap-2 rounded-full bg-[#111111] px-4.5 py-2 text-[13px] font-medium text-white dark:bg-[#1DB954] dark:text-neutral-950"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {simulating ? "กำลังจำลอง..." : "รันงานรายวัน (+10 วัน)"}
                  </button>
                )}
              </div>

              <div className="talmo-card divide-y divide-black/[0.05] overflow-hidden dark:divide-white/[0.07]">
                {notifications.length === 0 ? (
                  <div className="p-10 text-center text-[13.5px] text-[#7A7A74]">
                    ยังไม่มีรายการแจ้งเตือน
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#52524E] dark:bg-white/10 dark:text-[#1DB954]">
                          <Bell className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-[#111111] dark:text-white">
                              {n.template}
                            </span>
                            <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#52524E] dark:bg-white/10 dark:text-neutral-300">
                              {n.channel} · {n.status}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[12px] text-[#7A7A74] dark:text-neutral-400">
                            ถึง: {n.to || "ระบบภายใน"}{" "}
                            {n.payload &&
                              `· ${JSON.stringify(n.payload).slice(0, 110)}`}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11.5px] text-[#8E8E88] tabular-nums">
                        {formatThaiDate(n.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ==================== MOBILE PORTAL TAB ==================== */}
          {activeTab === "portal" && <MobilePortalView />}
        </main>
      </div>

      {/* ==================== MODALS ==================== */}
      <NewHireDetailModal
        hireId={selectedHireId}
        demoUser={currentPersona.email}
        isHr={Boolean(currentPersona.isHr)}
        onClose={() => setSelectedHireId(null)}
        onChanged={(msg) => {
          loadAll();
          showToast(msg);
        }}
        onOpenTaskComplete={(task) => setCompletingTask(task)}
        onGenerateActionLink={handleGenerateActionLink}
      />

      <ImportHireModal
        open={importOpen}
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
          showToast(msg);
        }}
      />

      <ActionLinkResultModal
        linkData={actionLinkData}
        onClose={() => setActionLinkData(null)}
      />

      {/* Command Palette Search Modal (⌘K) */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-24 backdrop-blur-xs">
          <div
            className="absolute inset-0"
            onClick={() => setSearchOpen(false)}
            aria-hidden
          />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-[24px] border border-black/10 bg-white shadow-2xl dark:border-white/15 dark:bg-[#16181D]">
            <div className="flex items-center gap-3 border-b border-black/[0.07] px-4 py-3.5 dark:border-white/10">
              <Search className="h-4 w-4 text-neutral-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อพนักงาน, ตำแหน่ง, หรืองาน..."
                className="flex-1 bg-transparent text-[14px] text-neutral-900 outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-3 space-y-3">
              {searchResults.hires.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[10.5px] font-bold tracking-wider text-neutral-400 uppercase">
                    พนักงานใหม่
                  </div>
                  {searchResults.hires.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setSelectedHireId(h.id);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-neutral-100 dark:hover:bg-white/10"
                    >
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        {h.name}
                      </span>
                      <span className="text-[11.5px] text-neutral-400">
                        {h.position}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.tasks.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[10.5px] font-bold tracking-wider text-neutral-400 uppercase">
                    งานที่เกี่ยวข้อง
                  </div>
                  {searchResults.tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setCompletingTask(t);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-neutral-100 dark:hover:bg-white/10"
                    >
                      <span className="truncate font-medium text-neutral-800 dark:text-neutral-100">
                        {t.title}
                      </span>
                      <span className="ml-2 shrink-0 text-[11px] text-neutral-400">
                        {t.team}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 99% Talmo Floating Matte-Black Bottom Toast Bar (Video 1 exact!) */}
      {toast && (
        <div className="animate-toast-in fixed bottom-5 left-1/2 z-50 flex h-12 -translate-x-1/2 items-center gap-3 rounded-full bg-[#111111] px-4.5 text-[13px] font-medium text-white shadow-[0_20px_50px_-10px_rgba(0,0,0,0.55)] ring-1 ring-white/12">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-white/90" />
          <span className="max-w-[68vw] truncate">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 rounded-full bg-white/12 px-3 py-1 text-[11.5px] font-medium text-white transition hover:bg-white/22"
          >
            ปิด
          </button>
        </div>
      )}
    </div>
  );
}
