"use client";

import React, { useMemo } from "react";
import {
  Box,
  ButtonBase,
  Divider,
  IconButton,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Bell,
  Smartphone,
  ChevronRight,
  ChevronLeft,
  Moon,
  Sun,
} from "lucide-react";
import type { DemoPersona } from "@/lib/types";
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
  pendingCount: number;
  openTaskCount: number;
  notifCount: number;
}

/**
 * Single primary navigation sidebar (Supalai Smoked Navy Glass).
 * Role-based menu items strictly reflect each role's permissions.
 * Demo switching lives separately in the top DemoSimulatorBar.
 */
export const GlassSidebar = React.memo(function GlassSidebar({
  activeTab,
  onSelectTab,
  expanded,
  onToggleExpand,
  darkMode,
  onToggleDarkMode,
  currentPersona,
  pendingCount,
  openTaskCount,
  notifCount,
}: GlassSidebarProps) {
  const navItems = useMemo(() => {
    const items: Array<{
      id: ActiveTab;
      label: string;
      icon: React.ComponentType<{ size?: number }>;
      badge?: string;
      badgeTone?: "gold" | "count";
    }> = [];

    if (currentPersona.roleType === "HR") {
      items.push(
        { id: "overview", label: "Command Center", icon: LayoutDashboard },
        {
          id: "new-hires",
          label: "พนักงานใหม่",
          icon: Users,
          badge: pendingCount > 0 ? `${pendingCount} ใหม่` : undefined,
          badgeTone: "gold",
        },
        {
          id: "tasks",
          label: "งานทุกฝ่าย",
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
        }
      );
    } else if (
      currentPersona.roleType === "MANAGER" ||
      currentPersona.roleType === "BUDDY"
    ) {
      items.push(
        {
          id: "new-hires",
          label: "พนักงานที่ดูแล",
          icon: Users,
        },
        {
          id: "tasks",
          label: "งานของฉัน",
          icon: CheckSquare,
          badge: openTaskCount > 0 ? String(openTaskCount) : undefined,
          badgeTone: "count",
        }
      );
    } else {
      items.push({
        id: "tasks",
        label: `งานทีม ${currentPersona.defaultTeam ?? ""}`,
        icon: CheckSquare,
        badge: openTaskCount > 0 ? String(openTaskCount) : undefined,
        badgeTone: "gold",
      });
    }

    return items;
  }, [currentPersona.roleType, currentPersona.defaultTeam, pendingCount, openTaskCount, notifCount]);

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
    squashFactor: expanded ? 0.035 : 0.28,
    rebindKey: `${expanded}-${currentPersona.email}-${navItems.length}`,
  });

  const homeTab: ActiveTab =
    currentPersona.roleType === "HR"
      ? "overview"
      : currentPersona.roleType === "SUPPORT"
      ? "tasks"
      : "new-hires";

  return (
    <Box
      component="aside"
      aria-label="เมนูหลัก C2C Onboarding"
      className="wavely-glass"
      sx={{
        position: "fixed",
        left: 16,
        top: "calc(var(--demo-bar-h, 44px) + 16px)",
        bottom: 16,
        zIndex: 40,
        display: { xs: "none", lg: "flex" },
        flexDirection: "column",
        width: expanded ? 264 : 64,
        borderRadius: expanded ? "28px" : "32px",
        px: expanded ? 2 : 1,
        py: 2,
        alignItems: expanded ? "stretch" : "center",
        transition:
          "width 200ms cubic-bezier(0.2,0.9,0.3,1), border-radius 200ms cubic-bezier(0.2,0.9,0.3,1), padding 200ms cubic-bezier(0.2,0.9,0.3,1)",
      }}
    >
      {/* Subtle Champagne Gold Sheen */}
      <Box
        aria-hidden
        sx={{
          pointerEvents: "none",
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          borderRadius: "inherit",
          background:
            "radial-gradient(circle 145px at 50% 42%, rgba(212, 175, 55, 0.2) 0%, rgba(212, 175, 55, 0.05) 52%, transparent 78%), radial-gradient(circle 130px at 12% 80%, rgba(43, 100, 173, 0.26) 0%, transparent 74%)",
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

      {/* Expand/Collapse Toggle */}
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
            color: "#0D2545",
            boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
            transition: "all 240ms ease",
            "&:hover": { bgcolor: "#FFFFFF", transform: "scale(1.1)" },
          }}
        >
          {expanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </IconButton>
      </Tooltip>

      {/* Brand */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent={expanded ? "flex-start" : "center"}
        spacing={1.25}
        sx={{ position: "relative", zIndex: 10, px: expanded ? 0.25 : 0 }}
      >
        <ButtonBase
          onClick={() => onSelectTab(homeTab)}
          aria-label="กลับหน้าหลัก"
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
            color: "#08182E",
            transition: "transform 180ms ease",
            "&:hover": { transform: "scale(1.06)" },
          }}
        >
          SP
        </ButtonBase>

        {expanded && (
          <Box className="animate-wavely-in" sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2, color: "#FFFFFF" }}>
              Supalai C2C
            </Typography>
            <Typography noWrap sx={{ fontSize: 11, color: "rgba(230, 197, 103, 0.85)" }}>
              Onboarding 119 วัน
            </Typography>
          </Box>
        )}
      </Stack>

      <Divider
        sx={{
          position: "relative",
          zIndex: 10,
          my: 2,
          mx: expanded ? 0 : "auto",
          width: expanded ? "100%" : 24,
          borderColor: "rgba(255,255,255,0.14)",
        }}
      />

      {/* Primary Role-Based Navigation */}
      <Box sx={{ position: "relative", zIndex: 10, flex: 1, width: "100%" }}>
        {expanded && (
          <Typography
            sx={{
              mb: 1,
              px: 1.25,
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.12em",
              color: "rgba(255,255,255,0.45)",
            }}
          >
            เมนูหลัก ({currentPersona.roleType})
          </Typography>
        )}

        <Box
          component="nav"
          aria-label="Primary Navigation"
          ref={menuContainerRef}
          sx={{ position: "relative", display: "flex", flexDirection: "column", gap: "6px" }}
        >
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
              boxShadow: "0 0 14px rgba(212,175,55,0.9), 0 0 6px rgba(240,213,136,0.7)",
              willChange: "transform, height",
            }}
          />

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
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
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  disableRipple
                  sx={{
                    position: "relative",
                    zIndex: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: expanded ? "flex-start" : "center",
                    width: expanded ? "100%" : 40,
                    height: 42,
                    mx: expanded ? 0 : "auto",
                    pl: expanded ? 2.5 : 0,
                    pr: expanded ? 1.5 : 0,
                    gap: 1.5,
                    borderRadius: "12px",
                    fontSize: 13.5,
                    fontWeight: active ? 600 : 400,
                    fontFamily: "inherit",
                    color: active ? "#FFFFFF" : "rgba(255,255,255,0.74)",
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
                            color: "#08182E",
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
      </Box>

      {/* Bottom: Night Mode + Current Signed-In Identity (Read-only; switch via Demo Bar) */}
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
                  "& .MuiSwitch-switchBase.Mui-checked": { color: "#FFFFFF" },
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

        <Tooltip
          title={expanded ? "" : `${currentPersona.label} · ${currentPersona.roleLabel}`}
          placement="right"
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent={expanded ? "flex-start" : "center"}
            spacing={1.25}
            sx={{
              p: expanded ? 1 : 0,
              borderRadius: expanded ? "14px" : "50%",
              bgcolor: expanded ? "rgba(255,255,255,0.06)" : "transparent",
              border: expanded ? "1px solid rgba(255,255,255,0.1)" : "none",
            }}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                flexShrink: 0,
                borderRadius: "50%",
                background: currentPersona.isHr
                  ? "linear-gradient(135deg, #E6C567, #B8892B)"
                  : "linear-gradient(135deg, #38BDF8, #4F46E5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 700,
                color: currentPersona.isHr ? "#08182E" : "#FFFFFF",
              }}
            >
              {currentPersona.shortCode}
            </Box>

            {expanded && (
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: "#FFF" }}>
                  {currentPersona.label}
                </Typography>
                <Typography noWrap sx={{ fontSize: 10.5, color: "rgba(240, 213, 136, 0.85)" }}>
                  {currentPersona.roleLabel}
                </Typography>
              </Box>
            )}
          </Stack>
        </Tooltip>
      </Stack>
    </Box>
  );
});
