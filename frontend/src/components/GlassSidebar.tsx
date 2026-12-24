"use client";

import React, { useState } from "react";
import {
  Home,
  Compass,
  Radio,
  Users,
  CheckSquare,
  Bell,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Moon,
  Sun,
  Play,
  Plus,
  MoreHorizontal,
  Pin,
  Volume2,
  ListMusic,
  MonitorSmartphone,
} from "lucide-react";
import { DEMO_PERSONAS, type DemoPersona, type NewHireSummary } from "@/lib/types";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

export type ActiveTab =
  | "overview"
  | "new-hires"
  | "tasks"
  | "notifications"
  | "portal";

interface GlassSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  expanded: boolean;
  onToggleExpand: () => void;
  darkMode: boolean;
  onToggleDarkMode: (e?: React.MouseEvent<HTMLElement>) => void;
  currentPersona: DemoPersona;
  onSelectPersona: (persona: DemoPersona) => void;
  newHires: NewHireSummary[];
  onSelectHire: (hireId: string) => void;
  pendingCount: number;
  openTaskCount: number;
  notifCount: number;
  avgReadiness: number;
  onOpenSearch: () => void;
  onQuickSimulateDay: () => void;
  onOpenImportModal: () => void;
  simulating: boolean;
}

/**
 * 99% Wavely Glass Sidebar UI (Video 2 exact details:
 * macOS traffic lights, green waveform logo, floating white </> toggle,
 * translucent smoked glass + internal emerald mist, collapsible playlists/roles,
 * blur-fade drill-down view, Night mode switch, and bottom live slider bar!)
 */
