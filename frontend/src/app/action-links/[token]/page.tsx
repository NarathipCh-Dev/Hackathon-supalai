"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Divider,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CheckCircle2, Sparkles } from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { buildEvidence, evidenceField } from "@/lib/evidence";

const FIELD_SX = {
  "& .MuiInputBase-root": { color: "#FFF", bgcolor: "rgba(0,0,0,0.25)" },
  "& .MuiInputLabel-root": { color: "rgba(255,255,255,0.7)" },
  "& .MuiInputLabel-root.Mui-focused": { color: "#F0D588" },
  "& .MuiSelect-icon": { color: "rgba(255,255,255,0.7)" },
};

export default function ActionLinkPublicPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const [info, setInfo] = useState<{
    title: string;
    newHire: string;
    dueDate: string;
    code?: string | null;
    evidenceType?: string;
    status?: string;
    usedAt?: string | null;
    acknowledgedAt?: string | null;
    people?: Array<{ id: string; name: string }> | null;
  } | null>(null);
  const [actorId, setActorId] = useState("");
  const [evidenceText, setEvidenceText] = useState("");
  const [issueText, setIssueText] = useState("");
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .getActionLink(token)
      .then((res) => {
        setInfo(res);
        // ผู้รับผิดชอบคนเดียว ไม่ต้องให้เลือก
        if (res.people?.length === 1) setActorId(res.people[0].id);
      })
      .catch((err: Error) => setError(err.message));
  }, [token]);

  const field = evidenceField(info?.code, info?.evidenceType);
  const actorName = info?.people?.find((x) => x.id === actorId)?.name;
  const closed = Boolean(
    info && (info.usedAt || ["done", "skipped", "cancelled"].includes(info.status ?? ""))
  );

  // ต้องรับทราบก่อน จึงจะเห็นช่องกรอกและปุ่มปิดงาน (undefined = ฐานข้อมูลรุ่นเก่า)
  const mustAck = info?.acknowledgedAt === null;

  async function handleAcknowledge() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.acknowledgeActionLink(token, actorId || null);
      setInfo((prev) => prev && { ...prev, acknowledgedAt: res.acknowledgedAt ?? "" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    if (mustAck) return handleAcknowledge();
    setBusy(true);
    setError(null);
    try {
      await api.completeActionLink(token, actorId || null, buildEvidence(field, evidenceText));
      setDoneMsg("บันทึกงานเสร็จเรียบร้อยแล้ว ขอบคุณครับ!");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleIssue() {
    if (!issueText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.reportActionLinkIssue(token, actorId || null, issueText.trim());
      setDoneMsg("แจ้งปัญหาเรียบร้อยแล้ว ทีม HR จะติดตามต่อให้ครับ");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box
      sx={{
        position: "relative",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: 2,
        bgcolor: "#22180B",
        color: "#FFFFFF",
      }}
    >
      <Box
        aria-hidden
        sx={{
          pointerEvents: "none",
          position: "fixed",
          inset: 0,
          background:
            "radial-gradient(circle at 30% 25%, rgba(212,175,55,0.22), transparent 55%), radial-gradient(circle at 75% 75%, rgba(135, 95, 45,0.42), transparent 55%)",
        }}
      />

      <Paper
        sx={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          maxWidth: 448,
          p: 3.5,
          borderRadius: "30px",
          background: "#453017 !important", // ธีมสว่างใส่พื้นขาวทับ ทำให้ตัวหนังสือขาวอ่านไม่ออก
          color: "#FFFFFF",
          border: "1px solid rgba(240, 213, 136, 0.24)",
          backdropFilter: "blur(24px)",
          boxShadow: "0 30px 70px -14px rgba(0,0,0,0.8)",
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Avatar
            sx={{
              width: 38,
              height: 38,
              background: "linear-gradient(135deg, #F0D588, #C89B3C)",
              color: "#362612",
            }}
          >
            <Sparkles size={18} />
          </Avatar>
          <Box>
            <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
              Supalai C2C · Quick Action
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: "rgba(230,197,103,0.78)" }}>
              ลิงก์ยืนยันงานแบบไม่ต้อง Login
            </Typography>
          </Box>
        </Stack>

        {doneMsg ? (
          <Box
            sx={{
              mt: 3,
              p: 3,
              borderRadius: "20px",
              textAlign: "center",
              bgcolor: "rgba(212,175,55,0.14)",
              border: "1px solid rgba(212,175,55,0.35)",
            }}
          >
            <CheckCircle2 size={40} color="#F0D588" style={{ margin: "0 auto" }} />
            <Typography sx={{ mt: 1.5, fontSize: 15, fontWeight: 600 }}>
              {doneMsg}
            </Typography>
          </Box>
        ) : error && !info ? (
          <Alert severity="error" sx={{ mt: 3, borderRadius: "16px" }}>
            {error}
          </Alert>
        ) : info && closed ? (
          <Alert severity="info" sx={{ mt: 3, borderRadius: "16px" }}>
            {info.usedAt ? "ลิงก์นี้ถูกใช้ไปแล้ว" : `งาน "${info.title}" ปิดไปแล้ว`} ไม่ต้องทำอะไรเพิ่ม
          </Alert>
        ) : info ? (
          <Box component="form" onSubmit={handleComplete} sx={{ mt: 3 }}>
            <Stack spacing={2}>
              <Box
                sx={{
                  p: 2,
                  borderRadius: "18px",
                  bgcolor: "rgba(50, 35, 17,0.6)",
                  border: "1px solid rgba(240,213,136,0.2)",
                }}
              >
                <Typography
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#F0D588",
                  }}
                >
                  งานที่ต้องดำเนินการ
                </Typography>
                <Typography sx={{ mt: 0.5, fontSize: 17, fontWeight: 700 }}>
                  {info.title}
                </Typography>
                <Typography sx={{ mt: 0.75, fontSize: 12.5, color: "rgba(255,255,255,0.72)" }}>
                  พนักงานใหม่: {info.newHire} · กำหนดส่ง {formatThaiDate(info.dueDate)}
                </Typography>
              </Box>

              {error && (
                <Alert severity="error" sx={{ borderRadius: "14px" }}>
                  {error}
                </Alert>
              )}

              {(info.people?.length ?? 0) > 1 ? (
                <TextField
                  select
                  required
                  fullWidth
                  size="small"
                  label="คุณคือใคร"
                  value={actorId}
                  onChange={(e) => setActorId(e.target.value)}
                  sx={FIELD_SX}
                >
                  {info.people!.map((x) => (
                    <MenuItem key={x.id} value={x.id}>
                      {x.name}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                actorName && (
                  <Typography sx={{ fontSize: 12.5, color: "rgba(255,255,255,0.72)" }}>
                    ผู้รับผิดชอบ: {actorName}
                  </Typography>
                )
              )}

              {!mustAck && <TextField
                fullWidth
                size="small"
                required={field.required}
                type={field.type}
                label={field.label}
                placeholder={field.placeholder}
                value={evidenceText}
                onChange={(e) => setEvidenceText(e.target.value)}
                sx={FIELD_SX}
              />}

              <Button
                type="submit"
                fullWidth
                size="large"
                disabled={busy}
                sx={{
                  py: 1.35,
                  background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                  color: "#362612",
                  fontWeight: 700,
                  "&:hover": { background: "linear-gradient(90deg, #F0D588, #D4AF37)" },
                }}
              >
                {busy ? "กำลังบันทึก..." : mustAck ? "รับทราบงานนี้" : "ยืนยันทำเสร็จแล้ว"}
              </Button>
              <Typography sx={{ fontSize: 11.5, textAlign: "center", color: "rgba(255,255,255,0.6)" }}>
                ระบบจะบันทึกชื่อ{actorName ? ` ${actorName}` : "คุณ"} {mustAck ? " และแจ้ง HR ว่ารับทราบแล้ว ทำเสร็จแล้วกลับมาปิดงานที่ลิงก์เดิม" : " และเวลาที่ปิดงาน"}
              </Typography>

              <Divider sx={{ borderColor: "rgba(255,255,255,0.12)" }} />

              <TextField
                fullWidth
                size="small"
                placeholder="หรือพิมพ์ปัญหาที่พบแล้วกดแจ้งปัญหา..."
                value={issueText}
                onChange={(e) => setIssueText(e.target.value)}
                sx={{
                  "& .MuiInputBase-root": { color: "#FFF", bgcolor: "rgba(0,0,0,0.2)" },
                }}
              />
              {issueText.trim() && (
                <Button
                  fullWidth
                  variant="contained"
                  color="error"
                  disabled={busy || (Boolean(info.people?.length) && !actorId)}
                  onClick={handleIssue}
                >
                  ส่งแจ้งปัญหา
                </Button>
              )}
            </Stack>
          </Box>
        ) : (
          <Skeleton variant="rounded" height={140} sx={{ mt: 3, borderRadius: "18px", bgcolor: "rgba(255,255,255,0.1)" }} />
        )}
      </Paper>
    </Box>
  );
}
