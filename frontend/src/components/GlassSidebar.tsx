"use client";

import React, { useState } from "react";
import {
  Box,
  ButtonBase,
  Collapse,
  Divider,
  IconButton,
  Popover,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  BarChart3,
  Users,
  CheckSquare,
  Bell,
  Smartphone,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronsUpDown,
  Search,
  Moon,
  Sun,
  Plus,
  ArrowUpRight,
  Check,
  Home,
  CalendarDays,
  MapPin,
  FileText,
  Gift,
} from "lucide-react";
import type { PortalTabId } from "./PortalAiBuddy";
import { readinessText } from "@/lib/taskAccess";
import {
  DEMO_PERSONAS,
  buildNewHirePersonas,
  type DemoPersona,
  type NewHireSummary,
} from "@/lib/types";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

export type ActiveTab =
  | "overview"
  | "new-hires"
  | "tasks"
  | "notifications"
  | "portal";

const PERSONA_GRADIENTS: Record<string, string> = {
  HR: "linear-gradient(135deg, #E6C567, #B8892B)",
  IT: "linear-gradient(135deg, #38BDF8, #4F46E5)",
  IL: "linear-gradient(135deg, #22D3EE, #2563EB)",
  GA: "linear-gradient(135deg, #FB923C, #E11D48)",
  MG: "linear-gradient(135deg, #A78BFA, #7C3AED)",
  MS: "linear-gradient(135deg, #A78BFA, #7C3AED)",
  MK: "linear-gradient(135deg, #A78BFA, #7C3AED)",
  BD: "linear-gradient(135deg, #FBBF24, #F97316)",
  TR: "linear-gradient(135deg, #2DD4BF, #0891B2)",
  PR: "linear-gradient(135deg, #F472B6, #C026D3)",
  SF: "linear-gradient(135deg, #A3E635, #059669)",
};

interface GlassSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  newHireTab?: PortalTabId;
  onSelectNewHireTab?: (tab: PortalTabId) => void;
  expanded: boolean;
  onToggleExpand: () => void;
  darkMode: boolean;
  onToggleDarkMode: (e?: React.MouseEvent<HTMLElement>) => void;
  currentPersona: DemoPersona;
  onSelectPersona: (persona: DemoPersona) => void;
  newHires: NewHireSummary[];
  onSelectHire: (hireId: string) => void;
  /** จำนวนพนักงานที่รอ HR จัดการ */
  hrWaitingCount: number;
  openTaskCount: number;
  notifCount: number;
  avgReadiness: number;
  onOpenSearch: () => void;
  onOpenImportModal: () => void;
}

/**
 * Supalai Prestige Smoked Brown Glass Sidebar (Pure MUI 7)
 * Focused purely on C2C Onboarding workflows: navigation, quick team switch,
 * active hire quick-peek, theme toggle, and account switcher.
 */
