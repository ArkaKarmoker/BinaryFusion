"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar, ChevronLeft, ChevronRight, RotateCcw, Search } from "lucide-react";
import { predictorApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EmptyState, Skeleton } from "./StateViews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface EconomicCalendarPanelProps {
  pageSize?: number;
  showActual?: boolean;
}

export function EconomicCalendarPanel({
  pageSize = 8,
  showActual = false,
}: EconomicCalendarPanelProps = {}) {
  const { data, isLoading } = useQuery({
    queryKey: ["economic-calendar"],
    queryFn: predictorApi.getCalendar,
    staleTime: 180_000,
  });

  const [search, setSearch] = useState("");
  const [impactFilter, setImpactFilter] = useState<string>("ALL");
  const [currencyFilter, setCurrencyFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  const currencies = useMemo(() => {
    const set = new Set<string>();
    for (const ev of data?.events || []) {
      if (ev.currency) set.add(ev.currency);
    }
    return Array.from(set).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.events || []).filter((ev) => {
      if (impactFilter !== "ALL" && !ev.impact.toLowerCase().includes(impactFilter.toLowerCase())) {
        return false;
      }
      if (currencyFilter !== "ALL" && ev.currency !== currencyFilter) {
        return false;
      }
      if (q && !ev.title.toLowerCase().includes(q) && !ev.currency.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, search, impactFilter, currencyFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = search.trim() !== "" || impactFilter !== "ALL" || currencyFilter !== "ALL";

  const formatLocal = (utcDatetime: string) => {
    if (!utcDatetime) return { date: "—", time: "—" };
    const d = new Date(utcDatetime.replace(" ", "T") + "Z");
    if (Number.isNaN(d.getTime())) return { date: utcDatetime, time: "" };
    return {
      date: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    };
  };

  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground">Economic Calendar</h2>
            <p className="text-xs text-muted-foreground">
              Macro releases converted to your local time
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search event..."
              className="h-8 w-44 pl-8 text-xs"
            />
          </div>

          <Select
            value={impactFilter}
            onValueChange={(val) => {
              setImpactFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter by impact" className="h-8 w-[138px] text-xs">
              <SelectValue placeholder="All Impact" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Impact</SelectItem>
              <SelectItem value="High">High Impact</SelectItem>
              <SelectItem value="Medium">Medium Impact</SelectItem>
              <SelectItem value="Low">Low Impact</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={currencyFilter}
            onValueChange={(val) => {
              setCurrencyFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter by currency" className="h-8 w-[138px] text-xs">
              <SelectValue placeholder="All Currencies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Currencies</SelectItem>
              {currencies.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setImpactFilter("ALL");
                setCurrencyFilter("ALL");
                setPage(1);
              }}
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="p-5 space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="No matching economic events"
            description="Clear filters to inspect this week's macro releases."
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Date &amp; Time</th>
                  <th className="px-4 py-2.5">Currency</th>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">Impact</th>
                  {showActual && <th className="px-4 py-2.5 text-right">Actual</th>}
                  <th className="px-4 py-2.5 text-right">Forecast</th>
                  <th className="px-4 py-2.5 text-right">Previous</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {paginated.map((ev, idx) => {
                  const dt = formatLocal(ev.utc_datetime);
                  const imp = ev.impact.toLowerCase();
                  return (
                    <tr
                      key={`${ev.title}-${idx}`}
                      className="hover:bg-surface-elevated/35 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                        <span className="font-semibold text-foreground">{dt.date}</span>
                        <span className="ml-2 text-muted-foreground">{dt.time}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-bold">
                          {ev.currency}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground max-w-xs truncate">
                        {ev.title}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border",
                            imp.includes("high")
                              ? "bg-rose-500/10 text-rose-500 border-rose-500/25"
                              : imp.includes("medium")
                                ? "bg-amber-500/10 text-amber-500 border-amber-500/25"
                                : "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              imp.includes("high")
                                ? "bg-rose-500"
                                : imp.includes("medium")
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            )}
                          />
                          {ev.impact}
                        </span>
                      </td>
                      {showActual && (
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-foreground">
                          {ev.actual || "—"}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-foreground">
                        {ev.forecast || "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-muted-foreground">
                        {ev.previous || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
              <span>
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of{" "}
                {filtered.length}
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
                <span className="font-mono px-1.5">
                  {page} / {totalPages}
                </span>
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
  );
}
