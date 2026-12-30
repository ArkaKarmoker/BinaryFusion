"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Crown,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  QrCode,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { billingApi } from "@/lib/api";
import type { PaymentHistory } from "@/lib/types";
import { useAuth } from "@/components/providers";
import { CopyBadge } from "@/components/CopyBadge";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { EmptyState, Skeleton } from "@/components/StateViews";
import { AppTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cn,
  downloadPaymentReceiptPdf,
  formatCountdown,
  formatDateTime,
  formatUsdt,
} from "@/lib/utils";

export default function BillingPage() {
  const queryClient = useQueryClient();
  const { user, refreshUser } = useAuth();

  const [npAmount, setNpAmount] = useState("10.00");
  const [npNote, setNpNote] = useState("");
  const [npModalOpen, setNpModalOpen] = useState(false);
  const [confirmBep20, setConfirmBep20] = useState(false);

  const [binanceTxId, setBinanceTxId] = useState("");
  const [binanceAmount, setBinanceAmount] = useState("10.00");
  const [binanceNote, setBinanceNote] = useState("");

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentHistory | null>(null);

  const { data: config } = useQuery({
    queryKey: ["public-billing-config"],
    queryFn: billingApi.getConfig,
  });

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["billing-payments", statusFilter],
    queryFn: () => {
      const p = new URLSearchParams({ page_size: "25" });
      if (statusFilter !== "ALL") p.set("status", statusFilter);
      return billingApi.getPayments(p);
    },
  });

  const subscribeMutation = useMutation({
    mutationFn: () => billingApi.subscribePremium(`sub-${Date.now()}`),
    onSuccess: (res) => {
      toast.success(res.detail);
      setSubModalOpen(false);
      refreshUser();
      queryClient.invalidateQueries({ queryKey: ["billing-payments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Subscription failed"),
  });

  const manualDepositMutation = useMutation({
    mutationFn: () =>
      billingApi.submitManualDeposit({
        transaction_id: binanceTxId.trim(),
        amount: binanceAmount || undefined,
        payment_note: binanceNote.trim(),
      }),
    onSuccess: (res) => {
      toast.success(res.detail);
      setBinanceTxId("");
      setBinanceNote("");
      queryClient.invalidateQueries({ queryKey: ["billing-payments"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Deposit submission failed"),
  });

  const nowPaymentsMutation = useMutation({
    mutationFn: () =>
      billingApi.createNowPaymentsDeposit({
        amount: npAmount,
        payment_note: npNote.trim(),
      }),
    onSuccess: (res) => {
      setNpModalOpen(false);
      setConfirmBep20(false);
      toast.success("Opening NOWPayments hosted checkout...");
      queryClient.invalidateQueries({ queryKey: ["billing-payments"] });
      window.open(res.invoice_url, "_blank", "noopener,noreferrer");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "NOWPayments error"),
  });

  const sub = config?.subscription;
  const siteContent = config?.site_content;
  const profile = user?.profile;

  const statusBadge = (st: PaymentHistory["status"]) => {
    if (st === "successful") return "bg-emerald-500/10 text-emerald-500 border-emerald-500/25";
    if (st === "pending" || st === "partially_paid")
      return "bg-amber-500/10 text-amber-500 border-amber-500/25";
    return "bg-rose-500/10 text-rose-500 border-rose-500/25";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-[-0.025em]">Wallet &amp; Billing</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Manage USDT balance, active subscription, and PDF receipts.
        </p>
      </div>

      {/* ─── Wallet + Deposit Grid ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Plan & Wallet Summary */}
        <div className="rounded-2xl border border-border bg-surface p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  USDT Wallet Balance
                </span>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold tabular-nums">
                    ${formatUsdt(profile?.balance)}
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    USDT
                  </span>
                </div>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground shrink-0">
                <Wallet className="h-4 w-4" />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-background p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-emerald-500" />
                  <span className="text-sm font-bold capitalize">
                    {profile?.subscription || "free"} Tier
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {profile?.subscription === "premium"
                    ? formatCountdown(profile.subscription_end_date)
                    : "Upgrade for 100 monthly signal tokens"}
                </p>
              </div>
              <div className="text-right font-mono">
                <div className="text-sm font-bold tabular-nums">
                  {profile?.tokens ?? 0} / {profile?.max_tokens ?? 10}
                </div>
                <div className="text-[10px] text-muted-foreground uppercase">Tokens</div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Premium ({sub?.premium_tier_tokens ?? 100} tokens / {sub?.duration_days ?? 30}d)
              </span>
              <span className="font-mono font-bold text-foreground">
                ${formatUsdt(sub?.effective_price ?? "5.00")} USDT
              </span>
            </div>
            <Button
              type="button"
              size="md"
              onClick={() => setSubModalOpen(true)}
              disabled={subscribeMutation.isPending}
              className="w-full"
            >
              {subscribeMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Crown className="h-4 w-4" />
              )}
              {profile?.subscription === "premium" && profile.tokens === 0
                ? "Refill 100 Tokens from Wallet"
                : "Activate Premium from Wallet"}
            </Button>
          </div>
        </div>

        {/* Deposit Panel (shadcn Tabs) */}
        <div className="rounded-2xl border border-border bg-surface p-6">
          <Tabs defaultValue="nowpayments">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Deposit USDT</h2>
              <TabsList>
                <TabsTrigger value="nowpayments">NOWPayments</TabsTrigger>
                <TabsTrigger value="binance">Binance Pay</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="nowpayments" className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
                <img
                  src="/images/nowpayments_logo.png"
                  alt="NOWPayments"
                  className="h-7 w-auto rounded bg-zinc-950 px-2 py-1"
                />
                <p className="text-xs text-muted-foreground">
                  Automated USDT (BEP-20) checkout. Credits automatically on confirmation.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="np-amount">Amount (USDT, min $5)</Label>
                <Input
                  id="np-amount"
                  type="number"
                  min={5}
                  step="0.5"
                  value={npAmount}
                  onChange={(e) => setNpAmount(e.target.value)}
                  className="font-mono text-sm font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="np-note">Reference Note (Optional)</Label>
                <Input
                  id="np-note"
                  type="text"
                  value={npNote}
                  onChange={(e) => setNpNote(e.target.value)}
                  placeholder="Optional reference note"
                />
              </div>

              <Button
                type="button"
                size="md"
                onClick={() => {
                  setConfirmBep20(false);
                  setNpModalOpen(true);
                }}
                className="w-full"
              >
                <ShieldCheck className="h-4 w-4" />
                Review Payment Instructions
              </Button>
            </TabsContent>

            <TabsContent value="binance">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  manualDepositMutation.mutate();
                }}
                className="space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-border bg-background p-3.5">
                  <AppTooltip content="Click to enlarge Demo QR">
                    <button
                      type="button"
                      onClick={() => setQrModalOpen(true)}
                      className="group flex flex-col items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <img
                        src="/images/binance_qr_code.png?v=demo"
                        alt="Binance Pay Demo QR"
                        className="h-24 w-24 rounded-xl border border-border bg-white p-1.5 object-contain transition-transform group-hover:scale-105"
                      />
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-muted-foreground group-hover:text-foreground">
                        Click to Zoom
                      </span>
                    </button>
                  </AppTooltip>
                  <div className="space-y-1.5 text-xs min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-foreground">
                      <QrCode className="h-3.5 w-3.5 text-amber-500" /> Demo Binance Pay
                    </div>
                    {siteContent?.deposit_instructions ? (
                      <div
                        className="text-[11px] text-muted-foreground bf-prose"
                        dangerouslySetInnerHTML={{ __html: siteContent.deposit_instructions }}
                      />
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Scan the demo QR and submit any sample Order ID below to test the deposit
                        approval flow.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="binance-tx">Binance Order ID *</Label>
                    <Input
                      id="binance-tx"
                      required
                      value={binanceTxId}
                      onChange={(e) => setBinanceTxId(e.target.value)}
                      placeholder="e.g. 29481048291"
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="binance-amt">Amount Sent (USDT)</Label>
                    <Input
                      id="binance-amt"
                      type="number"
                      min={1}
                      step="0.01"
                      value={binanceAmount}
                      onChange={(e) => setBinanceAmount(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>

                <Input
                  value={binanceNote}
                  onChange={(e) => setBinanceNote(e.target.value)}
                  placeholder="Payment note (optional)"
                />

                <Button
                  type="submit"
                  size="md"
                  disabled={manualDepositMutation.isPending}
                  className="w-full"
                >
                  {manualDepositMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Submit for Verification
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ─── Payment History Table ─── */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="text-sm font-bold">Transaction History</h2>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filter payment status" className="h-8 w-[155px] text-xs">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="successful">Successful</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="partially_paid">Partially Paid</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {paymentsLoading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : !payments?.results.length ? (
          <div className="p-6">
            <EmptyState
              title="No transactions yet"
              description="Deposits, subscriptions, and token refills appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type / Method</th>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {payments.results.map((p) => (
                  <tr
                    key={p.payment_id}
                    onClick={() => setSelectedPayment(p)}
                    className="hover:bg-surface-elevated/35 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {formatDateTime(p.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold capitalize text-foreground">
                        {p.payment_type.replace("_", " ")}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{p.payment_method}</div>
                    </td>
                    <td
                      className="px-4 py-3 font-mono text-[11px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {p.transaction_id ? (
                        <CopyBadge value={p.transaction_id} size="sm" />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                      {p.amount ? `$${formatUsdt(p.amount)} ${p.currency}` : "Pending"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border",
                          statusBadge(p.status)
                        )}
                      >
                        {p.status.replace("_", " ")}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <AppTooltip content="View transaction details">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="View transaction details"
                            onClick={() => setSelectedPayment(p)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </AppTooltip>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => downloadPaymentReceiptPdf(p, user?.email)}
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ─── Subscription / Refill Confirmation Modal ─── */}
      <ResponsiveModal
        open={subModalOpen}
        onClose={() => !subscribeMutation.isPending && setSubModalOpen(false)}
        title={
          profile?.subscription === "premium" && profile.tokens === 0
            ? "Confirm Token Refill"
            : "Confirm Premium Activation"
        }
        subtitle="Deducted directly from your BinaryFusion USDT wallet"
        maxWidth="max-w-md"
      >
        {(() => {
          const priceNum = Number(sub?.effective_price ?? 5);
          const balNum = Number(profile?.balance ?? 0);
          const remaining = balNum - priceNum;
          const insufficient = remaining < 0;
          return (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-border bg-background p-4 space-y-2.5 font-mono">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-muted-foreground">Plan Allocation</span>
                  <span className="font-bold text-foreground">
                    {sub?.premium_tier_tokens ?? 100} tokens · {sub?.duration_days ?? 30}d
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-sans text-muted-foreground">Wallet Balance</span>
                  <span className="font-semibold text-foreground">${formatUsdt(balNum)} USDT</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-sans text-muted-foreground">Charge Amount</span>
                  <span className="font-bold text-rose-500">-${formatUsdt(priceNum)} USDT</span>
                </div>
                <div className="border-t border-border pt-2.5 flex items-center justify-between">
                  <span className="font-sans font-semibold text-foreground">
                    Balance After Payment
                  </span>
                  <span
                    className={cn(
                      "font-bold",
                      insufficient ? "text-rose-500" : "text-emerald-500"
                    )}
                  >
                    ${formatUsdt(Math.max(remaining, 0))} USDT
                  </span>
                </div>
              </div>

              {insufficient && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-500">
                  Insufficient USDT balance. Please deposit at least ${formatUsdt(Math.abs(remaining))}{" "}
                  USDT first.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={subscribeMutation.isPending}
                  onClick={() => setSubModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="md"
                  disabled={insufficient || subscribeMutation.isPending}
                  onClick={() => subscribeMutation.mutate()}
                >
                  {subscribeMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Crown className="h-4 w-4" />
                  )}
                  Confirm (${formatUsdt(priceNum)})
                </Button>
              </div>
            </div>
          );
        })()}
      </ResponsiveModal>

      {/* ─── Payment Details Modal ─── */}
      <ResponsiveModal
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title="Transaction Details"
        subtitle={selectedPayment ? formatDateTime(selectedPayment.created_at) : ""}
        maxWidth="max-w-md"
      >
        {selectedPayment && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {selectedPayment.payment_type.replace("_", " ")} · {selectedPayment.payment_method}
                </div>
                <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-foreground">
                  {selectedPayment.amount
                    ? `$${formatUsdt(selectedPayment.amount)} ${selectedPayment.currency}`
                    : "Pending Amount"}
                </div>
              </div>
              <span
                className={cn(
                  "rounded-md px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider border",
                  statusBadge(selectedPayment.status)
                )}
              >
                {selectedPayment.status.replace("_", " ")}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Transaction ID</span>
                {selectedPayment.transaction_id ? (
                  <CopyBadge value={selectedPayment.transaction_id} size="sm" />
                ) : (
                  <span className="font-mono text-muted-foreground">—</span>
                )}
              </div>
              {selectedPayment.payment_note && (
                <div className="border-t border-border/70 pt-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Note
                  </div>
                  <p className="text-foreground leading-relaxed">{selectedPayment.payment_note}</p>
                </div>
              )}
              {selectedPayment.remark && (
                <div className="border-t border-border/70 pt-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Admin Remark
                  </div>
                  <p className="text-foreground leading-relaxed">{selectedPayment.remark}</p>
                </div>
              )}
            </div>

            <Button
              type="button"
              size="md"
              onClick={() => downloadPaymentReceiptPdf(selectedPayment, user?.email)}
              className="w-full"
            >
              <Download className="h-4 w-4" />
              Download PDF Receipt
            </Button>
          </div>
        )}
      </ResponsiveModal>

      {/* ─── Binance Demo QR Zoom Modal ─── */}
      <ResponsiveModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Demo Binance Pay QR"
        subtitle="Sandbox QR code for testing the manual deposit flow"
        maxWidth="max-w-xs"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl border border-border bg-white p-3 shadow-md">
            <img
              src="/images/binance_qr_code.png?v=demo"
              alt="Enlarged Binance Pay Demo QR"
              className="h-56 w-56 object-contain"
            />
          </div>
          <p className="text-center text-[11px] text-muted-foreground">
            Safe demo QR — no real funds are transferred. Submit any sample Order ID in the form to
            test admin verification.
          </p>
        </div>
      </ResponsiveModal>

      {/* ─── Pre-Checkout Safety Dialog ─── */}
      <ResponsiveModal
        open={npModalOpen}
        onClose={() => !nowPaymentsMutation.isPending && setNpModalOpen(false)}
        title="Crypto Payment Instructions"
        subtitle="NOWPayments Hosted Gateway · USDT (BEP-20)"
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-border bg-background p-4 flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                Wallet Top-Up
              </div>
              <div className="text-sm font-bold text-foreground">BinaryFusion USDT Balance</div>
            </div>
            <div className="font-mono text-lg font-extrabold text-emerald-500">
              ${formatUsdt(npAmount)} USDT
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-500">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Network Requirements
            </div>
            <ul className="list-disc pl-4 space-y-1 text-muted-foreground leading-relaxed">
              <li>
                Send strictly{" "}
                <strong className="text-foreground">USDT on BNB Smart Chain (BEP-20)</strong>.
              </li>
              <li>Account for exchange withdrawal fees so the full invoice amount settles.</li>
              <li>Balance updates automatically once blockchain confirmations complete.</li>
            </ul>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-border bg-background p-3.5 cursor-pointer">
            <Checkbox
              checked={confirmBep20}
              onCheckedChange={(v) => setConfirmBep20(v === true)}
              className="mt-0.5"
            />
            <span className="text-xs text-foreground leading-relaxed">
              I confirm I will transfer strictly USDT over the BNB Smart Chain (BEP-20) network.
            </span>
          </label>

          <Button
            type="button"
            size="md"
            disabled={!confirmBep20 || nowPaymentsMutation.isPending}
            onClick={() => nowPaymentsMutation.mutate()}
            className="w-full"
          >
            {nowPaymentsMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            Proceed to NOWPayments Checkout
          </Button>
        </div>
      </ResponsiveModal>
    </div>
  );
}