export const GlassSidebar = React.memo(function GlassSidebar({
  activeTab,
  onSelectTab,
  newHireTab = "home",
  onSelectNewHireTab,
  expanded,
  onToggleExpand,
  darkMode,
  onToggleDarkMode,
  currentPersona,
  onSelectPersona,
  newHires,
  onSelectHire,
  hrWaitingCount,
  openTaskCount,
  notifCount,
  avgReadiness,
  onOpenSearch,
  onOpenImportModal,
}: GlassSidebarProps) {
  const [rolesFolded, setRolesFolded] = useState(false);
  const [drilldownOpen, setDrilldownOpen] = useState(false);
  const [roleAnchor, setRoleAnchor] = useState<HTMLElement | null>(null);

  const isNewHireUser = Boolean(currentPersona.isNewHire);
  const newHirePersonas = buildNewHirePersonas(newHires);
  const activeNavKey = isNewHireUser ? newHireTab : activeTab;

  const {
    containerRef: menuContainerRef,
    indicatorRef: menuIndicatorRef,
    accentRef: menuAccentRef,
    setItemRef: setMenuItemRef,
  } = useLiquidIndicator<string>(activeNavKey, {
    axis: "y",
    leadStiffness: 330,
    leadDamping: 29,
    trailStiffness: 115,
    trailDamping: 18,
    squashFactor: expanded ? 0.035 : 0.28,
    rebindKey: `${expanded}-${drilldownOpen}-${isNewHireUser}`,
  });

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ size?: number }>;
    badge?: string;
    badgeTone?: "gold" | "count";
  }> = isNewHireUser
    ? [
        { id: "home", label: "หน้าหลัก", icon: Home },
        { id: "calendar", label: "ปฏิทินของฉัน", icon: CalendarDays },
        { id: "day1", label: "คู่มือวันแรก", icon: MapPin },
        { id: "docs", label: "ส่งเอกสาร", icon: FileText },
        { id: "benefits", label: "สวัสดิการ", icon: Gift },
      ]
    : [
        { id: "overview", label: "ภาพรวม", icon: BarChart3 },
        {
          id: "new-hires",
          label: "พนักงานใหม่",
          icon: Users,
          badge: hrWaitingCount > 0 ? `รอ HR ${hrWaitingCount}` : undefined,
          badgeTone: "gold",
        },
        {
          id: "tasks",
          label: "งานของฉัน",
          icon: CheckSquare,
          badge: openTaskCount > 0 ? String(openTaskCount) : undefined,
          badgeTone: "count",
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
          icon: Smartphone,
        },
      ];

  const quickAccessItems = [
    {
      id: "role-hr",
      persona: DEMO_PERSONAS[0],
      title: "ทีม HR Admin",
      subtitle: `${newHires.length} คนในระบบ`,
      gradient: "linear-gradient(135deg, #E6C567, #C89B3C 55%, #9A7120)",
      isSpotlight: false,
    },
    {
      id: "role-it",
      persona: DEMO_PERSONAS[1],
      title: "ทีม IT & อุปกรณ์",
      subtitle: "สลับเป็นบัญชีพี่เอ็ม",
      gradient: "linear-gradient(135deg, #B07B3B, #A97638 55%, #674822)",
      isSpotlight: false,
    },
    {
      id: "hire-spotlight",
      persona: null,
      title: "ติดตามพนักงานใหม่",
      subtitle: `กำลังดูแล · ${newHires.length} คน`,
      gradient: "linear-gradient(135deg, #B07B3B, #875F2D 55%, #B88D31)",
      isSpotlight: true,
    },
  ];

  return (
    <Box
      component="aside"
      aria-label="Supalai Onboarding Sidebar"
      className="wavely-glass"
      sx={{
        position: "fixed",
        left: 16,
        top: 16,
        bottom: 16,
        zIndex: 40,
        display: { xs: "none", md: "flex" },
        flexDirection: "column",
        width: expanded ? 280 : 64,
        borderRadius: expanded ? "28px" : "32px",
        px: expanded ? 2 : 1,
        py: 2,
        alignItems: expanded ? "stretch" : "center",
        transition:
          "width 200ms cubic-bezier(0.2,0.9,0.3,1), border-radius 200ms cubic-bezier(0.2,0.9,0.3,1), padding 200ms cubic-bezier(0.2,0.9,0.3,1)",
      }}
    >
      {/* Internal Subtle Champagne Gold + Royal Sapphire Sheen */}
      <Box
        aria-hidden
        sx={{
          pointerEvents: "none",
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          borderRadius: "inherit",
          background:
            "radial-gradient(circle 145px at 50% 42%, rgba(212, 175, 55, 0.2) 0%, rgba(212, 175, 55, 0.05) 52%, transparent 78%), radial-gradient(circle 130px at 12% 80%, rgba(176, 123, 59, 0.26) 0%, transparent 74%)",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            left: 16,
            right: 16,
            top: 0,
            height: "1px",
            background:
              "linear-gradient(90deg, transparent, rgba(240,213,136,0.65), transparent)",
          }}
        />
      </Box>

      {/* Floating White Circular Expand/Collapse Toggle Button */}
      <Tooltip title={expanded ? "ย่อแถบด้านข้าง" : "ขยายแถบด้านข้าง"} placement="right">
        <IconButton
          onClick={onToggleExpand}
          aria-label={expanded ? "ย่อแถบด้านข้าง" : "ขยายแถบด้านข้าง"}
          sx={{
            position: "absolute",
            right: -14,
            top: 22,
            zIndex: 50,
            width: 28,
            height: 28,
            bgcolor: "#FFFFFF",
            color: "#604320",
            boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
            transition: "all 240ms ease",
            "&:hover": { bgcolor: "#FFFFFF", transform: "scale(1.1)" },
          }}
        >
          {expanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </IconButton>
      </Tooltip>

      {/* Brand Row (Supalai Prestige Gold Monogram) */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent={expanded ? "flex-start" : "center"}
        spacing={1.25}
        sx={{ position: "relative", zIndex: 10, px: expanded ? 0.25 : 0 }}
      >
        <ButtonBase
          onClick={() => {
            setDrilldownOpen(false);
            if (isNewHireUser) {
              onSelectNewHireTab?.("home");
            } else {
              onSelectTab("overview");
            }
          }}
          sx={{
            width: 38,
            height: 38,
            flexShrink: 0,
            borderRadius: "50%",
            background:
              "linear-gradient(135deg, #F0D588 0%, #D4AF37 52%, #A97E22 100%)",
            boxShadow: "0 6px 22px -4px rgba(212, 175, 55, 0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 13,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            color: "#362612",
            transition: "transform 180ms ease",
            "&:hover": { transform: "scale(1.06)" },
          }}
        >
          SP
        </ButtonBase>

        {expanded && (
          <Box className="animate-wavely-in" sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{ fontSize: 15.5, fontWeight: 700, lineHeight: 1.2, color: "#FFFFFF" }}
            >
              Supalai C2C
            </Typography>
            <Typography
              noWrap
              sx={{ fontSize: 11, color: "#FFF0C8" }}
            >
              Onboarding 119 วัน
            </Typography>
          </Box>
        )}
      </Stack>

      {/* Main Scrollable Content: MENU vs QUICK HIRE LIST */}
      {expanded && drilldownOpen ? (
        <Box
          className="animate-wavely-in"
          sx={{ position: "relative", zIndex: 10, mt: 2, flex: 1, overflowY: "auto" }}
        >
          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
            <IconButton
              size="small"
              onClick={() => setDrilldownOpen(false)}
              aria-label="กลับเมนูหลัก"
              sx={{
                width: 28,
                height: 28,
                bgcolor: "rgba(255,255,255,0.12)",
                color: "#FFF",
                "&:hover": { bgcolor: "rgba(255,255,255,0.22)" },
              }}
            >
              <ChevronLeft size={16} />
            </IconButton>
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 14, fontWeight: 700, color: "#FFF" }}>
                ติดตามพนักงานใหม่
              </Typography>
              <Typography noWrap sx={{ fontSize: 11, color: "rgba(255,255,255,0.86)" }}>
                กำลังดูแลทั้งหมด {newHires.length} คน
              </Typography>
            </Box>
          </Stack>

          {/* Supalai Prestige Summary Banner */}
          <Box
            sx={{
              position: "relative",
              overflow: "hidden",
              borderRadius: "18px",
              p: 2,
              border: "1px solid rgba(240, 213, 136, 0.28)",
              background:
                "linear-gradient(135deg, #B07B3B 0%, #674822 55%, rgba(140, 105, 33, 0.88) 100%)",
              boxShadow: "0 12px 28px -8px rgba(0,0,0,0.45)",
            }}
          >
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.1em",
                color: "#FFF0C8",
              }}
            >
              ความพร้อมวันแรกเฉลี่ย
            </Typography>
            <Typography
              className="tabular-nums"
              sx={{ mt: 0.25, fontSize: 28, fontWeight: 700, lineHeight: 1.1, color: "#FFF" }}
            >
              {avgReadiness}%
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ mt: 1.25 }}
            >
              <Typography sx={{ fontSize: 11, color: "rgba(255,255,255,0.93)" }}>
                อัปเดตสดจากระบบ
              </Typography>
              <ButtonBase
                onClick={() => {
                  setDrilldownOpen(false);
                  onSelectTab("new-hires");
                }}
                sx={{
                  px: 1.25,
                  py: 0.5,
                  borderRadius: 9999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: "linear-gradient(135deg, #F0D588, #C89B3C)",
                  color: "#362612",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.5,
                  "&:hover": { opacity: 0.92 },
                }}
              >
                <span>ดูทั้งหมด</span>
                <ArrowUpRight size={13} />
              </ButtonBase>
            </Stack>
          </Box>

          {/* Active Employee List */}
          <Stack spacing={0.5} sx={{ mt: 1.5 }}>
            {newHires.length === 0 ? (
              <Typography
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: "rgba(255,255,255,0.06)",
                  textAlign: "center",
                  fontSize: 12,
                  color: "rgba(255,255,255,0.86)",
                }}
              >
                ยังไม่มีพนักงานใหม่
              </Typography>
            ) : (
              newHires.map((h, idx) => {
                const grads = [
                  "linear-gradient(135deg, #E6C567, #B8892B)",
                  "linear-gradient(135deg, #38BDF8, #1D4ED8)",
                  "linear-gradient(135deg, #A78BFA, #6D28D9)",
                ];
                return (
                  <ButtonBase
                    key={h.id}
                    onClick={() => onSelectHire(h.id)}
                    sx={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      px: 1,
                      py: 1,
                      borderRadius: "12px",
                      textAlign: "left",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.12)" },
                    }}
                  >
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        flexShrink: 0,
                        borderRadius: "9px",
                        background: grads[idx % grads.length],
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#FFF",
                      }}
                    >
                      {h.name.slice(0, 2)}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: "#FFF" }}>
                        {h.name}
                      </Typography>
                      <Typography noWrap sx={{ fontSize: 10.5, color: "rgba(255,255,255,0.86)" }}>
                        {h.position || h.orgUnit || "พนักงานใหม่"}
                      </Typography>
                    </Box>
                    <Typography
                      className="tabular-nums"
                      sx={{ fontSize: 11, fontWeight: 600, color: "#FFF0C8" }}
                    >
                      {readinessText(h)}
                    </Typography>
                  </ButtonBase>
                );
              })
            )}
          </Stack>
        </Box>
      ) : (
        <>
          {/* Search Trigger (Staff Only) */}
          {!isNewHireUser && (
            <Box sx={{ position: "relative", zIndex: 10, mt: 2, width: "100%" }}>
              <Tooltip title={expanded ? "" : "ค้นหา (⌘K)"} placement="right">
                <ButtonBase
                  onClick={onOpenSearch}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: expanded ? "flex-start" : "center",
                    width: expanded ? "100%" : 40,
                    height: 40,
                    mx: expanded ? 0 : "auto",
                    px: expanded ? 1.5 : 0,
                    gap: 1.25,
                    borderRadius: expanded ? "14px" : "50%",
                    border: "1px solid rgba(255,255,255,0.12)",
                    bgcolor: "rgba(255,255,255,0.09)",
                    color: "rgba(255,255,255,0.8)",
                    fontSize: 13,
                    fontFamily: "inherit",
                    "&:hover": { bgcolor: "rgba(255,255,255,0.16)" },
                  }}
                >
                  <Search size={16} />
                  {expanded && (
                    <>
                      <Box component="span" sx={{ flex: 1, textAlign: "left", color: "rgba(255,255,255,0.86)" }}>
                        ค้นหา...
                      </Box>
                      <Box
                        component="kbd"
                        sx={{
                          px: 0.75,
                          py: 0.25,
                          borderRadius: "6px",
                          fontSize: 10.5,
                          fontWeight: 600,
                          fontFamily: "inherit",
                          bgcolor: "rgba(255,255,255,0.12)",
                          color: "rgba(255,255,255,0.93)",
                        }}
                      >
                        ⌘K
                      </Box>
                    </>
                  )}
                </ButtonBase>
              </Tooltip>
            </Box>
          )}

          {!expanded && (
            <Divider
              sx={{
                position: "relative",
                zIndex: 10,
                my: 1.25,
                width: 24,
                borderColor: "rgba(255,255,255,0.15)",
              }}
            />
          )}

          {/* MENU & QUICK ACCESS */}
          <Box
            sx={{
              position: "relative",
              zIndex: 10,
              mt: 1.5,
              flex: 1,
              width: "100%",
              overflowY: expanded ? "auto" : "visible",
              overflowX: "hidden",
            }}
          >
            {expanded && (
              <Typography
                sx={{
                  mb: 0.75,
                  px: 1.25,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: "rgba(255,255,255,0.86)",
                }}
              >
                เมนูหลัก
              </Typography>
            )}

            <Box
              component="nav"
              ref={menuContainerRef}
              sx={{ position: "relative", display: "flex", flexDirection: "column", gap: "4px" }}
            >
              {/* Liquid Vertical Gold-Kissed Frosted Glass Pill */}
              <Box
                ref={menuIndicatorRef}
                aria-hidden
                sx={{
                  opacity: 0,
                  pointerEvents: "none",
                  position: "absolute",
                  top: 0,
                  zIndex: 0,
                  left: expanded ? 0 : "50%",
                  right: expanded ? 0 : "auto",
                  ml: expanded ? 0 : "-20px",
                  width: expanded ? "auto" : 40,
                  borderRadius: "12px",
                  border: "1px solid rgba(240, 213, 136, 0.26)",
                  background:
                    "linear-gradient(90deg, rgba(212, 175, 55, 0.24) 0%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0.05) 100%)",
                  boxShadow: "0 6px 18px -6px rgba(0,0,0,0.38)",
                  willChange: "transform, height",
                }}
              />
              {/* Liquid Vertical Glowing Champagne Gold Droplet Bar */}
              <Box
                ref={menuAccentRef}
                aria-hidden
                sx={{
                  opacity: 0,
                  pointerEvents: "none",
                  position: "absolute",
                  top: 0,
                  left: expanded ? 6 : 2,
                  zIndex: 2,
                  width: 3.5,
                  borderRadius: 99,
                  background: "linear-gradient(180deg, #F5DF99, #C89B3C)",
                  boxShadow:
                    "0 0 14px rgba(212,175,55,0.9), 0 0 6px rgba(240,213,136,0.7)",
                  willChange: "transform, height",
                }}
              />

              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavKey === item.id;
                return (
                  <Tooltip
                    key={item.id}
                    title={
                      expanded
                        ? ""
                        : item.badge
                        ? `${item.label} (${item.badge})`
                        : item.label
                    }
                    placement="right"
                  >
                    <ButtonBase
                      ref={setMenuItemRef(item.id)}
                      onClick={() => {
                        if (isNewHireUser) {
                          onSelectNewHireTab?.(item.id as PortalTabId);
                        } else {
                          onSelectTab(item.id as ActiveTab);
                        }
                      }}
                      disableRipple
                      sx={{
                        position: "relative",
                        zIndex: 1,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: expanded ? "flex-start" : "center",
                        width: expanded ? "100%" : 40,
                        height: 40,
                        mx: expanded ? 0 : "auto",
                        pl: expanded ? 2.5 : 0,
                        pr: expanded ? 1.5 : 0,
                        gap: 1.5,
                        borderRadius: "12px",
                        fontSize: 13.5,
                        fontWeight: active ? 600 : 400,
                        fontFamily: "inherit",
                        color: active ? "#FFFFFF" : "rgba(255,255,255,0.93)",
                        transition: "color 200ms ease, background-color 180ms ease",
                        "&:hover": {
                          bgcolor: active ? "transparent" : "rgba(255,255,255,0.06)",
                          color: "#FFFFFF",
                        },
                      }}
                    >
                      <Icon size={17} />
                      {expanded && (
                        <>
                          <Box
                            component="span"
                            sx={{
                              flex: 1,
                              textAlign: "left",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.label}
                          </Box>
                          {item.badgeTone === "gold" && item.badge && (
                            <Box
                              component="span"
                              sx={{
                                px: 0.75,
                                py: 0.25,
                                borderRadius: "6px",
                                fontSize: 10,
                                fontWeight: 700,
                                background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                                color: "#362612",
                              }}
                            >
                              {item.badge}
                            </Box>
                          )}
                          {item.badgeTone === "count" && item.badge && (
                            <Box
                              component="span"
                              className="tabular-nums"
                              sx={{
                                px: 0.75,
                                py: 0.25,
                                borderRadius: "6px",
                                fontSize: 10.5,
                                fontWeight: 600,
                                bgcolor: "rgba(255,255,255,0.12)",
                                color: "rgba(255,255,255,0.82)",
                              }}
                            >
                              {item.badge}
                            </Box>
                          )}
                        </>
                      )}
                    </ButtonBase>
                  </Tooltip>
                );
              })}
            </Box>

            {!isNewHireUser && (
              <>
                <Divider
                  sx={{
                    my: 1.5,
                    mx: expanded ? 0 : "auto",
                    width: expanded ? "100%" : 24,
                    borderColor: "rgba(255,255,255,0.12)",
                  }}
                />

                {/* Quick Team Switch Header */}
                {expanded && (
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ mb: 0.75, px: 1 }}
                  >
                    <Typography
                      sx={{
                        fontSize: 10,
                        fontWeight: 600,
                        letterSpacing: "0.1em",
                        color: "rgba(255,255,255,0.86)",
                      }}
                    >
                      สลับทีมด่วน
                    </Typography>
                    <Stack direction="row" spacing={0.25}>
                      {currentPersona.isHr && (
                        <Tooltip title="รับพนักงานใหม่">
                          <IconButton
                            size="small"
                            onClick={onOpenImportModal}
                            sx={{ width: 22, height: 22, color: "rgba(255,255,255,0.86)", "&:hover": { color: "#FFF" } }}
                          >
                            <Plus size={14} />
                          </IconButton>
                        </Tooltip>
                      )}
                      <IconButton
                        size="small"
                        onClick={() => setRolesFolded((v) => !v)}
                        aria-label="พับ/กางรายการทีม"
                        sx={{
                          width: 22,
                          height: 22,
                          color: "rgba(255,255,255,0.86)",
                          transform: rolesFolded ? "rotate(-90deg)" : "none",
                          transition: "transform 250ms ease",
                          "&:hover": { color: "#FFF" },
                        }}
                      >
                        <ChevronDown size={14} />
                      </IconButton>
                    </Stack>
                  </Stack>
                )}

                <Collapse in={!expanded || !rolesFolded}>
                  <Stack spacing={0.75}>
                    {quickAccessItems.map((item) => {
                      const isSelected =
                        item.persona && currentPersona.email === item.persona.email;
                      return (
                        <Tooltip
                          key={item.id}
                          title={expanded ? "" : `${item.title} · ${item.subtitle}`}
                          placement="right"
                        >
                          <ButtonBase
                            onClick={() => {
                              if (item.isSpotlight) {
                                if (!expanded) onToggleExpand();
                                setDrilldownOpen(true);
                              } else if (item.persona) {
                                onSelectPersona(item.persona);
                              }
                            }}
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: expanded ? "flex-start" : "center",
                              width: expanded ? "100%" : 38,
                              height: expanded ? "auto" : 38,
                              mx: expanded ? 0 : "auto",
                              px: expanded ? 1 : 0,
                              py: expanded ? 0.75 : 0,
                              gap: 1.25,
                              borderRadius: "12px",
                              textAlign: "left",
                              bgcolor: isSelected ? "rgba(255,255,255,0.12)" : "transparent",
                              "&:hover": { bgcolor: "rgba(255,255,255,0.09)" },
                            }}
                          >
                            <Box
                              sx={{
                                width: 32,
                                height: 32,
                                flexShrink: 0,
                                borderRadius: "10px",
                                background: item.gradient,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 11,
                                fontWeight: 700,
                                color: "#FFF",
                                boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                              }}
                            >
                              {item.isSpotlight ? (
                                <Users size={16} />
                              ) : item.persona?.shortCode === "IT" ? (
                                <CheckSquare size={16} />
                              ) : (
                                item.persona?.shortCode
                              )}
                            </Box>

                            {expanded && (
                              <>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                  <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: "#FFF" }}>
                                    {item.title}
                                  </Typography>
                                  <Typography
                                    noWrap
                                    sx={{
                                      fontSize: 10.5,
                                      color:
                                        isSelected || item.isSpotlight
                                          ? "#F0D588"
                                          : "rgba(255,255,255,0.55)",
                                    }}
                                  >
                                    {item.subtitle}
                                  </Typography>
                                </Box>
                                {isSelected && (
                                  <Box
                                    sx={{
                                      width: 7,
                                      height: 7,
                                      borderRadius: "50%",
                                      bgcolor: "#E6C567",
                                      boxShadow: "0 0 8px rgba(212,175,55,0.85)",
                                    }}
                                  />
                                )}
                                {item.isSpotlight && (
                                  <ChevronRight size={15} color="#FFF0C8" />
                                )}
                              </>
                            )}
                          </ButtonBase>
                        </Tooltip>
                      );
                    })}
                  </Stack>
                </Collapse>
              </>
            )}
          </Box>
        </>
      )}

      {/* Bottom: Night Mode Switch + Active Account Switcher */}
      <Stack
        spacing={1}
        sx={{
          position: "relative",
          zIndex: 10,
          mt: 1,
          pt: 1.25,
          width: "100%",
          borderTop: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <Tooltip title={expanded ? "" : darkMode ? "สลับเป็นโหมดสว่าง" : "สลับเป็น Night mode"} placement="right">
          <ButtonBase
            onClick={(e) => onToggleDarkMode(e)}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: expanded ? "space-between" : "center",
              width: expanded ? "100%" : 38,
              height: 38,
              mx: expanded ? 0 : "auto",
              px: expanded ? 1.25 : 0,
              borderRadius: "14px",
              "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ color: "rgba(255,255,255,0.9)" }}>
              {darkMode ? <Moon size={16} /> : <Sun size={16} />}
              {expanded && (
                <Typography sx={{ fontSize: 13, fontWeight: 500 }}>
                  Night mode
                </Typography>
              )}
            </Stack>
            {expanded && (
              <Switch
                checked={darkMode}
                size="small"
                tabIndex={-1}
                sx={{
                  pointerEvents: "none",
                  "& .MuiSwitch-switchBase.Mui-checked": {
                    color: "#FFFFFF",
                  },
                  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                    backgroundColor: "#D4AF37",
                    opacity: 1,
                  },
                  "& .MuiSwitch-track": {
                    backgroundColor: "rgba(255,255,255,0.28)",
                    opacity: 1,
                  },
                }}
              />
            )}
          </ButtonBase>
        </Tooltip>

        {/* Active Account Switcher Card */}
        <Tooltip
          title={
            expanded
              ? ""
              : `${currentPersona.label} · ${currentPersona.roleLabel} (คลิกเปลี่ยนบทบาท)`
          }
          placement="right"
        >
          <ButtonBase
            onClick={(e) => setRoleAnchor(e.currentTarget)}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: expanded ? "space-between" : "center",
              width: expanded ? "100%" : 38,
              height: expanded ? "auto" : 38,
              mx: expanded ? 0 : "auto",
              p: expanded ? 1 : 0,
              gap: 1.25,
              borderRadius: expanded ? "14px" : "50%",
              textAlign: "left",
              bgcolor: expanded ? "rgba(255,255,255,0.06)" : "transparent",
              border: expanded ? "1px solid rgba(255,255,255,0.1)" : "none",
              "&:hover": {
                bgcolor: expanded
                  ? "rgba(255,255,255,0.11)"
                  : "rgba(255,255,255,0.1)",
              },
            }}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                flexShrink: 0,
                borderRadius: "50%",
                background:
                  PERSONA_GRADIENTS[currentPersona.shortCode] ??
                  "linear-gradient(135deg, #E6C567, #B8892B)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11.5,
                fontWeight: 700,
                color: currentPersona.shortCode === "HR" ? "#362612" : "#FFFFFF",
                boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
              }}
            >
              {currentPersona.shortCode}
            </Box>

            {expanded && (
              <>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: "#FFF" }}>
                    {currentPersona.label}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 10.5, color: "#FFF0C8" }}>
                    {currentPersona.roleLabel}
                  </Typography>
                </Box>
                <ChevronsUpDown size={14} color="rgba(255,255,255,0.86)" />
              </>
            )}
          </ButtonBase>
        </Tooltip>

        {/* Quick Role Switcher Popover (New Hires + Staff) */}
        <Popover
          open={Boolean(roleAnchor)}
          anchorEl={roleAnchor}
          onClose={() => setRoleAnchor(null)}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          transformOrigin={{ vertical: "bottom", horizontal: "left" }}
          slotProps={{
            paper: {
              sx: {
                ml: 1.25,
                width: 280,
                maxHeight: 520,
                overflowY: "auto",
                borderRadius: "20px",
                p: 1,
                bgcolor: "#3B2914",
                ":root:not(.dark) &": { bgcolor: "#7E5620" },
                backgroundImage: "none",
                backdropFilter: "none",
                WebkitBackdropFilter: "none",
                color: "#FFFFFF",
                border: "1px solid rgba(212, 175, 55, 0.32)",
                boxShadow: "0 24px 56px -12px rgba(0, 0, 0, 0.72)",
              },
            },
          }}
        >
          {/* Section 1: New Hire Accounts */}
          <Typography
            sx={{
              px: 1.25,
              py: 0.75,
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#F0D588",
            }}
          >
            พนักงานใหม่ (พอร์ทัลน้องใหม่)
          </Typography>
          <Stack spacing={0.25} sx={{ mb: 1 }}>
            {newHirePersonas.map((p) => {
              const selected = p.email === currentPersona.email;
              return (
                <ButtonBase
                  key={p.email}
                  onClick={() => {
                    onSelectPersona(p);
                    setRoleAnchor(null);
                  }}
                  sx={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    px: 1,
                    py: 0.85,
                    borderRadius: "12px",
                    textAlign: "left",
                    bgcolor: selected ? "rgba(212, 175, 55, 0.2)" : "transparent",
                    "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
                  }}
                >
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      flexShrink: 0,
                      borderRadius: "50%",
                      background:
                        "linear-gradient(135deg, #A97638 0%, #604320 55%, #D4AF37 100%)",
                      border: "1px solid rgba(240, 213, 136, 0.55)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 10,
                      fontWeight: 700,
                      color: "#F5DF99",
                    }}
                  >
                    {p.shortCode}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: "#FFF" }}>
                      {p.label}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: 10.5, color: "rgba(240, 213, 136, 0.78)" }}>
                      {p.roleLabel}
                    </Typography>
                  </Box>
                  {selected && <Check size={14} color="#F0D588" />}
                </ButtonBase>
              );
            })}
          </Stack>

          <Divider sx={{ my: 0.75, borderColor: "rgba(255,255,255,0.12)" }} />

          {/* Section 2: Internal Staff Accounts */}
          <Typography
            sx={{
              px: 1.25,
              py: 0.75,
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "rgba(255,255,255,0.62)",
            }}
          >
            เจ้าหน้าที่ / หัวหน้า / พี่เลี้ยง (หลังบ้าน)
          </Typography>
          <Stack spacing={0.25}>
            {DEMO_PERSONAS.map((p) => {
              const selected = p.email === currentPersona.email;
              return (
                <ButtonBase
                  key={p.email}
                  onClick={() => {
                    onSelectPersona(p);
                    setRoleAnchor(null);
                  }}
                  sx={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    px: 1,
                    py: 0.85,
                    borderRadius: "12px",
                    textAlign: "left",
                    bgcolor: selected ? "rgba(212, 175, 55, 0.16)" : "transparent",
                    "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
                  }}
                >
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      flexShrink: 0,
                      borderRadius: "50%",
                      background:
                        PERSONA_GRADIENTS[p.shortCode] ??
                        "linear-gradient(135deg, #E6C567, #B8892B)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 10,
                      fontWeight: 700,
                      color: p.shortCode === "HR" ? "#362612" : "#FFFFFF",
                    }}
                  >
                    {p.shortCode}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: "#FFF" }}>
                      {p.label}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: 10.5, color: "rgba(255,255,255,0.6)" }}>
                      {p.roleLabel}
                    </Typography>
                  </Box>
                  {selected && <Check size={14} color="#F0D588" />}
                </ButtonBase>
              );
            })}
          </Stack>
        </Popover>
      </Stack>
    </Box>
  );
});
