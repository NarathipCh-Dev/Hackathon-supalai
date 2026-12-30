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
import { buildEvidence, evidenceField } from "@/lib/evidence";
import type { OnboardingTask } from "@/lib/types";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

interface CompleteModalProps {
  task: OnboardingTask | null;
  demoUser: string;
  /** HR ดูงานของฝ่ายอื่น หรือยังไม่รับทราบงาน: แจ้งปัญหาได้ แต่ปิดงานไม่ได้ */
  issueOnly?: boolean;
  /** ล็อกโหมดหน้าต่างเป็นทำเสร็จหรือแจ้งปัญหาอย่างเดียว (ไม่แสดงแถบสลับ) */
  lockedMode?: "complete" | "issue";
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
  lockedMode,
  onClose,
  onDone,
}: CompleteModalProps) {
  const [cachedTask, setCachedTask] = useState<OnboardingTask | null>(task);
  const [fieldValue, setFieldValue] = useState("");
  const [issueText, setIssueText] = useState("");
  const [mode, setMode] = useState<"complete" | "issue">("complete");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveLocked = issueOnly ? "issue" : lockedMode;

  useEffect(() => {
    if (task) {
      setCachedTask(task);
      setError(null);
      setFieldValue("");
      setIssueText("");
      setMode(effectiveLocked ?? "complete");
    }
  }, [task, effectiveLocked]);

  const activeTask = task ?? cachedTask;
  const field = evidenceField(activeTask?.code, activeTask?.evidenceType);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTask) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "complete") {
        await api.completeTask(demoUser, activeTask.id, buildEvidence(field, fieldValue));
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
        {!effectiveLocked && (
          <Box sx={{ mt: 1 }}>
            <LiquidSegmentedControl
              fullWidth
              value={mode}
              onChange={setMode}
              rebindKey={Boolean(task)}
              options={[
                { id: "complete", label: "ทำเสร็จแล้ว" },
                { id: "issue", label: "แจ้งปัญหา" },
              ]}
            />
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: "14px" }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2.5 }}>
          {mode === "complete" ? (
            <TextField
              fullWidth
              required={field.required}
              type={field.type}
              slotProps={
                field.type === "number" ? { htmlInput: { min: 0, max: 100 } } : undefined
              }
              label={field.label}
              placeholder={field.placeholder}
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
              ส่งให้ผู้รับผิดชอบทางแชทหรืออีเมล · ใช้ได้ครั้งเดียว ภายใน 72 ชั่วโมง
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
