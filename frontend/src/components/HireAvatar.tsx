import React from "react";
import { Box } from "@mui/material";
import { avatarFont, avatarName } from "@/lib/avatar";

const GRADIENTS = [
  "linear-gradient(135deg, #0D2545 0%, #1E4E8C 55%, #C89B3C 100%)",
  "linear-gradient(135deg, #1B4278 0%, #0D2545 60%, #E6C567 100%)",
  "linear-gradient(135deg, #C89B3C 0%, #9A7422 52%, #0D2545 100%)",
  "linear-gradient(135deg, #1E40AF 0%, #0F2A4F 60%, #D4AF37 100%)",
];

/** วงกลมโปรไฟล์ของพนักงานใหม่ คนเดิมได้สีเดิมทุกหน้า */
export function HireAvatar({ name, size, gold = false, dark = false }: { name: string; size: number; gold?: boolean; dark?: boolean }) {
  const text = avatarName(name);
  const seed = [...name].reduce((n, ch) => (n * 31 + ch.codePointAt(0)!) >>> 0, 7);
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "50%",
        p: size > 60 ? "3px" : "2px",
        background: gold
          ? "linear-gradient(135deg, #F5DF99, #C89B3C)"
          : dark
          ? "linear-gradient(135deg, rgba(212,175,55,0.5), rgba(255,255,255,0.14))"
          : "linear-gradient(135deg, rgba(13,37,69,0.22), rgba(212,175,55,0.45))",
        boxShadow: size > 60 ? (dark ? "0 12px 28px -8px rgba(0,0,0,0.65)" : "0 12px 26px -10px rgba(13,37,69,0.24)") : undefined,
      }}
    >
      <Box
        sx={{
          width: "100%",
          height: "100%",
          borderRadius: "50%",
          background: GRADIENTS[seed % GRADIENTS.length],
          border: size > 60 ? "2px solid" : 0,
          borderColor: dark ? "#0D1726" : "rgba(255,255,255,0.92)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: avatarFont(text, size - 8),
          fontWeight: 700,
          lineHeight: 1.5,
          whiteSpace: "nowrap",
          color: "#FFFFFF",
        }}
      >
        {text}
      </Box>
    </Box>
  );
}
