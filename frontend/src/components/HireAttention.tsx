import React from "react";
import { Chip, Stack, Typography } from "@mui/material";
import { day1OwnersText } from "@/lib/taskAccess";
import type { HireFocus, NewHireSummary } from "@/lib/types";

interface Props {
  hire: NewHireSummary;
  onOpen: (tab: HireFocus) => void;
}

/** ใต้หลอดความพร้อม: ยังขาดงานของใคร, งานทั้งแผน และเรื่องที่ต้องเข้าไปดู */
export function HireAttention({ hire: h, onOpen }: Props) {
  if (!h.tasksTotal) return null;
  const open = (tab: HireFocus) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen(tab);
  };
  return (
    <>
      <Typography sx={{ mt: 0.5, fontSize: 11, color: "text.secondary" }}>
        {h.day1Open &&
          (h.day1Open.length > 0
            ? `ยังขาด ${day1OwnersText(h.day1Open)}`
            : "พร้อมวันแรกครบแล้ว")}
        {h.day1Open && " · "}
        <span className="tabular-nums">
          งานทั้งแผน {h.tasksDone}/{h.tasksTotal}
        </span>
      </Typography>
      {Boolean(h.docsWaiting || h.issues || h.reviewPending) && (
        <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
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
      )}
    </>
  );
}
