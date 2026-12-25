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
  onClose: () => void;
  onDone: (message: string) => void;
}

export function getEvidenceSpec(task?: { code?: string; evidenceType?: string } | null) {
  const code = task?.code ?? "";
  const evType = task?.evidenceType ?? "none";

  if (code === "IT_CREATE_ACCOUNT") {
    return {
      kind: "companyEmail" as const,
      label: "อีเมลบริษัทที่สร้างให้ (จำเป็น)",
      placeholder: "เช่น palm.s@supalai.example",
      inputType: "email" as const,
      required: true,
    };
  }
  if (evType === "score") {
    return {
      kind: "score" as const,
      label: "คะแนนผลการอบรม/ทดสอบ (0–100) (จำเป็น)",
      placeholder: "เช่น 85",
      inputType: "number" as const,
      required: true,
    };
  }
  if (evType === "serial") {
    return {
      kind: "serial" as const,
      label: "Serial Number / เลขรหัสอุปกรณ์ (จำเป็น)",
      placeholder: "เช่น PF3X-0001 หรือ CARD-0042",
      inputType: "text" as const,
      required: true,
    };
  }
  if (evType === "file") {
    return {
      kind: "file" as const,
      label: "ชื่อไฟล์หรือลิงก์หลักฐาน (จำเป็น)",
      placeholder: "เช่น intern-summary-fah.pdf",
      inputType: "text" as const,
      required: true,
    };
  }
  if (evType === "text") {
    return {
      kind: "text" as const,
      label: "บันทึกหลักฐานการดำเนินงาน (จำเป็น)",
      placeholder: "เช่น เบิก PPE ครบชุด / โต๊ะ 4B-12",
      inputType: "text" as const,
      required: true,
    };
  }
  return {
    kind: "none" as const,
    label: "บันทึกเพิ่มเติม (ไม่บังคับ)",
    placeholder: "ระบุรายละเอียดเพิ่มเติม...",
    inputType: "text" as const,
    required: false,
  };
}

export function buildEvidencePayload(
  specKind: ReturnType<typeof getEvidenceSpec>["kind"],
  rawValue: string
): Record<string, unknown> | undefined {
  const val = rawValue.trim();
  if (!val && specKind === "none") return undefined;
  switch (specKind) {
    case "companyEmail":
      return { companyEmail: val };
    case "score":
      return { score: Number(val) };
    case "serial":
      return { serial: val };
    case "file":
      return { fileName: val, note: val };
    case "text":
      return { note: val };
    default:
      return val ? { note: val } : undefined;
  }
}

export function CompleteTaskModal({
  task,
  demoUser,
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
      setMode("complete");
      setFieldValue("");
      setIssueText("");
    }
  }, [task]);

  const activeTask = task ?? cachedTask;
  const spec = getEvidenceSpec(activeTask);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTask) return;
    setError(null);

    if (mode === "complete") {
      const val = fieldValue.trim();
      if (spec.required && !val) {
        setError(`กรุณากรอก${spec.label.replace(" (จำเป็น)", "")}`);
        return;
      }
      if (spec.kind === "score") {
        const num = Number(val);
        if (Number.isNaN(num) || num < 0 || num > 100) {
          setError("กรุณาระบุคะแนนระหว่าง 0 ถึง 100");
          return;
        }
      }
      setBusy(true);
      try {
        const evidence = buildEvidencePayload(spec.kind, val);
        await api.completeTask(demoUser, activeTask.id, evidence);
        onDone(
          spec.kind === "companyEmail"
            ? `ปิดงาน "${activeTask.title}" และบันทึกอีเมลบริษัท ${val} เรียบร้อย`
            : spec.kind === "score"
            ? `ปิดงาน "${activeTask.title}" (คะแนน ${val}) เรียบร้อย`
            : `ปิดงาน "${activeTask.title}" เรียบร้อยแล้ว`
        );
        setFieldValue("");
        onClose();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    } else {
      if (!issueText.trim()) {
        setError("กรุณาระบุรายละเอียดปัญหาที่พบ");
        return;
      }
      setBusy(true);
      try {
        await api.reportTaskIssue(demoUser, activeTask.id, issueText.trim());
        onDone(`แจ้งปัญหาในงาน "${activeTask.title}" แล้ว`);
        setIssueText("");
        onClose();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <Dialog
      open={Boolean(task)}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      slots={{ transition: Grow }}
      transitionDuration={220}
      aria-labelledby="complete-task-title"
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography id="complete-task-title" sx={{ fontSize: 16.5, fontWeight: 700 }}>
              {activeTask?.title}
            </Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              {activeTask?.newHire ? `${activeTask.newHire} · ` : ""}
              {activeTask?.team || activeTask?.ownerType}
              {activeTask?.code ? ` · ${activeTask.code}` : ""}
            </Typography>
          </Box>
          <IconButton
            size="small"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            disabled={busy}
          >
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
            options={[
              { id: "complete", label: "ทำเสร็จแล้ว" },
              { id: "issue", label: "แจ้งปัญหา" },
            ]}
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
              id="task-evidence-input"
              name="evidence"
              fullWidth
              type={spec.inputType}
              required={spec.required}
              label={spec.label}
              placeholder={spec.placeholder}
              slotProps={
                spec.kind === "score"
                  ? { htmlInput: { min: 0, max: 100, step: 1 } }
                  : undefined
              }
              value={fieldValue}
              onChange={(e) => {
                setFieldValue(e.target.value);
                if (error) setError(null);
              }}
            />
          ) : (
            <TextField
              id="task-issue-input"
              name="issue"
              fullWidth
              multiline
              rows={3}
              required
              label="รายละเอียดปัญหาที่พบ"
              placeholder="เช่น โน้ตบุ๊กหมดสต็อก รอจัดส่งเพิ่ม 2 วัน"
              value={issueText}
              onChange={(e) => {
                setIssueText(e.target.value);
                if (error) setError(null);
              }}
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
      transitionDuration={220}
      aria-labelledby="action-link-title"
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography id="action-link-title" sx={{ fontSize: 16.5, fontWeight: 700 }}>
              ลิงก์กดทำเสร็จ (ไม่ต้อง Login)
            </Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              ส่งให้ผู้รับงานทางอีเมล / Google Chat · ใช้ได้ครั้งเดียว
            </Typography>
          </Box>
          <IconButton size="small" onClick={onClose} aria-label="ปิดหน้าต่าง">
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
            type="button"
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
