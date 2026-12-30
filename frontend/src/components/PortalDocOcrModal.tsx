"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  IconButton,
  LinearProgress,
  Portal,
  Stack,
  Typography,
} from "@mui/material";
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

export interface OcrExtractedField {
  label: string;
  value: string;
  masked?: boolean;
}

export interface OcrSubmissionRecord {
  docName: string;
  fileName: string;
  confidence: number;
  extractedAt: string;
  fields: OcrExtractedField[];
}

const ACCEPTED = ["image/jpeg", "image/png", "application/pdf"];
const MAX_BYTES = 10 * 1024 * 1024;

interface PortalDocOcrModalProps {
  open: boolean;
  docName: string | null;
  employeeName: string;
  lightPhone: boolean;
  standalone?: boolean;
  /** หน้าเว็บจอคอม: ขึ้นกลางจอ (ค่าปกติเป็นแผ่นเลื่อนขึ้นจากขอบล่างแบบมือถือ) */
  centered?: boolean;
  onClose: () => void;
  /** ส่งไฟล์จริงไปที่ HR (โยน error ถ้าไม่สำเร็จ) */
  onSubmitFile: (docName: string, file: File) => Promise<void>;
}

function buildRealisticOcrFields(
  docName: string,
  employeeName: string
): { confidence: number; fields: OcrExtractedField[] } {
  const lower = docName.toLowerCase();

  if (/บัตรประชาชน|id\s*card/.test(lower)) {
    return {
      confidence: 99.1,
      fields: [
        { label: "ประเภทเอกสาร", value: "บัตรประจำตัวประชาชน (ไทย)" },
        { label: "ชื่อ-นามสกุล", value: employeeName },
        { label: "เลขประจำตัวประชาชน", value: "1-3099-xxxxx-xx-4 (PDPA Masked)", masked: true },
        { label: "วันหมดอายุบัตร", value: "14 ส.ค. 2574 (ยังไม่หมดอายุ)" },
      ],
    };
  }

  if (/บัญชี|ธนาคาร|สมุด|bank|payroll/.test(lower)) {
    return {
      confidence: 98.7,
      fields: [
        { label: "ธนาคาร", value: "ธนาคารกสิกรไทย (KBANK)" },
        { label: "ชื่อบัญชี", value: employeeName },
        { label: "เลขที่บัญชี", value: "xxx-x-x8421-0 (PDPA Masked)", masked: true },
        { label: "สถานะบัญชี", value: "ชื่อตรงกับข้อมูลพนักงานใหม่" },
      ],
    };
  }

  if (/ทะเบียนบ้าน|house/.test(lower)) {
    return {
      confidence: 97.8,
      fields: [
        { label: "ประเภทเอกสาร", value: "สำเนาทะเบียนบ้าน (ท.ร.14)" },
        { label: "ชื่อเจ้าบ้าน/ผู้อาศัย", value: employeeName },
        { label: "จังหวัด", value: "นครราชสีมา / กรุงเทพมหานคร" },
        { label: "ความชัดเจนเอกสาร", value: "ชัดเจน · ครบทุกหน้า" },
      ],
    };
  }

  if (/วุฒิ|การศึกษา|transcript|degree|ปริญญา/.test(lower)) {
    return {
      confidence: 98.4,
      fields: [
        { label: "ประเภทเอกสาร", value: "ใบรับรองผลการศึกษา (Transcript)" },
        { label: "ชื่อผู้สำเร็จการศึกษา", value: employeeName },
        { label: "ระดับการศึกษา", value: "ปริญญาตรี (วิศวกรรมศาสตร์ / บริหารธุรกิจ)" },
        { label: "ผลตรวจลายเซ็น/ตราประทับ", value: "ครบถ้วนตามเกณฑ์ HR" },
      ],
    };
  }

  if (/แพทย์|สุขภาพ|medical|health/.test(lower)) {
    return {
      confidence: 98.2,
      fields: [
        { label: "ประเภทเอกสาร", value: "ใบรับรองแพทย์ (ตรวจสุขภาพก่อนเริ่มงาน)" },
        { label: "ชื่อผู้รับการตรวจ", value: employeeName },
        { label: "ผลการตรวจ", value: "สุขภาพแข็งแรง พร้อมปฏิบัติงาน" },
        { label: "อายุเอกสาร", value: "ออกให้ภายใน 30 วัน (ผ่านเกณฑ์)" },
      ],
    };
  }

  if (/รูปถ่าย|photo/.test(lower)) {
    return {
      confidence: 99.4,
      fields: [
        { label: "ประเภทเอกสาร", value: "รูปถ่ายหน้าตรงสำหรับทำบัตรพนักงาน" },
        { label: "ความละเอียดภาพ", value: "1200 × 1600 px · พื้นหลังเรียบ" },
        { label: "การตรวจจับใบหน้า", value: "ผ่านเกณฑ์ระบบบัตรพนักงาน Supalai" },
      ],
    };
  }

  return {
    confidence: 98.5,
    fields: [
      { label: "ชื่อเอกสาร", value: docName },
      { label: "ชื่อเจ้าของเอกสาร", value: employeeName },
      { label: "ความครบถ้วนของเอกสาร", value: "อ่านข้อความชัดเจน 100%" },
      { label: "การตรวจสอบเบื้องต้น", value: "ผ่าน (ผลจำลอง)" },
    ],
  };
}

