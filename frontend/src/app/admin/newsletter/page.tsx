"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  MailPlus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import { EmptyState, Skeleton } from "@/components/StateViews";
import { CopyBadge } from "@/components/CopyBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppTooltip } from "@/components/ui/tooltip";
import { formatDateTime } from "@/lib/utils";

export default function AdminNewsletterPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-newsletter", search, page],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), page_size: "25" });
      if (search.trim()) p.set("search", search.trim());
      return adminApi.getNewsletter(p);
    },
  });

  const addMutation = useMutation({
    mutationFn: () => adminApi.addNewsletter(newEmail.trim()),
    onSuccess: () => {
      toast.success("Subscriber added");
      setNewEmail("");
      queryClient.invalidateQueries({ queryKey: ["admin-newsletter"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not add subscriber"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteNewsletter(id),
    onSuccess: () => {
      toast.success("Subscriber removed");
      queryClient.invalidateQueries({ queryKey: ["admin-newsletter"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Delete failed"),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 25)) : 1;

  const exportCsv = () => {
    if (!data?.results.length) return;
    const csv = [
      ["Email", "Active", "Subscribed At"],
      ...data.results.map((s) => [s.email, String(s.is_active), s.subscribed_at]),
    ]
      .map((row) => row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `binaryfusion-newsletter-p${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Newsletter Subscribers</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage release-notes audience, add emails, or export subscriber CSVs.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!data?.results.length}
          onClick={exportCsv}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      {/* Search + Quick Add */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search subscriber email..."
            className="h-9 pl-9 text-xs bg-surface"
          />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newEmail.trim()) addMutation.mutate();
          }}
          className="flex items-center gap-2"
        >
          <Input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Add email address..."
            className="h-9 w-56 text-xs bg-surface"
          />
          <Button type="submit" size="default" disabled={addMutation.isPending}>
            {addMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MailPlus className="h-3.5 w-3.5" />
            )}
            Add
          </Button>
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <div className="p-6">
            <EmptyState
              title="No newsletter subscribers yet"
              description="Emails submitted via the landing page newsletter form appear here."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Email Address</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Subscribed At</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.results.map((sub) => (
                    <tr
                      key={sub.id}
                      className="hover:bg-surface-elevated/35 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <CopyBadge value={sub.email} size="sm" />
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-500">
                          {sub.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDateTime(sub.subscribed_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <AppTooltip content="Remove subscriber">
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            aria-label="Remove subscriber"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(sub.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </AppTooltip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({data.count} subscribers)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
