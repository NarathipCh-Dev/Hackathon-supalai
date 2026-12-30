"use client";

import React, { useRef, useState } from "react";
import { Alert, Box, Button, Collapse, Paper, Stack, TextField, Typography, type SxProps, type Theme } from "@mui/material";
import { Car, FileSignature, LifeBuoy, Mail, Phone } from "lucide-react";
import { DocStatusChip } from "@/components/DocStatusChip";
import { formatThaiDate } from "@/lib/api";
import type { PortalHomeData } from "@/lib/types";

/** สีของการ์ด: พอร์ทัลมือถือมีธีมของตัวเอง ส่วนหน้าเว็บใช้ธีมของ MUI */
export interface PortalLook {
  dark: boolean;
  cardSx?: SxProps<Theme>;
}

const colors = (dark: boolean) => ({
  strong: dark ? "#FFFFFF" : "#604320",
  muted: dark ? "rgba(255,255,255,0.72)" : "#6F665C",
  gold: dark ? "#E6C567" : "#80590F",
});

const cardBase = { p: 2, borderRadius: "20px" };

/** เจอปัญหา? ติดต่อหัวหน้างาน */
export function ContactManagerCard({ data, dark, cardSx }: { data: PortalHomeData } & PortalLook) {
  const c = colors(dark);
  const contact = data.managerContact;
  if (!data.manager) return null;
  const linkSx = { borderRadius: 99, borderColor: c.gold, color: c.strong, fontSize: 12.5 };
  return (
    <Paper variant="outlined" sx={{ ...cardBase, ...(cardSx as object) }}>
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <LifeBuoy size={20} color="#C89B3C" style={{ flexShrink: 0, marginTop: 2 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700, color: c.strong }}>
            เจอปัญหา? ติดต่อหัวหน้างาน
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12.5, color: c.muted }}>{data.manager}</Typography>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.25 }}>
            {contact?.phone && (
              <Button size="small" variant="outlined" component="a" href={`tel:${contact.phone}`} startIcon={<Phone size={14} />} sx={linkSx}>
                โทร {contact.phone}
              </Button>
            )}
            {contact?.email && (
              <Button
                size="small"
                variant="outlined"
                component="a"
                href={`mailto:${contact.email}?subject=${encodeURIComponent(`ขอความช่วยเหลือจาก ${data.name}`)}`}
                startIcon={<Mail size={14} />}
                sx={linkSx}
              >
                ส่งอีเมล
              </Button>
            )}
          </Stack>
        </Box>
      </Stack>
    </Paper>
  );
}

/** เอกสารที่ส่งออนไลน์ไม่ได้ + ตัวจริงที่ต้องนำมาวันเริ่มงาน */
export function BringOriginalsCard({ data, dark, cardSx }: { data: PortalHomeData } & PortalLook) {
  const c = colors(dark);
  const onsite = data.onsiteDocuments ?? [];
  const copies = (data.documents ?? []).filter((d) => d.mode === "copy_then_original");
  if (!onsite.length && !copies.length) return null;
  const row = (key: string, name: string, note: string, done: boolean) => (
    <Stack key={key} direction="row" justifyContent="space-between" alignItems="baseline" spacing={1.5}>
      <Typography sx={{ fontSize: 13, fontWeight: 600, color: c.strong }}>{name}</Typography>
      <Typography sx={{ fontSize: 12, flexShrink: 0, color: done ? (dark ? "#A9DDBB" : "#2F6B45") : c.gold }}>
        {done ? "HR ได้รับแล้ว" : note}
      </Typography>
    </Stack>
  );
  return (
    <Paper variant="outlined" sx={{ ...cardBase, ...(cardSx as object) }}>
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <FileSignature size={20} color="#C89B3C" style={{ flexShrink: 0, marginTop: 2 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700, color: c.strong }}>
            นำตัวจริงมาวันเริ่มงาน {formatThaiDate(data.startDate)}
          </Typography>
          <Stack spacing={0.85} sx={{ mt: 1.25 }}>
            {onsite.map((d) => row(d.code, d.name, "ส่งออนไลน์ไม่ได้ เซ็นที่ HR", d.done))}
            {copies.map((d) => row(d.code ?? d.name, d.name, "อัปโหลดสำเนาก่อน", Boolean(d.originalReceivedAt)))}
          </Stack>
        </Box>
      </Stack>
    </Paper>
  );
}

