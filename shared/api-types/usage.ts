// GET /api/usage
// Mobile-friendly usage stats for the current user's business. Handles the
// admin (no-business) case server-side so the mobile client doesn't have to.

export type UsageEmployee = {
  userId: string;
  name: string | null;
  role: "owner" | "member" | string;
  used: number;
};

export type GetUsageResponse = {
  cap: number;
  businessName: string;
  thisMonth: number;
  lastMonth: number;
  employees: UsageEmployee[];
};

export type GetUsageError = { error: string };
