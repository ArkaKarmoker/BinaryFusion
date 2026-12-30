"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ChartCandlestick,
  ChevronDown,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";
import { useAuth } from "./providers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const NAV_SECTIONS = [
  { id: "algorithm", href: "/#algorithm", label: "Algorithm" },
  { id: "workflow", href: "/#workflow", label: "Workflow" },
  { id: "mobile-app", href: "/#mobile-app", label: "Android App" },
  { id: "pricing", href: "/#pricing", label: "Pricing" },
  { id: "faq", href: "/#faq", label: "FAQ" },
] as const;

type SectionId = (typeof NAV_SECTIONS)[number]["id"];

export function Navbar({ transparentOnTop = false }: { transparentOnTop?: boolean } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const programScrollingRef = useRef(false);
  const programScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const subscribeScroll = useCallback((cb: () => void) => {
    window.addEventListener("scroll", cb, { passive: true });
    return () => window.removeEventListener("scroll", cb);
  }, []);

  const scrolled = useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 16,
    () => false
  );

  useEffect(() => {
    if (!isHome) return;

    const resolveActive = (): SectionId | null => {
      if (window.scrollY <= 80) return null;
      const docHeight = document.documentElement.scrollHeight;
      const atBottom =
        docHeight > window.innerHeight &&
        window.innerHeight + window.scrollY >= docHeight - 60;
      if (atBottom) return "faq";

      for (let i = NAV_SECTIONS.length - 1; i >= 0; i--) {
        const el = document.getElementById(NAV_SECTIONS[i].id);
        if (el && el.getBoundingClientRect().top <= 160) {
          return NAV_SECTIONS[i].id;
        }
      }
      return null;
    };

    const onScroll = () => {
      if (programScrollingRef.current) return;
      setActiveSection(resolveActive());
    };

    const raf = window.requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      if (programScrollTimerRef.current) clearTimeout(programScrollTimerRef.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isHome]);

  const isBlended = transparentOnTop && !scrolled && !mobileOpen;

  const handleSectionClick = (e: React.MouseEvent<HTMLAnchorElement>, id: SectionId) => {
    setMobileOpen(false);
    if (!isHome) return;
    e.preventDefault();
    programScrollingRef.current = true;
    if (programScrollTimerRef.current) clearTimeout(programScrollTimerRef.current);
    programScrollTimerRef.current = setTimeout(() => {
      programScrollingRef.current = false;
    }, 750);
    setActiveSection(id);
    window.history.replaceState(null, "", `/#${id}`);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out");
    router.push("/login");
  };

  return (
    <header
      className={
        transparentOnTop
          ? `fixed top-0 inset-x-0 z-40 transition-all duration-200 ${
              isBlended
                ? "border-b border-transparent bg-transparent shadow-none"
                : "border-b border-border bg-background/85 backdrop-blur-md shadow-[var(--shadow-header)]"
            }`
          : "sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md"
      }
    >
      <div className="relative mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo href="/" size="md" />

        <nav className="hidden md:flex items-center gap-7 absolute left-1/2 -translate-x-1/2">
          {NAV_SECTIONS.map((item) => {
            const isActive = isHome && activeSection === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={(e) => handleSectionClick(e, item.id)}
                className={cn(
                  "relative inline-block py-1 text-[13px] font-medium transition-colors focus-visible:outline-none after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-full after:rounded-full after:bg-foreground after:origin-left after:transition-transform after:duration-300 after:ease-out motion-reduce:after:transition-none",
                  isActive
                    ? "text-foreground font-semibold after:scale-x-100"
                    : isBlended
                      ? "text-foreground/75 hover:text-foreground after:scale-x-0 hover:after:scale-x-100 focus-visible:after:scale-x-100"
                      : "text-muted-foreground hover:text-foreground after:scale-x-0 hover:after:scale-x-100 focus-visible:after:scale-x-100"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle
            className={
              isBlended
                ? "border-foreground/15 bg-surface/80 backdrop-blur-sm text-foreground/85 hover:text-foreground"
                : undefined
            }
          />
          {!loading && user ? (
            <>
              <Link
                href="/terminal"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-semibold text-background hover:opacity-90 transition-opacity shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
              >
                <ChartCandlestick className="h-3.5 w-3.5" />
                Terminal
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Account menu"
                    className={`hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border pl-1.5 pr-2 text-xs font-medium text-foreground hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 cursor-pointer ${
                      isBlended
                        ? "border-foreground/15 bg-surface/80 backdrop-blur-sm"
                        : "border-border bg-surface"
                    }`}
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-foreground text-[10px] font-bold text-background overflow-hidden shrink-0">
                      {user.profile.avatar_url ? (
                        <img
                          src={user.profile.avatar_url}
                          alt={user.first_name || user.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        user.profile.initial || user.username.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span className="max-w-[110px] truncate">
                      {[user.first_name, user.last_name].filter(Boolean).join(" ") || user.username}
                    </span>
                    <ChevronDown className="h-3 w-3 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-foreground text-xs font-bold text-background overflow-hidden shrink-0">
                        {user.profile.avatar_url ? (
                          <img
                            src={user.profile.avatar_url}
                            alt={user.first_name || user.username}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          user.profile.initial || user.username.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <div className="flex flex-col space-y-0.5 min-w-0">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {[user.first_name, user.last_name].filter(Boolean).join(" ") ||
                            user.username}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground truncate">
                          {user.email} · UID {user.profile.uid}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={() => router.push("/dashboard")}>
                      <LayoutDashboard /> Dashboard
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => router.push("/dashboard/billing")}>
                      <CreditCard /> Wallet &amp; Billing
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => router.push("/dashboard/settings")}>
                      <Settings /> Settings
                    </DropdownMenuItem>
                    {user.role === "ADMIN" && (
                      <DropdownMenuItem onSelect={() => router.push("/admin")}>
                        <Shield /> Admin Console
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={handleLogout}
                    className="text-rose-500 focus:text-rose-500 focus:bg-rose-500/10"
                  >
                    <LogOut /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`hidden sm:inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium hover:text-foreground transition-colors ${
                  isBlended ? "text-foreground/80" : "text-muted-foreground"
                }`}
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-foreground px-3 text-xs font-semibold text-background hover:opacity-90 transition-opacity"
              >
                Get Started
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-background px-4 py-3.5 space-y-1">
          {NAV_SECTIONS.map((item) => {
            const isActive = isHome && activeSection === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={(e) => handleSectionClick(e, item.id)}
                className={cn(
                  "block rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-surface-elevated text-foreground font-semibold"
                    : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {user ? (
            <div className="pt-2.5 mt-2 border-t border-border grid grid-cols-2 gap-2">
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="text-center rounded-lg border border-border py-2 text-xs font-semibold"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                className="rounded-lg border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-semibold text-rose-500 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-2.5 mt-2 border-t border-border flex gap-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center rounded-lg border border-border py-2 text-xs font-semibold"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center rounded-lg bg-foreground text-background py-2 text-xs font-semibold"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
