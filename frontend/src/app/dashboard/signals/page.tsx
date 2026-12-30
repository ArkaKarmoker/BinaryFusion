"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { predictorApi } from "@/lib/api";
import type { Prediction } from "@/lib/types";
import { EmptyState, Skeleton } from "@/components/StateViews";
import { SlideOverSheet } from "@/components/SlideOverSheet";
import { CopyBadge } from "@/components/CopyBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatDateTime, formatPrice } from "@/lib/utils";

export default function SignalHistoryPage() {
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState("ALL");
  const [timeframe, setTimeframe] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Prediction | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["prediction-history", search, direction, timeframe, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), page_size: "12" });
      if (search.trim()) params.set("search", search.trim());
      if (direction !== "ALL") params.set("direction", direction);
      if (timeframe !== "ALL") params.set("timeframe", timeframe);
      return predictorApi.getHistory(params);
    },
  });

  const hasFilters = Boolean(search.trim() || direction !== "ALL" || timeframe !== "ALL");
  const totalPages = Math.max(1, Math.ceil((data?.count ?? 0) / 12));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-[-0.025em]">Analysis History</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Review past market scans, ATR stop-loss and take-profit levels, and indicator readings.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search symbol or signal ID..."
            className="h-9 pl-9 text-xs bg-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={direction}
            onValueChange={(v) => {
              setDirection(v);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter bias" className="h-9 w-[150px] text-xs bg-surface">
              <SelectValue placeholder="All Bias" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Bias</SelectItem>
              <SelectItem value="UP">Bullish</SelectItem>
              <SelectItem value="DOWN">Bearish</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={timeframe}
            onValueChange={(v) => {
              setTimeframe(v);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter timeframe" className="h-9 w-[140px] text-xs bg-surface">
              <SelectValue placeholder="All Timeframes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Timeframes</SelectItem>
              <SelectItem value="5m">5m</SelectItem>
              <SelectItem value="15m">15m</SelectItem>
              <SelectItem value="1h">1h</SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => {
                setSearch("");
                setDirection("ALL");
                setTimeframe("ALL");
                setPage(1);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <div className="p-6">
            <EmptyState
              title="No signals found"
              description="Adjust filters or generate a new signal in the Terminal."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Analysis ID</th>
                    <th className="px-4 py-3">Instrument</th>
                    <th className="px-4 py-3">Bias</th>
                    <th className="px-4 py-3">Alignment</th>
                    <th className="px-4 py-3 text-right">Entry / SL / TP</th>
                    <th className="px-4 py-3">Feedback</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.results.map((sig) => (
                    <tr key={sig.id} className="hover:bg-surface-elevated/35 transition-colors">
                      <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        <div className="text-foreground font-medium">{sig.signal_id}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {formatDateTime(sig.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold whitespace-nowrap">
                        {sig.asset}
                        <span className="ml-1.5 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">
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
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">
                        {sig.confidence}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <span className="text-foreground">{formatPrice(sig.entry_price)}</span>
                        <span className="mx-1 text-muted-foreground">/</span>
                        <span className="text-rose-500">{formatPrice(sig.stop_loss)}</span>
                        <span className="mx-1 text-muted-foreground">/</span>
                        <span className="text-emerald-500">{formatPrice(sig.take_profit)}</span>
                      </td>
                      <td className="px-4 py-3">
                        {sig.feedback === "LIKE" ? (
                          <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />
                        ) : sig.feedback === "DISLIKE" ? (
                          <ThumbsDown className="h-3.5 w-3.5 text-rose-500" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelected(sig)}
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({data.count} analyses)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Slide-Over Analysis Inspector */}
      <SlideOverSheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.asset} · ${selected.timeframe.toUpperCase()}` : ""}
        description={
          selected ? `${selected.asset_class} Analysis · ${formatDateTime(selected.created_at)}` : ""
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <CopyBadge value={selected.signal_id} label="ID" />
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-xs font-bold border",
                  selected.direction === "UP"
                    ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                    : "bg-rose-500/15 text-rose-500 border-rose-500/30"
                )}
              >
                {selected.direction === "UP" ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {selected.direction === "UP" ? "BULLISH" : "BEARISH"} · {selected.confidence}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 font-mono text-xs">
              <div className="rounded-xl border border-border bg-background p-3">
                <div className="font-sans text-[10px] uppercase text-muted-foreground">Entry</div>
                <div className="mt-1 font-bold text-foreground">
                  {formatPrice(selected.entry_price)}
                </div>
              </div>
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
                <div className="font-sans text-[10px] uppercase text-rose-500">Stop Loss</div>
                <div className="mt-1 font-bold text-rose-500">{formatPrice(selected.stop_loss)}</div>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                <div className="font-sans text-[10px] uppercase text-emerald-500">Take Profit</div>
                <div className="mt-1 font-bold text-emerald-500">
                  {formatPrice(selected.take_profit)}
                </div>
              </div>
            </div>

            {selected.indicators && selected.indicators.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Indicator Votes
                </h4>
                <div className="divide-y divide-border rounded-xl border border-border bg-background overflow-hidden">
                  {selected.indicators.map((ind) => (
                    <div
                      key={ind.key}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">{ind.name}</div>
                        <div className="text-[11px] text-muted-foreground">{ind.summary}</div>
                      </div>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 font-mono text-[10px] font-bold border",
                          ind.sentiment === "BULLISH"
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                            : ind.sentiment === "BEARISH"
                              ? "bg-rose-500/10 text-rose-500 border-rose-500/25"
                              : "bg-surface-elevated text-muted-foreground border-border"
                        )}
                      >
                        {ind.sentiment}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverSheet>
    </div>
  );
}
