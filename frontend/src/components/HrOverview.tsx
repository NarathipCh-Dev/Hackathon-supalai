"use client";

import React, { useState } from "react";
import { Box, Button, ButtonBase, Paper, Stack, Typography, useTheme } from "@mui/material";
import { Download } from "lucide-react";
import { addDaysIso, formatThaiDate } from "@/lib/api";
import { TEAM_CODES, type DashboardData, type HireFocus, type NewHireSummary } from "@/lib/types";

interface Props {
  hires: NewHireSummary[];
  /** มีเฉพาะบัญชี HR */
  dashboard: DashboardData | null;
  isHr: boolean;
  onOpenHire: (hireId: string, tab: HireFocus) => void;
  onConfirm: (hire: NewHireSummary) => Promise<void> | void;
  onOpenTeam: (code: string) => void;
  onImport: () => void;
  onExport: () => void;
}

const TODO_LIMIT = 6;
const LIST_LIMIT = 5;

const dayDiff = (from: string, to: string) =>
  Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000);

const ownerLabel = (code: string | null, ownerType?: string) =>
  TEAM_CODES.find((t) => t.code === code)?.label ??
  (code === "MANAGER" || ownerType === "manager"
    ? "หัวหน้างาน"
    : code === "BUDDY" || ownerType === "buddy"
    ? "Buddy"
    : code ?? "HR");

const startsText = (days: number) =>
  days > 0 ? `อีก ${days} วัน` : days === 0 ? "เริ่มงานวันนี้" : `เลยวันเริ่มงาน ${-days} วัน`;

interface Todo {
  key: string;
  kind: string;
  color: string;
  title: string;
  note: string;
  action: string;
  run: () => Promise<void> | void;
}

