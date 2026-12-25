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
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { X, CheckCircle2, Copy, Check, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import type { OnboardingTask } from "@/lib/types";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

interface CompleteModalProps {
  task: OnboardingTask | null;
  demoUser: string;
  /** HR ดูงานของฝ่ายอื่น: แจ้งปัญหาได้ แต่ปิดงานแทนไม่ได้ */
  issueOnly?: boolean;
  onClose: () => void;
  onDone: (
    message: string,
    patch: { taskId: string; status: "done" | "blocked"; openIssue: string | null }
  ) => void;
}

export function CompleteTaskModal({
  task,
  demoUser,
  issueOnly = false,
  onClose,
  onDone,
}: CompleteModalProps) {
  const [cachedTask, setCachedTask] = useState<OnboardingTask | null>(task);
  const [fieldValue, setFieldValue] = useState("");
  const [issueText, setIssueText] = useState("");
  const [mode, setMode] = useState<"complete" | "issue">("complete");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setCachedTask(task);
      setError(null);
      setFieldValue("");
      setIssueText("");
      setMode(issueOnly ? "issue" : "complete");
    }
  }, [task, issueOnly]);

  const activeTask = task ?? cachedTask;
  const isAccount = activeTask?.code.includes("ACCOUNT") ?? false;
  const isLaptop =
    (activeTask?.code.includes("LAPTOP") || activeTask?.code.includes("EQUIP")) ??
    false;
  const isScore = activeTask?.evidenceType === "score";
  const needsEvidence = Boolean(
    activeTask?.evidenceType && activeTask.evidenceType !== "none"
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTask) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "complete") {
        let evidence: Record<string, unknown> | undefined;
        if (needsEvidence || fieldValue.trim()) {
          if (isAccount) {
            evidence = {
              companyEmail: fieldValue.trim() || "new.hire@company.example",
            };
          } else if (isLaptop) {
            evidence = { serial: fieldValue.trim() || "PF3X-0001" };
          } else if (isScore) {
            evidence = { score: Number(fieldValue) };
          } else {
            evidence = { note: fieldValue.trim() || "ดำเนินการเรียบร้อย" };
          }
        }
        await api.completeTask(demoUser, activeTask.id, evidence);
        onDone(`ปิดงาน "${activeTask.title}" เรียบร้อยแล้ว`, {
          taskId: activeTask.id,
          status: "done",
          openIssue: null,
        });
      } else {
        const issue = issueText.trim() || "ติดปัญหาในการดำเนินการ";
        await api.reportTaskIssue(demoUser, activeTask.id, issue);
        onDone(`แจ้งปัญหาในงาน "${activeTask.title}" แล้ว`, {
          taskId: activeTask.id,
          status: "blocked",
          openIssue: issue,
        });
      }
      setFieldValue("");
      setIssueText("");
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={Boolean(task)}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      slots={{ transition: Grow }}
      transitionDuration={240}
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 16.5, fontWeight: 700 }}>
              {activeTask?.title}
            </Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              {activeTask?.newHire ? `${activeTask.newHire} · ` : ""}
              {activeTask?.team || activeTask?.ownerType}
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
            rebindKey={Boolean(task)}
            options={
              issueOnly
                ? [{ id: "issue", label: "แจ้งปัญหา" }]
                : [
                    { id: "complete", label: "ทำเสร็จแล้ว" },
                    { id: "issue", label: "แจ้งปัญหา" },
                  ]
            }
          />
        </Box>

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: "14px" }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2.5 }}>
          {mode === "complete" ? (
            <TextField
              fullWidth
              required={needsEvidence}
              type={isScore ? "number" : "text"}
              slotProps={isScore ? { htmlInput: { min: 0, max: 100 } } : undefined}
              label={
                isAccount
                  ? "อีเมลบริษัทที่สร้างให้ (หลักฐาน)"
                  : isLaptop
                  ? "Serial Number อุปกรณ์ (หลักฐาน)"
                  : isScore
                  ? "คะแนนสอบ 0-100 (หลักฐาน)"
                  : needsEvidence
                  ? `หลักฐาน (${activeTask?.evidenceType})`
                  : "บันทึกเพิ่มเติม (ไม่บังคับ)"
              }
              placeholder={
                isAccount
                  ? "เช่น palm.s@company.example"
                  : isLaptop
                  ? "เช่น PF3X-0001"
                  : isScore
                  ? "เช่น 85"
                  : "ระบุรายละเอียดหลักฐาน..."
              }
              value={fieldValue}
              onChange={(e) => setFieldValue(e.target.value)}
            />
          ) : (
            <TextField
              fullWidth
              multiline
              rows={3}
              required
              label="รายละเอียดปัญหาที่พบ"
              placeholder="เช่น โน้ตบุ๊กหมดสต็อก รอจัดส่งเพิ่ม 2 วัน"
              value={issueText}
              onChange={(e) => setIssueText(e.target.value)}
            />
          )}

          <Button
            type="submit"
            fullWidth
            size="large"
            variant="contained"
            color={mode === "complete" ? "primary" : "error"}
            disabled={busy}
            startIcon={<CheckCircle2 size={16} />}
            sx={{ mt: 2.5, py: 1.25 }}
          >
            {busy
              ? "กำลังบันทึก..."
              : mode === "complete"
              ? "ยืนยันทำเสร็จ"
              : "ส่งแจ้งปัญหา"}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

export function ActionLinkResultModal({
  linkData,
  onClose,
}: {
  linkData: { taskTitle: string; token: string } | null;
  onClose: () => void;
}) {
  const [cachedLink, setCachedLink] = useState(linkData);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (linkData) {
      setCachedLink(linkData);
      setCopied(false);
    }
  }, [linkData]);

  const activeLink = linkData ?? cachedLink;
  const webUrl = activeLink
    ? typeof window !== "undefined"
      ? `${window.location.origin}/action-links/${activeLink.token}`
      : `/action-links/${activeLink.token}`
    : "";

  function handleCopy() {
    navigator.clipboard.writeText(webUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Dialog
      open={Boolean(linkData)}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      slots={{ transition: Grow }}
      transitionDuration={240}
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography sx={{ fontSize: 16.5, fontWeight: 700 }}>
              ลิงก์กดทำเสร็จ (ไม่ต้อง Login)
            </Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              ส่งให้ผู้รับงานทางอีเมล / Google Chat · ใช้ได้ครั้งเดียว
            </Typography>
          </Box>
          <IconButton size="small" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ px: 3, pb: 3 }}>
        <Paper
          variant="outlined"
          sx={{
            mt: 1.5,
            p: 1.75,
            borderRadius: "16px",
            fontSize: 12.5,
            wordBreak: "break-all",
            bgcolor: "action.hover",
          }}
        >
          {webUrl}
        </Paper>

        <Stack direction="row" spacing={1.25} sx={{ mt: 2.5 }}>
          <Button
            variant="contained"
            color="primary"
            fullWidth
            startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
            onClick={handleCopy}
          >
            {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
          </Button>
          <Button
            component="a"
            href={webUrl}
            target="_blank"
            rel="noreferrer"
            variant="outlined"
            startIcon={<ExternalLink size={16} />}
            sx={{ flexShrink: 0 }}
          >
            ลองเปิด
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
