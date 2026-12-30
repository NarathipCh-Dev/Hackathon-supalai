"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";
import { Eye, FileText } from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { DocStatusChip } from "@/components/DocStatusChip";
import type { NewHireDetail } from "@/lib/types";

interface Props {
  detail: NewHireDetail;
  demoUser: string;
  isHr: boolean;
  onReviewed: (message: string) => void;
}

/** รายการเอกสารของน้องใหม่ HR เปิดไฟล์ดู แล้วกดผ่านหรือให้ส่งใหม่ */
export function DocumentReviewList({ detail, demoUser, isHr, onReviewed }: Props) {
  const isDark = useTheme().palette.mode === "dark";
  const [preview, setPreview] = useState<{ code: string; url: string; type: string } | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [waiving, setWaiving] = useState<string | null>(null);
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
          : code === "PARKING"
          ? "อนุมัติที่จอดรถแล้ว ส่งงานให้ธุรการเตรียมที่จอดแล้ว"
          : `ตรวจ "${name}" ผ่านแล้ว เหลืออีก ${res.remaining} ใบ`
      );
    });

  const waive = (code: string, name: string, on: boolean) =>
    run(async () => {
      const res = await api.waiveDocument(demoUser, detail.id, code, on, reason);
      setWaiving(null);
      setReason("");
      onReviewed(
        !on
          ? `เลิกยกเว้น "${name}" แล้ว น้องต้องส่งตามปกติ`
          : res.taskClosed
          ? `ยกเว้น "${name}" แล้ว เอกสารครบ ปิดงานอัปโหลดเอกสารให้แล้ว`
          : `ยกเว้น "${name}" แล้ว`
      );
    });

  const receiveOriginal = (code: string, name: string, onsite: boolean) =>
    run(async () => {
      await api.receiveOriginal(demoUser, detail.id, code);
      onReviewed(onsite ? `บันทึกว่าเซ็น "${name}" ตัวจริงแล้ว` : `รับ "${name}" ตัวจริงแล้ว`);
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
          const onsite = d.mode === "onsite";
          const needsOriginal =
            !d.originalReceivedAt &&
            (onsite ? d.status !== "approved" : d.mode === "copy_then_original" && d.status === "approved");
          return (
            <React.Fragment key={d.code}>
              {idx > 0 && <Divider />}
              <Box sx={{ px: 2.25, py: 1.75 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
                  <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
                    <FileText size={16} color={waiting ? "#C89B3C" : "#B1A79B"} style={{ flexShrink: 0 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>
                        {d.name}
                        {d.required === false && detail.vehiclePlate && ` · ${detail.vehiclePlate}`}
                      </Typography>
                      <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                        {d.status === "rejected" && d.rejectReason
                          ? `ให้ส่งใหม่: ${d.rejectReason}`
                          : d.status === "waived"
                          ? `ยกเว้น: ${d.waivedReason ?? ""}`
                          : onsite
                          ? `ส่งออนไลน์ไม่ได้ · เซ็นตัวจริงวันเริ่มงาน ${formatThaiDate(detail.startDate)}`
                          : d.fileName || (d.dueDate ? `ส่งภายใน ${formatThaiDate(d.dueDate)}` : "")}
                      </Typography>
                    </Box>
                  </Stack>
                  {onsite && d.status !== "approved" ? (
                    <Typography sx={{ flexShrink: 0, fontSize: 12, fontWeight: 600, color: isDark ? "#F0D59A" : "#80590F" }}>
                      รอเซ็นตัวจริง
                    </Typography>
                  ) : (
                    <DocStatusChip status={d.status} dark={isDark} />
                  )}
                </Stack>
                {d.mode === "copy_then_original" && d.status !== "waived" && (
                  <Typography sx={{ mt: 0.5, pl: 3.25, fontSize: 11.5, color: "text.secondary" }}>
                    {d.originalReceivedAt
                      ? `ได้รับตัวจริงแล้ว ${formatThaiDate(d.originalReceivedAt)}`
                      : "ต้องนำตัวจริงมาวันเริ่มงาน"}
                  </Typography>
                )}
                {isHr && needsOriginal && (
                  <Button
                    size="small"
                    variant={onsite ? "contained" : "outlined"}
                    disabled={busy}
                    onClick={() => receiveOriginal(d.code, d.name, onsite)}
                    sx={{ mt: 1.25, mr: 1 }}
                  >
                    {onsite ? "เซ็นตัวจริงแล้ว" : "รับตัวจริงแล้ว"}
                  </Button>
                )}

                {isHr && d.waivable && ["not_submitted", "rejected", "waived"].includes(d.status) && (
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() => {
                      if (d.status === "waived") return waive(d.code, d.name, false);
                      setReason("");
                      setRejecting(null);
                      setWaiving(waiving === d.code ? null : d.code);
                    }}
                    sx={{ mt: 0.75, ml: 2.25 }}
                  >
                    {d.status === "waived" ? "เลิกยกเว้น" : "ยกเว้นเอกสารนี้"}
                  </Button>
                )}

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
                            setWaiving(null);
                            setRejecting(rejecting === d.code ? null : d.code);
                          }}
                        >
                          ให้ส่งใหม่
                        </Button>
                      </>
                    )}
                  </Stack>
                )}

                {(rejecting === d.code || waiving === d.code) && (
                  <Stack
                    component="form"
                    direction="row"
                    spacing={1}
                    sx={{ mt: 1.25 }}
                    onSubmit={(e: React.FormEvent) => {
                      e.preventDefault();
                      if (waiving === d.code) waive(d.code, d.name, true);
                      else review(d.code, d.name, false);
                    }}
                  >
                    <TextField
                      autoFocus
                      required
                      fullWidth
                      size="small"
                      label={waiving === d.code ? "เหตุผลที่ยกเว้น" : "เหตุผลที่ให้ส่งใหม่"}
                      placeholder={waiving === d.code ? "เช่น เพิ่งเรียนจบ ยังไม่เคยทำงาน" : "เช่น ภาพไม่ชัด กรุณาถ่ายใหม่"}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    <Button type="submit" variant="contained" color={waiving === d.code ? "primary" : "error"} disabled={busy}>
                      {waiving === d.code ? "ยกเว้น" : "ส่ง"}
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
