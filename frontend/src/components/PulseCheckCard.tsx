"use client";

import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  InputBase,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { CheckCircle2, HeartPulse, SendHorizontal, ShieldAlert } from "lucide-react";
import { formatThaiDateTime } from "@/lib/api";
import type { PortalHomeData } from "@/lib/types";

interface PulseCheckCardProps {
  pulse: PortalHomeData["pulse"];
  lightSurface: boolean;
  compact?: boolean;
  onSubmit: (payload: {
    checkpointCode?: string;
    moodScore: 1 | 2 | 3;
    comment: string;
  }) => Promise<void>;
}

const MOOD_OPTIONS: Array<{
  score: 3 | 2 | 1;
  emoji: string;
  label: string;
  sublabel: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}> = [
  {
    score: 3,
    emoji: "😊",
    label: "สบายดี",
    sublabel: "ปรับตัวราบรื่น",
    activeBg: "rgba(34, 197, 94, 0.16)",
    activeBorder: "#22C55E",
    activeText: "#15803D",
  },
  {
    score: 2,
    emoji: "😐",
    label: "เฉยๆ / พอไหว",
    sublabel: "กำลังเรียนรู้",
    activeBg: "rgba(212, 175, 55, 0.2)",
    activeBorder: "#C89B3C",
    activeText: "#9A7422",
  },
  {
    score: 1,
    emoji: "😟",
    label: "กังวล / อยากให้ช่วย",
    sublabel: "แจ้ง HR & หัวหน้า",
    activeBg: "rgba(229, 72, 77, 0.16)",
    activeBorder: "#E5484D",
    activeText: "#C92A32",
  },
];

