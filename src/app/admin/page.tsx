import { createAdminClient } from "@/lib/supabase/admin";
import AdminClient from "./AdminClient";

export type BusinessRow = {
  id: string;
  name: string;
  cap: number;
  ownerEmail: string;
  employeeCount: number;
  generationsThisMonth: number;
  created_at: string;
};

export default async function AdminPage() {
  const admin = createAdminClient();

  // All businesses
  const { data: businesses } = await admin
    .from("businesses")
    .select("id, name, monthly_generation_cap, created_at")
    .order("created_at", { ascending: false });

  // All business_users
  const { data: bizUsers } = await admin
    .from("business_users")
    .select("user_id, business_id, role");

  // All auth users for emails
  const {
    data: { users: authUsers },
  } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const emailMap = new Map(authUsers.map((u) => [u.id, u.email ?? ""]));

  // Generations this month
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);
  const { data: genRows } = await admin
    .from("generations")
    .select("business_id")
    .gte("created_at", startOfMonth.toISOString());

  const genCountMap = new Map<string, number>();
  for (const g of genRows ?? []) {
    genCountMap.set(g.business_id, (genCountMap.get(g.business_id) ?? 0) + 1);
  }

  // Compose rows
  const rows: BusinessRow[] = (businesses ?? []).map((biz) => {
    const members = (bizUsers ?? []).filter((u) => u.business_id === biz.id);
    const owner = members.find((u) => u.role === "owner");
    return {
      id: biz.id,
      name: biz.name,
      cap: biz.monthly_generation_cap,
      ownerEmail: owner ? (emailMap.get(owner.user_id) ?? "—") : "—",
      employeeCount: members.length,
      generationsThisMonth: genCountMap.get(biz.id) ?? 0,
      created_at: biz.created_at,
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
