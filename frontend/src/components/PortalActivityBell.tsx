"use client";

import React, { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, IconButton, Popover, Stack, Typography } from "@mui/material";
import {
  Award,
  Bell,
  CalendarClock,
  CheckCircle2,
  PartyPopper,
  RotateCcw,
  Send,
  UserCheck,
} from "lucide-react";
import { formatThaiDateTime } from "@/lib/api";
import { AMBER, BLUE, GRAY, GREEN, ROSE, type Tone } from "@/lib/tones";
import type { PortalActivity } from "@/lib/types";

const STYLES: Record<string, { tone: Tone; Icon: typeof Bell }> = {
  doc_sent: { tone: GRAY, Icon: Send },
  doc_approved: { tone: GREEN, Icon: CheckCircle2 },
  doc_rejected: { tone: ROSE, Icon: RotateCcw },
  task_done: { tone: BLUE, Icon: CheckCircle2 },
  status_preboarding: { tone: GREEN, Icon: UserCheck },
  status_onboarding: { tone: GREEN, Icon: PartyPopper },
  status_probation_extended: { tone: AMBER, Icon: CalendarClock },
  status_passed: { tone: GREEN, Icon: Award },
  start_changed: { tone: AMBER, Icon: CalendarClock },
};

const seenKey = (employeeId: string) => `c2c-onboarding:portal-seen:${employeeId}`;

interface Props {
  employeeId: string;
  /** ไม่มี = ฐานข้อมูลยังเป็นรุ่นเก่า */
  activity?: PortalActivity[];
  lightPhone: boolean;
  onOpenDocs: () => void;
}

