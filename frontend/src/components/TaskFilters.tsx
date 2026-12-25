"use client";

import React from "react";
import { Button, MenuItem, Stack, TextField } from "@mui/material";
import { X } from "lucide-react";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";
import { isOpenTask } from "@/lib/taskAccess";
import type { OnboardingTask } from "@/lib/types";

export interface TaskFilter {
  status: "open" | "issue" | "overdue" | "done" | "all";
  /** "" = ทุกคน */
  hireId: string;
  day1Only: boolean;
}

export const DEFAULT_TASK_FILTER: TaskFilter = { status: "open", hireId: "", day1Only: false };

const matchStatus: Record<TaskFilter["status"], (t: OnboardingTask) => boolean> = {
  open: isOpenTask,
  issue: (t) => t.status === "blocked",
  overdue: (t) => isOpenTask(t) && t.daysOverdue > 0,
  done: (t) => t.status === "done" || t.status === "skipped",
  all: () => true,
};

const matchRest = (t: OnboardingTask, f: TaskFilter) =>
  (!f.hireId || t.newHireId === f.hireId) && (!f.day1Only || t.blocksDay1);

/** คัดกรอง แล้วเรียง: งานเสร็จแล้วเอาล่าสุดขึ้นก่อน นอกนั้นเรียงตามกำหนดส่ง */
export function filterTasks(list: OnboardingTask[], f: TaskFilter): OnboardingTask[] {
  const out = list.filter((t) => matchStatus[f.status](t) && matchRest(t, f));
  return f.status === "done"
    ? out.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    : out.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

interface Props {
  tasks: OnboardingTask[];
  hires: Array<{ id: string; name: string }>;
  value: TaskFilter;
  onChange: (next: TaskFilter) => void;
}

export function TaskFilters({ tasks, hires, value, onChange }: Props) {
  const count = (status: TaskFilter["status"]) =>
    tasks.filter((t) => matchStatus[status](t) && matchRest(t, value)).length;
  // คนที่เลือกค้างไว้อาจไม่อยู่ในรายชื่อของบัญชีนี้
  const hireId = hires.some((h) => h.id === value.hireId) ? value.hireId : "";
  const changed = value.status !== "open" || value.hireId !== "" || value.day1Only;

  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.25}>
      <LiquidSegmentedControl
        size="sm"
        value={value.status}
        onChange={(status) => onChange({ ...value, status })}
        options={[
          { id: "open", label: `ค้างอยู่ (${count("open")})` },
          { id: "issue", label: `ติดปัญหา (${count("issue")})` },
          { id: "overdue", label: `เลยกำหนด (${count("overdue")})` },
          { id: "done", label: `เสร็จแล้ว (${count("done")})` },
          { id: "all", label: "ทั้งหมด" },
        ]}
      />
      <TextField
        select
        size="small"
        label="พนักงาน"
        value={hireId}
        onChange={(e) => onChange({ ...value, hireId: e.target.value })}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        sx={{ minWidth: 180 }}
      >
        <MenuItem value="">ทุกคน</MenuItem>
        {hires.map((h) => (
          <MenuItem key={h.id} value={h.id}>
            {h.name}
          </MenuItem>
        ))}
      </TextField>
      <Button
        size="small"
        variant={value.day1Only ? "contained" : "outlined"}
        aria-pressed={value.day1Only}
        onClick={() => onChange({ ...value, day1Only: !value.day1Only })}
      >
        สำคัญวันแรก
      </Button>
      {changed && (
        <Button
          size="small"
          startIcon={<X size={14} />}
          onClick={() => onChange(DEFAULT_TASK_FILTER)}
        >
          ล้างตัวกรอง
        </Button>
      )}
    </Stack>
  );
}
