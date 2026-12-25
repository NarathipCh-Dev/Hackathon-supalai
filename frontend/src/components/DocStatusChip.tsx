import React from "react";
import { Chip } from "@mui/material";
import { CheckCircle2, Clock, MinusCircle, RotateCcw, Upload } from "lucide-react";
import { DOC_STATUS_LABELS } from "@/lib/types";

type Tone = { bg: string; fg: string; darkBg: string; darkFg: string };

// โทนพาสเทล ตัวหนังสือเข้มสีเดียวกันให้อ่านง่าย มีไอคอนคู่กันเพื่อไม่ต้องแยกด้วยสีอย่างเดียว
const GREEN: Tone = { bg: "#E3F1E7", fg: "#2F6B45", darkBg: "rgba(110,190,140,0.18)", darkFg: "#A9DDBB" };
const AMBER: Tone = { bg: "#FBF0D5", fg: "#80590F", darkBg: "rgba(230,185,90,0.18)", darkFg: "#F0D59A" };
const ROSE: Tone = { bg: "#FAE4E4", fg: "#9A3B43", darkBg: "rgba(230,120,130,0.18)", darkFg: "#F2B3B8" };
const GRAY: Tone = { bg: "#ECEDEF", fg: "#5A6472", darkBg: "rgba(255,255,255,0.09)", darkFg: "#B6C0CE" };
const BLUE: Tone = { bg: "#E2ECF7", fg: "#35597F", darkBg: "rgba(120,170,225,0.18)", darkFg: "#B0CEEC" };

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
