import React from "react";
import { Typography } from "@mui/material";
import { formatThaiDateTime } from "@/lib/api";
import { isOpenTask, needsAck } from "@/lib/taskAccess";
import type { OnboardingTask } from "@/lib/types";

/** บอกว่าเจ้าของงานรับทราบแล้วหรือยัง ให้ HR รู้ว่าใครเห็นงานแล้ว */
export function TaskAckNote({ task: t }: { task: OnboardingTask }) {
  if (!isOpenTask(t)) return null;
  if (needsAck(t))
    return (
      <Typography sx={{ mt: 0.25, pl: 3, fontSize: 12, fontWeight: 600, color: "#80590F", ".dark &": { color: "#F0D59A" } }}>
        ยังไม่รับทราบ
      </Typography>
    );
  if (!t.acknowledgedAt) return null;
  return (
    <Typography sx={{ mt: 0.25, pl: 3, fontSize: 12, fontWeight: 500, color: "#35597F", ".dark &": { color: "#B0CEEC" } }}>
      รับทราบแล้ว{t.acknowledgedBy && ` · ${t.acknowledgedBy}`} · {formatThaiDateTime(t.acknowledgedAt)}
    </Typography>
  );
}
