"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  ChartCandlestick,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { BrandLogo } from "@/components/BrandLogo";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { AppTooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  EASE_OUT_EXPO,
  FadeInView,
  FintechMotionRoot,
  SpotlightBentoCard,
} from "@/components/landing/MotionPrimitives";
import { HeroSignalSpecimen } from "@/components/landing/HeroSignalSpecimen";
import { MarketRibbon } from "@/components/landing/MarketRibbon";
import { MobileAppMockup } from "@/components/landing/MobileAppMockup";
import { accountApi, billingApi } from "@/lib/api";
import { useAuth } from "@/components/providers";
import { cn, formatUsdt } from "@/lib/utils";

const INDICATOR_SPECS = [
  {
    code: "RSI(14)",
    name: "Relative Strength Index",
    desc: "Wilder-smoothed momentum gauge spotting overbought (>70) and oversold (<30) reversals.",
  },
  {
    code: "MACD(12,26,9)",
    name: "MACD Histogram",
    desc: "Fast/slow EMA divergence and signal-line crossovers measuring trend impulse.",
  },
  {
    code: "BB(20, 2σ)",
    name: "Bollinger Bands",
    desc: "Two-sigma volatility envelope flagging channel squeezes and price breakouts.",
  },
  {
    code: "ADX(14)",
    name: "Average Directional Index",
    desc: "Trend-strength filter suppressing low-conviction sideways markets below 25.",
  },
  {
    code: "STOCH(14,3,3)",
    name: "Stochastic Oscillator",
    desc: "Smoothed %K/%D crossovers confirming turns near session range extremes.",
  },
  {
    code: "EMA(10/20)",
    name: "EMA Ribbon Crossover",
    desc: "Short-term exponential average slope confirmed against the latest candle close.",
  },
  {
    code: "ATR(14)",
    name: "Average True Range",
    desc: "Volatility-scaled 1.5× Stop-Loss and 2.0× Take-Profit level calibration.",
  },
  {
    code: "ICHIMOKU(9,26,52)",
    name: "Ichimoku Kumo Cloud",
    desc: "Cloud breakout bias paired with Tenkan-sen / Kijun-sen alignment.",
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Create your account",
    desc: "Start with 10 free analysis tokens, or explore the workspace with our demo login.",
  },
  {
    num: "02",
    title: "Select asset & timeframe",
    desc: "Open Forex, Stocks, Crypto, or Commodities across 5m, 15m, and 1h.",
  },
  {
    num: "03",
    title: "Run consensus analysis",
    desc: "Review directional bias, indicator breakdown, and ATR stop-loss and take-profit levels.",
  },
  {
    num: "04",
    title: "Plan with macro context",
    desc: "Check upcoming economic calendar releases and track past analyses in your portal.",
  },
];

