"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Grow,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { UserCheck, X } from "lucide-react";
import { api } from "@/lib/api";
import type { StaffUser } from "@/lib/types";

export interface ConfirmHireTarget {
  id: string;
  name: string;
  startDate: string;
  position?: string | null;
  orgUnit?: string | null;
  managerId?: string | null;
  buddyId?: string | null;
}

interface ConfirmHireModalProps {
  hire: ConfirmHireTarget | null;
  demoUser: string;
  onClose: () => void;
  onConfirmed: (message: string, hireId: string) => void;
}

export function ConfirmHireModal({
  hire,
  demoUser,
  onClose,
  onConfirmed,
}: ConfirmHireModalProps) {
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [managerId, setManagerId] = useState("");
  const [buddyId, setBuddyId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hire) return;
    setStartDate(hire.startDate);
    setManagerId(hire.managerId ?? "");
    setBuddyId(hire.buddyId ?? "");
    setError(null);
    setLoadingStaff(true);

    api
      .getStaff(demoUser)
      .then((list) => {
        setStaff(list ?? []);
      })
      .catch((err: Error) => {
        setError(err.message);
      })
      .finally(() => {
        setLoadingStaff(false);
      });
  }, [hire, demoUser]);

  const managerOptions = staff.filter(
    (s) => s.roles.includes("MANAGER") || s.roles.includes("HR_ADMIN")
  );
  const effectiveManagerOptions = managerOptions.length > 0 ? managerOptions : staff;
  const buddyOptions = staff;
  const safeManagerValue =
    !loadingStaff && effectiveManagerOptions.some((s) => s.id === managerId)
      ? managerId
      : "";
  const safeBuddyValue =
    !loadingStaff && buddyOptions.some((s) => s.id === buddyId) ? buddyId : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hire) return;
    if (!startDate) {
      setError("กรุณาระบุวันเริ่มงาน");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.confirmNewHire(demoUser, hire.id, {
        startDate,
        managerId: managerId || null,
        buddyId: buddyId || null,
      });
      onConfirmed(
        `ยืนยัน ${hire.name} สำเร็จ · สร้างแผนอัตโนมัติ ${res.tasks} งาน${
          res.isUrgent ? " (แผนเร่งด่วน)" : ""
        }`,
        hire.id
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={Boolean(hire)}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      slots={{ transition: Grow }}
      transitionDuration={220}
      aria-labelledby="confirm-hire-title"
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography id="confirm-hire-title" sx={{ fontSize: 17, fontWeight: 700 }}>
              ยืนยันรับเข้า &amp; สร้างแผน 119 วัน
            </Typography>
            <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
              {hire?.name}
              {hire?.position ? ` · ${hire.position}` : ""}
              {hire?.orgUnit ? ` (${hire.orgUnit})` : ""}
            </Typography>
          </Box>
          <IconButton
            size="small"
            onClick={onClose}
            aria-label="ปิดหน้าต่างยืนยัน"
            disabled={busy}
          >
            <X size={18} />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ px: 3, pb: 3 }}>
        {error && (
          <Alert severity="error" sx={{ mt: 1, mb: 2, borderRadius: "14px" }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1.5 }}>
          <Stack spacing={2}>
            <TextField
              id="confirm-start-date"
              name="startDate"
              label="วันเริ่มงาน"
              type="date"
              required
              fullWidth
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />

            <TextField
              id="confirm-manager-id"
              name="managerId"
              select
              fullWidth
              size="small"
              label="หัวหน้างาน (Manager)"
              disabled={loadingStaff}
              value={safeManagerValue}
              onChange={(e) => setManagerId(e.target.value)}
              helperText="เลือกจากรายชื่อพนักงานจริงในฐานข้อมูล"
            >
              <MenuItem value="">
                <em>{loadingStaff ? "กำลังโหลดรายชื่อ..." : "— ยังไม่กำหนด / ใช้ค่าเดิม —"}</em>
              </MenuItem>
              {effectiveManagerOptions.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                  {s.orgUnit ? ` · ${s.orgUnit}` : ""}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              id="confirm-buddy-id"
              name="buddyId"
              select
              fullWidth
              size="small"
              label="Buddy พี่เลี้ยง"
              disabled={loadingStaff}
              value={safeBuddyValue}
              onChange={(e) => setBuddyId(e.target.value)}
              helperText="ไม่บังคับ — กำหนดภายหลังในงานของหัวหน้าได้"
            >
              <MenuItem value="">
                <em>{loadingStaff ? "กำลังโหลดรายชื่อ..." : "— ยังไม่เลือก Buddy —"}</em>
              </MenuItem>
              {buddyOptions.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                  {s.orgUnit ? ` · ${s.orgUnit}` : ""}
                </MenuItem>
              ))}
            </TextField>

            <Stack direction="row" spacing={1.25} sx={{ pt: 0.5 }}>
              <Button
                type="button"
                variant="outlined"
                fullWidth
                disabled={busy}
                onClick={onClose}
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                fullWidth
                disabled={busy || loadingStaff}
                startIcon={<UserCheck size={16} />}
              >
                {busy ? "กำลังสร้างแผน..." : "ยืนยันสร้างแผน"}
              </Button>
            </Stack>
          </Stack>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
