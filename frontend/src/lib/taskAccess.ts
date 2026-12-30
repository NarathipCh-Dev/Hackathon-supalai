import {
  TEAM_CODES,
  type DemoPersona,
  type NewHireDetail,
  type NewHireSummary,
  type NotificationItem,
  type OnboardingTask,
} from "./types";

export type StaffTab =
  | "overview"
  | "new-hires"
  | "tasks"
  | "notifications"
  | "portal";

export const isManagerPersona = (p: DemoPersona) =>
  !p.isHr && !p.isNewHire && p.email.startsWith("manager.");

export const isSupportPersona = (p: DemoPersona) =>
  !p.isHr && !p.isNewHire && Boolean(p.defaultTeam);

export const isBuddyPersona = (p: DemoPersona) =>
  !p.isHr && !p.isNewHire && p.email.startsWith("buddy@");

/** เมนูที่แต่ละโรลมีสิทธิ์เข้าถึงได้จริง (RBAC) */
export function getAllowedTabs(p: DemoPersona): StaffTab[] {
  if (p.isNewHire) return ["portal"];
  if (p.isHr) return ["overview", "new-hires", "tasks", "notifications"];
  if (isManagerPersona(p)) return ["tasks", "new-hires", "notifications"];
  // ฝ่ายสนับสนุน (IT, GA, Payroll, ฝึกอบรม, จป.) และ Buddy เห็นเฉพาะงานของตัวเอง + แจ้งเตือน
  return ["tasks", "notifications"];
}

export function getDefaultTab(p: DemoPersona): StaffTab {
  if (p.isNewHire) return "portal";
  if (p.isHr) return "overview";
  return "tasks";
}

/** คำอธิบายสิทธิ์ของโรลปัจจุบันสำหรับแสดงบนหน้าจอ */
export function getRoleScopeLabel(p: DemoPersona): string {
  if (p.isNewHire) return "สิทธิ์พนักงานใหม่ · พอร์ทัลส่วนตัว เอกสาร ปฏิทิน และสวัสดิการ";
  if (p.isHr) return "สิทธิ์ HR Admin · ดูภาพรวม พนักงานทุกคน งานทุกฝ่าย และแจ้งเตือน";
  if (isManagerPersona(p))
    return "สิทธิ์หัวหน้างาน · ดูงานของฉัน พนักงานในความดูแล และประเมินทดลองงาน";
  if (isBuddyPersona(p))
    return "สิทธิ์พี่เลี้ยง (Buddy) · ดูและเช็กงานดูแลน้องใหม่เฉพาะของตัวเอง + แจ้งเตือน";
  const teamName =
    TEAM_CODES.find((t) => t.code === p.defaultTeam)?.label ?? p.roleLabel;
  return `สิทธิ์ฝ่าย${teamName} · ดูและติ๊กปิดงานเฉพาะฝ่ายตัวเอง + แจ้งเตือน`;
}

export const isOpenTask = (t: OnboardingTask) =>
  ["pending", "in_progress", "blocked"].includes(t.status);

/** เจ้าของงานยังไม่กดรับทราบ (งานของน้องใหม่ไม่ต้องรับทราบ, undefined = ฐานข้อมูลรุ่นเก่า) */
export const needsAck = (t: OnboardingTask) =>
  isOpenTask(t) && t.ownerType !== "new_hire" && t.acknowledgedAt === null;

/**
 * บัญชีนี้ปิดงานนี้ได้ไหม — ใช้ซ่อน/แสดงปุ่มเท่านั้น
 * การบังคับจริงอยู่ที่ onboarding.can_complete_task ใน db/03_functions.sql (ต้องแก้ให้ตรงกัน)
 */
export function canCompleteTask(t: OnboardingTask, persona: DemoPersona): boolean {
  if (t.ownerType === "team") return Boolean(t.team) && t.team === persona.defaultTeam;
  if (t.ownerType === "manager" || t.ownerType === "buddy") {
    // ฐานข้อมูลยังเป็นฟังก์ชันรุ่นเก่า ไม่รู้ว่าเป็นงานของใคร: ไม่ให้ใครกด ดีกว่าให้ผิดคน
    if (t.ownerEmail === undefined) return false;
    if (t.ownerEmail) return t.ownerEmail === persona.email;
  }
  return Boolean(persona.isHr);
}

