import type {
  ClockInfo,
  DashboardData,
  NewHireDetail,
  NewHireSummary,
  NotificationItem,
  OnboardingTask,
  PortalHireSummary,
  PortalHomeData,
  StaffProfile,
  StaffUser,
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
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new ApiClientError(
      data?.error || `เกิดข้อผิดพลาด (HTTP ${res.status})`,
      res.status,
      data?.code
    );
  }

  return data as T;
}

export const api = {
  getMe: (demoUser: string) => request<StaffProfile>("/me", { demoUser }),

  getStaff: (demoUser: string) => request<StaffUser[]>("/staff", { demoUser }),

  getClock: () => request<ClockInfo>("/admin/clock"),

  advanceClock: (
    demoUser: string,
    body: { days?: number; date?: string; reset?: boolean }
  ) =>
    request<ClockInfo>("/admin/clock/advance", {
      method: "POST",
      demoUser,
      body,
    }),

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
    body: { startDate?: string; managerId?: string | null; buddyId?: string | null } = {}
  ) =>
    request<{ status: string; tasks: number; isUrgent: boolean }>(
      `/new-hires/${id}/confirm`,
      { method: "POST", demoUser, body }
    ),

  rejectNewHire: (demoUser: string, id: string, reason: string) =>
    request<void>(`/new-hires/${id}/reject`, {
      method: "POST",
      demoUser,
      body: { reason },
    }),

  withdrawNewHire: (demoUser: string, id: string, reason: string) =>
    request<void>(`/new-hires/${id}/withdraw`, {
      method: "POST",
      demoUser,
      body: { reason },
    }),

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

  reviewDocument: (
    demoUser: string,
    hireId: string,
    docCode: string,
    decision: "approved" | "rejected" | "waived",
    reason?: string
  ) =>
    request<{
      code: string;
      status: string;
      allDocsApproved: boolean;
      uploadTaskCompleted: boolean;
    }>(`/new-hires/${hireId}/documents/${encodeURIComponent(docCode)}/review`, {
      method: "POST",
      demoUser,
      body: { decision, reason },
    }),

  revealNationalId: (demoUser: string, id: string) =>
    request<{ nationalId: string }>(`/new-hires/${id}/national-id/reveal`, {
      method: "POST",
      demoUser,
    }),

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

  getAllTasks: (demoUser: string, includeDone = true) =>
    request<OnboardingTask[]>(`/tasks?includeDone=${includeDone}`, { demoUser }),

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

  createActionLink: (demoUser: string, taskId: string) =>
    request<{ token: string; url: string }>(`/tasks/${taskId}/action-links`, {
      method: "POST",
      demoUser,
      body: {},
    }),

  getActionLink: (token: string) =>
    request<{
      taskId: string;
      code?: string;
      title: string;
      newHire: string;
      dueDate: string;
      evidenceType?: string;
      status?: string;
      usedAt?: string | null;
      expiresAt?: string;
    }>(`/action-links/${encodeURIComponent(token)}`),

  completeActionLink: (token: string, evidence?: Record<string, unknown>) =>
    request<Record<string, unknown>>(
      `/action-links/${encodeURIComponent(token)}/complete`,
      {
        method: "POST",
        body: { evidence: evidence && Object.keys(evidence).length ? evidence : null },
      }
    ),

  reportActionLinkIssue: (token: string, body: string) =>
    request<Record<string, unknown>>(
      `/action-links/${encodeURIComponent(token)}/issue`,
      { method: "POST", body: { body } }
    ),

  getNotifications: (demoUser: string, limit = 50) =>
    request<NotificationItem[]>(`/notifications?limit=${limit}`, { demoUser }),

  runDailyJobs: (demoUser: string, date?: string) =>
    request<Record<string, unknown>>(
      date ? `/admin/jobs/daily?date=${encodeURIComponent(date)}` : "/admin/jobs/daily",
      { method: "POST", demoUser }
    ),

  getPortalHires: () => request<PortalHireSummary[]>("/portal/hires"),

  getPortalHome: (employeeId: string) =>
    request<PortalHomeData>("/portal/home", { demoNewHire: employeeId }),

  submitPortalDocument: (
    employeeId: string,
    docCode: string,
    body: {
      fileName: string;
      mimeType?: string;
      sizeBytes?: number;
      ocrResult?: unknown;
    }
  ) =>
    request<{ code: string; status: string; versionNo: number }>(
      `/portal/documents/${encodeURIComponent(docCode)}/submit`,
      { method: "POST", demoNewHire: employeeId, body }
    ),

  completePortalTask: (employeeId: string, taskId: string) =>
    request<Record<string, unknown>>(
      `/portal/tasks/${encodeURIComponent(taskId)}/complete`,
      { method: "POST", demoNewHire: employeeId }
    ),
};

export function formatThaiDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

export function addDaysIso(days: number, baseIso?: string): string {
  const d = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
