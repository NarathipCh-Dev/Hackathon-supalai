export interface StaffProfile {
  id: string;
  email: string;
  name: string;
  roles: string[];
  teams: string[];
}

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  orgUnitId: string | null;
  orgUnit: string | null;
  roles: string[];
  teams: string[];
}

export interface ClockInfo {
  today: string;
  realToday: string;
  isSimulated: boolean;
  jobResult?: Record<string, unknown>;
}

export interface DashboardData {
  today: string;
  isSimulatedClock: boolean;
  totalHires: number;
  byStatus: Record<string, number> | null;
  pendingConfirmation: number;
  pendingDocuments: number;
  pendingProbationReviews: number;
  openTasks: number;
  doneTasks: number;
  overdueTasks: number;
  avgReadiness: number;
  startingIn14Days: Array<{
    id: string;
    name: string;
    startDate: string;
    readinessPct: number;
  }>;
  notReadyForDay1: number;
  overdueByTeam: Record<string, number>;
  moodAlerts: number;
  probationDueIn14Days: number;
  integrationFailures: number;
}

export interface NewHireSummary {
  id: string;
  employeeId?: string;
  name: string;
  employmentType: "permanent" | "contract" | "daily" | "intern" | string;
  workMode: "office" | "site" | "hybrid" | string;
  status: string;
  startDate: string;
  probationEndDate?: string | null;
  dayNo: number | null;
  position: string | null;
  orgUnit: string | null;
  managerId?: string | null;
  manager: string | null;
  buddyId?: string | null;
  buddy?: string | null;
  readinessPct: number | null;
  docsOk: number;
  docsTotal: number;
  pendingDocs?: number;
  pendingReviewId?: string | null;
  overdueTasks: number;
  lastMood: number | null;
  moodDropFlag: boolean;
  isUrgent: boolean;
}

export interface OnboardingTask {
  id: string;
  code: string;
  title: string;
  status: "pending" | "in_progress" | "blocked" | "done" | "skipped" | string;
  ownerType: string;
  team: string | null;
  assigneeUserId?: string | null;
  assignee: string | null;
  dueDate: string;
  daysOverdue: number;
  blocksDay1: boolean;
  evidenceType: string;
  evidence: Record<string, unknown> | null;
  skipReason?: string | null;
  completedVia?: string | null;
  escalationLevel: number;
  completedAt: string | null;
  waitingFor: string[] | null;
  openIssue: string | null;
  newHireId?: string;
  newHire?: string;
  startDate?: string;
}

export interface DocumentLatestFile {
  fileName: string;
  mimeType?: string;
  ocrStatus?: string;
  ocrResult?: {
    confidence?: number;
    fields?: Array<{ label: string; value: string; masked?: boolean }>;
  } | null;
  uploadedAt?: string;
  versionNo?: number;
}

export interface NewHireDocumentItem {
  id?: string;
  code: string;
  name: string;
  status: string;
  dueDate: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  rejectReason: string | null;
  waivedReason?: string | null;
  latestFile?: DocumentLatestFile | null;
}

export interface ProbationReviewItem {
  id: string;
  roundNo: number;
  reviewer: string | null;
  dueDate: string;
  status: "draft" | "submitted" | "hr_confirmed" | "returned" | "cancelled" | string;
  outcome: "pass" | "extend" | "fail" | string;
  extendUntil: string | null;
  extensionGoals: string | null;
  failReason: string | null;
  managerComment: string | null;
  submittedAt: string | null;
  hrReviewer: string | null;
  hrDecidedAt: string | null;
  hrNote: string | null;
  scores: Array<{ code: string; name: string; score: number }>;
}

export interface OutboxEventItem {
  id: number;
  eventType: string;
  status: string;
  payload: Record<string, unknown> | null;
  createdAt: string;
  sentAt: string | null;
}

