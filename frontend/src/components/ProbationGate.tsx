"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { FastForward } from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { taskOwnerLabel } from "@/lib/taskAccess";
import type { OnboardingTask } from "@/lib/types";

interface Props {
  opensOn: string;
  isOpen: boolean;
  /** งานที่ต้องเสร็จหรือถูกข้ามก่อนให้ "ผ่าน" */
  blockers: OnboardingTask[];
  isHr: boolean;
  demoUser: string;
  onJump: () => Promise<void>;
  onSkipped: (toastMessage: string) => void;
}

/** บอกว่าประเมินได้เมื่อไร และงานไหนยังกั้นไม่ให้ผ่าน · HR ข้ามงานพร้อมเหตุผลได้จากตรงนี้ */
export function ProbationGate({
  opensOn,
  isOpen,
  blockers,
  isHr,
  demoUser,
  onJump,
  onSkipped,
}: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // งานที่คนอื่นเพิ่งปิดไประหว่างเลือก ไม่ต้องส่งไปข้าม
  const chosen = blockers.filter((t) => picked.includes(t.id));

  async function handleSkip(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    let done = 0;
    try {
      for (const t of chosen) {
        await api.skipTask(demoUser, t.id, reason.trim());
        done += 1;
      }
      setReason("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPicked([]);
      setBusy(false);
      if (done > 0) onSkipped(`ข้าม ${done} งานแล้ว · บันทึกเหตุผลไว้ในงาน`);
    }
  }

  async function handleJump() {
    setBusy(true);
    try {
      await onJump();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: "18px" }}>
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
            {isOpen ? "ถึงช่วงประเมินทดลองงานแล้ว" : `ประเมินทดลองงานได้ตั้งแต่ ${formatThaiDate(opensOn)}`}
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12, color: "text.secondary" }}>
            {!isOpen
              ? "ให้ผ่านได้เมื่องานในแผนครบ หรือ HR ข้ามงานพร้อมเหตุผล"
              : blockers.length > 0
              ? `ยังให้ผ่านไม่ได้ เหลืองานค้าง ${blockers.length} งาน`
              : "งานในแผนครบแล้ว หัวหน้าให้ผ่านได้"}
          </Typography>
        </Box>
        {!isOpen && isHr && (
          <Button
            size="small"
            variant="outlined"
            disabled={busy}
            startIcon={<FastForward size={14} />}
            onClick={handleJump}
          >
            {busy ? "กำลังข้าม..." : "ข้ามไปช่วงประเมิน (demo)"}
          </Button>
        )}
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mt: 1.5, borderRadius: "14px" }}>
          {error}
        </Alert>
      )}

      {isOpen && blockers.length > 0 && !isHr && (
        <Stack spacing={0.5} sx={{ mt: 1.25 }}>
          {blockers.map((t) => (
            <Typography key={t.id} sx={{ fontSize: 12.5 }}>
              {t.title} · {taskOwnerLabel(t)}
            </Typography>
          ))}
        </Stack>
      )}

      {isOpen && blockers.length > 0 && isHr && (
        <Box component="form" onSubmit={handleSkip} sx={{ mt: 1 }}>
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={chosen.length === blockers.length}
                indeterminate={chosen.length > 0 && chosen.length < blockers.length}
                onChange={(e) => setPicked(e.target.checked ? blockers.map((t) => t.id) : [])}
              />
            }
            label="เลือกทั้งหมด"
            slotProps={{ typography: { sx: { fontSize: 12.5, fontWeight: 600 } } }}
          />
          <Stack>
            {blockers.map((t) => (
              <FormControlLabel
                key={t.id}
                control={
                  <Checkbox
                    size="small"
                    checked={picked.includes(t.id)}
                    onChange={(e) =>
                      setPicked((p) =>
                        e.target.checked ? [...p, t.id] : p.filter((id) => id !== t.id)
                      )
                    }
                  />
                }
                label={`${t.title} · ${taskOwnerLabel(t)}`}
                slotProps={{ typography: { sx: { fontSize: 12.5 } } }}
              />
            ))}
          </Stack>
          {chosen.length > 0 && (
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
              <TextField
                required
                fullWidth
                size="small"
                label="เหตุผลที่ข้าม"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button
                type="submit"
                size="small"
                variant="contained"
                disabled={busy || !reason.trim()}
                sx={{ flexShrink: 0 }}
              >
                {busy ? "กำลังข้าม..." : `ข้าม ${chosen.length} งาน`}
              </Button>
            </Stack>
          )}
        </Box>
      )}
    </Paper>
  );
}
