// GET /api/usage
// Mobile-friendly usage stats for the current user's business. Handles the
// admin (no-business) case server-side so the mobile client doesn't have to.

export type UsageEmployee = {
  userId: string;
  name: string | null;
  role: "owner" | "member" | string;
  used: number;
};

// A single bar in a trend chart — `label` is the axis tick (month or day),
// `count` the generation total for that bucket.
export type UsageTrendPoint = { label: string; count: number };
export type UsageCategoryPoint = { label: string; count: number };

export type GetUsageResponse = {
  cap: number;
  businessName: string;
  thisMonth: number;
  lastMonth: number;
  employees: UsageEmployee[];
  // Analytics for the charts. monthlyTrend: last 12 months (tamper-proof
  // monthly_usage). daily: current month per-day (generations table).
  // byCategory: current-month category mix.
  monthlyTrend: UsageTrendPoint[];
  daily: UsageTrendPoint[];
  byCategory: UsageCategoryPoint[];
};

export type GetUsageError = { error: string };