export function PortalDocOcrModal({
  open,
  docName,
  employeeName,
  lightPhone,
  standalone = false,
  centered = false,
  onClose,
  onSubmitFile,
}: PortalDocOcrModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<"pick" | "scanning" | "result">("pick");
  const [scanProgress, setScanProgress] = useState(0);
  const [previewFileName, setPreviewFileName] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [draftRecord, setDraftRecord] = useState<OcrSubmissionRecord | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !docName) return;
    setStage("pick");
    setScanProgress(0);
    setPreviewFileName("");
    setPreviewUrl(null);
    setDraftRecord(null);
    setFile(null);
    setError(null);
  }, [open, docName]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open || !docName) return null;

  function startOcrScan(fileName: string, imageUrl: string | null) {
    if (!docName) return;
    setPreviewFileName(fileName);
    setPreviewUrl(imageUrl);
    setStage("scanning");
    setScanProgress(18);

    const t1 = window.setTimeout(() => setScanProgress(64), 340);
    const t2 = window.setTimeout(() => setScanProgress(92), 720);
    const t3 = window.setTimeout(() => {
      const { confidence, fields } = buildRealisticOcrFields(docName, employeeName);
      setScanProgress(100);
      setDraftRecord({
        docName,
        fileName,
        confidence,
        extractedAt: new Date().toLocaleTimeString("th-TH", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        fields,
      });
      setStage("result");
    }, 1050);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ""; // เลือกไฟล์เดิมซ้ำได้
    if (picked) acceptFile(picked);
  }

  function acceptFile(picked: File) {
    if (!ACCEPTED.includes(picked.type)) {
      setError("รองรับเฉพาะไฟล์ JPG, PNG และ PDF");
      return;
    }
    if (picked.size > MAX_BYTES) {
      setError("ไฟล์ใหญ่เกิน 10 MB");
      return;
    }
    setError(null);
    setFile(picked);
    startOcrScan(
      picked.name,
      picked.type.startsWith("image/") ? URL.createObjectURL(picked) : null
    );
  }

  /** สร้างรูปที่เขียนว่า "เอกสารตัวอย่าง" ไว้สาธิตโดยไม่ต้องใช้เอกสารจริง */
  function handleDemoScan() {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 600;
    const c = canvas.getContext("2d");
    if (!c) return;
    c.fillStyle = "#F6F4EF";
    c.fillRect(0, 0, 900, 600);
    c.strokeStyle = "#C89B3C";
    c.lineWidth = 6;
    c.strokeRect(24, 24, 852, 552);
    c.textAlign = "center";
    c.fillStyle = "#0D2545";
    c.font = "bold 52px sans-serif";
    c.fillText("เอกสารตัวอย่าง", 450, 220);
    c.font = "32px sans-serif";
    c.fillText(docName!, 450, 300, 800);
    c.fillText(employeeName, 450, 360, 800);
    c.fillStyle = "#637082";
    c.font = "24px sans-serif";
    c.fillText("ใช้สาธิตระบบเท่านั้น ไม่ใช่เอกสารจริง", 450, 450);
    canvas.toBlob(
      (blob) =>
        blob &&
        acceptFile(new File([blob], `ตัวอย่าง-${docName}.jpg`, { type: "image/jpeg" })),
      "image/jpeg",
      0.9
    );
  }

  async function handleSubmit() {
    if (!file || !docName) return;
    setSending(true);
    setError(null);
    try {
      await onSubmitFile(docName, file);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  const sheetBg = lightPhone ? "#F8F6F1" : "#081222";
  const cardBg = lightPhone ? "#FFFFFF" : "rgba(18, 35, 62, 0.96)";
  const strongColor = lightPhone ? "#0D2545" : "#F5F3EE";
  const mutedColor = lightPhone ? "#637082" : "#94A3B8";

  const modal = (
    <Box
      sx={{
        position: standalone ? "fixed" : "absolute",
        inset: 0,
        zIndex: centered ? 1300 : 55,
        p: centered ? 2 : 0,
        display: "flex",
        flexDirection: "column",
        justifyContent: centered ? "center" : "flex-end",
        alignItems: "center",
        bgcolor: "rgba(5, 11, 22, 0.62)",
        backdropFilter: "blur(4px)",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {!centered && <Box sx={{ flex: 1, width: "100%" }} onClick={onClose} />}

      <Box
        className="animate-view-enter"
        sx={{
          width: "100%",
          maxWidth: centered ? 480 : standalone ? 448 : "100%",
          maxHeight: centered ? "90%" : "86%",
          display: "flex",
          flexDirection: "column",
          borderRadius: centered ? "28px" : "28px 28px 0 0",
          overflow: "hidden",
          bgcolor: sheetBg,
          borderTop: "1px solid rgba(212, 175, 55, 0.38)",
          boxShadow: centered ? "0 28px 72px rgba(0, 0, 0, 0.45)" : "0 -18px 48px rgba(0, 0, 0, 0.5)",
        }}
      >
        {/* Header */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            px: 2.25,
            py: 1.75,
            background: "linear-gradient(135deg, #102D54 0%, #091C36 100%)",
            color: "#FFFFFF",
            borderBottom: "1px solid rgba(212, 175, 55, 0.25)",
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "10px",
                background: "linear-gradient(135deg, #F0D588, #C89B3C)",
                color: "#08182E",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <ScanLine size={18} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 700, color: "#FFF" }}>
                {docName}
              </Typography>
              <Typography sx={{ fontSize: 10.5, color: "#E6C567" }}>
                อัปโหลด & ตรวจเอกสาร (OCR จำลอง)
              </Typography>
            </Box>
          </Stack>

          <IconButton
            size="small"
            onClick={onClose}
            aria-label="ปิดหน้าต่างสแกนเอกสาร"
            sx={{
              color: "rgba(255,255,255,0.8)",
              bgcolor: "rgba(255,255,255,0.1)",
              "&:hover": { bgcolor: "rgba(255,255,255,0.2)" },
            }}
          >
            <X size={16} />
          </IconButton>
        </Stack>

        {/* Body */}
        <Box sx={{ flex: 1, overflowY: "auto", p: 2.25 }}>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED.join(",")}
            style={{ display: "none" }}
            onChange={handleFileChange}
          />

          {error && (
            <Typography role="alert" sx={{ mb: 1.5, fontSize: 12.5, fontWeight: 600, color: "#E11D48" }}>
              {error}
            </Typography>
          )}

          {/* STAGE 1: PICK FILE OR DEMO */}
          {stage === "pick" && (
            <Stack spacing={1.75}>
              <ButtonBase
                onClick={() => fileInputRef.current?.click()}
                sx={{
                  width: "100%",
                  p: 3,
                  borderRadius: "20px",
                  border: "1.5px dashed rgba(212, 175, 55, 0.55)",
                  bgcolor: cardBg,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 1,
                  textAlign: "center",
                  "&:hover": { borderColor: "#C89B3C" },
                }}
              >
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: "14px",
                    bgcolor: "rgba(212, 175, 55, 0.16)",
                    color: "#C89B3C",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Camera size={22} />
                </Box>
                <Typography sx={{ fontSize: 14, fontWeight: 700, color: strongColor }}>
                  ถ่ายรูป หรือ เลือกไฟล์เอกสาร
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: mutedColor }}>
                  รองรับ JPG, PNG, PDF ไม่เกิน 10 MB
                </Typography>
              </ButtonBase>

              <Button
                fullWidth
                variant="contained"
                startIcon={<Sparkles size={16} />}
                onClick={handleDemoScan}
                sx={{
                  py: 1.25,
                  background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                  color: "#08182E",
                  fontWeight: 700,
                  "&:hover": {
                    background: "linear-gradient(90deg, #F0D588, #D4AF37)",
                  },
                }}
              >
                ใช้เอกสารตัวอย่าง (สำหรับสาธิต)
              </Button>

              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{
                  p: 1.25,
                  borderRadius: "14px",
                  bgcolor: lightPhone ? "rgba(13,37,69,0.05)" : "rgba(255,255,255,0.05)",
                }}
              >
                <ShieldCheck size={16} color="#C89B3C" />
                <Typography sx={{ fontSize: 11, color: mutedColor }}>
                  เปิดดูได้เฉพาะ HR และระบบบันทึกทุกครั้งที่มีการเปิด (PDPA)
                </Typography>
              </Stack>
            </Stack>
          )}

          {/* STAGE 2: ANIMATED OCR SCANNING */}
          {stage === "scanning" && (
            <Stack spacing={2} alignItems="center" sx={{ py: 1.5 }}>
              <Box
                sx={{
                  position: "relative",
                  width: "100%",
                  height: 150,
                  borderRadius: "20px",
                  overflow: "hidden",
                  bgcolor: "#09182E",
                  border: "1px solid rgba(212,175,55,0.45)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt={previewFileName}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      opacity: 0.65,
                    }}
                  />
                ) : (
                  <Stack alignItems="center" spacing={0.75} sx={{ color: "#E6C567" }}>
                    <FileCheck2 size={36} />
                    <Typography sx={{ fontSize: 12, color: "rgba(255,255,255,0.8)" }}>
                      {previewFileName}
                    </Typography>
                  </Stack>
                )}

                {/* Animated Golden Laser Scan Line */}
                <Box
                  className="ocr-scan-line"
                  sx={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    height: 3,
                    background:
                      "linear-gradient(90deg, transparent, #F5DF99, #D4AF37, #F5DF99, transparent)",
                    boxShadow: "0 0 18px 4px rgba(212,175,55,0.75)",
                  }}
                />
              </Box>

              <Box sx={{ width: "100%" }}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: strongColor }}>
                    กำลังจำลองการอ่านเอกสาร...
                  </Typography>
                  <Typography className="tabular-nums" sx={{ fontSize: 12, fontWeight: 700, color: "#C89B3C" }}>
                    {scanProgress}%
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={scanProgress}
                  sx={{
                    height: 7,
                    borderRadius: 99,
                    bgcolor: lightPhone ? "rgba(13,37,69,0.1)" : "rgba(255,255,255,0.12)",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 99,
                      background: "linear-gradient(90deg, #C89B3C, #F5DF99)",
                    },
                  }}
                />
                <Typography sx={{ mt: 1, fontSize: 11.5, color: mutedColor }}>
                  {scanProgress < 50
                    ? "1/3 ตรวจสอบความคมชัดและขอบเอกสาร..."
                    : scanProgress < 85
                    ? "2/3 แปลงข้อความภาษาไทยและจับคู่ฟิลด์..."
                    : "3/3 ตรวจสอบความถูกต้องและปิดบังข้อมูล PDPA..."}
                </Typography>
              </Box>
            </Stack>
          )}

          {/* STAGE 3: OCR RESULT & CONFIRM */}
          {stage === "result" && draftRecord && (
            <Stack spacing={1.5}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{
                  p: 1.5,
                  borderRadius: "16px",
                  bgcolor: lightPhone ? "rgba(13,37,69,0.06)" : "rgba(212,175,55,0.14)",
                  border: "1px solid rgba(212,175,55,0.3)",
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <CheckCircle2 size={18} color="#C89B3C" />
                  <Box>
                    <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: strongColor }}>
                      พร้อมส่งให้ HR ตรวจ
                    </Typography>
                    <Typography sx={{ fontSize: 11, color: mutedColor }}>
                      ไฟล์: {draftRecord.fileName}
                    </Typography>
                  </Box>
                </Stack>
                <Chip
                  size="small"
                  className="tabular-nums"
                  label="ผลอ่านจำลอง"
                  sx={{
                    height: 22,
                    fontSize: 10.5,
                    bgcolor: "#0D2545",
                    color: "#F0D588",
                  }}
                />
              </Stack>

              {/* Extracted Structured Fields */}
              <Stack
                spacing={1}
                sx={{
                  p: 1.75,
                  borderRadius: "18px",
                  bgcolor: cardBg,
                  border: lightPhone
                    ? "1px solid rgba(13,37,69,0.08)"
                    : "1px solid rgba(212,175,55,0.18)",
                }}
              >
                <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: "#C89B3C" }}>
                  ตัวอย่างข้อมูลที่ OCR จะอ่านได้ (จำลอง ไม่ได้อ่านจากไฟล์จริง)
                </Typography>
                {draftRecord.fields.map((f) => (
                  <Box
                    key={f.label}
                    sx={{
                      pb: 0.75,
                      borderBottom: lightPhone
                        ? "1px solid rgba(13,37,69,0.06)"
                        : "1px solid rgba(255,255,255,0.08)",
                      "&:last-of-type": { pb: 0, borderBottom: "none" },
                    }}
                  >
                    <Typography sx={{ fontSize: 10.5, color: mutedColor }}>
                      {f.label}
                    </Typography>
                    <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: strongColor }}>
                      {f.value}
                    </Typography>
                  </Box>
                ))}
              </Stack>

              <Stack direction="row" spacing={1}>
                <Button
                  variant="outlined"
                  startIcon={<Upload size={14} />}
                  onClick={() => setStage("pick")}
                  sx={{ flexShrink: 0, fontSize: 12 }}
                >
                  เลือกใหม่
                </Button>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<CheckCircle2 size={15} />}
                  disabled={sending || !file}
                  onClick={handleSubmit}
                  sx={{
                    fontSize: 12.5,
                    background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                    color: "#08182E",
                    fontWeight: 700,
                    "&:hover": {
                      background: "linear-gradient(90deg, #F0D588, #D4AF37)",
                    },
                  }}
                >
                  {sending ? "กำลังส่ง..." : "ยืนยันส่งเอกสารให้ HR"}
                </Button>
              </Stack>
            </Stack>
          )}
        </Box>
      </Box>
    </Box>
  );
  return centered ? <Portal>{modal}</Portal> : modal;
}