const FAQS = [
  {
    q: "How does the consensus analysis model work?",
    a: "Each scan evaluates live candle data across our suite of momentum, trend, and volatility indicators simultaneously. It reports directional bias only when a clear majority aligns — neutral readings never deduct a token.",
  },
  {
    q: "Does BinaryFusion execute trades automatically?",
    a: "No. BinaryFusion is a market analysis assistant. It provides structured technical bias, indicator readings, ATR stop-loss and take-profit levels, and macro calendar data while you make every trade decision yourself.",
  },
  {
    q: "How are Stop-Loss and Take-Profit levels calculated?",
    a: "Reference levels are calculated from the 14-period Average True Range (ATR) on your selected timeframe — setting Stop-Loss at 1.5× ATR and Take-Profit at 2.0× ATR for a consistent 1:1.33 risk-to-reward framework.",
  },
  {
    q: "How do I upgrade to Premium Pro?",
    a: "Fund your USDT wallet via NOWPayments (USDT BEP-20) or submit a zero-fee Binance Pay transfer verified by our team. No credit card is required.",
  },
  {
    q: "Is an Android app available?",
    a: "Yes. Our official Android APK is published openly on GitHub Releases so you can review market analyses and levels on mobile.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [qrOpen, setQrOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");

  const { data: billingConfig } = useQuery({
    queryKey: ["public-billing-config"],
    queryFn: billingApi.getConfig,
    staleTime: 120_000,
  });

  const newsletterMutation = useMutation({
    mutationFn: () => accountApi.subscribeNewsletter(newsletterEmail.trim()),
    onSuccess: (res) => {
      toast.success(res.detail);
      setNewsletterEmail("");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Subscription failed"),
  });

  const sub = billingConfig?.subscription;
  const effectivePrice = sub ? formatUsdt(sub.effective_price) : "5.00";
  const regularPrice = sub ? formatUsdt(sub.price) : "10.00";
  const isDiscounted = sub?.is_discounted ?? true;

  return (
    <FintechMotionRoot>
      <div className="min-h-screen flex flex-col bg-background text-foreground">
        <Navbar transparentOnTop />

        <main className="flex-1">
          {/* ─── Asymmetric Editorial Hero ─── */}
          <section className="relative border-b border-border overflow-hidden">
            {/* Layer 1: Pure Monochrome Platinum / Daylight Studio Light Behind Grid */}
            <div
              aria-hidden="true"
              className="bf-hero-studio-light pointer-events-none absolute inset-0"
            />

            {/* Layer 2: Shared Masked Architectural Hairline Grid + Pixel-Aligned Laser Pulses */}
            <div
              aria-hidden="true"
              className="bf-grid-stage pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_85%_80%_at_50%_24%,black_34%,transparent_90%)]"
            >
              <div className="bf-hairline-grid absolute inset-0 opacity-75 dark:opacity-85" />
              {/* Horizontal lasers locked to exact 64px grid rows (2*64=128px, 6*64=384px) */}
              <div className="bf-laser-x-ltr absolute top-[128px] left-0 h-px w-44" />
              <div
                className="bf-laser-x-rtl absolute top-[384px] left-0 h-px w-40"
                style={{ animationDelay: "3.8s" }}
              />
              {/* Vertical lasers locked to exact 64px grid columns (4*64=256px, 11*64=704px) */}
              <div
                className="bf-laser-y-ttb absolute top-0 left-[256px] w-px h-36"
                style={{ animationDelay: "1.4s" }}
              />
              <div
                className="bf-laser-y-ttb-slow absolute top-0 left-[704px] w-px h-36"
                style={{ animationDelay: "5.1s" }}
              />
            </div>

            <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-28 pb-16 sm:pt-36 sm:pb-24 lg:pt-40 lg:pb-28">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
                {/* Left: Staggered Editorial Copy */}
                <div className="lg:col-span-7">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                    className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground mb-6"
                  >
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span>Forex &amp; Multi-Asset Analysis · v2.0</span>
                  </motion.div>

                  <motion.h1
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.06, ease: EASE_OUT_EXPO }}
                    className="text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold tracking-[-0.035em] leading-[1.04] text-foreground"
                  >
                    Technical market analysis, distilled into clear levels.
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT_EXPO }}
                    className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed"
                  >
                    Built for active traders. BinaryFusion combines multiple technical models and
                    market analytics across live Forex, Stocks, Crypto, and Commodities charts to
                    outline market direction with ATR stop-loss and take-profit levels.
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.22, ease: EASE_OUT_EXPO }}
                    className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                  >
                    <Link
                      href={user ? "/terminal" : "/register"}
                      className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-foreground px-5 text-sm font-semibold text-background hover:opacity-90 active:scale-[0.99] transition-all"
                    >
                      <ChartCandlestick className="h-4 w-4" />
                      {user ? "Open Market Terminal" : "Start Free Analysis"}
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                    <Link
                      href="/login"
                      className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-foreground hover:bg-surface-elevated active:scale-[0.99] transition-all"
                    >
                      Try Demo Account
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </motion.div>

                  {/* Precision Telemetry Strip */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.3, ease: EASE_OUT_EXPO }}
                    className="mt-10 grid grid-cols-3 gap-6 border-t border-border pt-6 max-w-lg"
                  >
                    <div>
                      <div className="font-mono text-xl font-bold text-foreground">Multi-model</div>
                      <div className="text-xs text-muted-foreground mt-0.5">Technical consensus</div>
                    </div>
                    <div>
                      <div className="font-mono text-xl font-bold tabular-nums text-foreground">1:1.33</div>
                      <div className="text-xs text-muted-foreground mt-0.5">ATR risk profile</div>
                    </div>
                    <div>
                      <div className="font-mono text-xl font-bold tabular-nums text-foreground">0 burn</div>
                      <div className="text-xs text-muted-foreground mt-0.5">On neutral readings</div>
                    </div>
                  </motion.div>
                </div>

                {/* Right: Live-Cycling Interactive Signal Terminal Specimen */}
                <div className="lg:col-span-5">
                  <HeroSignalSpecimen />
                </div>
              </div>
            </div>
          </section>

          {/* ─── Seamless Global Market Ticker Strip ─── */}
          <MarketRibbon />

          {/* ─── Technical Indicator Suite Grid (Cursor Spotlight) ─── */}
          <section id="algorithm" className="scroll-mt-14 border-b border-border py-20 sm:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <FadeInView className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                <div className="max-w-xl">
                  <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
                    Core Technology
                  </p>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
                    Multiple indicators. One weighted consensus.
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground max-w-md">
                  Single indicators fail in choppy markets. Every scan evaluates our technical
                  indicator suite together before surfacing a directional bias.
                </p>
              </FadeInView>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-border rounded-2xl overflow-hidden">
                {INDICATOR_SPECS.map((ind, idx) => (
                  <SpotlightBentoCard key={ind.code} index={idx}>
                    <div className="font-mono text-[11px] font-bold text-foreground bg-surface-elevated border border-border rounded px-2 py-0.5 inline-block mb-4 transition-transform duration-200 group-hover:-translate-y-0.5">
                      {ind.code}
                    </div>
                    <h3 className="text-sm font-bold text-foreground">{ind.name}</h3>
                    <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{ind.desc}</p>
                  </SpotlightBentoCard>
                ))}
              </div>
            </div>
          </section>

          {/* ─── How It Works (Animated Horizontal Rail) ─── */}
          <section id="workflow" className="scroll-mt-14 border-b border-border py-20 sm:py-24 bg-surface/35">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <FadeInView className="max-w-xl mb-14">
                <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  Workflow
                </p>
                <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
                  From symbol lookup to calibrated setup in four steps.
                </h2>
              </FadeInView>

              <div className="relative">
                {/* Animated Connecting Hairline Beam (Desktop) */}
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
                  aria-hidden="true"
                  className="hidden lg:block origin-left absolute top-0 left-0 right-0 h-px bg-foreground/25"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                  {WORKFLOW_STEPS.map((s, idx) => (
                    <motion.div
                      key={s.num}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{ duration: 0.48, delay: idx * 0.09, ease: EASE_OUT_EXPO }}
                      className="border-t border-border lg:border-t-0 pt-5 relative"
                    >
                      <span
                        aria-hidden="true"
                        className="hidden lg:block absolute -top-[4px] left-0 h-2 w-2 rounded-full bg-foreground ring-4 ring-background"
                      />
                      <div className="font-mono text-xs font-bold text-muted-foreground">{s.num}</div>
                      <h3 className="mt-3 text-base font-bold text-foreground">{s.title}</h3>
                      <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {s.desc}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ─── Android Mobile App Showcase ─── */}
          <section id="mobile-app" className="scroll-mt-14 border-b border-border py-20 sm:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <FadeInView className="lg:col-span-7">
                  <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
                    Mobile Release · Android
                  </p>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-tight">
                    Take your market analysis workspace anywhere.
                  </h2>
                  <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-xl leading-relaxed">
                    Review technical direction, ATR stop-loss and take-profit levels, and your
                    account balance on our dedicated Android client.
                  </p>

                  <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <a
                      href="https://github.com/ArkaKarmoker/BinaryFusion-Android/releases/download/v1.0.0/BinaryFusion.apk"
                      className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-foreground px-5 text-sm font-semibold text-background hover:opacity-90 active:scale-[0.99] transition-all"
                    >
                      <Download className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5" />
                      Download Android APK (v1.0)
                    </a>
                    <div className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-xs font-medium text-muted-foreground opacity-70 cursor-not-allowed">
                      <Smartphone className="h-4 w-4" />
                      Google Play — Coming Soon
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                    <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>
                      Openly distributed via{" "}
                      <a
                        href="https://github.com/ArkaKarmoker/BinaryFusion-Android"
                        target="_blank"
                        rel="noreferrer"
                        className="text-foreground underline underline-offset-4 hover:opacity-80"
                      >
                        GitHub Releases
                      </a>{" "}
                      for transparency and verification.
                    </span>
                  </div>
                </FadeInView>

                {/* Realistic Theme-Adaptive Smartphone Mockup */}
                <div className="lg:col-span-5">
                  <MobileAppMockup />
                </div>
              </div>
            </div>
          </section>

          {/* ─── Pricing ─── */}
          <section id="pricing" className="scroll-mt-14 border-b border-border py-20 sm:py-24 bg-surface/35">
            <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
              <FadeInView className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
                    Pricing
                  </p>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
                    Straightforward token plans.
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  USDT settled · Instant activation · No credit card required.
                </p>
              </FadeInView>

              <FadeInView delay={0.08}>
                <div className="grid grid-cols-1 md:grid-cols-2 border border-border rounded-2xl overflow-hidden bg-background">
                  {/* Starter */}
                  <div className="p-8 sm:p-10 flex flex-col border-b md:border-b-0 md:border-r border-border transition-colors hover:bg-surface/30">
                    <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                      Free Tier
                    </div>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-mono text-4xl font-extrabold tabular-nums">$0</span>
                      <span className="text-xs text-muted-foreground">/ forever</span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Explore live TradingView charts and our multi-indicator consensus engine.
                    </p>

                    <ul className="mt-7 space-y-3 text-xs sm:text-sm text-muted-foreground flex-1">
                      {[
                        `${sub?.free_tier_tokens ?? 10} analysis tokens included`,
                        "Interactive TradingView candlestick charts",
                        "Full multi-indicator consensus & ATR levels",
                        "Live economic calendar in local time",
                        "Searchable analysis history & review logs",
                      ].map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={user ? "/terminal" : "/register"}
                      className="mt-8 inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface text-xs font-semibold text-foreground hover:bg-surface-elevated transition-colors"
                    >
                      {user ? "Open Terminal" : "Start for Free"}
                    </Link>
                  </div>

                  {/* Premium Pro */}
                  <div className="p-8 sm:p-10 flex flex-col bg-surface/60">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-wider text-foreground font-bold">
                        Premium Pro
                      </span>
                      {isDiscounted && Number(effectivePrice) < Number(regularPrice) && (
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider rounded border border-amber-500/30 bg-amber-500/10 text-amber-500 px-2 py-0.5">
                          Discount Active
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="font-mono text-4xl font-extrabold tabular-nums">
                        ${effectivePrice}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        USDT / {sub?.duration_days ?? 30}d
                      </span>
                      {isDiscounted && Number(effectivePrice) < Number(regularPrice) && (
                        <span className="font-mono text-sm line-through text-muted-foreground/60">
                          ${regularPrice}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      High-volume token allocation, auto-refill automation, and PDF billing receipts.
                    </p>

                    <ul className="mt-7 space-y-3 text-xs sm:text-sm text-foreground flex-1">
                      {[
                        `${sub?.premium_tier_tokens ?? 100} analysis tokens per cycle`,
                        "Auto-renew & auto-refill from USDT wallet",
                        "NOWPayments crypto & Binance Pay deposits",
                        "Shareable analysis notes & AI synthesis",
                        "Downloadable PDF receipts & direct ticket support",
                      ].map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={user ? "/dashboard/billing" : "/register"}
                      className="group mt-8 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-foreground text-xs font-semibold text-background hover:opacity-90 transition-opacity"
                    >
                      {user ? "Upgrade in Billing" : "Upgrade to Premium"}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              </FadeInView>

              {/* Verified Crypto Settlement Strip */}
              <FadeInView delay={0.14}>
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-border bg-background px-5 py-4">
                  <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                    <Lock className="h-4 w-4 text-foreground shrink-0" />
                    <span>Settled in USDT via Binance Pay &amp; NOWPayments HMAC-SHA512 IPN.</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <img
                      src="/images/binance_logo.jpg"
                      alt="Binance Pay"
                      className="h-7 w-auto rounded object-contain"
                    />
                    <img
                      src="/images/nowpayments_logo.png"
                      alt="NOWPayments"
                      className="h-7 w-auto rounded bg-zinc-950 px-2 py-1 object-contain"
                    />
                    <img src="/images/usdt.png" alt="USDT" className="h-6 w-6 object-contain" />
                  </div>
                </div>
              </FadeInView>
            </div>
          </section>

          {/* ─── Editorial 2-Column FAQ with Smooth Accordion ─── */}
          <section id="faq" className="scroll-mt-14 border-b border-border py-20 sm:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <FadeInView className="lg:col-span-4">
                  <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
                    FAQ
                  </p>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-[-0.03em]">
                    Common questions, direct answers.
                  </h2>
                  <p className="mt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    Still have questions about tokens, crypto deposits, or the trading engine? Reach
                    us anytime via Support Tickets or Telegram.
                  </p>
                </FadeInView>

                <FadeInView delay={0.08} className="lg:col-span-8 divide-y divide-border border-y border-border">
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-4 py-5 text-left text-sm font-semibold text-foreground hover:opacity-80 transition-opacity cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200",
                              isOpen && "rotate-180"
                            )}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                              className="overflow-hidden"
                            >
                              <p className="pb-5 text-xs sm:text-sm text-muted-foreground leading-relaxed pr-8">
                                {item.a}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </FadeInView>
              </div>
            </div>
          </section>

          {/* ─── Working Newsletter Subscription ─── */}
          <section id="newsletter" className="border-b border-border py-16 sm:py-20 bg-surface/35">
            <FadeInView className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
              <div className="relative overflow-hidden rounded-2xl border border-foreground/15 bg-surface p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                {/* Subtle Monochrome Overhead Sheen + Radial-Masked Dot Matrix */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_80%_at_72%_0%,rgba(9,9,11,0.035),transparent_70%)] dark:bg-[radial-gradient(ellipse_65%_80%_at_72%_0%,rgba(255,255,255,0.075),transparent_70%)]"
                />
                <div
                  aria-hidden="true"
                  className="bf-dot-pattern pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_82%_90%_at_68%_50%,black_24%,transparent_92%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-foreground/30 to-transparent"
                />

                <div className="relative max-w-md">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    Release Notes &amp; Insights
                  </p>
                  <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-[-0.025em]">
                    Stay updated on engine releases.
                  </h2>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Algorithm upgrades, new market feeds, and discount windows — zero spam.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    newsletterMutation.mutate();
                  }}
                  className="relative flex flex-col sm:flex-row gap-2.5 w-full md:w-auto"
                >
                  <Input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="sm:w-64 bg-background/90 backdrop-blur-xs"
                  />
                  <Button
                    type="submit"
                    size="md"
                    disabled={newsletterMutation.isPending}
                    className="whitespace-nowrap"
                  >
                    {newsletterMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" />
                    )}
                    Subscribe
                  </Button>
                </form>
              </div>
            </FadeInView>
          </section>
        </main>

        {/* ─── Community & Legal Footer ─── */}
        <footer className="bg-surface/40 pt-14 pb-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-border">
              <div className="col-span-2 md:col-span-2 space-y-3">
                <BrandLogo href="/" size="sm" />
                <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                  Technical market analysis for Forex and global markets with ATR risk levels and
                  live macro calendar tracking.
                </p>
                <p className="text-xs font-mono text-muted-foreground">support@binaryfusion.trade</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-foreground">
                  Product
                </h4>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li>
                    <Link href="/terminal" className="hover:text-foreground">
                      Market Terminal
                    </Link>
                  </li>
                  <li>
                    <Link href="/#algorithm" className="hover:text-foreground">
                      Indicator Suite
                    </Link>
                  </li>
                  <li>
                    <Link href="/#mobile-app" className="hover:text-foreground">
                      Android APK
                    </Link>
                  </li>
                  <li>
                    <Link href="/#pricing" className="hover:text-foreground">
                      Pricing
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-foreground">
                  Community
                </h4>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li>
                    <a
                      href="https://t.me/BinaryFusion_trade"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Telegram <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.youtube.com/@BinaryFusion_trade"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      YouTube <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.instagram.com/binaryfusion.trade"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Instagram <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://x.com/BinaryFusion_"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      X (Twitter) <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-foreground">
                  Telegram QR
                </h4>
                <AppTooltip content="Enlarge Telegram QR">
                  <button
                    type="button"
                    onClick={() => setQrOpen(true)}
                    className="group inline-flex flex-col items-start gap-2 cursor-pointer"
                  >
                    <div className="rounded-xl overflow-hidden ring-1 ring-border group-hover:scale-105 transition-transform">
                      <img
                        src="/images/BinaryFusion_trade.png"
                        alt="BinaryFusion Telegram QR"
                        className="h-24 w-24 object-cover block"
                      />
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground group-hover:text-foreground">
                      <QrCode className="h-3 w-3" /> Click to zoom
                    </span>
                  </button>
                </AppTooltip>
              </div>
            </div>

            <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
              <p>
                © {new Date().getFullYear()} BinaryFusion · Engineered by{" "}
                <a
                  href="https://github.com/ArkaKarmoker"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-foreground hover:underline"
                >
                  Arka Karmoker
                </a>
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <Link href="/terms" className="hover:text-foreground">
                  Terms of Service
                </Link>
                <Link href="/privacy" className="hover:text-foreground">
                  Privacy Policy
                </Link>
                <Link href="/terms#section-9" className="hover:text-foreground">
                  Risk Disclosure
                </Link>
                {process.env.NEXT_PUBLIC_API_DOCS_URL && (
                  <a
                    href={process.env.NEXT_PUBLIC_API_DOCS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-foreground font-mono"
                  >
                    API Docs
                  </a>
                )}
              </div>
            </div>

            <p className="mt-6 text-center text-[11px] text-muted-foreground/70 max-w-2xl mx-auto">
              BinaryFusion provides technical analysis tools for informational purposes and does not
              constitute financial or investment advice.
            </p>
          </div>
        </footer>

        {/* Zoomable Telegram QR Modal */}
        <ResponsiveModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          title="Join BinaryFusion Community"
          subtitle="Scan the QR code or open our official Telegram channel"
          maxWidth="max-w-sm"
        >
          <div className="flex flex-col items-center gap-5">
            <div className="rounded-2xl overflow-hidden ring-1 ring-border shadow-lg">
              <img
                src="/images/BinaryFusion_trade.png"
                alt="BinaryFusion Telegram QR Large"
                className="h-64 w-64 object-cover block"
              />
            </div>
            <a
              href="https://t.me/BinaryFusion_trade"
              target="_blank"
              rel="noreferrer"
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-foreground text-xs font-semibold text-background hover:opacity-90"
            >
              Open @BinaryFusion_trade
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </ResponsiveModal>
      </div>
    </FintechMotionRoot>
  );
}
