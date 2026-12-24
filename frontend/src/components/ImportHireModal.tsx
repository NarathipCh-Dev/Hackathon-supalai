"use client";

import React, { useState } from "react";
import { X, Sparkles, UserPlus, CheckCircle2 } from "lucide-react";
import { addDaysIso } from "@/lib/api";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (message: string) => void;
}

export function ImportHireModal({ open, onClose, onImported }: Props) {
  const { mounted, visible } = useAnimatedPresence(open, 280);
  const [mode, setMode] = useState<"samples" | "custom">("samples");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    employeeId: `EMP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
    firstNameTh: "ณัฐพล",
    lastNameTh: "ใจดี",
    nickname: "นัท",
    email: "nut.jaidee@example.com",
    phone: "089-123-4567",
    employmentType: "permanent",
    startDate: addDaysIso(16),
    positionCode: "POS-FE",
    orgUnitCode: "ORG-IT-APP",
    locationCode: "HQ",
    managerEmail: "manager.it@demo.local",
  });

  if (!mounted) return null;

  async function handleImportSamples() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/manpower", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "samples" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "นำเข้าข้อมูลไม่สำเร็จ");
      onImported(
        "จำลอง Manpower ส่งพนักงานใหม่ 3 คน (ปาล์ม · บีม · ฟ้า) เรียบร้อย"
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = {
        ...form,
        manpowerRequestNo: `MP-2026-${Math.floor(100 + Math.random() * 900)}`,
        titleTh: "คุณ",
        gender: "other",
        hiredDate: addDaysIso(0),
      };
      const res = await fetch("/api/manpower", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "custom", payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "สร้างพนักงานใหม่ไม่สำเร็จ");
      onImported(`รับพนักงานใหม่ "${form.firstNameTh}" จาก Manpower เรียบร้อย`);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={`motion-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 ${
        visible
          ? "bg-black/45 opacity-100 backdrop-blur-[6px]"
          : "pointer-events-none bg-black/0 opacity-0 backdrop-blur-none"
      }`}
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div
        className={`motion-modal relative z-10 w-full max-w-lg rounded-[26px] border border-black/10 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#16181D] ${
          visible ? "is-open" : "is-closed"
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white">
              รับพนักงานใหม่จาก Manpower
            </h2>
            <p className="mt-0.5 text-[12.5px] text-neutral-500 dark:text-neutral-400">
              ส่งข้อมูลผ่าน Integration API พร้อม API Key และ Idempotency-Key
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-white/10 dark:text-neutral-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode switch with Liquid Water-Flow Pill */}
        <div className="mt-4">
          <LiquidSegmentedControl
            fullWidth
            value={mode}
            onChange={setMode}
            rebindKey={visible}
            options={[
              { id: "samples", label: "ชุดตัวอย่าง Demo (3 คน)" },
              { id: "custom", label: "กรอกข้อมูลเอง" },
            ]}
          />
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        {mode === "samples" ? (
          <div key="samples" className="mt-4 space-y-3 animate-inline-in">
            <div className="space-y-2">
              {[
                {
                  name: "ปาล์ม ตัวอย่าง (EMP-DEMO-0001)",
                  desc: "Frontend Developer · ประจำ / ออฟฟิศ HQ · เริ่มอีก 16 วัน",
                },
                {
                  name: "บีม หน้างาน (EMP-DEMO-0002)",
                  desc: "วิศวกรสนาม · สัญญาจ้าง / ไซต์งาน (แผนเร่งด่วน + เบิก PPE)",
                },
                {
                  name: "ฟ้า ฝึกงาน (EMP-DEMO-0003)",
                  desc: "นักศึกษาฝึกงานการตลาด · ออฟฟิศ (ไม่มีทดลองงาน)",
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-start gap-2.5 rounded-2xl border border-black/[0.07] bg-neutral-50/70 p-3 dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B3C]" />
                  <div>
                    <div className="text-[13px] font-semibold text-neutral-900 dark:text-white">
                      {item.name}
                    </div>
                    <div className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
                      {item.desc}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleImportSamples}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#0D2545] py-3 text-[13.5px] font-semibold text-white ring-1 ring-[#D4AF37]/30 transition hover:bg-[#143561] disabled:opacity-50 dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:text-[#08182E]"
            >
              <Sparkles className="h-4 w-4 text-[#F0D588] dark:text-[#08182E]" />
              {loading
                ? "กำลังส่งเข้า Backend..."
                : "นำเข้าทั้ง 3 คนจาก Manpower ทันที"}
            </button>
          </div>
        ) : (
          <form
            key="custom"
            onSubmit={handleCustomSubmit}
            className="mt-4 space-y-3 animate-inline-in"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={form.firstNameTh}
                onChange={(e) =>
                  setForm({ ...form, firstNameTh: e.target.value })
                }
                placeholder="ชื่อ (ไทย)"
                className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-[13px] dark:border-white/15 dark:text-white"
              />
              <input
                required
                value={form.lastNameTh}
                onChange={(e) =>
                  setForm({ ...form, lastNameTh: e.target.value })
                }
                placeholder="นามสกุล (ไทย)"
                className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-[13px] dark:border-white/15 dark:text-white"
              />
              <input
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                placeholder="ชื่อเล่น"
                className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-[13px] dark:border-white/15 dark:text-white"
              />
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) =>
                  setForm({ ...form, startDate: e.target.value })
                }
                className="rounded-xl border border-black/10 bg-transparent px-3 py-2 text-[13px] dark:border-white/15 dark:text-white"
              />
              <select
                value={form.employmentType}
                onChange={(e) =>
                  setForm({ ...form, employmentType: e.target.value })
                }
                className="rounded-xl border border-black/10 bg-white px-3 py-2 text-[13px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
              >
                <option value="permanent">ประจำ (Permanent)</option>
                <option value="contract">สัญญาจ้าง (Contract)</option>
                <option value="intern">นักศึกษาฝึกงาน (Intern)</option>
              </select>
              <select
                value={form.locationCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    locationCode: e.target.value,
                    positionCode:
                      e.target.value === "SITE01" ? "POS-SE" : "POS-FE",
                    orgUnitCode:
                      e.target.value === "SITE01" ? "ORG-CON-01" : "ORG-IT-APP",
                    managerEmail:
                      e.target.value === "SITE01"
                        ? "manager.site@demo.local"
                        : "manager.it@demo.local",
                  })
                }
                className="rounded-xl border border-black/10 bg-white px-3 py-2 text-[13px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
              >
                <option value="HQ">สำนักงานใหญ่ (ออฟฟิศ)</option>
                <option value="SITE01">ไซต์ก่อสร้าง (หน้างาน + PPE)</option>
              </select>
            </div>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="อีเมลส่วนตัว"
              className="w-full rounded-xl border border-black/10 bg-transparent px-3 py-2 text-[13px] dark:border-white/15 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-neutral-900 py-3 text-[13.5px] font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
            >
              <UserPlus className="h-4 w-4" />
              {loading ? "กำลังบันทึก..." : "เพิ่มพนักงานใหม่"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
