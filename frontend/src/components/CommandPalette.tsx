"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Activity,
  ArrowRight,
  ChartCandlestick,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers";
import {
  Dialog,
  DialogContent,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  group: "Markets" | "Navigation" | "Preferences";
  label: string;
  subtitle?: string;
  badge?: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

const MARKET_SHORTCUTS = [
  { symbol: "EURUSD=X", label: "EUR/USD", tag: "Forex" },
  { symbol: "GBPUSD=X", label: "GBP/USD", tag: "Forex" },
  { symbol: "USDJPY=X", label: "USD/JPY", tag: "Forex" },
  { symbol: "GC=F", label: "XAU/USD (Gold)", tag: "Commodity" },
  { symbol: "BTC-USD", label: "BTC/USD", tag: "Crypto" },
  { symbol: "ETH-USD", label: "ETH/USD", tag: "Crypto" },
  { symbol: "AAPL", label: "Apple (AAPL)", tag: "Stock" },
  { symbol: "NVDA", label: "NVIDIA (NVDA)", tag: "Stock" },
];

export function openCommandPalette() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("bf-open-command-palette"));
  }
}

export function CommandPalette() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    const onCustomOpen = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("bf-open-command-palette", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("bf-open-command-palette", onCustomOpen);
    };
  }, []);

  const items = useMemo<CommandItem[]>(() => {
    const navigate = (href: string) => {
      setOpen(false);
      router.push(href);
    };

    const list: CommandItem[] = [];

    if (user) {
      for (const m of MARKET_SHORTCUTS) {
        list.push({
          id: `market-${m.symbol}`,
          group: "Markets",
          label: `Analyze ${m.label}`,
          subtitle: m.symbol,
          badge: m.tag,
          keywords: `${m.symbol} ${m.label} ${m.tag} analyze chart signal`,
          icon: TrendingUp,
          onSelect: () => navigate(`/terminal?symbol=${encodeURIComponent(m.symbol)}`),
        });
      }

      list.push(
        {
          id: "nav-terminal",
          group: "Navigation",
          label: "Market Terminal",
          subtitle: "Live chart & technical consensus engine",
          keywords: "terminal chart analysis forex crypto stocks commodities",
          icon: ChartCandlestick,
          onSelect: () => navigate("/terminal"),
        },
        {
          id: "nav-dashboard",
          group: "Navigation",
          label: "Dashboard Overview",
          subtitle: "KPIs, tokens & recent market activity",
          keywords: "dashboard overview home metrics kpi",
          icon: LayoutDashboard,
          onSelect: () => navigate("/dashboard"),
        },
        {
          id: "nav-history",
          group: "Navigation",
          label: "Analysis History",
          subtitle: "Review past readings & export history",
          keywords: "signals history log past analyses",
          icon: Activity,
          onSelect: () => navigate("/dashboard/signals"),
        },
        {
          id: "nav-billing",
          group: "Navigation",
          label: "Wallet & Billing",
          subtitle: "USDT deposits, plans & token refills",
          keywords: "billing wallet deposit usdt subscription tokens",
          icon: CreditCard,
          onSelect: () => navigate("/dashboard/billing"),
        },
        {
          id: "nav-support",
          group: "Navigation",
          label: "Support Center",
          subtitle: "Open or track a support ticket",
          keywords: "support help ticket contact",
          icon: LifeBuoy,
          onSelect: () => navigate("/dashboard/support"),
        },
        {
          id: "nav-settings",
          group: "Navigation",
          label: "Account Settings",
          subtitle: "Profile, timezone & automation preferences",
          keywords: "settings profile avatar password timezone",
          icon: Settings,
          onSelect: () => navigate("/dashboard/settings"),
        }
      );

      if (user.role === "ADMIN") {
        list.push(
          {
            id: "nav-admin",
            group: "Navigation",
            label: "Admin Overview",
            subtitle: "Platform KPIs, graph & operations",
            keywords: "admin console overview ops metrics",
            icon: Shield,
            onSelect: () => navigate("/admin"),
          },
          {
            id: "nav-admin-users",
            group: "Navigation",
            label: "Admin · Traders",
            subtitle: "Create, edit, suspend & promote users",
            keywords: "admin users traders accounts roles",
            icon: Shield,
            onSelect: () => navigate("/admin/users"),
          },
          {
            id: "nav-admin-payments",
            group: "Navigation",
            label: "Admin · Deposits & Billing",
            subtitle: "Approve deposits & issue wallet credits",
            keywords: "admin payments deposits bonus credit",
            icon: Shield,
            onSelect: () => navigate("/admin/payments"),
          },
          {
            id: "nav-admin-analyses",
            group: "Navigation",
            label: "Admin · Analyses Log",
            subtitle: "Inspect & moderate all platform analyses",
            keywords: "admin analyses signals predictions log",
            icon: Shield,
            onSelect: () => navigate("/admin/analyses"),
          },
          {
            id: "nav-admin-calendar",
            group: "Navigation",
            label: "Admin · Economic Calendar",
            subtitle: "View, filter, export & sync macro events",
            keywords: "admin economic calendar forex factory events news",
            icon: Shield,
            onSelect: () => navigate("/admin/calendar"),
          },
          {
            id: "nav-admin-tickets",
            group: "Navigation",
            label: "Admin · Support Tickets",
            subtitle: "Reply, resolve & manage trader tickets",
            keywords: "admin support tickets helpdesk",
            icon: Shield,
            onSelect: () => navigate("/admin/tickets"),
          },
          {
            id: "nav-admin-newsletter",
            group: "Navigation",
            label: "Admin · Newsletter",
            subtitle: "Manage email subscribers & CSV export",
            keywords: "admin newsletter subscribers emails csv",
            icon: Shield,
            onSelect: () => navigate("/admin/newsletter"),
          },
          {
            id: "nav-admin-settings",
            group: "Navigation",
            label: "Admin · Platform Settings",
            subtitle: "Pricing, token quotas, billing cycle & sweeps",
            keywords: "admin settings pricing tokens billing cron",
            icon: Shield,
            onSelect: () => navigate("/admin/settings"),
          }
        );
      }
    }

    list.push({
      id: "pref-theme",
      group: "Preferences",
      label: resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
      subtitle: "Toggle interface appearance",
      keywords: "theme dark light mode appearance",
      icon: resolvedTheme === "dark" ? Sun : Moon,
      onSelect: () => {
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
        setOpen(false);
      },
    });

    if (user) {
      list.push({
        id: "pref-logout",
        group: "Preferences",
        label: "Sign Out",
        subtitle: `Signed in as ${user.first_name || user.username}`,
        keywords: "logout sign out exit account",
        icon: LogOut,
        onSelect: async () => {
          setOpen(false);
          await logout();
          toast.success("Signed out");
          router.push("/login");
        },
      });
    }

    return list;
  }, [user, resolvedTheme, router, setTheme, logout]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  const safeIndex = Math.min(activeIndex, Math.max(filtered.length - 1, 0));

  const groups: Array<"Markets" | "Navigation" | "Preferences"> = [
    "Navigation",
    "Markets",
    "Preferences",
  ];

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setQuery("");
      setActiveIndex(0);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogContent className="bf-popover-panel fixed left-1/2 top-[14vh] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border border-foreground/15 bg-surface shadow-2xl shadow-black/50 focus:outline-none">
          <DialogTitle className="sr-only">Quick Command Palette</DialogTitle>

        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-border px-4 h-12">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === "Enter" && filtered[safeIndex]) {
                e.preventDefault();
                filtered[safeIndex].onSelect();
              }
            }}
            placeholder="Jump to a page, symbol, or action..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="inline-flex h-5 items-center rounded border border-border bg-background px-1.5 font-mono text-[10px] font-semibold text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No matching commands for &ldquo;{query}&rdquo;
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = filtered.filter((item) => item.group === groupName);
              if (groupItems.length === 0) return null;
              return (
                <div key={groupName} className="space-y-0.5">
                  <div className="px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {groupName}
                  </div>
                  {groupItems.map((item) => {
                    const idx = filtered.indexOf(item);
                    const isActive = idx === safeIndex;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.onSelect}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer",
                          isActive
                            ? "bg-surface-elevated text-foreground"
                            : "text-muted-foreground hover:bg-surface-elevated/60 hover:text-foreground"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-md border shrink-0 transition-colors",
                              isActive
                                ? "border-foreground/25 bg-foreground text-background"
                                : "border-border bg-background text-muted-foreground"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate">
                              {item.label}
                            </div>
                            {item.subtitle && (
                              <div className="text-[11px] text-muted-foreground truncate">
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.badge && (
                            <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                              {item.badge}
                            </span>
                          )}
                          {isActive && <ArrowRight className="h-3.5 w-3.5 text-foreground" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-border bg-background/60 px-4 py-2 font-mono text-[10px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
          </div>
          <span>⌘K / Ctrl+K</span>
        </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}
