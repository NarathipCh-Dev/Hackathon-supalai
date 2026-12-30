"use client";

import React, { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { GlassDatePicker } from "@/components/GlassDatePicker";
import { api } from "@/lib/api";
import { isReviewTask } from "@/lib/taskAccess";
import { TEAM_CODES, type OnboardingTask } from "@/lib/types";

const OWNERS = [
  ...TEAM_CODES.map((t) => ({ code: t.code as string, label: t.label as string })),
  { code: "MANAGER", label: "หัวหน้างาน" },
  { code: "BUDDY", label: "Buddy" },
];

/** ห่อการบันทึก: กันกดซ้ำ และแสดงข้อผิดพลาดในฟอร์ม */
function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, save };
}

/** HR เพิ่มงานเข้าแผนของพนักงานคนนี้ */
export function AddPlanTaskForm({
  demoUser,
  hireId,
  canBlockDay1,
  onSaved,
}: {
  demoUser: string;
  hireId: string;
  canBlockDay1: boolean;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("IT");
  const [due, setDue] = useState("");
  const [day1, setDay1] = useState(false);
  const { busy, error, save } = useSave();

  return (
    <Paper
      component="form"
      variant="outlined"
      sx={{ p: 2, borderRadius: "16px" }}
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault();
        save(async () => {
          if (!due) throw new Error("เลือกกำหนดส่งก่อน");
          await api.addPlanTask(demoUser, hireId, { title, owner, dueDate: due, blocksDay1: day1 });
          onSaved(`เพิ่มงาน "${title.trim()}" แล้ว และแจ้งผู้รับผิดชอบแล้ว`);
          setTitle("");
          setDay1(false);
        });
      }}
    >
      <Typography sx={{ fontSize: 13.5, fontWeight: 600, mb: 1.5 }}>เพิ่มงานเข้าแผน</Typography>
      {error && <Alert severity="error" sx={{ mb: 1.5, borderRadius: "12px" }}>{error}</Alert>}
      <Stack spacing={1.5}>
        <TextField
          size="small"
          required
          fullWidth
          label="ชื่องาน"
          placeholder="เช่น ขอสิทธิ์เข้าระบบบัญชีให้น้อง"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField
            select
            size="small"
            fullWidth
            label="ผู้รับผิดชอบ"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            {OWNERS.map((o) => (
              <MenuItem key={o.code} value={o.code}>{o.label}</MenuItem>
            ))}
          </TextField>
          <GlassDatePicker label="กำหนดส่ง" required fullWidth size="small" value={due} onChange={setDue} />
        </Stack>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
          {canBlockDay1 ? (
            <FormControlLabel
              control={<Checkbox size="small" checked={day1} onChange={(e) => setDay1(e.target.checked)} />}
              label={<Typography sx={{ fontSize: 13 }}>ต้องเสร็จก่อนวันแรก</Typography>}
            />
          ) : <span />}
          <Button type="submit" size="small" variant="contained" disabled={busy}>
            {busy ? "กำลังเพิ่ม..." : "เพิ่มงาน"}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

/** HR แก้ชื่อ/กำหนดส่ง หรือเอางานออกจากแผน (ต้องมีเหตุผล ประวัติยังอยู่) */
export function EditPlanTaskForm({
  demoUser,
  task,
  onSaved,
  onCancel,
}: {
  demoUser: string;
  task: OnboardingTask;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.dueDate.slice(0, 10));
  const [removing, setRemoving] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, error, save } = useSave();
  const locked = isReviewTask(task);

  return (
    <Stack
      component="form"
      spacing={1.5}
      sx={{ width: "100%", pt: 1.5, borderTop: "1px solid", borderColor: "divider" }}
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault();
        save(async () => {
          if (removing) {
            await api.skipTask(demoUser, task.id, reason);
            onSaved(`เอางาน "${task.title}" ออกจากแผนแล้ว`);
          } else {
            await api.editTask(demoUser, task.id, { title, dueDate: due });
            onSaved(`แก้งาน "${title.trim()}" แล้ว`);
          }
        });
      }}
    >
      {error && <Alert severity="error" sx={{ borderRadius: "12px" }}>{error}</Alert>}
      {removing ? (
        <TextField
          autoFocus
          size="small"
          required
          fullWidth
          label="เหตุผลที่เอางานนี้ออก"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      ) : (
        <>
          <TextField size="small" required fullWidth label="ชื่องาน" value={title} onChange={(e) => setTitle(e.target.value)} />
          {locked ? (
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              กำหนดประเมินยึดตามวันครบทดลองงาน จึงแก้วันตรงนี้ไม่ได้
            </Typography>
          ) : (
            <GlassDatePicker label="กำหนดส่ง" required fullWidth size="small" value={due} onChange={setDue} />
          )}
        </>
      )}
      <Stack direction="row" flexWrap="wrap" gap={1} justifyContent="space-between">
        {!locked && !removing && task.ownerType !== "new_hire" ? (
          <Button size="small" color="error" onClick={() => setRemoving(true)}>เอางานออก</Button>
        ) : <span />}
        <Stack direction="row" spacing={1}>
          <Button size="small" onClick={() => (removing ? setRemoving(false) : onCancel())}>ยกเลิก</Button>
          <Button type="submit" size="small" variant="contained" color={removing ? "error" : "primary"} disabled={busy}>
            {removing ? "ยืนยันเอาออก" : "บันทึก"}
          </Button>
        </Stack>
      </Stack>
    </Stack>
  );
}