/** สร้างลิงก์ทำเสร็จได้: HR (ส่งให้ผู้รับผิดชอบ) หรือฝ่ายสนับสนุนที่เป็นเจ้าของงาน */
export function canCreateLink(t: OnboardingTask, persona: DemoPersona): boolean {
  if (t.lockReason) return false;
  return Boolean(persona.isHr) || (t.ownerType === "team" && canCompleteTask(t, persona));
}

/** งานประเมินทดลองงาน: ปิดด้วยการส่งแบบประเมิน ไม่ใช่ปุ่มทำเสร็จ */
export const isReviewTask = (t: OnboardingTask) =>
  Boolean(t.code?.startsWith("MGR_PROBATION_REVIEW"));

const PLAN_STATUSES = ["preboarding", "onboarding", "probation_extended", "passed"];

/** ความพร้อมวันแรก: null = ยังไม่มีแผน (ฐานข้อมูลนับเป็น 100 เพราะไม่มีงานให้ค้าง) */
export function withRealReadiness(h: NewHireSummary): NewHireSummary {
  return PLAN_STATUSES.includes(h.status) ? h : { ...h, readinessPct: null };
}

export const readinessText = (h: NewHireSummary) =>
  h.readinessPct === null ? "ยังไม่มีแผน" : `${h.readinessPct}%`;

/** นับงานทั้งแผน 119 วัน (คนละตัวกับความพร้อมวันแรกที่นับเฉพาะงาน "สำคัญวันแรก") */
export function countTasks(tasks: OnboardingTask[] | null) {
  const list = (tasks ?? []).filter((t) => t.status !== "cancelled");
  return { tasksDone: list.filter((t) => !isOpenTask(t)).length, tasksTotal: list.length };
}

/** ตัวเลขประกอบการ์ดพนักงาน คำนวณจากรายละเอียดรายคน */
export function hireExtras(d: NewHireDetail) {
  const open = (d.tasks ?? []).filter(isOpenTask);
  return {
    probationEndDate: d.probationEndDate,
    reviewOpensOn: d.probation?.opensOn ?? null,
    ...countTasks(d.tasks),
    day1Open: open
      .filter((t) => t.blocksDay1)
      .map((t) => ({ title: t.title, ownerType: t.ownerType, team: t.team })),
    docsWaiting: (d.documents ?? []).filter((x) =>
      ["submitted", "under_review"].includes(x.status)
    ).length,
    reviewPending: Boolean(d.pendingReview),
    passedAt:
      d.status === "passed"
        ? d.statusHistory?.filter((s) => s.to === "passed").at(-1)?.at ?? null
        : null,
    issues: open.filter((t) => t.status === "blocked").length,
    pulseAlert: Boolean(d.pulses?.some((p) => p.followUpStatus === "needed")),
    lastMood: d.pulses?.[0]?.moodScore ?? null,
    lastMoodComment: d.pulses?.[0]?.comment ?? null,
  };
}

/** เช่น "IT 2 · ธุรการ 2 · หัวหน้า 1" */
export function day1OwnersText(day1Open: NonNullable<NewHireSummary["day1Open"]>): string {
  const counts = new Map<string, number>();
  for (const t of day1Open) {
    const owner =
      t.ownerType === "team"
        ? TEAM_CODES.find((tc) => tc.code === t.team)?.label ?? t.team ?? "ทีมสนับสนุน"
        : t.ownerType === "manager"
        ? "หัวหน้า"
        : t.ownerType === "buddy"
        ? "Buddy"
        : "HR";
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
  }
  return [...counts].map(([owner, n]) => `${owner} ${n}`).join(" · ");
}

/** พนักงานที่รอ HR ทำอะไรสักอย่าง: ยืนยันรับเข้า ยืนยันผลประเมิน ตรวจเอกสาร หรือมีธงความรู้สึก */
export const needsHr = (h: NewHireSummary) =>
  h.status === "pending_confirmation" ||
  Boolean(h.reviewPending || h.docsWaiting || h.pulseAlert || h.moodDropFlag);

/**
 * ฐานข้อมูลที่ยังไม่อัปเดตจะไม่มีแจ้งเตือนผลประเมิน: เติมจากรายชื่อพนักงานแทน
 * ถ้ามีแจ้งเตือนจริงอยู่แล้วจะไม่เติมซ้ำ
 */
