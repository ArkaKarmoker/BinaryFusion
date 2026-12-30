"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ChartCandlestick,
  Coins,
  Crown,
  LifeBuoy,
  Plus,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import { accountApi, predictorApi } from "@/lib/api";
import { useAuth } from "@/components/providers";
import { WeeklyActivityGraph } from "@/components/WeeklyActivityGraph";
import { Skeleton, ErrorState, EmptyState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { cn, formatCountdown, formatDateTime, formatPrice, formatUsdt } from "@/lib/utils";

const QUICK_LAUNCH_SYMBOLS = [
  { symbol: "EURUSD=X", label: "EUR/USD" },
  { symbol: "GC=F", label: "XAU/USD" },
  { symbol: "BTC-USD", label: "BTC/USD" },
  { symbol: "AAPL", label: "AAPL" },
];

export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: accountApi.getDashboardStats,
  });

  const { data: recentSignals } = useQuery({
    queryKey: ["prediction-history", "recent"],
    queryFn: () => {
      const p = new URLSearchParams({ page_size: "5" });
      return predictorApi.getHistory(p);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-60" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !stats) {
    return <ErrorState title="Could not load dashboard metrics" onRetry={() => refetch()} />;
  }

  const tokenPct = Math.min(100, Math.round((stats.tokens / Math.max(stats.max_tokens, 1)) * 100));
  const weekly = stats.weekly_signals || [];
  const displayName = user?.first_name || user?.username || "Trader";

  return (
    <div className="space-y-6">
      {/* ─── Executive Welcome Header ─── */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-foreground text-sm font-bold text-background overflow-hidden shrink-0">
            {user?.profile.avatar_url ? (
              <img
                src={user.profile.avatar_url}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              user?.profile.initial || displayName.slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold tracking-[-0.02em] text-foreground truncate">
                Welcome back, {displayName}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-500">
                {stats.subscription}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Monitor token balance, recent market analyses, and jump straight into live charts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild variant="outline" size="default">
            <Link href="/dashboard/billing">
              <Plus className="h-3.5 w-3.5" />
              Deposit
            </Link>
          </Button>
          <Button asChild size="default">
            <Link href="/terminal">
              <ChartCandlestick className="h-3.5 w-3.5" />
              Open Terminal
            </Link>
          </Button>
        </div>
      </section>

      {/* ─── 4 Crisp KPI Cards ─── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          href="/dashboard/billing"
          className="group bf-card-interactive rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Wallet Balance
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-extrabold tabular-nums text-foreground">
                  ${formatUsdt(stats.balance)}
                </span>
                <span className="font-mono text-xs font-semibold text-muted-foreground">USDT</span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Deposited: ${formatUsdt(stats.total_deposited)}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
        </Link>

        <Link
          href="/dashboard/billing"
          className="group bf-card-interactive rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Subscription
              </p>
              <div className="mt-1.5 text-2xl font-extrabold capitalize text-foreground">
                {stats.subscription}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {stats.subscription === "premium"
                  ? formatCountdown(stats.subscription_end_date)
                  : "Upgrade for 100 tokens/mo"}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 shrink-0">
              <Crown className="h-4 w-4" />
            </div>
          </div>
        </Link>

        <Link
          href="/terminal"
          className="group bf-card-interactive rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0 pr-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Analysis Tokens
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-extrabold tabular-nums text-foreground">
                  {stats.tokens}
                </span>
                <span className="font-mono text-xs text-muted-foreground">/ {stats.max_tokens}</span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-background overflow-hidden">
                <div
                  className="h-full rounded-full bg-foreground transition-all"
                  style={{ width: `${tokenPct}%` }}
                />
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-500 shrink-0">
              <Coins className="h-4 w-4" />
            </div>
          </div>
        </Link>

        <Link
          href="/dashboard/signals"
          className="group bf-card-interactive rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Analyses &amp; Rank
              </p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold tabular-nums text-foreground">
                  {stats.total_signals}
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-500">
                  #{stats.user_rank} · Top {stats.top_percentile}%
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {stats.liked_signals} liked · {stats.open_tickets} open tickets
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
              <Trophy className="h-4 w-4" />
            </div>
          </div>
        </Link>
      </section>

      {/* ─── Real 7-Day Weekly Analysis Activity Graph ─── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-foreground" />
              <div>
                <h2 className="text-sm font-bold text-foreground">Weekly Analysis Activity</h2>
                <p className="text-[11px] text-muted-foreground">
                  7-day trend of market scans run from your account
                </p>
              </div>
            </div>
            <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
              {weekly.reduce((acc, d) => acc + d.count, 0)} last 7d
            </span>
          </div>

          <WeeklyActivityGraph data={weekly} />
        </div>

        {/* Quick Actions Stack */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="flex-1 rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-foreground">Quick Market Jump</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Open any instrument directly inside the Market Terminal.
                </p>
              </div>
              <Button asChild size="sm" className="shrink-0">
                <Link href="/terminal">
                  <ChartCandlestick className="h-3.5 w-3.5" />
                  Terminal
                </Link>
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border/70">
              {QUICK_LAUNCH_SYMBOLS.map((item) => (
                <Link
                  key={item.symbol}
                  href={`/terminal?symbol=${encodeURIComponent(item.symbol)}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-background px-2.5 font-mono text-[11px] font-semibold text-foreground hover:border-foreground/35 hover:bg-surface-elevated transition-colors"
                >
                  {item.label}
                  <ArrowUpRight className="h-3 w-3 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-foreground">Support Center</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Submit billing or technical inquiries and track admin responses.
              </p>
            </div>
            <Button asChild variant="outline" size="default" className="shrink-0">
              <Link href="/dashboard/support">
                <LifeBuoy className="h-3.5 w-3.5" />
                Support
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ─── Recent Signals Table ─── */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-foreground" />
            <h2 className="text-sm font-bold text-foreground">Recent Market Analyses</h2>
          </div>
          <Link
            href="/dashboard/signals"
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!recentSignals?.results.length ? (
          <div className="p-5">
            <EmptyState
              title="No analyses yet"
              description="Open the Market Terminal to run your first technical market scan."
              action={
                <Link
                  href="/terminal"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background"
                >
                  Open Terminal
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Analysis ID</th>
                  <th className="px-4 py-2.5">Instrument</th>
                  <th className="px-4 py-2.5">Bias</th>
                  <th className="px-4 py-2.5">Alignment</th>
                  <th className="px-4 py-2.5 text-right">Reference</th>
                  <th className="px-4 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentSignals.results.map((sig) => (
                  <tr key={sig.id} className="hover:bg-surface-elevated/35 transition-colors">
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                      {sig.signal_id}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-foreground">
                      {sig.asset}{" "}
                      <span className="ml-1 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {sig.timeframe}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold border",
                          sig.direction === "UP"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                            : "bg-rose-500/10 text-rose-500 border-rose-500/25"
                        )}
                      >
                        {sig.direction === "UP" ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : (
                          <TrendingDown className="h-3 w-3" />
                        )}
                        {sig.direction === "UP" ? "BULLISH" : "BEARISH"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">{sig.confidence}%</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPrice(sig.entry_price)}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground whitespace-nowrap">
                      {formatDateTime(sig.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
