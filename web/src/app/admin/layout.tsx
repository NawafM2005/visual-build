import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppNav from "@/components/AppNav";

export const metadata = { title: "Admin" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || user.email !== adminEmail) notFound();

  return (
    <div className="flex h-dvh flex-col">
      <AppNav businessName="Admin" userEmail={user.email ?? ""} canBill={false} isAdmin />
      <div className="flex flex-1 flex-col min-h-0 overflow-y-auto pb-14 md:pb-0">
        {children}
      </div>
    </div>
  );
}
