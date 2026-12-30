"use client";

import React, { useState } from "react";
import { Box, Button, ButtonBase, Paper, Stack, Typography, useTheme } from "@mui/material";
import { AlarmClock, Award, CalendarClock, Download, Inbox, Plus, UserCheck, type LucideIcon } from "lucide-react";
import { addDaysIso, formatThaiDate } from "@/lib/api";
import { issueOwnerName } from "@/lib/taskAccess";
import { AMBER, BLUE, ROSE, type Tone } from "@/lib/tones";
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
  // ทีมเลิกใช้ป้าย Buddy แล้ว งานพี่เลี้ยงเดิมที่ยังอยู่ในแผนให้หัวหน้างานดูแลแทน
  (["MANAGER", "BUDDY"].includes(code ?? "") || ["manager", "buddy"].includes(ownerType ?? "") ? "หัวหน้างาน" : code ?? "HR");

const startsText = (days: number) =>
  days > 0 ? `อีก ${days} วัน` : days === 0 ? "วันนี้" : `เลยกำหนด ${-days} วัน`;

interface Todo {
  key: string;
  kind: string;
  tone: Tone;
  name: string;
  detail: string;
  action?: string;
  run: () => Promise<void> | void;
}

/** หน้าแรกของ HR: ต้องทำอะไรต่อ ใครกำลังจะเริ่มงาน ฝ่ายไหนยังไม่รับเรื่อง และใครอยู่ช่วงทดลองงาน */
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
    ? { strong: "#FFFFFF", red: "#F2B3B8", gold: "#F0D59A", track: "rgba(255,255,255,0.12)", tile: "rgba(212,175,55,0.16)", tileText: "#F0D588" }
    : { strong: "#0D2545", red: "#A3262F", gold: "#80590F", track: "rgba(13,37,69,0.1)", tile: "#0D2545", tileText: "#F0D588" };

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
            tone: ROSE,
            name: h.name,
            detail: `${h.openIssues[0].received ? "กำลังแก้ไข" : `รอ${issueOwnerName({ team: h.openIssues[0].team ?? null, ownerType: h.openIssues[0].ownerType ?? "team" })}รับเรื่อง`} · ${h.openIssues[0].title}${h.openIssues.length > 1 ? ` และอีก ${h.openIssues.length - 1} งาน` : ""}`,
            run: () => onOpenHire(h.id, "tasks"),
          }]
        : []
    ),
    ...hires.filter((h) => h.pulseAlert).map((h) => ({
      key: `pulse-${h.id}`,
      kind: "ต้องการดูแล",
      tone: ROSE,
      name: h.name,
      detail: h.lastMoodComment || "แจ้งความกังวลในเช็กอินล่าสุด",
      run: () => onOpenHire(h.id, "tasks"),
    })),
    ...hires.filter((h) => h.reviewPending).map((h) => ({
      key: `review-${h.id}`,
      kind: "ผลประเมิน",
      tone: AMBER,
      name: h.name,
      detail: `หัวหน้างานเสนอ: ${{ pass: "ผ่าน", extend: "ขยายเวลา", fail: "ไม่ผ่าน" }[h.reviewOutcome ?? "pass"]}`,
      run: () => onOpenHire(h.id, "review"),
    })),
    ...hires.filter((h) => h.docsWaiting).map((h) => ({
      key: `docs-${h.id}`,
      kind: "เอกสาร",
      tone: BLUE,
      name: h.name,
      detail: `รอตรวจ ${h.docsWaiting} ฉบับ`,
      run: () => onOpenHire(h.id, "documents"),
    })),
    ...starters.filter((h) => h.status === "pending_confirmation").map((h) => ({
      key: `confirm-${h.id}`,
      kind: "รับเข้า",
      tone: BLUE,
      name: h.name,
      detail: `เริ่มงาน ${formatThaiDate(h.startDate)}`,
      action: "ยืนยัน",
      run: () => onConfirm(h),
    })),
  ];

  const rows = dashboard?.owners ?? [];
  const buddy = rows.find((o) => o.code === "BUDDY");
  const add = (a: number, b?: number) => a + (b ?? 0);
  const owners = rows.some((o) => o.code === "MANAGER")
    ? rows
        .filter((o) => o.code !== "BUDDY")
        .map((o) =>
          o.code !== "MANAGER"
            ? o
            : {
                ...o,
                waitingAck: add(o.waitingAck, buddy?.waitingAck),
                working: add(o.working, buddy?.working),
                problem: add(o.problem, buddy?.problem),
                overdue: add(o.overdue, buddy?.overdue),
                done: add(o.done, buddy?.done),
              }
        )
    : rows;
  const waitingAck = owners.reduce((n, o) => n + o.waitingAck, 0);
  const overdue = owners.reduce((n, o) => n + o.overdue, 0);
  const soon = starters.filter((h) => dayDiff(today, h.startDate) <= 14);
  const notReady = soon.filter((h) => (h.readinessPct ?? 0) < 100).length;
  const dueSoon = probation.filter((h) => h.probationEndDate && dayDiff(today, h.probationEndDate) <= 14).length;

  // alert = มีเฉพาะเรื่องที่ต้องระวัง ตัวเลขปกติไม่ต้องมีคำอธิบาย
  const stats: Array<{ label: string; value: number; unit: string; Icon: LucideIcon; alert?: string }> = [
    { label: "เริ่มงานใน 14 วัน", value: soon.length, unit: "คน", Icon: CalendarClock, alert: notReady ? `ยังไม่พร้อม ${notReady}` : undefined },
    ...(isHr
      ? [
          { label: "งานรอรับทราบ", value: waitingAck, unit: "งาน", Icon: Inbox },
          { label: "งานเลยกำหนด", value: overdue, unit: "งาน", Icon: AlarmClock, alert: overdue ? "เร่งติดตาม" : undefined },
        ]
      : []),
    { label: "อยู่ระหว่างทดลองงาน", value: probation.length, unit: "คน", Icon: UserCheck, alert: dueSoon ? `ใกล้ครบ ${dueSoon}` : undefined },
    { label: "ผ่านทดลองงาน", value: passed.length, unit: "คน", Icon: Award },
  ];

  const card = { p: 2.75, borderRadius: "20px", minWidth: 0 };
  const line = { borderBottom: "1px solid", borderColor: "divider", "&:last-child": { borderBottom: 0, pb: 0 } };
  const muted = { fontSize: 13.5, color: "text.secondary" };
  const heading = (text: string, count?: number) => (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1 }}>
      <Box aria-hidden sx={{ width: 4, height: 20, borderRadius: 99, bgcolor: "#C89B3C" }} />
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 700, color: c.strong }}>{text}</Typography>
      {Boolean(count) && (
        <Typography className="tabular-nums" sx={{ fontSize: 15, fontWeight: 600, color: "text.secondary" }}>{count}</Typography>
      )}
    </Stack>
  );
  const empty = (text: string) => <Typography sx={{ ...muted, py: 1.5 }}>{text}</Typography>;
  const meter = (pct: number, label: string, color: string) => (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ width: "100%", mt: 0.75 }}>
      <Box sx={{ flex: 1, height: 6, borderRadius: 99, bgcolor: c.track, overflow: "hidden" }}>
        <Box sx={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: 6, borderRadius: 99, bgcolor: color }} />
      </Box>
      <Typography className="tabular-nums" sx={{ minWidth: 40, textAlign: "right", fontSize: 13, fontWeight: 600 }}>{label}</Typography>
    </Stack>
  );
  const more = (total: number) => (total > LIST_LIMIT ? <Typography sx={{ ...muted, pt: 1.5 }}>และอีก {total - LIST_LIMIT} คน</Typography> : null);
  const personSx = { ...line, width: "100%", display: "flex", alignItems: "center", gap: 1.75, textAlign: "left", py: 1.5, fontFamily: "inherit" };
  const number = (n: number, color?: string) => (
    <Box component="td" sx={n && color ? { fontWeight: 700, color } : n ? {} : { color: "text.secondary" }}>{n || "–"}</Box>
  );

  async function runTodo(t: Todo) {
    setBusy(t.key);
    await t.run();
    setBusy(null);
  }

  const column = { display: { xs: "contents", lg: "flex" }, flexDirection: "column", gap: 2.5, minWidth: 0 } as const;

  return (
    <Stack spacing={2.5} className="animate-view-enter">
      <Stack direction="row" flexWrap="wrap" alignItems="flex-end" justifyContent="space-between" gap={2}>
        <Box>
          <Typography variant="h1" sx={{ fontSize: 30, color: c.strong }}>ภาพรวม</Typography>
          <Typography sx={{ mt: 0.25, fontSize: 14, color: "text.secondary" }}>
            {new Date(`${today.slice(0, 10)}T00:00:00`).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Download size={15} />} onClick={onExport} sx={{ height: 42 }}>
            ส่งออก CSV
          </Button>
          {isHr && (
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={onImport} sx={{ height: 42 }}>
              รับพนักงานใหม่
            </Button>
          )}
        </Stack>
      </Stack>

      {Boolean(dashboard?.integrationFailures) && (
        <Paper variant="outlined" sx={{ px: 2.5, py: 1.5, borderRadius: "14px", borderColor: "error.main" }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: c.red }}>
            เชื่อมต่อ Manpower ผิดพลาด {dashboard?.integrationFailures} รายการ โปรดแจ้งฝ่าย IT
          </Typography>
        </Paper>
      )}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)", lg: `repeat(${stats.length}, 1fr)` }, gap: 2 }}>
        {stats.map(({ label, value, unit, Icon, alert }) => (
          <Box
            key={label}
            className="talmo-hero-card"
            sx={{ p: 2.25, "&:last-of-type:nth-of-type(odd)": { gridColumn: { xs: "1 / -1", sm: "auto" } } }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ color: "#E6C567" }}>
              <Icon size={17} style={{ flexShrink: 0 }} />
              <Typography noWrap sx={{ fontSize: 13.5, color: "#D5DEEA" }}>{label}</Typography>
            </Stack>
            <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" columnGap={1} sx={{ mt: 1 }}>
              <Typography className="tabular-nums" sx={{ fontSize: 32, lineHeight: 1.2, fontWeight: 700, color: "#FFFFFF" }}>
                {value} <Box component="span" sx={{ fontSize: 14, fontWeight: 500, color: "#D5DEEA" }}>{unit}</Box>
              </Typography>
              {alert && (
                <Box sx={{ px: 1.1, py: 0.3, borderRadius: 99, bgcolor: "#E6C567", color: "#08182E", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
                  {alert}
                </Box>
              )}
            </Stack>
          </Box>
        ))}
      </Box>

      {/* จอใหญ่แยกเป็นสองคอลัมน์อิสระ กรอบจึงสูงเท่าเนื้อหาของตัวเอง จอเล็กเรียงตาม order */}
      <Box sx={{ display: "grid", alignItems: "start", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: isHr ? "minmax(0, 1.5fr) minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))" } }}>
        {isHr && (
          <Box sx={column}>
            <Paper component="section" variant="outlined" sx={{ ...card, order: 1 }}>
              {heading("รายการรอดำเนินการ", todos.length)}
              {todos.length === 0 && empty("ไม่มีรายการรอดำเนินการ")}
              {(showAll ? todos : todos.slice(0, TODO_LIMIT)).map((t) => (
                <Stack key={t.key} direction="row" alignItems="center" spacing={2} sx={{ ...line, py: 1.4 }}>
                  <Box
                    sx={{
                      width: 98,
                      flexShrink: 0,
                      py: 0.5,
                      borderRadius: "8px",
                      textAlign: "center",
                      fontSize: 12.5,
                      fontWeight: 600,
                      bgcolor: isDark ? t.tone.darkBg : t.tone.bg,
                      color: isDark ? t.tone.darkFg : t.tone.fg,
                    }}
                  >
                    {t.kind}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 15, fontWeight: 600 }}>{t.name}</Typography>
                    <Typography noWrap title={t.detail} sx={muted}>{t.detail}</Typography>
                  </Box>
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={busy === t.key}
                    onClick={() => runTodo(t)}
                    aria-label={`${t.action ?? "ตรวจสอบ"} ${t.kind} ${t.name}`}
                    sx={{ flexShrink: 0, height: 36, minWidth: 92 }}
                  >
                    {t.action ?? "ตรวจสอบ"}
                  </Button>
                </Stack>
              ))}
              {todos.length > TODO_LIMIT && (
                <Button size="small" onClick={() => setShowAll((v) => !v)} sx={{ mt: 1 }}>
                  {showAll ? "ย่อรายการ" : `ดูทั้งหมด ${todos.length} รายการ`}
                </Button>
              )}
            </Paper>

            <Paper component="section" variant="outlined" sx={{ ...card, order: 3 }}>
              {heading("สถานะงานรายฝ่าย")}
              {owners.length === 0 ? (
                empty("ยังไม่มีงาน")
              ) : (
                <Box
                  component="table"
                  sx={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 14.5,
                    "& th, & td": { py: 1, px: 1, textAlign: "right", borderBottom: "1px solid", borderColor: "divider" },
                    "& th:first-of-type": { textAlign: "left", pl: 0, fontWeight: 600 },
                    "& thead th": { fontSize: 13, fontWeight: 600, color: "text.secondary" },
                    "& tbody tr:last-child > *": { borderBottom: 0, pb: 0 },
                  }}
                >
                  <thead>
                    <tr>
                      <th scope="col">ฝ่าย</th>
                      <th scope="col">รอรับทราบ</th>
                      <th scope="col" title="งานที่แจ้งปัญหาไว้ หรือเลยกำหนดส่ง">ล่าช้า/ติดปัญหา</th>
                      <th scope="col">เสร็จสิ้น</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {owners.map((o) => (
                      <tr key={o.code}>
                        <th scope="row">
                          {TEAM_CODES.some((t) => t.code === o.code) ? (
                            <ButtonBase onClick={() => onOpenTeam(o.code)} sx={{ fontSize: 14.5, fontWeight: 600, fontFamily: "inherit", color: c.strong, "&:hover": { textDecoration: "underline" } }}>
                              {ownerLabel(o.code)}
                            </ButtonBase>
                          ) : (
                            ownerLabel(o.code)
                          )}
                        </th>
                        {number(o.waitingAck, c.gold)}
                        {number(o.problem, c.red)}
                        {number(o.done)}
                      </tr>
                    ))}
                  </tbody>
                </Box>
              )}
            </Paper>
          </Box>
        )}

        <Box sx={isHr ? column : { display: "contents" }}>
          <Paper component="section" variant="outlined" sx={{ ...card, order: 2 }}>
            {heading("กำหนดเริ่มงาน", starters.length)}
            {starters.length === 0 && empty("ไม่มีพนักงานที่กำลังจะเริ่มงาน")}
            {starters.slice(0, LIST_LIMIT).map((h) => {
              const days = dayDiff(today, h.startDate);
              const waiting = h.status === "pending_confirmation";
              const missing = h.day1Open ?? [];
              const urgent = days <= 7 && (waiting || missing.length > 0);
              const [day, month] = formatThaiDate(h.startDate).split(" ");
              return (
                <ButtonBase
                  key={h.id}
                  onClick={() => onOpenHire(h.id, "tasks")}
                  title={missing.length ? `ยังขาด: ${missing.map((t) => `${t.title} (${ownerLabel(t.team, t.ownerType)})`).join(", ")}` : undefined}
                  sx={personSx}
                >
                  <Box sx={{ width: 48, flexShrink: 0, py: 0.75, borderRadius: "12px", textAlign: "center", bgcolor: c.tile, color: "#FFFFFF" }}>
                    <Typography className="tabular-nums" sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.15 }}>{day}</Typography>
                    <Typography sx={{ fontSize: 11.5, lineHeight: 1.3, color: c.tileText }}>{month}</Typography>
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1.5}>
                      <Typography noWrap sx={{ fontSize: 15, fontWeight: 600 }}>{h.name}</Typography>
                      <Typography sx={{ flexShrink: 0, fontSize: 13, fontWeight: urgent ? 600 : 400, color: urgent ? c.red : "text.secondary" }}>{startsText(days)}</Typography>
                    </Stack>
                    {waiting ? (
                      <Typography sx={{ ...muted, color: c.gold }}>รอยืนยันรับเข้า</Typography>
                    ) : (
                      meter(h.readinessPct ?? 0, `พร้อม ${h.readinessPct ?? 0}%`, "#C89B3C")
                    )}
                  </Box>
                </ButtonBase>
              );
            })}
            {more(starters.length)}
          </Paper>

          <Paper component="section" variant="outlined" sx={{ ...card, order: 4 }}>
            {heading("ช่วงทดลองงาน", probation.length)}
            {probation.length === 0 && empty("ไม่มีพนักงานในช่วงทดลองงาน")}
            {probation.slice(0, LIST_LIMIT).map((h) => {
              const day = Math.max(0, dayDiff(h.startDate, today));
              const total = h.probationEndDate ? dayDiff(h.startDate, h.probationEndDate) : null;
              const status = h.reviewPending
                ? { text: "รอยืนยันผล", color: c.gold }
                : h.pulseAlert || h.lastMood === 1
                ? { text: "ต้องการดูแล", color: c.red }
                : total && h.reviewOpensOn && dayDiff(h.reviewOpensOn, today) >= 0
                ? { text: "ถึงกำหนดประเมิน", color: c.gold }
                : null;
              return (
                <ButtonBase key={h.id} onClick={() => onOpenHire(h.id, h.reviewPending ? "review" : "tasks")} sx={personSx}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1.5}>
                      <Typography noWrap sx={{ fontSize: 15, fontWeight: 600 }}>{h.name}</Typography>
                      {status && <Typography sx={{ flexShrink: 0, fontSize: 13, fontWeight: 600, color: status.color }}>{status.text}</Typography>}
                    </Stack>
                    {total ? meter((day / total) * 100, `${day}/${total} วัน`, "#C89B3C") : <Typography sx={muted}>ไม่มีช่วงทดลองงาน</Typography>}
                  </Box>
                </ButtonBase>
              );
            })}
            {more(probation.length)}
          </Paper>
        </Box>
      </Box>
    </Stack>
  );
}