export function withReviewNotices(
  list: NotificationItem[],
  hires: NewHireSummary[]
): NotificationItem[] {
  const have = new Set(
    list.filter((n) => n.template === "REVIEW_SUBMITTED" && n.open).map((n) => n.newHireId)
  );
  const extra = hires
    .filter((h) => h.reviewPending && !have.has(h.id))
    .map((h): NotificationItem => ({
      id: `review-${h.id}`,
      template: "REVIEW_SUBMITTED",
      channel: "portal",
      status: "queued",
      toTeam: "HR",
      payload: { newHire: h.name, reviewer: h.manager },
      createdAt: "",
      sentAt: null,
      mine: true,
      open: true,
      newHireId: h.id,
      newHireName: h.name,
      area: "review",
      ref: `review-${h.id}`,
    }));
  return [...extra, ...list];
}

/** รวมแจ้งเตือนมอบหมาย/ใกล้ครบกำหนดของพนักงานคนเดียวกันในฝ่ายเดียวกันให้เหลือ 1 รายการ */
export function notificationGroupKey(n: NotificationItem): string {
  if (
    (n.template === "TASK_ASSIGNED" || n.template === "TASK_DUE_SOON") &&
    (n.newHireId || n.newHireName)
  ) {
    return `grp:${n.template}:${n.newHireId ?? n.newHireName}:${n.toTeam ?? n.toUser ?? ""}`;
  }
  return n.ref ?? n.id;
}

/** เรื่องที่ฉันต้องทำ: ส่งถึงฉันและยังไม่เสร็จ (เรื่องเดียวเตือนหลายครั้งนับครั้งเดียว) */
export function countTodo(list: NotificationItem[]): number {
  return new Set(list.filter((n) => n.mine && n.open).map(notificationGroupKey)).size;
}

/** ชื่อปุ่มลิงก์: งานของคนอื่นบอกเลยว่าส่งให้ใคร */
export function linkButtonLabel(t: OnboardingTask, persona: DemoPersona): string {
  if (canCompleteTask(t, persona)) return "ลิงก์ทำเสร็จ";
  const owner =
    t.ownerType === "team"
      ? TEAM_CODES.find((tc) => tc.code === t.team)?.label ?? "ทีม"
      : t.ownerType === "buddy"
      ? "Buddy"
      : "หัวหน้า";
  return `ส่งลิงก์ให้ ${owner}`;
}

/** ป้ายบอกว่างานเป็นของใคร เช่น "IT", "หัวหน้า · พี่วิชัย (หัวหน้าไซต์)" */
export function taskOwnerLabel(t: OnboardingTask): string {
  if (t.ownerType === "team")
    return TEAM_CODES.find((tc) => tc.code === t.team)?.label ?? t.team ?? "ทีมสนับสนุน";
  if (t.ownerType === "manager") return t.assignee ? `หัวหน้า · ${t.assignee}` : "หัวหน้า";
  if (t.ownerType === "buddy") return t.assignee ? `Buddy · ${t.assignee}` : "Buddy";
  if (t.ownerType === "new_hire") return "น้องใหม่ · HR ตรวจรับ";
  return "HR";
}

/** คนที่ต้องแก้ปัญหาของงานนี้ เช่น "ฝ่าย IT" */
export function issueOwnerName(t: Pick<OnboardingTask, "ownerType" | "team">): string {
  if (t.ownerType === "team") return `ฝ่าย ${TEAM_CODES.find((tc) => tc.code === t.team)?.label ?? t.team ?? "สนับสนุน"}`;
  return t.ownerType === "new_hire" ? "ฝ่าย HR" : "หัวหน้างาน";
}

/** API รายชื่อพนักงานใหม่เปิดให้ HR เท่านั้น ฝ่ายอื่นจึงสรุปจากรายละเอียดของคนที่ตัวเองมีงาน */
export function summaryFromDetail(d: NewHireDetail): NewHireSummary {
  // ให้ตรงกับ v_new_hire_overview: ไม่นับที่เซ็นวันเริ่มงานและที่ขอเพิ่มเอง
  const docs = (d.documents ?? []).filter((x) => x.mode !== "onsite" && x.required !== false);
  return {
    id: d.id,
    employeeId: d.employeeId,
    name: d.name,
    employmentType: d.employmentType,
    workMode: d.workMode,
    status: d.status,
    startDate: d.startDate,
    dayNo: null,
    position: d.position,
    orgUnit: d.orgUnit,
    manager: d.manager,
    readinessPct: d.readiness?.pct ?? null,
    ...hireExtras(d),
    docsOk: docs.filter((x) => ["verified", "approved", "waived"].includes(x.status)).length,
    docsTotal: docs.length,
    overdueTasks: (d.tasks ?? []).filter((t) => t.daysOverdue > 0).length,
    lastMood: null,
    moodDropFlag: false,
    isUrgent: d.isUrgent,
  };
}
