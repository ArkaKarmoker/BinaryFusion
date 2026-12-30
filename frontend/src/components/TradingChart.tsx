"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  type IChartApi,
  type UTCTimestamp,
  createChart,
} from "lightweight-charts";
import {
  Activity,
  Clock,
  Layers,
  LocateFixed,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ChartPayload } from "@/lib/types";
import { AppTooltip } from "@/components/ui/tooltip";
import { cn, formatPrice } from "@/lib/utils";

const DEFAULT_VISIBLE_BARS = 88;
const CHART_RIGHT_OFFSET = 24;
const RSI_PANE_HEIGHT = 118;

interface TradingChartProps {
  symbol: string;
  timeframe: string;
  dataSource?: string;
  chartData: ChartPayload | null;
  entryPrice?: number | null;
  stopLoss?: number | null;
  takeProfit?: number | null;
  height?: number;
  loading?: boolean;
  compact?: boolean;
}

export function TradingChart({
  symbol,
  timeframe,
  dataSource,
  chartData,
  entryPrice,
  stopLoss,
  takeProfit,
  height = 440,
  loading = false,
  compact = false,
}: TradingChartProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const chartApiRef = useRef<IChartApi | null>(null);
  const rsiChartApiRef = useRef<IChartApi | null>(null);

  const [showEma, setShowEma] = useState(true);
  const [showRsi, setShowRsi] = useState(false);
  const [timeMode, setTimeMode] = useState<"local" | "utc">("local");
  const [clock, setClock] = useState("");
  const [hoverOhlc, setHoverOhlc] = useState<{
    open: number;
    high: number;
    low: number;
    close: number;
  } | null>(null);
  const [hoverRsi, setHoverRsi] = useState<number | null>(null);

  const hasRsiData = Boolean(chartData?.rsi && chartData.rsi.length > 0);
  const rsiVisible = showRsi && hasRsiData && !compact;

  // Live clock
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      if (timeMode === "utc") {
        setClock(`${now.toISOString().slice(11, 19)} UTC`);
      } else {
        const offMin = -now.getTimezoneOffset();
        const sign = offMin >= 0 ? "+" : "-";
        const hrs = Math.floor(Math.abs(offMin) / 60);
        setClock(`${now.toTimeString().slice(0, 8)} UTC${sign}${hrs}`);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [timeMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !chartData || chartData.candles.length === 0) return;

    const isDark = resolvedTheme !== "light";
    const bg = isDark ? "#111114" : "#ffffff";
    const textColor = isDark ? "#a1a1aa" : "#52525b";
    const gridColor = isDark ? "rgba(255,255,255,0.045)" : "rgba(9,9,11,0.05)";
    const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(9,9,11,0.1)";
    const crosshairColor = isDark ? "rgba(148,163,184,0.35)" : "rgba(71,85,105,0.35)";
    const labelBg = isDark ? "#27272a" : "#18181b";

    const formatCrosshairTime = (time: number) => {
      const d = new Date(time * 1000);
      if (timeMode === "utc") {
        const mon = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
        const day = String(d.getUTCDate()).padStart(2, "0");
        const hh = String(d.getUTCHours()).padStart(2, "0");
        const mm = String(d.getUTCMinutes()).padStart(2, "0");
        return `${mon} ${day}, ${hh}:${mm} UTC`;
      }
      return d.toLocaleString([], {
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    };

    const sharedInteraction = {
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        mouseWheel: true,
        pinch: true,
        axisPressedMouseMove: {
          time: true,
          price: true,
        },
        axisDoubleClickReset: {
          time: true,
          price: true,
        },
      },
    };

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor,
        fontFamily: "var(--font-jetbrains-mono), monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: crosshairColor,
          style: LineStyle.Dashed,
          labelBackgroundColor: labelBg,
        },
        horzLine: {
          color: crosshairColor,
          style: LineStyle.Dashed,
          labelBackgroundColor: labelBg,
        },
      },
      rightPriceScale: {
        borderColor,
        minimumWidth: 76,
        scaleMargins: { top: 0.12, bottom: 0.12 },
      },
      timeScale: {
        borderColor,
        visible: !rsiVisible,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: CHART_RIGHT_OFFSET,
        fixLeftEdge: true,
        barSpacing: 8,
        minBarSpacing: 1.5,
      },
      localization: {
        timeFormatter: formatCrosshairTime,
      },
      ...sharedInteraction,
    });

    chartApiRef.current = chart;

    const isJpyForex = symbol.toUpperCase().includes("JPY");
    const lastPrice = chartData.last_price;
    const priceFormat =
      lastPrice > 0 && lastPrice < 10
        ? { type: "price" as const, precision: 5, minMove: 0.00001 }
        : isJpyForex
          ? { type: "price" as const, precision: 3, minMove: 0.001 }
          : { type: "price" as const, precision: 2, minMove: 0.01 };

    const hasEntryLine = Boolean(entryPrice && Number.isFinite(entryPrice));

    const candleSeries = chart.addCandlestickSeries({
      upColor: "#10b981",
      downColor: "#f43f5e",
      borderUpColor: "#10b981",
      borderDownColor: "#f43f5e",
      wickUpColor: "#10b981",
      wickDownColor: "#f43f5e",
      lastValueVisible: !hasEntryLine,
      priceLineVisible: !hasEntryLine,
      priceFormat,
    });

    const mappedCandles = chartData.candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
    candleSeries.setData(mappedCandles);

    // Thin EMA 10 / 20 lines with zero chart/axis title labels
    if (showEma && chartData.ema_fast.length > 0) {
      const emaFastSeries = chart.addLineSeries({
        color: "#3b82f6",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat,
      });
      emaFastSeries.setData(
        chartData.ema_fast.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    }

    if (showEma && chartData.ema_slow.length > 0) {
      const emaSlowSeries = chart.addLineSeries({
        color: "#f59e0b",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat,
      });
      emaSlowSeries.setData(
        chartData.ema_slow.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
      );
    }

    // Signal Price Lines (Entry / TP / SL)
    if (entryPrice && Number.isFinite(entryPrice)) {
      candleSeries.createPriceLine({
        price: entryPrice,
        color: isDark ? "rgba(161, 161, 170, 0.8)" : "rgba(82, 82, 91, 0.8)",
        lineWidth: 1,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "ENTRY",
      });
    }
    if (takeProfit && Number.isFinite(takeProfit)) {
      candleSeries.createPriceLine({
        price: takeProfit,
        color: "#10b981",
        lineWidth: 1,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "TAKE PROFIT",
      });
    }
    if (stopLoss && Number.isFinite(stopLoss)) {
      candleSeries.createPriceLine({
        price: stopLoss,
        color: "#f43f5e",
        lineWidth: 1,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "STOP LOSS",
      });
    }

    // Optional Synced RSI (14) Sub-Pane
    let rsiChart: IChartApi | null = null;
    const rsiMap = new Map<number, number>();
    if (rsiVisible && rsiContainerRef.current && chartData.rsi && chartData.rsi.length > 0) {
      rsiChart = createChart(rsiContainerRef.current, {
        autoSize: true,
        layout: {
          background: { type: ColorType.Solid, color: bg },
          textColor,
          fontFamily: "var(--font-jetbrains-mono), monospace",
          fontSize: 10,
        },
        grid: {
          vertLines: { color: gridColor },
          horzLines: { visible: false },
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: {
            color: crosshairColor,
            style: LineStyle.Dashed,
            labelBackgroundColor: labelBg,
          },
          horzLine: {
            color: crosshairColor,
            style: LineStyle.Dashed,
            labelBackgroundColor: labelBg,
          },
        },
        rightPriceScale: {
          borderColor,
          minimumWidth: 76,
          scaleMargins: { top: 0.14, bottom: 0.14 },
        },
        timeScale: {
          borderColor,
          visible: true,
          timeVisible: true,
          secondsVisible: false,
          rightOffset: CHART_RIGHT_OFFSET,
          fixLeftEdge: true,
          barSpacing: 8,
          minBarSpacing: 1.5,
        },
        localization: {
          timeFormatter: formatCrosshairTime,
        },
        ...sharedInteraction,
      });

      rsiChartApiRef.current = rsiChart;

      const rsiSeries = rsiChart.addLineSeries({
        color: isDark ? "#e4e4e7" : "#27272a",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: true,
        priceFormat: { type: "price", precision: 1, minMove: 0.1 },
        autoscaleInfoProvider: () => ({
          priceRange: { minValue: 10, maxValue: 90 },
        }),
      });

      const mappedRsi = chartData.rsi.map((p) => {
        rsiMap.set(p.time, p.value);
        return { time: p.time as UTCTimestamp, value: p.value };
      });
      rsiSeries.setData(mappedRsi);

      // Overbought (70), Midline (50), Oversold (30) guides
      rsiSeries.createPriceLine({
        price: 70,
        color: "rgba(244, 63, 94, 0.55)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "",
      });
      rsiSeries.createPriceLine({
        price: 50,
        color: isDark ? "rgba(255,255,255,0.12)" : "rgba(9,9,11,0.12)",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
        title: "",
      });
      rsiSeries.createPriceLine({
        price: 30,
        color: "rgba(16, 185, 129, 0.55)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "",
      });

      rsiChart.subscribeCrosshairMove((param) => {
        if (!param.time) {
          setHoverRsi(null);
          return;
        }
        const v = rsiMap.get(Number(param.time));
        if (typeof v === "number") setHoverRsi(v);
      });
    }

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverOhlc(null);
        setHoverRsi(null);
        return;
      }
      const d = param.seriesData.get(candleSeries) as
        | { open: number; high: number; low: number; close: number }
        | undefined;
      if (d && typeof d.close === "number") {
        setHoverOhlc(d);
      }
      const rVal = rsiMap.get(Number(param.time));
      if (typeof rVal === "number") {
        setHoverRsi(rVal);
      }
    });

    // Bounded scroll: left edge locked at index 0; right edge stops cleanly when latest candle reaches chart center (50%)
    const totalBars = mappedCandles.length;
    let isSyncing = false;

    const clampRange = (range: { from: number; to: number }) => {
      const span = Math.max(range.to - range.from, 10);
      const maxRight = totalBars - 1 + Math.max(CHART_RIGHT_OFFSET, span * 0.5);
      let nextFrom = range.from;
      let nextTo = range.to;
      let changed = false;

      if (nextTo > maxRight + 0.05) {
        nextTo = maxRight;
        nextFrom = Math.max(0, nextTo - span);
        changed = true;
      }
      if (nextFrom < -0.05) {
        nextFrom = 0;
        nextTo = Math.min(maxRight, nextFrom + span);
        changed = true;
      }
      return { from: nextFrom, to: nextTo, changed };
    };

    const handleMainRangeChange = (range: { from: number; to: number } | null) => {
      if (!range || isSyncing) return;
      isSyncing = true;
      const clamped = clampRange(range);
      if (clamped.changed) {
        chart.timeScale().setVisibleLogicalRange({ from: clamped.from, to: clamped.to });
      }
      if (rsiChart) {
        rsiChart.timeScale().setVisibleLogicalRange({ from: clamped.from, to: clamped.to });
      }
      isSyncing = false;
    };

    const handleRsiRangeChange = (range: { from: number; to: number } | null) => {
      if (!range || isSyncing || !rsiChart) return;
      isSyncing = true;
      const clamped = clampRange(range);
      if (clamped.changed) {
        rsiChart.timeScale().setVisibleLogicalRange({ from: clamped.from, to: clamped.to });
      }
      chart.timeScale().setVisibleLogicalRange({ from: clamped.from, to: clamped.to });
      isSyncing = false;
    };

    chart.timeScale().subscribeVisibleLogicalRangeChange(handleMainRangeChange);
    if (rsiChart) {
      rsiChart.timeScale().subscribeVisibleLogicalRangeChange(handleRsiRangeChange);
    }

    if (totalBars > DEFAULT_VISIBLE_BARS) {
      const initialRange = {
        from: totalBars - DEFAULT_VISIBLE_BARS,
        to: totalBars - 1 + CHART_RIGHT_OFFSET,
      };
      chart.timeScale().setVisibleLogicalRange(initialRange);
      if (rsiChart) rsiChart.timeScale().setVisibleLogicalRange(initialRange);
    } else {
      chart.timeScale().fitContent();
      if (rsiChart) rsiChart.timeScale().fitContent();
    }

    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleMainRangeChange);
      if (rsiChart) {
        rsiChart.timeScale().unsubscribeVisibleLogicalRangeChange(handleRsiRangeChange);
        rsiChart.remove();
        rsiChartApiRef.current = null;
      }
      chart.remove();
      chartApiRef.current = null;
    };
  }, [
    chartData,
    resolvedTheme,
    showEma,
    rsiVisible,
    timeMode,
    entryPrice,
    stopLoss,
    takeProfit,
    height,
    symbol,
  ]);

  const handleZoom = (factor: number) => {
    const chart = chartApiRef.current;
    if (!chart || !chartData) return;
    const range = chart.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const total = chartData.candles.length;
    const span = range.to - range.from;
    const nextSpan = Math.min(Math.max(span * factor, 20), Math.max(total + CHART_RIGHT_OFFSET, 120));
    const maxRight = total - 1 + Math.max(CHART_RIGHT_OFFSET, nextSpan * 0.5);
    const rightAnchor = Math.min(range.to, maxRight);
    const nextFrom = Math.max(0, rightAnchor - nextSpan);
    const nextTo = Math.min(maxRight, nextFrom + nextSpan);
    chart.timeScale().setVisibleLogicalRange({ from: nextFrom, to: nextTo });
  };

  const handleResetView = () => {
    const chart = chartApiRef.current;
    if (!chart || !chartData) return;
    const total = chartData.candles.length;
    if (total > DEFAULT_VISIBLE_BARS) {
      chart.timeScale().setVisibleLogicalRange({
        from: total - DEFAULT_VISIBLE_BARS,
        to: total - 1 + CHART_RIGHT_OFFSET,
      });
    } else {
      chart.timeScale().fitContent();
    }
  };

  const latest = chartData?.candles[chartData.candles.length - 1];
  const displayOhlc = hoverOhlc || latest;
  const latestRsi = chartData?.rsi?.[chartData.rsi.length - 1]?.value ?? null;
  const displayRsi = hoverRsi ?? latestRsi;

  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-sm">
      {/* Chart Header Toolbar — compact uniform 28px (h-7) TradingView-style controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2 bg-surface-elevated/30">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="font-mono text-[13px] font-bold tracking-tight text-foreground truncate">
            {symbol}
          </span>
          <span className="inline-flex h-5 items-center rounded-md bg-surface-elevated border border-border px-1.5 font-mono text-[10px] font-semibold text-muted-foreground">
            {timeframe}
          </span>
          {dataSource && !compact && (
            <span className="hidden md:inline-flex h-5 items-center rounded-md border border-border bg-background/60 px-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {dataSource}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowEma((v) => !v)}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
              showEma
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-surface text-muted-foreground hover:text-foreground"
            )}
          >
            <Layers className="h-3 w-3" />
            EMA 10/20
          </button>

          {!compact && hasRsiData && (
            <button
              type="button"
              onClick={() => setShowRsi((v) => !v)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                showRsi
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              )}
            >
              <Activity className="h-3 w-3" />
              RSI (14)
            </button>
          )}

          <AppTooltip content={`Switch to ${timeMode === "local" ? "UTC" : "Local"} time`}>
            <button
              type="button"
              onClick={() => setTimeMode((m) => (m === "local" ? "utc" : "local"))}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 font-mono text-[11px] tabular-nums text-muted-foreground hover:text-foreground transition-colors cursor-pointer whitespace-nowrap"
            >
              <Clock className="h-3 w-3" />
              <span className="hidden sm:inline">{clock || timeMode.toUpperCase()}</span>
              <span className="sm:hidden">{timeMode.toUpperCase()}</span>
            </button>
          </AppTooltip>

          <div className="inline-flex h-7 items-center rounded-md border border-border bg-surface overflow-hidden">
            <AppTooltip content="Zoom in">
              <button
                type="button"
                onClick={() => handleZoom(0.72)}
                aria-label="Zoom in chart"
                className="hidden sm:inline-flex h-full w-7 items-center justify-center text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors cursor-pointer"
              >
                <ZoomIn className="h-3 w-3" />
              </button>
            </AppTooltip>
            <span className="hidden sm:block h-3.5 w-px bg-border" />
            <AppTooltip content="Zoom out">
              <button
                type="button"
                onClick={() => handleZoom(1.38)}
                aria-label="Zoom out chart"
                className="hidden sm:inline-flex h-full w-7 items-center justify-center text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors cursor-pointer"
              >
                <ZoomOut className="h-3 w-3" />
              </button>
            </AppTooltip>
            <span className="hidden sm:block h-3.5 w-px bg-border" />
            <AppTooltip content="Reset to latest candles">
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset chart view"
                className="inline-flex h-full w-7 items-center justify-center text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors cursor-pointer"
              >
                <LocateFixed className="h-3 w-3" />
              </button>
            </AppTooltip>
          </div>
        </div>
      </div>

      {/* Live OHLCV Sub-bar */}
      {displayOhlc && !compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-1.5 text-[11px] font-mono tabular-nums text-muted-foreground bg-surface">
          <div className="flex flex-wrap items-center gap-3">
            <span>O <strong className="text-foreground">{formatPrice(displayOhlc.open)}</strong></span>
            <span>H <strong className="text-emerald-500">{formatPrice(displayOhlc.high)}</strong></span>
            <span>L <strong className="text-rose-500">{formatPrice(displayOhlc.low)}</strong></span>
            <span>C <strong className="text-foreground">{formatPrice(displayOhlc.close)}</strong></span>
          </div>
          <div className="flex items-center gap-3 text-[10px]">
            {chartData && (
              <span className="text-muted-foreground/80">
                {chartData.candles.length} bars · Scroll to zoom
              </span>
            )}
            {showEma && (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-3 rounded-full bg-blue-500" /> EMA 10
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-3 rounded-full bg-amber-500" /> EMA 20
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Candlestick Canvas */}
      <div className="relative w-full" style={{ height: rsiVisible ? Math.max(300, height - 80) : height }}>
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface/80 backdrop-blur-[2px]">
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-muted-foreground shadow-lg">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-foreground border-t-transparent animate-spin" />
              Loading live market candles...
            </div>
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>

      {/* Optional Synced RSI (14) Sub-Pane */}
      {rsiVisible && (
        <div className="border-t border-border bg-surface">
          <div className="flex items-center justify-between px-4 py-1 border-b border-border/50 font-mono text-[10px]">
            <div className="flex items-center gap-2">
              <span className="font-bold uppercase tracking-wider text-muted-foreground">
                RSI (14)
              </span>
              {displayRsi !== null && (
                <span
                  className={cn(
                    "font-bold tabular-nums",
                    displayRsi >= 70
                      ? "text-rose-500"
                      : displayRsi <= 30
                        ? "text-emerald-500"
                        : "text-foreground"
                  )}
                >
                  {displayRsi.toFixed(1)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-muted-foreground/80">
              <span className="text-rose-500/80">OB 70</span>
              <span className="text-emerald-500/80">OS 30</span>
            </div>
          </div>
          <div ref={rsiContainerRef} className="w-full" style={{ height: RSI_PANE_HEIGHT }} />
        </div>
      )}
    </div>
  );
}
