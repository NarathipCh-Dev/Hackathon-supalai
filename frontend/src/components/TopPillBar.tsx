"use client";

import React from "react";
import {
  Box,
  ButtonBase,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import { Search, Moon, Sun } from "lucide-react";
import type { ActiveTab } from "./GlassSidebar";
import type { DemoPersona } from "@/lib/types";

interface TopPillBarProps {
  activeTab: ActiveTab;
  currentPersona: DemoPersona;
  onOpenSearch: () => void;
  darkMode: boolean;
  onToggleDarkMode: (e: React.MouseEvent<HTMLElement>) => void;
}

const PAGE_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  overview: {
    title: "Command Center",
    subtitle: "ภาพรวมสดจากฐานข้อมูลและคิวงานที่ต้องจัดการทันที",
  },
  "new-hires": {
    title: "พนักงานใหม่",
    subtitle: "จัดการแผน Onboarding 119 วัน เอกสาร และผลประเมินทดลองงาน",
  },
  tasks: {
    title: "งานเตรียมความพร้อม",
    subtitle: "ติดตามลำดับงาน แนบหลักฐาน สร้างลิงก์ทำเสร็จ และข้ามงาน",
  },
  notifications: {
    title: "แจ้งเตือนอัตโนมัติ",
    subtitle: "แจ้งเตือนก่อนครบกำหนด ยกระดับงานค้าง และเริ่มงานอัตโนมัติ",
  },
  portal: {
    title: "พอร์ทัลพนักงานใหม่",
    subtitle: "พรีวิวประสบการณ์มือถือที่เชื่อมกับเอกสารและงานจริงใน DB",
  },
};

/**
 * Minimal Top Header Bar — keeps only Page Title, Search (⌘K), and Theme toggle.
 * Primary navigation lives exclusively in GlassSidebar to eliminate duplication.
 */
export const TopPillBar = React.memo(function TopPillBar({
  activeTab,
  currentPersona,
  onOpenSearch,
  darkMode,
  onToggleDarkMode,
}: TopPillBarProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const meta = PAGE_TITLES[activeTab];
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
        top: "var(--demo-bar-h, 44px)",
        zIndex: 25,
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
          gap: 2,
        }}
      >
        {/* Left: Page Title + Role Chip */}
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1.25} flexWrap="wrap">
            <Typography
              variant="h1"
              sx={{
                fontSize: { xs: 22, sm: 26 },
                fontWeight: 700,
                letterSpacing: "-0.025em",
                color: isDark ? "#FFFFFF" : "#0D2545",
              }}
            >
              {activeTab === "new-hires" && !currentPersona.isHr
                ? "พนักงานที่ดูแล"
                : activeTab === "tasks" && currentPersona.roleType === "SUPPORT"
                ? `งานทีม ${currentPersona.defaultTeam}`
                : meta.title}
            </Typography>
            <Chip
              size="small"
              label={`${currentPersona.label} · ${currentPersona.roleLabel}`}
              sx={{
                height: 22,
                fontSize: 11,
                fontWeight: 600,
                bgcolor: isDark ? "rgba(212,175,55,0.16)" : "rgba(13,37,69,0.07)",
                color: isDark ? "#F5DF99" : "#0D2545",
              }}
            />
          </Stack>
          <Typography
            noWrap
            sx={{
              mt: 0.25,
              fontSize: 12.5,
              color: "text.secondary",
              display: { xs: "none", sm: "block" },
            }}
          >
            {meta.subtitle}
          </Typography>
        </Box>

        {/* Right: Search (⌘K) & Theme Toggle only */}
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ flexShrink: 0 }}>
          <ButtonBase
            onClick={onOpenSearch}
            aria-label="ค้นหา (Command K)"
            sx={{
              height: 40,
              px: 1.75,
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
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, pr: 0.5 }}>
              ค้นหา...
            </Box>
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
                bgcolor: isDark ? "rgba(255,255,255,0.1)" : "rgba(13, 37, 69, 0.06)",
              }}
            >
              ⌘K
            </Box>
          </ButtonBase>

          <Tooltip title={darkMode ? "สลับเป็นโหมดสว่าง" : "สลับเป็น Night mode"}>
            <IconButton
              onClick={onToggleDarkMode}
              aria-label={darkMode ? "สลับเป็นโหมดสว่าง" : "สลับเป็น Night mode"}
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
        </Stack>
      </Box>
    </Box>
  );
});
