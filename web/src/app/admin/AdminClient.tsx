"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { accessState, type AccessState } from "@/lib/billing";
import type { BusinessRow } from "./page";

type Props = { businesses: BusinessRow[] };

const STATUS_BADGE: Record<AccessState, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  trialing: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  expired: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  canceled: "bg-muted text-muted-foreground",
};

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand";
const labelCls = "mb-1 block text-xs font-medium";

function ErrorMsg({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      <AlertCircle className="size-4 shrink-0" aria-hidden />
      {text}
    </div>
  );
}

export default function AdminClient({ businesses }: Props) {
  const router = useRouter();

  // ── Create Business ────────────────────────────────────────────────────
  const [bizName, setBizName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPw, setOwnerPw] = useState("");
  const [bizCap, setBizCap] = useState("100");
  const [bizLoading, setBizLoading] = useState(false);
  const [bizError, setBizError] = useState<string | null>(null);

  async function handleCreateBusiness(e: React.FormEvent) {
    e.preventDefault();
    setBizLoading(true);
    setBizError(null);
    try {
      const res = await fetch("/api/admin/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessName: bizName, ownerName, ownerEmail, ownerPassword: ownerPw, monthlyCap: Number(bizCap) || 100 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(`Created "${bizName}" — owner: ${ownerName.trim() || ownerEmail}`);
      setBizName(""); setOwnerName(""); setOwnerEmail(""); setOwnerPw(""); setBizCap("100");
      router.refresh();
    } catch (err) {
      setBizError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBizLoading(false);
    }
  }

  // ── Expanded business rows ─────────────────────────────────────────────
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // ── Add Employee ───────────────────────────────────────────────────────
  const [selBizId, setSelBizId] = useState(businesses[0]?.id ?? "");
  const [empName, setEmpName] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPw, setEmpPw] = useState("");
  const [empLoading, setEmpLoading] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    setEmpLoading(true);
    setEmpError(null);
    try {
      const res = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: selBizId, name: empName, email: empEmail, password: empPw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      const biz = businesses.find((b) => b.id === selBizId);
      toast.success(`Added ${empName.trim() || empEmail} to ${biz?.name ?? "business"}`);
      setEmpName(""); setEmpEmail(""); setEmpPw("");
      router.refresh();
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : "Failed");
    } finally {
      setEmpLoading(false);
    }
  }

  // ── Billing status controls ────────────────────────────────────────────
  const [billingBusyId, setBillingBusyId] = useState<string | null>(null);

  async function updateBilling(
    biz: BusinessRow,
    payload: { subscriptionStatus?: string; trialEndsAt?: string },
    successMsg: string,
  ) {
    setBillingBusyId(biz.id);
    try {
      const res = await fetch("/api/admin/businesses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: biz.id, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(successMsg);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBillingBusyId(null);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8">

      {/* ── Forms ────────────────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2">

        {/* Create Business */}
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold">Create Business</h2>
          <form onSubmit={handleCreateBusiness} className="space-y-3">
            <div>
              <label htmlFor="biz-name" className={labelCls}>Business name *</label>
              <input
                id="biz-name"
                type="text"
                required
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                placeholder="Acme Roofing"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="owner-name" className={labelCls}>Owner name (optional)</label>
              <input
                id="owner-name"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Jane Smith"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="owner-email" className={labelCls}>Owner email *</label>
              <input
                id="owner-email"
                type="email"
                required
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="owner@example.com"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="owner-pw" className={labelCls}>Temporary password *</label>
              <input
                id="owner-pw"
                type="password"
                required
                minLength={8}
                value={ownerPw}
                onChange={(e) => setOwnerPw(e.target.value)}
                placeholder="Min 8 characters"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="biz-cap" className={labelCls}>Monthly generation cap</label>
              <input
                id="biz-cap"
                type="number"
                min={1}
                value={bizCap}
                onChange={(e) => setBizCap(e.target.value)}
                className={inputCls}
              />
            </div>
            {bizError && <ErrorMsg text={bizError} />}
            <button
              type="submit"
              disabled={bizLoading}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90 disabled:opacity-60"
            >
              {bizLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Create Business
            </button>
          </form>
        </section>

        {/* Add Employee */}
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold">Add Employee</h2>
          {businesses.length === 0 ? (
            <p className="text-sm text-muted-foreground">Create a business first.</p>
          ) : (
            <form onSubmit={handleAddEmployee} className="space-y-3">
              <div>
                <label htmlFor="emp-biz" className={labelCls}>Business *</label>
                <select
                  id="emp-biz"
                  required
                  value={selBizId}
                  onChange={(e) => setSelBizId(e.target.value)}
                  className={inputCls}
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="emp-name" className={labelCls}>Employee name (optional)</label>
                <input
                  id="emp-name"
                  type="text"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="John Doe"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="emp-email" className={labelCls}>Employee email *</label>
                <input
                  id="emp-email"
                  type="email"
                  required
                  value={empEmail}
                  onChange={(e) => setEmpEmail(e.target.value)}
                  placeholder="employee@example.com"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="emp-pw" className={labelCls}>Temporary password *</label>
                <input
                  id="emp-pw"
                  type="password"
                  required
                  minLength={8}
                  value={empPw}
                  onChange={(e) => setEmpPw(e.target.value)}
                  placeholder="Min 8 characters"
                  className={inputCls}
                />
              </div>
              {empError && <ErrorMsg text={empError} />}
              <button
                type="submit"
                disabled={empLoading}
                className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:opacity-90 disabled:opacity-60"
              >
                {empLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Add Employee
              </button>
            </form>
          )}
        </section>
      </div>

      {/* ── Businesses list ─────────────────────────────────────────── */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold">
            Businesses{" "}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              ({businesses.length})
            </span>
          </h2>
        </div>
        {businesses.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            No businesses yet.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {businesses.map((biz) => {
              const pct = biz.cap > 0 ? Math.round((biz.generationsThisMonth / biz.cap) * 100) : 0;
              const isExpanded = expanded.has(biz.id);
              const bizState = accessState({
                subscription_status: biz.subscriptionStatus,
                trial_ends_at: biz.trialEndsAt,
              });
              return (
                <li key={biz.id}>
                  <button
                    type="button"
                    onClick={() => toggleExpanded(biz.id)}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-muted/30"
                    aria-expanded={isExpanded}
                  >
                    {isExpanded ? (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{biz.name}</p>
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize", STATUS_BADGE[bizState])}>
                          {bizState}
                        </span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        Owner: {biz.ownerLabel}
                        {biz.ownerLabel !== biz.ownerEmail && biz.ownerEmail !== "—" ? ` (${biz.ownerEmail})` : ""}
                      </p>
                    </div>
                    <div className="hidden shrink-0 sm:block sm:text-right">
                      <p className="text-xs text-muted-foreground">Members</p>
                      <p className="text-sm font-semibold tabular-nums">{biz.employeeCount}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-muted-foreground">This month</p>
                      <p
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          pct >= 85 ? "text-red-600 dark:text-red-400" :
                          pct >= 60 ? "text-amber-600 dark:text-amber-400" :
                          "text-foreground",
                        )}
                      >
                        {biz.generationsThisMonth} / {biz.cap}
                      </p>
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="border-t border-border bg-muted/20 px-5 py-3">
                      {/* Billing controls */}
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Billing
                      </p>
                      <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted-foreground">
                          Status: <span className="font-medium capitalize text-foreground">{biz.subscriptionStatus}</span>
                          {biz.trialEndsAt
                            ? ` · trial ends ${new Date(biz.trialEndsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                            : ""}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={billingBusyId === biz.id}
                            onClick={() => updateBilling(biz, { subscriptionStatus: "active" }, `${biz.name} marked active`)}
                            className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-brand-foreground transition hover:opacity-90 disabled:opacity-50"
                          >
                            Mark active
                          </button>
                          <button
                            type="button"
                            disabled={billingBusyId === biz.id}
                            onClick={() => {
                              const end = new Date();
                              end.setDate(end.getDate() + 14);
                              updateBilling(
                                biz,
                                { subscriptionStatus: "trialing", trialEndsAt: end.toISOString() },
                                `${biz.name} set to a fresh 14-day trial`,
                              );
                            }}
                            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium transition hover:bg-muted disabled:opacity-50"
                          >
                            Restart 14-day trial
                          </button>
                          <button
                            type="button"
                            disabled={billingBusyId === biz.id}
                            onClick={() => updateBilling(biz, { subscriptionStatus: "canceled" }, `${biz.name} canceled`)}
                            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-destructive transition hover:bg-muted disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>

                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Members ({biz.members.length})
                      </p>
                      {biz.members.length === 0 ? (
                        <p className="py-2 text-sm text-muted-foreground">No members linked yet.</p>
                      ) : (
                        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                          {biz.members.map((m) => {
                            const primary = m.name?.trim() || m.email;
                            const showEmail = !!m.name?.trim();
                            return (
                              <li key={m.userId} className="flex items-center gap-3 px-3 py-2.5">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase">
                                  {primary[0]}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium">{primary}</p>
                                  <p className="truncate text-xs text-muted-foreground">
                                    {showEmail ? `${m.email} · ` : ""}
                                    <span className="capitalize">{m.role}</span>
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p className="text-sm font-semibold tabular-nums">
                                    {m.generationsThisMonth}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">this month</p>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
