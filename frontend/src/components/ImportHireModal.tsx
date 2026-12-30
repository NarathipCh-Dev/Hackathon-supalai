"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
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
  useTheme,
} from "@mui/material";
import { X, Sparkles, UserPlus, CheckCircle2, PackageCheck } from "lucide-react";
import { addDaysIso } from "@/lib/api";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

const newEmployeeId = () => `EMP-2026-${Math.floor(1000 + Math.random() * 9000)}`;

interface DepartmentOption {
  id: string;
  label: string;
  positionLabel: string;
  orgUnitCode: string;
  positionCode: string;
  locationCode: string;
  managerEmail: string;
  extraGear: string[];
}

const DEPARTMENTS: DepartmentOption[] = [
  {
    id: "SALES",
    label: "ฝ่ายขาย (Sales)",
    positionLabel: "เจ้าหน้าที่ฝ่ายขาย",
    orgUnitCode: "ORG-SALES",
    positionCode: "POS-SALES",
    locationCode: "HQ",
    managerEmail: "manager.mkt@demo.local",
    extraGear: ["ชุดยูนิฟอร์มฝ่ายขาย"],
  },
  {
    id: "ENG",
    label: "ฝ่ายวิศวกร / ก่อสร้าง (Engineering)",
    positionLabel: "วิศวกรสนาม",
    orgUnitCode: "ORG-CON-01",
    positionCode: "POS-SE",
    locationCode: "SITE01",
    managerEmail: "manager.site@demo.local",
    extraGear: ["ชุดเซฟตี้ของบริษัท (PPE)", "อบรมความปลอดภัย จป."],
  },
  {
    id: "IT",
    label: "ฝ่ายพัฒนาระบบ / IT",
    positionLabel: "Frontend Developer",
    orgUnitCode: "ORG-IT-APP",
    positionCode: "POS-FE",
    locationCode: "HQ",
    managerEmail: "manager.it@demo.local",
    extraGear: [],
  },
  {
    id: "MKT",
    label: "ฝ่ายการตลาด (Marketing)",
    positionLabel: "เจ้าหน้าที่การตลาด",
    orgUnitCode: "ORG-MKT",
    positionCode: "POS-MKT",
    locationCode: "HQ",
    managerEmail: "manager.mkt@demo.local",
    extraGear: [],
  },
];

const CORE_EQUIPMENT = [
  "อีเมลบริษัท",
  "โน้ตบุ๊ก",
  "สิทธิ์ระบบภายในที่จำเป็น",
  "บัตรจอดรถ + ที่จอดรถ",
  "โต๊ะทำงาน",
  "บัตรพนักงาน",
];

interface Props {
  open: boolean;
  demoUser: string;
  onClose: () => void;
  onImported: (message: string) => void;
}

