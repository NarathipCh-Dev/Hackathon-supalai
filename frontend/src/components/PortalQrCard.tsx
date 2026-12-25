"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  Grow,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Check,
  Copy,
  Maximize2,
  QrCode,
  ScanLine,
  Smartphone,
  Sparkles,
  Wifi,
  X,
} from "lucide-react";

interface PortalQrCardProps {
  employeeId: string;
  employeeLabel: string;
  onOpenAiDemo: () => void;
  onOpenDocsDemo: () => void;
}

export function PortalQrCard({
  employeeId,
  employeeLabel,
  onOpenAiDemo,
  onOpenDocsDemo,
}: PortalQrCardProps) {
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [useLan, setUseLan] = useState(true);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    fetch("/api/network-info")
      .then((r) => (r.ok ? r.json() : null))
      .then((info: { lanIp?: string | null } | null) => {
        if (info?.lanIp) {
          setLanIp(info.lanIp);
        }
      })
      .catch(() => {
        // Fallback to window origin
      });
  }, []);

  const portalUrl = useMemo(() => {
    const port =
      typeof window !== "undefined" && window.location.port
        ? window.location.port
        : "3000";
    const protocol =
      typeof window !== "undefined" ? window.location.protocol : "http:";
    if (useLan && lanIp) {
      return `${protocol}//${lanIp}:${port}/portal?emp=${encodeURIComponent(
        employeeId
      )}`;
    }
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    return `${origin}/portal?emp=${encodeURIComponent(employeeId)}`;
  }, [employeeId, lanIp, useLan]);

  useEffect(() => {
    let active = true;
    QRCode.toString(portalUrl, {
      type: "svg",
      margin: 2,
      width: 220,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0D2545",
        light: "#FFFFFF",
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup("");
      });
    return () => {
      active = false;
    };
  }, [portalUrl]);

  function handleCopy() {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(portalUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <>
      <Stack
        spacing={2.25}
        sx={{
          width: "100%",
          maxWidth: 330,
          borderRadius: "28px",
          p: 2.75,
          bgcolor: "rgba(13, 28, 52, 0.82)",
          border: "1px solid rgba(212, 175, 55, 0.28)",
          boxShadow: "0 24px 56px -14px rgba(0,0,0,0.55)",
          color: "#FFFFFF",
        }}
      >
        {/* Header */}
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1} alignItems="center">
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
              }}
            >
              <QrCode size={18} />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 14.5, fontWeight: 700, color: "#FFF" }}>
                สแกนเปิดบนมือถือจริง
              </Typography>
              <Typography sx={{ fontSize: 11, color: "#E6C567" }}>
                บัญชี: {employeeLabel}
              </Typography>
            </Box>
          </Stack>

          <Tooltip title="ขยาย QR เต็มจอสำหรับพรีเซนต์">
            <IconButton
              size="small"
              onClick={() => setZoomOpen(true)}
              aria-label="ขยาย QR Code เต็มจอ"
              sx={{
                color: "#F0D588",
                bgcolor: "rgba(255,255,255,0.08)",
                "&:hover": { bgcolor: "rgba(255,255,255,0.16)" },
              }}
            >
              <Maximize2 size={15} />
            </IconButton>
          </Tooltip>
        </Stack>

        {/* Real Scannable QR Code SVG */}
        <Box
          onClick={() => setZoomOpen(true)}
          sx={{
            mx: "auto",
            width: 212,
            height: 212,
            p: 1.5,
            borderRadius: "22px",
            bgcolor: "#FFFFFF",
            border: "3px solid rgba(212, 175, 55, 0.55)",
            boxShadow: "0 16px 36px -10px rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            transition: "transform 200ms ease",
            "&:hover": { transform: "scale(1.02)" },
            "& svg": {
              width: "100%",
              height: "100%",
              display: "block",
            },
          }}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />

        {/* Wi-Fi LAN vs Localhost toggle */}
        <Stack spacing={1}>
          {lanIp && (
            <Stack direction="row" spacing={0.75} justifyContent="center">
              <Chip
                clickable
                size="small"
                icon={<Wifi size={12} />}
                label={`Wi-Fi LAN (${lanIp})`}
                onClick={() => setUseLan(true)}
                sx={{
                  fontSize: 11,
                  bgcolor: useLan ? "#D4AF37" : "rgba(255,255,255,0.08)",
                  color: useLan ? "#08182E" : "#CBD5E1",
                  "& .MuiChip-icon": { color: "inherit" },
                }}
              />
              <Chip
                clickable
                size="small"
                label="Localhost"
                onClick={() => setUseLan(false)}
                sx={{
                  fontSize: 11,
                  bgcolor: !useLan ? "#D4AF37" : "rgba(255,255,255,0.08)",
                  color: !useLan ? "#08182E" : "#CBD5E1",
                }}
              />
            </Stack>
          )}

          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            sx={{
              px: 1.25,
              py: 0.75,
              borderRadius: "12px",
              bgcolor: "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <Typography
              noWrap
              sx={{
                flex: 1,
                fontSize: 11,
                fontFamily: "monospace",
                color: "rgba(255,255,255,0.85)",
              }}
            >
              {portalUrl}
            </Typography>
            <IconButton
              size="small"
              onClick={handleCopy}
              aria-label="คัดลอกลิงก์พอร์ทัล"
              sx={{ color: copied ? "#4ADE80" : "#F0D588", p: 0.5 }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </IconButton>
          </Stack>

          <Typography sx={{ fontSize: 11, color: "rgba(255,255,255,0.62)", textAlign: "center" }}>
            เชื่อม Wi-Fi วงเดียวกันแล้วใช้กล้องมือถือสแกนเปิดใช้งานจริงได้ทันที
          </Typography>
        </Stack>

        {/* Quick Interactive Pitch Triggers */}
        <Stack
          spacing={1}
          sx={{
            pt: 1.75,
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <Typography
            sx={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: "#E6C567",
            }}
          >
            ทดลองฟีเจอร์เด่นในพอร์ทัล
          </Typography>
          <Button
            fullWidth
            size="small"
            variant="contained"
            startIcon={<Sparkles size={14} />}
            onClick={onOpenAiDemo}
            sx={{
              justifyContent: "flex-start",
              fontSize: 12,
              background: "linear-gradient(90deg, #E6C567, #C89B3C)",
              color: "#08182E",
              "&:hover": {
                background: "linear-gradient(90deg, #F0D588, #D4AF37)",
              },
            }}
          >
            ลองคุยกับ น้องศุภา AI Buddy
          </Button>
          <Button
            fullWidth
            size="small"
            variant="outlined"
            startIcon={<ScanLine size={14} />}
            onClick={onOpenDocsDemo}
            sx={{
              justifyContent: "flex-start",
              fontSize: 12,
              color: "#FFFFFF",
              borderColor: "rgba(212, 175, 55, 0.35)",
              "&:hover": {
                borderColor: "#F0D588",
                bgcolor: "rgba(212, 175, 55, 0.1)",
              },
            }}
          >
            ทดสอบอัปโหลด & สแกน OCR เอกสาร
          </Button>
        </Stack>
      </Stack>

      {/* Fullscreen Presenter QR Dialog */}
      <Dialog
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        slots={{ transition: Grow }}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent sx={{ p: 3.5, textAlign: "center" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Smartphone size={18} color="#C89B3C" />
              <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
                Supalai Welcome Mobile Portal
              </Typography>
            </Stack>
            <IconButton size="small" onClick={() => setZoomOpen(false)} aria-label="ปิด">
              <X size={18} />
            </IconButton>
          </Stack>

          <Box
            sx={{
              mx: "auto",
              width: 280,
              height: 280,
              p: 2,
              borderRadius: "24px",
              bgcolor: "#FFFFFF",
              border: "3px solid rgba(212, 175, 55, 0.55)",
              boxShadow: "0 16px 40px -10px rgba(13,37,69,0.22)",
              "& svg": { width: "100%", height: "100%", display: "block" },
            }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />

          <Typography sx={{ mt: 2, fontSize: 14, fontWeight: 700 }}>
            สแกนด้วยกล้องมือถือเพื่อเปิดพอร์ทัลของ {employeeLabel}
          </Typography>
          <Typography
            sx={{
              mt: 0.75,
              fontSize: 12,
              fontFamily: "monospace",
              color: "text.secondary",
              wordBreak: "break-all",
            }}
          >
            {portalUrl}
          </Typography>

          <Button
            sx={{ mt: 2 }}
            variant="contained"
            color="primary"
            startIcon={copied ? <Check size={15} /> : <Copy size={15} />}
            onClick={handleCopy}
          >
            {copied ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
