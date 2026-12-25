import React from "react";
import { Chip } from "@mui/material";
import { CheckCircle2, Clock, MinusCircle, RotateCcw, Upload } from "lucide-react";
import { AMBER, BLUE, GRAY, GREEN, ROSE, type Tone } from "@/lib/tones";
import { DOC_STATUS_LABELS } from "@/lib/types";

const STYLES: Record<string, { tone: Tone; Icon: typeof Clock }> = {
  approved: { tone: GREEN, Icon: CheckCircle2 },
  submitted: { tone: AMBER, Icon: Clock },
  under_review: { tone: AMBER, Icon: Clock },
  rejected: { tone: ROSE, Icon: RotateCcw },
  not_submitted: { tone: GRAY, Icon: Upload },
  waived: { tone: BLUE, Icon: MinusCircle },
};

/** ป้ายสถานะเอกสาร ใช้สีเดียวกันทั้งหน้าของ HR และพอร์ทัลน้องใหม่ */
export function DocStatusChip({ status, dark }: { status: string; dark: boolean }) {
  const { tone, Icon } = STYLES[status] ?? STYLES.not_submitted;
  const fg = dark ? tone.darkFg : tone.fg;
  return (
    <Chip
      size="small"
      icon={<Icon size={13} />}
      label={DOC_STATUS_LABELS[status] ?? status}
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
