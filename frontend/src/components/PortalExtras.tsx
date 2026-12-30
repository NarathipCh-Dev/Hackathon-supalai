"use client";

import React, { useRef, useState } from "react";
import { Alert, Box, Button, Collapse, Paper, Stack, TextField, Typography, type SxProps, type Theme } from "@mui/material";
import { Car, CheckCircle2, Circle, FileSignature, LifeBuoy, Mail, Phone } from "lucide-react";
import { DocStatusChip } from "@/components/DocStatusChip";
import { formatThaiDate } from "@/lib/api";
import type { PortalHomeData } from "@/lib/types";

/** สีของการ์ด: พอร์ทัลมือถือมีธีมของตัวเอง ส่วนหน้าเว็บใช้ธีมของ MUI */
export interface PortalLook {
  dark: boolean;
  cardSx?: SxProps<Theme>;
}

const colors = (dark: boolean) => ({
  strong: dark ? "#FFFFFF" : "#0D2545",
  muted: dark ? "rgba(255,255,255,0.72)" : "#5C697C",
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

/** เอกสารฉบับจริงที่ต้องนำมาในวันเริ่มงาน แยกเป็นที่ต้องลงนาม กับที่อัปโหลดสำเนาไว้ก่อน (wide = หน้าเว็บจอคอม) */
export function BringOriginalsCard({ data, dark, cardSx, wide = false }: { data: PortalHomeData; wide?: boolean } & PortalLook) {
  const c = colors(dark);
  const onsite = data.onsiteDocuments ?? [];
  const copies = (data.documents ?? []).filter((d) => d.mode === "copy_then_original");
  if (!onsite.length && !copies.length) return null;
  const size = wide ? 15 : 13.5;
  const group = (title: string, items: Array<{ key: string; name: string; done: boolean }>) =>
    items.length > 0 && (
      <Box>
        <Typography sx={{ fontSize: wide ? 13.5 : 12.5, fontWeight: 600, color: c.gold }}>{title}</Typography>
        <Box
          component="ul"
          sx={{ m: 0, mt: 0.75, p: 0, listStyle: "none", display: "grid", columnGap: 3, rowGap: 0.75, gridTemplateColumns: wide ? { xs: "1fr", sm: "1fr 1fr" } : "1fr" }}
        >
          {items.map((d) => (
            <Stack key={d.key} component="li" direction="row" spacing={1} alignItems="flex-start">
              <Box sx={{ display: "flex", flexShrink: 0, pt: "3px", color: d.done ? (dark ? "#A9DDBB" : "#2F6B45") : "#C89B3C" }}>
                {d.done ? <CheckCircle2 size={size + 1} /> : <Circle size={size + 1} />}
              </Box>
              <Typography sx={{ fontSize: size, color: c.strong }}>
                {d.name}
                {d.done && <Box component="span" sx={{ fontSize: size - 2, color: c.muted }}> (ได้รับแล้ว)</Box>}
              </Typography>
            </Stack>
          ))}
        </Box>
      </Box>
    );
  return (
    <Paper variant="outlined" sx={{ ...cardBase, ...(wide && { p: 3, borderRadius: "24px" }), ...(cardSx as object) }}>
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <FileSignature size={wide ? 24 : 20} color="#C89B3C" style={{ flexShrink: 0, marginTop: 2 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: wide ? 18 : 15, fontWeight: 700, lineHeight: 1.4, color: c.strong }}>
            เอกสารฉบับจริงที่ต้องนำมาในวันเริ่มงาน
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: wide ? 14 : 12.5, color: c.muted }}>
            กรุณานำมาแสดงต่อฝ่ายทรัพยากรบุคคล ในวันที่ {formatThaiDate(data.startDate)}
          </Typography>
          <Stack spacing={1.75} sx={{ mt: 2 }}>
            {group("ลงนามที่ฝ่ายทรัพยากรบุคคล (ไม่รับทางออนไลน์)", onsite.map((d) => ({ key: d.code, name: d.name, done: d.done })))}
            {group(
              "อัปโหลดสำเนาล่วงหน้า และนำฉบับจริงมาแสดง",
              copies.map((d) => ({ key: d.code ?? d.name, name: d.name.replace(/^สำเนา/, ""), done: Boolean(d.originalReceivedAt) }))
            )}
          </Stack>
        </Box>
      </Stack>
    </Paper>
  );
}

