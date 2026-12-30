import Link from "next/link";
import { cn } from "@/lib/utils";

interface LegalFooterProps {
  current: "terms" | "privacy";
}

export function LegalFooter({ current }: LegalFooterProps) {
  return (
    <footer className="border-t border-border bg-surface/50 py-8">
      <div className="mx-auto flex max-w-4xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-muted-foreground">
        <p>© {new Date().getFullYear()} BinaryFusion · support@binaryfusion.trade</p>

        <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-5">
          <Link
            href="/terms"
            className={cn(
              "transition-colors hover:text-foreground",
              current === "terms" && "font-semibold text-foreground"
            )}
          >
            Terms of Service
          </Link>
          <Link
            href="/privacy"
            className={cn(
              "transition-colors hover:text-foreground",
              current === "privacy" && "font-semibold text-foreground"
            )}
          >
            Privacy Policy
          </Link>
          <Link
            href="/terms#section-9"
            className="transition-colors hover:text-foreground"
          >
            Risk Disclosure
          </Link>
          <Link href="/" className="transition-colors hover:text-foreground">
            Home
          </Link>
        </nav>
      </div>
    </footer>
  );
}