/** ไม่บังคับ: ถ้าจะเอารถมาจอด ส่งทะเบียนรถกับสำเนาทะเบียนรถ */
export function ParkingRequestCard({
  data,
  employeeId,
  dark,
  cardSx,
  onSent,
}: { data: PortalHomeData; employeeId: string; onSent: () => Promise<void> | void } & PortalLook) {
  const c = colors(dark);
  const parking = data.parking;
  const [open, setOpen] = useState(false);
  const [plate, setPlate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  if (!parking) return null;

  const status = parking.status;
  const canSend = status === "not_submitted" || status === "rejected";
  const text = parking.ready
    ? `ที่จอดพร้อมแล้ว · ทะเบียน ${parking.plate}`
    : status === "approved"
    ? `HR อนุมัติแล้ว ธุรการกำลังเตรียมที่จอด · ทะเบียน ${parking.plate}`
    : status === "rejected"
    ? `HR ให้ส่งใหม่: ${parking.rejectReason ?? ""}`
    : status === "not_submitted"
    ? "ถ้าไม่ได้ขับรถมา ข้ามได้เลย"
    : `รอ HR ตรวจ · ทะเบียน ${parking.plate}`;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("เลือกไฟล์สำเนาทะเบียนรถก่อน");
    setBusy(true);
    setError(null);
    try {
      const emp = encodeURIComponent(employeeId);
      const check = async (res: Response) => {
        if (res.ok) return;
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง");
      };
      await check(await fetch(`/api/portal-parking?emp=${emp}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plate }),
      }));
      await check(await fetch(`/api/portal-document?emp=${emp}&code=PARKING`, {
        method: "POST",
        headers: { "X-File-Name": encodeURIComponent(file.name) },
        body: file,
      }));
      setOpen(false);
      setFile(null);
      await onSent();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Paper variant="outlined" sx={{ ...cardBase, ...(cardSx as object) }}>
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <Car size={20} color="#C89B3C" style={{ flexShrink: 0, marginTop: 2 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
            <Typography sx={{ fontSize: 14, fontWeight: 700, color: c.strong }}>
              จะเอารถมาจอดไหม? <Box component="span" sx={{ fontWeight: 500, fontSize: 12, color: c.muted }}>(ไม่บังคับ)</Box>
            </Typography>
            {status !== "not_submitted" && <DocStatusChip status={status} dark={dark} />}
          </Stack>
          <Typography sx={{ mt: 0.25, fontSize: 12.5, color: c.muted }}>{text}</Typography>
          {canSend && !open && (
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                setPlate(parking.plate ?? "");
                setOpen(true);
              }}
              sx={{ mt: 1.25, borderRadius: 99, borderColor: c.gold, color: c.strong, fontSize: 12.5 }}
            >
              ขอที่จอดรถ
            </Button>
          )}
          <Collapse in={open && canSend}>
            <Stack component="form" spacing={1.25} sx={{ mt: 1.5 }} onSubmit={send}>
              {error && <Alert severity="error" sx={{ borderRadius: "12px" }}>{error}</Alert>}
              <TextField
                size="small"
                required
                fullWidth
                label="ทะเบียนรถ"
                placeholder="เช่น กข 1234 กรุงเทพฯ"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                sx={{ "& .MuiInputBase-root": { color: c.strong }, "& .MuiInputLabel-root": { color: c.muted } }}
              />
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <Button size="small" variant="outlined" onClick={() => fileRef.current?.click()} sx={{ borderColor: c.gold, color: c.strong }}>
                {file ? file.name : "เลือกสำเนาทะเบียนรถ (รูปหรือ PDF)"}
              </Button>
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button size="small" onClick={() => setOpen(false)} sx={{ color: c.muted }}>ยกเลิก</Button>
                <Button type="submit" size="small" variant="contained" disabled={busy}>
                  {busy ? "กำลังส่ง..." : "ส่งให้ HR"}
                </Button>
              </Stack>
            </Stack>
          </Collapse>
        </Box>
      </Stack>
    </Paper>
  );
}
