"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Grid,
  Grow,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { X, Sparkles, UserPlus, CheckCircle2 } from "lucide-react";
import { addDaysIso } from "@/lib/api";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

interface Props {
  open: boolean;
  clockToday?: string;
  onClose: () => void;
  onImported: (message: string) => void;
}

function generateEmployeeId(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const stamp = String(Date.now()).slice(-3);
  return `EMP-2026-${rand}${stamp}`;
}

export function ImportHireModal({ open, clockToday, onClose, onImported }: Props) {
  const [mode, setMode] = useState<"samples" | "custom">("samples");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    employeeId: generateEmployeeId(),
    firstNameTh: "ณัฐพล",
    lastNameTh: "ใจดี",
    nickname: "นัท",
    email: "nut.jaidee@example.com",
    phone: "089-123-4567",
    employmentType: "permanent",
    startDate: addDaysIso(16, clockToday),
    positionCode: "POS-FE",
    orgUnitCode: "ORG-IT-APP",
    locationCode: "HQ",
    managerEmail: "manager.it@demo.local",
  });

  useEffect(() => {
    if (open) {
      setError(null);
      setForm((prev) => ({
        ...prev,
        employeeId: generateEmployeeId(),
        startDate: clockToday ? addDaysIso(16, clockToday) : prev.startDate,
      }));
    }
  }, [open, clockToday]);

  async function handleImportSamples() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/manpower", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "samples" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "นำเข้าข้อมูลไม่สำเร็จ");
      onImported(
        "จำลอง Manpower ส่งพนักงานใหม่ 3 คน (ปาล์ม · บีม · ฟ้า) เรียบร้อย"
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = {
        ...form,
        manpowerRequestNo: `MP-2026-${Math.floor(100 + Math.random() * 900)}`,
        titleTh: "คุณ",
        gender: "other",
        hiredDate: clockToday || addDaysIso(0),
      };
      const res = await fetch("/api/manpower", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "custom", payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "สร้างพนักงานใหม่ไม่สำเร็จ");
      onImported(`รับพนักงานใหม่ "${form.firstNameTh}" (${form.employeeId}) จาก Manpower เรียบร้อย`);
      setForm((prev) => ({ ...prev, employeeId: generateEmployeeId() }));
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slots={{ transition: Grow }}
      transitionDuration={260}
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography sx={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>
              รับพนักงานใหม่จาก Manpower
            </Typography>
            <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
              ส่งข้อมูลผ่าน Integration API พร้อม API Key และ Idempotency-Key
            </Typography>
          </Box>
          <IconButton size="small" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ px: 3, pb: 3 }}>
        <Box sx={{ mt: 1 }}>
          <LiquidSegmentedControl
            fullWidth
            value={mode}
            onChange={setMode}
            rebindKey={open}
            options={[
              { id: "samples", label: "ชุดตัวอย่าง Demo (3 คน)" },
              { id: "custom", label: "กรอกข้อมูลเอง" },
            ]}
          />
        </Box>

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: "14px" }}>
            {error}
          </Alert>
        )}

        {mode === "samples" ? (
          <Stack spacing={1.5} sx={{ mt: 2.5 }} className="animate-view-enter">
            {[
              {
                name: "ปาล์ม ตัวอย่าง (EMP-DEMO-0001)",
                desc: "Frontend Developer · ประจำ / ออฟฟิศ HQ · เริ่มอีก 16 วัน",
              },
              {
                name: "บีม หน้างาน (EMP-DEMO-0002)",
                desc: "วิศวกรสนาม · สัญญาจ้าง / ไซต์งาน (แผนเร่งด่วน + เบิก PPE)",
              },
              {
                name: "ฟ้า ฝึกงาน (EMP-DEMO-0003)",
                desc: "นักศึกษาฝึกงานการตลาด · ออฟฟิศ (ไม่มีทดลองงาน)",
              },
            ].map((item) => (
              <Paper
                key={item.name}
                variant="outlined"
                sx={{
                  p: 1.75,
                  borderRadius: "16px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 1.5,
                }}
              >
                <CheckCircle2
                  size={18}
                  color="#C89B3C"
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <Box>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                    {item.name}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                    {item.desc}
                  </Typography>
                </Box>
              </Paper>
            ))}

            <Button
              variant="contained"
              color="primary"
              fullWidth
              size="large"
              disabled={loading}
              startIcon={<Sparkles size={16} />}
              onClick={handleImportSamples}
              sx={{ mt: 1, py: 1.35 }}
            >
              {loading
                ? "กำลังส่งเข้า Backend..."
                : "นำเข้าทั้ง 3 คนจาก Manpower ทันที"}
            </Button>
          </Stack>
        ) : (
          <Box
            component="form"
            onSubmit={handleCustomSubmit}
            sx={{ mt: 2.5 }}
            className="animate-view-enter"
          >
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="รหัสพนักงาน (Employee ID — สุ่มใหม่อัตโนมัติ)"
                  required
                  fullWidth
                  size="small"
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="ชื่อ (ไทย)"
                  required
                  fullWidth
                  size="small"
                  value={form.firstNameTh}
                  onChange={(e) => setForm({ ...form, firstNameTh: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="นามสกุล (ไทย)"
                  required
                  fullWidth
                  size="small"
                  value={form.lastNameTh}
                  onChange={(e) => setForm({ ...form, lastNameTh: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="ชื่อเล่น"
                  fullWidth
                  size="small"
                  value={form.nickname}
                  onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="วันเริ่มงาน"
                  type="date"
                  required
                  fullWidth
                  size="small"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="ประเภทการจ้าง"
                  fullWidth
                  size="small"
                  value={form.employmentType}
                  onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                >
                  <MenuItem value="permanent">ประจำ (Permanent)</MenuItem>
                  <MenuItem value="contract">สัญญาจ้าง (Contract)</MenuItem>
                  <MenuItem value="intern">นักศึกษาฝึกงาน (Intern)</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="สถานที่ทำงาน"
                  fullWidth
                  size="small"
                  value={form.locationCode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      locationCode: e.target.value,
                      positionCode: e.target.value === "SITE01" ? "POS-SE" : "POS-FE",
                      orgUnitCode:
                        e.target.value === "SITE01" ? "ORG-CON-01" : "ORG-IT-APP",
                      managerEmail:
                        e.target.value === "SITE01"
                          ? "manager.site@demo.local"
                          : "manager.it@demo.local",
                    })
                  }
                >
                  <MenuItem value="HQ">สำนักงานใหญ่ (ออฟฟิศ)</MenuItem>
                  <MenuItem value="SITE01">ไซต์ก่อสร้าง (หน้างาน + PPE)</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="อีเมลส่วนตัว"
                  type="email"
                  required
                  fullWidth
                  size="small"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </Grid>
            </Grid>

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              size="large"
              disabled={loading}
              startIcon={<UserPlus size={16} />}
              sx={{ mt: 2.5, py: 1.35 }}
            >
              {loading ? "กำลังบันทึก..." : "เพิ่มพนักงานใหม่"}
            </Button>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
