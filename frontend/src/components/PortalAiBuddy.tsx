"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Box,
  ButtonBase,
  Chip,
  IconButton,
  InputBase,
  Stack,
  Typography,
} from "@mui/material";
import {
  Sparkles,
  X,
  SendHorizontal,
  ArrowRight,
  Bot,
} from "lucide-react";
import { formatThaiDate } from "@/lib/api";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  type PortalHomeData,
} from "@/lib/types";

export type PortalTabId = "home" | "calendar" | "day1" | "docs" | "benefits";
/** แถบเมนูพนักงานใหม่บนจอคอม: เพิ่มหน้าพอร์ทัลแบบจอมือถือ + QR */
export type NewHireTabId = PortalTabId | "portal";

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  action?: {
    label: string;
    tab: PortalTabId;
  };
}

interface PortalAiBuddyProps {
  open: boolean;
  onClose: () => void;
  data: PortalHomeData | null;
  lightPhone: boolean;
  standalone?: boolean;
  placement?: "sheet" | "corner";
  uploadedDocsCount: number;
  onNavigateTab: (tab: PortalTabId) => void;
}

const QUICK_PROMPTS = [
  "วันแรกแต่งตัวยังไง · จอดรถที่ไหน?",
  "ต้องเตรียมเอกสารอะไรบ้าง?",
  "สิทธิ์สวัสดิการเริ่มใช้ได้เมื่อไร?",
  "หัวหน้างานและ Buddy คือใคร?",
  "บริษัทเตรียมอะไรให้แล้วบ้าง?",
];

