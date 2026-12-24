"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Users,
  CheckSquare,
  Bell,
  Smartphone,
  Search,
  Plus,
  Moon,
  Sun,
  Check,
} from "lucide-react";
import type { ActiveTab } from "./GlassSidebar";
import { DEMO_PERSONAS, type DemoPersona } from "@/lib/types";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

interface TopPillBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  openTaskCount: number;
  notifCount: number;
  currentPersona: DemoPersona;
  onSelectPersona: (persona: DemoPersona) => void;
  onOpenSearch: () => void;
  onOpenImportModal: () => void;
  darkMode: boolean;
  onToggleDarkMode: (e: React.MouseEvent<HTMLElement>) => void;
  sidebarExpanded?: boolean;
}

/**
 * 99% Talmo Floating Top Navigation Bar (Video 1 exact layout:
 * black circular emblem + brand/subtitle, floating white pill nav with solid black active pill,
 * white Search ⌘K pill, circular Moon radial-wipe button, circular Bell with black count badge,
 * solid black circular Avatar with green online dot, and solid black "+ รับพนักงาน" pill CTA!)
 */
export function TopPillBar({
  activeTab,
  onSelectTab,
  openTaskCount,
  notifCount,
  currentPersona,
  onSelectPersona,
  onOpenSearch,
  onOpenImportModal,
  darkMode,
  onToggleDarkMode,
  sidebarExpanded = false,
}: TopPillBarProps) {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const { mounted: roleMounted, visible: roleVisible } = useAnimatedPresence(
    roleMenuOpen,
    200
  );
  const roleRef = useRef<HTMLDivElement>(null);

  const {
    containerRef: navContainerRef,
    indicatorRef: navIndicatorRef,
    setItemRef: setNavItemRef,
  } = useLiquidIndicator<ActiveTab>(activeTab, {
    axis: "x",
    leadStiffness: 320,
    leadDamping: 30,
    trailStiffness: 110,
    trailDamping: 18,
    squashFactor: 0.32,
  });

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: "new-hires", label: "พนักงานใหม่", icon: Users },
    { id: "tasks", label: "งานทุกฝ่าย", icon: CheckSquare, count: openTaskCount },
    { id: "notifications", label: "แจ้งเตือน", icon: Bell },
    { id: "portal", label: "พอร์ทัล", icon: Smartphone },
    { id: "overview", label: "Reports", icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-30 w-full px-4 pt-4 pb-2 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2.5 lg:flex-nowrap">
        {/* Left: Supalai Prestige Deep Navy Emblem + Gold Monogram */}
        <button
          type="button"
          onClick={() => onSelectTab("overview")}
          className="flex shrink-0 items-center gap-2.5 text-left group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D2545] text-[#F0D588] shadow-xs ring-1 ring-[#D4AF37]/40 transition-transform duration-200 group-hover:scale-105 dark:bg-gradient-to-br dark:from-[#E6C567] dark:to-[#B8892B] dark:text-[#08182E]">
            <span className="text-[13px] font-extrabold tracking-tighter">
              SP
            </span>
          </div>
          {!sidebarExpanded && (
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-[-0.02em] text-[#0D2545] dark:text-white">
                Supalai
              </div>
              <div className="text-[11px] font-medium text-[#8C6D23] dark:text-[#E6C567]/80">
                C2C Onboarding
              </div>
            </div>
          )}
        </button>

        {/* Center: Supalai Prestige Floating Pill Navigation (hidden on small phones where Bottom Nav takes over!) */}
        <nav
          aria-label="Primary Navigation"
          className="order-3 hidden w-full items-center overflow-x-auto rounded-full border border-[#0D2545]/[0.07] bg-white/95 p-1.5 shadow-[0_2px_14px_-4px_rgba(13,37,69,0.08)] backdrop-blur-xl dark:border-[#D4AF37]/15 dark:bg-[#0E1A2B]/90 md:flex lg:order-2 lg:w-auto"
        >
          <div
            ref={navContainerRef}
            className="relative flex items-center gap-1"
          >
            {/* Liquid Royal Navy (Light) / Champagne Gold (Dark) Active Capsule */}
            <div
              ref={navIndicatorRef}
              aria-hidden
              style={{ opacity: 0 }}
              className="pointer-events-none absolute left-0 top-0 bottom-0 z-0 rounded-full bg-[#0D2545] shadow-[0_4px_14px_-3px_rgba(13,37,69,0.38),inset_0_1px_0_rgba(240,213,136,0.28)] will-change-transform dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:shadow-[0_4px_18px_-3px_rgba(212,175,55,0.45)]"
            />
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={setNavItemRef(tab.id)}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`relative z-10 flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium focus:outline-none transition-colors duration-250 active:scale-[0.97] ${
                    active
                      ? "text-white dark:text-[#08182E]"
                      : "text-[#526075] hover:text-[#0D2545] dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-[15px] w-[15px] stroke-[1.8]" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums transition-colors duration-250 ${
                        active
                          ? "bg-[#D4AF37]/25 text-[#F5DF99] dark:bg-[#08182E]/18 dark:text-[#08182E]"
                          : "bg-[#0D2545]/[0.07] text-[#46566E] dark:bg-white/10 dark:text-slate-300"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right: Exact Talmo 5-Control Cluster in Supalai Navy & Gold */}
        <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
          {/* 1. Search Pill with ⌘K */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-10 items-center gap-2 rounded-full border border-[#0D2545]/[0.07] bg-white/95 px-3 text-[13px] text-[#667080] shadow-[0_2px_10px_-4px_rgba(13,37,69,0.06)] transition hover:border-[#D4AF37]/40 hover:text-[#0D2545] dark:border-[#D4AF37]/15 dark:bg-[#0E1A2B]/90 dark:text-slate-400 dark:hover:text-white"
          >
            <Search className="h-3.5 w-3.5" />
            {!sidebarExpanded && (
              <span className="hidden xl:inline pr-1">Search...</span>
            )}
            <kbd className="hidden sm:inline rounded-md bg-[#0D2545]/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-[#667080] dark:bg-white/10 dark:text-slate-300">
              ⌘K
            </kbd>
          </button>

          {/* 2. Circular Moon/Sun Button (Circular Radial Dark Wipe!) */}
          <button
            type="button"
            onClick={(e) => onToggleDarkMode(e)}
            title={darkMode ? "สลับเป็นโหมดสว่าง" : "สลับเป็น Night mode"}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#0D2545]/[0.07] bg-white/95 text-[#0D2545] shadow-[0_2px_10px_-4px_rgba(13,37,69,0.06)] transition hover:scale-105 hover:border-[#D4AF37]/45 active:scale-95 dark:border-[#D4AF37]/20 dark:bg-[#0E1A2B]/90 dark:text-[#F0D588] dark:hover:bg-[#14253E]"
          >
            {darkMode ? (
              <Sun className="h-[17px] w-[17px]" />
            ) : (
              <Moon className="h-[17px] w-[17px]" />
            )}
          </button>

          {/* 3. Circular Bell with Deep Navy Count Badge */}
          <button
            type="button"
            onClick={() => onSelectTab("notifications")}
            title="การแจ้งเตือน"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#0D2545]/[0.07] bg-white/95 text-[#0D2545] shadow-[0_2px_10px_-4px_rgba(13,37,69,0.06)] transition hover:scale-105 hover:border-[#D4AF37]/45 dark:border-[#D4AF37]/20 dark:bg-[#0E1A2B]/90 dark:text-white dark:hover:bg-[#14253E]"
          >
            <Bell className="h-[17px] w-[17px]" />
            {notifCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#0D2545] px-1 text-[10px] font-bold text-[#F0D588] ring-2 ring-[#F2F0EB] dark:bg-[#D4AF37] dark:text-[#08182E] dark:ring-[#060C16]">
                {notifCount > 99 ? "99+" : notifCount}
              </span>
            )}
          </button>

          {/* 4. Deep Navy Circular Avatar with Champagne Gold Online Dot */}
          <div className="relative" ref={roleRef}>
            <button
              type="button"
              onClick={() => setRoleMenuOpen((v) => !v)}
              title={`บัญชี Demo: ${currentPersona.label} (${currentPersona.roleLabel})`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#0D2545] text-[12px] font-semibold tracking-tight text-white shadow-xs ring-1 ring-[#D4AF37]/35 transition hover:scale-105 active:scale-95 dark:bg-[#152B4B] dark:text-[#F0D588]"
            >
              {currentPersona.shortCode}
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#D4AF37] ring-2 ring-[#F2F0EB] dark:ring-[#060C16]" />
            </button>

            {roleMounted && (
              <div
                className={`glass-popover motion-popover absolute right-0 mt-2.5 w-64 rounded-2xl p-2 z-50 ${
                  roleVisible ? "is-open" : "is-closed pointer-events-none"
                }`}
              >
                <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-[#8C6D23] dark:text-[#E6C567]/75 uppercase">
                  สลับบัญชี Demo (X-Demo-User)
                </div>
                <div className="max-h-72 space-y-0.5 overflow-y-auto">
                  {DEMO_PERSONAS.map((p) => {
                    const active = p.email === currentPersona.email;
                    return (
                      <button
                        key={p.email}
                        type="button"
                        onClick={() => {
                          onSelectPersona(p);
                          setRoleMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? "bg-[#0D2545] text-white dark:bg-[#D4AF37]/18 dark:text-[#F5DF99]"
                            : "text-slate-700 hover:bg-[#0D2545]/[0.05] dark:text-slate-200 dark:hover:bg-white/10"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${p.accent} text-[10.5px] font-bold text-white`}
                        >
                          {p.shortCode}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12.5px] font-semibold">
                            {p.label}
                          </div>
                          <div
                            className={`truncate text-[10.5px] ${
                              active ? "text-[#F0D588]/85" : "text-slate-400"
                            }`}
                          >
                            {p.roleLabel}
                          </div>
                        </div>
                        {active && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 5. Supalai Deep Navy Pill CTA (Champagne Gold in Night Mode!) */}
          <button
            type="button"
            onClick={onOpenImportModal}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#0D2545] px-4.5 text-[13px] font-medium text-white shadow-xs ring-1 ring-[#D4AF37]/30 transition hover:bg-[#143561] active:scale-[0.98] dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:text-[#08182E] dark:font-semibold dark:hover:brightness-105"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
            <span>รับพนักงาน</span>
          </button>
        </div>
      </div>
    </header>
  );
}