export interface NewHireDetail {
  id: string;
  employeeId: string;
  manpowerRequestNo: string | null;
  name: string;
  firstNameTh: string;
  lastNameTh: string;
  nickname: string | null;
  nationalIdMasked: string | null;
  personalEmail: string | null;
  companyEmail: string | null;
  phone: string | null;
  employmentType: string;
  workMode: string;
  status: string;
  statusReason?: string | null;
  position: string | null;
  orgUnit: string | null;
  location: string | null;
  managerId?: string | null;
  manager: string | null;
  buddyId?: string | null;
  buddy: string | null;
  startDate: string;
  probationEndDate: string | null;
  isUrgent: boolean;
  readiness: {
    pct: number;
    done: number;
    total: number;
  } | null;
  milestones: Array<{
    code: string;
    name: string;
    dueDate: string;
    reachedAt: string | null;
  }> | null;
  tasks: OnboardingTask[] | null;
  documents: NewHireDocumentItem[] | null;
  benefits: Array<{
    code: string;
    name: string;
    status: string;
    eligibleDate: string | null;
  }> | null;
  probationReviews?: ProbationReviewItem[] | null;
  outboxEvents?: OutboxEventItem[] | null;
  statusHistory: Array<{
    from: string | null;
    to: string;
    reason: string | null;
    source: string;
    at: string;
  }> | null;
}

export interface PortalHireSummary {
  employeeId: string;
  name: string;
  nickname: string;
  employmentType: string;
  workMode: string;
  status: string;
  startDate: string;
  position: string | null;
  orgUnit: string | null;
}

export interface PortalHomeData {
  employeeId?: string;
  today?: string;
  isSimulatedClock?: boolean;
  name: string;
  startDate: string;
  daysToStart: number;
  status: string;
  manager: string | null;
  buddy: string | null;
  day1: {
    arrivalTime: string | null;
    meetingPoint: string | null;
    dressCode: string | null;
    parking: string | null;
    bring: string[] | string | null;
  } | null;
  myTasks: Array<{
    id: string;
    code?: string;
    title: string;
    status: string;
    dueDate: string;
    completedAt?: string | null;
    waitingFor?: string[] | null;
  }> | null;
  timeline: Array<{
    code: string;
    name: string;
    dueDate: string;
    done: boolean;
  }> | null;
  preparedForYou: Array<{
    title: string;
    done: boolean;
  }> | null;
  documents: Array<{
    code: string;
    name: string;
    status: string;
    dueDate: string | null;
    submittedAt?: string | null;
    rejectReason: string | null;
    latestFile?: DocumentLatestFile | null;
  }> | null;
  benefits: Array<{
    name: string;
    status: string;
    eligibleDate: string | null;
    note: string | null;
  }> | null;
}

export interface NotificationItem {
  id: string;
  template: string;
  channel: string;
  status: string;
  to?: string | null;
  toUser?: string | null;
  toTeam?: string | null;
  payload: Record<string, unknown> | null;
  createdAt: string;
  sentAt: string | null;
}

export type PersonaRoleType = "HR" | "MANAGER" | "BUDDY" | "SUPPORT";

export interface DemoPersona {
  email: string;
  label: string;
  roleLabel: string;
  shortCode: string;
  roleType: PersonaRoleType;
  defaultTeam?: string;
  isHr?: boolean;
}

// ครบทุกบัญชีใน db/04_demo_data.sql (11 บัญชี)
export const DEMO_PERSONAS: DemoPersona[] = [
  {
    email: "hr@demo.local",
    label: "พี่นภา",
    roleLabel: "HR Admin",
    shortCode: "HR",
    roleType: "HR",
    defaultTeam: "HR",
    isHr: true,
  },
  {
    email: "manager.it@demo.local",
    label: "พี่ธนา",
    roleLabel: "หัวหน้าพัฒนาระบบ",
    shortCode: "MI",
    roleType: "MANAGER",
  },
  {
    email: "manager.site@demo.local",
    label: "พี่วิชัย",
    roleLabel: "หัวหน้าไซต์",
    shortCode: "MS",
    roleType: "MANAGER",
  },
  {
    email: "manager.mkt@demo.local",
    label: "พี่ศิริ",
    roleLabel: "หัวหน้าการตลาด",
    shortCode: "MM",
    roleType: "MANAGER",
  },
  {
    email: "buddy@demo.local",
    label: "พี่ต้น",
    roleLabel: "Buddy พี่เลี้ยง",
    shortCode: "BD",
    roleType: "BUDDY",
  },
  {
    email: "it@demo.local",
    label: "พี่เอ็ม",
    roleLabel: "ทีม IT",
    shortCode: "IT",
    roleType: "SUPPORT",
    defaultTeam: "IT",
  },
  {
    email: "it.lead@demo.local",
    label: "พี่ก้อง",
    roleLabel: "หัวหน้า IT",
    shortCode: "IL",
    roleType: "SUPPORT",
    defaultTeam: "IT",
  },
  {
    email: "ga@demo.local",
    label: "พี่จอย",
    roleLabel: "ธุรการ (GA)",
    shortCode: "GA",
    roleType: "SUPPORT",
    defaultTeam: "GA",
  },
  {
    email: "payroll@demo.local",
    label: "พี่แพร",
    roleLabel: "Payroll",
    shortCode: "PR",
    roleType: "SUPPORT",
    defaultTeam: "PAYROLL",
  },
  {
    email: "training@demo.local",
    label: "พี่มิ้นท์",
    roleLabel: "ฝึกอบรม (Training)",
    shortCode: "TR",
    roleType: "SUPPORT",
    defaultTeam: "TRAINING",
  },
  {
    email: "safety@demo.local",
    label: "พี่บอย",
    roleLabel: "จป. (Safety)",
    shortCode: "SF",
    roleType: "SUPPORT",
    defaultTeam: "SAFETY",
  },
];