/** หน้าแรกของ HR: ต้องทำอะไรต่อ ใครกำลังจะเริ่มงาน ฝ่ายไหนยังไม่รับเรื่อง และใครอยู่ช่วงทดลองงาน/ผ่านแล้ว */
export function HrOverview({
  hires,
  dashboard,
  isHr,
  onOpenHire,
  onConfirm,
  onOpenTeam,
  onImport,
  onExport,
}: Props) {
  const isDark = useTheme().palette.mode === "dark";
  const [busy, setBusy] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const today = dashboard?.today ?? addDaysIso(0);
  const c = isDark
    ? { strong: "#FFFFFF", red: "#F2B3B8", gold: "#F0D59A", blue: "#B0CEEC", green: "#A9DDBB", track: "rgba(255,255,255,0.12)", bar: "#E6C567" }
    : { strong: "#0D2545", red: "#A3262F", gold: "#80590F", blue: "#2F557D", green: "#2F6B45", track: "rgba(13,37,69,0.1)", bar: "#0D2545" };

  const by = (key: (h: NewHireSummary) => string) => (a: NewHireSummary, b: NewHireSummary) =>
    key(a).localeCompare(key(b));
  const starters = hires
    .filter((h) => ["pending_confirmation", "preboarding"].includes(h.status))
    .sort(by((h) => h.startDate));
  const probation = hires
    .filter((h) => ["onboarding", "probation_extended"].includes(h.status))
    .sort(by((h) => h.probationEndDate ?? "9999"));
  const passed = hires
    .filter((h) => h.status === "passed")
    .sort((a, b) => (b.passedAt ?? "").localeCompare(a.passedAt ?? ""));

  const todos: Todo[] = [
    ...hires.flatMap((h) =>
      h.openIssues?.length
        ? [{
            key: `issue-${h.id}`,
            kind: "งานติดปัญหา",
            color: c.red,
            title: `${h.name} · ${h.openIssues[0].title}`,
            note: h.openIssues[0].body + (h.openIssues.length > 1 ? ` · และอีก ${h.openIssues.length - 1} งาน` : ""),
            action: "ดูปัญหา",
            run: () => onOpenHire(h.id, "tasks"),
          }]
        : []
    ),
    ...hires.filter((h) => h.pulseAlert).map((h) => ({
      key: `pulse-${h.id}`,
      kind: "น้องกังวล",
      color: c.red,
      title: `${h.name} ต้องการคนดูแล`,
      note: h.lastMoodComment ? `"${h.lastMoodComment}"` : "ส่งสัญญาณกังวลในเช็กอินล่าสุด",
      action: "ติดต่อดูแล",
      run: () => onOpenHire(h.id, "tasks"),
    })),
    ...hires.filter((h) => h.reviewPending).map((h) => ({
      key: `review-${h.id}`,
      kind: "ผลประเมิน",
      color: c.gold,
      title: `${h.name} รอยืนยันผลทดลองงาน`,
      note: `หัวหน้าให้${{ pass: "ผ่าน", extend: "ขยายเวลา", fail: "ไม่ผ่าน" }[h.reviewOutcome ?? "pass"]}${
        h.probationEndDate ? ` · ครบกำหนด ${formatThaiDate(h.probationEndDate)}` : ""
      }`,
      action: "ดูผลประเมิน",
      run: () => onOpenHire(h.id, "review"),
    })),
    ...hires.filter((h) => h.docsWaiting).map((h) => ({
      key: `docs-${h.id}`,
      kind: "เอกสาร",
      color: c.blue,
      title: `${h.name} ส่งเอกสารมา ${h.docsWaiting} ใบ`,
      note: (h.waitingDocs ?? []).join(", ") || "รอ HR ตรวจ",
      action: "ตรวจเอกสาร",
      run: () => onOpenHire(h.id, "documents"),
    })),
    ...starters.filter((h) => h.status === "pending_confirmation").map((h) => ({
      key: `confirm-${h.id}`,
      kind: "รับเข้า",
      color: c.blue,
      title: `${h.name} รอยืนยันเข้าทำงาน`,
      note: `เริ่มงาน ${formatThaiDate(h.startDate)} · ยืนยันแล้วระบบสร้างแผนให้`,
      action: "ยืนยัน",
      run: () => onConfirm(h),
    })),
  ];

  const owners = dashboard?.owners ?? [];
  const waitingAck = owners.reduce((n, o) => n + o.waitingAck, 0);
  const overdue = owners.reduce((n, o) => n + o.overdue, 0);
  const soon = starters.filter((h) => dayDiff(today, h.startDate) <= 14);
  const notReady = soon.filter((h) => (h.readinessPct ?? 0) < 100).length;
  const dueSoon = probation.filter((h) => h.probationEndDate && dayDiff(today, h.probationEndDate) <= 14).length;

  const stats = [
    { label: "เริ่มงานใน 14 วัน", value: `${soon.length} คน`, note: notReady ? `ยังไม่พร้อม ${notReady} คน` : soon.length ? "พร้อมทุกคน" : "ยังไม่มี", warn: notReady > 0 },
    ...(isHr
      ? [
          { label: "งานที่ยังไม่มีใครรับทราบ", value: `${waitingAck} งาน`, note: waitingAck ? `จาก ${owners.filter((o) => o.waitingAck).length} ฝ่าย` : "ทุกฝ่ายรับทราบแล้ว", warn: false },
          { label: "งานเลยกำหนด", value: `${overdue} งาน`, note: overdue ? `จาก ${owners.filter((o) => o.overdue).length} ฝ่าย` : "ไม่มีงานเลยกำหนด", warn: overdue > 0 },
        ]
      : []),
    { label: "กำลังทดลองงาน", value: `${probation.length} คน`, note: `ครบกำหนดใน 14 วัน ${dueSoon} คน`, warn: false },
    { label: "ผ่านทดลองงานแล้ว", value: `${passed.length} คน`, note: passed[0]?.passedAt ? `ล่าสุด ${formatThaiDate(passed[0].passedAt)}` : "ยังไม่มี", warn: false },
  ];

  const card = { p: 3, borderRadius: "20px", minWidth: 0 };
  const line = { borderBottom: "1px solid", borderColor: "divider", "&:last-child": { borderBottom: 0 } };
  const muted = { fontSize: 13, color: "text.secondary" };
  const heading = (text: string, sub?: string) => (
    <Box sx={{ mb: 1 }}>
      <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: c.strong }}>{text}</Typography>
      {sub && <Typography sx={muted}>{sub}</Typography>}
    </Box>
  );
  const empty = (text: string) => <Typography sx={{ ...muted, py: 2 }}>{text}</Typography>;
  const progress = (pct: number, label: string, color: string) => (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ width: "100%", mt: 0.75 }}>
      <Box sx={{ flex: 1, height: 8, borderRadius: 99, bgcolor: c.track, overflow: "hidden" }}>
        <Box sx={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: 8, bgcolor: color }} />
      </Box>
      <Typography className="tabular-nums" sx={{ minWidth: 72, textAlign: "right", fontSize: 13, fontWeight: 600 }}>{label}</Typography>
    </Stack>
  );
  const more = (total: number) =>
    total > LIST_LIMIT ? <Typography sx={{ ...muted, pt: 1.5 }}>และอีก {total - LIST_LIMIT} คน ดูที่เมนูพนักงานใหม่</Typography> : null;
  const personSx = { ...line, width: "100%", display: "block", textAlign: "left", py: 1.75, fontFamily: "inherit" };

  async function runTodo(t: Todo) {
    setBusy(t.key);
    await t.run();
    setBusy(null);
  }

  return (
    <Stack spacing={2.5} className="animate-view-enter">
      <Stack direction="row" flexWrap="wrap" alignItems="flex-end" justifyContent="space-between" gap={2}>
        <Box>
          <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
            {new Date(`${today.slice(0, 10)}T00:00:00`).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </Typography>
          <Typography variant="h1" sx={{ mt: 0.25, fontSize: 30, color: c.strong }}>
            {!isHr ? "พนักงานใหม่ที่คุณดูแล" : todos.length ? `วันนี้มี ${todos.length} เรื่องรอคุณ` : "วันนี้ไม่มีเรื่องค้าง"}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Download size={15} />} onClick={onExport} sx={{ height: 42 }}>
            ส่งออก CSV
          </Button>
          {isHr && (
            <Button variant="contained" onClick={onImport} sx={{ height: 42 }}>
              + รับพนักงานใหม่
            </Button>
          )}
        </Stack>
      </Stack>

      {Boolean(dashboard?.integrationFailures) && (
        <Paper variant="outlined" sx={{ px: 2.5, py: 1.5, borderRadius: "14px", borderColor: "error.main" }}>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: c.red }}>
            รับส่งข้อมูลกับ Manpower ผิดพลาด {dashboard?.integrationFailures} รายการ แจ้งทีม IT ให้ตรวจสอบ
          </Typography>
        </Paper>
      )}

      <Paper
        variant="outlined"
        sx={{ borderRadius: "18px", overflow: "hidden", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(168px, 1fr))", gap: "1px", bgcolor: "divider", backgroundImage: "none" }}
      >
        {stats.map((s) => (
          <Box key={s.label} sx={{ "&:last-child:nth-of-type(odd)": { gridColumn: { xs: "1 / -1", sm: "auto" } }, px: 2.5, py: 2, bgcolor: isDark ? "#0F1D33" : "#FFFFFF" }}>
            <Typography sx={muted}>{s.label}</Typography>
            <Typography className="tabular-nums" sx={{ fontSize: 26, lineHeight: 1.35, fontWeight: 700, color: c.strong }}>{s.value}</Typography>
            <Typography sx={{ fontSize: 12.5, fontWeight: s.warn ? 600 : 400, color: s.warn ? c.red : "text.secondary" }}>{s.note}</Typography>
          </Box>
        ))}
      </Paper>

      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: isHr ? "minmax(0, 1.35fr) minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))" } }}>
        {isHr && (
          <Paper component="section" variant="outlined" sx={card}>
            {heading("รอ HR จัดการ")}
            {todos.length === 0 && empty(hires.length ? "จัดการครบทุกเรื่องแล้ว" : "ยังไม่มีพนักงานใหม่ กด “+ รับพนักงานใหม่” เพื่อเริ่ม")}
            {(showAll ? todos : todos.slice(0, TODO_LIMIT)).map((t, i) => (
              <Stack key={t.key} direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5} sx={{ ...line, py: 1.5 }}>
                <Box sx={{ flex: "1 1 240px", minWidth: 0 }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: t.color }}>{t.kind}</Typography>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{t.title}</Typography>
                  <Typography sx={muted}>{t.note}</Typography>
                </Box>
                <Button variant={i === 0 ? "contained" : "outlined"} disabled={busy === t.key} onClick={() => runTodo(t)} sx={{ minWidth: 124, height: 42 }}>
                  {t.action}
                </Button>
              </Stack>
            ))}
            {todos.length > TODO_LIMIT && (
              <Button size="small" onClick={() => setShowAll((v) => !v)} sx={{ mt: 1.5 }}>
                {showAll ? "ย่อรายการ" : `ดูทั้งหมด ${todos.length} เรื่อง`}
              </Button>
            )}
          </Paper>
        )}

        <Paper component="section" variant="outlined" sx={card}>
          {heading("ใครกำลังจะเริ่มงาน")}
          {starters.length === 0 && empty("ไม่มีคนที่กำลังจะเริ่มงาน")}
          {starters.slice(0, LIST_LIMIT).map((h) => {
            const days = dayDiff(today, h.startDate);
            const waiting = h.status === "pending_confirmation";
            const missing = h.day1Open ?? [];
            const urgent = days <= 7 && (waiting || missing.length > 0);
            return (
              <ButtonBase key={h.id} onClick={() => onOpenHire(h.id, "tasks")} sx={personSx}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1.5}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{h.name}</Typography>
                  <Typography sx={{ flexShrink: 0, fontSize: 13, fontWeight: 600, color: urgent ? c.red : "text.secondary" }}>{startsText(days)}</Typography>
                </Stack>
                <Typography sx={muted}>{h.position ?? "—"} · {formatThaiDate(h.startDate)}</Typography>
                {waiting ? (
                  <Typography sx={{ mt: 0.75, fontSize: 13, color: c.gold }}>ยังไม่มีแผน รอ HR ยืนยันเข้าทำงาน</Typography>
                ) : (
                  <>
                    {progress(h.readinessPct ?? 0, `พร้อม ${h.readinessPct ?? 0}%`, c.bar)}
                    <Typography sx={{ mt: 0.5, fontSize: 13, color: missing.length ? (urgent ? c.red : "text.secondary") : c.green }}>
                      {missing.length
                        ? `ขาด: ${missing.slice(0, 3).map((t) => `${t.title} (${ownerLabel(t.team, t.ownerType)})`).join(", ")}${missing.length > 3 ? ` และอีก ${missing.length - 3} งาน` : ""}`
                        : "ของพร้อมสำหรับวันแรกแล้ว"}
                    </Typography>
                  </>
                )}
              </ButtonBase>
            );
          })}
          {more(starters.length)}
        </Paper>

        {isHr && (
          <Paper component="section" variant="outlined" sx={card}>
            {heading("แต่ละฝ่ายรับเรื่องแล้วหรือยัง", "กดชื่อฝ่ายเพื่อดูงาน")}
            {owners.length === 0 ? (
              empty("ยังไม่มีงานที่แจกไป")
            ) : (
              <Box sx={{ overflowX: "auto" }}>
                <Box
                  component="table"
                  sx={{
                    width: "100%",
                    minWidth: 460,
                    borderCollapse: "collapse",
                    fontSize: 14,
                    "& th, & td": { py: 1.1, px: 1, textAlign: "right", borderBottom: "1px solid", borderColor: "divider" },
                    "& th:first-of-type": { textAlign: "left", pl: 0 },
                    "& thead th": { fontSize: 12.5, fontWeight: 600, color: "text.secondary" },
                    "& tbody tr:last-child > *": { borderBottom: 0 },
                  }}
                >
                  <thead>
                    <tr>
                      <th scope="col">ฝ่าย</th>
                      <th scope="col">ยังไม่รับทราบ</th>
                      <th scope="col">กำลังทำ</th>
                      <th scope="col">ติดปัญหา/เลยกำหนด</th>
                      <th scope="col">เสร็จ</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {owners.map((o) => {
                      const isTeam = TEAM_CODES.some((t) => t.code === o.code);
                      return (
                        <tr key={o.code}>
                          <th scope="row">
                            {isTeam ? (
                              <ButtonBase onClick={() => onOpenTeam(o.code)} sx={{ fontSize: 14, fontWeight: 600, fontFamily: "inherit", textDecoration: "underline", textDecorationColor: "rgba(200,155,60,0.6)", textUnderlineOffset: "4px" }}>
                                {ownerLabel(o.code)}
                              </ButtonBase>
                            ) : (
                              ownerLabel(o.code)
                            )}
                          </th>
                          <Box component="td" sx={o.waitingAck ? { fontWeight: 700, color: c.gold } : { color: "text.secondary" }}>{o.waitingAck}</Box>
                          <Box component="td" sx={o.working ? {} : { color: "text.secondary" }}>{o.working}</Box>
                          <Box component="td" sx={o.problem ? { fontWeight: 700, color: c.red } : { color: "text.secondary" }}>{o.problem}</Box>
                          <td>{o.done}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Box>
              </Box>
            )}
          </Paper>
        )}

        <Paper component="section" variant="outlined" sx={card}>
          {heading("ช่วงทดลองงาน")}
          {probation.length === 0 && empty("ยังไม่มีคนที่อยู่ช่วงทดลองงาน")}
          {probation.slice(0, LIST_LIMIT).map((h) => {
            const day = Math.max(0, dayDiff(h.startDate, today));
            const total = h.probationEndDate ? dayDiff(h.startDate, h.probationEndDate) : null;
            const mood = h.pulseAlert || h.lastMood === 1
              ? { text: "กังวล", color: c.red }
              : h.lastMood === 2
              ? { text: "พอไหว", color: c.gold }
              : h.lastMood === 3
              ? { text: "สบายดี", color: c.green }
              : null;
            const next = !total
              ? "ไม่มีทดลองงาน"
              : h.reviewPending
              ? "หัวหน้าประเมินแล้ว รอ HR ยืนยัน"
              : h.reviewOpensOn && dayDiff(h.reviewOpensOn, today) >= 0
              ? `ถึงช่วงประเมินแล้ว · ครบกำหนด ${formatThaiDate(h.probationEndDate)}`
              : `หัวหน้าประเมินได้ตั้งแต่ ${formatThaiDate(h.reviewOpensOn)}`;
            return (
              <ButtonBase key={h.id} onClick={() => onOpenHire(h.id, h.reviewPending ? "review" : "tasks")} sx={personSx}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1.5}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{h.name}</Typography>
                  {mood && <Typography sx={{ flexShrink: 0, fontSize: 13, fontWeight: 600, color: mood.color }}>{mood.text}</Typography>}
                </Stack>
                {total ? progress((day / total) * 100, `${day}/${total} วัน`, "#C89B3C") : null}
                <Typography sx={{ ...muted, mt: 0.5 }}>{next}</Typography>
              </ButtonBase>
            );
          })}
          {more(probation.length)}
        </Paper>
      </Box>

      <Paper component="section" variant="outlined" sx={card}>
        {heading("ผ่านทดลองงานแล้ว")}
        {passed.length === 0 ? (
          empty("ยังไม่มีคนที่ผ่านทดลองงาน เมื่อ HR ยืนยันผล ชื่อจะมาอยู่ที่นี่")
        ) : (
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {passed.slice(0, LIST_LIMIT + 1).map((h) => (
              <ButtonBase
                key={h.id}
                onClick={() => onOpenHire(h.id, "review")}
                sx={{ display: "block", textAlign: "left", p: 2, borderRadius: "14px", fontFamily: "inherit", bgcolor: isDark ? "rgba(110,190,140,0.12)" : "#EDF6F0" }}
              >
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{h.name}</Typography>
                <Typography sx={muted}>{h.position ?? "—"}</Typography>
                <Typography sx={{ mt: 1, fontSize: 13, fontWeight: 600, color: c.green }}>
                  ผ่านเมื่อ {formatThaiDate(h.passedAt)}
                  {h.reviewAvg != null && ` · คะแนนเฉลี่ย ${Number(h.reviewAvg).toFixed(1)}/5`}
                </Typography>
                {h.manpowerSync && (
                  <Typography sx={{ ...muted, color: ["failed", "dead"].includes(h.manpowerSync) ? c.red : "text.secondary" }}>
                    {h.manpowerSync === "sent" ? "ส่งผลให้ Manpower แล้ว" : h.manpowerSync === "pending" ? "รอส่งผลให้ Manpower" : "ส่งผลให้ Manpower ไม่สำเร็จ"}
                  </Typography>
                )}
              </ButtonBase>
            ))}
          </Box>
        )}
      </Paper>
    </Stack>
  );
}
