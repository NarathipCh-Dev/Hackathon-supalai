"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  ButtonBase,
  IconButton,
  InputAdornment,
  Popover,
  Stack,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface GlassDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextIso: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  fullWidth?: boolean;
  size?: "small" | "medium";
}

const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

function parseIso(iso: string): { year: number; month: number; day: number } | null {
  const m = iso?.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatThaiFull(iso: string): string {
  const p = parseIso(iso);
  if (!p) return "";
  return `${p.day} ${THAI_MONTHS_SHORT[p.month]} ${p.year + 543}`;
}

function todayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
    iso: toIso(now.getFullYear(), now.getMonth(), now.getDate()),
  };
}

function addDaysFromBase(baseIso: string, days: number): string {
  const p = parseIso(baseIso) ?? todayParts();
  const d = new Date(p.year, p.month, p.day + days);
  return toIso(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Supalai Prestige Frosted Glass Thai Date Picker (Pure MUI 7)
 * Replaces native browser `<input type="date">` with a luminous glassmorphic
 * Buddhist-year Thai calendar popover in both Light and Dark mode.
 */
export function GlassDatePicker({
  value,
  onChange,
  label,
  placeholder = "เลือกวันที่",
  required = false,
  fullWidth = true,
  size = "small",
}: GlassDatePickerProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);

  const today = useMemo(() => todayParts(), []);
  const parsed = parseIso(value);
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.month);

  function handleOpen(e: React.MouseEvent<HTMLElement>) {
    const cur = parseIso(value);
    if (cur) {
      setViewYear(cur.year);
      setViewMonth(cur.month);
    } else {
      setViewYear(today.year);
      setViewMonth(today.month);
    }
    setMonthPickerOpen(false);
    setAnchorEl(e.currentTarget);
  }

  function handleSelectDate(iso: string) {
    onChange(iso);
    setAnchorEl(null);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  // Build 42-cell grid including subtle prev/next month spillover days
  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMo = viewMonth === 0 ? 11 : viewMonth - 1;
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMo = viewMonth === 11 ? 0 : viewMonth + 1;

    const list: Array<{ day: number; iso: string; inMonth: boolean }> = [];
    for (let i = firstDow - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      list.push({ day: d, iso: toIso(prevYear, prevMo, d), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ day: d, iso: toIso(viewYear, viewMonth, d), inMonth: true });
    }
    let nextDay = 1;
    while (list.length % 7 !== 0) {
      list.push({
        day: nextDay,
        iso: toIso(nextYear, nextMo, nextDay),
        inMonth: false,
      });
      nextDay++;
    }
    return list;
  }, [viewYear, viewMonth]);

  const open = Boolean(anchorEl);
  const displayValue = formatThaiFull(value);

  return (
    <>
      <TextField
        label={label}
        required={required}
        fullWidth={fullWidth}
        size={size}
        value={displayValue}
        placeholder={placeholder}
        onClick={handleOpen}
        slotProps={{
          inputLabel: { shrink: Boolean(label) || undefined },
          input: {
            readOnly: true,
            endAdornment: (
              <InputAdornment position="end">
                <CalendarDays
                  size={16}
                  color={open ? "#C89B3C" : isDark ? "#E6C567" : "#604320"}
                />
              </InputAdornment>
            ),
            sx: {
              cursor: "pointer",
              "& input": { cursor: "pointer", fontWeight: 600 },
            },
          },
        }}
      />

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 306,
              p: 2,
              borderRadius: "24px",
              overflow: "hidden",
              ...(isDark
                ? {
                    bgcolor: "rgba(54, 37, 18, 0.88)",
                    backgroundImage:
                      "linear-gradient(150deg, rgba(121, 85, 40, 0.72) 0%, rgba(46, 32, 15, 0.94) 100%)",
                    backdropFilter: "blur(24px) saturate(155%)",
                    WebkitBackdropFilter: "blur(24px) saturate(155%)",
                    border: "1px solid rgba(212, 175, 55, 0.34)",
                    boxShadow:
                      "0 28px 64px -14px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(240, 213, 136, 0.22)",
                  }
                : {
                    bgcolor: "rgba(255, 255, 255, 0.76)",
                    backgroundImage:
                      "linear-gradient(155deg, rgba(255, 255, 255, 0.9) 0%, rgba(236, 243, 252, 0.72) 100%)",
                    backdropFilter: "blur(24px) saturate(165%)",
                    WebkitBackdropFilter: "blur(24px) saturate(165%)",
                    border: "1px solid rgba(255, 255, 255, 0.92)",
                    boxShadow:
                      "0 24px 60px -14px rgba(96, 67, 32, 0.24), 0 0 0 1px rgba(96, 67, 32, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
                  }),
            },
          },
        }}
      >
        {/* Header: Thai Month & Buddhist Year + Nav Arrows */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 1.5 }}
        >
          <ButtonBase
            onClick={() => setMonthPickerOpen((v) => !v)}
            sx={{
              px: 1.25,
              py: 0.6,
              borderRadius: "12px",
              display: "inline-flex",
              alignItems: "center",
              gap: 0.6,
              fontFamily: "inherit",
              color: isDark ? "#FFFFFF" : "#604320",
              bgcolor: monthPickerOpen
                ? isDark
                  ? "rgba(212,175,55,0.18)"
                  : "rgba(96, 67, 32,0.08)"
                : "transparent",
              "&:hover": {
                bgcolor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(96, 67, 32,0.06)",
              },
            }}
          >
            <Typography sx={{ fontSize: 14.5, fontWeight: 700 }}>
              {THAI_MONTHS[viewMonth]} {viewYear + 543}
            </Typography>
            <ChevronDown
              size={14}
              style={{
                transform: monthPickerOpen ? "rotate(180deg)" : "none",
                transition: "transform 180ms ease",
              }}
            />
          </ButtonBase>

          <Stack direction="row" spacing={0.5}>
            <IconButton
              size="small"
              onClick={
                monthPickerOpen ? () => setViewYear((y) => y - 1) : prevMonth
              }
              aria-label="ก่อนหน้า"
              sx={{
                width: 30,
                height: 30,
                bgcolor: isDark
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(255,255,255,0.75)",
                border: isDark
                  ? "1px solid rgba(255,255,255,0.1)"
                  : "1px solid rgba(96, 67, 32,0.08)",
                color: isDark ? "#F0EAE2" : "#604320",
              }}
            >
              <ChevronLeft size={15} />
            </IconButton>
            <IconButton
              size="small"
              onClick={
                monthPickerOpen ? () => setViewYear((y) => y + 1) : nextMonth
              }
              aria-label="ถัดไป"
              sx={{
                width: 30,
                height: 30,
                bgcolor: isDark
                  ? "rgba(255,255,255,0.07)"
                  : "rgba(255,255,255,0.75)",
                border: isDark
                  ? "1px solid rgba(255,255,255,0.1)"
                  : "1px solid rgba(96, 67, 32,0.08)",
                color: isDark ? "#F0EAE2" : "#604320",
              }}
            >
              <ChevronRight size={15} />
            </IconButton>
          </Stack>
        </Stack>

        {monthPickerOpen ? (
          /* 12-Month Quick Picker Grid */
          <Box
            className="animate-view-enter"
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 0.75,
              py: 0.5,
            }}
          >
            {THAI_MONTHS_SHORT.map((mLabel, idx) => {
              const active = idx === viewMonth;
              return (
                <ButtonBase
                  key={mLabel}
                  onClick={() => {
                    setViewMonth(idx);
                    setMonthPickerOpen(false);
                  }}
                  sx={{
                    py: 1.1,
                    borderRadius: "12px",
                    fontSize: 12.5,
                    fontWeight: active ? 700 : 500,
                    fontFamily: "inherit",
                    bgcolor: active
                      ? isDark
                        ? "#D4AF37"
                        : "#604320"
                      : isDark
                      ? "rgba(255,255,255,0.05)"
                      : "rgba(255,255,255,0.65)",
                    color: active
                      ? isDark
                        ? "#362612"
                        : "#F5DF99"
                      : isDark
                      ? "#F0EAE2"
                      : "#604320",
                    border: active
                      ? "1px solid rgba(212,175,55,0.6)"
                      : isDark
                      ? "1px solid rgba(255,255,255,0.08)"
                      : "1px solid rgba(96, 67, 32,0.06)",
                  }}
                >
                  {mLabel}
                </ButtonBase>
              );
            })}
          </Box>
        ) : (
          <>
            {/* Weekday Labels */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                textAlign: "center",
                mb: 0.75,
              }}
            >
              {WEEKDAYS.map((w, idx) => (
                <Typography
                  key={w}
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    color:
                      idx === 0 || idx === 6
                        ? "#C89B3C"
                        : isDark
                        ? "#B1A79B"
                        : "#7C7165",
                  }}
                >
                  {w}
                </Typography>
              ))}
            </Box>

            {/* Square-Rounded Date Grid */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: "4px",
              }}
            >
              {calendarCells.map((cell) => {
                const isSelected = value?.slice(0, 10) === cell.iso;
                const isToday = today.iso === cell.iso;
                return (
                  <ButtonBase
                    key={cell.iso}
                    onClick={() => handleSelectDate(cell.iso)}
                    sx={{
                      width: "100%",
                      aspectRatio: "1 / 1",
                      borderRadius: "11px",
                      fontSize: 12.5,
                      fontWeight: isSelected || isToday ? 700 : 500,
                      fontFamily: "inherit",
                      opacity: cell.inMonth ? 1 : 0.36,
                      bgcolor: isSelected
                        ? isDark
                          ? "#D4AF37"
                          : "#604320"
                        : "transparent",
                      background: isSelected
                        ? isDark
                          ? "linear-gradient(135deg, #F0D588, #C89B3C)"
                          : "linear-gradient(135deg, #875F2D, #604320)"
                        : undefined,
                      color: isSelected
                        ? isDark
                          ? "#362612"
                          : "#F5DF99"
                        : isDark
                        ? "#F9F6F1"
                        : "#604320",
                      border:
                        isToday && !isSelected
                          ? "1.5px solid #C89B3C"
                          : isSelected
                          ? "1px solid rgba(240,213,136,0.55)"
                          : "1px solid transparent",
                      boxShadow: isSelected
                        ? isDark
                          ? "0 6px 16px -4px rgba(212,175,55,0.55)"
                          : "0 6px 16px -4px rgba(96, 67, 32,0.45)"
                        : "none",
                      transition: "all 150ms ease",
                      "&:hover": {
                        bgcolor: isSelected
                          ? undefined
                          : isDark
                          ? "rgba(212,175,55,0.16)"
                          : "rgba(96, 67, 32,0.08)",
                        transform: "scale(1.05)",
                      },
                    }}
                  >
                    <span className="tabular-nums">{cell.day}</span>
                  </ButtonBase>
                );
              })}
            </Box>
          </>
        )}

        {/* Glass Footer Quick Shortcuts */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            mt: 1.5,
            pt: 1.25,
            borderTop: isDark
              ? "1px solid rgba(255,255,255,0.1)"
              : "1px solid rgba(96, 67, 32,0.08)",
          }}
        >
          <Stack direction="row" spacing={0.65}>
            {[
              { label: "วันนี้", iso: today.iso },
              { label: "+7 วัน", iso: addDaysFromBase(value || today.iso, 7) },
              { label: "+14 วัน", iso: addDaysFromBase(value || today.iso, 14) },
            ].map((q) => (
              <ButtonBase
                key={q.label}
                onClick={() => handleSelectDate(q.iso)}
                sx={{
                  px: 1.1,
                  py: 0.45,
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: "inherit",
                  bgcolor: isDark
                    ? "rgba(255,255,255,0.07)"
                    : "rgba(255,255,255,0.8)",
                  border: isDark
                    ? "1px solid rgba(212,175,55,0.22)"
                    : "1px solid rgba(96, 67, 32,0.09)",
                  color: isDark ? "#F0D588" : "#604320",
                  "&:hover": {
                    borderColor: "#C89B3C",
                  },
                }}
              >
                {q.label}
              </ButtonBase>
            ))}
          </Stack>

          {!required && value && (
            <ButtonBase
              onClick={() => handleSelectDate("")}
              sx={{
                px: 1,
                py: 0.4,
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 600,
                color: "text.secondary",
                "&:hover": { color: "error.main" },
              }}
            >
              ล้าง
            </ButtonBase>
          )}
        </Stack>
      </Popover>
    </>
  );
}
