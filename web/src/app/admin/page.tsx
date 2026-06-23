import { createAdminClient } from "@/lib/supabase/admin";
import AdminClient from "./AdminClient";

export type BusinessMember = {
  userId: string;
  name: string | null;
  email: string;
  role: string;
  generationsThisMonth: number;
};

export type BusinessRow = {
  id: string;
  name: string;
  cap: number;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  ownerLabel: string;
  ownerEmail: string;
  employeeCount: number;
  generationsThisMonth: number;
  created_at: string;
  members: BusinessMember[];
};

export default async function AdminPage() {
  const admin = createAdminClient();

  // All businesses
  const { data: businesses } = await admin
    .from("businesses")
    .select("id, name, monthly_generation_cap, subscription_status, trial_ends_at, created_at")
    .order("created_at", { ascending: false });

  // All business_users (now includes name)
  const { data: bizUsers } = await admin
    .from("business_users")
    .select("user_id, business_id, role, name");

  // All auth users for emails
  const {
    data: { users: authUsers },
  } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const emailMap = new Map(authUsers.map((u) => [u.id, u.email ?? ""]));

  // Tamper-proof usage counts (monthly_usage is the billing source of truth;
  // the generations table can be deleted without affecting these numbers).
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const monthStartIso = monthStart.toISOString().slice(0, 10);
  const { data: usageRows } = await admin
    .from("monthly_usage")
    .select("business_id, user_id, used")
    .eq("month_start", monthStartIso);

  const genByBiz = new Map<string, number>();
  const genByUser = new Map<string, number>();
  for (const row of usageRows ?? []) {
    const r = row as { business_id: string; user_id: string; used: number };
    genByBiz.set(r.business_id, (genByBiz.get(r.business_id) ?? 0) + r.used);
    genByUser.set(r.user_id, (genByUser.get(r.user_id) ?? 0) + r.used);
  }

  // Compose rows
  const rows: BusinessRow[] = (businesses ?? []).map((biz) => {
    const memberRows = (bizUsers ?? []).filter((u) => u.business_id === biz.id);
    const members: BusinessMember[] = memberRows
      .map((m) => ({
        userId: m.user_id,
        name: (m as { name?: string | null }).name ?? null,
        email: emailMap.get(m.user_id) ?? "—",
        role: m.role as string,
        generationsThisMonth: genByUser.get(m.user_id) ?? 0,
      }))
      .sort((a, b) => {
        if (a.role === "owner" && b.role !== "owner") return -1;
        if (b.role === "owner" && a.role !== "owner") return 1;
        return b.generationsThisMonth - a.generationsThisMonth;
      });
    const owner = members.find((u) => u.role === "owner") ?? null;
    return {
      id: biz.id,
      name: biz.name,
      cap: biz.monthly_generation_cap,
      subscriptionStatus: (biz as { subscription_status?: string }).subscription_status ?? "trialing",
      trialEndsAt: (biz as { trial_ends_at?: string | null }).trial_ends_at ?? null,
      ownerLabel: owner ? (owner.name?.trim() || owner.email) : "—",
      ownerEmail: owner?.email ?? "—",
      employeeCount: members.length,
      generationsThisMonth: genByBiz.get(biz.id) ?? 0,
      created_at: biz.created_at,
      members,
    };
  });

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card px-6 py-4">
        <h1 className="text-lg font-semibold">Admin Panel</h1>
      </header>
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <AdminClient businesses={rows} />
      </main>
    </div>
  );
}
