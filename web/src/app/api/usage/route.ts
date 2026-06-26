import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getMonthlyGenerationCount,
  getLastMonthGenerationCount,
  getEmployeeUsage,
  getMonthlyUsageTrend,
  getDailyGenerationCounts,
  getCategoryBreakdown,
} from "@/lib/db/queries";
import type { GetUsageResponse } from "@shared/api-types";
import { PLAN } from "@/lib/pricing";
import { accessState, hasActiveAccess } from "@/lib/billing";

export const runtime = "nodejs";

// GET /api/usage
// Single endpoint that aggregates monthly stats for the user's business.
// Replaces 4 direct supabase reads the mobile screen was doing — handles
// admin (no business) + RLS edge cases server-side.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isAdmin =
    !!(process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL);

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id, businesses(name, monthly_generation_cap, subscription_status, trial_ends_at)")
    .eq("user_id", user.id)
    .single();

  // Admin with no linked business → empty/sentinel response so the screen
  // still renders without erroring.
  if (!bizUser) {
    if (isAdmin) {
      const body: GetUsageResponse = {
        cap: 0,
        businessName: "Admin (no business)",
        thisMonth: 0,
        lastMonth: 0,
        subscriptionStatus: "active",
        trialEndsAt: null,
        accessState: "active",
        hasAccess: true,
        employees: [],
        monthlyTrend: [],
        daily: [],
        byCategory: [],
      };
      return NextResponse.json(body);
    }
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });
  }

  const businessId = bizUser.business_id as string;
  const biz = (
    Array.isArray(bizUser.businesses) ? bizUser.businesses[0] : bizUser.businesses
  ) as
    | { name?: string; monthly_generation_cap?: number; subscription_status?: string; trial_ends_at?: string | null }
    | null
    | undefined;

  const [thisMonth, lastMonth, employees, monthlyTrend, daily, byCategory] =
    await Promise.all([
      getMonthlyGenerationCount(businessId),
      getLastMonthGenerationCount(businessId),
      getEmployeeUsage(businessId),
      getMonthlyUsageTrend(businessId),
      getDailyGenerationCounts(businessId),
      getCategoryBreakdown(businessId),
    ]);

  const billingFields = {
    subscription_status: biz?.subscription_status,
    trial_ends_at: biz?.trial_ends_at,
  };
  const body: GetUsageResponse = {
    cap: biz?.monthly_generation_cap ?? PLAN.fairUseCap,
    businessName: biz?.name ?? "Your business",
    thisMonth,
    lastMonth,
    subscriptionStatus: biz?.subscription_status ?? "trialing",
    trialEndsAt: biz?.trial_ends_at ?? null,
    accessState: accessState(billingFields),
    hasAccess: hasActiveAccess(billingFields),
    employees: employees.map((e) => ({
      userId: e.userId,
      name: e.name,
      role: e.role,
      used: e.generationsThisMonth,
    })),
    monthlyTrend: monthlyTrend.map((m) => ({ label: m.label, count: m.count })),
    daily: daily.map((d) => ({ label: d.label, count: d.count })),
    byCategory,
  };
  return NextResponse.json(body);
}