function generateBuddyReply(
  question: string,
  data: PortalHomeData | null,
  uploadedDocsCount: number
): { text: string; action?: { label: string; tab: PortalTabId } } {
  const q = question.toLowerCase();

  if (!data) {
    return {
      text: "ตอนนี้บัญชีพอร์ทัลของคุณกำลังรอ HR ยืนยันแผนงานครับ เมื่อ HR กดยืนยันแล้ว ข้อมูลวันแรก เอกสาร และสวัสดิการจะแสดงที่นี่ทันทีเลยครับ",
    };
  }

  const firstName = data.name.split(" ")[0];
  const docs = data.documents ?? [];
  const benefits = data.benefits ?? [];
  const prepared = data.preparedForYou ?? [];
  const bringList: string[] = Array.isArray(data.day1?.bring)
    ? data.day1.bring
    : typeof data.day1?.bring === "string" && data.day1.bring.trim()
    ? data.day1.bring
        .split(/[,、\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // 1. Day-1 / Dress code / Parking / Meeting point / Arrival time
  if (
    /วันแรก|แต่งตัว|แต่งกาย|ชุด|จอดรถ|เดินทาง|นัดพบ|กี่โมง|เริ่มงาน|เวลา|นำมา|เอาอะไรไป|day\s*1|dress|park/.test(
      q
    )
  ) {
    const lines: string[] = [
      `สรุปข้อมูลวันแรก (${formatThaiDate(data.startDate)}) ของคุณ${firstName} ครับ:`,
    ];
    if (data.day1?.arrivalTime) {
      lines.push(`• เวลามาถึง: ${data.day1.arrivalTime.slice(0, 5)} น.`);
    }
    if (data.day1?.meetingPoint) {
      lines.push(`• จุดนัดพบ: ${data.day1.meetingPoint}`);
    }
    if (data.day1?.dressCode) {
      lines.push(`• การแต่งกาย: ${data.day1.dressCode}`);
    }
    if (data.day1?.parking) {
      lines.push(`• ที่จอดรถ: ${data.day1.parking}`);
    }
    if (bringList.length > 0) {
      lines.push(`• สิ่งที่ควรนำมา: ${bringList.join(", ")}`);
    }
    if (lines.length === 1) {
      lines.push("ทีม HR กำลังอัปเดตจุดนัดพบและเวลารายงานตัวให้คุณครับ");
    }
    return {
      text: lines.join("\n"),
      action: { label: "เปิดคู่มือวันแรก", tab: "day1" },
    };
  }

  // 2. Documents / Upload / OCR
  if (/เอกสาร|บัตร|บัญชี|ส่ง|อัปโหลด|สแกน|ocr|doc|หลักฐาน|สัญญา/.test(q)) {
    const backendDone = docs.filter((d) =>
      ["verified", "approved", "waived"].includes(d.status)
    ).length;
    const totalDone = Math.min(docs.length, backendDone + uploadedDocsCount);
    const pendingList = docs
      .filter((d) => !["verified", "approved", "waived"].includes(d.status))
      .slice(0, 4)
      .map((d) => `• ${d.name} (${DOC_STATUS_LABELS[d.status] ?? d.status})`);

    const lines = [
      `ตอนนี้เอกสารของคุณ${firstName} ผ่าน/ส่งแล้ว ${totalDone} จาก ${docs.length} รายการครับ`,
      ...(pendingList.length > 0
        ? ["รายการสำคัญที่ต้องเตรียม:", ...pendingList]
        : ["ส่งครบทุกรายการเรียบร้อยแล้วครับ เยี่ยมมาก!"]),
      "คุณสามารถกดสแกน/อัปโหลดด้วยระบบ OCR ในแท็บเอกสารได้ทันทีเลยครับ",
    ];
    return {
      text: lines.join("\n"),
      action: { label: "ไปหน้าอัปโหลดเอกสาร OCR", tab: "docs" },
    };
  }

  // 3. Benefits / Insurance / Provident fund / Welfare
  if (/สวัสดิการ|สิทธิ์|ประกัน|กองทุน|รักษา|เบิก|วันลา|benefit|โบนัส|สหกรณ์/.test(q)) {
    if (benefits.length === 0) {
      return {
        text: "ยังไม่มีข้อมูลสิทธิสวัสดิการในแผนนี้ครับ สามารถสอบถามเพิ่มเติมกับทีม HR ได้เลย",
        action: { label: "ดูแท็บสิทธิ์", tab: "benefits" },
      };
    }
    const lines = [
      `สิทธิสวัสดิการของคุณ${firstName} (${benefits.length} รายการ):`,
      ...benefits.map((b) => {
        const dateNote = b.eligibleDate
          ? `เริ่มใช้ ${formatThaiDate(b.eligibleDate)}`
          : BENEFIT_STATUS_LABELS[b.status] ?? b.status;
        return `• ${b.name} — ${dateNote}`;
      }),
    ];
    return {
      text: lines.join("\n"),
      action: { label: "ดูรายละเอียดสวัสดิการทั้งหมด", tab: "benefits" },
    };
  }

  // 4. Manager & Buddy
  if (/หัวหน้า|พี่เลี้ยง|buddy|ติดต่อ|ใครดูแล|manager|ทีม/.test(q)) {
    return {
      text: [
        `ผู้ดูแลของคุณ${firstName} ตลอดช่วง 119 วันแรกครับ:`,
        `• หัวหน้างาน: ${data.manager || "กำลังยืนยันชื่อหัวหน้างาน"}`,
        `• Buddy พี่เลี้ยง: ${data.buddy || "กำลังจับคู่พี่เลี้ยงให้คุณ"}`,
        "หากมีข้อสงสัยเรื่องงานหรือสภาพแวดล้อม ติดต่อหัวหน้างานได้จากการ์ด \"เจอปัญหา?\" ในหน้าหลักครับ",
      ].join("\n"),
      action: { label: "กลับหน้าหลัก", tab: "home" },
    };
  }

  // 5. Prepared items / Laptop / Email / Readiness
  if (/เตรียม|คอม|โน้ตบุ๊ก|อีเมล|บัตรพนักงาน|พร้อม|laptop|it|อุปกรณ์|โต๊ะ/.test(q)) {
    const done = prepared.filter((p) => p.done).length;
    const lines = [
      `บริษัทเตรียมความพร้อมให้คุณ${firstName} แล้ว ${done}/${prepared.length} รายการครับ:`,
      ...prepared.map((p) => `${p.done ? "✓" : "○"} ${p.title} (${p.done ? "พร้อมแล้ว" : "กำลังดำเนินการ"})`),
    ];
    return {
      text: lines.join("\n"),
      action: { label: "ดูสถานะความพร้อม", tab: "home" },
    };
  }

  // 6. Probation / 119 days / Timeline / Calendar
  if (/ทดลองงาน|ผ่านโปร|119|ไทม์ไลน์|ประเมิน|timeline|probation|ปฏิทิน|เดดไลน์|กำหนดการ|วันหมดโปร/.test(q)) {
    const milestones = (data.timeline ?? []).slice(0, 5);
    const lines = [
      `กำหนดการและเส้นทาง 119 วันของคุณ${firstName} (เริ่มงาน ${formatThaiDate(data.startDate)}):`,
      ...(milestones.length > 0
        ? milestones.map(
            (m) => `${m.done ? "✓" : "•"} ${m.name} (${formatThaiDate(m.dueDate)})`
          )
        : ["ระบบจะแจ้งเตือนหมุดหมาย 30 / 60 / 90 และ 119 วันให้อัตโนมัติครับ"]),
    ];
    return {
      text: lines.join("\n"),
      action: { label: "เปิดปฏิทินกำหนดการ", tab: "calendar" },
    };
  }

  // Default helpful greeting / fallback
  return {
    text: `น้องศุภา AI Buddy พร้อมช่วยคุณ${firstName} ตลอด 119 วันครับ ลองถามเรื่อง **วันแรก/การแต่งกาย/ที่จอดรถ**, **เอกสารที่ต้องส่ง**, **สิทธิสวัสดิการ**, **หัวหน้าและ Buddy**, หรือ **อุปกรณ์ที่บริษัทเตรียมให้** ได้เลยครับ!`,
  };
}

export function PortalAiBuddy({
  open,
  onClose,
  data,
  lightPhone,
  standalone = false,
  placement = "sheet",
  uploadedDocsCount,
  onNavigateTab,
}: PortalAiBuddyProps) {
  const firstName = data?.name?.split(" ")[0] ?? "พนักงานใหม่";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Reset welcome message when employee changes
  useEffect(() => {
    setMessages([
      {
        id: `welcome-${data?.name ?? "init"}`,
        sender: "ai",
        text: `สวัสดีคุณ${firstName}! ผมคือน้องศุภา AI Buddy ยินดีต้อนรับสู่ครอบครัวศุภาลัยครับ ✨\nถามเรื่องวันแรก เอกสาร หรือสวัสดิการได้เลย — ผมดึงข้อมูลจริงจากแผนของคุณมาตอบให้ทันทีครับ`,
      },
    ]);
  }, [data?.name, firstName]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, thinking, open]);

  if (!open) return null;

  function handleSend(text: string) {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setThinking(true);

    window.setTimeout(() => {
      const reply = generateBuddyReply(trimmed, data, uploadedDocsCount);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: "ai",
          text: reply.text,
          action: reply.action,
        },
      ]);
      setThinking(false);
    }, 380);
  }

  const sheetBg = lightPhone ? "#F8F6F1" : "#081222";
  const bubbleAiBg = lightPhone ? "#FFFFFF" : "rgba(18, 35, 62, 0.96)";
  const strongColor = lightPhone ? "#0D2545" : "#F5F3EE";
  const mutedColor = lightPhone ? "#637082" : "#94A3B8";
  const isCorner = placement === "corner";

  const chatPanel = (
    <Box
      className="animate-view-enter"
      sx={
        isCorner
          ? {
              position: "fixed",
              right: { xs: 12, md: 28 },
              bottom: { xs: 146, md: 82 },
              zIndex: 1200,
              width: { xs: "calc(100vw - 24px)", sm: 380 },
              height: {
                xs: "min(500px, calc(100vh - 172px))",
                md: "min(540px, calc(100vh - 116px))",
              },
              display: "flex",
              flexDirection: "column",
              borderRadius: "24px",
              overflow: "hidden",
              bgcolor: sheetBg,
              border: lightPhone
                ? "1px solid rgba(13, 37, 69, 0.14)"
                : "1px solid rgba(212, 175, 55, 0.34)",
              boxShadow: lightPhone
                ? "0 24px 60px -12px rgba(13, 37, 69, 0.32), 0 0 0 1px rgba(255,255,255,0.75) inset"
                : "0 28px 64px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(212,175,55,0.16)",
              transformOrigin: "bottom right",
            }
          : {
              width: "100%",
              maxWidth: standalone ? 448 : "100%",
              height: "84%",
              display: "flex",
              flexDirection: "column",
              borderTopLeftRadius: "28px",
              borderTopRightRadius: "28px",
              overflow: "hidden",
              bgcolor: sheetBg,
              borderTop: "1px solid rgba(212, 175, 55, 0.35)",
              boxShadow: "0 -18px 48px rgba(0, 0, 0, 0.45)",
            }
      }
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
            borderBottom: "1px solid rgba(212, 175, 55, 0.28)",
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Avatar
              sx={{
                width: 36,
                height: 36,
                background: "linear-gradient(135deg, #F0D588, #C89B3C)",
                color: "#08182E",
              }}
            >
              <Bot size={19} />
            </Avatar>
            <Box>
              <Stack direction="row" alignItems="center" spacing={0.75}>
                <Typography sx={{ fontSize: 14, fontWeight: 700, color: "#FFF" }}>
                  น้องศุภา AI Buddy
                </Typography>
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    bgcolor: "#4ADE80",
                    boxShadow: "0 0 8px #4ADE80",
                  }}
                />
              </Stack>
              <Typography sx={{ fontSize: 10.5, color: "#E6C567" }}>
                ตัวสาธิต · ตอบคำถามที่เตรียมไว้จากข้อมูลของคุณ
              </Typography>
            </Box>
          </Stack>

          <IconButton
            size="small"
            onClick={onClose}
            aria-label="ปิดแชท AI Buddy"
            sx={{
              color: "rgba(255,255,255,0.8)",
              bgcolor: "rgba(255,255,255,0.1)",
              "&:hover": { bgcolor: "rgba(255,255,255,0.2)" },
            }}
          >
            <X size={16} />
          </IconButton>
        </Stack>

        {/* Chat Messages */}
        <Box
          ref={scrollRef}
          sx={{ flex: 1, overflowY: "auto", px: 2, py: 2, display: "flex", flexDirection: "column", gap: 1.5 }}
        >
          {messages.map((m) => {
            const isUser = m.sender === "user";
            return (
              <Box
                key={m.id}
                sx={{
                  alignSelf: isUser ? "flex-end" : "flex-start",
                  maxWidth: "88%",
                }}
              >
                <Box
                  sx={{
                    px: 1.75,
                    py: 1.25,
                    borderRadius: isUser
                      ? "18px 18px 4px 18px"
                      : "18px 18px 18px 4px",
                    bgcolor: isUser ? "#0D2545" : bubbleAiBg,
                    color: isUser ? "#FFFFFF" : strongColor,
                    border: isUser
                      ? "1px solid rgba(212,175,55,0.35)"
                      : lightPhone
                      ? "1px solid rgba(13,37,69,0.08)"
                      : "1px solid rgba(212,175,55,0.18)",
                    boxShadow: "0 2px 10px -4px rgba(13,37,69,0.12)",
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: 12.5,
                      lineHeight: 1.55,
                      whiteSpace: "pre-line",
                    }}
                  >
                    {m.text}
                  </Typography>

                  {m.action && (
                    <ButtonBase
                      onClick={() => {
                        onNavigateTab(m.action!.tab);
                        onClose();
                      }}
                      sx={{
                        mt: 1,
                        px: 1.25,
                        py: 0.6,
                        borderRadius: 9999,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background: "linear-gradient(90deg, #E6C567, #C89B3C)",
                        color: "#08182E",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.5,
                      }}
                    >
                      <span>{m.action.label}</span>
                      <ArrowRight size={13} />
                    </ButtonBase>
                  )}
                </Box>
              </Box>
            );
          })}

          {thinking && (
            <Box
              sx={{
                alignSelf: "flex-start",
                px: 1.75,
                py: 1.15,
                borderRadius: "18px 18px 18px 4px",
                bgcolor: bubbleAiBg,
                border: "1px solid rgba(212,175,55,0.22)",
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              <Sparkles size={14} color="#C89B3C" />
              <Typography sx={{ fontSize: 12, color: mutedColor }}>
                กำลังตรวจสอบข้อมูลของคุณ...
              </Typography>
            </Box>
          )}
        </Box>

        {/* Quick Question Chips */}
        <Stack
          direction="row"
          spacing={0.75}
          sx={{
            overflowX: "auto",
            px: 2,
            py: 1,
            borderTop: lightPhone
              ? "1px solid rgba(13,37,69,0.06)"
              : "1px solid rgba(212,175,55,0.12)",
          }}
        >
          {QUICK_PROMPTS.map((prompt) => (
            <Chip
              key={prompt}
              clickable
              size="small"
              label={prompt}
              onClick={() => handleSend(prompt)}
              sx={{
                flexShrink: 0,
                fontSize: 11.5,
                bgcolor: lightPhone ? "#FFFFFF" : "rgba(255,255,255,0.08)",
                color: strongColor,
                border: lightPhone
                  ? "1px solid rgba(13,37,69,0.12)"
                  : "1px solid rgba(212,175,55,0.24)",
                "&:hover": {
                  borderColor: "#C89B3C",
                },
              }}
            />
          ))}
        </Stack>

        {/* Input Row */}
        <Stack
          component="form"
          direction="row"
          spacing={1}
          alignItems="center"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          sx={{
            px: 1.75,
            py: 1.25,
            bgcolor: lightPhone ? "#FFFFFF" : "#0D1A2E",
            borderTop: lightPhone
              ? "1px solid rgba(13,37,69,0.08)"
              : "1px solid rgba(212,175,55,0.18)",
          }}
        >
          <InputBase
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์คำถาม เช่น จอดรถที่ไหน, เอกสาร..."
            sx={{
              flex: 1,
              fontSize: 13,
              px: 1.5,
              py: 0.75,
              borderRadius: 9999,
              bgcolor: lightPhone ? "#F3F1EB" : "rgba(255,255,255,0.08)",
              color: strongColor,
            }}
          />
          <IconButton
            type="submit"
            disabled={!input.trim() || thinking}
            aria-label="ส่งข้อความ"
            sx={{
              width: 38,
              height: 38,
              background: "linear-gradient(135deg, #E6C567, #C89B3C)",
              color: "#08182E",
              "&.Mui-disabled": {
                background: "rgba(148,163,184,0.25)",
                color: "rgba(148,163,184,0.6)",
              },
            }}
          >
            <SendHorizontal size={16} />
          </IconButton>
        </Stack>
      </Box>
  );

  if (isCorner) {
    return chatPanel;
  }

  return (
    <Box
      sx={{
        position: standalone ? "fixed" : "absolute",
        inset: 0,
        zIndex: 50,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        alignItems: "center",
        bgcolor: "rgba(5, 11, 22, 0.56)",
        backdropFilter: "blur(4px)",
      }}
    >
      {/* Tap backdrop to close */}
      <Box sx={{ flex: 1, width: "100%" }} onClick={onClose} />
      {chatPanel}
    </Box>
  );
}