/** ไม่บังคับ: ขอใช้ที่จอดรถ ส่งทะเบียนรถกับสำเนาทะเบียนรถ */
export function ParkingRequestCard({
  data,
  employeeId,
  dark,
  cardSx,
  wide = false,
  onSent,
}: { data: PortalHomeData; employeeId: string; wide?: boolean; onSent: () => Promise<void> | void } & PortalLook) {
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
    ? `ที่จอดรถพร้อมใช้งานแล้ว · ทะเบียน ${parking.plate}`
    : status === "approved"
    ? `อนุมัติแล้ว ฝ่ายธุรการกำลังจัดเตรียมที่จอดรถ · ทะเบียน ${parking.plate}`
    : status === "rejected"
    ? `กรุณาส่งเอกสารใหม่: ${parking.rejectReason ?? ""}`
    : status === "not_submitted"
    ? "หากต้องการนำรถมาจอดที่บริษัท กรุณาแจ้งทะเบียนรถและแนบสำเนาทะเบียนรถ"
    : `อยู่ระหว่างการตรวจสอบโดยฝ่ายทรัพยากรบุคคล · ทะเบียน ${parking.plate}`;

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
    <Paper
      variant="outlined"
      sx={{
        ...cardBase,
        ...(wide && { p: 3, borderRadius: "24px" }),
        ...(cardSx as object),
        // พื้นทองอ่อนให้เด่นกว่าการ์ดเอกสารรอบ ๆ เฉพาะตอนที่ยังรอน้องยื่นคำขอ
        ...(canSend && {
          border: "1.5px solid #C89B3C",
          background: dark ? "rgba(212,175,55,0.14)" : "linear-gradient(135deg, #FFF8E4 0%, #FBEBC0 100%)",
        }),
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <Box
          sx={{
            width: wide ? 48 : 40,
            height: wide ? 48 : 40,
            flexShrink: 0,
            borderRadius: "14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #E6C567, #C89B3C)",
            color: "#08182E",
          }}
        >
          <Car size={wide ? 26 : 22} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
            <Typography sx={{ fontSize: wide ? 18 : 15, fontWeight: 700, lineHeight: 1.4, color: c.strong }}>
              ขอใช้ที่จอดรถ <Box component="span" sx={{ fontWeight: 500, fontSize: wide ? 14 : 12.5, color: c.muted }}>(ไม่บังคับ)</Box>
            </Typography>
            {status !== "not_submitted" && <DocStatusChip status={status} dark={dark} />}
          </Stack>
          <Typography sx={{ mt: 0.25, fontSize: wide ? 14 : 12.5, color: c.muted }}>{text}</Typography>
          {canSend && !open && (
            <Button
              variant="contained"
              onClick={() => {
                setPlate(parking.plate ?? "");
                setOpen(true);
              }}
              sx={{
                mt: 1.75,
                height: wide ? 42 : 38,
                px: 2.5,
                borderRadius: 99,
                fontSize: wide ? 14 : 13,
                bgcolor: dark ? "#E6C567" : "#0D2545",
                color: dark ? "#08182E" : "#FFFFFF",
                "&:hover": { bgcolor: dark ? "#F0D588" : "#16355F" },
              }}
            >
              ยื่นคำขอที่จอดรถ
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
                  {busy ? "กำลังส่ง..." : "ส่งคำขอ"}
                </Button>
              </Stack>
            </Stack>
          </Collapse>
        </Box>
      </Stack>
    </Paper>
  );
}
