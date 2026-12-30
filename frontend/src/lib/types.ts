export interface StaffProfile {
  id: string;
  email: string;
  name: string;
  roles: string[];
  teams: string[];
}

/** งานของแต่ละฝ่าย: รับเรื่องแล้วหรือยัง ทำถึงไหน */
export interface OwnerProgress {
  code: string;
  waitingAck: number;
  working: number;
  problem: number;
  overdue: number;
  done: number;
}

export interface DashboardData {
  /** วันนี้ของระบบ (ตามวันที่จำลองตอน demo) */
  today?: string;
  owners?: OwnerProgress[];
  byStatus: Record<string, number> | null;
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

/** จุดในหน้ารายละเอียดพนักงานที่จะพาไป */
export type HireFocus = "tasks" | "documents" | "review";

export interface NewHireSummary {
  id: string;
  /** รหัสจาก Manpower ใช้เปิดพอร์ทัลของคนนี้ */
  employeeId?: string;
  name: string;
  employmentType: "permanent" | "contract" | "daily" | "intern" | string;
  workMode: "office" | "site" | "hybrid" | string;
  status: string;
  startDate: string;
  dayNo: number | null;
  position: string | null;
  orgUnit: string | null;
  manager: string | null;
  readinessPct: number | null;
  /** งานทั้งแผน 119 วัน (ข้ามงานนับว่าเสร็จ) */
  tasksDone?: number;
  tasksTotal?: number;
  /** งาน "สำคัญวันแรก" ที่ยังไม่เสร็จ */
  day1Open?: Array<{ title: string; ownerType: string; team: string | null }>;
  docsWaiting?: number;
  issues?: number;
  /** หัวหน้าส่งผลประเมินแล้ว รอ HR ยืนยัน */
  reviewPending?: boolean;
  /** วันที่ HR ยืนยันว่าผ่านทดลองงาน */
  passedAt?: string | null;
  docsOk: number;
  docsTotal: number;
  overdueTasks: number;
  lastMood: number | null;
  moodDropFlag: boolean;
  pulseAlert?: boolean;
  lastMoodComment?: string | null;
  isUrgent: boolean;
  dbVersion?: number;
  /** null = ไม่มีทดลองงาน (ฝึกงาน / รายวัน) */
  probationEndDate?: string | null;
  reviewOpensOn?: string | null;
  openIssues?: Array<{ title: string; body: string }>;
  waitingDocs?: string[];
  reviewOutcome?: "pass" | "extend" | "fail" | null;
}

/** online = อัปโหลดอย่างเดียว, copy_then_original = อัปโหลดสำเนาแล้วนำตัวจริงมา, onsite = เซ็นตัวจริงวันเริ่มงาน */
export type DocumentMode = "online" | "copy_then_original" | "onsite";

export interface OnboardingTask {
  id: string;
  code: string;
  title: string;
  status: "pending" | "in_progress" | "blocked" | "done" | "skipped" | string;
  ownerType: string;
  team: string | null;
  assignee: string | null;
  /** อีเมลคนรับผิดชอบ (เฉพาะงานหัวหน้า / Buddy) */
  ownerEmail?: string | null;
  dueDate: string;
  daysOverdue: number;
  blocksDay1: boolean;
  evidenceType: string;
  evidence: Record<string, unknown> | null;
  escalationLevel: number;
  completedAt: string | null;
  completedBy?: string | null;
  /** เหตุผลที่ HR ข้ามงานนี้ */
  skipReason?: string | null;
  completedVia?: "web" | "action_link" | "portal" | "system" | null;
  waitingFor: string[] | null;
  openIssue: string | null;
  /** เหตุผลที่ยังกดทำเสร็จไม่ได้ (null = กดได้) */
  lockReason?: string | null;
  /** เจ้าของงานกดรับทราบเมื่อไร (null = ยังไม่รับทราบ, ไม่มีค่า = ฐานข้อมูลรุ่นเก่า) */
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
  newHireId?: string;
  newHire?: string;
  startDate?: string;
}

export interface ProbationReviewSummary {
  id: string;
  status?: "submitted" | "hr_confirmed" | string;
  outcome: "pass" | "extend" | "fail";
  comment: string | null;
  extendUntil: string | null;
  extensionGoals: string | null;
  failReason: string | null;
  reviewer: string | null;
  submittedAt?: string | null;
  scores: Array<{ code?: string; name: string; score: number }> | null;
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
  position: string | null;
  orgUnit: string | null;
  location: string | null;
  manager: string | null;
  buddy: string | null;
  startDate: string;
  probationEndDate: string | null;
  isUrgent: boolean;
  readiness: {
    pct: number;
    done: number;
    total: number;
  } | null;
  /** กติกาประเมิน: เปิดเมื่อไร และงานที่ต้องเสร็จก่อนให้ผ่าน (id งาน) */
  probation?: { opensOn: string; isOpen: boolean; blockers: string[] } | null;
  /** ผลประเมินที่หัวหน้าส่งแล้ว รอ HR ยืนยัน */
  pendingReview?: ProbationReviewSummary | null;
  /** ผลประเมินล่าสุด (รวมทั้งที่รอยืนยันและที่ HR ยืนยันแล้ว) */
  latestReview?: ProbationReviewSummary | null;
  milestones: Array<{
    code: string;
    name: string;
    dueDate: string;
    reachedAt: string | null;
  }> | null;
  tasks: OnboardingTask[] | null;
  documents: Array<{
    code: string;
    name: string;
    status: string;
    dueDate: string | null;
    rejectReason: string | null;
    fileName?: string | null;
    mode?: DocumentMode;
    /** false = น้องขอเพิ่มเอง เช่น ที่จอดรถ */
    required?: boolean;
    /** เหตุผลที่ HR ยกเว้นเอกสารนี้ */
    waivedReason?: string | null;
    /** เอกสารเฉพาะประเภทพนักงาน HR ยกเว้นให้คนที่ไม่มีได้ */
    waivable?: boolean;
    originalReceivedAt?: string | null;
  }> | null;
  vehiclePlate?: string | null;
  benefits: Array<{
    code: string;
    name: string;
    status: string;
    eligibleDate: string | null;
  }> | null;
  pulses?: PulseResponseItem[] | null;
  statusHistory: Array<{
    from: string | null;
    to: string;
    reason: string | null;
    source: string;
    at: string;
  }> | null;
}

export interface PulseResponseItem {
  id: string;
  checkpointCode: string;
  checkpointName: string;
  moodScore: 1 | 2 | 3 | number;
  comment: string | null;
  respondedAt: string;
  followUpStatus: "none" | "needed" | "contacted" | "resolved" | string;
  followUpNote?: string | null;
  followUpBy?: string | null;
  followUpAt?: string | null;
}

/** รุ่นของ db/03_functions.sql ที่หน้าเว็บนี้ต้องใช้ */
export const DB_VERSION = 21;

/** ความเคลื่อนไหวล่าสุดในพอร์ทัลของน้องใหม่ */
export interface PortalActivity {
  id: string;
  kind: string;
  title: string;
  detail: string | null;
  at: string;
}

export interface PortalHomeData {
  /** ไม่มี = ฐานข้อมูลยังเป็นรุ่นเก่า */
  activity?: PortalActivity[];
  name: string;
  startDate: string;
  daysToStart: number;
  status: string;
  manager: string | null;
  managerContact?: { email: string | null; phone: string | null } | null;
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
    title: string;
    status: string;
    dueDate: string;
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
    code?: string;
    name: string;
    status: string;
    dueDate: string | null;
    rejectReason: string | null;
    fileName?: string | null;
    mode?: DocumentMode;
    /** คำแนะนำสั้นๆ เช่น ขอเอกสารได้จากที่ไหน */
    note?: string | null;
    originalReceivedAt?: string | null;
  }> | null;
  /** ส่งออนไลน์ไม่ได้ ต้องเซ็นตัวจริงวันเริ่มงาน */
  onsiteDocuments?: Array<{ code: string; name: string; done: boolean; dueDate: string }> | null;
  /** ขอที่จอดรถ (ไม่บังคับ) */
  parking?: { status: string; plate: string | null; rejectReason: string | null; ready: boolean } | null;
  benefits: Array<{
    name: string;
    status: string;
    eligibleDate: string | null;
    note: string | null;
  }> | null;
  pulse?: {
    currentCheckpoint: {
      code: string;
      name: string;
      question: string;
    } | null;
    latest: PulseResponseItem | null;
    history: PulseResponseItem[];
  } | null;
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
  /** ส่งถึงฉันหรือทีมฉัน */
  mine?: boolean;
  /** เรื่องนี้ยังไม่เสร็จ */
  open?: boolean;
  newHireId?: string | null;
  newHireName?: string | null;
  area?: HireFocus | null;
  /** เรื่องเดียวกันมีค่าเดียวกัน */
  ref?: string;
}

