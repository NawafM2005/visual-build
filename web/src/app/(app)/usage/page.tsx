import { MessageCircle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { CONTACT } from "@/lib/contact";
import UsageCharts from "@/components/UsageCharts";
import {
  getAllBusinessTeams,
  getMonthlyGenerationCount,
  getLastMonthGenerationCount,
  getEmployeeUsage,
  getMonthlyUsageTrend,
  getDailyGenerationCounts,
  getCategoryBreakdown,
} from "@/lib/db/queries";

export const metadata = { title: "Usage" };

function daysUntilReset(): { days: number; resetLabel: string } {
  const now = new Date();
  const nextReset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );
  const days = Math.ceil(
    (nextReset.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
  );
  const resetLabel = nextReset.toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return { days, resetLabel };
}

function barColor(pct: number): string {
  if (pct >= 85) return "bg-red-500";
  if (pct >= 60) return "bg-amber-400";
  return "bg-brand";
}

function barTrackColor(pct: number): string {
  if (pct >= 85) return "bg-red-100 dark:bg-red-950";
  if (pct >= 60) return "bg-amber-100 dark:bg-amber-950";
  return "bg-muted";
}

export default async function UsagePage() {
  const user = await requireUser();

  // Admins have no business attached — render a global team view across all businesses.
  const isAdmin = !user.businessId;
  if (isAdmin) {
    const teams = await getAllBusinessTeams();
    const totalThisMonth = teams.reduce((sum, t) => sum + t.generationsThisMonth, 0);
    const totalMembers = teams.reduce((sum, t) => sum + t.members.length, 0);
    return (
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-3 py-4 sm:px-4 sm:py-6 lg:px-6 lg:py-8">
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Platform overview
            </p>
            <div className="mt-1 flex flex-wrap items-end gap-x-6 gap-y-1">
              <p className="text-3xl font-bold tabular-nums tracking-tight">
                {teams.length}
                <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                  {teams.length === 1 ? "business" : "businesses"}
                </span>
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {totalMembers} {totalMembers === 1 ? "member" : "members"}
                {" · "}
                {totalThisMonth} generation{totalThisMonth === 1 ? "" : "s"} this month
              </p>
            </div>
          </section>

          {teams.length === 0 ? (
            <section className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              No businesses yet.
            </section>
          ) : (
            teams.map((team) => {
              const pct = team.cap > 0 ? Math.min(100, Math.round((team.generationsThisMonth / team.cap) * 100)) : 0;
              return (
                <section key={team.businessId} className="rounded-2xl border border-border bg-card">
                  <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 lg:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{team.businessName}</p>
                      <p className="text-xs text-muted-foreground">
                        {team.members.length} {team.members.length === 1 ? "member" : "members"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-sm font-semibold tabular-nums ${barColor(pct).replace("bg-", "text-")}`}>
                        {team.generationsThisMonth} / {team.cap}
                      </p>
                      <p className="text-[10px] text-muted-foreground">this month</p>
                    </div>
                  </div>
                  {team.members.length === 0 ? (
                    <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                      No members linked yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {team.members.map((emp) => {
                        const empPct = team.cap > 0 ? Math.min(100, Math.round((emp.generationsThisMonth / team.cap) * 100)) : 0;
                        const primary = emp.name?.trim() || emp.email;
                        const showEmail = !!emp.name?.trim();
                        return (
                          <li key={emp.userId} className="flex items-center gap-3 px-4 py-3 sm:px-5 sm:py-3.5 lg:px-6">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase">
                              {primary[0]}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{primary}</p>
                              <p className="truncate text-xs capitalize text-muted-foreground">
                                {showEmail ? <>{emp.email} · {emp.role}</> : emp.role}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-sm font-semibold tabular-nums">
                                {emp.generationsThisMonth}
                              </p>
                              <div className="mt-1 h-1.5 w-10 overflow-hidden rounded-full bg-muted sm:w-16">
                                <div
                                  className={`h-full rounded-full ${barColor(empPct)}`}
                                  style={{ width: `${empPct}%` }}
                                />
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const [thisMonth, lastMonth, employees, monthlyTrend, dailyCounts, categoryBreakdown] =
    await Promise.all([
      getMonthlyGenerationCount(user.businessId),
      getLastMonthGenerationCount(user.businessId),
      getEmployeeUsage(user.businessId),
      getMonthlyUsageTrend(user.businessId),
      getDailyGenerationCounts(user.businessId),
      getCategoryBreakdown(user.businessId),
    ]);

  const cap = user.monthlyGenerationCap;
  const pct = Math.min(100, cap > 0 ? Math.round((thisMonth / cap) * 100) : 0);
  const { days, resetLabel } = daysUntilReset();
  const monthLabel = new Date().toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });

  const smsBody = encodeURIComponent(
    `Hi, I'd like to add a new category to my VisualBuild account (${user.businessName}).`,
  );

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-4 sm:px-4 sm:py-6 lg:max-w-4xl lg:px-6 lg:py-8">

        {/* ── Monthly usage ─────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                This month
              </p>
              <p className="mt-0.5 text-3xl font-bold tabular-nums tracking-tight">
                {thisMonth}
                <span className="ml-1.5 text-lg font-normal text-muted-foreground">
                  / {cap}
                </span>
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                generations used
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs text-muted-foreground">Resets in</p>
              <p className="text-lg font-semibold tabular-nums">
                {days} {days === 1 ? "day" : "days"}
              </p>
              <p className="text-xs text-muted-foreground">{resetLabel}</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className={`h-4 w-full overflow-hidden rounded-full ${barTrackColor(pct)}`}>
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${barColor(pct)}`}
              style={{ width: `${pct}%` }}
              role="progressbar"
              aria-valuenow={thisMonth}
              aria-valuemin={0}
              aria-valuemax={cap}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
            <span>{pct}% used</span>
            {lastMonth > 0 && (
              <span>{lastMonth} last month</span>
            )}
          </div>

          {pct >= 85 && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
              {pct === 100
                ? `You've hit your monthly cap. Generations reset on ${resetLabel}.`
                : `Approaching your monthly cap — ${cap - thisMonth} generation${cap - thisMonth === 1 ? "" : "s"} remaining.`}
            </p>
          )}
        </section>

        {/* ── Plan info ─────────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:p-6">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Plan
          </p>
          <h2 className="mt-0.5 text-lg font-semibold">Standard</h2>
          <ul className="mt-3 flex flex-col gap-1.5 sm:grid sm:grid-cols-2 sm:gap-2">
            {[
              `${cap} generations / month`,
              "All 6 categories",
              "Unlimited team members",
              "Generation history",
            ].map((feat) => (
              <li
                key={feat}
                className="flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-xs font-medium text-foreground sm:py-2.5"
              >
                <span className="size-1.5 shrink-0 rounded-full bg-brand" />
                {feat}
              </li>
            ))}
          </ul>
        </section>

        {/* ── Analytics charts ──────────────────────────────────────── */}
        <UsageCharts
          monthly={monthlyTrend}
          daily={dailyCounts}
          byCategory={categoryBreakdown}
          monthLabel={monthLabel}
        />

        {/* ── Per-employee breakdown ────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3.5 sm:px-5 lg:px-6">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Team usage this month
            </p>
          </div>
          {employees.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground sm:px-5 lg:px-6">
              No team members yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {employees.map((emp) => {
                const empPct =
                  cap > 0
                    ? Math.min(100, Math.round((emp.generationsThisMonth / cap) * 100))
                    : 0;
                const primary = emp.name?.trim() || emp.email;
                const showEmail = !!emp.name?.trim();
                return (
                  <li key={emp.userId} className="flex items-center gap-3 px-4 py-3 sm:px-5 sm:py-3.5 lg:px-6">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase text-foreground">
                      {primary[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{primary}</p>
                      <p className="truncate text-xs capitalize text-muted-foreground">
                        {showEmail ? <>{emp.email} · {emp.role}</> : emp.role}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">
                        {emp.generationsThisMonth}
                      </p>
                      <div className="mt-1 h-1.5 w-10 overflow-hidden rounded-full bg-muted sm:w-16">
                        <div
                          className={`h-full rounded-full ${barColor(empPct)}`}
                          style={{ width: `${empPct}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ── Need a new category? ──────────────────────────────────── */}
        <section className="rounded-2xl border border-brand/30 bg-brand/5 p-4 sm:p-5 lg:p-6">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="size-5 shrink-0 text-brand" aria-hidden />
            <h3 className="font-semibold">Need a new category?</h3>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            We add new material categories (siding, paint, landscaping, etc.) on request.
            Text or call and we&apos;ll get it set up for your account.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <a
              href={`sms:${CONTACT.phoneHref.replace("tel:", "")}?body=${smsBody}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-brand-foreground hover:opacity-90 sm:py-2.5"
            >
              <MessageCircle className="size-4" aria-hidden />
              Text us
            </a>
            <a
              href={CONTACT.phoneHref}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted sm:py-2.5"
            >
              {CONTACT.phoneDisplay}
            </a>
          </div>
          <p className="mt-2.5 text-xs text-muted-foreground">
            {CONTACT.hours} · {CONTACT.responseTime}
          </p>
        </section>

      </div>
    </div>
  );
}
