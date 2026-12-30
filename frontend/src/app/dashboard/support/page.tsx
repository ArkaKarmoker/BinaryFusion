"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, LifeBuoy, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { supportApi } from "@/lib/api";
import type { SupportTicket } from "@/lib/types";
import { RichTextEditor } from "@/components/RichTextEditor";
import { ResponsiveModal } from "@/components/ResponsiveModal";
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
import { cn, formatDateTime } from "@/lib/utils";

export default function SupportPage() {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [issueType, setIssueType] = useState<"billing" | "technical" | "general">("technical");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<SupportTicket | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["support-tickets"],
    queryFn: () => supportApi.getTickets(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      supportApi.createTicket({ subject: subject.trim(), issue_type: issueType, description }),
    onSuccess: () => {
      toast.success("Support ticket submitted");
      setSubject("");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create ticket"),
  });

  const badge = (st: SupportTicket["status"]) => {
    if (st === "resolved") return "bg-emerald-500/10 text-emerald-500 border-emerald-500/25";
    if (st === "in_progress") return "bg-surface-elevated text-foreground border-border";
    if (st === "open") return "bg-amber-500/10 text-amber-500 border-amber-500/25";
    return "bg-surface-elevated text-muted-foreground border-border";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-[-0.025em]">Support</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Open billing or technical tickets and track responses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Create Ticket Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="lg:col-span-5 rounded-2xl border border-border bg-surface p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-foreground" />
            <h2 className="text-sm font-bold">New Ticket</h2>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ticket-subject">Subject</Label>
            <Input
              id="ticket-subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your issue"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select
              value={issueType}
              onValueChange={(v) => setIssueType(v as "billing" | "technical" | "general")}
            >
              <SelectTrigger aria-label="Ticket category" className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="billing">Billing &amp; Payments</SelectItem>
                <SelectItem value="technical">Technical Issue</SelectItem>
                <SelectItem value="general">General Inquiry</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="Include order IDs, symbols, or steps to reproduce..."
            />
          </div>

          <Button type="submit" size="md" disabled={createMutation.isPending} className="w-full">
            {createMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Submit Ticket
          </Button>
        </form>

        {/* User Ticket List */}
        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface overflow-hidden">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-bold">Your Tickets ({data?.count ?? 0})</h2>
          </div>

          {isLoading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : !data?.results.length ? (
            <div className="p-6">
              <EmptyState
                title="No support tickets yet"
                description="Need help with a deposit or signal? Submit a ticket on the left."
              />
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {data.results.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-surface-elevated/35 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-foreground">
                        {t.ticket_number}
                      </span>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase border",
                          badge(t.status)
                        )}
                      >
                        {t.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-foreground truncate">
                      {t.subject}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 capitalize">
                      {t.issue_type} · {formatDateTime(t.created_at)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelected(t)}
                    className="shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ResponsiveModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject || ""}
        subtitle={
          selected ? `${selected.ticket_number} · ${formatDateTime(selected.created_at)}` : ""
        }
        maxWidth="max-w-lg"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase border",
                  badge(selected.status)
                )}
              >
                {selected.status.replace("_", " ")}
              </span>
              <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted-foreground">
                {selected.issue_type}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-background p-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                Your Message
              </div>
              <div
                className="bf-prose text-sm text-foreground"
                dangerouslySetInnerHTML={{ __html: selected.description }}
              />
            </div>

            {selected.admin_response ? (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-500 mb-2">
                  Administrator Reply
                </div>
                <div
                  className="bf-prose text-sm text-foreground"
                  dangerouslySetInnerHTML={{ __html: selected.admin_response }}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">
                Awaiting administrator response.
              </div>
            )}
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