export interface DemoPersona {
  email: string;
  label: string;
  roleLabel: string;
  shortCode: string;
  accent: string;
  defaultTeam?: string;
  isHr?: boolean;
  isNewHire?: boolean;
  employeeId?: string;
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    email: "hr@demo.local",
    label: "พี่นภา",
    roleLabel: "HR Admin",
    shortCode: "HR",
    accent: "from-[#E6C567] to-[#B8892B]",
    defaultTeam: "HR",
    isHr: true,
  },
  {
    email: "it@demo.local",
    label: "พี่เอ็ม",
    roleLabel: "ทีม IT",
    shortCode: "IT",
    accent: "from-sky-400 to-indigo-500",
    defaultTeam: "IT",
  },
  {
    email: "it.lead@demo.local",
    label: "พี่ก้อง",
    roleLabel: "หัวหน้า IT",
    shortCode: "IL",
    accent: "from-cyan-400 to-blue-600",
    defaultTeam: "IT",
  },
  {
    email: "ga@demo.local",
    label: "พี่จอย",
    roleLabel: "ธุรการ (GA)",
    shortCode: "GA",
    accent: "from-orange-400 to-rose-500",
    defaultTeam: "GA",
  },
  {
    email: "manager.it@demo.local",
    label: "พี่ธนา",
    roleLabel: "หัวหน้าพัฒนาระบบ",
    shortCode: "MG",
    accent: "from-violet-400 to-purple-600",
  },
  {
    email: "manager.site@demo.local",
    label: "พี่วิชัย",
    roleLabel: "หัวหน้าไซต์",
    shortCode: "MS",
    accent: "from-violet-400 to-purple-600",
  },
  {
    email: "manager.mkt@demo.local",
    label: "พี่ศิริ",
    roleLabel: "หัวหน้าการตลาด",
    shortCode: "MK",
    accent: "from-violet-400 to-purple-600",
  },
  {
    email: "buddy@demo.local",
    label: "พี่ต้น",
    roleLabel: "Buddy",
    shortCode: "BD",
    accent: "from-amber-400 to-orange-500",
  },
  {
    email: "payroll@demo.local",
    label: "พี่แพร",
    roleLabel: "Payroll",
    shortCode: "PR",
    accent: "from-pink-400 to-fuchsia-600",
    defaultTeam: "PAYROLL",
  },
  {
    email: "training@demo.local",
    label: "พี่มิ้นท์",
    roleLabel: "ฝึกอบรม",
    shortCode: "TR",
    accent: "from-teal-400 to-cyan-600",
    defaultTeam: "TRAINING",
  },
  {
    email: "safety@demo.local",
    label: "พี่บอย",
    roleLabel: "จป. (Safety)",
    shortCode: "SF",
    accent: "from-lime-400 to-emerald-600",
    defaultTeam: "SAFETY",
  },
];

