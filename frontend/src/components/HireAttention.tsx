import React from "react";
import { Chip, Stack, Typography } from "@mui/material";
import { day1OwnersText } from "@/lib/taskAccess";
import type { HireFocus, NewHireSummary } from "@/lib/types";

interface Props {
  hire: NewHireSummary;
  onOpen: (tab: HireFocus) => void;
}

/** ใต้หลอดความพร้อม: ยังขาดงานของใคร และงานทั้งแผนเสร็จเท่าไร */
export function HireReadinessNote({ hire: h }: { hire: NewHireSummary }) {
  if (!h.tasksTotal) return null;
  return (
    <Typography sx={{ mt: 0.75, fontSize: 12, color: "text.secondary" }}>
      {h.day1Open && `${h.day1Open.length > 0 ? `ยังขาด ${day1OwnersText(h.day1Open)}` : "พร้อมวันแรกครบแล้ว"} · `}
      <span className="tabular-nums">
        งานทั้งแผน {h.tasksDone}/{h.tasksTotal}
      </span>
    </Typography>
  );
}

/** เรื่องที่ต้องเข้าไปดูของคนนี้ */
export function HireFlags({ hire: h, onOpen }: Props) {
  const hasPulseAlert = Boolean(h.pulseAlert || h.moodDropFlag);
  const hasMoodBadge = h.lastMood === 1 || h.lastMood === 2 || h.lastMood === 3;
  if (!(h.reviewPending || h.docsWaiting || h.issues || hasPulseAlert || hasMoodBadge)) return null;
  const open = (tab: HireFocus) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen(tab);
  };
  return (
    <Stack direction="row" flexWrap="wrap" gap={0.75} justifyContent="center" sx={{ mt: 1.25 }}>
      {hasPulseAlert && (
        <Chip
          size="small"
          color="error"
          label={
            h.lastMoodComment
              ? `😟 น้องกังวล · "${h.lastMoodComment.slice(0, 26)}${
                  h.lastMoodComment.length > 26 ? "…" : ""
                }"`
              : "😟 เตือนความรู้สึก · รอ HR ดูแล"
          }
          onClick={open("tasks")}
          sx={{ fontSize: 11, fontWeight: 700 }}
        />
      )}
      {!hasPulseAlert && h.lastMood === 3 && (
        <Chip
          size="small"
          variant="outlined"
          label="😊 Pulse: สบายดี"
          onClick={open("tasks")}
          sx={{ fontSize: 11, borderColor: "rgba(63,143,95,0.45)", color: "#2E7D4F" }}
        />
      )}
      {!hasPulseAlert && h.lastMood === 2 && (
        <Chip
          size="small"
          variant="outlined"
          label="😐 Pulse: พอไหว"
          onClick={open("tasks")}
          sx={{ fontSize: 11 }}
        />
      )}
      {h.reviewPending && (
        <Chip
          size="small"
          color="secondary"
          label="ผลประเมินรอ HR ยืนยัน"
          onClick={open("review")}
          sx={{ fontSize: 11 }}
        />
      )}
      {Boolean(h.docsWaiting) && (
        <Chip
          size="small"
          color="secondary"
          label={`เอกสารรอตรวจ ${h.docsWaiting}`}
          onClick={open("documents")}
          sx={{ fontSize: 11 }}
        />
      )}
      {Boolean(h.issues) && (
        <Chip
          size="small"
          color="error"
          label={`งานติดปัญหา ${h.issues}`}
          onClick={open("tasks")}
          sx={{ fontSize: 11 }}
        />
      )}
    </Stack>
  );
}