export function PulseCheckCard({
  pulse,
  lightSurface,
  compact = false,
  onSubmit,
}: PulseCheckCardProps) {
  const checkpoint = pulse?.currentCheckpoint;
  const latest = pulse?.latest ?? null;
  const sameCheckpoint =
    latest && checkpoint ? latest.checkpointCode === checkpoint.code : false;

  const [selectedMood, setSelectedMood] = useState<1 | 2 | 3 | null>(
    sameCheckpoint && latest && [1, 2, 3].includes(latest.moodScore)
      ? (latest.moodScore as 1 | 2 | 3)
      : null
  );
  const [comment, setComment] = useState(
    sameCheckpoint && latest?.comment ? latest.comment : ""
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (sameCheckpoint && latest && [1, 2, 3].includes(latest.moodScore)) {
      setSelectedMood(latest.moodScore as 1 | 2 | 3);
      setComment(latest.comment ?? "");
    }
  }, [sameCheckpoint, latest?.id, latest?.moodScore, latest?.comment]);

  const strongColor = lightSurface ? "#604320" : "#F5F3EE";
  const mutedColor = lightSurface ? "#70685E" : "#B1A79B";
  const cardSx = compact
    ? {
        bgcolor: lightSurface ? "#FFFFFF" : "#442F17",
        backgroundImage: "none",
        backdropFilter: "none",
        border: lightSurface
          ? "1px solid rgba(96, 67, 32,0.08)"
          : "1px solid rgba(212,175,55,0.18)",
        boxShadow: lightSurface
          ? "0 4px 16px -4px rgba(96, 67, 32,0.06)"
          : "0 8px 24px -8px rgba(0,0,0,0.45)",
      }
    : {};

  async function handleSave() {
    if (!selectedMood || busy) return;
    setBusy(true);
    try {
      await onSubmit({
        checkpointCode: checkpoint?.code,
        moodScore: selectedMood,
        comment: comment.trim(),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Paper
      variant={compact ? undefined : "outlined"}
      sx={{
        p: compact ? 2 : 2.5,
        borderRadius: compact ? "24px" : "22px",
        ...cardSx,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{ mb: 1.5 }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <Box
            sx={{
              width: compact ? 30 : 34,
              height: compact ? 30 : 34,
              borderRadius: "10px",
              bgcolor:
                selectedMood === 1
                  ? "rgba(229,72,77,0.16)"
                  : lightSurface
                  ? "rgba(96, 67, 32,0.08)"
                  : "rgba(212,175,55,0.18)",
              color:
                selectedMood === 1
                  ? "#E5484D"
                  : lightSurface
                  ? "#604320"
                  : "#F0D588",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <HeartPulse size={compact ? 16 : 18} />
          </Box>
          <Box>
            <Typography
              sx={{
                fontSize: compact ? 13.5 : 15,
                fontWeight: 700,
                color: strongColor,
                lineHeight: 1.25,
              }}
            >
              เช็กอินความรู้สึก (Pulse Check)
            </Typography>
            <Typography sx={{ fontSize: compact ? 11 : 12, color: mutedColor }}>
              {checkpoint?.question ?? "ตอนนี้รู้สึกอย่างไรกับงานใหม่?"}
            </Typography>
          </Box>
        </Stack>

        {checkpoint && (
          <Chip
            size="small"
            label={checkpoint.name}
            sx={{
              height: 22,
              fontSize: 10.5,
              fontWeight: 700,
              bgcolor: lightSurface
                ? "rgba(96, 67, 32,0.07)"
                : "rgba(212,175,55,0.18)",
              color: lightSurface ? "#604320" : "#F5DF99",
            }}
          />
        )}
      </Stack>

      {/* 3 Mood Options */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: compact ? 0.85 : 1.25,
        }}
      >
        {MOOD_OPTIONS.map((opt) => {
          const active = selectedMood === opt.score;
          return (
            <ButtonBase
              key={opt.score}
              onClick={() => setSelectedMood(opt.score)}
              sx={{
                p: compact ? 1.15 : 1.5,
                borderRadius: "16px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                fontFamily: "inherit",
                bgcolor: active
                  ? opt.activeBg
                  : lightSurface
                  ? "rgba(96, 67, 32,0.035)"
                  : "rgba(255,255,255,0.04)",
                border: "1.5px solid",
                borderColor: active
                  ? opt.activeBorder
                  : lightSurface
                  ? "rgba(96, 67, 32,0.08)"
                  : "rgba(255,255,255,0.1)",
                transition:
                  "transform 160ms ease, border-color 160ms ease, background-color 160ms ease",
                "&:hover": {
                  transform: "translateY(-1px)",
                  borderColor: opt.activeBorder,
                },
              }}
            >
              <Typography sx={{ fontSize: compact ? 22 : 26, lineHeight: 1.1 }}>
                {opt.emoji}
              </Typography>
              <Typography
                sx={{
                  mt: 0.6,
                  fontSize: compact ? 11.5 : 12.5,
                  fontWeight: 700,
                  color: active
                    ? lightSurface
                      ? opt.activeText
                      : "#FFFFFF"
                    : strongColor,
                  lineHeight: 1.2,
                }}
              >
                {opt.label}
              </Typography>
              {!compact && (
                <Typography
                  sx={{ mt: 0.25, fontSize: 11, color: mutedColor }}
                >
                  {opt.sublabel}
                </Typography>
              )}
            </ButtonBase>
          );
        })}
      </Box>

      {/* Optional Comment + Submit */}
      {selectedMood !== null && (
        <Stack spacing={1.1} sx={{ mt: 1.5 }}>
          {selectedMood === 1 && (
            <Stack
              direction="row"
              spacing={0.85}
              alignItems="center"
              sx={{
                px: 1.4,
                py: 0.9,
                borderRadius: "12px",
                bgcolor: lightSurface
                  ? "rgba(229,72,77,0.09)"
                  : "rgba(229,72,77,0.18)",
                color: lightSurface ? "#B4232A" : "#FCA5A5",
              }}
            >
              <ShieldAlert size={15} style={{ flexShrink: 0 }} />
              <Typography sx={{ fontSize: 11.5, fontWeight: 600 }}>
                ทีม HR และหัวหน้างานจะได้รับสัญญาณเตือนเพื่อรีบเข้ามาช่วยเหลือคุณทันทีครับ
              </Typography>
            </Stack>
          )}

          <Stack
            direction={{ xs: "column", sm: compact ? "column" : "row" }}
            spacing={1}
            alignItems={{ xs: "stretch", sm: compact ? "stretch" : "center" }}
          >
            <InputBase
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                selectedMood === 1
                  ? "บอกสั้นๆ ว่าติดขัดเรื่องไหน พี่ HR จะรีบช่วยครับ..."
                  : "ฝากโน้ตสั้นๆ ถึงพี่ HR หรือ Buddy (ไม่บังคับ)"
              }
              sx={{
                flex: 1,
                px: 1.5,
                py: 0.8,
                fontSize: 12.5,
                borderRadius: "12px",
                bgcolor: lightSurface
                  ? "rgba(96, 67, 32,0.045)"
                  : "rgba(255,255,255,0.07)",
                border: lightSurface
                  ? "1px solid rgba(96, 67, 32,0.1)"
                  : "1px solid rgba(255,255,255,0.12)",
                color: strongColor,
              }}
            />
            <Button
              size="small"
              variant="contained"
              disabled={busy}
              endIcon={<SendHorizontal size={14} />}
              onClick={handleSave}
              sx={{
                height: 36,
                px: 2,
                flexShrink: 0,
                fontSize: 12,
                ...(selectedMood === 1
                  ? {
                      bgcolor: "#D9363E",
                      color: "#FFF",
                      "&:hover": { bgcolor: "#B91C1C" },
                    }
                  : {
                      background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                      color: "#362612",
                      "&:hover": {
                        background: "linear-gradient(90deg, #F0D588, #D4AF37)",
                      },
                    }),
              }}
            >
              {busy
                ? "กำลังส่ง..."
                : sameCheckpoint
                ? "อัปเดตความรู้สึก"
                : "ส่งความรู้สึก"}
            </Button>
          </Stack>
        </Stack>
      )}

      {/* Latest Saved Status Footer */}
      {latest && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={0.75}
          sx={{
            mt: 1.4,
            pt: 1.2,
            borderTop: "1px solid",
            borderColor: lightSurface
              ? "rgba(96, 67, 32,0.08)"
              : "rgba(255,255,255,0.1)",
          }}
        >
          <Stack direction="row" spacing={0.65} alignItems="center">
            <CheckCircle2
              size={14}
              color={
                latest.followUpStatus === "needed" ? "#E5484D" : "#3F8F5F"
              }
            />
            <Typography sx={{ fontSize: 11.5, color: mutedColor }}>
              บันทึกล่าสุด ({latest.checkpointName}):{" "}
              <strong style={{ color: strongColor }}>
                {latest.moodScore === 3
                  ? "😊 สบายดี"
                  : latest.moodScore === 2
                  ? "😐 พอไหว"
                  : "😟 กังวล / ขอความช่วยเหลือ"}
              </strong>
              {latest.followUpStatus === "needed"
                ? " · ส่งธงเตือนถึง HR แล้ว"
                : latest.followUpStatus === "resolved" ||
                  latest.followUpStatus === "contacted"
                ? " · HR ติดต่อดูแลแล้ว ✓"
                : ""}
            </Typography>
          </Stack>
          <Typography className="tabular-nums" sx={{ fontSize: 11, color: mutedColor }}>
            {formatThaiDateTime(latest.respondedAt)}
          </Typography>
        </Stack>
      )}
    </Paper>
  );
}
