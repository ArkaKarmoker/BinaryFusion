"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/providers";

function formatRemainingMinutes(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return "every 1h";
  const diffMs = new Date(iso).getTime() - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 60_000) return "shortly";
  const mins = Math.ceil(diffMs / 60_000);
  return `in ${mins}m`;
}

export function DemoSandboxBanner() {
  const { user } = useAuth();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!user?.is_demo) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [user?.is_demo]);

  if (!user?.is_demo) return null;

  const resetLabel = formatRemainingMinutes(user.demo_next_reset_at, nowMs);

  return (
    <div className="border-b border-border bg-surface/80 px-4 sm:px-6 py-1.5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span className="font-semibold text-foreground">Demo Sandbox</span>
          <span className="hidden sm:inline">
            · Interactive preview protected against destructive changes.
          </span>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground shrink-0">
          Auto-reset {resetLabel}
        </span>
      </div>
    </div>
  );
}