export const TEAM_CODES = [
  { code: "IT", label: "IT", desc: "บัญชี · อุปกรณ์" },
  { code: "GA", label: "ธุรการ", desc: "บัตร · ที่นั่ง · PPE" },
  { code: "HR", label: "HR", desc: "สัญญา · ปฐมนิเทศ" },
  { code: "PAYROLL", label: "Payroll", desc: "เงินเดือน · ประกันสังคม" },
  { code: "TRAINING", label: "ฝึกอบรม", desc: "คอร์สบังคับ" },
  { code: "SAFETY", label: "จป.", desc: "ความปลอดภัยหน้างาน" },
] as const;

export const REVIEW_CRITERIA_META = [
  { code: "GOALS", label: "ทำงานได้ตามเป้าหมาย", hint: "ตามที่ตกลงตอนเริ่มงาน" },
  { code: "LEARNING", label: "เรียนรู้ระบบงานได้", hint: "ระบบ เครื่องมือ ขั้นตอนทีม" },
  { code: "TEAMWORK", label: "ทำงานร่วมกับทีม", hint: "การสื่อสาร การช่วยเหลือ" },
  { code: "DISCIPLINE", label: "วินัยและการมาทำงาน", hint: "การลา/มาสาย" },
] as const;

export const OWNER_TYPE_LABELS: Record<string, string> = {
  team: "ทีมสนับสนุน",
  manager: "หัวหน้างาน",
  buddy: "Buddy",
  new_hire: "พนักงานใหม่",
  hr: "HR",
  system: "ระบบ",
};

export const STATUS_LABELS: Record<string, string> = {
  pending_confirmation: "รอยืนยัน",
  preboarding: "เตรียมเริ่มงาน",
  onboarding: "กำลังทดลองงาน",
  probation_extended: "ขยายเวลาโปร",
  passed: "ผ่านทดลองงาน",
  completed: "จบแผน/ฝึกงาน",
  not_passed: "ไม่ผ่านโปร",
  withdrawn: "ถอนตัว",
  rejected: "ปฏิเสธ",
  resigned: "ลาออก",
  cancelled: "ยกเลิก",
};

export const EMPLOYMENT_LABELS: Record<string, string> = {
  permanent: "ประจำ",
  contract: "สัญญาจ้าง",
  daily: "รายวัน",
  intern: "ฝึกงาน",
};

export const WORKMODE_LABELS: Record<string, string> = {
  office: "ออฟฟิศ",
  site: "ไซต์งาน",
  hybrid: "ไฮบริด",
};

export const DOC_STATUS_LABELS: Record<string, string> = {
  not_submitted: "ยังไม่ส่ง",
  submitted: "รอ HR ตรวจ",
  under_review: "กำลังตรวจ",
  verified: "ตรวจผ่านแล้ว",
  approved: "อนุมัติแล้ว",
  rejected: "ตีกลับ (ส่งใหม่)",
  waived: "ยกเว้น",
};

export const BENEFIT_STATUS_LABELS: Record<string, string> = {
  pending: "รอถึงกำหนด",
  eligible: "ใช้สิทธิ์ได้แล้ว",
  enrolled: "ลงทะเบียนแล้ว",
  not_eligible: "ไม่เข้าเงื่อนไข",
};

export const OUTCOME_LABELS: Record<string, string> = {
  pass: "ผ่านทดลองงาน",
  extend: "ขยายทดลองงาน",
  fail: "ไม่ผ่านทดลองงาน",
};
