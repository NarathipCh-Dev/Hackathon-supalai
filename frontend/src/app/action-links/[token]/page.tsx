"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import { api, formatThaiDate } from "@/lib/api";

export default function ActionLinkPublicPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const [info, setInfo] = useState<{
    title: string;
    newHire: string;
    dueDate: string;
  } | null>(null);
  const [evidenceText, setEvidenceText] = useState("");
  const [issueText, setIssueText] = useState("");
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .getActionLink(token)
      .then((res) => setInfo(res))
      .catch((err: Error) => setError(err.message));
  }, [token]);

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const evidence = evidenceText.trim()
        ? { note: evidenceText.trim(), serial: evidenceText.trim() }
        : undefined;
      await api.completeActionLink(token, evidence);
      setDoneMsg("บันทึกงานเสร็จเรียบร้อยแล้ว ขอบคุณครับ!");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleIssue() {
    if (!issueText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.reportActionLinkIssue(token, issueText.trim());
      setDoneMsg("แจ้งปัญหาเรียบร้อยแล้ว ทีม HR จะติดตามต่อให้ครับ");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#060D1A] p-4 text-white">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(circle at 30% 25%, rgba(212,175,55,0.22), transparent 55%), radial-gradient(circle at 75% 75%, rgba(20,53,97,0.4), transparent 55%)",
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-[30px] border border-[#F0D588]/22 bg-[#0D1E38]/75 p-7 shadow-2xl backdrop-blur-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#F0D588] to-[#C89B3C] text-[#08182E]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[14px] font-bold">Supalai C2C · Quick Action</div>
            <div className="text-[11.5px] text-[#E6C567]/75">
              ลิงก์ยืนยันงานแบบไม่ต้อง Login
            </div>
          </div>
        </div>

        {doneMsg ? (
          <div className="mt-6 rounded-2xl border border-[#D4AF37]/35 bg-[#D4AF37]/15 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#F0D588]" />
            <p className="mt-3 text-[15px] font-semibold">{doneMsg}</p>
          </div>
        ) : error ? (
          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/15 p-4 text-[13px] text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : info ? (
          <form onSubmit={handleComplete} className="mt-6 space-y-4">
            <div className="rounded-2xl border border-[#F0D588]/18 bg-[#081529]/55 p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#F0D588]">
                งานที่ต้องดำเนินการ
              </div>
              <div className="mt-1 text-[17px] font-bold">{info.title}</div>
              <div className="mt-1.5 text-[12.5px] text-white/70">
                พนักงานใหม่: {info.newHire} · กำหนดส่ง{" "}
                {formatThaiDate(info.dueDate)}
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-white/80">
                แนบหลักฐาน (เช่น Serial Number / อีเมล / บันทึก)
              </label>
              <input
                type="text"
                value={evidenceText}
                onChange={(e) => setEvidenceText(e.target.value)}
                placeholder="เช่น PF3X-0001"
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-[13.5px] text-white outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-gradient-to-r from-[#E6C567] to-[#C89B3C] py-3 text-[13.5px] font-bold text-[#08182E] transition hover:brightness-105 disabled:opacity-50"
            >
              {busy ? "กำลังบันทึก..." : "ยืนยันทำเสร็จแล้ว"}
            </button>

            <div className="border-t border-white/10 pt-3">
              <input
                type="text"
                value={issueText}
                onChange={(e) => setIssueText(e.target.value)}
                placeholder="หรือพิมพ์ปัญหาที่พบแล้วกดแจ้งปัญหา..."
                className="w-full rounded-xl border border-white/15 bg-black/25 px-3.5 py-2 text-[12.5px] text-white outline-none"
              />
              {issueText.trim() && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleIssue}
                  className="mt-2 w-full rounded-full bg-rose-600 py-2 text-[12.5px] font-semibold text-white"
                >
                  ส่งแจ้งปัญหา
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="mt-6 h-32 animate-pulse rounded-2xl bg-white/10" />
        )}
      </div>
    </div>
  );
}
