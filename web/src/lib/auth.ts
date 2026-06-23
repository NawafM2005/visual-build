import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PLAN } from "@/lib/pricing";
import { accessState, hasActiveAccess, type AccessState } from "@/lib/billing";

export type CurrentUser = {
  userId: string;
  email: string;
  name: string | null;
  businessId: string;
  businessName: string;
  monthlyGenerationCap: number;
  role: "owner" | "member";
  subscriptionStatus: string;
  trialEndsAt: string | null;
  accessState: AccessState;
  hasAccess: boolean;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("business_users")
    .select(
      "business_id, role, name, businesses(name, monthly_generation_cap, subscription_status, trial_ends_at)",
    )
    .eq("user_id", user.id)
    .single();

  // Admin accounts have no business_users row — return a synthetic user so
  // they can reach /dashboard and navigate to /admin without a redirect loop.
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!data) {
    if (adminEmail && user.email === adminEmail) {
      return {
        userId: user.id,
        email: user.email ?? "",
        name: null,
        businessId: "",
        businessName: "Admin",
        monthlyGenerationCap: 0,
        role: "owner",
        subscriptionStatus: "active",
        trialEndsAt: null,
        accessState: "active",
        hasAccess: true,
      };
    }
    return null;
  }

  // Supabase infers the join as an array type; it's always a single object here.
  const biz = (
    Array.isArray(data.businesses) ? data.businesses[0] : data.businesses
  ) as
    | {
        name: string;
        monthly_generation_cap: number;
        subscription_status: string | null;
        trial_ends_at: string | null;
      }
    | null
    | undefined;

  return {
    userId: user.id,
    email: user.email ?? "",
    name: (data as { name?: string | null }).name ?? null,
    businessId: data.business_id,
    businessName: biz?.name ?? "Your Business",
    monthlyGenerationCap: biz?.monthly_generation_cap ?? PLAN.fairUseCap,
    role: data.role as "owner" | "member",
    subscriptionStatus: biz?.subscription_status ?? "trialing",
    trialEndsAt: biz?.trial_ends_at ?? null,
    accessState: accessState({
      subscription_status: biz?.subscription_status,
      trial_ends_at: biz?.trial_ends_at,
    }),
    hasAccess: hasActiveAccess({
      subscription_status: biz?.subscription_status,
      trial_ends_at: biz?.trial_ends_at,
    }),
  };
}

// Use in server components that absolutely require a user — redirects on miss.
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
