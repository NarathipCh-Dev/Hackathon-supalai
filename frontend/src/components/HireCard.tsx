import React from "react";
import { Box, Button, LinearProgress, Paper, Stack, Typography, useTheme } from "@mui/material";
import { CalendarDays } from "lucide-react";
import { HireFlags, HireReadinessNote } from "@/components/HireAttention";
import { HireAvatar } from "@/components/HireAvatar";
import { HireStatusChip, PassedBanner } from "@/components/HireStatusChip";
import { formatThaiDate } from "@/lib/api";
import { readinessText } from "@/lib/taskAccess";
import type { HireFocus, NewHireSummary } from "@/lib/types";

interface Props {
  hire: NewHireSummary;
  onOpen: (tab?: HireFocus) => void;
  /** มีเฉพาะ HR กับคนที่รอยืนยัน */
  onConfirm?: () => void;
}

/** การ์ดพนักงานใหม่ หน้าตาเดียวกับการ์ดในหน้างานของฉัน */
export function HireCard({ hire: h, onOpen, onConfirm }: Props) {
  const isDark = useTheme().palette.mode === "dark";
  const passed = h.status === "passed";
  return (
    <Paper
      variant="outlined"
      onClick={() => onOpen()}
      sx={{
        position: "relative",
        p: 2.5,
        height: "100%",
        borderRadius: "24px",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        ...(passed && { borderColor: isDark ? "rgba(110,190,140,0.45)" : "#A9D3B6", borderWidth: 2 }),
        transition: "transform 200ms ease, border-color 200ms ease, box-shadow 200ms ease",
        "&:hover": {
          transform: "translateY(-4px)",
          borderColor: "rgba(212, 175, 55, 0.58)",
          boxShadow: isDark ? "0 18px 36px -12px rgba(212, 175, 55, 0.26)" : "0 18px 36px -12px rgba(13, 37, 69, 0.18)",
        },
      }}
    >
      <Box sx={{ position: "absolute", top: 14, right: 14 }}>
        <HireStatusChip status={h.status} dark={isDark} />
      </Box>

      <Box sx={{ mt: 3, mb: 1.75 }}>
        <HireAvatar name={h.name} size={86} gold={passed} dark={isDark} />
      </Box>

      <Typography noWrap sx={{ width: "100%", fontSize: 16, fontWeight: 700, color: isDark ? "#FFFFFF" : "#0D2545" }}>
        {h.name}
      </Typography>
      <Typography noWrap sx={{ mt: 0.35, width: "100%", fontSize: 12.5, color: "text.secondary" }}>
        {h.position || "พนักงานใหม่"}
      </Typography>
      {h.orgUnit && (
        <Typography noWrap sx={{ width: "100%", fontSize: 12.5, color: "text.secondary" }}>{h.orgUnit}</Typography>
      )}

      <Stack
        direction="row"
        spacing={0.6}
        alignItems="center"
        sx={{ mt: 1.25, px: 1.25, py: 0.4, borderRadius: 99, bgcolor: isDark ? "rgba(255,255,255,0.05)" : "rgba(13,37,69,0.045)", color: "text.secondary" }}
      >
        <CalendarDays size={13} />
        <Typography sx={{ fontSize: 12, fontWeight: 600 }}>
          {h.status === "pending_confirmation" ? "รอกำหนดวันเริ่มงาน" : `เริ่มงาน ${formatThaiDate(h.startDate)}`}
        </Typography>
      </Stack>

      {!passed && <HireFlags hire={h} onOpen={onOpen} />}

      <Box sx={{ mt: "auto", pt: 2, width: "100%", textAlign: "left" }}>
        {passed ? (
          <PassedBanner passedAt={h.passedAt} tasksLeft={(h.tasksTotal ?? 0) - (h.tasksDone ?? 0)} dark={isDark} />
        ) : (
          <>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.65 }}>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>ความพร้อมวันแรก</Typography>
              <Typography className="tabular-nums" sx={{ fontSize: 12.5, fontWeight: 700, color: isDark ? "#F0D588" : "#0D2545" }}>
                {readinessText(h)}
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={h.readinessPct ?? 0}
              sx={{
                height: 8,
                borderRadius: 99,
                bgcolor: isDark ? "rgba(255,255,255,0.1)" : "rgba(13,37,69,0.09)",
                "& .MuiLinearProgress-bar": {
                  borderRadius: 99,
                  background: isDark ? "linear-gradient(90deg, #C89B3C, #F5DF99)" : "linear-gradient(90deg, #0D2545, #C89B3C)",
                },
              }}
            />
            <HireReadinessNote hire={h} />
          </>
        )}
        {onConfirm && (
          <Button
            fullWidth
            size="small"
            variant="contained"
            sx={{ mt: 1.5 }}
            onClick={(e) => {
              e.stopPropagation();
              onConfirm();
            }}
          >
            กำหนดวันและสร้างแผน
          </Button>
        )}
      </Box>
    </Paper>
  );
}
