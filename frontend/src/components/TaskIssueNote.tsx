import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatThaiDateTime } from "@/lib/api";
import { canCompleteTask, isOpenTask, isReviewTask, issueOwnerName } from "@/lib/taskAccess";
import type { DemoPersona, OnboardingTask } from "@/lib/types";

/** ปัญหาของงาน: ติดเรื่องอะไร ใครแจ้ง ใครรับเรื่อง และแก้อย่างไร */
export function TaskIssueNote({ task: t }: { task: OnboardingTask }) {
  if (t.status === "blocked") {
    const issue = t.issue;
    return (
      <Box sx={{ mt: 0.75, p: 1.25, borderRadius: "12px", bgcolor: "rgba(229,72,77,0.08)", display: "flex", gap: 1 }}>
        <Box sx={{ color: "error.main", display: "flex", pt: "2px" }}><AlertTriangle size={15} /></Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" }}>
            {issue?.body ?? t.openIssue ?? "ติดปัญหา"}
          </Typography>
          {issue && (
            <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
              <Box component="span" sx={{ fontWeight: 700, color: issue.receivedAt ? "#80590F" : "error.main", ".dark &": { color: issue.receivedAt ? "#F0D59A" : "#F2B3B8" } }}>
                {issue.receivedAt ? "กำลังแก้ไข" : `รอ${issueOwnerName(t)}รับเรื่อง`}
              </Box>
              {issue.receivedAt && ` · ${issue.receivedBy ?? issueOwnerName(t)} รับเรื่อง ${formatThaiDateTime(issue.receivedAt)}`}
              {!issue.receivedAt && ` · แจ้งโดย ${issue.reportedBy ?? "HR"} ${formatThaiDateTime(issue.reportedAt)}`}
            </Typography>
          )}
        </Box>
      </Box>
    );
  }
  if (!t.lastFix) return null;
  return (
    <Typography
      component="div"
      sx={{ mt: 0.4, display: "flex", gap: 0.6, fontSize: 12, color: "#2F6B45", ".dark &": { color: "#A9DDBB" }, overflowWrap: "anywhere" }}
    >
      <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>แก้ปัญหาแล้ว: {t.lastFix.resolution} · {t.lastFix.resolvedBy}</span>
    </Typography>
  );
}

export type IssueAction = "report" | "receive" | "resolve";

/** ปุ่มตามขั้นของปัญหา: เจ้าของงานรับเรื่องและแก้ ส่วน HR แจ้งและติดตาม */
export function TaskIssueActions({
  task: t,
  persona,
  busy = false,
  onAction,
}: {
  task: OnboardingTask;
  persona: DemoPersona;
  busy?: boolean;
  onAction: (task: OnboardingTask, action: IssueAction) => void;
}) {
  if (!isOpenTask(t)) return null;
  const mine = canCompleteTask(t, persona);
  if (t.status === "blocked") {
    if (!mine) return null;
    const received = Boolean(t.issue?.receivedAt);
    return (
      <Button size="small" variant="contained" disabled={busy} onClick={() => onAction(t, received ? "resolve" : "receive")}>
        {received ? "แก้ไขแล้ว" : "รับเรื่อง"}
      </Button>
    );
  }
  if (!(persona.isHr || (mine && !isReviewTask(t)))) return null;
  return (
    <Button
      size="small"
      variant="text"
      color="inherit"
      startIcon={<AlertTriangle size={13} />}
      onClick={() => onAction(t, "report")}
      sx={{ height: 30, px: 1.1, fontSize: 12, color: "text.secondary", "&:hover": { color: "#E5484D", bgcolor: "rgba(229,72,77,0.08)" } }}
    >
      {mine ? "แจ้งปัญหา" : `แจ้ง${issueOwnerName(t)}`}
    </Button>
  );
}