export const NEW_HIRE_PERSONAS: DemoPersona[] = [
  {
    email: "newhire:EMP-DEMO-0001",
    label: "กิต ตัวอย่าง",
    roleLabel: "พนักงานใหม่ · ประจำ / ออฟฟิศ",
    shortCode: "กิ",
    accent: "from-amber-400 to-amber-900",
    isNewHire: true,
    employeeId: "EMP-DEMO-0001",
  },
  {
    email: "newhire:EMP-DEMO-0002",
    label: "บีม หน้างาน",
    roleLabel: "พนักงานใหม่ · สัญญาจ้าง / ไซต์งาน",
    shortCode: "บี",
    accent: "from-sky-400 to-amber-900",
    isNewHire: true,
    employeeId: "EMP-DEMO-0002",
  },
  {
    email: "newhire:EMP-DEMO-0003",
    label: "ฟ้า ฝึกงาน",
    roleLabel: "นักศึกษาฝึกงาน · ออฟฟิศ",
    shortCode: "ฟ้",
    accent: "from-yellow-400 to-amber-700",
    isNewHire: true,
    employeeId: "EMP-DEMO-0003",
  },
];

export function buildNewHirePersonas(hires?: NewHireSummary[]): DemoPersona[] {
  const live = (hires ?? []).filter(
    (h) =>
      h.employeeId &&
      [
        "pending_confirmation",
        "preboarding",
        "onboarding",
        "probation_extended",
        "passed",
      ].includes(h.status)
  );
  if (live.length === 0) return NEW_HIRE_PERSONAS;
  return live.map((h) => ({
    email: `newhire:${h.employeeId}`,
    label: h.name,
    roleLabel: `${
      h.employmentType === "intern" ? "นักศึกษาฝึกงาน" : "พนักงานใหม่"
    } · ${EMPLOYMENT_LABELS[h.employmentType] ?? h.employmentType} / ${
      WORKMODE_LABELS[h.workMode] ?? h.workMode
    }`,
    shortCode: h.name.trim().slice(0, 2) || "NH",
    accent: "from-amber-400 to-amber-900",
    isNewHire: true,
    employeeId: h.employeeId!,
  }));
}

