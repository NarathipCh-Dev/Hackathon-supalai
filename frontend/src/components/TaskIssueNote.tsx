import React from "react";
import { Stack, Typography } from "@mui/material";
import { AlertTriangle } from "lucide-react";
import type { OnboardingTask } from "@/lib/types";

/** บอกว่างานนี้ติดปัญหาอะไรอยู่ (แสดงเฉพาะงานที่มีคนแจ้งปัญหาไว้) */
export function TaskIssueNote({ task }: { task: OnboardingTask }) {
  if (task.status !== "blocked") return null;
  return (
    <Stack
      direction="row"
      spacing={0.75}
      sx={{ mt: 0.5, pl: 3, color: "error.main", alignItems: "flex-start" }}
    >
      <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
      <Typography sx={{ fontSize: 12, fontWeight: 600, overflowWrap: "anywhere" }}>
        ติดปัญหา{task.openIssue ? `: ${task.openIssue}` : ""}
      </Typography>
    </Stack>
  );
}
