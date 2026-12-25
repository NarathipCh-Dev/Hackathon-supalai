import React from "react";
import { Box, Chip, Stack, Typography } from "@mui/material";
import {
  Award,
  CalendarClock,
  CircleSlash,
  Clock,
  Hourglass,
  UserCheck,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import { AMBER, BLUE, GRAY, GREEN, ROSE, type Tone } from "@/lib/tones";
import { STATUS_LABELS } from "@/lib/types";

const STYLES: Record<string, { tone: Tone; Icon: typeof Clock }> = {
  pending_confirmation: { tone: AMBER, Icon: Hourglass },
  preboarding: { tone: GRAY, Icon: CalendarClock },
  onboarding: { tone: BLUE, Icon: UserCheck },
  probation_extended: { tone: AMBER, Icon: Clock },
  passed: { tone: GREEN, Icon: Award },
  not_passed: { tone: ROSE, Icon: CircleSlash },
};

/** ป้ายสถานะพนักงาน แต่ละขั้นคนละสี */
export function HireStatusChip({ status, dark }: { status: string; dark: boolean }) {
  const { tone, Icon } = STYLES[status] ?? { tone: GRAY, Icon: CircleSlash };
  const fg = dark ? tone.darkFg : tone.fg;
  return (
    <Chip
      size="small"
      icon={<Icon size={13} />}
      label={STATUS_LABELS[status] ?? status}
      sx={{
        height: 24,
        flexShrink: 0,
        fontSize: 11.5,
        fontWeight: 600,
        bgcolor: dark ? tone.darkBg : tone.bg,
        color: fg,
        "& .MuiChip-icon": { color: fg, ml: 0.9 },
      }}
    />
  );
}

/** แถบเขียว "ผ่านทดลองงานแล้ว" บนการ์ดและหน้ารายละเอียด */
export function PassedBanner({
  passedAt,
  tasksLeft,
  dark,
}: {
  passedAt?: string | null;
  tasksLeft: number;
  dark: boolean;
}) {
  const fg = dark ? GREEN.darkFg : GREEN.fg;
  return (
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{
        p: 1.5,
        borderRadius: "14px",
        bgcolor: dark ? GREEN.darkBg : GREEN.bg,
        color: fg,
      }}
    >
      <Award size={26} style={{ flexShrink: 0 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 15, fontWeight: 700 }}>ผ่านทดลองงานแล้ว</Typography>
        <Typography sx={{ fontSize: 12 }}>
          {passedAt ? `เมื่อ ${formatThaiDate(passedAt)}` : "HR ยืนยันผลแล้ว"}
          {tasksLeft > 0 ? ` · เหลืองานในแผน ${tasksLeft} งาน` : " · งานในแผนครบแล้ว"}
        </Typography>
      </Box>
    </Stack>
  );
}
