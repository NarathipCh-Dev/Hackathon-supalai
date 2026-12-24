"use client";

import React, { useEffect, useState } from "react";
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
} from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  STATUS_LABELS,
  type PortalHomeData,
} from "@/lib/types";

const DEMO_HIRES = [
  { id: "EMP-DEMO-0001", label: "ปาล์ม (ประจำ/ออฟฟิศ)" },
  { id: "EMP-DEMO-0002", label: "บีม (สัญญาจ้าง/ไซต์)" },
  { id: "EMP-DEMO-0003", label: "ฟ้า (นักศึกษาฝึกงาน)" },
];

export function MobilePortalView() {
  const [employeeId, setEmployeeId] = useState("EMP-DEMO-0001");
  const [data, setData] = useState<PortalHomeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const preparedDone =
    data?.preparedForYou?.filter((p) => p.done).length ?? 0;
  const preparedTotal = data?.preparedForYou?.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Top Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            พอร์ทัลน้องใหม่ (Mobile Preview)
          </h1>
          <p className="mt-0.5 text-[13px] text-neutral-500 dark:text-neutral-400">
            มุมมองมือถือของพนักงานใหม่ · ดึงข้อมูลสดจาก{" "}
            <code className="rounded bg-black/[0.06] px-1.5 py-0.5 text-[12px] dark:bg-white/10">
              GET /api/v1/portal/home
            </code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {DEMO_HIRES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setEmployeeId(h.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                employeeId === h.id
                  ? "bg-neutral-900 text-white dark:bg-emerald-500 dark:text-neutral-950"
                  : "border border-black/10 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-white/15 dark:bg-white/5 dark:text-neutral-300"
              }`}
            >
              {h.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => loadPortal(employeeId)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-white/15 dark:bg-white/5 dark:text-neutral-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Wavely-inspired Frosted Glass Mobile Stage */}
      <div className="relative flex justify-center overflow-hidden rounded-[32px] border border-black/[0.08] bg-[#101215] px-4 py-10 shadow-2xl dark:border-white/10">
        {/* Organic emerald aura backdrop (Video 2 Wavely signature!) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 30% 25%, rgba(29,185,84,0.34), transparent 52%), radial-gradient(circle at 75% 78%, rgba(16,185,129,0.22), transparent 50%)",
          }}
        />

        {/* Glass Phone Container */}
        <div className="relative z-10 w-full max-w-[400px] rounded-[36px] border border-white/18 bg-white/[0.08] p-5 text-white shadow-[0_32px_80px_-16px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
          {/* Status bar dots */}
          <div className="mb-4 flex items-center justify-between px-1 text-[11px] text-white/60">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="font-semibold text-white">C2C Portal</span>
            </div>
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              {employeeId}
            </span>
          </div>

          {error ? (
            <div className="rounded-2xl border border-white/15 bg-black/35 p-6 text-center">
              <p className="text-[14px] font-semibold text-white">{error}</p>
              <p className="mt-1.5 text-[12px] text-white/60">
                กรุณากดปุ่ม &ldquo;+ รับพนักงานใหม่&rdquo; และให้ HR ยืนยันก่อน เพื่อเปิดพอร์ทัลน้องใหม่
              </p>
            </div>
          ) : loading && !data ? (
            <div className="space-y-3">
              <div className="h-36 animate-pulse rounded-3xl bg-white/10" />
              <div className="h-28 animate-pulse rounded-2xl bg-white/10" />
            </div>
          ) : data ? (
            <div className="space-y-4">
              {/* Hero Welcome Card (styled like Wavely "Discover Weekly" green glass card!) */}
              <div className="relative overflow-hidden rounded-[26px] border border-white/20 bg-gradient-to-br from-emerald-500/45 via-teal-600/35 to-neutral-900/70 p-5">
                <div className="text-[10.5px] font-bold tracking-[0.14em] text-emerald-200 uppercase">
                  WELCOME TO SUPALAI
                </div>
                <div className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                  สวัสดี {data.name}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div>
                    <div className="text-[12px] text-white/75">
                      วันเริ่มงาน: {formatThaiDate(data.startDate)}
                    </div>
                    <div className="text-[11.5px] text-emerald-200">
                      สถานะ: {STATUS_LABELS[data.status] ?? data.status}
                    </div>
                  </div>
                  <div className="flex flex-col items-center justify-center rounded-2xl bg-black/35 px-3.5 py-2 text-center backdrop-blur-md">
                    <span className="text-xl font-extrabold leading-none tabular-nums text-emerald-300">
                      {data.daysToStart > 0
                        ? `D-${data.daysToStart}`
                        : `D+${Math.abs(data.daysToStart)}`}
                    </span>
                    <span className="mt-0.5 text-[9.5px] text-white/70">
                      {data.daysToStart > 0 ? "อีกไม่กี่วัน" : "เริ่มงานแล้ว"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Manager & Buddy */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-white/12 bg-black/25 p-3">
                  <div className="flex items-center gap-1.5 text-[10.5px] text-white/55">
                    <Users className="h-3.5 w-3.5 text-emerald-400" />
                    หัวหน้างาน
                  </div>
                  <div className="mt-1 truncate text-[12.5px] font-semibold">
                    {data.manager || "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/12 bg-black/25 p-3">
                  <div className="flex items-center gap-1.5 text-[10.5px] text-white/55">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    Buddy ของคุณ
                  </div>
                  <div className="mt-1 truncate text-[12.5px] font-semibold">
                    {data.buddy || "กำลังจับคู่"}
                  </div>
                </div>
              </div>

              {/* Prepared For You */}
              <div className="rounded-2xl border border-white/12 bg-black/25 p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-white">
                    สิ่งที่บริษัทเตรียมไว้ให้คุณ
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                    {preparedDone}/{preparedTotal}
                  </span>
                </div>
                <div className="space-y-2">
                  {data.preparedForYou?.length ? (
                    data.preparedForYou.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 text-[12.5px]"
                      >
                        {item.done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-white/30" />
                        )}
                        <span
                          className={
                            item.done ? "text-white" : "text-white/65"
                          }
                        >
                          {item.title}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-[12px] text-white/50">
                      รอ HR ยืนยันแผนงาน
                    </div>
                  )}
                </div>
              </div>

              {/* Day-1 Briefing */}
              {data.day1 && (
                <div className="rounded-2xl border border-white/12 bg-black/25 p-4 space-y-2 text-[12px]">
                  <div className="text-[12.5px] font-bold text-white">
                    ข้อมูลวันเริ่มงาน (Day 1)
                  </div>
                  {data.day1.arrivalTime && (
                    <div className="flex items-center gap-2 text-white/75">
                      <Clock className="h-3.5 w-3.5 text-emerald-400" />
                      <span>เวลา: {data.day1.arrivalTime}</span>
                    </div>
                  )}
                  {data.day1.meetingPoint && (
                    <div className="flex items-center gap-2 text-white/75">
                      <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                      <span>จุดนัดพบ: {data.day1.meetingPoint}</span>
                    </div>
                  )}
                  {data.day1.dressCode && (
                    <div className="flex items-center gap-2 text-white/75">
                      <Shirt className="h-3.5 w-3.5 text-emerald-400" />
                      <span>การแต่งกาย: {data.day1.dressCode}</span>
                    </div>
                  )}
                  {data.day1.parking && (
                    <div className="flex items-center gap-2 text-white/75">
                      <Car className="h-3.5 w-3.5 text-emerald-400" />
                      <span>ที่จอดรถ: {data.day1.parking}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Documents & Benefits */}
              <div className="grid grid-cols-1 gap-2.5">
                {data.documents && data.documents.length > 0 && (
                  <div className="rounded-2xl border border-white/12 bg-black/25 p-4">
                    <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold">
                      <FileText className="h-3.5 w-3.5 text-emerald-400" />
                      เอกสารที่ต้องเตรียม ({data.documents.length})
                    </div>
                    <div className="space-y-1.5 text-[12px] text-white/75">
                      {data.documents.slice(0, 4).map((d, i) => (
                        <div key={i} className="flex justify-between gap-2">
                          <span className="truncate">{d.name}</span>
                          <span className="shrink-0 text-[10.5px] text-emerald-300">
                            {DOC_STATUS_LABELS[d.status] ?? d.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {data.benefits && data.benefits.length > 0 && (
                  <div className="rounded-2xl border border-white/12 bg-black/25 p-4">
                    <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold">
                      <Gift className="h-3.5 w-3.5 text-emerald-400" />
                      สิทธิสวัสดิการ ({data.benefits.length})
                    </div>
                    <div className="space-y-1.5 text-[12px] text-white/75">
                      {data.benefits.map((b, i) => (
                        <div key={i} className="flex justify-between gap-2">
                          <span className="truncate">{b.name}</span>
                          <span className="shrink-0 text-[10.5px] text-white/55">
                            {b.eligibleDate
                              ? formatThaiDate(b.eligibleDate)
                              : b.note || BENEFIT_STATUS_LABELS[b.status] || b.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
