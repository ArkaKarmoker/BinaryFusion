"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  RotateCcw,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import type { Prediction } from "@/lib/types";
import { EmptyState, Skeleton } from "@/components/StateViews";
import { SlideOverSheet } from "@/components/SlideOverSheet";
import { ResponsiveModal } from "@/components/ResponsiveModal";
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
import { AppTooltip } from "@/components/ui/tooltip";
import { cn, formatDateTime, formatPrice } from "@/lib/utils";

export default function AdminAnalysesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState("ALL");
  const [timeframe, setTimeframe] = useState("ALL");
  const [feedback, setFeedback] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Prediction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Prediction | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-predictions", search, direction, timeframe, feedback, page],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), page_size: "20" });
      if (search.trim()) p.set("search", search.trim());
      if (direction !== "ALL") p.set("direction", direction);
      if (timeframe !== "ALL") p.set("timeframe", timeframe);
      if (feedback !== "ALL") p.set("feedback", feedback);
      return adminApi.getPredictions(p);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deletePrediction(id),
    onSuccess: () => {
      toast.success("Analysis record deleted");
      setConfirmDelete(null);
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["admin-predictions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Delete failed"),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;

  const handleExportCsv = () => {
    if (!data?.results.length) return;
    const headers = [
      "Analysis ID",
      "Trader",
      "Asset",
      "Timeframe",
      "Bias",
      "Alignment",
      "Entry",
      "Stop Loss",
      "Take Profit",
      "Feedback",
      "Created At",
    ];
    const rows = data.results.map((r) => [
      r.signal_id,
      r.username,
      r.asset,
      r.timeframe,
      r.direction === "UP" ? "BULLISH" : r.direction === "DOWN" ? "BEARISH" : "NEUTRAL",
      `${r.confidence}%`,
      r.entry_price ?? "",
      r.stop_loss ?? "",
      r.take_profit ?? "",
      r.feedback ?? "",
      r.created_at,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `binaryfusion-analyses-p${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Platform Analyses Log</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Inspect, audit, export, and moderate all market analyses across traders.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!data?.results.length}
          onClick={handleExportCsv}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[210px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, symbol, or username..."
            className="h-9 pl-9 text-xs bg-surface"
          />
        </div>

        <Select
          value={direction}
          onValueChange={(v) => {
            setDirection(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter bias" className="h-9 w-[130px] text-xs bg-surface">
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
          <SelectTrigger aria-label="Filter timeframe" className="h-9 w-[125px] text-xs bg-surface">
            <SelectValue placeholder="Timeframe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All TF</SelectItem>
            <SelectItem value="5m">5m</SelectItem>
            <SelectItem value="15m">15m</SelectItem>
            <SelectItem value="1h">1h</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={feedback}
          onValueChange={(v) => {
            setFeedback(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter feedback" className="h-9 w-[140px] text-xs bg-surface">
            <SelectValue placeholder="Feedback" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Feedback</SelectItem>
            <SelectItem value="LIKE">Helpful</SelectItem>
            <SelectItem value="DISLIKE">Unhelpful</SelectItem>
            <SelectItem value="NONE">No Vote</SelectItem>
          </SelectContent>
        </Select>

        {(search || direction !== "ALL" || timeframe !== "ALL" || feedback !== "ALL") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setDirection("ALL");
              setTimeframe("ALL");
              setFeedback("ALL");
              setPage(1);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <div className="p-6">
            <EmptyState
              title="No analyses found"
              description="No platform analyses match the active filters."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Analysis ID</th>
                    <th className="px-4 py-3">Trader</th>
                    <th className="px-4 py-3">Instrument</th>
                    <th className="px-4 py-3">Bias</th>
                    <th className="px-4 py-3">Alignment</th>
                    <th className="px-4 py-3">Feedback</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.results.map((sig) => (
                    <tr
                      key={sig.id}
                      className="hover:bg-surface-elevated/35 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <div className="font-semibold text-foreground">{sig.signal_id}</div>
                        <div className="font-sans text-[10px] text-muted-foreground">
                          {formatDateTime(sig.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{sig.username}</td>
                      <td className="px-4 py-3 font-mono font-bold text-foreground">
                        {sig.asset}
                        <span className="ml-1.5 rounded bg-background border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground font-normal">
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
                      <td className="px-4 py-3">
                        {sig.feedback === "LIKE" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-500 text-[11px] font-medium">
                            <ThumbsUp className="h-3 w-3" /> Helpful
                          </span>
                        ) : sig.feedback === "DISLIKE" ? (
                          <span className="inline-flex items-center gap-1 text-rose-500 text-[11px] font-medium">
                            <ThumbsDown className="h-3 w-3" /> Unhelpful
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <AppTooltip content="Inspect analysis">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label="Inspect analysis"
                              onClick={() => setSelected(sig)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </AppTooltip>
                          <AppTooltip content="Delete record">
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              aria-label="Delete record"
                              onClick={() => setConfirmDelete(sig)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AppTooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({data.count} total analyses)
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

      {/* Analysis Inspector Drawer */}
      <SlideOverSheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.asset} · ${selected.timeframe.toUpperCase()}` : ""}
        description={
          selected
            ? `${selected.username} · ${selected.asset_class} · ${formatDateTime(selected.created_at)}`
            : ""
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
                  Indicator Breakdown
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

            <Button
              type="button"
              variant="destructive"
              size="md"
              onClick={() => setConfirmDelete(selected)}
              className="w-full"
            >
              <Trash2 className="h-4 w-4" /> Delete Analysis Record
            </Button>
          </div>
        )}
      </SlideOverSheet>

      {/* Confirm Delete Modal */}
      <ResponsiveModal
        open={Boolean(confirmDelete)}
        onClose={() => !deleteMutation.isPending && setConfirmDelete(null)}
        title="Delete Analysis Record?"
        subtitle={confirmDelete ? `${confirmDelete.signal_id} · ${confirmDelete.asset}` : ""}
        maxWidth="max-w-sm"
      >
        {confirmDelete && (
          <div className="space-y-4 text-xs">
            <p className="text-muted-foreground leading-relaxed">
              This permanently removes{" "}
              <strong className="font-mono text-foreground">{confirmDelete.signal_id}</strong> from
              platform logs and trader history.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setConfirmDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive-solid"
                size="md"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(confirmDelete.id)}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
