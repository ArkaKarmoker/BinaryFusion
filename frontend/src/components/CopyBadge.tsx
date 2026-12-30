"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { AppTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface CopyBadgeProps {
  value: string;
  label?: string;
  size?: "sm" | "default";
  className?: string;
}

export function CopyBadge({ value, label, size = "default", className }: CopyBadgeProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label || "Value"} copied`);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <AppTooltip content={copied ? "Copied" : `Copy ${label || value}`}>
      <button
        type="button"
        onClick={handleCopy}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 font-mono font-medium text-foreground hover:border-foreground/30 hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 cursor-pointer",
          size === "sm" ? "h-7 text-[11px]" : "h-8 text-xs",
          className
        )}
      >
        {label && <span className="font-sans text-muted-foreground">{label}:</span>}
        <span className="truncate max-w-[160px]">{value}</span>
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
      </button>
    </AppTooltip>
  );
}
