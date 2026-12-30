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

interface SlideOverSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function SlideOverSheet({
  open,
  onClose,
  title,
  description,
  widthClass = "max-w-xl",
  footer,
  children,
}: SlideOverSheetProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogContent
          className={cn(
            "bf-sheet-panel fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-border bg-surface shadow-2xl focus:outline-none",
            widthClass
          )}
        >
          <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-4 shrink-0">
            <div className="min-w-0">
              <DialogTitle className="truncate">{title}</DialogTitle>
              {description ? (
                <DialogDescription>{description}</DialogDescription>
              ) : (
                <DialogDescription className="sr-only">Side drawer panel</DialogDescription>
              )}
            </div>
            <DialogClose
              aria-label="Close panel"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogClose>
          </header>
          <div className="flex-1 overflow-y-auto p-6">{children}</div>
          {footer && (
            <footer className="border-t border-border bg-surface-elevated/40 px-6 py-4 shrink-0">
              {footer}
            </footer>
          )}
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}