export function ImportHireModal({ open, demoUser, onClose, onImported }: Props) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const [mode, setMode] = useState<"samples" | "custom">("custom");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    employeeId: newEmployeeId(),
    firstNameTh: "ณัฐพล",
    lastNameTh: "ใจดี",
    nickname: "นัท",
    email: "nut.jaidee@example.com",
    phone: "089-123-4567",
    departmentId: "SALES",
  });

  const selectedDept =
    DEPARTMENTS.find((d) => d.id === form.departmentId) ?? DEPARTMENTS[0];

  async function handleImportSamples() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/manpower", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Demo-User": demoUser },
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
        employeeId: form.employeeId,
        firstNameTh: form.firstNameTh.trim(),
        lastNameTh: form.lastNameTh.trim(),
        nickname: form.nickname.trim(),
        email: form.email.trim(),
        phone: form.phone,
        // ระบบผูกข้อมูลตำแหน่ง/ฝ่าย/สถานที่ตามฝ่ายที่ทดลองงานอัตโนมัติ (วันเริ่มงาน HR จะเลือกตอนกดยืนยันอีกที)
        employmentType: "permanent",
        startDate: addDaysIso(14),
        positionCode: selectedDept.positionCode,
        orgUnitCode: selectedDept.orgUnitCode,
        locationCode: selectedDept.locationCode,
        managerEmail: selectedDept.managerEmail,
        manpowerRequestNo: `MP-2026-${Math.floor(100 + Math.random() * 900)}`,
        titleTh: "คุณ",
        gender: "other",
        hiredDate: addDaysIso(0),
      };
      const res = await fetch("/api/manpower", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Demo-User": demoUser },
        body: JSON.stringify({ mode: "custom", payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "รับข้อมูลพนักงานใหม่ไม่สำเร็จ");
      onImported(
        `รับข้อมูล "${form.firstNameTh}" (${selectedDept.label}) จาก Manpower แล้ว · กดยืนยันเพื่อเลือกวันเริ่มงาน`
      );
      setForm((prev) => ({ ...prev, employeeId: newEmployeeId() }));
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
              รับข้อมูลพนักงานใหม่จาก Manpower
            </Typography>
            <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
              จำลองข้อมูลที่ส่งมาจาก Manpower · ผูกอุปกรณ์อัตโนมัติตามฝ่ายที่เข้าทดลองงาน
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
              { id: "custom", label: "รับพนักงานใหม่ (ระบุฝ่าย)" },
              { id: "samples", label: "ชุดตัวอย่าง Demo (3 คน)" },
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
                desc: "ฝ่ายพัฒนาระบบ · อุปกรณ์พื้นฐาน 5 รายการ",
              },
              {
                name: "บีม หน้างาน (EMP-DEMO-0002)",
                desc: "ฝ่ายวิศวกร / ก่อสร้าง · อุปกรณ์พื้นฐาน 5 รายการ + ชุดเซฟตี้ (PPE)",
              },
              {
                name: "ฟ้า ฝึกงาน (EMP-DEMO-0003)",
                desc: "ฝ่ายการตลาด · นักศึกษาฝึกงาน",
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
              <Grid size={{ xs: 12, sm: 5 }}>
                <TextField
                  label="ชื่อเล่น"
                  fullWidth
                  size="small"
                  value={form.nickname}
                  onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 7 }}>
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
              <Grid size={{ xs: 12 }}>
                <TextField
                  select
                  required
                  label="ฝ่ายที่เข้าทดลองงาน"
                  fullWidth
                  size="small"
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  {DEPARTMENTS.map((dept) => (
                    <MenuItem key={dept.id} value={dept.id}>
                      {dept.label} · {dept.positionLabel}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            {/* Auto-Linked Equipment Preview based on Selected Department */}
            <Paper
              variant="outlined"
              sx={{
                mt: 2.25,
                p: 2.25,
                borderRadius: "18px",
                bgcolor: isDark
                  ? "rgba(212, 175, 55, 0.05)"
                  : "rgba(13, 37, 69, 0.025)",
                borderColor: isDark
                  ? "rgba(212, 175, 55, 0.22)"
                  : "rgba(13, 37, 69, 0.1)",
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={1}
                sx={{ mb: 1.5 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: "8px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      bgcolor: isDark
                        ? "rgba(212, 175, 55, 0.16)"
                        : "rgba(200, 155, 60, 0.14)",
                      color: isDark ? "#F0D588" : "#A67C21",
                    }}
                  >
                    <PackageCheck size={15} />
                  </Box>
                  <Typography
                    sx={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      letterSpacing: "0.005em",
                      color: isDark ? "#FFFFFF" : "#0D2545",
                    }}
                  >
                    รายการจัดเตรียมอัตโนมัติ
                  </Typography>
                </Stack>
                <Chip
                  size="small"
                  label={selectedDept.label}
                  sx={{
                    height: 24,
                    fontSize: 11.5,
                    fontWeight: 600,
                    letterSpacing: "0.01em",
                    bgcolor: isDark
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(13,37,69,0.07)",
                    color: isDark ? "#F0D588" : "#0D2545",
                  }}
                />
              </Stack>

              <Grid container spacing={1} sx={{ mb: selectedDept.extraGear.length ? 1.5 : 0 }}>
                {CORE_EQUIPMENT.map((item) => (
                  <Grid key={item} size={{ xs: 12, sm: 6 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CheckCircle2
                        size={14}
                        color={isDark ? "#E6C567" : "#C89B3C"}
                        style={{ flexShrink: 0 }}
                      />
                      <Typography
                        sx={{
                          fontSize: 12.5,
                          fontWeight: 400,
                          lineHeight: 1.5,
                          letterSpacing: "0.01em",
                          color: "text.primary",
                        }}
                      >
                        {item}
                      </Typography>
                    </Stack>
                  </Grid>
                ))}
              </Grid>

              {selectedDept.extraGear.length > 0 && (
                <Box
                  sx={{
                    pt: 1.35,
                    borderTop: "1px dashed",
                    borderColor: isDark
                      ? "rgba(255,255,255,0.1)"
                      : "rgba(13,37,69,0.12)",
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    flexWrap="wrap"
                    gap={0.85}
                  >
                    <Typography
                      sx={{
                        fontSize: 11.5,
                        fontWeight: 500,
                        letterSpacing: "0.01em",
                        color: "text.secondary",
                        mr: 0.25,
                      }}
                    >
                      เฉพาะฝ่ายนี้:
                    </Typography>
                    {selectedDept.extraGear.map((extra) => (
                      <Chip
                        key={extra}
                        size="small"
                        label={`+ ${extra}`}
                        sx={{
                          height: 26,
                          px: 0.5,
                          fontSize: 12,
                          fontWeight: 500,
                          letterSpacing: "0.01em",
                          bgcolor: "#0D2545",
                          color: "#F5DF99",
                        }}
                      />
                    ))}
                  </Stack>
                </Box>
              )}

              <Typography
                sx={{
                  mt: 1.5,
                  fontSize: 12,
                  fontWeight: 400,
                  lineHeight: 1.55,
                  letterSpacing: "0.01em",
                  color: "text.secondary",
                }}
              >
                หมายเหตุ: HR จะกำหนดวันเริ่มงานอีกครั้งตอนกดยืนยันสร้างแผน 119 วัน
              </Typography>
            </Paper>

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              size="large"
              disabled={loading}
              startIcon={<UserPlus size={16} />}
              sx={{ mt: 2.25, py: 1.35 }}
            >
              {loading ? "กำลังรับข้อมูล..." : "รับข้อมูลจาก Manpower"}
            </Button>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
