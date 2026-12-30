"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  Globe,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi, predictorApi } from "@/lib/api";
import { EconomicCalendarPanel } from "@/components/EconomicCalendarPanel";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

function formatUtcTimestamp(raw: string | null | undefined): string {
  if (!raw) return "Not synced yet";
  const normalized = raw.includes("T") ? raw : `${raw.replace(" ", "T")}Z`;
  return formatDateTime(normalized);
}

export default function AdminCalendarPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["economic-calendar"],
    queryFn: predictorApi.getCalendar,
    staleTime: 180_000,
  });

  const syncMutation = useMutation({
    mutationFn: adminApi.syncCalendar,
    onSuccess: (res) => {
      if (res.status === "synced") {
        toast.success(`Synced ${res.count} economic calendar events`);
      } else {
        toast.warning("Calendar sync returned no events.");
      }
      queryClient.invalidateQueries({ queryKey: ["economic-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: () => toast.error("Failed to sync economic calendar"),
  });

  const stats = useMemo(() => {
    const events = data?.events || [];
    let high = 0;
    let medium = 0;
    let low = 0;
    const currencies = new Set<string>();
    for (const ev of events) {
      if (ev.currency) currencies.add(ev.currency);
      const imp = ev.impact.toLowerCase();
      if (imp.includes("high")) high += 1;
      else if (imp.includes("medium")) medium += 1;
      else low += 1;
    }
    return {
      total: events.length,
      high,
      medium,
      low,
      currencies: currencies.size,
    };
  }, [data]);

  const exportCsv = () => {
    const events = data?.events || [];
    if (events.length === 0) {
      toast.info("No economic events to export");
      return;
    }
    const header = [
      "UTC DateTime",
      "Currency",
      "Event",
      "Impact",
      "Actual",
      "Forecast",
      "Previous",
    ];
    const csvRows = [
      header.join(","),
      ...events.map((ev) =>
        [
          ev.utc_datetime || "",
          ev.currency || "",
          ev.title || "",
          ev.impact || "",
          ev.actual || "",
          ev.forecast || "",
          ev.previous || "",
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `binaryfusion-economic-calendar-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${events.length} calendar events`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Economic Calendar</h1>
          <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2">
            <span>Inspect, export, and synchronize weekly Forex Factory macro releases.</span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              Last synced: {formatUtcTimestamp(data?.last_updated)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="default" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button
            type="button"
            size="default"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
          >
            {syncMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Sync from Forex Factory
          </Button>
        </div>
      </div>

      {/* Impact Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Weekly Events
              </p>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                {stats.total}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {stats.currencies} currencies covered
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                High Impact
              </p>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-rose-500">
                {stats.high}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Major volatility risk</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-500 shrink-0">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Medium Impact
              </p>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-amber-500">
                {stats.medium}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Moderate market reaction</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-500 shrink-0">
              <Globe className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Low / Holiday
              </p>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-500">
                {stats.low}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Background releases</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 shrink-0">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Full Searchable & Filterable Calendar Table */}
      <EconomicCalendarPanel pageSize={15} showActual />
    </div>
  );
}
