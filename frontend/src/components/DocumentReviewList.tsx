"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Eye, FileText } from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { DOC_STATUS_LABELS, type NewHireDetail } from "@/lib/types";

interface Props {
  detail: NewHireDetail;
  demoUser: string;
  isHr: boolean;
  onReviewed: (message: string) => void;
}

/** รายการเอกสารของน้องใหม่ HR เปิดไฟล์ดู แล้วกดผ่านหรือให้ส่งใหม่ */
export function DocumentReviewList({ detail, demoUser, isHr, onReviewed }: Props) {
  const [preview, setPreview] = useState<{ code: string; url: string; type: string } | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // คืนหน่วยความจำของไฟล์ที่เปิดดูเมื่อเปลี่ยนไฟล์หรือปิดหน้าต่าง
  React.useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const review = (code: string, name: string, approve: boolean) =>
    run(async () => {
      const res = await api.reviewDocument(demoUser, detail.id, code, approve, reason);
      setRejecting(null);
      setReason("");
      setPreview(null);
      onReviewed(
        !approve
          ? `ให้ส่ง "${name}" ใหม่แล้ว น้องจะเห็นเหตุผลในพอร์ทัล`
          : res.taskClosed
          ? "เอกสารครบทุกใบ ปิดงานอัปโหลดเอกสารให้แล้ว"
          : `ตรวจ "${name}" ผ่านแล้ว เหลืออีก ${res.remaining} ใบ`
      );
    });

  if (!detail.documents?.length) {
    return (
      <Paper variant="outlined" sx={{ borderRadius: "18px" }}>
        <Typography sx={{ p: 3, textAlign: "center", fontSize: 13, color: "text.secondary" }}>
          ยังไม่มีรายการเอกสาร
        </Typography>
      </Paper>
    );
  }

  return (
    <Stack spacing={1.5} className="animate-view-enter">
      {error && (
        <Alert severity="error" sx={{ borderRadius: "14px" }}>
          {error}
        </Alert>
      )}
      <Paper variant="outlined" sx={{ borderRadius: "18px", overflow: "hidden" }}>
        {detail.documents.map((d, idx) => {
          const waiting = d.status === "submitted" || d.status === "under_review";
          const opened = preview?.code === d.code;
          return (
            <React.Fragment key={d.code}>
              {idx > 0 && <Divider />}
              <Box sx={{ px: 2.25, py: 1.75 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
                  <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
                    <FileText size={16} color={waiting ? "#C89B3C" : "#94A3B8"} style={{ flexShrink: 0 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>{d.name}</Typography>
                      <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                        {d.status === "rejected" && d.rejectReason
                          ? `ให้ส่งใหม่: ${d.rejectReason}`
                          : d.fileName || (d.dueDate ? `ส่งภายใน ${formatThaiDate(d.dueDate)}` : "")}
                      </Typography>
                    </Box>
                  </Stack>
                  <Chip
                    size="small"
                    color={waiting ? "secondary" : "default"}
                    label={DOC_STATUS_LABELS[d.status] ?? d.status}
                    sx={{ fontSize: 11, flexShrink: 0 }}
                  />
                </Stack>

                {isHr && d.fileName && (
                  <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.25 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={busy}
                      startIcon={<Eye size={14} />}
                      onClick={() =>
                        opened
                          ? setPreview(null)
                          : run(async () =>
                              setPreview({
                                code: d.code,
                                ...(await api.openDocument(demoUser, detail.id, d.code)),
                              })
                            )
                      }
                    >
                      {opened ? "ซ่อนไฟล์" : "เปิดดู"}
                    </Button>
                    {waiting && (
                      <>
                        <Button
                          size="small"
                          variant="contained"
                          disabled={busy}
                          onClick={() => review(d.code, d.name, true)}
                        >
                          ผ่าน
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          disabled={busy}
                          onClick={() => {
                            setReason("");
                            setRejecting(rejecting === d.code ? null : d.code);
                          }}
                        >
                          ให้ส่งใหม่
                        </Button>
                      </>
                    )}
                  </Stack>
                )}

                {rejecting === d.code && (
                  <Stack
                    component="form"
                    direction="row"
                    spacing={1}
                    sx={{ mt: 1.25 }}
                    onSubmit={(e: React.FormEvent) => {
                      e.preventDefault();
                      review(d.code, d.name, false);
                    }}
                  >
                    <TextField
                      autoFocus
                      required
                      fullWidth
                      size="small"
                      label="เหตุผลที่ให้ส่งใหม่"
                      placeholder="เช่น ภาพไม่ชัด กรุณาถ่ายใหม่"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    <Button type="submit" variant="contained" color="error" disabled={busy}>
                      ส่ง
                    </Button>
                  </Stack>
                )}

                {opened && (
                  <Box
                    {...(preview.type.startsWith("image/")
                      ? { component: "img", alt: d.name }
                      : { component: "iframe", title: d.name })}
                    src={preview.url}
                    sx={{
                      mt: 1.25,
                      width: "100%",
                      height: preview.type.startsWith("image/") ? "auto" : 420,
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: "12px",
                      bgcolor: "#FFF",
                    }}
                  />
                )}
              </Box>
            </React.Fragment>
          );
        })}
      </Paper>
    </Stack>
  );
}
