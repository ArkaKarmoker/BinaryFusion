"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Calendar,
  Clock,
  CreditCard,
  Crown,
  LifeBuoy,
  Loader2,
  Mail,
  RefreshCw,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { ErrorState, Skeleton } from "@/components/StateViews";
import { WeeklyActivityGraph } from "@/components/WeeklyActivityGraph";
import { Button } from "@/components/ui/button";
import { cn, formatDateTime, formatUsdt } from "@/lib/utils";

export default function AdminOverviewPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: adminApi.getOverview,
  });

  const syncCalendarMutation = useMutation({
    mutationFn: adminApi.syncCalendar,
    onSuccess: (res) => {
      if (res.status === "synced") {
        toast.success(`Synced ${res.count} economic calendar events`);
      } else {
        toast.warning("Calendar sync returned no events.");
      }
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["economic-calendar"] });
    },
    onError: () => toast.error("Failed to sync economic calendar"),
  });

  const subCheckMutation = useMutation({
    mutationFn: adminApi.runSubscriptionCheck,
    onSuccess: (res) => {
      toast.success(
        `Expiry sweep complete: ${res.renewed} renewed, ${res.downgraded} downgraded (${res.processed} checked)`
      );
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
    },
    onError: () => toast.error("Failed to run subscription expiry check"),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState title="Could not load admin overview" onRetry={() => refetch()} />;
  }

  const cards = [
    {
      label: "Total Traders",
      value: String(data.total_users),
      sub: `${data.premium_users} Premium · ${data.suspended_users} suspended`,
      icon: Users,
      href: "/admin/users",
      tone: "border-border bg-background text-foreground",
    },
    {
      label: "Pending Deposits",
      value: String(data.pending_deposits),
      sub: "Awaiting Binance Pay verification",
      icon: CreditCard,
      href: "/admin/payments",
      tone:
        data.pending_deposits > 0
          ? "border-amber-500/25 bg-amber-500/10 text-amber-500"
          : "border-border bg-background text-foreground",
    },
    {
      label: "Confirmed Deposits",
      value: `$${formatUsdt(data.total_deposits_confirmed)}`,
      sub: "Total USDT funded",
      icon: Wallet,
      href: "/admin/payments",
      tone: "border-emerald-500/25 bg-emerald-500/10 text-emerald-500",
    },
    {
      label: "Subscription Revenue",
      value: `$${formatUsdt(data.total_revenue)}`,
      sub: "Plans & token refills",
      icon: Crown,
      href: "/admin/payments",
      tone: "border-border bg-background text-foreground",
    },
    {
      label: "Platform Analyses",
      value: String(data.total_signals),
      sub: `${data.liked_signals} helpful · ${data.disliked_signals} unhelpful`,
      icon: Activity,
      href: "/admin/analyses",
      tone: "border-border bg-background text-foreground",
    },
    {
      label: "Open Tickets",
      value: String(data.open_tickets),
      sub: `${data.newsletter_count} newsletter subscribers`,
      icon: LifeBuoy,
      href: "/admin/tickets",
      tone:
        data.open_tickets > 0
          ? "border-rose-500/25 bg-rose-500/10 text-rose-500"
          : "border-border bg-background text-foreground",
    },
  ];

  const weekly = data.weekly_signals || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Platform Overview</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Complete operational metrics, scheduled sweeps, and platform activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => subCheckMutation.mutate()}
            disabled={subCheckMutation.isPending}
          >
            {subCheckMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Clock className="h-3.5 w-3.5" />
            )}
            Run Expiry Check
          </Button>
          <Button
            type="button"
            size="default"
            onClick={() => syncCalendarMutation.mutate()}
            disabled={syncCalendarMutation.isPending}
          >
            {syncCalendarMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Sync Calendar
          </Button>
        </div>
      </div>

      {/* 6 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="bf-card-interactive rounded-2xl border border-border bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {c.label}
                  </p>
                  <div className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                    {c.value}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{c.sub}</p>
                </div>
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg border shrink-0",
                    c.tone
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 7-Day Platform Analysis Activity + Operations Quick Links */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-foreground" />
              <div>
                <h2 className="text-sm font-bold text-foreground">7-Day Platform Activity</h2>
                <p className="text-[11px] text-muted-foreground">
                  Daily market analyses run across all trader accounts
                </p>
              </div>
            </div>
            <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
              {weekly.reduce((acc, d) => acc + d.count, 0)} last 7d
            </span>
          </div>
          <WeeklyActivityGraph data={weekly} />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-2xl border border-border bg-surface p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
                <Calendar className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">Economic Calendar</p>
                <p className="text-xs text-muted-foreground truncate">
                  {data.calendar_event_count} events · {formatDateTime(data.calendar_last_updated)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/calendar">View</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncCalendarMutation.isPending}
                onClick={() => syncCalendarMutation.mutate()}
              >
                Sync
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
                <Mail className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">Newsletter Audience</p>
                <p className="text-xs text-muted-foreground">
                  {data.newsletter_count} active email subscribers
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href="/admin/newsletter">Manage</Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
                <Settings className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">Pricing &amp; Quotas</p>
                <p className="text-xs text-muted-foreground">
                  Plans, discounts, duration &amp; instructions
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href="/admin/settings">Configure</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
