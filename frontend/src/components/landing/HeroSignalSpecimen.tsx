"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE_OUT_EXPO } from "./MotionPrimitives";

interface SpecimenScenario {
  id: string;
  tabLabel: string;
  symbol: string;
  timeframe: string;
  direction: "UP" | "DOWN";
  confidence: number;
  entry: string;
  sl: string;
  tp: string;
  tally: string;
  sparkPath: string;
  entryY: number;
  tpY: number;
  slY: number;
  votes: { name: string; value: string; bias: "BULLISH" | "BEARISH" | "NEUTRAL" }[];
}

const SCENARIOS: SpecimenScenario[] = [
  {
    id: "eur",
    tabLabel: "EUR/USD",
    symbol: "EURUSD=X",
    timeframe: "M15",
    direction: "UP",
    confidence: 82,
    entry: "1.08420",
    sl: "1.08190",
    tp: "1.08725",
    tally: "5 Bullish · 0 Bearish · 3 Neutral",
    sparkPath:
      "M 4 58 L 28 54 L 54 59 L 82 48 L 112 50 L 140 39 L 172 41 L 204 29 L 236 31 L 268 18 L 296 14",
    entryY: 28,
    tpY: 11,
    slY: 50,
    votes: [
      { name: "RSI (14)", value: "31.4", bias: "BULLISH" },
      { name: "MACD (12,26,9)", value: "+0.0012", bias: "BULLISH" },
      { name: "EMA (10 / 20)", value: "10 > 20", bias: "BULLISH" },
      { name: "ADX (14)", value: "29.8", bias: "BULLISH" },
      { name: "Ichimoku Cloud", value: "Above Kumo", bias: "BULLISH" },
      { name: "Bollinger Bands", value: "Mid-Upper", bias: "NEUTRAL" },
    ],
  },
  {
    id: "gold",
    tabLabel: "XAU/USD",
    symbol: "GC=F",
    timeframe: "M15",
    direction: "UP",
    confidence: 86,
    entry: "2,648.40",
    sl: "2,639.10",
    tp: "2,660.80",
    tally: "6 Bullish · 0 Bearish · 2 Neutral",
    sparkPath:
      "M 4 56 L 32 52 L 60 46 L 90 49 L 120 39 L 150 35 L 180 38 L 210 25 L 240 21 L 270 15 L 296 10",
    entryY: 26,
    tpY: 9,
    slY: 48,
    votes: [
      { name: "EMA (10 / 20)", value: "10 > 20", bias: "BULLISH" },
      { name: "Bollinger Bands", value: "Upper Break", bias: "BULLISH" },
      { name: "ADX (14)", value: "36.4", bias: "BULLISH" },
      { name: "MACD (12,26,9)", value: "+3.84", bias: "BULLISH" },
      { name: "Ichimoku Cloud", value: "TK Cross", bias: "BULLISH" },
      { name: "ATR (14)", value: "Expanding", bias: "BULLISH" },
    ],
  },
  {
    id: "gbp",
    tabLabel: "GBP/USD",
    symbol: "GBPUSD=X",
    timeframe: "M5",
    direction: "DOWN",
    confidence: 78,
    entry: "1.26840",
    sl: "1.27060",
    tp: "1.26545",
    tally: "0 Bullish · 5 Bearish · 3 Neutral",
    sparkPath:
      "M 4 16 L 30 22 L 58 18 L 86 29 L 116 26 L 148 39 L 178 36 L 208 48 L 238 44 L 268 56 L 296 60",
    entryY: 42,
    tpY: 60,
    slY: 20,
    votes: [
      { name: "RSI (14)", value: "72.6", bias: "BEARISH" },
      { name: "MACD (12,26,9)", value: "-0.0016", bias: "BEARISH" },
      { name: "EMA (10 / 20)", value: "10 < 20", bias: "BEARISH" },
      { name: "Stochastic (14,3)", value: "83.9", bias: "BEARISH" },
      { name: "ATR (14)", value: "Expanding", bias: "BEARISH" },
      { name: "Ichimoku Cloud", value: "In Cloud", bias: "NEUTRAL" },
    ],
  },
];

const CYCLE_MS = 6500;

