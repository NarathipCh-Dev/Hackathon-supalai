"use client";

import React from "react";
import { Box, ButtonBase, useTheme } from "@mui/material";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
  /** จุดแดงมุมขวาบน: มีเรื่องรอทำในแท็บนี้ */
  dot?: boolean;
}

interface LiquidSegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  fullWidth?: boolean;
  rebindKey?: string | boolean | number;
}

/**
 * MUI 7 Segmented Control with 2-Spring Liquid Water-Flow Pill!
 */
export function LiquidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  fullWidth = false,
  rebindKey,
}: LiquidSegmentedControlProps<T>) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const { containerRef, indicatorRef, setItemRef } = useLiquidIndicator<T>(
    value,
    {
      axis: "x",
      leadStiffness: 330,
      leadDamping: 30,
      trailStiffness: 115,
      trailDamping: 18,
      squashFactor: 0.32,
      rebindKey,
    }
  );

  return (
    <Box
      sx={{
        display: fullWidth ? "flex" : "inline-flex",
        width: fullWidth ? "100%" : "auto",
        maxWidth: "100%",
        overflowX: "auto", // จอมือถือเลื่อนแท็บได้ ไม่ดันหน้ากว้างเกิน
        scrollbarWidth: "none",
        borderRadius: 9999,
        p: "4px",
        bgcolor: isDark ? "rgba(19, 36, 60, 0.9)" : "rgba(255, 255, 255, 0.56)",
        backdropFilter: isDark ? undefined : "blur(14px)",
        border: isDark
          ? "1px solid rgba(212, 175, 55, 0.14)"
          : "1px solid rgba(255, 255, 255, 0.88)",
        boxShadow: isDark
          ? "none"
          : "0 6px 20px -8px rgba(13, 37, 69, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 0 0 1px rgba(13, 37, 69, 0.05)",
      }}
    >
      <Box
        ref={containerRef}
        sx={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: "2px",
          width: fullWidth ? "100%" : "auto",
        }}
      >
        {/* Flowing Liquid Pill */}
        <Box
          ref={indicatorRef}
          aria-hidden
          sx={{
            opacity: 0,
            pointerEvents: "none",
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            zIndex: 0,
            borderRadius: 9999,
            willChange: "transform, width",
            background: isDark
              ? "linear-gradient(90deg, #E6C567 0%, #C89B3C 100%)"
              : "#FFFFFF",
            boxShadow: isDark
              ? "0 2px 12px -1px rgba(212, 175, 55, 0.35)"
              : "0 2px 8px -1px rgba(13, 37, 69, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
          }}
        />
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <ButtonBase
              key={opt.id}
              ref={setItemRef(opt.id)}
              onClick={() => onChange(opt.id)}
              disableRipple
              sx={{
                position: "relative",
                zIndex: 1,
                flex: fullWidth ? 1 : "0 0 auto",
                flexShrink: 0,
                borderRadius: 9999,
                px: size === "sm" ? 1.75 : 2,
                py: 0.75,
                fontSize: size === "sm" ? 12 : 12.5,
                fontWeight: active ? 600 : 500,
                fontFamily: "inherit",
                whiteSpace: "nowrap",
                color: active
                  ? "#0D2545"
                  : isDark
                  ? "#94A3B8"
                  : "#5C697C",
                transition: "color 220ms ease, transform 150ms ease",
                "&:hover": {
                  color: active ? "#0D2545" : isDark ? "#FFFFFF" : "#0D2545",
                },
                "&:active": {
                  transform: "scale(0.97)",
                },
              }}
            >
              {opt.label}
              {opt.dot && (
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    position: "absolute",
                    top: 2,
                    right: 5,
                    width: 9,
                    height: 9,
                    borderRadius: "50%",
                    bgcolor: "#E5484D",
                    boxShadow: isDark ? "0 0 0 2px #13243C" : "0 0 0 2px #FFFFFF",
                  }}
                />
              )}
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
