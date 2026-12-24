"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  CheckCircle2,
  Circle,
  MapPin,
  Shirt,
  Car,
  Clock,
  FileText,
  Gift,
  Users,
  RefreshCw,
  Home,
  CalendarDays,
  Backpack,
  ExternalLink,
  Sun,
  Moon,
  AlertCircle,
  CheckCheck,
  ShieldCheck,
} from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  STATUS_LABELS,
  type PortalHomeData,
} from "@/lib/types";
import { useLiquidIndicator } from "@/lib/useLiquidIndicator";

const DEMO_HIRES = [
  { id: "EMP-DEMO-0001", short: "ปาล์ม", tag: "ประจำ · ออฟฟิศ" },
  { id: "EMP-DEMO-0002", short: "บีม", tag: "สัญญาจ้าง · ไซต์งาน" },
  { id: "EMP-DEMO-0003", short: "ฟ้า", tag: "ฝึกงาน · ออฟฟิศ" },
];

type PortalTab = "home" | "day1" | "docs" | "benefits";

interface MobilePortalViewProps {
  /** When true (on /portal route), renders edge-to-edge native mobile web app */
  standalone?: boolean;
}

export function MobilePortalView({ standalone = false }: MobilePortalViewProps) {
  const [employeeId, setEmployeeId] = useState("EMP-DEMO-0001");
  const [tab, setTab] = useState<PortalTab>("home");
  const [lightPhone, setLightPhone] = useState(true);
  const [data, setData] = useState<PortalHomeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    containerRef: tabBarRef,
    indicatorRef: tabIndicatorRef,
    setItemRef: setTabRef,
  } = useLiquidIndicator<PortalTab>(tab, {
    axis: "x",
    leadStiffness: 330,
    leadDamping: 29,
    trailStiffness: 120,
    trailDamping: 18,
    squashFactor: 0.28,
    rebindKey: `${standalone}-${Boolean(data)}`,
  });

  async function loadPortal(empId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPortalHome(empId);
      setData(res);
    } catch (err) {
      setData(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPortal(employeeId);
  }, [employeeId]);

  const preparedDone = data?.preparedForYou?.filter((p) => p.done).length ?? 0;
  const preparedTotal = data?.preparedForYou?.length ?? 0;
  const readyPct =
    preparedTotal > 0 ? Math.round((preparedDone / preparedTotal) * 100) : 0;

  const docsDone =
    data?.documents?.filter((d) =>
      ["verified", "approved", "waived"].includes(d.status)
    ).length ?? 0;
  const docsTotal = data?.documents?.length ?? 0;

  const bringList: string[] = Array.isArray(data?.day1?.bring)
    ? data.day1.bring
    : typeof data?.day1?.bring === "string" && data.day1.bring.trim()
    ? data.day1.bring.split(/[,、\n]+/).map((s) => s.trim()).filter(Boolean)
    : [];

  const phoneBg = lightPhone
    ? "bg-[#F6F4EF] text-[#0D213B]"
    : "bg-[#07101E] text-white";
  const cardBg = lightPhone
    ? "bg-white border border-[#0D2545]/[0.08] shadow-[0_2px_12px_-4px_rgba(13,37,69,0.06)]"
    : "bg-[#0E1C33]/90 border border-[#D4AF37]/18";
  const mutedText = lightPhone ? "text-[#637082]" : "text-slate-400";
  const strongText = lightPhone ? "text-[#0D2545]" : "text-white";

  const phoneBody = (
    <div
      className={`relative flex flex-col overflow-hidden transition-colors duration-300 ${phoneBg} ${
        standalone ? "min-h-screen w-full" : "phone-mockup-frame"
      }`}
    >
      {/* Realistic iOS Status Bar + Dynamic Island (Desktop Preview Only) */}
      {!standalone && (
        <div
          className={`flex shrink-0 items-center justify-between px-7 pt-3 pb-1.5 text-[11px] font-semibold ${
            lightPhone
              ? "bg-[#F6F4EF] text-[#0D213B]"
              : "bg-[#07101E] text-white"
          }`}
        >
          <span className="tabular-nums">9:41</span>
          <span className="h-[22px] w-[88px] rounded-full bg-[#091220] ring-1 ring-white/10" />
          <span className="flex items-center gap-1 text-[10px] opacity-80">
            <span>5G</span>
            <span className="inline-block h-2.5 w-4 rounded-[3px] border border-current p-[1px]">
              <span className="block h-full w-full rounded-[1px] bg-current" />
            </span>
          </span>
        </div>
      )}

      {/* Subtle Top App Header (Clean & scannable) */}
      <div
        className={`sticky top-0 z-20 flex shrink-0 items-center justify-between px-5 pt-3 pb-3 backdrop-blur-xl ${
          lightPhone
            ? "bg-[#F6F4EF]/90 border-b border-[#0D2545]/[0.06]"
            : "bg-[#07101E]/90 border-b border-[#D4AF37]/14"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0D2545] text-[11px] font-extrabold text-[#F0D588] ring-1 ring-[#D4AF37]/40 dark:bg-gradient-to-br dark:from-[#E6C567] dark:to-[#B8892B] dark:text-[#08182E]">
            SP
          </div>
          <div className="leading-tight">
            <div className={`text-[13.5px] font-bold ${strongText}`}>
              Supalai Welcome
            </div>
            <div className="text-[10.5px] font-medium text-[#9A7422] dark:text-[#E6C567]">
              พอร์ทัลพนักงานใหม่
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLightPhone((v) => !v)}
            title={lightPhone ? "สลับโหมดมืด" : "สลับโหมดสว่าง"}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95 ${
              lightPhone
                ? "bg-white text-[#0D2545] border border-[#0D2545]/10"
                : "bg-white/10 text-[#F0D588]"
            }`}
          >
            {lightPhone ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => loadPortal(employeeId)}
            title="รีเฟรชข้อมูล"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95 ${
              lightPhone
                ? "bg-white text-[#0D2545] border border-[#0D2545]/10"
                : "bg-white/10 text-white"
            }`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Standalone Quick Demo Switcher Pill Row (for easy demo on real phones!) */}
      {standalone && (
        <div className="flex items-center gap-1.5 overflow-x-auto px-5 pt-3 pb-1">
          {DEMO_HIRES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setEmployeeId(h.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                employeeId === h.id
                  ? "bg-[#0D2545] text-[#F0D588] ring-1 ring-[#D4AF37]/40"
                  : lightPhone
                  ? "bg-white text-[#526075] border border-[#0D2545]/10"
                  : "bg-white/10 text-slate-300"
              }`}
            >
              {h.short} ({h.tag.split(" · ")[1]})
            </button>
          ))}
        </div>
      )}

      {/* Scrollable Mobile Content Area */}
      <div className="flex-1 overflow-y-auto px-4 pt-3.5 pb-24">
        {error ? (
          <div className={`rounded-3xl p-6 text-center ${cardBg}`}>
            <AlertCircle className="mx-auto h-9 w-9 text-[#C89B3C]" />
            <p className={`mt-3 text-[15px] font-bold ${strongText}`}>
              {error}
            </p>
            <p className={`mt-1.5 text-[12.5px] leading-relaxed ${mutedText}`}>
              บัญชีพอร์ทัลจะเปิดใช้งานอัตโนมัติทันทีที่ HR กด &ldquo;ยืนยันสร้างแผน&rdquo; ให้พนักงานคนนี้ครับ
            </p>
          </div>
        ) : loading && !data ? (
          <div className="space-y-3">
            <div className="h-40 animate-pulse rounded-[26px] bg-[#0D2545]/15" />
            <div className="h-24 animate-pulse rounded-2xl bg-[#0D2545]/10" />
            <div className="h-32 animate-pulse rounded-2xl bg-[#0D2545]/10" />
          </div>
        ) : data ? (
          <div key={`${employeeId}-${tab}`} className="space-y-3.5 animate-view-enter">
            {/* ==================== TAB 1: HOME (หน้าหลัก) ==================== */}
            {tab === "home" && (
              <>
                {/* Hero Royal Navy Countdown Card — Instant Clarity in 1 Glance! */}
                <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#12325E] via-[#0B203E] to-[#081529] p-5 text-white shadow-[0_16px_34px_-12px_rgba(11,32,62,0.5)] ring-1 ring-[#D4AF37]/30">
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#D4AF37]/20 blur-2xl"
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37]/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#F5DF99] ring-1 ring-[#D4AF37]/30">
                        {STATUS_LABELS[data.status] ?? data.status}
                      </span>
                      <h2 className="mt-2.5 text-[22px] font-bold leading-snug tracking-tight">
                        สวัสดี, {data.name.split(" ")[0]}
                      </h2>
                      <p className="mt-0.5 text-[12.5px] text-[#B8C7DC]">
                        วันเริ่มงาน {formatThaiDate(data.startDate)}
                      </p>
                    </div>

                    {/* Big Crisp Countdown Pill */}
                    <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-[#F0D588]/30 bg-white/[0.07] px-3.5 py-2.5 text-center backdrop-blur-md">
                      <span className="text-[22px] font-extrabold leading-none tabular-nums text-[#F5DF99]">
                        {data.daysToStart > 0
                          ? `D-${data.daysToStart}`
                          : data.daysToStart === 0
                          ? "วันนี้!"
                          : `D+${Math.abs(data.daysToStart)}`}
                      </span>
                      <span className="mt-1 text-[10px] text-white/75">
                        {data.daysToStart > 0
                          ? `อีก ${data.daysToStart} วัน`
                          : "เริ่มงานแล้ว"}
                      </span>
                    </div>
                  </div>

                  {/* Readiness Progress Bar right inside Hero */}
                  <div className="mt-4 rounded-2xl bg-black/25 p-3">
                    <div className="mb-1.5 flex items-center justify-between text-[12px]">
                      <span className="text-white/80">
                        บริษัทเตรียมพร้อมให้คุณแล้ว
                      </span>
                      <span className="font-bold text-[#F5DF99] tabular-nums">
                        {readyPct}% ({preparedDone}/{preparedTotal})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        style={{ width: `${readyPct}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#C89B3C] to-[#F5DF99] transition-all duration-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick 2-Column Contacts (Manager + Buddy) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className={`rounded-2xl p-3.5 ${cardBg}`}>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9A7422] dark:text-[#E6C567]">
                      <Users className="h-3.5 w-3.5" />
                      หัวหน้างานของคุณ
                    </div>
                    <div className={`mt-1.5 text-[13.5px] font-bold leading-snug ${strongText}`}>
                      {data.manager || "กำลังยืนยัน"}
                    </div>
                  </div>

                  <div className={`rounded-2xl p-3.5 ${cardBg}`}>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9A7422] dark:text-[#E6C567]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Buddy พี่เลี้ยง
                    </div>
                    <div className={`mt-1.5 text-[13.5px] font-bold leading-snug ${strongText}`}>
                      {data.buddy || "กำลังจับคู่ให้คุณ"}
                    </div>
                  </div>
                </div>

                {/* Quick Status Jump Cards (Docs & Day-1 shortcut) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTab("day1")}
                    className={`flex items-center justify-between rounded-2xl p-3.5 text-left transition active:scale-[0.98] ${cardBg}`}
                  >
                    <div>
                      <div className={`text-[12.5px] font-bold ${strongText}`}>
                        ข้อมูลวันแรก
                      </div>
                      <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                        {data.day1?.arrivalTime
                          ? `เข้างาน ${data.day1.arrivalTime.slice(0, 5)} น.`
                          : "จุดนัดพบ · แต่งกาย"}
                      </div>
                    </div>
                    <MapPin className="h-5 w-5 shrink-0 text-[#C89B3C]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab("docs")}
                    className={`flex items-center justify-between rounded-2xl p-3.5 text-left transition active:scale-[0.98] ${cardBg}`}
                  >
                    <div>
                      <div className={`text-[12.5px] font-bold ${strongText}`}>
                        เอกสาร ({docsDone}/{docsTotal})
                      </div>
                      <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                        ดูรายการที่ต้องเตรียม
                      </div>
                    </div>
                    <FileText className="h-5 w-5 shrink-0 text-[#C89B3C]" />
                  </button>
                </div>

                {/* Prepared For You Checklist */}
                <div className={`rounded-3xl p-4 ${cardBg}`}>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCheck className="h-4 w-4 text-[#C89B3C]" />
                      <h3 className={`text-[14px] font-bold ${strongText}`}>
                        สิ่งที่บริษัทเตรียมไว้ให้คุณ
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#0D2545]/[0.07] px-2.5 py-0.5 text-[11px] font-bold text-[#0D2545] tabular-nums dark:bg-[#D4AF37]/20 dark:text-[#F0D588]">
                      {preparedDone}/{preparedTotal}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {data.preparedForYou?.length ? (
                      data.preparedForYou.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${
                            item.done
                              ? lightPhone
                                ? "bg-[#0D2545]/[0.04]"
                                : "bg-[#D4AF37]/10"
                              : lightPhone
                              ? "bg-[#F6F4EF]/80"
                              : "bg-white/[0.04]"
                          }`}
                        >
                          {item.done ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C89B3C]" />
                          ) : (
                            <Circle className="h-5 w-5 shrink-0 text-slate-400/50" />
                          )}
                          <span
                            className={`flex-1 text-[13px] font-medium ${
                              item.done ? strongText : mutedText
                            }`}
                          >
                            {item.title}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              item.done ? "text-[#9A7422] dark:text-[#F0D588]" : mutedText
                            }`}
                          >
                            {item.done ? "พร้อมแล้ว" : "กำลังเตรียม"}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className={`py-4 text-center text-[13px] ${mutedText}`}>
                        รอ HR ยืนยันแผนงาน
                      </div>
                    )}
                  </div>
                </div>

                {/* New Hire's Own Tasks (if any) */}
                {data.myTasks && data.myTasks.length > 0 && (
                  <div className={`rounded-3xl p-4 ${cardBg}`}>
                    <h3 className={`mb-2.5 text-[14px] font-bold ${strongText}`}>
                      สิ่งที่คุณต้องทำ ({data.myTasks.length})
                    </h3>
                    <div className="space-y-2">
                      {data.myTasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-[#0D2545]/[0.04] px-3 py-2.5 dark:bg-white/[0.04]"
                        >
                          <span className={`text-[13px] font-medium ${strongText}`}>
                            {t.title}
                          </span>
                          <span className={`shrink-0 text-[11px] ${mutedText}`}>
                            {formatThaiDate(t.dueDate)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 2: DAY 1 & TIMELINE (วันแรก & แผน 119 วัน) ==================== */}
            {tab === "day1" && (
              <>
                <div className={`rounded-3xl p-4 ${cardBg}`}>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className={`text-[15px] font-bold ${strongText}`}>
                      คู่มือเริ่มงานวันแรก (Day 1)
                    </h3>
                    <span className="rounded-full bg-[#0D2545] px-2.5 py-0.5 text-[11px] font-semibold text-[#F0D588]">
                      {formatThaiDate(data.startDate)}
                    </span>
                  </div>

                  {data.day1 ? (
                    <div className="space-y-2.5">
                      {[
                        {
                          icon: Clock,
                          label: "เวลามาถึง",
                          value: data.day1.arrivalTime
                            ? `${data.day1.arrivalTime.slice(0, 5)} น.`
                            : "08:30 น.",
                        },
                        {
                          icon: MapPin,
                          label: "จุดนัดพบ",
                          value: data.day1.meetingPoint,
                        },
                        {
                          icon: Shirt,
                          label: "การแต่งกาย",
                          value: data.day1.dressCode,
                        },
                        {
                          icon: Car,
                          label: "ที่จอดรถ",
                          value: data.day1.parking,
                        },
                      ]
                        .filter((r) => Boolean(r.value))
                        .map((row) => {
                          const Icon = row.icon;
                          return (
                            <div
                              key={row.label}
                              className={`flex items-start gap-3 rounded-2xl p-3 ${
                                lightPhone ? "bg-[#F6F4EF]" : "bg-white/[0.04]"
                              }`}
                            >
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D2545] text-[#F0D588]">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className={`text-[11px] font-semibold ${mutedText}`}>
                                  {row.label}
                                </div>
                                <div className={`mt-0.5 text-[13.5px] font-semibold leading-snug ${strongText}`}>
                                  {row.value}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                      {bringList.length > 0 && (
                        <div
                          className={`rounded-2xl p-3 ${
                            lightPhone ? "bg-[#F6F4EF]" : "bg-white/[0.04]"
                          }`}
                        >
                          <div className="flex items-center gap-2 text-[12px] font-bold text-[#9A7422] dark:text-[#F0D588]">
                            <Backpack className="h-4 w-4" />
                            สิ่งที่ต้องนำมาในวันแรก
                          </div>
                          <ul className={`mt-1.5 list-disc pl-5 space-y-1 text-[13px] ${strongText}`}>
                            {bringList.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className={`py-6 text-center text-[13px] ${mutedText}`}>
                      กำลังจัดเตรียมข้อมูลวันแรกให้คุณ
                    </div>
                  )}
                </div>

                {/* 119-Day Vertical Milestone Stepper */}
                <div className={`rounded-3xl p-4 ${cardBg}`}>
                  <h3 className={`mb-3.5 text-[15px] font-bold ${strongText}`}>
                    เส้นทาง 119 วันของคุณ
                  </h3>
                  {data.timeline && data.timeline.length > 0 ? (
                    <div className="relative space-y-4 pl-6">
                      <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-[#D4AF37]/30" />
                      {data.timeline.map((m, idx) => (
                        <div key={m.code} className="relative flex items-start justify-between gap-3">
                          <span
                            className={`absolute -left-6 top-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                              m.done
                                ? "bg-[#C89B3C] text-[#08182E]"
                                : "bg-[#0D2545] text-[#F0D588] ring-2 ring-[#D4AF37]/35"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div>
                            <div className={`text-[13.5px] font-semibold ${strongText}`}>
                              {m.name}
                            </div>
                            <div className={`text-[11.5px] ${mutedText}`}>
                              {m.done ? "ผ่านหมุดหมายนี้แล้ว" : "กำหนดการตามแผน"}
                            </div>
                          </div>
                          <span className={`shrink-0 text-[11.5px] font-medium tabular-nums ${mutedText}`}>
                            {formatThaiDate(m.dueDate)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`py-4 text-center text-[13px] ${mutedText}`}>
                      ยังไม่มีข้อมูลไทม์ไลน์
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ==================== TAB 3: DOCUMENTS (เอกสาร) ==================== */}
            {tab === "docs" && (
              <div className={`rounded-3xl p-4 ${cardBg}`}>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className={`text-[15px] font-bold ${strongText}`}>
                      เอกสารที่ต้องเตรียมส่ง
                    </h3>
                    <p className={`text-[12px] ${mutedText}`}>
                      ตรวจผ่านแล้ว {docsDone} จาก {docsTotal} รายการ
                    </p>
                  </div>
                  <ShieldCheck className="h-6 w-6 text-[#C89B3C]" />
                </div>

                <div className="space-y-2.5">
                  {data.documents && data.documents.length > 0 ? (
                    data.documents.map((d, i) => {
                      const ok = ["verified", "approved", "waived"].includes(d.status);
                      const rejected = d.status === "rejected";
                      return (
                        <div
                          key={i}
                          className={`rounded-2xl p-3.5 ${
                            lightPhone ? "bg-[#F6F4EF]" : "bg-white/[0.04]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0">
                              <div className={`text-[13.5px] font-semibold leading-snug ${strongText}`}>
                                {d.name}
                              </div>
                              {d.dueDate && (
                                <div className={`mt-1 text-[11.5px] ${mutedText}`}>
                                  ส่งภายใน {formatThaiDate(d.dueDate)}
                                </div>
                              )}
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                ok
                                  ? "bg-[#0D2545] text-[#F0D588]"
                                  : rejected
                                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                                  : "bg-[#D4AF37]/18 text-[#8C6D23] dark:text-[#F0D588]"
                              }`}
                            >
                              {DOC_STATUS_LABELS[d.status] ?? d.status}
                            </span>
                          </div>
                          {d.rejectReason && (
                            <div className="mt-2 rounded-xl bg-rose-500/10 px-3 py-1.5 text-[11.5px] text-rose-600 dark:text-rose-300">
                              หมายเหตุ: {d.rejectReason}
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className={`py-6 text-center text-[13px] ${mutedText}`}>
                      ไม่มีรายการเอกสารที่ต้องส่ง
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 4: BENEFITS (สวัสดิการ) ==================== */}
            {tab === "benefits" && (
              <div className={`rounded-3xl p-4 ${cardBg}`}>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className={`text-[15px] font-bold ${strongText}`}>
                      สิทธิสวัสดิการของคุณ
                    </h3>
                    <p className={`text-[12px] ${mutedText}`}>
                      แสดงสิทธิ์ที่ได้รับและวันเริ่มใช้สิทธิ์อัตโนมัติ
                    </p>
                  </div>
                  <Gift className="h-6 w-6 text-[#C89B3C]" />
                </div>

                <div className="space-y-2.5">
                  {data.benefits && data.benefits.length > 0 ? (
                    data.benefits.map((b, i) => {
                      const active = ["eligible", "enrolled"].includes(b.status);
                      return (
                        <div
                          key={i}
                          className={`flex items-center justify-between gap-3 rounded-2xl p-3.5 ${
                            lightPhone ? "bg-[#F6F4EF]" : "bg-white/[0.04]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className={`text-[13.5px] font-semibold ${strongText}`}>
                              {b.name}
                            </div>
                            <div className={`mt-0.5 text-[11.5px] ${mutedText}`}>
                              {b.eligibleDate
                                ? `เริ่มใช้สิทธิ์ ${formatThaiDate(b.eligibleDate)}`
                                : b.note || BENEFIT_STATUS_LABELS[b.status] || b.status}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              active
                                ? "bg-[#0D2545] text-[#F0D588]"
                                : "bg-[#D4AF37]/18 text-[#8C6D23] dark:text-[#F0D588]"
                            }`}
                          >
                            {BENEFIT_STATUS_LABELS[b.status] ?? b.status}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className={`py-6 text-center text-[13px] ${mutedText}`}>
                      ยังไม่มีรายการสวัสดิการ
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Thumb-Friendly Floating Mobile Bottom Tab Bar with Liquid Water-Flow Pill! */}
      <div
        className={`${
          standalone ? "fixed max-w-md mx-auto" : "absolute"
        } inset-x-3 bottom-3 z-30 rounded-[26px] p-1.5 backdrop-blur-xl ${
          lightPhone
            ? "bg-white/95 border border-[#0D2545]/10 shadow-[0_12px_30px_-8px_rgba(13,37,69,0.22)]"
            : "bg-[#0D1C34]/95 border border-[#D4AF37]/24 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.75)]"
        }`}
      >
        <div ref={tabBarRef} className="relative grid grid-cols-4 gap-1">
          <div
            ref={tabIndicatorRef}
            aria-hidden
            style={{ opacity: 0 }}
            className={`pointer-events-none absolute left-0 top-0 bottom-0 z-0 rounded-[20px] shadow-md will-change-transform ${
              lightPhone
                ? "bg-[#0D2545]"
                : "bg-gradient-to-r from-[#E6C567] to-[#C89B3C]"
            }`}
          />
          {(
            [
              { id: "home", label: "หน้าหลัก", icon: Home },
              { id: "day1", label: "วันแรก", icon: CalendarDays },
              { id: "docs", label: "เอกสาร", icon: FileText },
              { id: "benefits", label: "สิทธิ์", icon: Gift },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                ref={setTabRef(item.id)}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-[20px] py-2 focus:outline-none transition-colors duration-200 active:scale-95 ${
                  active
                    ? lightPhone
                      ? "text-[#F5DF99]"
                      : "text-[#08182E]"
                    : lightPhone
                    ? "text-[#5C697C]"
                    : "text-slate-400"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="text-[10.5px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  // Full-screen standalone native mobile view (/portal)
  if (standalone) {
    return (
      <div
        className={`min-h-screen w-full transition-colors duration-300 ${
          lightPhone ? "bg-[#ECEAE3] sm:py-6" : "bg-[#040912] sm:py-6"
        }`}
      >
        <div
          className={`mx-auto min-h-screen sm:min-h-[820px] max-w-md overflow-hidden sm:rounded-[36px] sm:shadow-2xl sm:ring-1 ${
            lightPhone
              ? "bg-[#F6F4EF] sm:ring-[#0D2545]/10"
              : "bg-[#07101E] sm:ring-[#D4AF37]/20"
          }`}
        >
          {phoneBody}
        </div>
      </div>
    );
  }

  // Embedded Desktop Preview Stage (inside Admin tab "พอร์ทัล")
  return (
    <div className="space-y-5">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#0D2545] dark:text-white">
            พอร์ทัลน้องใหม่ (Mobile App)
          </h1>
          <p className="mt-0.5 text-[13px] text-[#667080] dark:text-slate-400">
            ออกแบบสำหรับหน้าจอมือถือโดยเฉพาะ แบ่ง 4 แท็บใช้งานด้วยมือเดียว · เปิดเต็มจอได้ที่{" "}
            <Link
              href="/portal"
              target="_blank"
              className="font-semibold text-[#9A7422] underline underline-offset-2 dark:text-[#F0D588]"
            >
              /portal
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {DEMO_HIRES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setEmployeeId(h.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition active:scale-95 ${
                employeeId === h.id
                  ? "bg-[#0D2545] text-[#F0D588] ring-1 ring-[#D4AF37]/35 dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:text-[#08182E]"
                  : "border border-[#0D2545]/10 bg-white text-[#526075] hover:bg-[#0D2545]/[0.04] dark:border-[#D4AF37]/15 dark:bg-[#0E1A2B] dark:text-slate-300"
              }`}
            >
              {h.short} · {h.tag}
            </button>
          ))}
          <Link
            href="/portal"
            target="_blank"
            className="flex items-center gap-1.5 rounded-full bg-[#0D2545] px-4 py-1.5 text-[12.5px] font-semibold text-white ring-1 ring-[#D4AF37]/30 transition hover:bg-[#143561] dark:bg-white/10 dark:text-[#F0D588]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            เปิดเต็มจอมือถือ
          </Link>
        </div>
      </div>

      {/* Realistic Prestige Mobile Stage */}
      <div className="relative flex justify-center overflow-hidden rounded-[32px] border border-[#D4AF37]/20 bg-gradient-to-br from-[#0A1A32] via-[#071224] to-[#0C1D38] px-4 py-8 shadow-2xl">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 26% 24%, rgba(212,175,55,0.22), transparent 50%), radial-gradient(circle at 78% 76%, rgba(30,78,140,0.4), transparent 52%)",
          }}
        />
        <div className="relative z-10 w-full flex justify-center">
          {phoneBody}
        </div>
      </div>
    </div>
  );
}
