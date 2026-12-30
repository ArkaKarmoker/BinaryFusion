"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import type { SupportTicket } from "@/lib/types";
import { SlideOverSheet } from "@/components/SlideOverSheet";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { RichTextEditor } from "@/components/RichTextEditor";
import { EmptyState, Skeleton } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppTooltip } from "@/components/ui/tooltip";
import { cn, formatDateTime } from "@/lib/utils";

export default function AdminTicketsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [issueFilter, setIssueFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [deleting, setDeleting] = useState<SupportTicket | null>(null);
  const [statusVal, setStatusVal] = useState("resolved");
  const [replyHtml, setReplyHtml] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-tickets", search, statusFilter, issueFilter, page],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), page_size: "20" });
      if (search.trim()) p.set("search", search.trim());
      if (statusFilter !== "ALL") p.set("status", statusFilter);
      if (issueFilter !== "ALL") p.set("issue_type", issueFilter);
      return adminApi.getTickets(p);
    },
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      adminApi.replyTicket(selected!.id, { status: statusVal, admin_response: replyHtml }),
    onSuccess: () => {
      toast.success("Ticket updated");
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to update ticket"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteTicket(id),
    onSuccess: () => {
      toast.success("Ticket deleted");
      setDeleting(null);
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to delete ticket"),
  });

  const openTicket = (t: SupportTicket) => {
    setSelected(t);
    setStatusVal(t.status === "open" ? "resolved" : t.status);
    setReplyHtml(t.admin_response || "");
  };

  const badge = (st: SupportTicket["status"]) => {
    if (st === "resolved") return "bg-emerald-500/10 text-emerald-500 border-emerald-500/25";
    if (st === "open") return "bg-amber-500/10 text-amber-500 border-amber-500/25";
    return "bg-background text-muted-foreground border-border";
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-[-0.025em]">Support Tickets</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Filter, reply to user inquiries, update status, or remove spam tickets.
        </p>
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
            placeholder="Search ticket #, subject, or user..."
            className="h-9 pl-9 text-xs bg-surface"
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter status" className="h-9 w-[140px] text-xs bg-surface">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={issueFilter}
          onValueChange={(v) => {
            setIssueFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter category" className="h-9 w-[145px] text-xs bg-surface">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Categories</SelectItem>
            <SelectItem value="billing">Billing</SelectItem>
            <SelectItem value="technical">Technical</SelectItem>
            <SelectItem value="general">General</SelectItem>
          </SelectContent>
        </Select>

        {(search || statusFilter !== "ALL" || issueFilter !== "ALL") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
              setIssueFilter("ALL");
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
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <div className="p-6">
            <EmptyState
              title="No support tickets"
              description="No tickets match the current filters."
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-border/70">
              {data.results.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-surface-elevated/35 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] flex-wrap">
                      <span className="font-mono font-bold text-foreground">{t.ticket_number}</span>
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 font-mono uppercase font-bold text-[10px]",
                          badge(t.status)
                        )}
                      >
                        {t.status.replace("_", " ")}
                      </span>
                      <span className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                        {t.issue_type}
                      </span>
                      <span className="text-muted-foreground">by {t.username}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold truncate">{t.subject}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatDateTime(t.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button type="button" size="sm" onClick={() => openTicket(t)}>
                      <MessageSquare className="h-3.5 w-3.5" /> Reply
                    </Button>
                    <AppTooltip content="Delete ticket">
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        aria-label="Delete ticket"
                        onClick={() => setDeleting(t)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </AppTooltip>
                  </div>
                </div>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({data.count} tickets)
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

      <SlideOverSheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject || ""}
        description={selected ? `${selected.ticket_number} · ${selected.user_email}` : ""}
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="rounded-xl border border-border bg-background p-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                User Message
              </div>
              <div
                className="bf-prose text-sm"
                dangerouslySetInnerHTML={{ __html: selected.description }}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Ticket Status</Label>
              <Select value={statusVal} onValueChange={setStatusVal}>
                <SelectTrigger aria-label="Ticket status" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Administrator Response</Label>
              <RichTextEditor
                value={replyHtml}
                onChange={setReplyHtml}
                placeholder="Write a clear, direct reply..."
              />
            </div>

            <Button
              type="button"
              size="md"
              disabled={replyMutation.isPending}
              onClick={() => replyMutation.mutate()}
              className="w-full"
            >
              {replyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Save Reply &amp; Update Status
            </Button>
          </div>
        )}
      </SlideOverSheet>

      <ResponsiveModal
        open={Boolean(deleting)}
        onClose={() => !deleteMutation.isPending && setDeleting(null)}
        title="Delete Support Ticket?"
        subtitle={deleting ? `${deleting.ticket_number} · ${deleting.subject}` : ""}
        maxWidth="max-w-sm"
      >
        {deleting && (
          <div className="space-y-4 text-xs">
            <p className="text-muted-foreground leading-relaxed">
              Permanently remove ticket{" "}
              <strong className="font-mono text-foreground">{deleting.ticket_number}</strong>?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setDeleting(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive-solid"
                size="md"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleting.id)}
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
