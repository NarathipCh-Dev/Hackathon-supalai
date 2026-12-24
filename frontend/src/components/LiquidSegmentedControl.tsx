"use client";

import React from "react";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

interface LiquidSegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  fullWidth?: boolean;
  rebindKey?: string | boolean | number;
  className?: string;
}

/**
 * Reusable Talmo-style segmented pill track with 2-spring liquid water-flow capsule!
 */
export function LiquidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  fullWidth = false,
  rebindKey,
  className = "",
}: LiquidSegmentedControlProps<T>) {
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
    <div
      className={`rounded-full bg-[#0D2545]/[0.055] p-1 dark:bg-[#13243C]/90 ${
        fullWidth ? "w-full" : "inline-flex"
      } ${className}`}
    >
      <div
        ref={containerRef}
        className={`relative flex items-center gap-0.5 ${
          fullWidth ? "w-full" : ""
        }`}
      >
        {/* Flowing Liquid White (Light) / Gold (Dark) Pill */}
        <div
          ref={indicatorRef}
          aria-hidden
          style={{ opacity: 0 }}
          className="pointer-events-none absolute left-0 top-0 bottom-0 z-0 rounded-full bg-white shadow-[0_2px_8px_-1px_rgba(13,37,69,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] will-change-transform dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:shadow-[0_2px_12px_-1px_rgba(212,175,55,0.35)]"
        />
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              ref={setItemRef(opt.id)}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`relative z-10 shrink-0 rounded-full font-medium focus:outline-none transition-colors duration-250 active:scale-[0.97] ${
                fullWidth ? "flex-1 text-center" : ""
              } ${
                size === "sm"
                  ? "px-3.5 py-1.5 text-[12px]"
                  : "px-4 py-1.5 text-[12.5px]"
              } ${
                active
                  ? "text-[#0D2545] font-semibold"
                  : "text-[#5C697C] hover:text-[#0D2545] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
