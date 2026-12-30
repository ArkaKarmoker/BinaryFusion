import type {
  AdminOverview,
  BillingConfigResponse,
  DashboardStats,
  EconomicCalendarResponse,
  MarketChartResponse,
  NewsletterSubscriber,
  PaginatedResponse,
  PaymentHistory,
  PredictSignalResponse,
  Prediction,
  SupportTicket,
  SymbolSuggestion,
  User,
} from "./types";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const obj = data as Record<string, unknown>;
  if (typeof obj.detail === "string") return obj.detail;
  if (typeof obj.message === "string") return obj.message;
  if (typeof obj.error === "string") return obj.error;
  for (const val of Object.values(obj)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0];
    if (typeof val === "string") return val;
  }
  return fallback;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (init?.headers) {
    Object.assign(headers, init.headers);
  }

  const resp = await fetch(url, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const contentType = resp.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await resp.json().catch(() => null)
    : null;

  if (!resp.ok) {
    throw new ApiError(
      extractErrorMessage(data, `Request failed (${resp.status})`),
      resp.status,
      data
    );
  }

  return data as T;
}

function withQuery(base: string, params?: URLSearchParams): string {
  const q = params?.toString();
  return q ? `${base}?${q}` : base;
}

export const authApi = {
  me: () => requestJson<{ user: User | null }>("/api/auth/me"),
  login: (identifier: string, password: string) =>
    requestJson<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    }),
  register: (payload: {
    first_name: string;
    last_name: string;
    username: string;
    email: string;
    password: string;
    password_confirm: string;
  }) =>
    requestJson<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  googleLogin: (payload: { id_token?: string; access_token?: string }) =>
    requestJson<{ user: User }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () => requestJson<{ detail: string }>("/api/auth/logout", { method: "POST" }),
  requestPasswordReset: (email: string) =>
    requestJson<{ detail: string }>("/api/proxy/auth/password-reset", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  confirmPasswordReset: (payload: {
    uid: string;
    token: string;
    new_password: string;
    confirm_new_password: string;
  }) =>
    requestJson<{ detail: string }>("/api/proxy/auth/password-reset/confirm", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const accountApi = {
  getDashboardStats: () => requestJson<DashboardStats>("/api/proxy/accounts/dashboard-stats"),
  updateProfile: (formData: FormData) =>
    requestJson<User>("/api/proxy/accounts/profile", {
      method: "PATCH",
      body: formData,
    }),
  updatePreferences: (payload: Record<string, unknown>) =>
    requestJson<User>("/api/proxy/accounts/preferences", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: {
    current_password: string;
    new_password: string;
    confirm_new_password: string;
  }) =>
    requestJson<{ detail: string }>("/api/proxy/accounts/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  subscribeNewsletter: (email: string) =>
    requestJson<{ detail: string; email: string }>("/api/proxy/accounts/newsletter", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
};

export const predictorApi = {
  getChart: (symbol: string, timeframe: string) =>
    requestJson<MarketChartResponse>(
      `/api/proxy/predictor/chart?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`
    ),
  searchSymbols: (query: string) =>
    requestJson<{ results: SymbolSuggestion[] }>(
      `/api/proxy/predictor/symbols?query=${encodeURIComponent(query)}`
    ),
  predict: (symbol: string, timeframe: string) =>
    requestJson<PredictSignalResponse>("/api/proxy/predictor/predict", {
      method: "POST",
      body: JSON.stringify({ symbol, timeframe }),
    }),
  getHistory: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<Prediction>>(withQuery("/api/proxy/predictor/history", params)),
  submitFeedback: (predictionId: number, vote: "LIKE" | "DISLIKE" | "CLEAR") =>
    requestJson<{ id: number; feedback: string | null }>(
      `/api/proxy/predictor/history/${predictionId}/feedback`,
      {
        method: "POST",
        body: JSON.stringify({ vote }),
      }
    ),
  getCalendar: () => requestJson<EconomicCalendarResponse>("/api/proxy/predictor/calendar"),
};

export const billingApi = {
  getConfig: () => requestJson<BillingConfigResponse>("/api/proxy/billing/config"),
  getPayments: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<PaymentHistory>>(withQuery("/api/proxy/billing/payments", params)),
  subscribePremium: (idempotencyKey: string) =>
    requestJson<{ detail: string; payment: PaymentHistory; user: User }>(
      "/api/proxy/billing/subscribe",
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({}),
      }
    ),
  submitManualDeposit: (payload: {
    transaction_id: string;
    amount?: string;
    payment_note?: string;
  }) =>
    requestJson<{ detail: string; payment: PaymentHistory }>(
      "/api/proxy/billing/deposits/manual",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  createNowPaymentsDeposit: (payload: { amount: string; payment_note?: string }) =>
    requestJson<{ detail: string; invoice_url: string; payment: PaymentHistory }>(
      "/api/proxy/billing/deposits/nowpayments",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};

export const supportApi = {
  getTickets: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<SupportTicket>>(withQuery("/api/proxy/support/tickets", params)),
  createTicket: (payload: { subject: string; issue_type: string; description: string }) =>
    requestJson<SupportTicket>("/api/proxy/support/tickets", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const adminApi = {
  getOverview: () => requestJson<AdminOverview>("/api/proxy/accounts/admin/overview"),
  getUsers: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<User>>(withQuery("/api/proxy/accounts/admin/users", params)),
  createUser: (payload: Record<string, unknown>) =>
    requestJson<User>("/api/proxy/accounts/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateUser: (userId: number, payload: Record<string, unknown>) =>
    requestJson<User>(`/api/proxy/accounts/admin/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteUser: (userId: number) =>
    requestJson<{ detail: string }>(`/api/proxy/accounts/admin/users/${userId}`, {
      method: "DELETE",
    }),
  getNewsletter: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<NewsletterSubscriber>>(
      withQuery("/api/proxy/accounts/admin/newsletter", params)
    ),
  addNewsletter: (email: string) =>
    requestJson<NewsletterSubscriber>("/api/proxy/accounts/admin/newsletter", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  deleteNewsletter: (id: number) =>
    requestJson<void>(`/api/proxy/accounts/admin/newsletter/${id}`, {
      method: "DELETE",
    }),
  getPayments: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<PaymentHistory>>(
      withQuery("/api/proxy/billing/admin/payments", params)
    ),
  reviewDeposit: (
    paymentId: number,
    payload: { decision: "approve" | "reject"; amount?: string; remark?: string }
  ) =>
    requestJson<PaymentHistory>(`/api/proxy/billing/admin/payments/${paymentId}/review`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  issueManualCredit: (payload: {
    user_id: number;
    payment_type: "bonus" | "deposit" | "withdraw";
    amount: string;
    payment_note?: string;
    remark?: string;
  }) =>
    requestJson<PaymentHistory>("/api/proxy/billing/admin/payments/credit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runSubscriptionCheck: () =>
    requestJson<{ checked_at: string; processed: number; renewed: number; downgraded: number }>(
      "/api/proxy/billing/admin/check-subscriptions",
      { method: "POST", body: JSON.stringify({}) }
    ),
  updateBillingConfig: (payload: Record<string, unknown>) =>
    requestJson<BillingConfigResponse>("/api/proxy/billing/admin/config", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getPredictions: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<Prediction>>(
      withQuery("/api/proxy/predictor/admin/predictions", params)
    ),
  deletePrediction: (predictionId: number) =>
    requestJson<void>(`/api/proxy/predictor/admin/predictions/${predictionId}`, {
      method: "DELETE",
    }),
  getTickets: (params?: URLSearchParams) =>
    requestJson<PaginatedResponse<SupportTicket>>(
      withQuery("/api/proxy/support/admin/tickets", params)
    ),
  replyTicket: (ticketId: number, payload: { status: string; admin_response: string }) =>
    requestJson<SupportTicket>(`/api/proxy/support/admin/tickets/${ticketId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteTicket: (ticketId: number) =>
    requestJson<void>(`/api/proxy/support/admin/tickets/${ticketId}`, {
      method: "DELETE",
    }),
  syncCalendar: () =>
    requestJson<{ status: string; count: number }>("/api/proxy/predictor/admin/calendar/sync", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  resetDemoSandbox: () =>
    requestJson<{
      status: string;
      reset_at: string;
      next_reset_at: string;
      seeded_users: number;
      seeded_predictions: number;
      seeded_payments: number;
      seeded_tickets: number;
    }>("/api/proxy/accounts/admin/reset-demo", {
      method: "POST",
      body: JSON.stringify({}),
    }),
};
