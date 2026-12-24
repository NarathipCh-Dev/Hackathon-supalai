"use client";

import React, { useEffect, useState } from "react";
import { X, CheckCircle2, AlertTriangle, Copy, Check, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import type { OnboardingTask } from "@/lib/types";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
import { LiquidSegmentedControl } from "@/components/LiquidSegmentedControl";

interface CompleteModalProps {
  task: OnboardingTask | null;
  demoUser: string;
  onClose: () => void;
  onDone: (message: string) => void;
}

export function CompleteTaskModal({
  task,
  demoUser,
  onClose,
  onDone,
}: CompleteModalProps) {
  const { mounted, visible } = useAnimatedPresence(Boolean(task), 280);
  const [cachedTask, setCachedTask] = useState<OnboardingTask | null>(task);
  const [fieldValue, setFieldValue] = useState("");
  const [issueText, setIssueText] = useState("");
  const [mode, setMode] = useState<"complete" | "issue">("complete");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setCachedTask(task);
      setError(null);
      setMode("complete");
    }
  }, [task]);

  const activeTask = task ?? cachedTask;
  if (!mounted || !activeTask) return null;

  const isAccount = activeTask.code.includes("ACCOUNT");
  const isLaptop =
    activeTask.code.includes("LAPTOP") || activeTask.code.includes("EQUIP");
  const needsEvidence =
    activeTask.evidenceType && activeTask.evidenceType !== "none";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "complete") {
        let evidence: Record<string, unknown> | undefined;
        if (needsEvidence || fieldValue.trim()) {
          if (isAccount) {
            evidence = {
              companyEmail:
                fieldValue.trim() || "new.hire@company.example",
            };
          } else if (isLaptop) {
            evidence = { serial: fieldValue.trim() || "PF3X-0001" };
          } else {
            evidence = { note: fieldValue.trim() || "ดำเนินการเรียบร้อย" };
          }
        }
        await api.completeTask(demoUser, task.id, evidence);
        onDone(`ปิดงาน "${task.title}" เรียบร้อยแล้ว`);
      } else {
        await api.reportTaskIssue(
          demoUser,
          task.id,
          issueText.trim() || "ติดปัญหาในการดำเนินการ"
        );
        onDone(`แจ้งปัญหาในงาน "${task.title}" แล้ว`);
      }
      setFieldValue("");
      setIssueText("");
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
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
        className={`motion-modal relative z-10 w-full max-w-md rounded-[26px] border border-black/10 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#16181D] ${
          visible ? "is-open" : "is-closed"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-bold text-neutral-900 dark:text-white">
              {activeTask.title}
            </h3>
            <p className="mt-0.5 text-[12px] text-neutral-500">
              {activeTask.newHire ? `${activeTask.newHire} · ` : ""}
              {activeTask.team || activeTask.ownerType}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <LiquidSegmentedControl
            fullWidth
            value={mode}
            onChange={setMode}
            rebindKey={visible}
            options={[
              { id: "complete", label: "ทำเสร็จแล้ว" },
              { id: "issue", label: "แจ้งปัญหา" },
            ]}
          />
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] text-rose-600 dark:text-rose-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === "complete" ? (
            <div>
              <label className="block text-[12px] font-semibold text-neutral-600 dark:text-neutral-300">
                {isAccount
                  ? "อีเมลบริษัทที่สร้างให้ (หลักฐาน)"
                  : isLaptop
                  ? "Serial Number อุปกรณ์ (หลักฐาน)"
                  : needsEvidence
                  ? `หลักฐาน (${activeTask.evidenceType})`
                  : "บันทึกเพิ่มเติม (ไม่บังคับ)"}
              </label>
              <input
                type="text"
                required={Boolean(needsEvidence)}
                value={fieldValue}
                onChange={(e) => setFieldValue(e.target.value)}
                placeholder={
                  isAccount
                    ? "เช่น palm.s@company.example"
                    : isLaptop
                    ? "เช่น PF3X-0001"
                    : "ระบุรายละเอียดหลักฐาน..."
                }
                className="mt-1.5 w-full rounded-xl border border-black/10 bg-transparent px-3.5 py-2.5 text-[13.5px] dark:border-white/15 dark:text-white"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[12px] font-semibold text-neutral-600 dark:text-neutral-300">
                รายละเอียดปัญหาที่พบ
              </label>
              <textarea
                rows={3}
                required
                value={issueText}
                onChange={(e) => setIssueText(e.target.value)}
                placeholder="เช่น โน้ตบุ๊กหมดสต็อก รอจัดส่งเพิ่ม 2 วัน"
                className="mt-1.5 w-full rounded-xl border border-black/10 bg-transparent px-3.5 py-2.5 text-[13.5px] dark:border-white/15 dark:text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[13.5px] font-semibold text-white transition disabled:opacity-50 ${
              mode === "complete"
                ? "bg-[#0D2545] hover:bg-[#143561] ring-1 ring-[#D4AF37]/30 dark:bg-gradient-to-r dark:from-[#E6C567] dark:to-[#C89B3C] dark:text-[#08182E]"
                : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {busy
              ? "กำลังบันทึก..."
              : mode === "complete"
              ? "ยืนยันทำเสร็จ"
              : "ส่งแจ้งปัญหา"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function ActionLinkResultModal({
  linkData,
  onClose,
}: {
  linkData: { taskTitle: string; token: string } | null;
  onClose: () => void;
}) {
  const { mounted, visible } = useAnimatedPresence(Boolean(linkData), 280);
  const [cachedLink, setCachedLink] = useState(linkData);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (linkData) {
      setCachedLink(linkData);
      setCopied(false);
    }
  }, [linkData]);

  const activeLink = linkData ?? cachedLink;
  if (!mounted || !activeLink) return null;

  const webUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/action-links/${activeLink.token}`
      : `/action-links/${activeLink.token}`;

  function handleCopy() {
    navigator.clipboard.writeText(webUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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
        className={`motion-modal relative z-10 w-full max-w-md rounded-[26px] border border-black/10 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#16181D] ${
          visible ? "is-open" : "is-closed"
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-[16px] font-bold text-neutral-900 dark:text-white">
              ลิงก์กดทำเสร็จ (ไม่ต้อง Login)
            </h3>
            <p className="mt-0.5 text-[12px] text-neutral-500">
              ส่งให้ผู้รับงานทางอีเมล / Google Chat · ใช้ได้ครั้งเดียว
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-black/[0.08] bg-neutral-50 p-3 text-[12.5px] font-medium text-neutral-700 break-all dark:border-white/10 dark:bg-white/5 dark:text-neutral-200">
          {webUrl}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-neutral-900 py-2.5 text-[13px] font-semibold text-white dark:bg-white dark:text-neutral-950"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
          </button>
          <a
            href={webUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-full border border-black/10 px-4 py-2.5 text-[13px] font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
          >
            <ExternalLink className="h-4 w-4" />
            ลองเปิด
          </a>
        </div>
      </div>
    </div>
  );
}
