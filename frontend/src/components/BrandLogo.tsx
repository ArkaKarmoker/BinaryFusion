"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  iconOnly?: boolean;
  className?: string;
}

export function BrandLogo({
  href = "/",
  size = "md",
  subtitle,
  iconOnly = false,
  className,
}: BrandLogoProps) {
  const pathname = usePathname();
  const dims =
    size === "sm"
      ? "h-7 w-7 rounded-[7px]"
      : size === "lg"
        ? "h-10 w-10 rounded-[11px]"
        : "h-8 w-8 rounded-[8.5px]";

  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none leading-none", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-border shadow-[0_1px_2px_rgba(0,0,0,0.22)]",
          dims
        )}
      >
        <img
          src="/images/logo-dark.png?v=2"
          alt="BinaryFusion"
          className="hidden dark:block h-full w-full object-cover"
        />
        <img
          src="/images/logo-light.png?v=2"
          alt="BinaryFusion"
          className="block dark:hidden h-full w-full object-cover"
        />
      </span>
      {!iconOnly && (
        <span className="flex flex-col justify-center leading-none">
          <span
            className={cn(
              "font-bold tracking-[-0.03em] text-foreground leading-none",
              size === "sm" ? "text-[13px]" : size === "lg" ? "text-lg" : "text-[15px]"
            )}
          >
            BINARY<span className="text-muted-foreground font-semibold">FUSION</span>
          </span>
          {subtitle && (
            <span className="text-[9.5px] font-mono font-medium uppercase tracking-[0.14em] text-muted-foreground mt-1 leading-none">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );

  if (!href) return content;

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === href) {
      e.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(null, "", href);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <Link
      href={href}
      onClick={handleClick}
      className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 rounded-lg"
    >
      {content}
    </Link>
  );
}