export const TEAM_CODES = [
  { code: "IT", label: "IT", desc: "บัญชี · อุปกรณ์" },
  { code: "GA", label: "ธุรการ", desc: "บัตร · ที่นั่ง · PPE" },
  { code: "HR", label: "HR", desc: "สัญญา · ปฐมนิเทศ" },
  { code: "PAYROLL", label: "Payroll", desc: "เงินเดือน · ประกันสังคม" },
  { code: "TRAINING", label: "ฝึกอบรม", desc: "คอร์สบังคับ" },
  { code: "SAFETY", label: "จป.", desc: "ความปลอดภัยหน้างาน" },
] as const;

export const STATUS_LABELS: Record<string, string> = {
  pending_confirmation: "รอยืนยัน",
  preboarding: "เตรียมเริ่มงาน",
  onboarding: "กำลังทดลองงาน",
  probation_extended: "ขยายเวลาโปร",
  passed: "ผ่านทดลองงาน",
  not_passed: "ไม่ผ่านโปร",
  withdrawn: "ถอนตัว",
  rejected: "ปฏิเสธ",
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
  under_review: "รอ HR ตรวจ",
  verified: "ตรวจผ่านแล้ว",
  approved: "ตรวจผ่านแล้ว",
  rejected: "ต้องส่งใหม่",
  waived: "ยกเว้น",
};

export const BENEFIT_STATUS_LABELS: Record<string, string> = {
  pending: "รอถึงกำหนด",
  eligible: "ใช้สิทธิ์ได้แล้ว",
  enrolled: "ลงทะเบียนแล้ว",
  not_eligible: "ไม่เข้าเงื่อนไข",
};
