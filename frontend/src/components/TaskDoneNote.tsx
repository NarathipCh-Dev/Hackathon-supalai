import React from "react";
import { Typography } from "@mui/material";
import { formatThaiDateTime } from "@/lib/api";
import type { OnboardingTask } from "@/lib/types";

const VIA: Record<string, string> = {
  web: "ปิดในเว็บ",
  action_link: "ปิดผ่านลิงก์ (เลือกชื่อเอง)",
  portal: "ปิดในพอร์ทัล",
  system: "ระบบปิดให้หลัง HR ยืนยัน",
};

/** งานที่เสร็จแล้ว: เสร็จเมื่อไร ใครปิด ปิดทางไหน */
export function TaskDoneNote({ task: t }: { task: OnboardingTask }) {
  if (t.status === "skipped")
    return (
      <Typography sx={{ mt: 0.25, pl: 3, fontSize: 12, fontWeight: 500, color: "text.secondary" }}>
        HR ข้ามงานนี้{t.skipReason && ` · เหตุผล: ${t.skipReason}`}
      </Typography>
    );
  if (t.status !== "done" || !t.completedAt) return null;
  return (
    <Typography sx={{ mt: 0.25, pl: 3, fontSize: 12, fontWeight: 500, color: "#2F6B45", ".dark &": { color: "#A9DDBB" } }}>
      เสร็จ {formatThaiDateTime(t.completedAt)}
      {t.completedBy && ` · โดย ${t.completedBy}`}
      {t.completedVia && ` · ${VIA[t.completedVia] ?? t.completedVia}`}
    </Typography>
  );
}
