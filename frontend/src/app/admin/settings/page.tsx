"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, RefreshCw, RotateCcw, Save, Wrench } from "lucide-react";
import { toast } from "sonner";
import { adminApi, billingApi } from "@/lib/api";
import type { BillingConfigResponse } from "@/lib/types";
import { RichTextEditor } from "@/components/RichTextEditor";
import { Skeleton } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

function AdminSettingsForm({ initial }: { initial: BillingConfigResponse }) {
  const queryClient = useQueryClient();

  const [price, setPrice] = useState(initial.subscription.price);
  const [discountedPrice, setDiscountedPrice] = useState(
    initial.subscription.discounted_price || ""
  );
  const [isDiscounted, setIsDiscounted] = useState(initial.subscription.is_discounted);
  const [freeTokens, setFreeTokens] = useState(initial.subscription.free_tier_tokens);
  const [premiumTokens, setPremiumTokens] = useState(initial.subscription.premium_tier_tokens);
  const [durationDays, setDurationDays] = useState(initial.subscription.duration_days);
  const [binancePayId, setBinancePayId] = useState(initial.site_content.binance_pay_id);
  const [instructions, setInstructions] = useState(initial.site_content.deposit_instructions);

  const saveMutation = useMutation({
    mutationFn: () =>
      adminApi.updateBillingConfig({
        subscription: {
          price,
          discounted_price: discountedPrice || null,
          is_discounted: isDiscounted,
          free_tier_tokens: freeTokens,
          premium_tier_tokens: premiumTokens,
          duration_days: durationDays,
        },
        site_content: {
          binance_pay_id: binancePayId,
          deposit_instructions: instructions,
        },
      }),
    onSuccess: () => {
      toast.success("Platform configuration saved");
      queryClient.invalidateQueries({ queryKey: ["public-billing-config"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Save failed"),
  });

  const subCheckMutation = useMutation({
    mutationFn: adminApi.runSubscriptionCheck,
    onSuccess: (res) => {
      toast.success(
        `Sweep done: ${res.renewed} renewed, ${res.downgraded} downgraded (${res.processed} checked)`
      );
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: () => toast.error("Expiry check failed"),
  });

  const syncCalendarMutation = useMutation({
    mutationFn: adminApi.syncCalendar,
    onSuccess: (res) => {
      toast.success(`Synced ${res.count} economic calendar events`);
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["economic-calendar"] });
    },
    onError: () => toast.error("Calendar sync failed"),
  });

  const resetDemoMutation = useMutation({
    mutationFn: adminApi.resetDemoSandbox,
    onSuccess: (res) => {
      toast.success(
        `Demo sandbox restored (${res.seeded_users} users, ${res.seeded_predictions} analyses)`
      );
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Demo reset failed"),
  });

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="rounded-2xl border border-border bg-surface p-6 space-y-5 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="cfg-price">Regular Price (USDT)</Label>
            <Input
              id="cfg-price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cfg-disc">Discounted Price (USDT)</Label>
            <Input
              id="cfg-disc"
              value={discountedPrice}
              onChange={(e) => setDiscountedPrice(e.target.value)}
              className="font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="cfg-free">Free Tier Tokens</Label>
            <Input
              id="cfg-free"
              type="number"
              min={1}
              value={freeTokens}
              onChange={(e) => setFreeTokens(Number(e.target.value))}
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cfg-prem">Premium Tier Tokens</Label>
            <Input
              id="cfg-prem"
              type="number"
              min={1}
              value={premiumTokens}
              onChange={(e) => setPremiumTokens(Number(e.target.value))}
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cfg-days">Billing Cycle (Days)</Label>
            <Input
              id="cfg-days"
              type="number"
              min={1}
              max={365}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="font-mono"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
          <div>
            <div className="font-semibold text-foreground">Apply Discounted Price Publicly</div>
            <div className="text-[11px] text-muted-foreground">
              Display promotional pricing on landing and billing pages
            </div>
          </div>
          <Switch
            aria-label="Apply discounted price publicly"
            checked={isDiscounted}
            onCheckedChange={setIsDiscounted}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cfg-bpid">Binance Pay ID (Optional / Demo Reference)</Label>
          <Input
            id="cfg-bpid"
            value={binancePayId}
            onChange={(e) => setBinancePayId(e.target.value)}
            className="font-mono"
          />
        </div>

        <div className="space-y-1.5">
          <Label>Deposit Instructions (Rich Text)</Label>
          <RichTextEditor value={instructions} onChange={setInstructions} />
        </div>

        <Button type="submit" size="md" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Configuration
        </Button>
      </form>

      {/* Scheduled Operations & Maintenance Controls */}
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-foreground" />
          <h2 className="text-sm font-bold text-foreground">Scheduled Operations</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-background p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-foreground">Subscription Expiry Sweep</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Process expired Premium plans &amp; auto-renewals
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={subCheckMutation.isPending}
              onClick={() => subCheckMutation.mutate()}
            >
              {subCheckMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              Run
            </Button>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-foreground">Economic Calendar Sync</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Pull latest Forex Factory weekly events
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={syncCalendarMutation.isPending}
              onClick={() => syncCalendarMutation.mutate()}
            >
              {syncCalendarMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Sync
            </Button>
          </div>

          <div className="sm:col-span-2 rounded-xl border border-border bg-background p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-foreground">Demo Sandbox Reset</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Restore protected demo accounts &amp; 7-day sample records (runs automatically every 1h)
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={resetDemoMutation.isPending}
              onClick={() => resetDemoMutation.mutate()}
            >
              {resetDemoMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              Reset Now
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["public-billing-config"],
    queryFn: billingApi.getConfig,
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-extrabold tracking-[-0.025em]">Platform Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Configure subscription pricing, quotas, billing duration, deposit details, and ops jobs.
        </p>
      </div>

      {isLoading || !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <AdminSettingsForm key={JSON.stringify(data)} initial={data} />
      )}
    </div>
  );
}
