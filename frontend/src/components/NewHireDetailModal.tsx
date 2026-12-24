"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Eye,
  ShieldCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Gift,
  Sparkles,
  Link2,
  Award,
  UserCheck,
} from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";
import {
  BENEFIT_STATUS_LABELS,
  DOC_STATUS_LABELS,
  EMPLOYMENT_LABELS,
  STATUS_LABELS,
  WORKMODE_LABELS,
  type NewHireDetail,
  type OnboardingTask,
} from "@/lib/types";

interface Props {
  hireId: string | null;
  demoUser: string;
  isHr: boolean;
  onClose: () => void;
  onChanged: (toastMessage: string) => void;
  onOpenTaskComplete: (task: OnboardingTask) => void;
  onGenerateActionLink: (task: OnboardingTask) => void;
}

export function NewHireDetailModal({
  hireId,
  demoUser,
  isHr,
  onClose,
  onChanged,
  onOpenTaskComplete,
  onGenerateActionLink,
}: Props) {
  const { mounted, visible } = useAnimatedPresence(Boolean(hireId), 340);
  const [detail, setDetail] = useState<NewHireDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<
    "tasks" | "milestones" | "documents" | "benefits" | "history"
  >("tasks");

  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newStartDate, setNewStartDate] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("เลื่อนตามกำหนดพร้อมเริ่มงาน");

  const [probationOpen, setProbationOpen] = useState(false);
  const [outcome, setOutcome] = useState<"pass" | "extend" | "fail">("pass");
  const [scores, setScores] = useState({
    GOALS: 4,
    QUALITY: 4,
    TEAMWORK: 5,
    DISCIPLINE: 5,
  });
  const [probationComment, setProbationComment] = useState(
    "ปรับตัวได้ดี ทำงานร่วมกับทีมได้ราบรื่น ผ่านเกณฑ์ทดลองงาน"
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hireId) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setRevealedId(null);
    setRescheduleOpen(false);
    setProbationOpen(false);
    api
      .getNewHireDetail(demoUser, hireId)
      .then((d) => {
        if (!cancelled) {
          setDetail(d);
          setNewStartDate(d.startDate);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hireId, demoUser]);

  if (!mounted) return null;

  async function refresh() {
    if (!hireId) return;
    const d = await api.getNewHireDetail(demoUser, hireId);
    setDetail(d);
    setNewStartDate(d.startDate);
  }

  async function handleConfirm() {
    if (!detail) return;
    setBusy(true);
    try {
      // Automatically assign Buddy (พี่ต้น) for demo convenience if available
      let buddyId: string | undefined;
      try {
        const buddy = await api.getMe("buddy@demo.local");
        buddyId = buddy.id;
      } catch {
        // optional
      }
      const res = await api.confirmNewHire(demoUser, detail.id, { buddyId });
      await refresh();
      onChanged(
        `ยืนยัน ${detail.name} สำเร็จ · สร้างแผนอัตโนมัติ ${res.tasks} งาน${
          res.isUrgent ? " (แผนเร่งด่วน)" : ""
        }`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevealNationalId() {
    if (!detail) return;
    setRevealing(true);
    try {
      const res = await api.revealNationalId(demoUser, detail.id);
      setRevealedId(res.nationalId);
      onChanged("แสดงเลขบัตรประชาชนแล้ว (บันทึก Audit Log เรียบร้อย)");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRevealing(false);
    }
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !newStartDate) return;
    setBusy(true);
    try {
      const res = await api.changeStartDate(
        demoUser,
        detail.id,
        newStartDate,
        rescheduleReason
      );
      setRescheduleOpen(false);
      await refresh();
      onChanged(
        `เลื่อนวันเริ่มงานเป็น ${formatThaiDate(newStartDate)} · ปรับวันส่ง ${
          res.tasksShifted
        } งานอัตโนมัติ`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitProbation(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    try {
      const res = await api.submitProbationReview(demoUser, detail.id, {
        outcome,
        scores,
        comment: probationComment,
      });
      if (isHr) {
        const confirmed = await api.confirmProbationReview(
          demoUser,
          res.reviewId,
          "HR ยืนยันผลและส่งกลับระบบ Manpower"
        );
        onChanged(
          `ยืนยันผลทดลองงาน (${confirmed.outcome}) และส่ง Outbox (${confirmed.outboxEvent}) เรียบร้อย`
        );
      } else {
        onChanged("ส่งผลประเมินทดลองงานให้ HR ยืนยันเรียบร้อย");
      }
      setProbationOpen(false);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`motion-backdrop fixed inset-0 z-50 flex justify-end ${
        visible
          ? "bg-black/40 opacity-100 backdrop-blur-[5px]"
          : "pointer-events-none bg-black/0 opacity-0 backdrop-blur-none"
      }`}
    >
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden
      />
      <div
        className={`motion-drawer relative z-10 flex h-full w-full max-w-2xl flex-col bg-[#F4F2ED] shadow-2xl dark:bg-[#08111F] border-l border-[#0D2545]/10 dark:border-[#D4AF37]/20 ${
          visible ? "is-open" : "is-closed"
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#0D2545]/[0.08] bg-white px-6 py-5 dark:border-[#D4AF37]/15 dark:bg-[#0D1A2E]">
          <div className="min-w-0">
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold tracking-tight text-[#0D2545] dark:text-white">
                    {detail.name}
                  </h2>
                  <span className="rounded-full bg-[#0D2545] px-2.5 py-0.5 text-[11px] font-semibold text-[#F0D588] dark:bg-[#D4AF37] dark:text-[#08182E]">
                    {STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                  {detail.isUrgent && (
                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      แผนเร่งด่วน
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
                  {detail.position || "—"} · {detail.orgUnit || "—"} ·{" "}
                  {EMPLOYMENT_LABELS[detail.employmentType] ??
                    detail.employmentType}{" "}
                  / {WORKMODE_LABELS[detail.workMode] ?? detail.workMode}
                </p>
              </>
            ) : (
              <div className="h-6 w-48 animate-pulse rounded-lg bg-neutral-200 dark:bg-white/10" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-neutral-600 transition hover:bg-neutral-100 dark:border-white/10 dark:bg-white/5 dark:text-neutral-300 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !detail ? (
            <div className="space-y-3">
              <div className="h-28 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-white/5" />
              <div className="h-48 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-white/5" />
            </div>
          ) : detail ? (
            <>
              {/* Summary Hero Card + Quick Info */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="talmo-hero-card p-4">
                  <div className="text-[11px] font-medium text-[#B8C7DC]">
                    ความพร้อมวันแรก
                  </div>
                  <div className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
                    {detail.readiness ? `${detail.readiness.pct}%` : "0%"}
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#F0D588]">
                    {detail.readiness
                      ? `เสร็จแล้ว ${detail.readiness.done}/${detail.readiness.total} รายการสำคัญ`
                      : "รอ HR ยืนยันสร้างแผน"}
                  </div>
                </div>

                <div className="talmo-card p-4">
                  <div className="text-[11px] font-medium text-neutral-500">
                    วันเริ่มงาน / ครบทดลองงาน
                  </div>
                  <div className="mt-1 text-[15px] font-bold text-neutral-900 dark:text-white">
                    {formatThaiDate(detail.startDate)}
                  </div>
                  <div className="mt-1 text-[11.5px] text-neutral-500 dark:text-neutral-400">
                    ครบโปร:{" "}
                    {detail.probationEndDate
                      ? formatThaiDate(detail.probationEndDate)
                      : "ไม่มีทดลองงาน"}
                  </div>
                </div>

                <div className="talmo-card p-4">
                  <div className="text-[11px] font-medium text-neutral-500">
                    หัวหน้างาน · Buddy
                  </div>
                  <div className="mt-1 truncate text-[13.5px] font-semibold text-neutral-900 dark:text-white">
                    {detail.manager || "—"}
                  </div>
                  <div className="mt-1 truncate text-[12px] text-neutral-500 dark:text-neutral-400">
                    Buddy: {detail.buddy || "ยังไม่กำหนด"}
                  </div>
                </div>
              </div>

              {/* PDPA & Employee Metadata */}
              <div className="talmo-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="space-y-1 text-[12.5px]">
                  <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400">
                    <ShieldCheck className="h-4 w-4 text-[#C89B3C]" />
                    <span>รหัสพนักงาน:</span>
                    <strong className="text-[#0D2545] dark:text-white">
                      {detail.employeeId}
                    </strong>
                    {detail.companyEmail && (
                      <>
                        <span>·</span>
                        <span className="text-[#8C6D23] dark:text-[#F0D588]">
                          {detail.companyEmail}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400">
                    <span>เลขบัตรประชาชน (PDPA):</span>
                    <code className="rounded bg-neutral-100 px-2 py-0.5 text-[12px] font-semibold text-neutral-900 dark:bg-white/10 dark:text-white">
                      {revealedId || detail.nationalIdMasked || "ไม่มีข้อมูล"}
                    </code>
                  </div>
                </div>

                {isHr && detail.nationalIdMasked && !revealedId && (
                  <button
                    type="button"
                    disabled={revealing}
                    onClick={handleRevealNationalId}
                    className="flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-neutral-800 transition hover:bg-neutral-100 disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {revealing ? "กำลังถอดรหัส..." : "ดูเลขเต็ม (Audit)"}
                  </button>
                )}
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {isHr && detail.status === "pending_confirmation" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirm}
                    className="flex items-center gap-2 rounded-full bg-[#0D2545] px-4 py-2 text-[13px] font-semibold text-white shadow-sm ring-1 ring-[#D4AF37]/30 transition hover:bg-[#143561] disabled:opacity-50 dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:text-[#08182E]"
                  >
                    <UserCheck className="h-4 w-4" />
                    {busy ? "กำลังสร้างแผน..." : "ยืนยัน & สร้างแผน 119 วัน"}
                  </button>
                )}

                {isHr &&
                  ["pending_confirmation", "preboarding"].includes(
                    detail.status
                  ) && (
                    <button
                      type="button"
                      onClick={() => setRescheduleOpen((v) => !v)}
                      className="flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-[13px] font-medium text-neutral-800 transition hover:bg-neutral-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                    >
                      <CalendarClock className="h-4 w-4" />
                      เลื่อนวันเริ่มงาน
                    </button>
                  )}

                {["onboarding", "probation_extended"].includes(detail.status) &&
                  detail.probationEndDate && (
                    <button
                      type="button"
                      onClick={() => setProbationOpen((v) => !v)}
                      className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-emerald-700"
                    >
                      <Award className="h-4 w-4" />
                      ประเมินทดลองงาน
                    </button>
                  )}
              </div>

              {/* Reschedule inline form */}
              {rescheduleOpen && (
                <form
                  onSubmit={handleReschedule}
                  className="talmo-card space-y-3 p-4 animate-inline-in"
                >
                  <div className="text-[13px] font-semibold text-neutral-900 dark:text-white">
                    เลื่อนวันเริ่มงาน (งานและสวัสดิการจะเลื่อนตามอัตโนมัติ)
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="date"
                      required
                      value={newStartDate}
                      onChange={(e) => setNewStartDate(e.target.value)}
                      className="rounded-xl border border-black/10 bg-white px-3 py-2 text-[13px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={rescheduleReason}
                      onChange={(e) => setRescheduleReason(e.target.value)}
                      placeholder="เหตุผลการเลื่อนวัน"
                      className="rounded-xl border border-black/10 bg-white px-3 py-2 text-[13px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRescheduleOpen(false)}
                      className="rounded-full px-3.5 py-1.5 text-[12.5px] text-neutral-500"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-full bg-neutral-900 px-4 py-1.5 text-[12.5px] font-semibold text-white dark:bg-white dark:text-neutral-950"
                    >
                      บันทึกวันใหม่
                    </button>
                  </div>
                </form>
              )}

              {/* Probation Review inline form */}
              {probationOpen && (
                <form
                  onSubmit={handleSubmitProbation}
                  className="talmo-card space-y-3 p-4 animate-inline-in"
                >
                  <div className="text-[13.5px] font-semibold text-neutral-900 dark:text-white">
                    ส่งผลประเมินทดลองงาน (ผ่านโปร = ส่งกลับ Manpower ผ่าน Outbox)
                  </div>
                  <div className="flex gap-2">
                    {(["pass", "extend", "fail"] as const).map((o) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setOutcome(o)}
                        className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                          outcome === o
                            ? "bg-neutral-900 text-white dark:bg-emerald-500 dark:text-neutral-950"
                            : "bg-neutral-100 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
                        }`}
                      >
                        {o === "pass"
                          ? "ผ่านทดลองงาน"
                          : o === "extend"
                          ? "ขยายเวลา"
                          : "ไม่ผ่าน"}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {(Object.keys(scores) as Array<keyof typeof scores>).map(
                      (k) => (
                        <label
                          key={k}
                          className="rounded-xl border border-black/[0.08] p-2.5 text-[11.5px] dark:border-white/10"
                        >
                          <div className="font-semibold text-neutral-500">
                            {k}
                          </div>
                          <input
                            type="number"
                            min={1}
                            max={5}
                            value={scores[k]}
                            onChange={(e) =>
                              setScores({
                                ...scores,
                                [k]: Number(e.target.value),
                              })
                            }
                            className="mt-1 w-full bg-transparent text-base font-bold text-neutral-900 outline-none dark:text-white"
                          />
                        </label>
                      )
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={probationComment}
                    onChange={(e) => setProbationComment(e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[13px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setProbationOpen(false)}
                      className="rounded-full px-3.5 py-1.5 text-[12.5px] text-neutral-500"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-full bg-emerald-600 px-4 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      {isHr ? "ส่งและยืนยันผลทันที" : "ส่งผลประเมิน"}
                    </button>
                  </div>
                </form>
              )}

              {/* Sub-tabs with Liquid Water-Flow Pill */}
              <div className="overflow-x-auto pb-0.5">
                <LiquidSegmentedControl
                  value={subTab}
                  onChange={setSubTab}
                  rebindKey={`${detail.id}-${visible}`}
                  options={[
                    { id: "tasks", label: `งาน (${detail.tasks?.length ?? 0})` },
                    {
                      id: "milestones",
                      label: `ไทม์ไลน์ (${detail.milestones?.length ?? 0})`,
                    },
                    {
                      id: "documents",
                      label: `เอกสาร (${detail.documents?.length ?? 0})`,
                    },
                    {
                      id: "benefits",
                      label: `สวัสดิการ (${detail.benefits?.length ?? 0})`,
                    },
                    { id: "history", label: "ประวัติ" },
                  ]}
                />
              </div>

              {/* Sub-tab content */}
              {subTab === "tasks" && (
                <div key="tasks" className="space-y-2 animate-inline-in">
                  {detail.tasks && detail.tasks.length > 0 ? (
                    detail.tasks.map((t) => (
                      <div
                        key={t.id}
                        className="talmo-card flex flex-wrap items-center justify-between gap-3 p-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {t.status === "done" ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                            ) : (
                              <Clock className="h-4 w-4 shrink-0 text-neutral-400" />
                            )}
                            <span
                              className={`text-[13.5px] font-semibold ${
                                t.status === "done"
                                  ? "line-through text-neutral-400"
                                  : "text-neutral-900 dark:text-white"
                              }`}
                            >
                              {t.title}
                            </span>
                            {t.team && (
                              <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-bold text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                                {t.team}
                              </span>
                            )}
                            {t.blocksDay1 && (
                              <span className="rounded-md bg-neutral-900/10 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                                สำคัญวันแรก
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 pl-6 text-[11.5px] text-neutral-500 dark:text-neutral-400">
                            <span>กำหนดส่ง {formatThaiDate(t.dueDate)}</span>
                            {t.daysOverdue > 0 && (
                              <span className="font-semibold text-rose-500">
                                · เกิน {t.daysOverdue} วัน
                              </span>
                            )}
                            {t.waitingFor && t.waitingFor.length > 0 && (
                              <span className="text-amber-600 dark:text-amber-400">
                                · รอ: {t.waitingFor.join(", ")}
                              </span>
                            )}
                          </div>
                        </div>

                        {t.status !== "done" && t.status !== "skipped" && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onGenerateActionLink(t)}
                              title="สร้างลิงก์กดทำเสร็จ (ไม่ต้อง login)"
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 text-neutral-600 transition hover:bg-neutral-100 dark:border-white/15 dark:text-neutral-300 dark:hover:bg-white/10"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenTaskComplete(t)}
                              className="rounded-full bg-neutral-900 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
                            >
                              ทำเสร็จ
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="talmo-card p-6 text-center text-[13px] text-neutral-500">
                      ยังไม่มีแผนงาน — กดปุ่ม &ldquo;ยืนยัน &amp; สร้างแผน 119 วัน&rdquo; ด้านบนเพื่อให้ระบบแจกงานทุกฝ่ายอัตโนมัติ
                    </div>
                  )}
                </div>
              )}

              {subTab === "milestones" && (
                <div className="talmo-card divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {detail.milestones?.length ? (
                    detail.milestones.map((m) => (
                      <div
                        key={m.code}
                        className="flex items-center justify-between px-4 py-3.5"
                      >
                        <div className="flex items-center gap-3">
                          <Sparkles
                            className={`h-4 w-4 ${
                              m.reachedAt
                                ? "text-emerald-500"
                                : "text-neutral-400"
                            }`}
                          />
                          <span className="text-[13.5px] font-medium text-neutral-900 dark:text-white">
                            {m.name}
                          </span>
                        </div>
                        <span className="text-[12px] text-neutral-500 tabular-nums">
                          {formatThaiDate(m.dueDate)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-[13px] text-neutral-500">
                      ยังไม่มีไทม์ไลน์
                    </div>
                  )}
                </div>
              )}

              {subTab === "documents" && (
                <div className="talmo-card divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {detail.documents?.length ? (
                    detail.documents.map((d) => (
                      <div
                        key={d.code}
                        className="flex items-center justify-between px-4 py-3.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="h-4 w-4 text-neutral-400" />
                          <span className="text-[13.5px] font-medium text-neutral-900 dark:text-white">
                            {d.name}
                          </span>
                        </div>
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                          {DOC_STATUS_LABELS[d.status] ?? d.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-[13px] text-neutral-500">
                      ยังไม่มีรายการเอกสาร
                    </div>
                  )}
                </div>
              )}

              {subTab === "benefits" && (
                <div className="talmo-card divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {detail.benefits?.length ? (
                    detail.benefits.map((b) => (
                      <div
                        key={b.code}
                        className="flex items-center justify-between px-4 py-3.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <Gift className="h-4 w-4 text-emerald-500" />
                          <span className="text-[13.5px] font-medium text-neutral-900 dark:text-white">
                            {b.name}
                          </span>
                        </div>
                        <span className="text-[12px] text-neutral-500">
                          {b.eligibleDate
                            ? formatThaiDate(b.eligibleDate)
                            : BENEFIT_STATUS_LABELS[b.status] ?? b.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-[13px] text-neutral-500">
                      ยังไม่มีรายการสวัสดิการ
                    </div>
                  )}
                </div>
              )}

              {subTab === "history" && (
                <div className="talmo-card divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {detail.statusHistory?.length ? (
                    detail.statusHistory.map((s, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-4 px-4 py-3 text-[12.5px]"
                      >
                        <div>
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {STATUS_LABELS[s.to] ?? s.to}
                          </span>
                          {s.reason && (
                            <span className="ml-2 text-neutral-500">
                              — {s.reason}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-[11px] text-neutral-400 tabular-nums">
                          {formatThaiDate(s.at)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-[13px] text-neutral-500">
                      ไม่มีประวัติสถานะ
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
