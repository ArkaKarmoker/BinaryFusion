"use client";

import React from "react";
import { X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ResponsiveModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}

/**
 * Accessible Radix Dialog that presents centered on desktop and as a bottom sheet on mobile.
 */
export function ResponsiveModal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-lg",
  children,
}: ResponsiveModalProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogContent
          className={cn(
            "bf-modal-panel fixed z-50 left-1/2 bottom-0 sm:bottom-auto sm:top-1/2 -translate-x-1/2 sm:-translate-y-1/2 w-full rounded-t-3xl sm:rounded-2xl border border-border bg-surface shadow-2xl flex flex-col max-h-[90vh] overflow-hidden focus:outline-none",
            maxWidth
          )}
        >
          <div className="mx-auto my-2.5 h-1.5 w-12 rounded-full bg-muted-foreground/30 sm:hidden shrink-0" />
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4 shrink-0">
            <div className="min-w-0">
              <DialogTitle>{title || "Dialog"}</DialogTitle>
              {subtitle ? (
                <DialogDescription>{subtitle}</DialogDescription>
              ) : (
                <DialogDescription className="sr-only">Modal dialog</DialogDescription>
              )}
            </div>
            <DialogClose
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogClose>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain p-6">{children}</div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}
