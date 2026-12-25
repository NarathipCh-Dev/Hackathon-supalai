"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import {
  Box,
  Button,
  Chip,
  ListSubheader,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Clock,
  ExternalLink,
  FlaskConical,
  RotateCcw,
  UserPlus,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import {
  DEMO_PERSONAS,
  type ClockInfo,
  type DemoPersona,
} from "@/lib/types";

interface DemoSimulatorBarProps {
  currentPersona: DemoPersona;
  onSelectPersona: (persona: DemoPersona) => void;
  clock: ClockInfo | null;
  simulatingClock: boolean;
  onAdvanceClock: (days: number) => void;
  onResetClock: () => void;
  onOpenImportModal: () => void;
}

const ROLE_GROUPS: Array<{ type: DemoPersona["roleType"]; heading: string }> = [
  { type: "HR", heading: "HR ผู้ดูแลระบบ" },
  { type: "MANAGER", heading: "หัวหน้างาน (Manager)" },
  { type: "BUDDY", heading: "Buddy พี่เลี้ยง" },
  { type: "SUPPORT", heading: "ทีมสนับสนุน (Support)" },
];

export const DemoSimulatorBar = React.memo(function DemoSimulatorBar({
  currentPersona,
  onSelectPersona,
  clock,
  simulatingClock,
  onAdvanceClock,
  onResetClock,
  onOpenImportModal,
}: DemoSimulatorBarProps) {
  const isHr = Boolean(currentPersona.isHr);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof window === "undefined") return;
    const syncHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      document.documentElement.style.setProperty("--demo-bar-h", `${h}px`);
    };
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    window.addEventListener("resize", syncHeight);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, []);

  return (
    <Box
      ref={barRef}
      component="section"
      aria-label="Demo Simulator Controls"
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        width: "100%",
        bgcolor: "#0A1424",
        color: "#E2E8F0",
        borderBottom: "1px solid rgba(212, 175, 55, 0.32)",
        px: { xs: 1.5, sm: 2 },
        py: 0.65,
      }}
    >
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        gap={1.25}
      >
        {/* Left: Label + Full 11-Role Switcher */}
        <Stack direction="row" alignItems="center" spacing={1.25} flexWrap="wrap">
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.6}
            sx={{
              px: 1,
              py: 0.35,
              borderRadius: "6px",
              bgcolor: "rgba(212, 175, 55, 0.16)",
              border: "1px solid rgba(212, 175, 55, 0.38)",
              color: "#F5DF99",
            }}
          >
            <FlaskConical size={13} />
            <Typography
              sx={{
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: "0.08em",
                lineHeight: 1,
              }}
            >
              DEMO BAR
            </Typography>
          </Stack>

          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Typography
              component="label"
              htmlFor="demo-role-select"
              sx={{ fontSize: 11.5, color: "#94A3B8", display: { xs: "none", sm: "inline" } }}
            >
              มุมมอง:
            </Typography>
            <Select
              id="demo-role-select"
              size="small"
              value={currentPersona.email}
              onChange={(e) => {
                const next = DEMO_PERSONAS.find((p) => p.email === e.target.value);
                if (next) onSelectPersona(next);
              }}
              sx={{
                height: 30,
                minWidth: 210,
                fontSize: 12,
                color: "#FFFFFF",
                bgcolor: "rgba(255,255,255,0.08)",
                borderRadius: "8px",
                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: "rgba(255,255,255,0.18)",
                },
                "&:hover .MuiOutlinedInput-notchedOutline": {
                  borderColor: "rgba(212,175,55,0.5)",
                },
                "& .MuiSelect-icon": { color: "#F5DF99" },
              }}
              MenuProps={{
                slotProps: {
                  paper: {
                    sx: {
                      maxHeight: 420,
                      bgcolor: "#0D1A2E",
                      color: "#F8FAFC",
                      border: "1px solid rgba(212,175,55,0.28)",
                    },
                  },
                },
              }}
            >
              {ROLE_GROUPS.map((group) => [
                <ListSubheader
                  key={`hdr-${group.type}`}
                  sx={{
                    bgcolor: "#081220",
                    color: "#F0D588",
                    fontSize: 10.5,
                    fontWeight: 700,
                    lineHeight: "28px",
                    letterSpacing: "0.06em",
                  }}
                >
                  {group.heading}
                </ListSubheader>,
                ...DEMO_PERSONAS.filter((p) => p.roleType === group.type).map((p) => (
                  <MenuItem key={p.email} value={p.email} sx={{ fontSize: 12.5, py: 0.75 }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ width: "100%" }}>
                      <Box
                        component="span"
                        sx={{
                          width: 22,
                          height: 22,
                          borderRadius: "6px",
                          bgcolor: p.isHr ? "#D4AF37" : "rgba(255,255,255,0.12)",
                          color: p.isHr ? "#08182E" : "#F5DF99",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 9.5,
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        {p.shortCode}
                      </Box>
                      <span>{p.label}</span>
                      <Typography component="span" sx={{ fontSize: 11, color: "#94A3B8", ml: "auto" }}>
                        {p.roleLabel}
                      </Typography>
                    </Stack>
                  </MenuItem>
                )),
              ])}
            </Select>
          </Stack>

          <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<UserPlus size={13} />}
            onClick={onOpenImportModal}
            sx={{
              height: 30,
              px: 1.25,
              fontSize: 11.5,
              color: "#F5DF99",
              borderColor: "rgba(212,175,55,0.4)",
              borderRadius: "8px",
              "&:hover": {
                bgcolor: "rgba(212,175,55,0.14)",
                borderColor: "#F5DF99",
              },
            }}
          >
            จำลอง Manpower
          </Button>

          <Button
            component={Link}
            href="/portal"
            target="_blank"
            size="small"
            variant="outlined"
            endIcon={<ExternalLink size={12} />}
            sx={{
              height: 30,
              px: 1.25,
              fontSize: 11.5,
              color: "#CBD5E1",
              borderColor: "rgba(255,255,255,0.22)",
              borderRadius: "8px",
              "&:hover": {
                bgcolor: "rgba(255,255,255,0.1)",
                borderColor: "#FFFFFF",
              },
            }}
          >
            เปิด /portal
          </Button>
        </Stack>

        {/* Right: Virtual Clock Simulator */}
        <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap">
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.6}
            sx={{
              height: 30,
              px: 1.1,
              borderRadius: "8px",
              bgcolor: clock?.isSimulated
                ? "rgba(245, 158, 11, 0.18)"
                : "rgba(255,255,255,0.06)",
              border: clock?.isSimulated
                ? "1px solid rgba(245, 158, 11, 0.48)"
                : "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <Clock size={12} color={clock?.isSimulated ? "#FCD34D" : "#94A3B8"} />
            <Typography className="tabular-nums" sx={{ fontSize: 11.5, fontWeight: 600, color: "#FFFFFF" }}>
              {clock?.today ? formatThaiDate(clock.today) : "กำลังโหลด..."}
            </Typography>
            {clock?.isSimulated && (
              <Chip
                size="small"
                label="เวลาจำลอง"
                sx={{
                  height: 18,
                  fontSize: 9.5,
                  fontWeight: 700,
                  bgcolor: "#F59E0B",
                  color: "#0A1424",
                }}
              />
            )}
          </Stack>

          <Tooltip
            title={
              isHr
                ? "กดเพื่อเลื่อนวันที่จำลองแบบสะสมและรันงานรายวันอัตโนมัติ"
                : "สลับเป็น HR Admin เพื่อเลื่อนนาฬิกาจำลอง"
            }
          >
            <Stack direction="row" spacing={0.5} alignItems="center">
              {[1, 7, 14, 130].map((d) => (
                <Button
                  key={d}
                  type="button"
                  size="small"
                  disabled={!isHr || simulatingClock}
                  onClick={() => onAdvanceClock(d)}
                  sx={{
                    minWidth: 0,
                    height: 28,
                    px: 0.9,
                    fontSize: 11,
                    fontWeight: 700,
                    borderRadius: "7px",
                    color: isHr ? "#0A1424" : "#64748B",
                    bgcolor: isHr ? "#E6C567" : "rgba(255,255,255,0.06)",
                    "&:hover": { bgcolor: "#F5DF99" },
                    "&.Mui-disabled": {
                      bgcolor: "rgba(255,255,255,0.06)",
                      color: "rgba(255,255,255,0.3)",
                    },
                  }}
                >
                  +{d}ว
                </Button>
              ))}
              <Button
                type="button"
                size="small"
                disabled={!isHr || simulatingClock || !clock?.isSimulated}
                onClick={onResetClock}
                startIcon={<RotateCcw size={11} />}
                sx={{
                  minWidth: 0,
                  height: 28,
                  px: 1,
                  fontSize: 11,
                  borderRadius: "7px",
                  color: "#CBD5E1",
                  border: "1px solid rgba(255,255,255,0.18)",
                  "&:hover": { bgcolor: "rgba(255,255,255,0.1)" },
                  "&.Mui-disabled": {
                    color: "rgba(255,255,255,0.28)",
                    borderColor: "rgba(255,255,255,0.08)",
                  },
                }}
              >
                รีเซ็ต
              </Button>
            </Stack>
          </Tooltip>
        </Stack>
      </Stack>
    </Box>
  );
});
