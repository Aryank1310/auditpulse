import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getAuditsUsedThisMonth,
  getCurrentUser,
  getProfile,
  getServiceClient,
} from "@/lib/supabase/session";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import BillingBanner from "@/components/billing/BillingBanner";
import { Logo } from "@/components/marketing/Logo";
import { FREE_AUDIT_LIMIT, hasProFeature } from "@/lib/utils/tier";
import {
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Plus,
  Zap,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Audits", icon: BarChart3 },
  { href: "/dashboard/new", label: "New audit", icon: Plus },
  { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  // Independent lookups run together. The usage count starts before we know
  // the plan (it is one cheap head-only query) and is ignored for Pro users.
  const [profile, { data: subscription }, monthCount] = await Promise.all([
    getProfile(user.id),
    getServiceClient()
      .from("subscriptions")
      .select("status, current_period_end, cancel_at_period_end")
      .eq("user_id", user.id)
      .order("current_period_end", { ascending: false })
      .limit(1)
      .single(),
    getAuditsUsedThisMonth(user.id),
  ]);

  const isPro = profile ? hasProFeature(profile) : false;
  const auditsUsed = isPro ? 0 : monthCount;

  const bannerStatus: "past_due" | "canceled" | null =
    subscription?.status === "past_due"
      ? "past_due"
      : subscription?.cancel_at_period_end && isPro
      ? "canceled"
      : null;

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 flex-shrink-0 border-r border-hairline bg-surface-1/60 lg:flex lg:flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center gap-2 border-b border-hairline px-5">
          <Link href="/dashboard" aria-label="AuditPulse dashboard" className="transition-opacity hover:opacity-80">
            <Logo />
          </Link>
          {isPro && (
            <Badge className="ml-auto h-5 border border-signal-300 bg-signal-100 font-mono text-[10px] text-signal-800 hover:bg-signal-100">
              Pro
            </Badge>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-0.5 p-3">
          <p className="eyebrow px-3 pb-2 pt-3">Workspace</p>
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-600 transition-colors hover:bg-surface-3 hover:text-gray-900"
            >
              <Icon className="h-4 w-4 flex-shrink-0 text-gray-400 transition-colors group-hover:text-signal-400" />
              {label}
            </Link>
          ))}
        </nav>

        {/* Usage meter (free only) */}
        {!isPro && (
          <div className="border-t border-hairline p-4">
            <div className="space-y-2 rounded-lg border border-hairline bg-surface-2 p-3 shadow-edge">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Audits this month</span>
                <span className="font-mono font-medium text-gray-800">{auditsUsed} / {FREE_AUDIT_LIMIT}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-1.5 rounded-full bg-signal-500 shadow-[0_0_12px_rgba(79,134,255,0.7)] transition-all"
                  style={{ width: `${Math.min(100, (auditsUsed / FREE_AUDIT_LIMIT) * 100)}%` }}
                />
              </div>
              <Link href="/dashboard/billing">
                <Button size="sm" className="mt-1 h-8 w-full gap-1 text-xs">
                  <Zap className="h-3 w-3" />
                  Upgrade to Pro
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* User + logout */}
        <div className="border-t border-hairline p-3">
          <div className="flex items-center gap-3 rounded-md px-3 py-2">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-signal-300 bg-signal-100 text-xs font-semibold text-signal-800">
              {user.email?.[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-gray-900">
                {user.email}
              </p>
              <p className="text-[10px] text-gray-500">{isPro ? "Pro" : "Free"} plan</p>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-surface-3 hover:text-gray-800"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {bannerStatus && (
          <BillingBanner
            status={bannerStatus}
            periodEnd={profile?.billing_period_end ?? null}
          />
        )}
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
          {children}
        </div>
      </main>
    </div>
  );
}
