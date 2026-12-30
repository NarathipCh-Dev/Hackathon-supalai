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
  Bell,
  Search,
  Plus,
  Moon,
  Sun,
  Check,
} from "lucide-react";
import { avatarFont } from "@/lib/avatar";
import type { ActiveTab } from "./GlassSidebar";
import {
  DEMO_PERSONAS,
  buildNewHirePersonas,
  type DemoPersona,
  type NewHireSummary,
} from "@/lib/types";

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

interface MobileTopBarProps {
  onSelectTab: (tab: ActiveTab) => void;
  notifCount: number;
  currentPersona: DemoPersona;
  newHires?: NewHireSummary[];
  onSelectPersona: (persona: DemoPersona) => void;
  onOpenSearch: () => void;
  onOpenImportModal: () => void;
  darkMode: boolean;
  onToggleDarkMode: (e: React.MouseEvent<HTMLElement>) => void;
}

/**
 * แถบบนสำหรับมือถือเท่านั้น (จอ < 900px ที่ไม่มีแถบด้านข้าง)
 * รวมค้นหา, โหมดมืด, แจ้งเตือน, สลับบัญชี และรับพนักงาน ส่วนเมนูหลักอยู่แถบล่างของจอ
 */
export const MobileTopBar = React.memo(function MobileTopBar({
  onSelectTab,
  notifCount,
  currentPersona,
  newHires,
  onSelectPersona,
  onOpenSearch,
  onOpenImportModal,
  darkMode,
  onToggleDarkMode,
}: MobileTopBarProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const newHirePersonas = buildNewHirePersonas(newHires);

  const surfacePill = {
    bgcolor: isDark ? "rgba(14, 26, 43, 0.96)" : "rgba(255, 255, 255, 0.72)",
    backdropFilter: isDark ? undefined : "blur(14px)",
    border: isDark
      ? "1px solid rgba(212, 175, 55, 0.16)"
      : "1px solid rgba(255, 255, 255, 0.88)",
    boxShadow: isDark
      ? "0 4px 14px -4px rgba(0,0,0,0.42)"
      : "0 4px 16px -4px rgba(13, 37, 69, 0.1), 0 0 0 1px rgba(13, 37, 69, 0.05)",
  };

  return (
    <Box
      component="header"
      sx={{
        display: { xs: "block", md: "none" }, // จอใหญ่ใช้แถบด้านข้างอย่างเดียว
        position: "sticky",
        top: 0,
        zIndex: 30,
        width: "100%",
        px: { xs: 2, sm: 3, lg: 4 },
        pt: 2,
        pb: 1.5,
        background: isDark
          ? "linear-gradient(180deg, #060C16 74%, rgba(6, 12, 22, 0.85) 92%, rgba(6, 12, 22, 0) 100%)"
          : "linear-gradient(180deg, rgba(238, 243, 249, 0.92) 74%, rgba(238, 243, 249, 0.72) 92%, rgba(238, 243, 249, 0) 100%)",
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
        </ButtonBase>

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
                    fontSize: currentPersona.isNewHire ? avatarFont(currentPersona.shortCode, 40) : 12,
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
                color: isDark ? "rgba(230, 197, 103, 0.85)" : "#8C6D23",
              }}
            >
              พนักงานใหม่ (พอร์ทัลน้องใหม่)
            </Typography>
            <Stack spacing={0.5} sx={{ maxHeight: 360, overflowY: "auto" }}>
              {newHirePersonas.map((p) => {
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
                      py: 0.9,
                      borderRadius: "14px",
                      textAlign: "left",
                      bgcolor: active
                        ? isDark
                          ? "rgba(212, 175, 55, 0.2)"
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
                        fontSize: avatarFont(p.shortCode, 28),
                        fontWeight: 700,
                        background:
                          "linear-gradient(135deg, #1B4278 0%, #0D2545 55%, #D4AF37 100%)",
                        color: "#F5DF99",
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

              <Typography
                sx={{
                  px: 1.25,
                  pt: 1,
                  pb: 0.5,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "text.secondary",
                }}
              >
                เจ้าหน้าที่ / หัวหน้า / พี่เลี้ยง (หลังบ้าน)
              </Typography>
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
