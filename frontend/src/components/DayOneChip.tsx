import { Chip } from "@mui/material";
import { Star } from "lucide-react";

/** ป้ายงานที่ต้องเสร็จก่อนวันเริ่มงาน: สีทองเด่นเฉพาะตอนที่งานยังไม่เสร็จ */
export function DayOneChip({ open, dark }: { open: boolean; dark: boolean }) {
  const muted = { bgcolor: dark ? "rgba(255,255,255,0.09)" : "rgba(13,37,69,0.08)", color: dark ? "#B6C0CE" : "#5A6472" };
  return (
    <Chip
      size="small"
      icon={<Star size={11} fill="currentColor" />}
      label="สำคัญวันแรก"
      sx={{
        height: 21,
        fontSize: 11,
        fontWeight: 700,
        ...(open ? { bgcolor: "#E6C567", color: "#08182E" } : muted),
        "& .MuiChip-icon": { color: "inherit", ml: 0.75, mr: -0.5 },
      }}
    />
  );
}
