"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Coins,
  Copy,
  LayoutDashboard,
  Loader2,
  Search,
  Send,
  Share2,
  Shield,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { predictorApi } from "@/lib/api";
import type { IndicatorResult, PredictSignalResponse, SymbolSuggestion } from "@/lib/types";
import { useAuth } from "@/components/providers";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TradingChart } from "@/components/TradingChart";
import { EconomicCalendarPanel } from "@/components/EconomicCalendarPanel";
import { CopyBadge } from "@/components/CopyBadge";
import { openCommandPalette } from "@/components/CommandPalette";
import { Skeleton } from "@/components/StateViews";
import { AppTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { cn, formatPrice } from "@/lib/utils";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const QUICK_ASSETS = [
  { symbol: "EURUSD=X", label: "EUR/USD", tag: "Forex" },
  { symbol: "GBPUSD=X", label: "GBP/USD", tag: "Forex" },
  { symbol: "USDJPY=X", label: "USD/JPY", tag: "Forex" },
  { symbol: "AAPL", label: "AAPL", tag: "Stock" },
  { symbol: "NVDA", label: "NVDA", tag: "Stock" },
  { symbol: "BTC-USD", label: "BTC/USD", tag: "Crypto" },
  { symbol: "ETH-USD", label: "ETH/USD", tag: "Crypto" },
  { symbol: "SOL-USD", label: "SOL/USD", tag: "Crypto" },
  { symbol: "GC=F", label: "XAU/USD", tag: "Commodity" },
  { symbol: "CL=F", label: "WTI OIL", tag: "Commodity" },
];

const TIMEFRAMES = ["5m", "15m", "1h"] as const;

const METRIC_LABELS: Record<string, string> = {
  rsi: "RSI",
  macd: "MACD",
  signal: "Signal",
  histogram: "Hist",
  upper: "Upper",
  middle: "Mid",
  lower: "Lower",
  adx: "ADX",
  plus_di: "+DI",
  minus_di: "-DI",
  k: "%K",
  d: "%D",
  ema_fast: "EMA 10",
  ema_slow: "EMA 20",
  atr: "ATR",
  baseline: "Median",
  tenkan: "Tenkan",
  kijun: "Kijun",
  senkou_a: "Span A",
  senkou_b: "Span B",
};

function formatMetricValue(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs === 0) return "0";
  if (abs < 0.01) return v.toFixed(6);
  if (abs < 10) return v.toFixed(5);
  if (abs < 1000) return v.toFixed(2);
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function TerminalPageInner({ initialSymbol }: { initialSymbol: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading: authLoading, refreshUser } = useAuth();

  const [symbol, setSymbol] = useState(initialSymbol);
  const [searchInput, setSearchInput] = useState(initialSymbol);
  const [inputError, setInputError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [timeframe, setTimeframe] = useState<(typeof TIMEFRAMES)[number]>("5m");
  const [signalResponse, setSignalResponse] = useState<PredictSignalResponse | null>(null);
  const [feedback, setFeedback] = useState<"LIKE" | "DISLIKE" | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suppressFocusDropdownRef = useRef(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login?info=Please+sign+in+to+open+the+Market+Terminal");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onSlash = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
      setDropdownOpen(true);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onSlash, { capture: true });
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onSlash, { capture: true });
    };
  }, []);

  const { data: suggestions } = useQuery({
    queryKey: ["symbol-search", searchInput],
    queryFn: () => predictorApi.searchSymbols(searchInput),
    enabled: dropdownOpen,
    staleTime: 60_000,
  });

  const predictMutation = useMutation({
    mutationFn: (targetSym: string) => predictorApi.predict(targetSym, timeframe),
    onSuccess: (data) => {
      setSignalResponse(data);
      setFeedback(null);
      if (data.token_deducted) {
        const biasLabel = data.prediction?.direction === "UP" ? "Bullish" : "Bearish";
        toast.success(
          `${data.prediction?.asset} (${data.prediction?.timeframe}): ${biasLabel} bias analysis ready`
        );
        refreshUser();
        queryClient.invalidateQueries({ queryKey: ["prediction-history"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      } else {
        toast.info(data.detail || "Neutral market reading — no token deducted.");
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Market analysis failed");
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ id, vote }: { id: number; vote: "LIKE" | "DISLIKE" | "CLEAR" }) =>
      predictorApi.submitFeedback(id, vote),
    onSuccess: (res) => {
      setFeedback((res.feedback as "LIKE" | "DISLIKE" | null) ?? null);
      toast.success(res.feedback ? "Feedback recorded" : "Feedback cleared");
    },
  });

  const selectSymbol = (sym: string) => {
    setSymbol(sym);
    setSearchInput(sym);
    setInputError(null);
    setDropdownOpen(false);
    setSignalResponse(null);
    setFeedback(null);
  };

  const handleRunAnalysis = () => {
    const resolved = searchInput.trim().toUpperCase();
    if (!resolved) {
      setSymbol("");
      setInputError("Please enter an asset symbol or choose one from Quick Pick below.");
      toast.warning("Please enter or select an asset symbol first.", {
        id: "terminal-missing-asset",
      });
      suppressFocusDropdownRef.current = true;
      setDropdownOpen(false);
      searchInputRef.current?.focus();
      return;
    }
    setInputError(null);
    setSymbol(resolved);
    setSearchInput(resolved);
    setDropdownOpen(false);
    predictMutation.mutate(resolved);
  };

  const activePred = signalResponse?.prediction;
  const activeNeutral = signalResponse?.analysis;
  const activeDirection = activePred?.direction ?? activeNeutral?.direction ?? null;
  const activeConfidence = activePred?.confidence ?? activeNeutral?.confidence ?? null;
  const activeConsensus = activePred?.consensus ?? activeNeutral?.consensus ?? null;
  const activeIndicators: IndicatorResult[] =
    activePred?.indicators ?? activeNeutral?.indicators ?? [];
  const activeEntry = activePred?.entry_price
    ? Number(activePred.entry_price)
    : activeNeutral?.entry_price
      ? Number(activeNeutral.entry_price)
      : null;
  const activeSl = activePred?.stop_loss ? Number(activePred.stop_loss) : null;
  const activeTp = activePred?.take_profit ? Number(activePred.take_profit) : null;
  const activeChart = signalResponse?.chart ?? activeNeutral?.chart ?? null;
  const activeDataSource = activePred?.data_source ?? activeNeutral?.data_source;
  const activeSymbol = activePred?.asset ?? activeNeutral?.symbol ?? symbol;
  const activeTimeframe = activePred?.timeframe ?? activeNeutral?.timeframe ?? timeframe;
  const showResults = predictMutation.isPending || Boolean(activeDirection);

  const formatShareMessage = () => {
    if (!activePred) return "";
    const analyzedLocal = new Date(activePred.impact_time).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    return [
      `BinaryFusion Analysis (${activePred.signal_id})`,
      `Instrument: ${activePred.asset}`,
      `Bias: ${activePred.direction === "UP" ? "BULLISH" : "BEARISH"} (${activePred.confidence}%)`,
      `Reference Price: ${formatPrice(activePred.entry_price)}`,
      `Stop Loss (1.5x ATR): ${formatPrice(activePred.stop_loss)}`,
      `Take Profit (2.0x ATR): ${formatPrice(activePred.take_profit)}`,
      `Timeframe: ${activePred.timeframe.toUpperCase()} | Time: ${analyzedLocal}`,
    ].join("\n");
  };

  const handleCopySignal = async () => {
    const msg = formatShareMessage();
    if (!msg) return;
    await navigator.clipboard.writeText(msg);
    toast.success("Analysis copied to clipboard");
  };

  const handleSendTelegram = () => {
    const msg = formatShareMessage();
    if (!msg) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleNativeShare = async () => {
    const msg = formatShareMessage();
    if (!msg) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `BinaryFusion Analysis · ${activePred?.asset}`,
          text: `${msg}\n\n${window.location.origin}`,
        });
      } catch {
        // user dismissed share sheet
      }
    } else {
      await handleCopySignal();
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const tokens = user.profile.tokens;
  const maxTokens = Math.max(user.profile.max_tokens, 1);
  const displayTarget = searchInput.trim().toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* ─── Terminal Header ─── */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo href="/" size="sm" subtitle="Market Terminal" />

          <div className="flex items-center gap-2 sm:gap-2.5">
            <AppTooltip content="Quick Jump (Ctrl+K)">
              <button
                type="button"
                onClick={openCommandPalette}
                className="hidden md:inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-xs text-muted-foreground hover:border-foreground/30 hover:text-foreground transition-colors cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Quick Jump</span>
                <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                  Ctrl K
                </kbd>
              </button>
            </AppTooltip>

            <AppTooltip content="Available tokens — open billing to refill or upgrade">
              <Link
                href="/dashboard/billing"
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs hover:bg-surface-elevated transition-colors"
              >
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                <span className="font-mono font-bold tabular-nums text-foreground">
                  {tokens}
                  <span className="text-muted-foreground font-normal">/{maxTokens}</span>
                </span>
                <span className="hidden sm:inline font-mono text-[10px] font-semibold uppercase tracking-wider rounded bg-surface-elevated border border-border px-1.5 py-0.5 text-muted-foreground">
                  {user.profile.subscription}
                </span>
              </Link>
            </AppTooltip>

            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}

            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated transition-colors"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* ─── Main Terminal Workspace ─── */}
      <main
        className={cn(
          "flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pb-12 transition-[padding-top] duration-300 ease-out",
          showResults ? "pt-5 space-y-5" : "pt-14 sm:pt-24 space-y-10 sm:space-y-14"
        )}
      >
        {/* Primary Market Analysis Command Card */}
        <section
          aria-label="Market analysis command center"
          className="relative rounded-2xl border border-foreground/20 dark:border-foreground/15 bg-gradient-to-b from-surface-elevated/80 via-surface to-surface p-5 sm:p-6 shadow-xl shadow-black/[0.06] dark:shadow-black/40"
        >
          {/* Clipped Specular Top Hairline & Subtle Monochrome Spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
          >
            <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-foreground/45 to-transparent" />
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-44 w-[32rem] rounded-full bg-foreground/[0.04] blur-3xl" />
          </div>

          <div className="relative space-y-4">
            {/* Command Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <h1 className="text-sm sm:text-base font-extrabold tracking-[-0.02em] text-foreground">
                    Market Analysis Engine
                  </h1>
                </div>
                <p className="text-xs text-muted-foreground">
                  Search any Forex, Stock, Crypto, or Commodity symbol, select a timeframe, and run
                  analysis.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-500">
                  <Sparkles className="h-3 w-3" /> 0 Burn on Neutral
                </span>
                <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-background/85 px-2.5 py-1 font-mono text-[11px]">
                  <span className="text-muted-foreground">TARGET</span>
                  <span
                    className={cn(
                      displayTarget ? "font-bold text-foreground" : "font-medium text-muted-foreground"
                    )}
                  >
                    {displayTarget || "SELECT ASSET"}
                  </span>
                  <span className="text-border">·</span>
                  <span className="font-semibold uppercase text-foreground">{timeframe}</span>
                </div>
              </div>
            </div>

            {/* Focal 48px Command Input Row */}
            <div className="space-y-2">
              <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                <div ref={searchBoxRef} className="relative flex-1 min-w-0">
                  <Search
                    className={cn(
                      "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors",
                      inputError ? "text-rose-500" : "text-foreground"
                    )}
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchInput}
                    aria-invalid={Boolean(inputError)}
                    aria-describedby={inputError ? "terminal-symbol-error" : undefined}
                    onFocus={() => {
                      if (suppressFocusDropdownRef.current) {
                        suppressFocusDropdownRef.current = false;
                        return;
                      }
                      setDropdownOpen(true);
                    }}
                    onClick={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchInput(val);
                      if (!val.trim()) {
                        setSymbol("");
                      }
                      if (inputError) setInputError(null);
                      setDropdownOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setDropdownOpen(false);
                        searchInputRef.current?.blur();
                      } else if (e.key === "Enter") {
                        e.preventDefault();
                        handleRunAnalysis();
                      }
                    }}
                    placeholder="Type symbol to analyze (EURUSD=X, AAPL, BTC-USD, GC=F)..."
                    className={cn(
                      "w-full h-12 rounded-xl border bg-background pl-11 pr-12 font-mono text-sm font-bold text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground shadow-inner shadow-black/[0.03] focus:outline-none focus:ring-4 transition-all",
                      inputError
                        ? "border-rose-500/70 hover:border-rose-500 focus:border-rose-500 focus:ring-rose-500/15"
                        : "border-foreground/25 hover:border-foreground/40 focus:border-foreground/60 focus:ring-foreground/10"
                    )}
                  />
                  {searchInput ? (
                    <button
                      type="button"
                      aria-label="Clear symbol input"
                      onClick={() => {
                        setSearchInput("");
                        setSymbol("");
                        setInputError(null);
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <kbd className="pointer-events-none hidden sm:inline-flex absolute right-3 top-1/2 -translate-y-1/2 h-6 min-w-6 items-center justify-center rounded-md border border-border bg-surface-elevated px-1.5 font-mono text-[10px] font-semibold text-muted-foreground">
                      /
                    </kbd>
                  )}

                  {dropdownOpen && suggestions?.results && suggestions.results.length > 0 && (
                    <div className="bf-popover-panel absolute left-0 right-0 top-[54px] z-30 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface shadow-2xl shadow-black/25 divide-y divide-border">
                      {suggestions.results.map((item: SymbolSuggestion) => (
                        <button
                          key={item.symbol}
                          type="button"
                          onClick={() => selectSymbol(item.symbol)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-surface-elevated transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-bold text-foreground">
                              {item.symbol}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {item.name}
                            </div>
                          </div>
                          <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted-foreground shrink-0">
                            {item.asset_class}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Timeframes — exact 48px (h-12) match, refined secondary active state */}
                <div className="inline-flex h-12 items-center gap-1 rounded-xl border border-foreground/15 bg-background p-1 shrink-0">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        setTimeframe(tf);
                        setSignalResponse(null);
                      }}
                      className={cn(
                        "h-full px-3.5 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer",
                        timeframe === tf
                          ? "bg-surface-elevated text-foreground ring-1 ring-inset ring-foreground/25 shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tf}
                    </button>
                  ))}
                </div>

                {/* Primary Hero CTA — High-Contrast King Surface + Orbiting Colorful Prism Border */}
                <div className="group/cta relative flex w-full lg:w-auto h-12 shrink-0 rounded-xl">
                  {/* Luminous prism ambient halo synced to the orbiting light */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[3px] overflow-hidden rounded-xl opacity-50 blur-[10px] transition-opacity duration-300 group-hover/cta:opacity-85"
                  >
                    <span className="bf-magic-spin" />
                  </span>

                  {/* Crisp 2px orbiting colorful prism border */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl bg-foreground/20 dark:bg-white/15"
                  >
                    <span className="bf-magic-spin" />
                  </span>

                  <button
                    type="button"
                    onClick={handleRunAnalysis}
                    disabled={predictMutation.isPending}
                    className="relative m-[2px] inline-flex h-[calc(100%-4px)] w-[calc(100%-4px)] items-center justify-center gap-2 rounded-[10px] bg-foreground px-5 text-sm font-bold text-background hover:opacity-95 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30 cursor-pointer whitespace-nowrap"
                  >
                    {predictMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing Market...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4" />
                        <span>Run Analysis</span>
                        <span className="rounded-md bg-background/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-background">
                          1 Token
                        </span>
                        <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {inputError && (
                <p
                  id="terminal-symbol-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-rose-500"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{inputError}</span>
                </p>
              )}
            </div>

            {/* Quick-Pick Asset Dock */}
            <div className="flex items-center gap-2 border-t border-border/70 pt-3">
              <span className="hidden sm:inline font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
                Quick Pick
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                {QUICK_ASSETS.map((item) => {
                  const active = Boolean(displayTarget) && displayTarget === item.symbol;
                  return (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => selectSymbol(item.symbol)}
                      className={cn(
                        "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-[11px] whitespace-nowrap transition-colors cursor-pointer",
                        active
                          ? "border-foreground/35 bg-surface-elevated text-foreground font-semibold shadow-2xs"
                          : "border-border bg-background text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                      )}
                    >
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />}
                      <span className="font-mono">{item.label}</span>
                      <span className="text-[9.5px] opacity-60">{item.tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ─── On-Demand Analysis Results (Chart + Verdict + Indicators) ─── */}
        <AnimatePresence mode="wait">
          {predictMutation.isPending ? (
            <motion.section
              key="analysis-loading"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8">
                  <Skeleton className="h-[520px] w-full rounded-2xl" />
                </div>
                <div className="xl:col-span-4">
                  <Skeleton className="h-[520px] w-full rounded-2xl" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-36 w-full rounded-2xl" />
                ))}
              </div>
            </motion.section>
          ) : activeDirection ? (
            <motion.div
              key={`${activeSymbol}-${activeTimeframe}-${activePred?.signal_id ?? "neutral"}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
              className="space-y-5"
            >
              {/* Chart + Verdict Workspace */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8">
                  <TradingChart
                    symbol={activeSymbol}
                    timeframe={activeTimeframe}
                    dataSource={activeDataSource}
                    chartData={activeChart}
                    entryPrice={activeEntry}
                    stopLoss={activeSl}
                    takeProfit={activeTp}
                    height={470}
                  />
                </div>

                {/* Result Verdict Card */}
                <div className="xl:col-span-4 rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    {/* Technical Bias Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Technical Bias
                        </span>
                        <div className="mt-1">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-base font-extrabold tracking-tight border",
                              activeDirection === "UP"
                                ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                                : activeDirection === "DOWN"
                                  ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
                                  : "bg-background text-muted-foreground border-border"
                            )}
                          >
                            {activeDirection === "UP" && <TrendingUp className="h-4 w-4" />}
                            {activeDirection === "DOWN" && <TrendingDown className="h-4 w-4" />}
                            {activeDirection === "UP"
                              ? "BULLISH BIAS"
                              : activeDirection === "DOWN"
                                ? "BEARISH BIAS"
                                : "NEUTRAL"}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Alignment
                        </span>
                        <div className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                          {activeConfidence}%
                        </div>
                      </div>
                    </div>

                    {/* Confidence Bar */}
                    <div className="h-1.5 w-full rounded-full bg-background overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          activeDirection === "UP"
                            ? "bg-emerald-500"
                            : activeDirection === "DOWN"
                              ? "bg-rose-500"
                              : "bg-zinc-500"
                        )}
                        style={{ width: `${activeConfidence ?? 50}%` }}
                      />
                    </div>

                    {/* Vote Summary */}
                    {activeConsensus && (
                      <div className="grid grid-cols-3 gap-2 text-center font-mono">
                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 py-1.5">
                          <div className="text-sm font-bold text-emerald-500">
                            {activeConsensus.bullish}
                          </div>
                          <div className="font-sans text-[10px] text-muted-foreground">Bullish</div>
                        </div>
                        <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 py-1.5">
                          <div className="text-sm font-bold text-rose-500">
                            {activeConsensus.bearish}
                          </div>
                          <div className="font-sans text-[10px] text-muted-foreground">Bearish</div>
                        </div>
                        <div className="rounded-lg border border-border bg-background py-1.5">
                          <div className="text-sm font-bold text-muted-foreground">
                            {activeConsensus.neutral}
                          </div>
                          <div className="font-sans text-[10px] text-muted-foreground">Neutral</div>
                        </div>
                      </div>
                    )}

                    {/* ATR Risk Calibration */}
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      <div className="rounded-xl border border-border bg-background p-2.5">
                        <div className="font-sans text-[10px] uppercase text-muted-foreground">
                          Entry
                        </div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                          {formatPrice(activeEntry)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-background p-2.5">
                        <div className="font-sans text-[10px] uppercase text-muted-foreground">
                          Risk : Reward
                        </div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                          {activePred?.risk_reward ? `1 : ${activePred.risk_reward}` : "—"}
                        </div>
                      </div>
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-2.5">
                        <div className="font-sans text-[10px] uppercase text-rose-500">
                          Stop Loss (1.5x)
                        </div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-rose-500">
                          {formatPrice(activeSl)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                        <div className="font-sans text-[10px] uppercase text-emerald-500">
                          Take Profit (2.0x)
                        </div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-emerald-500">
                          {formatPrice(activeTp)}
                        </div>
                      </div>
                    </div>

                    {/* Reference Timestamp & ATR Model Summary */}
                    {activePred ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-[11px] font-mono text-muted-foreground">
                        <span>ATR(14) · 1.5× SL / 2.0× TP</span>
                        <span className="inline-flex items-center gap-1 text-foreground shrink-0">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          {new Date(activePred.impact_time).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-500">
                        Balanced indicator reading — no token deducted.
                      </div>
                    )}
                  </div>

                  {/* Feedback + Telegram / Copy / Share / Clear Action Bar */}
                  {activePred ? (
                    <div className="border-t border-border pt-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <CopyBadge value={activePred.signal_id} label="ID" />
                        <div className="flex items-center gap-1.5">
                          <AppTooltip content="Mark helpful">
                            <button
                              type="button"
                              onClick={() =>
                                feedbackMutation.mutate({
                                  id: activePred.id,
                                  vote: feedback === "LIKE" ? "CLEAR" : "LIKE",
                                })
                              }
                              aria-label="Helpful analysis"
                              className={cn(
                                "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer",
                                feedback === "LIKE"
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                                  : "border-border bg-background text-muted-foreground hover:text-emerald-500"
                              )}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" /> Helpful
                            </button>
                          </AppTooltip>
                          <AppTooltip content="Mark unhelpful">
                            <button
                              type="button"
                              onClick={() =>
                                feedbackMutation.mutate({
                                  id: activePred.id,
                                  vote: feedback === "DISLIKE" ? "CLEAR" : "DISLIKE",
                                })
                              }
                              aria-label="Unhelpful analysis"
                              className={cn(
                                "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer",
                                feedback === "DISLIKE"
                                  ? "border-rose-500/40 bg-rose-500/15 text-rose-500"
                                  : "border-border bg-background text-muted-foreground hover:text-rose-500"
                              )}
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                            </button>
                          </AppTooltip>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={handleSendTelegram}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-surface-elevated cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" /> Telegram
                        </button>
                        <button
                          type="button"
                          onClick={handleCopySignal}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-surface-elevated cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={handleNativeShare}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-surface-elevated cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" /> Share
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSignalResponse(null);
                            setFeedback(null);
                          }}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/5 text-xs font-semibold text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" /> Clear
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-border pt-3.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSignalResponse(null);
                          setFeedback(null);
                        }}
                        className="w-full"
                      >
                        <X className="h-3.5 w-3.5" /> Clear Analysis
                      </Button>
                    </div>
                  )}
                </div>
              </section>

              {/* Technical Indicator Breakdown (Hairline Grid) */}
              {activeIndicators.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-foreground">
                      Technical Indicator Matrix
                    </h2>
                    <span className="font-mono text-xs text-muted-foreground">
                      {activeSymbol} · {activeTimeframe}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-border rounded-2xl overflow-hidden">
                    {activeIndicators.map((ind) => {
                      const entries = Object.entries(ind.values || {});
                      return (
                        <div
                          key={ind.key}
                          className="border-r border-b border-border bg-surface p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-foreground">{ind.name}</span>
                              <span
                                className={cn(
                                  "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase border shrink-0",
                                  ind.sentiment === "BULLISH"
                                    ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                                    : ind.sentiment === "BEARISH"
                                      ? "bg-rose-500/10 text-rose-500 border-rose-500/25"
                                      : "bg-background text-muted-foreground border-border"
                                )}
                              >
                                {ind.sentiment}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {ind.summary}
                            </p>
                          </div>

                          {entries.length > 0 && (
                            <div className="rounded-lg border border-border bg-background px-2.5 py-2 space-y-1">
                              {entries.map(([k, v]) => (
                                <div
                                  key={k}
                                  className="flex items-center justify-between gap-2 font-mono text-[11px]"
                                >
                                  <span className="text-muted-foreground">
                                    {METRIC_LABELS[k] || k}
                                  </span>
                                  <span className="font-semibold tabular-nums text-foreground">
                                    {formatMetricValue(v)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                              <span>Weight</span>
                              <span className="font-bold text-foreground">{ind.confidence}%</span>
                            </div>
                            <div className="h-1 w-full rounded-full bg-background overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  ind.sentiment === "BULLISH"
                                    ? "bg-emerald-500"
                                    : ind.sentiment === "BEARISH"
                                      ? "bg-rose-500"
                                      : "bg-zinc-500"
                                )}
                                style={{ width: `${ind.confidence}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Economic Calendar */}
        <EconomicCalendarPanel />
      </main>
    </div>
  );
}

function TerminalPageRoute() {
  const searchParams = useSearchParams();
  const initialSymbol = searchParams.get("symbol")?.trim().toUpperCase() || "";
  return <TerminalPageInner key={initialSymbol || "empty"} initialSymbol={initialSymbol} />;
}

export default function TerminalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <TerminalPageRoute />
    </Suspense>
  );
}
