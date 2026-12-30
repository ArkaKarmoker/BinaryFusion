"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowLeft,
  Calendar,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { useAuth } from "@/components/providers";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { openCommandPalette } from "@/components/CommandPalette";
import { DemoSandboxBanner } from "@/components/DemoSandboxBanner";
import { AppTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "bf_admin_sidebar_collapsed";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const subscribeSidebar = useCallback((onStoreChange: () => void) => {
    window.addEventListener("storage", onStoreChange);
    window.addEventListener("bf-admin-sidebar-change", onStoreChange);
    return () => {
      window.removeEventListener("storage", onStoreChange);
      window.removeEventListener("bf-admin-sidebar-change", onStoreChange);
    };
  }, []);

  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    () => {
      try {
        return localStorage.getItem(STORAGE_KEY) === "true";
      } catch {
        return false;
      }
    },
    () => false
  );

  const setCollapsed = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    try {
      const current = localStorage.getItem(STORAGE_KEY) === "true";
      const val = typeof next === "function" ? next(current) : next;
      localStorage.setItem(STORAGE_KEY, String(val));
      window.dispatchEvent(new Event("bf-admin-sidebar-change"));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "b") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setCollapsed((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCollapsed]);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace("/login?error=Admin+sign+in+required");
      } else if (user.role !== "ADMIN") {
        router.replace("/dashboard?error=Admin+access+required");
      }
    }
  }, [loading, user, router]);

  const { data: overview } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: adminApi.getOverview,
    enabled: Boolean(user && user.role === "ADMIN"),
    refetchInterval: 30_000,
  });

  const navItems = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true, badge: 0 },
    {
      href: "/admin/payments",
      label: "Deposits & Billing",
      icon: CreditCard,
      badge: overview?.pending_deposits ?? 0,
    },
    { href: "/admin/users", label: "Traders", icon: Users, badge: 0 },
    { href: "/admin/analyses", label: "Analyses Log", icon: Activity, badge: 0 },
    { href: "/admin/calendar", label: "Economic Calendar", icon: Calendar, badge: 0 },
    {
      href: "/admin/tickets",
      label: "Support Tickets",
      icon: LifeBuoy,
      badge: overview?.open_tickets ?? 0,
    },
    { href: "/admin/newsletter", label: "Newsletter", icon: Mail, badge: 0 },
    { href: "/admin/settings", label: "Platform Settings", icon: Settings, badge: 0 },
  ];

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out");
    router.push("/login");
  };

  if (loading || !user || user.role !== "ADMIN") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const currentNav =
    navItems.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ) || navItems[0];

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className={cn(
          "hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface z-30 transition-[width] duration-200 ease-out",
          collapsed ? "lg:w-[68px]" : "lg:w-60"
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-border",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          {collapsed ? (
            <AppTooltip content="Expand sidebar (Ctrl+B)" side="right">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                className="group relative flex h-9 w-9 items-center justify-center rounded-lg hover:bg-surface-elevated cursor-pointer"
              >
                <span className="transition-opacity group-hover:opacity-0">
                  <BrandLogo href="" size="sm" iconOnly />
                </span>
                <PanelLeftOpen className="absolute h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            </AppTooltip>
          ) : (
            <>
              <BrandLogo href="/admin" size="sm" subtitle="Admin Ops" />
              <AppTooltip content="Collapse sidebar (Ctrl+B)" side="right">
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-label="Collapse sidebar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </AppTooltip>
            </>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <AppTooltip key={item.href} content={item.label} side="right" disabled={!collapsed}>
                <Link
                  href={item.href}
                  className={cn(
                    "relative flex h-9 items-center rounded-lg text-xs font-medium transition-colors",
                    collapsed ? "mx-auto w-9 justify-center" : "gap-2.5 px-3",
                    active
                      ? "bg-foreground text-background font-semibold shadow-2xs"
                      : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="truncate">{item.label}</span>
                      {item.badge > 0 && (
                        <span
                          className={cn(
                            "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold",
                            active
                              ? "bg-background/15 text-background"
                              : "bg-amber-500/15 text-amber-500"
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                  {collapsed && item.badge > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500" />
                  )}
                </Link>
              </AppTooltip>
            );
          })}
        </nav>

        <div className="border-t border-border p-2.5 space-y-1.5">
          <AppTooltip content="Trader Portal" side="right" disabled={!collapsed}>
            <Link
              href="/dashboard"
              className={cn(
                "flex h-9 items-center justify-center rounded-lg border border-border bg-surface-elevated/60 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors",
                collapsed ? "mx-auto w-9" : "gap-2 px-3"
              )}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Trader Portal</span>}
            </Link>
          </AppTooltip>
          <AppTooltip content="Sign Out" side="right" disabled={!collapsed}>
            <button
              type="button"
              onClick={handleLogout}
              className={cn(
                "flex h-9 w-full items-center rounded-lg text-xs font-medium text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 transition-colors cursor-pointer",
                collapsed ? "mx-auto w-9 justify-center" : "gap-2 px-3"
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </AppTooltip>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/65" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-72 max-w-xs flex-col bg-surface border-r border-border p-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <BrandLogo href="/admin" size="sm" subtitle="Admin Ops" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-elevated cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium",
                      active
                        ? "bg-foreground text-background font-semibold"
                        : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span
                        className={cn(
                          "ml-auto rounded-full px-2 py-0.5 font-mono text-[10px] font-bold",
                          active
                            ? "bg-background/15 text-background"
                            : "bg-amber-500/20 text-amber-500"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="space-y-2 border-t border-border pt-3">
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-lg border border-border bg-surface-elevated py-2 text-xs font-semibold"
              >
                <ArrowLeft className="h-4 w-4" /> Trader Portal
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-semibold text-rose-500 cursor-pointer"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[padding-left] duration-200 ease-out",
          collapsed ? "lg:pl-[68px]" : "lg:pl-60"
        )}
      >
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-muted-foreground hidden sm:inline">Admin Ops</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 hidden sm:inline shrink-0" />
              <span className="font-semibold text-foreground truncate">{currentNav.label}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <AppTooltip content="Quick Jump (Ctrl+K)">
              <button
                type="button"
                onClick={openCommandPalette}
                className="hidden md:inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-xs text-muted-foreground hover:border-foreground/30 hover:text-foreground transition-colors cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Quick Jump</span>
                <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                  Ctrl K
                </kbd>
              </button>
            </AppTooltip>
            <span className="hidden sm:inline text-xs text-muted-foreground font-mono">
              {user.email}
            </span>
            <ThemeToggle />
          </div>
        </header>

        <DemoSandboxBanner />

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