export function GlassSidebar({
  activeTab,
  onSelectTab,
  expanded,
  onToggleExpand,
  darkMode,
  onToggleDarkMode,
  currentPersona,
  onSelectPersona,
  newHires,
  onSelectHire,
  pendingCount,
  openTaskCount,
  notifCount,
  avgReadiness,
  onOpenSearch,
  onQuickSimulateDay,
  onOpenImportModal,
  simulating,
}: GlassSidebarProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [rolesFolded, setRolesFolded] = useState(false);
  const [drilldownOpen, setDrilldownOpen] = useState(false);

  const {
    containerRef: menuContainerRef,
    indicatorRef: menuIndicatorRef,
    accentRef: menuAccentRef,
    setItemRef: setMenuItemRef,
  } = useLiquidIndicator<ActiveTab>(activeTab, {
    axis: "y",
    leadStiffness: 330,
    leadDamping: 29,
    trailStiffness: 115,
    trailDamping: 18,
    // Gentle micro-taper when wide (248px) so the row never looks squished; full droplet squash when collapsed (40px)!
    squashFactor: expanded ? 0.035 : 0.28,
    rebindKey: `${expanded}-${drilldownOpen}`,
  });

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    badgeTone?: "live" | "new" | "count" | "dot";
  }> = [
    { id: "overview", label: "ภาพรวม", icon: Home },
    {
      id: "new-hires",
      label: "พนักงานใหม่",
      icon: Compass,
      badge: pendingCount > 0 ? "New" : undefined,
      badgeTone: "new",
    },
    {
      id: "tasks",
      label: "งานทุกฝ่าย",
      icon: Radio,
      badge: "LIVE",
      badgeTone: "live",
    },
    {
      id: "notifications",
      label: "แจ้งเตือน",
      icon: Bell,
      badge: notifCount > 0 ? String(notifCount) : undefined,
      badgeTone: "count",
    },
    {
      id: "portal",
      label: "พอร์ทัลน้องใหม่",
      icon: MonitorSmartphone,
      badgeTone: "dot",
    },
  ];

  // Top 3 Prestige gradient items styled identically to Wavely's Playlists block
  const featuredItems = [
    {
      id: "role-hr",
      persona: DEMO_PERSONAS[0],
      title: "ทีม HR Admin",
      subtitle: `${newHires.length} คน · อัปเดตวันนี้`,
      gradient: "from-[#E6C567] via-[#C89B3C] to-[#9A7120]",
      pinned: true,
    },
    {
      id: "role-it",
      persona: DEMO_PERSONAS[1],
      title: "ทีม IT & อุปกรณ์",
      subtitle: `${openTaskCount} งานเปิดอยู่`,
      gradient: "from-[#2B5FA3] via-[#1B4278] to-[#0E274A]",
      pinned: false,
    },
    {
      id: "hire-spotlight",
      persona: null,
      title: "Discover Hires",
      subtitle: `กำลังติดตาม · ${newHires.length} คน`,
      gradient: "from-[#1F4E8C] via-[#153560] to-[#B88D31]",
      isSpotlight: true,
    },
  ];

  return (
    <aside
      aria-label="Wavely Frosted Glass Sidebar"
      className={`fixed left-4 top-4 bottom-4 z-40 hidden lg:flex flex-col wavely-glass transition-[width,border-radius,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        expanded
          ? "w-[280px] rounded-[28px] px-4 py-3.5"
          : "w-[64px] rounded-[32px] px-2 py-3.5 items-center"
      }`}
    >
      {/* Internal Organic Champagne Gold + Royal Sapphire Bloom inside glass */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <div className="absolute left-1/2 top-[42%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D4AF37]/24 dark:bg-[#D4AF37]/20 blur-[48px]" />
        <div className="absolute -left-10 bottom-20 h-40 w-40 rounded-full bg-[#2B64AD]/28 blur-[40px]" />
        {/* Top inner golden specular sheen */}
        <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#F0D588]/65 to-transparent" />
      </div>

      {/* Floating White Circular Expand/Collapse Button (Wavely Video 2 exact!) */}
      <div
        className={`absolute -right-3.5 z-50 transition-all duration-300 ${
          expanded ? "top-[42px]" : "top-[18px]"
        }`}
        onMouseEnter={() => setHoveredId("toggle-btn")}
        onMouseLeave={() => setHoveredId(null)}
      >
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={expanded ? "ย่อแถบด้านข้าง" : "ขยายแถบด้านข้าง"}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_18px_rgba(0,0,0,0.28)] transition-transform duration-200 hover:scale-110 active:scale-95"
        >
          {expanded ? (
            <ChevronLeft className="h-4 w-4 stroke-[2.4]" />
          ) : (
            <ChevronRight className="h-4 w-4 stroke-[2.4]" />
          )}
        </button>
        {!expanded && hoveredId === "toggle-btn" && (
          <span className="animate-tooltip-in pointer-events-none absolute left-9 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl border border-white/15 bg-neutral-900/90 px-3 py-1.5 text-[12px] font-medium text-white shadow-2xl backdrop-blur-md">
            Expand
          </span>
        )}
      </div>

      {/* macOS Window Chrome Dots + Back/Forward Mini Pills (expanded only, Video 2 00:02!) */}
      {expanded && (
        <div className="relative z-10 mb-3 flex items-center justify-between px-0.5 animate-wavely-in">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDrilldownOpen(false)}
              disabled={!drilldownOpen}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/75 transition hover:bg-white/20 disabled:opacity-35"
              title="ย้อนกลับ"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDrilldownOpen(true)}
              disabled={drilldownOpen}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/75 transition hover:bg-white/20 disabled:opacity-35"
              title="ดูรายการพนักงาน"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Brand Row (Supalai Prestige Metallic Gold circle + Deep Navy waveform bars!) */}
      <div
        className={`relative z-10 flex items-center ${
          expanded ? "justify-between px-0.5" : "justify-center"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              setDrilldownOpen(false);
              onSelectTab("overview");
            }}
            className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F0D588] via-[#D4AF37] to-[#A97E22] text-[#08182E] shadow-[0_6px_22px_-4px_rgba(212,175,55,0.75)] transition hover:scale-105"
          >
            {/* Crisp 4-bar waveform mark in Deep Supalai Navy */}
            <span className="flex items-center gap-[2.5px]">
              <span className="h-2.5 w-[2.5px] rounded-full bg-[#08182E]" />
              <span className="h-4 w-[2.5px] rounded-full bg-[#08182E]" />
              <span className="h-3 w-[2.5px] rounded-full bg-[#08182E]" />
              <span className="h-2 w-[2.5px] rounded-full bg-[#08182E]" />
            </span>
          </button>
          {expanded && (
            <div className="min-w-0 animate-wavely-in">
              <div className="truncate text-[16px] font-bold leading-tight tracking-tight text-white">
                Supalai C2C
              </div>
              <div className="truncate text-[11px] text-[#E6C567]/85">
                Prestige Onboarding
              </div>
            </div>
          )}
        </div>
        {expanded && (
          <button
            type="button"
            onClick={() => setDrilldownOpen((v) => !v)}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
            title="สลับมุมมองรายการ"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Main Scrollable Area: switches cleanly between MENU and DRILL-DOWN (Video 2 00:03–00:04!) */}
      {expanded && drilldownOpen ? (
        <div className="relative z-10 mt-3.5 flex-1 overflow-y-auto pr-0.5 animate-wavely-in">
          <div className="mb-3 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrilldownOpen(false)}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/20"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-[14px] font-bold text-white">
                Discover Hires
              </div>
              <div className="truncate text-[11px] text-white/55">
                Active pipeline · {newHires.length} คน
              </div>
            </div>
          </div>

          {/* Supalai Prestige Navy-to-Gold Hero Banner */}
          <div className="relative overflow-hidden rounded-[20px] border border-[#F0D588]/25 bg-gradient-to-br from-[#1C457D] via-[#0F2749] to-[#8C6921]/85 p-4 shadow-lg">
            <div className="text-[9.5px] font-bold tracking-[0.14em] text-[#F0D588] uppercase">
              ONBOARDING BATCH
            </div>
            <div className="mt-1 text-[20px] font-extrabold leading-tight text-white">
              Active
              <br />
              New Hires
            </div>
            <div className="mt-1.5 text-[11px] text-white/80">
              อัปเดตสดจาก Manpower
            </div>
            <button
              type="button"
              onClick={() => {
                setDrilldownOpen(false);
                onSelectTab("new-hires");
              }}
              className="absolute bottom-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#F0D588] to-[#C89B3C] text-[#08182E] shadow-lg transition hover:scale-105"
            >
              <Play className="h-4 w-4 fill-current ml-0.5" />
            </button>
          </div>

          {/* Numbered New Hires List (EXACT Wavely numbered tracklist!) */}
          <div className="mt-3 space-y-1">
            {newHires.length === 0 ? (
              <div className="rounded-xl bg-white/[0.06] p-4 text-center text-[12px] text-white/60">
                ยังไม่มีพนักงานใหม่
              </div>
            ) : (
              newHires.map((h, idx) => {
                const gradients = [
                  "from-amber-400 to-orange-500",
                  "from-sky-400 to-blue-600",
                  "from-fuchsia-400 to-purple-600",
                  "from-emerald-400 to-teal-500",
                ];
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onSelectHire(h.id)}
                    className="group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-white/12"
                  >
                    <span className="w-4 text-center text-[11.5px] font-semibold text-white/50 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${
                        gradients[idx % gradients.length]
                      } text-[11px] font-bold text-white shadow`}
                    >
                      {h.name.slice(0, 2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold text-white group-hover:text-[#F0D588]">
                        {h.name}
                      </div>
                      <div className="truncate text-[10.5px] text-white/55">
                        {h.position || h.orgUnit || "พนักงานใหม่"}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-white/65 tabular-nums">
                      {h.readinessPct ?? 0}%
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Search Input Bar */}
          <div className="relative z-10 mt-3.5 w-full">
            <button
              type="button"
              onClick={onOpenSearch}
              onMouseEnter={() => setHoveredId("search")}
              onMouseLeave={() => setHoveredId(null)}
              className={`relative flex items-center rounded-2xl border border-white/12 bg-white/[0.1] text-white/80 transition hover:bg-white/[0.16] ${
                expanded
                  ? "h-10 w-full gap-2.5 px-3 text-[13px]"
                  : "mx-auto h-10 w-10 justify-center rounded-full"
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-white/75" />
              {expanded && (
                <>
                  <span className="flex-1 text-left text-white/60">Search</span>
                  <SlidersHorizontal className="h-3.5 w-3.5 text-white/50" />
                </>
              )}
              {!expanded && hoveredId === "search" && (
                <span className="animate-tooltip-in pointer-events-none absolute left-[54px] whitespace-nowrap rounded-xl border border-white/15 bg-neutral-900/92 px-3 py-1.5 text-[12px] font-medium text-white shadow-2xl backdrop-blur-md">
                  Search
                </span>
              )}
            </button>
          </div>

          {/* Slim divider in collapsed mode */}
          {!expanded && <div className="relative z-10 my-2.5 h-px w-6 bg-white/15" />}

          {/* MENU & PLAYLISTS/ROLES */}
          <div
            className={`relative z-10 mt-3 flex-1 ${
              expanded ? "overflow-y-auto overflow-x-hidden" : "overflow-visible"
            }`}
          >
            {expanded && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.14em] text-white/45">
                MENU
              </div>
            )}

            <nav
              ref={menuContainerRef}
              className="relative flex flex-col gap-1"
            >
              {/* Liquid Vertical Frosted Glass Highlight Pill (Champagne Gold specular sheen!) */}
              <div
                ref={menuIndicatorRef}
                aria-hidden
                style={{ opacity: 0 }}
                className={`pointer-events-none absolute top-0 z-0 rounded-xl border border-[#F0D588]/25 bg-gradient-to-r from-[#D4AF37]/24 via-white/12 to-white/5 shadow-lg will-change-transform ${
                  expanded ? "inset-x-0" : "left-1/2 -ml-5 w-10"
                }`}
              />
              {/* Liquid Vertical Glowing Champagne Gold Droplet Bar (inside bounds so NEVER clipped!) */}
              <div
                ref={menuAccentRef}
                aria-hidden
                style={{ opacity: 0 }}
                className={`pointer-events-none absolute top-0 z-20 w-1 rounded-full bg-gradient-to-b from-[#F5DF99] to-[#C89B3C] shadow-[0_0_14px_rgba(212,175,55,0.9),0_0_6px_rgba(240,213,136,0.7)] will-change-transform ${
                  expanded ? "left-1.5" : "left-0.5"
                }`}
              />
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    ref={setMenuItemRef(item.id)}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`group relative z-10 flex items-center rounded-xl focus:outline-none transition-colors duration-200 active:scale-[0.98] ${
                      expanded
                        ? "h-10 w-full gap-3 pl-5 pr-3 text-[13.5px]"
                        : "mx-auto h-10 w-10 justify-center"
                    } ${
                      active
                        ? "text-white"
                        : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                        active ? "text-white" : "text-white/75"
                      }`}
                    />
                    {expanded && (
                      <>
                        <span
                          className={`flex-1 truncate text-left ${
                            active ? "font-semibold" : "font-normal"
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.badgeTone === "live" && (
                          <span className="rounded-md bg-gradient-to-r from-[#E6C567] to-[#C89B3C] px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#08182E]">
                            LIVE
                          </span>
                        )}
                        {item.badgeTone === "new" && item.badge && (
                          <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">
                            {item.badge}
                          </span>
                        )}
                        {item.badgeTone === "count" && item.badge && (
                          <span className="rounded-md bg-white/12 px-1.5 py-0.5 text-[10.5px] font-semibold text-white/80 tabular-nums">
                            {item.badge}
                          </span>
                        )}
                        {item.badgeTone === "dot" && (
                          <span className="h-2 w-2 rounded-full bg-[#E6C567] shadow-[0_0_8px_rgba(212,175,55,0.85)]" />
                        )}
                      </>
                    )}

                    {/* Collapsed Frosted Tooltip Pill (Video 2 00:08!) */}
                    {!expanded && hoveredId === item.id && (
                      <span className="animate-tooltip-in pointer-events-none absolute left-[54px] z-50 flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-neutral-900/92 px-3 py-1.5 text-[12px] font-medium text-white shadow-2xl backdrop-blur-md">
                        {item.label}
                        {item.badge && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              item.badgeTone === "live"
                                ? "bg-[#D4AF37] text-[#08182E]"
                                : "bg-white/15 text-white"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Divider */}
            <div
              className={`my-3 h-px bg-white/12 ${
                expanded ? "w-full" : "mx-auto w-6"
              }`}
            />

            {/* QUICK ROLES & PIPELINE (styled identically to Wavely PLAYLISTS with fold button!) */}
            {expanded && (
              <div className="mb-1.5 flex items-center justify-between px-2">
                <span className="text-[10px] font-semibold tracking-[0.14em] text-white/45">
                  WORKSPACES
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onOpenImportModal}
                    title="รับพนักงานใหม่"
                    className="flex h-5.5 w-5.5 items-center justify-center rounded-full text-white/60 transition hover:bg-white/12 hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRolesFolded((v) => !v)}
                    title={rolesFolded ? "กางรายการ" : "พับรายการ"}
                    className="flex h-5.5 w-5.5 items-center justify-center rounded-full text-white/60 transition hover:bg-white/12 hover:text-white"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-300 ${
                        rolesFolded ? "-rotate-90" : ""
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            <div
              className={`flex flex-col gap-1.5 transition-all duration-300 ${
                expanded && rolesFolded
                  ? "max-h-0 overflow-hidden opacity-0 blur-xs"
                  : "max-h-60 opacity-100"
              }`}
            >
              {featuredItems.map((item) => {
                const isSelected =
                  item.persona && currentPersona.email === item.persona.email;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.isSpotlight) {
                        if (!expanded) onToggleExpand();
                        setDrilldownOpen(true);
                      } else if (item.persona) {
                        onSelectPersona(item.persona);
                      }
                    }}
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`group relative flex items-center rounded-xl transition-all duration-200 ${
                      expanded
                        ? "w-full gap-2.5 px-2 py-1.5"
                        : "mx-auto h-9.5 w-9.5 justify-center"
                    } ${
                      isSelected
                        ? "bg-white/[0.12]"
                        : "hover:bg-white/[0.08]"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br ${item.gradient} text-[11px] font-bold text-white shadow-md transition-transform group-hover:scale-105`}
                    >
                      {item.isSpotlight ? (
                        <Users className="h-4 w-4" />
                      ) : item.persona?.shortCode === "IT" ? (
                        <CheckSquare className="h-4 w-4" />
                      ) : (
                        item.persona?.shortCode
                      )}
                    </span>

                    {expanded && (
                      <>
                        <div className="min-w-0 flex-1 text-left">
                          <div className="truncate text-[13px] font-semibold text-white">
                            {item.title}
                          </div>
                          <div
                            className={`truncate text-[10.5px] ${
                              isSelected || item.isSpotlight
                                ? "text-[#F0D588]"
                                : "text-white/55"
                            }`}
                          >
                            {item.subtitle}
                          </div>
                        </div>
                        {item.pinned && (
                          <Pin className="h-3 w-3 shrink-0 rotate-45 text-[#F0D588]/65" />
                        )}
                        {item.isSpotlight && (
                          <span className="flex h-3.5 items-end gap-[2px] pr-0.5">
                            <span className="eq-bar-1 h-full w-[2px] origin-bottom rounded-full bg-[#E6C567]" />
                            <span className="eq-bar-2 h-full w-[2px] origin-bottom rounded-full bg-[#E6C567]" />
                            <span className="eq-bar-3 h-full w-[2px] origin-bottom rounded-full bg-[#E6C567]" />
                          </span>
                        )}
                      </>
                    )}

                    {/* Collapsed Tooltip with PLAYING/ACTIVE emerald badge (Video 2 00:09!) */}
                    {!expanded && hoveredId === item.id && (
                      <span className="animate-tooltip-in pointer-events-none absolute left-[54px] z-50 flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-neutral-900/94 px-3 py-1.5 text-[12px] font-medium text-white shadow-2xl backdrop-blur-md">
                        {item.title}
                        {(isSelected || item.isSpotlight) && (
                          <span className="rounded bg-[#D4AF37] px-1.5 py-0.5 text-[9px] font-extrabold text-[#08182E]">
                            {item.isSpotlight ? "LIVE" : "ACTIVE"}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Bottom: Night Mode Switch + Wavely Mini-Player Readiness Strip (Video 2 00:02 & 00:07!) */}
      <div className="relative z-10 mt-2 flex w-full flex-col gap-2 pt-2.5 border-t border-white/12">
        {/* Night Mode Row */}
        <button
          type="button"
          onClick={(e) => onToggleDarkMode(e)}
          onMouseEnter={() => setHoveredId("night-mode")}
          onMouseLeave={() => setHoveredId(null)}
          className={`relative flex items-center rounded-2xl transition hover:bg-white/[0.08] ${
            expanded
              ? "w-full justify-between px-2.5 py-2"
              : "mx-auto h-9.5 w-9.5 justify-center"
          }`}
        >
          <div className="flex items-center gap-2.5 text-white/90">
            {darkMode ? (
              <Moon className="h-4 w-4 text-white/90" />
            ) : (
              <Sun className="h-4 w-4 text-white/90" />
            )}
            {expanded && (
              <span className="text-[13px] font-medium">Night mode</span>
            )}
          </div>
          {expanded && (
            <span
              className={`relative inline-flex h-[22px] w-[42px] items-center rounded-full transition-colors duration-300 ${
                darkMode
                  ? "bg-gradient-to-r from-[#C89B3C] to-[#E6C567]"
                  : "bg-white/25"
              }`}
            >
              <span
                className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white shadow transition-transform duration-300 ${
                  darkMode ? "translate-x-[23px]" : "translate-x-[3px]"
                }`}
              />
            </span>
          )}
          {!expanded && hoveredId === "night-mode" && (
            <span className="animate-tooltip-in pointer-events-none absolute left-[54px] whitespace-nowrap rounded-xl border border-white/15 bg-neutral-900/92 px-3 py-1.5 text-[12px] font-medium text-white shadow-2xl">
              Night mode
            </span>
          )}
        </button>

        {/* Mini Player / Live Readiness Controller */}
        <div
          className={`flex flex-col gap-2.5 rounded-2xl ${
            expanded ? "bg-white/[0.06] p-2.5 border border-white/10" : "items-center py-1"
          }`}
        >
          <div
            className={`flex items-center ${
              expanded ? "justify-between gap-2.5" : "justify-center"
            }`}
          >
            {/* Vinyl-style glowing disc avatar */}
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-950 ring-1 ring-white/20 shadow-md">
              <div
                className={`h-3.5 w-3.5 rounded-full bg-gradient-to-br ${currentPersona.accent}`}
              />
              <span className="absolute h-1 w-1 rounded-full bg-neutral-950" />
            </div>

            {expanded && (
              <>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-semibold text-white">
                    {currentPersona.label} · {currentPersona.roleLabel}
                  </div>
                  <div className="truncate text-[10.5px] text-white/55">
                    Day-1 Readiness · {avgReadiness}%
                  </div>
                </div>
                {currentPersona.isHr && (
                  <button
                    type="button"
                    disabled={simulating}
                    onClick={onQuickSimulateDay}
                    title="จำลองข้าม 10 วัน (รันงานรายวัน)"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-neutral-950 shadow-md transition hover:scale-105 active:scale-95 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                  </button>
                )}
              </>
            )}
          </div>

          {/* Supalai Gold Progress Bar Strip */}
          {expanded ? (
            <div className="flex items-center gap-2 px-0.5">
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#F0D588]/70" />
              <div className="relative h-1.5 flex-1 rounded-full bg-white/20">
                <div
                  style={{ width: `${Math.max(12, avgReadiness)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#B8892B] via-[#D4AF37] to-[#F5DF99] transition-all duration-500"
                />
                <span
                  style={{ left: `${Math.max(12, avgReadiness)}%` }}
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow ring-1 ring-[#D4AF37]/40 transition-all duration-500"
                />
              </div>
              <ListMusic className="h-3.5 w-3.5 shrink-0 text-[#F0D588]/70" />
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleExpand}
              className="text-white/50 hover:text-white transition"
              title="ดูแถบสถานะ"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
