"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Divider,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CheckCircle2, Sparkles } from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";

export default function ActionLinkPublicPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const [info, setInfo] = useState<{
    title: string;
    newHire: string;
    dueDate: string;
    evidenceType?: string;
  } | null>(null);
  const [evidenceText, setEvidenceText] = useState("");
  const [issueText, setIssueText] = useState("");
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .getActionLink(token)
      .then((res) => setInfo(res))
      .catch((err: Error) => setError(err.message));
  }, [token]);

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const evidence = evidenceText.trim()
        ? info?.evidenceType === "score"
          ? { score: Number(evidenceText) }
          : { note: evidenceText.trim(), serial: evidenceText.trim() }
        : undefined;
      await api.completeActionLink(token, evidence);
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
      await api.reportActionLinkIssue(token, issueText.trim());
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
        bgcolor: "#060D1A",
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
            "radial-gradient(circle at 30% 25%, rgba(212,175,55,0.22), transparent 55%), radial-gradient(circle at 75% 75%, rgba(20,53,97,0.42), transparent 55%)",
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
          bgcolor: "rgba(13, 30, 56, 0.78)",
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
              color: "#08182E",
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
        ) : error ? (
          <Alert severity="error" sx={{ mt: 3, borderRadius: "16px" }}>
            {error}
          </Alert>
        ) : info ? (
          <Box component="form" onSubmit={handleComplete} sx={{ mt: 3 }}>
            <Stack spacing={2}>
              <Box
                sx={{
                  p: 2,
                  borderRadius: "18px",
                  bgcolor: "rgba(8,21,41,0.6)",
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

              <TextField
                fullWidth
                size="small"
                label="แนบหลักฐาน (เช่น Serial Number / อีเมล / บันทึก)"
                placeholder="เช่น PF3X-0001"
                value={evidenceText}
                onChange={(e) => setEvidenceText(e.target.value)}
                sx={{
                  "& .MuiInputBase-root": { color: "#FFF", bgcolor: "rgba(0,0,0,0.25)" },
                  "& .MuiInputLabel-root": { color: "rgba(255,255,255,0.7)" },
                }}
              />

              <Button
                type="submit"
                fullWidth
                size="large"
                disabled={busy}
                sx={{
                  py: 1.35,
                  background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                  color: "#08182E",
                  fontWeight: 700,
                  "&:hover": { background: "linear-gradient(90deg, #F0D588, #D4AF37)" },
                }}
              >
                {busy ? "กำลังบันทึก..." : "ยืนยันทำเสร็จแล้ว"}
              </Button>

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
                  disabled={busy}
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
