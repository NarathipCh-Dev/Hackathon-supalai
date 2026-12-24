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
  const roleRef = useRef<HTMLDivElement>(null);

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
        {/* Left: Talmo Black Circle Emblem + Brand (compact when Wavely sidebar is expanded) */}
        <button
          type="button"
          onClick={() => onSelectTab("overview")}
          className="flex shrink-0 items-center gap-2.5 text-left group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-white shadow-xs transition-transform duration-200 group-hover:scale-105 dark:bg-white dark:text-[#111111]">
            <span className="text-[13px] font-extrabold tracking-tighter">
              C2
            </span>
          </div>
          {!sidebarExpanded && (
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-[-0.02em] text-[#111111] dark:text-white">
                Supalai
              </div>
              <div className="text-[11px] font-medium text-[#787872] dark:text-neutral-400">
                C2C Onboarding
              </div>
            </div>
          )}
        </button>

        {/* Center: Talmo Pure White Floating Pill Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-full border border-black/[0.045] bg-white/95 p-1.5 shadow-[0_2px_14px_-4px_rgba(0,0,0,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-[#16181D]/90 lg:order-2 lg:w-auto"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition-all duration-200 ${
                  active
                    ? "bg-[#111111] text-white shadow-xs dark:bg-white dark:text-[#111111]"
                    : "text-[#585852] hover:bg-black/[0.04] hover:text-[#111111] dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
                }`}
              >
                <Icon className="h-[15px] w-[15px] stroke-[1.8]" />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums ${
                      active
                        ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#111111]"
                        : "bg-black/[0.06] text-[#585852] dark:bg-white/10 dark:text-neutral-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Exact Talmo 5-Control Cluster */}
        <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
          {/* 1. Search Pill with ⌘K */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-10 items-center gap-2 rounded-full border border-black/[0.045] bg-white/95 px-3 text-[13px] text-[#787872] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] transition hover:border-black/12 hover:text-[#111111] dark:border-white/10 dark:bg-[#16181D]/90 dark:text-neutral-400 dark:hover:text-white"
          >
            <Search className="h-3.5 w-3.5" />
            {!sidebarExpanded && (
              <span className="hidden xl:inline pr-1">Search...</span>
            )}
            <kbd className="hidden sm:inline rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-[#787872] dark:bg-white/10 dark:text-neutral-300">
              ⌘K
            </kbd>
          </button>

          {/* 2. Circular Moon/Sun Button (Triggers Talmo 00:04 Circular Radial Wipe!) */}
          <button
            type="button"
            onClick={(e) => onToggleDarkMode(e)}
            title={darkMode ? "สลับเป็นโหมดสว่าง" : "สลับเป็น Night mode"}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.045] bg-white/95 text-[#2C2C2A] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] transition hover:scale-105 hover:bg-white active:scale-95 dark:border-white/10 dark:bg-[#16181D]/90 dark:text-white dark:hover:bg-white/15"
          >
            {darkMode ? (
              <Sun className="h-[17px] w-[17px]" />
            ) : (
              <Moon className="h-[17px] w-[17px]" />
            )}
          </button>

          {/* 3. Circular Bell with Solid Black Count Badge (Talmo exact!) */}
          <button
            type="button"
            onClick={() => onSelectTab("notifications")}
            title="การแจ้งเตือน"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.045] bg-white/95 text-[#2C2C2A] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] transition hover:scale-105 hover:bg-white dark:border-white/10 dark:bg-[#16181D]/90 dark:text-white dark:hover:bg-white/15"
          >
            <Bell className="h-[17px] w-[17px]" />
            {notifCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-bold text-white ring-2 ring-[#EFEFEC] dark:bg-white dark:text-[#111111] dark:ring-[#090A0C]">
                {notifCount > 99 ? "99+" : notifCount}
              </span>
            )}
          </button>

          {/* 4. Solid Black Circular Avatar with Tiny Green Online Dot (Talmo "MH" exact!) */}
          <div className="relative" ref={roleRef}>
            <button
              type="button"
              onClick={() => setRoleMenuOpen((v) => !v)}
              title={`บัญชี Demo: ${currentPersona.label} (${currentPersona.roleLabel})`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#141414] text-[12px] font-semibold tracking-tight text-white shadow-xs transition hover:scale-105 active:scale-95 dark:bg-white dark:text-[#111111]"
            >
              {currentPersona.shortCode}
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#1DB954] ring-2 ring-[#EFEFEC] dark:ring-[#090A0C]" />
            </button>

            {roleMenuOpen && (
              <div className="glass-popover absolute right-0 mt-2.5 w-64 rounded-2xl p-2 z-50">
                <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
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
                            ? "bg-[#111111] text-white dark:bg-white/15"
                            : "text-neutral-700 hover:bg-black/[0.05] dark:text-neutral-200 dark:hover:bg-white/10"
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
                              active ? "text-white/70" : "text-neutral-400"
                            }`}
                          >
                            {p.roleLabel}
                          </div>
                        </div>
                        {active && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#1DB954]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 5. Solid Black Pill "+ New" CTA (Talmo exact!) */}
          <button
            type="button"
            onClick={onOpenImportModal}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#111111] px-4.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-[#262624] active:scale-[0.98] dark:bg-white dark:text-[#111111] dark:hover:bg-neutral-200"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
            <span>รับพนักงาน</span>
          </button>
        </div>
      </div>
    </header>
  );
}
