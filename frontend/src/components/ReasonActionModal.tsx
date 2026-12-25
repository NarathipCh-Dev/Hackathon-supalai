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
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { X } from "lucide-react";

export interface ReasonActionConfig {
  title: string;
  subtitle?: string;
  label: string;
  placeholder: string;
  confirmText: string;
  confirmColor?: "primary" | "error" | "warning";
  onConfirm: (reason: string) => Promise<void>;
}

export function ReasonActionModal({
  config,
  onClose,
}: {
  config: ReasonActionConfig | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (config) {
      setReason("");
      setError(null);
    }
  }, [config]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("กรุณาระบุเหตุผลก่อนยืนยัน");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await config.onConfirm(trimmed);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={Boolean(config)}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      slots={{ transition: Grow }}
      transitionDuration={200}
      aria-labelledby="reason-modal-title"
    >
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box>
            <Typography id="reason-modal-title" sx={{ fontSize: 16.5, fontWeight: 700 }}>
              {config?.title}
            </Typography>
            {config?.subtitle && (
              <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
                {config.subtitle}
              </Typography>
            )}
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
        {error && (
          <Alert severity="error" sx={{ mt: 1, mb: 2, borderRadius: "14px" }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
          <TextField
            id="reason-modal-input"
            name="reason"
            multiline
            rows={3}
            required
            autoFocus
            fullWidth
            label={config?.label || "เหตุผล"}
            placeholder={config?.placeholder}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
          />

          <Stack direction="row" spacing={1.25} sx={{ mt: 2.5 }}>
            <Button
              type="button"
              variant="outlined"
              fullWidth
              disabled={busy}
              onClick={onClose}
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              variant="contained"
              color={config?.confirmColor ?? "error"}
              fullWidth
              disabled={busy}
            >
              {busy ? "กำลังบันทึก..." : config?.confirmText ?? "ยืนยัน"}
            </Button>
          </Stack>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
