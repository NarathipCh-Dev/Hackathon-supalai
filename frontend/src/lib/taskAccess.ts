import {
  TEAM_CODES,
  type DemoPersona,
  type NewHireDetail,
  type NewHireSummary,
  type OnboardingTask,
} from "./types";

export const isOpenTask = (t: OnboardingTask) =>
  ["pending", "in_progress", "blocked"].includes(t.status);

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

/** ป้ายบอกว่างานเป็นของใคร เช่น "IT", "หัวหน้า · พี่วิชัย (หัวหน้าไซต์)" */
export function taskOwnerLabel(t: OnboardingTask): string {
  if (t.ownerType === "team")
    return TEAM_CODES.find((tc) => tc.code === t.team)?.label ?? t.team ?? "ทีมสนับสนุน";
  if (t.ownerType === "manager") return t.assignee ? `หัวหน้า · ${t.assignee}` : "หัวหน้า";
  if (t.ownerType === "buddy") return t.assignee ? `Buddy · ${t.assignee}` : "Buddy";
  if (t.ownerType === "new_hire") return "น้องใหม่ · HR ตรวจรับ";
  return "HR";
}

/** API รายชื่อพนักงานใหม่เปิดให้ HR เท่านั้น ฝ่ายอื่นจึงสรุปจากรายละเอียดของคนที่ตัวเองมีงาน */
export function summaryFromDetail(d: NewHireDetail): NewHireSummary {
  const docs = d.documents ?? [];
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
    ...countTasks(d.tasks),
    docsOk: docs.filter((x) => ["verified", "approved", "waived"].includes(x.status)).length,
    docsTotal: docs.length,
    overdueTasks: (d.tasks ?? []).filter((t) => t.daysOverdue > 0).length,
    lastMood: null,
    moodDropFlag: false,
    isUrgent: d.isUrgent,
  };
}
