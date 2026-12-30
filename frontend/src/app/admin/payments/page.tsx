"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import type { PaymentHistory } from "@/lib/types";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { CopyBadge } from "@/components/CopyBadge";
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
import { cn, downloadPaymentReceiptPdf, formatDateTime, formatUsdt } from "@/lib/utils";

export default function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [reviewing, setReviewing] = useState<PaymentHistory | null>(null);
  const [inspecting, setInspecting] = useState<PaymentHistory | null>(null);
  const [creditOpen, setCreditOpen] = useState(false);

  const [amount, setAmount] = useState("");
  const [remark, setRemark] = useState("");

  const [creditForm, setCreditForm] = useState({
    user_id: "",
    payment_type: "bonus" as "bonus" | "deposit" | "withdraw",
    amount: "10.00",
    payment_note: "",
    remark: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-payments", search, statusFilter, typeFilter, page],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), page_size: "25" });
      if (search.trim()) p.set("search", search.trim());
      if (statusFilter !== "ALL") p.set("status", statusFilter);
      if (typeFilter !== "ALL") p.set("payment_type", typeFilter);
      return adminApi.getPayments(p);
    },
  });

  const { data: userList } = useQuery({
    queryKey: ["admin-users-picker"],
    queryFn: () => adminApi.getUsers(new URLSearchParams({ page_size: "100" })),
    enabled: creditOpen,
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: "approve" | "reject" }) =>
      adminApi.reviewDeposit(id, {
        decision,
        amount: decision === "approve" ? amount : undefined,
        remark,
      }),
    onSuccess: (_, vars) => {
      toast.success(vars.decision === "approve" ? "Deposit approved & credited" : "Deposit rejected");
      setReviewing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Review action failed"),
  });

  const creditMutation = useMutation({
    mutationFn: () =>
      adminApi.issueManualCredit({
        user_id: Number(creditForm.user_id),
        payment_type: creditForm.payment_type,
        amount: creditForm.amount,
        payment_note: creditForm.payment_note,
        remark: creditForm.remark,
      }),
    onSuccess: () => {
      toast.success("Wallet adjustment recorded & applied");
      setCreditOpen(false);
      setCreditForm({
        user_id: "",
        payment_type: "bonus",
        amount: "10.00",
        payment_note: "",
        remark: "",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Adjustment failed"),
  });

  const openReview = (p: PaymentHistory) => {
    setReviewing(p);
    setAmount(p.amount ? String(p.amount) : "10.00");
    setRemark("");
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 25)) : 1;

  const exportCsv = () => {
    if (!data?.results.length) return;
    const csv = [
      ["Payment ID", "User", "Type", "Method", "Transaction ID", "Amount", "Currency", "Status", "Created At"],
      ...data.results.map((p) => [
        `PAY-${p.payment_id}`,
        p.username,
        p.payment_type,
        p.payment_method,
        p.transaction_id,
        p.amount ?? "",
        p.currency,
        p.status,
        p.created_at,
      ]),
    ]
      .map((row) => row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `binaryfusion-payments-p${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Deposits &amp; Billing Queue</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Verify pending USDT deposits, issue manual bonuses/adjustments, and audit ledger receipts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!data?.results.length}
            onClick={exportCsv}
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          <Button type="button" size="sm" onClick={() => setCreditOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Issue Credit / Bonus
          </Button>
        </div>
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
            placeholder="Search username, email, or Tx ID..."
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
          <SelectTrigger aria-label="Filter status" className="h-9 w-[150px] text-xs bg-surface">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="successful">Successful</SelectItem>
            <SelectItem value="partially_paid">Partially Paid</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={typeFilter}
          onValueChange={(v) => {
            setTypeFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter type" className="h-9 w-[145px] text-xs bg-surface">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            <SelectItem value="deposit">Deposit</SelectItem>
            <SelectItem value="subscription">Subscription</SelectItem>
            <SelectItem value="refill">Token Refill</SelectItem>
            <SelectItem value="bonus">Bonus / Credit</SelectItem>
            <SelectItem value="withdraw">Debit / Withdraw</SelectItem>
          </SelectContent>
        </Select>

        {(search || statusFilter !== "ALL" || typeFilter !== "ALL") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
              setTypeFilter("ALL");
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
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <div className="p-6">
            <EmptyState
              title="No payment records"
              description="No transactions match the selected filter."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Type / Method</th>
                    <th className="px-4 py-3">Transaction ID</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.results.map((p) => (
                    <tr key={p.payment_id} className="hover:bg-surface-elevated/35 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{p.username}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatDateTime(p.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="capitalize font-medium">
                          {p.payment_type.replace("_", " ")}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{p.payment_method}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {p.transaction_id ? <CopyBadge value={p.transaction_id} size="sm" /> : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {p.amount ? `$${formatUsdt(p.amount)}` : "TBD"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase border",
                            p.status === "successful"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                              : p.status === "pending" || p.status === "partially_paid"
                                ? "bg-amber-500/10 text-amber-500 border-amber-500/25"
                                : "bg-rose-500/10 text-rose-500 border-rose-500/25"
                          )}
                        >
                          {p.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <AppTooltip content="Inspect transaction">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label="Inspect transaction"
                              onClick={() => setInspecting(p)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </AppTooltip>
                          {p.payment_type === "deposit" && p.status !== "successful" && (
                            <Button type="button" size="sm" onClick={() => openReview(p)}>
                              Review
                            </Button>
                          )}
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
                  Page {page} of {totalPages} ({data.count} transactions)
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

      {/* ─── Review Deposit Modal ─── */}
      <ResponsiveModal
        open={Boolean(reviewing)}
        onClose={() => !reviewMutation.isPending && setReviewing(null)}
        title={reviewing ? `Review Deposit #PAY-${reviewing.payment_id}` : ""}
        subtitle={reviewing ? `${reviewing.username} · ${reviewing.payment_method}` : ""}
      >
        {reviewing && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-border bg-background p-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tx ID</span>
                <span className="font-mono font-bold">{reviewing.transaction_id || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">User Note</span>
                <span>{reviewing.payment_note || "—"}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rev-amt">Verified Amount (USDT)</Label>
              <Input
                id="rev-amt"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono text-sm font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rev-remark">Admin Remark</Label>
              <Input
                id="rev-remark"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="Verified in Binance Pay history"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button
                type="button"
                variant="destructive"
                size="md"
                disabled={reviewMutation.isPending}
                onClick={() =>
                  reviewMutation.mutate({ id: reviewing.payment_id, decision: "reject" })
                }
              >
                <XCircle className="h-4 w-4" /> Reject
              </Button>
              <Button
                type="button"
                size="md"
                disabled={reviewMutation.isPending}
                onClick={() =>
                  reviewMutation.mutate({ id: reviewing.payment_id, decision: "approve" })
                }
              >
                {reviewMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Approve &amp; Credit
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* ─── Issue Manual Credit / Bonus Modal ─── */}
      <ResponsiveModal
        open={creditOpen}
        onClose={() => !creditMutation.isPending && setCreditOpen(false)}
        title="Issue Manual Wallet Adjustment"
        subtitle="Atomically credit a bonus, manual deposit, or debit a trader wallet"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!creditForm.user_id) {
              toast.warning("Please select a trader first.");
              return;
            }
            creditMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div className="space-y-1.5">
            <Label>Select Trader *</Label>
            <Select
              value={creditForm.user_id}
              onValueChange={(v) => setCreditForm({ ...creditForm, user_id: v })}
            >
              <SelectTrigger aria-label="Select trader" className="h-10">
                <SelectValue placeholder="Choose trader account..." />
              </SelectTrigger>
              <SelectContent>
                {(userList?.results || []).map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.username} ({u.email}) — ${formatUsdt(u.profile.balance)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Entry Type</Label>
              <Select
                value={creditForm.payment_type}
                onValueChange={(v) =>
                  setCreditForm({
                    ...creditForm,
                    payment_type: v as "bonus" | "deposit" | "withdraw",
                  })
                }
              >
                <SelectTrigger aria-label="Entry type" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bonus">Bonus (+ Credit)</SelectItem>
                  <SelectItem value="deposit">Manual Deposit (+ Credit)</SelectItem>
                  <SelectItem value="withdraw">Wallet Debit (- Deduct)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-amt">Amount (USDT) *</Label>
              <Input
                id="cr-amt"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={creditForm.amount}
                onChange={(e) => setCreditForm({ ...creditForm, amount: e.target.value })}
                className="font-mono font-bold"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cr-note">Visible Payment Note</Label>
            <Input
              id="cr-note"
              value={creditForm.payment_note}
              onChange={(e) => setCreditForm({ ...creditForm, payment_note: e.target.value })}
              placeholder="e.g. Promotional loyalty credit"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cr-rem">Admin Remark</Label>
            <Input
              id="cr-rem"
              value={creditForm.remark}
              onChange={(e) => setCreditForm({ ...creditForm, remark: e.target.value })}
              placeholder="Internal reference"
            />
          </div>

          <Button type="submit" size="md" disabled={creditMutation.isPending} className="w-full">
            {creditMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Apply Ledger Entry
          </Button>
        </form>
      </ResponsiveModal>

      {/* ─── Inspect Payment Modal ─── */}
      <ResponsiveModal
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting ? `Transaction #PAY-${inspecting.payment_id}` : ""}
        subtitle={
          inspecting ? `${inspecting.username} · ${formatDateTime(inspecting.created_at)}` : ""
        }
        maxWidth="max-w-md"
      >
        {inspecting && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-border bg-background p-4 flex items-center justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase text-muted-foreground">
                  {inspecting.payment_type.replace("_", " ")} · {inspecting.payment_method}
                </div>
                <div className="mt-1 font-mono text-xl font-extrabold text-foreground">
                  {inspecting.amount
                    ? `$${formatUsdt(inspecting.amount)} ${inspecting.currency}`
                    : "Pending"}
                </div>
              </div>
              <span className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-[10px] font-bold uppercase">
                {inspecting.status.replace("_", " ")}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Transaction ID</span>
                {inspecting.transaction_id ? (
                  <CopyBadge value={inspecting.transaction_id} size="sm" />
                ) : (
                  <span>—</span>
                )}
              </div>
              {inspecting.payment_note && (
                <div className="border-t border-border/70 pt-2">
                  <div className="font-mono text-[10px] uppercase text-muted-foreground mb-1">
                    Note
                  </div>
                  <p className="text-foreground">{inspecting.payment_note}</p>
                </div>
              )}
              {inspecting.remark && (
                <div className="border-t border-border/70 pt-2">
                  <div className="font-mono text-[10px] uppercase text-muted-foreground mb-1">
                    Admin Remark
                  </div>
                  <p className="text-foreground">{inspecting.remark}</p>
                </div>
              )}
            </div>

            <Button
              type="button"
              size="md"
              onClick={() => downloadPaymentReceiptPdf(inspecting, inspecting.user_email)}
              className="w-full"
            >
              <Download className="h-4 w-4" /> Download PDF Receipt
            </Button>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