/** กระดิ่งในพอร์ทัล: ความเคลื่อนไหวล่าสุด พร้อมจำนวนที่ยังไม่ได้อ่านในเครื่องนี้ */
export function PortalActivityBell({ employeeId, activity, lightPhone, onOpenDocs }: Props) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  // เวลาของเรื่องล่าสุดที่อ่านแล้ว (ms) · null = ยังไม่ได้อ่านจากเครื่อง
  const [seenAt, setSeenAt] = useState<number | null>(null);
  // จุด "ใหม่" ในรายการยังอยู่จนกว่าจะปิดหน้าต่าง
  const [seenBefore, setSeenBefore] = useState(0);

  const items = activity ?? [];
  const newest = items.length > 0 ? Date.parse(items[0].at) : 0;
  const isNew = (a: PortalActivity, since: number) =>
    a.kind !== "doc_sent" && Date.parse(a.at) > since;

  useEffect(() => {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(seenKey(employeeId))) || 0;
    } catch {
      // เบราว์เซอร์ปิด storage: นับเป็นยังไม่อ่าน
    }
    setSeenAt(saved);
  }, [employeeId]);

  // เปิดดูอยู่ = อ่านแล้ว รวมเรื่องที่เพิ่งเข้ามา
  useEffect(() => {
    if (!open || newest === 0) return;
    setSeenAt(newest);
    try {
      localStorage.setItem(seenKey(employeeId), String(newest));
    } catch {
      // จำไว้แค่ในหน้านี้
    }
  }, [open, newest, employeeId]);

  const unread = seenAt === null ? 0 : items.filter((a) => isNew(a, seenAt)).length;
  const strong = lightPhone ? "#604320" : "#FFFFFF";
  const muted = lightPhone ? "#756C63" : "#B1A79B";

  return (
    <>
      <IconButton
        ref={buttonRef}
        size="small"
        aria-label={unread > 0 ? `แจ้งเตือน ใหม่ ${unread} เรื่อง` : "แจ้งเตือน"}
        onClick={() => {
          setSeenBefore(seenAt ?? 0);
          setOpen(true);
        }}
        sx={{
          position: "relative",
          width: 32,
          height: 32,
          bgcolor: lightPhone ? "#FFFFFF" : "rgba(255,255,255,0.1)",
          color: strong,
          border: lightPhone ? "1px solid rgba(96, 67, 32,0.1)" : "none",
        }}
      >
        <Bell size={14} />
        {unread > 0 && (
          <Box
            component="span"
            className="tabular-nums"
            sx={{
              position: "absolute",
              top: -5,
              right: -5,
              minWidth: 17,
              height: 17,
              px: "4px",
              borderRadius: 99,
              display: "grid",
              placeItems: "center",
              bgcolor: "#D9363E",
              color: "#FFF",
              fontSize: 10,
              fontWeight: 700,
              lineHeight: 1,
            }}
          >
            {unread > 9 ? "9+" : unread}
          </Box>
        )}
      </IconButton>

      <Popover
        open={open}
        anchorEl={() => buttonRef.current}
        onClose={() => setOpen(false)}
        // ชิดขอบขวาของแถวปุ่ม (กระดิ่ง + อีก 2 ปุ่ม) ไม่ให้ล้นกรอบมือถือทางซ้าย
        anchorOrigin={{ vertical: "bottom", horizontal: 108 }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 316,
              maxWidth: "calc(100vw - 32px)",
              maxHeight: 440,
              borderRadius: "20px",
              p: 1,
              bgcolor: lightPhone ? "#FFFFFF" : "#412D16",
              backgroundImage: "none",
              color: strong,
            },
          },
        }}
      >
        <Typography sx={{ px: 1, py: 0.75, fontSize: 14, fontWeight: 700 }}>
          ความเคลื่อนไหวล่าสุด
        </Typography>
        {items.length === 0 ? (
          <Typography sx={{ px: 1, pb: 1.5, fontSize: 12.5, color: muted }}>
            {activity ? "ยังไม่มีความเคลื่อนไหว" : "ยังแสดงแจ้งเตือนไม่ได้ ระบบรออัปเดตฐานข้อมูล"}
          </Typography>
        ) : (
          items.map((a) => {
            const { tone, Icon } = STYLES[a.kind] ?? { tone: GRAY, Icon: Bell };
            const fresh = isNew(a, seenBefore);
            const body = (
              <>
                <Box
                  sx={{
                    width: 30,
                    height: 30,
                    flexShrink: 0,
                    borderRadius: "10px",
                    display: "grid",
                    placeItems: "center",
                    bgcolor: lightPhone ? tone.bg : tone.darkBg,
                    color: lightPhone ? tone.fg : tone.darkFg,
                  }}
                >
                  <Icon size={15} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: fresh ? 700 : 500, color: strong }}>
                    {a.title}
                  </Typography>
                  {a.detail && (
                    <Typography sx={{ fontSize: 12, color: lightPhone ? tone.fg : tone.darkFg }}>
                      {a.detail}
                    </Typography>
                  )}
                  <Typography className="tabular-nums" sx={{ fontSize: 11, color: muted }}>
                    {formatThaiDateTime(a.at)}
                  </Typography>
                </Box>
                {fresh && (
                  <Box
                    component="span"
                    aria-label="ใหม่"
                    sx={{ mt: 0.75, width: 8, height: 8, flexShrink: 0, borderRadius: "50%", bgcolor: "#E5484D" }}
                  />
                )}
              </>
            );
            const rowSx = {
              width: "100%",
              display: "flex",
              alignItems: "flex-start",
              gap: 1.25,
              p: 1,
              borderRadius: "14px",
              textAlign: "left",
            } as const;
            return a.kind.startsWith("doc_") ? (
              <ButtonBase
                key={a.id}
                sx={rowSx}
                onClick={() => {
                  setOpen(false);
                  onOpenDocs();
                }}
              >
                {body}
              </ButtonBase>
            ) : (
              <Stack key={a.id} sx={{ ...rowSx, flexDirection: "row" }}>
                {body}
              </Stack>
            );
          })
        )}
      </Popover>
    </>
  );
}
