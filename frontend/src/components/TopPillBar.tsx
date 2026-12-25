"use client";

import React, { useState } from "react";
import {
  Avatar,
  Badge,
  Box,
  Button,
  ButtonBase,
  IconButton,
  Popover,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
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
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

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
 * Pure MUI 7 Talmo Floating Top Pill Bar in Supalai Prestige (Navy & Gold)
 * featuring 2-spring Liquid Water-Flow Pill + MUI Popover Role Switcher!
 */
export const TopPillBar = React.memo(function TopPillBar({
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
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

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

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
    count?: number;
  }> = [
    { id: "new-hires", label: "พนักงานใหม่", icon: Users },
    { id: "tasks", label: "งานทุกฝ่าย", icon: CheckSquare, count: openTaskCount },
    { id: "notifications", label: "แจ้งเตือน", icon: Bell },
    { id: "portal", label: "พอร์ทัล", icon: Smartphone },
    { id: "overview", label: "Reports", icon: BarChart3 },
  ];

  const surfacePill = {
    bgcolor: isDark ? "rgba(14, 26, 43, 0.96)" : "#FFFFFF",
    border: isDark
      ? "1px solid rgba(212, 175, 55, 0.16)"
      : "1px solid rgba(13, 37, 69, 0.08)",
    boxShadow: isDark
      ? "0 4px 14px -4px rgba(0,0,0,0.42)"
      : "0 2px 12px -4px rgba(13, 37, 69, 0.07)",
  };

  return (
    <Box
      component="header"
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 30,
        width: "100%",
        px: { xs: 2, sm: 3, lg: 4 },
        pt: 2,
        pb: 1.5,
        background: isDark
          ? "linear-gradient(180deg, #060C16 74%, rgba(6, 12, 22, 0.85) 92%, rgba(6, 12, 22, 0) 100%)"
          : "linear-gradient(180deg, #F2F0EB 74%, rgba(242, 240, 235, 0.88) 92%, rgba(242, 240, 235, 0) 100%)",
      }}
    >
      <Box
        sx={{
          mx: "auto",
          maxWidth: 1380,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          flexWrap: { xs: "wrap", lg: "nowrap" },
        }}
      >
        {/* Left: Supalai Prestige Circular Emblem + Brand */}
        <ButtonBase
          onClick={() => onSelectTab("overview")}
          disableRipple
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            borderRadius: 9999,
            textAlign: "left",
            flexShrink: 0,
            "&:hover .brand-circle": { transform: "scale(1.05)" },
          }}
        >
          <Avatar
            className="brand-circle"
            sx={{
              width: 40,
              height: 40,
              fontSize: 13,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              background: isDark
                ? "linear-gradient(135deg, #E6C567, #B8892B)"
                : "#0D2545",
              color: isDark ? "#08182E" : "#F0D588",
              border: "1px solid rgba(212, 175, 55, 0.42)",
              transition: "transform 200ms ease",
            }}
          >
            SP
          </Avatar>
          {!sidebarExpanded && (
            <Box sx={{ lineHeight: 1.15 }}>
              <Typography
                sx={{
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: isDark ? "#FFFFFF" : "#0D2545",
                }}
              >
                Supalai
              </Typography>
              <Typography
                sx={{
                  fontSize: 11,
                  fontWeight: 500,
                  color: isDark ? "rgba(230, 197, 103, 0.8)" : "#8C6D23",
                }}
              >
                C2C Onboarding
              </Typography>
            </Box>
          )}
        </ButtonBase>

        {/* Center: Floating White Pill Navigation with Liquid Water-Flow Pill */}
        <Box
          component="nav"
          aria-label="Primary Navigation"
          sx={{
            display: { xs: "none", md: "flex" },
            alignItems: "center",
            overflowX: "auto",
            borderRadius: 9999,
            p: "6px",
            order: { md: 3, lg: 2 },
            ...surfacePill,
          }}
        >
          <Box
            ref={navContainerRef}
            sx={{ position: "relative", display: "flex", alignItems: "center", gap: 0.5 }}
          >
            {/* Liquid Royal Navy / Champagne Gold Flowing Capsule */}
            <Box
              ref={navIndicatorRef}
              aria-hidden
              sx={{
                opacity: 0,
                pointerEvents: "none",
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                zIndex: 0,
                borderRadius: 9999,
                willChange: "transform, width",
                background: isDark
                  ? "linear-gradient(90deg, #E6C567 0%, #C89B3C 100%)"
                  : "#0D2545",
                boxShadow: isDark
                  ? "0 4px 18px -3px rgba(212, 175, 55, 0.45)"
                  : "0 4px 14px -3px rgba(13, 37, 69, 0.38), inset 0 1px 0 rgba(240, 213, 136, 0.28)",
              }}
            />
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <ButtonBase
                  key={tab.id}
                  ref={setNavItemRef(tab.id)}
                  onClick={() => onSelectTab(tab.id)}
                  disableRipple
                  sx={{
                    position: "relative",
                    zIndex: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexShrink: 0,
                    borderRadius: 9999,
                    px: 1.75,
                    py: 1,
                    fontSize: 13,
                    fontWeight: 500,
                    fontFamily: "inherit",
                    color: active
                      ? isDark
                        ? "#08182E"
                        : "#FFFFFF"
                      : isDark
                      ? "#CBD5E1"
                      : "#526075",
                    transition: "color 220ms ease, transform 150ms ease",
                    "&:hover": {
                      color: active
                        ? isDark
                          ? "#08182E"
                          : "#FFFFFF"
                        : isDark
                        ? "#FFFFFF"
                        : "#0D2545",
                    },
                    "&:active": { transform: "scale(0.97)" },
                  }}
                >
                  <Icon size={15} strokeWidth={1.8} />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <Box
                      component="span"
                      className="tabular-nums"
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        height: 20,
                        minWidth: 20,
                        px: 0.75,
                        borderRadius: 9999,
                        fontSize: 10.5,
                        fontWeight: 600,
                        bgcolor: active
                          ? isDark
                            ? "rgba(8, 24, 46, 0.18)"
                            : "rgba(212, 175, 55, 0.25)"
                          : isDark
                          ? "rgba(255,255,255,0.1)"
                          : "rgba(13, 37, 69, 0.07)",
                        color: active
                          ? isDark
                            ? "#08182E"
                            : "#F5DF99"
                          : isDark
                          ? "#CBD5E1"
                          : "#46566E",
                      }}
                    >
                      {tab.count}
                    </Box>
                  )}
                </ButtonBase>
              );
            })}
          </Box>
        </Box>

        {/* Right: 5-Control Utility Cluster (Search, Moon Wipe, Bell, Role Popover, + New) */}
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{ order: { xs: 2, lg: 3 }, flexShrink: 0 }}
        >
          {/* 1. Search Pill */}
          <ButtonBase
            onClick={onOpenSearch}
            sx={{
              height: 40,
              px: 1.5,
              borderRadius: 9999,
              display: "flex",
              alignItems: "center",
              gap: 1,
              fontSize: 13,
              fontFamily: "inherit",
              color: isDark ? "#94A3B8" : "#667080",
              transition: "border-color 200ms ease, color 200ms ease",
              ...surfacePill,
              "&:hover": {
                borderColor: "rgba(212, 175, 55, 0.45)",
                color: isDark ? "#FFFFFF" : "#0D2545",
              },
            }}
          >
            <Search size={15} />
            {!sidebarExpanded && (
              <Box component="span" sx={{ display: { xs: "none", xl: "inline" }, pr: 0.5 }}>
                Search...
              </Box>
            )}
            <Box
              component="kbd"
              sx={{
                display: { xs: "none", sm: "inline-block" },
                px: 0.75,
                py: 0.25,
                borderRadius: "6px",
                whiteSpace: "nowrap",
                lineHeight: 1.2,
                fontSize: 10.5,
                fontWeight: 600,
                fontFamily: "inherit",
                bgcolor: isDark
                  ? "rgba(255,255,255,0.1)"
                  : "rgba(13, 37, 69, 0.06)",
              }}
            >
              ⌘K
            </Box>
          </ButtonBase>

          {/* 2. Circular Moon/Sun Radial Wipe Button */}
          <Tooltip title={darkMode ? "สลับเป็นโหมดสว่าง" : "สลับเป็น Night mode"}>
            <IconButton
              onClick={onToggleDarkMode}
              sx={{
                width: 40,
                height: 40,
                color: isDark ? "#F0D588" : "#0D2545",
                ...surfacePill,
                "&:hover": {
                  borderColor: "rgba(212, 175, 55, 0.5)",
                  transform: "scale(1.05)",
                },
              }}
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </IconButton>
          </Tooltip>

          {/* 3. Notification Bell with MUI Badge */}
          <Tooltip title="การแจ้งเตือน">
            <IconButton
              onClick={() => onSelectTab("notifications")}
              sx={{
                width: 40,
                height: 40,
                color: isDark ? "#FFFFFF" : "#0D2545",
                ...surfacePill,
                "&:hover": {
                  borderColor: "rgba(212, 175, 55, 0.5)",
                  transform: "scale(1.05)",
                },
              }}
            >
              <Badge
                badgeContent={notifCount > 99 ? "99+" : notifCount}
                invisible={notifCount === 0}
                sx={{
                  "& .MuiBadge-badge": {
                    top: -2,
                    right: -2,
                    bgcolor: isDark ? "#D4AF37" : "#0D2545",
                    color: isDark ? "#08182E" : "#F0D588",
                    fontWeight: 700,
                    fontSize: 10,
                    minWidth: 18,
                    height: 18,
                    border: `2px solid ${isDark ? "#060C16" : "#F2F0EB"}`,
                  },
                }}
              >
                <Bell size={17} />
              </Badge>
            </IconButton>
          </Tooltip>

          {/* 4. Circular Role Avatar + MUI Popover */}
          <Tooltip
            title={`บัญชี Demo: ${currentPersona.label} (${currentPersona.roleLabel})`}
          >
            <IconButton
              onClick={(e) => setAnchorEl(e.currentTarget)}
              sx={{ p: 0 }}
            >
              <Badge
                overlap="circular"
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                variant="dot"
                sx={{
                  "& .MuiBadge-dot": {
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    bgcolor: "#D4AF37",
                    border: `2px solid ${isDark ? "#060C16" : "#F2F0EB"}`,
                  },
                }}
              >
                <Avatar
                  sx={{
                    width: 40,
                    height: 40,
                    fontSize: 12,
                    fontWeight: 700,
                    bgcolor: isDark ? "#152B4B" : "#0D2545",
                    color: isDark ? "#F0D588" : "#FFFFFF",
                    border: "1px solid rgba(212, 175, 55, 0.38)",
                    transition: "transform 180ms ease",
                    "&:hover": { transform: "scale(1.05)" },
                  }}
                >
                  {currentPersona.shortCode}
                </Avatar>
              </Badge>
            </IconButton>
          </Tooltip>

          <Popover
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{
              paper: {
                sx: {
                  mt: 1.25,
                  width: 264,
                  p: 1,
                  borderRadius: "20px",
                  bgcolor: isDark
                    ? "rgba(13, 24, 42, 0.96)"
                    : "rgba(255, 255, 255, 0.96)",
                  backdropFilter: "blur(24px)",
                  border: isDark
                    ? "1px solid rgba(212, 175, 55, 0.24)"
                    : "1px solid rgba(13, 37, 69, 0.1)",
                  boxShadow: isDark
                    ? "0 26px 64px -12px rgba(0, 0, 0, 0.82)"
                    : "0 22px 54px -14px rgba(13, 37, 69, 0.22)",
                },
              },
            }}
          >
            <Typography
              sx={{
                px: 1.25,
                py: 0.75,
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: isDark ? "rgba(230, 197, 103, 0.8)" : "#8C6D23",
              }}
            >
              สลับบัญชี Demo (X-Demo-User)
            </Typography>
            <Stack spacing={0.5} sx={{ maxHeight: 300, overflowY: "auto" }}>
              {DEMO_PERSONAS.map((p) => {
                const active = p.email === currentPersona.email;
                return (
                  <ButtonBase
                    key={p.email}
                    onClick={() => {
                      onSelectPersona(p);
                      setAnchorEl(null);
                    }}
                    sx={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      px: 1.25,
                      py: 1,
                      borderRadius: "14px",
                      textAlign: "left",
                      bgcolor: active
                        ? isDark
                          ? "rgba(212, 175, 55, 0.18)"
                          : "#0D2545"
                        : "transparent",
                      color: active
                        ? isDark
                          ? "#F5DF99"
                          : "#FFFFFF"
                        : "text.primary",
                      "&:hover": {
                        bgcolor: active
                          ? undefined
                          : isDark
                          ? "rgba(255,255,255,0.08)"
                          : "rgba(13, 37, 69, 0.05)",
                      },
                    }}
                  >
                    <Avatar
                      variant="rounded"
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: "9px",
                        fontSize: 10.5,
                        fontWeight: 700,
                        background:
                          PERSONA_GRADIENTS[p.shortCode] ||
                          "linear-gradient(135deg, #0D2545, #1B4278)",
                        color: "#FFFFFF",
                      }}
                    >
                      {p.shortCode}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        noWrap
                        sx={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.2 }}
                      >
                        {p.label}
                      </Typography>
                      <Typography
                        noWrap
                        sx={{
                          fontSize: 10.5,
                          color: active
                            ? "rgba(240, 213, 136, 0.85)"
                            : "text.secondary",
                        }}
                      >
                        {p.roleLabel}
                      </Typography>
                    </Box>
                    {active && <Check size={14} color="#D4AF37" />}
                  </ButtonBase>
                );
              })}
            </Stack>
          </Popover>

          {/* 5. Primary CTA "+ รับพนักงาน" */}
          {currentPersona.isHr && (
            <Button
              variant="contained"
              color="primary"
              startIcon={<Plus size={16} strokeWidth={2.2} />}
              onClick={onOpenImportModal}
              sx={{ height: 40, px: 2.25, fontSize: 13, flexShrink: 0 }}
            >
              รับพนักงาน
            </Button>
          )}
        </Stack>
      </Box>
    </Box>
  );
});