export function HeroSignalSpecimen() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SCENARIOS.length);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, [paused]);

  const current = SCENARIOS[activeIdx];
  const isUp = current.direction === "UP";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.14, ease: EASE_OUT_EXPO }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="rounded-2xl border border-border bg-surface shadow-2xl shadow-black/15 overflow-hidden relative"
    >
      {/* Subtle Auto-Cycle Progress Hairline */}
      <div className="h-[2px] w-full bg-surface-elevated overflow-hidden">
        <motion.div
          key={`${current.id}-${paused}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: paused ? 0 : 1 }}
          transition={{ duration: paused ? 0 : CYCLE_MS / 1000, ease: "linear" }}
          className="h-full origin-left bg-foreground/40"
        />
      </div>

      {/* Window Chrome + Interactive Scenario Switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 bg-surface-elevated/50">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-500/35" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-500/35" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-500/35" />
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
          {SCENARIOS.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={cn(
                "relative rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer",
                idx === activeIdx
                  ? "text-background"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {idx === activeIdx && (
                <motion.span
                  layoutId="specimen-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-foreground"
                />
              )}
              <span className="relative z-10">{sc.tabLabel}</span>
            </button>
          ))}
        </div>

        <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-500">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-65" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          {current.timeframe}
        </span>
      </div>

      {/* Animated Specimen Content */}
      <div className="p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="space-y-4"
          >
            {/* Market Bias Header */}
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {current.symbol} · {current.timeframe} Technical Bias
                </div>
                <div
                  className={cn(
                    "mt-1 inline-flex items-center gap-2 text-lg font-extrabold tracking-tight",
                    isUp ? "text-emerald-500" : "text-rose-500"
                  )}
                >
                  {isUp ? (
                    <TrendingUp className="h-5 w-5" />
                  ) : (
                    <TrendingDown className="h-5 w-5" />
                  )}
                  {isUp ? "BULLISH BIAS" : "BEARISH BIAS"}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Alignment
                </div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                  {current.confidence}%
                </div>
              </div>
            </div>

            {/* Animated Sparkline + ATR TP/SL Horizon */}
            <div className="rounded-xl border border-border bg-background px-3 py-2.5">
              <svg viewBox="0 0 300 70" className="w-full h-16 overflow-visible" aria-hidden="true">
                <line
                  x1="0"
                  y1={current.tpY}
                  x2="300"
                  y2={current.tpY}
                  stroke="#10b981"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line
                  x1="0"
                  y1={current.entryY}
                  x2="300"
                  y2={current.entryY}
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
                <line
                  x1="0"
                  y1={current.slY}
                  x2="300"
                  y2={current.slY}
                  stroke="#f43f5e"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <motion.path
                  d={current.sparkPath}
                  fill="none"
                  stroke={isUp ? "#10b981" : "#f43f5e"}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.75, ease: EASE_OUT_EXPO }}
                />
              </svg>
            </div>

            {/* ATR Reference Levels */}
            <div className="grid grid-cols-3 gap-2 font-mono text-xs">
              <div className="rounded-lg border border-border bg-background p-2.5">
                <div className="font-sans text-[10px] text-muted-foreground">Reference</div>
                <div className="mt-0.5 font-bold tabular-nums">{current.entry}</div>
              </div>
              <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-2.5">
                <div className="font-sans text-[10px] text-rose-500">Stop Loss</div>
                <div className="mt-0.5 font-bold tabular-nums text-rose-500">{current.sl}</div>
              </div>
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                <div className="font-sans text-[10px] text-emerald-500">Take Profit</div>
                <div className="mt-0.5 font-bold tabular-nums text-emerald-500">{current.tp}</div>
              </div>
            </div>

            {/* Staggered Indicator Breakdown */}
            <div className="rounded-xl border border-border bg-background divide-y divide-border text-xs overflow-hidden">
              {current.votes.map((v, idx) => (
                <motion.div
                  key={v.name}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.28, delay: 0.06 + idx * 0.04, ease: EASE_OUT_EXPO }}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <span className="font-medium text-foreground">{v.name}</span>
                  <div className="flex items-center gap-2.5 font-mono">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {v.value}
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-bold w-14 text-right",
                        v.bias === "BULLISH"
                          ? "text-emerald-500"
                          : v.bias === "BEARISH"
                            ? "text-rose-500"
                            : "text-muted-foreground"
                      )}
                    >
                      {v.bias}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground pt-0.5">
              <span>{current.tally}</span>
              <span>ATR 1.5× SL · 2.0× TP</span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
