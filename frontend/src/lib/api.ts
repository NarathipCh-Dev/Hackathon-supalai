import type {
  DashboardData,
  NewHireDetail,
  NewHireSummary,
  NotificationItem,
  OnboardingTask,
  PortalHomeData,
  StaffProfile,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://localhost:8080/api/v1";

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    demoUser?: string;
    demoNewHire?: string;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.demoUser) headers["X-Demo-User"] = options.demoUser;
  if (options.demoNewHire) headers["X-Demo-NewHire"] = options.demoNewHire;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: `ระบบตอบกลับไม่ถูกต้อง (HTTP ${res.status})` };
    }
  }

  if (!res.ok) {
    throw new ApiClientError(
      (typeof data?.error === "string" && data.error) ||
        `เกิดข้อผิดพลาด (HTTP ${res.status})`,
      res.status,
      typeof data?.code === "string" ? data.code : undefined
    );
  }

  return data as T;
}

export const api = {
  getMe: (demoUser: string) => request<StaffProfile>("/me", { demoUser }),

  getDashboard: (demoUser: string) =>
    request<DashboardData>("/dashboard", { demoUser }),

  getNewHires: (demoUser: string, status?: string) =>
    request<NewHireSummary[]>(
      status ? `/new-hires?status=${encodeURIComponent(status)}` : "/new-hires",
      { demoUser }
    ),

  getNewHireDetail: (demoUser: string, id: string) =>
    request<NewHireDetail>(`/new-hires/${id}`, { demoUser }),

  confirmNewHire: (
    demoUser: string,
    id: string,
    body: { startDate?: string; managerId?: string; buddyId?: string } = {}
  ) =>
    request<{ status: string; tasks: number; isUrgent: boolean }>(
      `/new-hires/${id}/confirm`,
      { method: "POST", demoUser, body }
    ),

  changeStartDate: (
    demoUser: string,
    id: string,
    startDate: string,
    reason?: string
  ) =>
    request<{ tasksShifted: number }>(`/new-hires/${id}/start-date`, {
      method: "POST",
      demoUser,
      body: { startDate, reason },
    }),

  withdrawNewHire: (demoUser: string, id: string, reason: string) =>
    request<void>(`/new-hires/${id}/withdraw`, {
      method: "POST",
      demoUser,
      body: { reason },
    }),

  revealNationalId: (demoUser: string, id: string) =>
    request<{ nationalId: string }>(`/new-hires/${id}/national-id/reveal`, {
      method: "POST",
      demoUser,
    }),

  /** เปิดไฟล์เอกสาร (เฉพาะ HR, ระบบบันทึก audit) คืน blob URL กับชนิดไฟล์ */
  openDocument: async (demoUser: string, hireId: string, code: string) => {
    const res = await fetch(
      `${API_BASE}/new-hires/${hireId}/documents/${encodeURIComponent(code)}/file`,
      { headers: { "X-Demo-User": demoUser }, cache: "no-store" }
    );
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new ApiClientError(data?.error || "เปิดไฟล์ไม่สำเร็จ", res.status, data?.code);
    }
    const blob = await res.blob();
    return { url: URL.createObjectURL(blob), type: blob.type };
  },

  reviewDocument: (
    demoUser: string,
    hireId: string,
    code: string,
    approve: boolean,
    reason?: string
  ) =>
    request<{ status: string; remaining: number; taskClosed: boolean }>(
      `/new-hires/${hireId}/documents/${encodeURIComponent(code)}/review`,
      { method: "POST", demoUser, body: { approve, reason } }
    ),

  submitProbationReview: (
    demoUser: string,
    id: string,
    body: {
      outcome: "pass" | "extend" | "fail";
      scores: Record<string, number>;
      comment?: string;
      extendUntil?: string;
      extensionGoals?: string;
      failReason?: string;
    }
  ) =>
    request<{ reviewId: string }>(`/new-hires/${id}/probation-reviews`, {
      method: "POST",
      demoUser,
      body,
    }),

  confirmProbationReview: (demoUser: string, reviewId: string, note?: string) =>
    request<{ newHireId: string; outcome: string; outboxEvent: string }>(
      `/probation-reviews/${reviewId}/confirm`,
      { method: "POST", demoUser, body: { note } }
    ),

  getMyTasks: (demoUser: string) =>
    request<OnboardingTask[]>("/me/tasks", { demoUser }),

  getTeamTasks: (demoUser: string, teamCode: string, includeDone = true) =>
    request<OnboardingTask[]>(
      `/teams/${encodeURIComponent(teamCode)}/tasks?includeDone=${includeDone}`,
      { demoUser }
    ),

  completeTask: (
    demoUser: string,
    taskId: string,
    evidence?: Record<string, unknown>
  ) =>
    request<Record<string, unknown>>(`/tasks/${taskId}/complete`, {
      method: "POST",
      demoUser,
      body: { evidence: evidence && Object.keys(evidence).length ? evidence : null },
    }),

  /** รับทราบงาน (ต้องทำก่อนปิดงาน) */
  acknowledgeTask: (demoUser: string, taskId: string) =>
    request<OnboardingTask>(`/tasks/${taskId}/acknowledge`, { method: "POST", demoUser }),

  /** HR แก้แผนรายคน */
  editTask: (demoUser: string, taskId: string, body: { title: string; dueDate: string }) =>
    request<OnboardingTask>(`/tasks/${taskId}/edit`, { method: "POST", demoUser, body }),

  addPlanTask: (
    demoUser: string,
    hireId: string,
    body: { title: string; owner: string; dueDate: string; blocksDay1: boolean }
  ) => request<OnboardingTask>(`/new-hires/${hireId}/tasks`, { method: "POST", demoUser, body }),

  /** HR ยกเว้นเอกสารที่น้องคนนี้ไม่มี (waive = false คือเลิกยกเว้น) */
  waiveDocument: (demoUser: string, hireId: string, code: string, waive: boolean, reason = "") =>
    request<{ status: string; remaining?: number; taskClosed?: boolean }>(
      `/new-hires/${hireId}/documents/${encodeURIComponent(code)}/waive`,
      { method: "POST", demoUser, body: { waive, reason } }
    ),

  /** HR ได้รับเอกสารตัวจริงแล้ว */
  receiveOriginal: (demoUser: string, hireId: string, code: string) =>
    request<{ received: boolean }>(
      `/new-hires/${hireId}/documents/${encodeURIComponent(code)}/original`,
      { method: "POST", demoUser }
    ),

  skipTask: (demoUser: string, taskId: string, reason: string) =>
    request<void>(`/tasks/${taskId}/skip`, {
      method: "POST",
      demoUser,
      body: { reason },
    }),

  reportTaskIssue: (demoUser: string, taskId: string, body: string) =>
    request<void>(`/tasks/${taskId}/issues`, {
      method: "POST",
      demoUser,
      body: { body },
    }),

  /** เจ้าของงานรับเรื่องปัญหา */
  receiveTaskIssue: (demoUser: string, taskId: string) =>
    request<OnboardingTask>(`/tasks/${taskId}/issues/receive`, { method: "POST", demoUser }),

  /** แก้ปัญหาแล้ว งานกลับมาทำต่อ (ยังไม่ปิดงาน) */
  resolveTaskIssue: (demoUser: string, taskId: string, resolution: string) =>
    request<OnboardingTask>(`/tasks/${taskId}/issues/resolve`, { method: "POST", demoUser, body: { body: resolution } }),

  createActionLink: (demoUser: string, taskId: string) =>
    request<{ token: string; url: string }>(`/tasks/${taskId}/action-links`, {
      method: "POST",
      demoUser,
      body: {},
    }),

  getActionLink: (token: string) =>
    request<{
      title: string;
      newHire: string;
      dueDate: string;
      code?: string | null;
      evidenceType?: string;
      status?: string;
      usedAt?: string | null;
      acknowledgedAt?: string | null;
      people?: Array<{ id: string; name: string }> | null;
    }>(`/action-links/${encodeURIComponent(token)}`),

  completeActionLink: (
    token: string,
    actorId: string | null,
    evidence?: Record<string, unknown>
  ) =>
    request<Record<string, unknown>>(
      `/action-links/${encodeURIComponent(token)}/complete`,
      {
        method: "POST",
        body: {
          actorId,
          evidence: evidence && Object.keys(evidence).length ? evidence : null,
        },
      }
    ),

  acknowledgeActionLink: (token: string, actorId: string | null) =>
    request<OnboardingTask>(`/action-links/${encodeURIComponent(token)}/acknowledge`, {
      method: "POST",
      body: { actorId },
    }),

  reportActionLinkIssue: (token: string, actorId: string | null, body: string) =>
    request<Record<string, unknown>>(
      `/action-links/${encodeURIComponent(token)}/issue`,
      { method: "POST", body: { body, actorId } }
    ),

  getNotifications: (demoUser: string, limit = 50) =>
    request<NotificationItem[]>(`/notifications?limit=${limit}`, { demoUser }),

  runDailyJobs: (demoUser: string, date?: string) =>
    request<Record<string, unknown>>(
      date ? `/admin/jobs/daily?date=${encodeURIComponent(date)}` : "/admin/jobs/daily",
      { method: "POST", demoUser }
    ),

  getPortalHome: (employeeId: string) =>
    request<PortalHomeData>("/portal/home", { demoNewHire: employeeId }),

  submitPortalPulse: (
    employeeId: string,
    body: { checkpointCode?: string; moodScore: 1 | 2 | 3; comment?: string }
  ) =>
    request<Record<string, unknown>>("/portal/pulse", {
      method: "POST",
      demoNewHire: employeeId,
      body,
    }),

  resolvePulseFollowUp: (
    demoUser: string,
    pulseId: string,
    status: "contacted" | "resolved" = "resolved",
    note?: string
  ) =>
    request<Record<string, unknown>>(
      `/pulse-responses/${encodeURIComponent(pulseId)}/follow-up`,
      {
        method: "POST",
        demoUser,
        body: { status, note },
      }
    ),
};

export function formatThaiDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** เช่น "25 ธ.ค. 69 · 18:10 น." */
export function formatThaiDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  return `${formatThaiDate(iso)} · ${time} น.`;
}
