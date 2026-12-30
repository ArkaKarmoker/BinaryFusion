"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Loader2,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";
import type { User } from "@/lib/types";
import { useAuth } from "@/components/providers";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { EmptyState, Skeleton } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AppTooltip } from "@/components/ui/tooltip";
import { cn, formatUsdt } from "@/lib/utils";

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { user: currentAdmin } = useAuth();

  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [editForm, setEditForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    telegram: "",
    phone: "",
    subscription: "free",
    subscription_end_date: "",
    tokens: 10,
    max_tokens: 10,
    balance: "0.00",
    balance_note: "",
    is_active: true,
    is_staff: false,
    new_password: "",
  });

  const [createForm, setCreateForm] = useState({
    username: "",
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    subscription: "free",
    tokens: 10,
    balance: "0.00",
    is_staff: false,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users", search, planFilter, roleFilter, statusFilter, page],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), page_size: "20" });
      if (search.trim()) p.set("search", search.trim());
      if (planFilter !== "ALL") p.set("subscription", planFilter);
      if (roleFilter !== "ALL") p.set("role", roleFilter);
      if (statusFilter !== "ALL") p.set("is_active", statusFilter);
      return adminApi.getUsers(p);
    },
  });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createUser(createForm),
    onSuccess: (created) => {
      toast.success(`Account '${created.username}' created`);
      setCreateOpen(false);
      setCreateForm({
        username: "",
        email: "",
        password: "",
        first_name: "",
        last_name: "",
        subscription: "free",
        tokens: 10,
        balance: "0.00",
        is_staff: false,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create account"),
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        first_name: editForm.first_name,
        last_name: editForm.last_name,
        email: editForm.email,
        telegram: editForm.telegram,
        phone: editForm.phone,
        subscription: editForm.subscription,
        subscription_end_date: editForm.subscription_end_date
          ? new Date(editForm.subscription_end_date).toISOString()
          : null,
        tokens: editForm.tokens,
        max_tokens: editForm.max_tokens,
        balance: editForm.balance,
        balance_note: editForm.balance_note,
        is_active: editForm.is_active,
        is_staff: editForm.is_staff,
      };
      if (editForm.new_password.trim()) {
        payload.new_password = editForm.new_password.trim();
      }
      return adminApi.updateUser(editing!.id, payload);
    },
    onSuccess: () => {
      toast.success("Account updated");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteUser(id),
    onSuccess: (res) => {
      toast.success(res.detail || "Account deleted");
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Delete failed"),
  });

  const openEdit = (u: User) => {
    setEditing(u);
    setEditForm({
      first_name: u.first_name || "",
      last_name: u.last_name || "",
      email: u.email || "",
      telegram: u.profile.telegram || "",
      phone: u.profile.phone || "",
      subscription: u.profile.subscription,
      subscription_end_date: toLocalDateTimeInput(u.profile.subscription_end_date),
      tokens: u.profile.tokens,
      max_tokens: u.profile.max_tokens,
      balance: u.profile.balance,
      balance_note: "",
      is_active: u.is_active,
      is_staff: u.is_staff,
      new_password: "",
    });
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;
  const isSelf = Boolean(editing && currentAdmin && editing.id === currentAdmin.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Trader &amp; Admin Directory</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Create accounts, manage roles, edit profiles, tokens, expiry dates, and wallet balances.
          </p>
        </div>
        <Button type="button" size="default" onClick={() => setCreateOpen(true)}>
          <UserPlus className="h-3.5 w-3.5" /> New Account
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[210px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, username, email, or UID..."
            className="h-9 pl-9 text-xs bg-surface"
          />
        </div>

        <Select
          value={planFilter}
          onValueChange={(v) => {
            setPlanFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter plan" className="h-9 w-[130px] text-xs bg-surface">
            <SelectValue placeholder="All Plans" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Plans</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="premium">Premium</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={roleFilter}
          onValueChange={(v) => {
            setRoleFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter role" className="h-9 w-[130px] text-xs bg-surface">
            <SelectValue placeholder="All Roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Roles</SelectItem>
            <SelectItem value="TRADER">Traders</SelectItem>
            <SelectItem value="ADMIN">Admins</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter status" className="h-9 w-[135px] text-xs bg-surface">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Suspended</SelectItem>
          </SelectContent>
        </Select>

        {(search || planFilter !== "ALL" || roleFilter !== "ALL" || statusFilter !== "ALL") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setPlanFilter("ALL");
              setRoleFilter("ALL");
              setStatusFilter("ALL");
              setPage(1);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <div className="p-6">
            <EmptyState title="No users found" description="Try another search or filter." />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">UID</th>
                    <th className="px-4 py-3">Role &amp; Plan</th>
                    <th className="px-4 py-3 text-right">Tokens</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.results.map((u) => {
                    const selfRow = currentAdmin?.id === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-surface-elevated/35 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-foreground text-[11px] font-bold text-background overflow-hidden shrink-0">
                              {u.profile.avatar_url ? (
                                <img
                                  src={u.profile.avatar_url}
                                  alt={u.username}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                u.profile.initial || u.username.slice(0, 1).toUpperCase()
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-foreground truncate">
                                  {[u.first_name, u.last_name].filter(Boolean).join(" ") ||
                                    u.username}
                                </span>
                                {!u.is_active && (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-rose-500">
                                    Suspended
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                @{u.username} · {u.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                          {u.profile.uid}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {u.role === "ADMIN" && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-foreground/25 bg-foreground/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-foreground">
                                <Shield className="h-2.5 w-2.5" /> Admin
                              </span>
                            )}
                            <span
                              className={cn(
                                "inline-flex rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase border",
                                u.profile.subscription === "premium"
                                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25"
                                  : "bg-background text-muted-foreground border-border"
                              )}
                            >
                              {u.profile.subscription}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                          {u.profile.tokens}/{u.profile.max_tokens}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                          ${formatUsdt(u.profile.balance)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEdit(u)}
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Edit
                            </Button>
                            {!selfRow && (
                              <AppTooltip content="Delete account">
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="icon"
                                  aria-label="Delete account"
                                  onClick={() => setDeleting(u)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </AppTooltip>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({data.count} accounts)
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

      {/* ─── Create Account Modal ─── */}
      <ResponsiveModal
        open={createOpen}
        onClose={() => !createMutation.isPending && setCreateOpen(false)}
        title="Create New Account"
        subtitle="Provision a new Trader or Administrator account"
        maxWidth="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-fn">First Name</Label>
              <Input
                id="cr-fn"
                value={createForm.first_name}
                onChange={(e) => setCreateForm({ ...createForm, first_name: e.target.value })}
                placeholder="Jane"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-ln">Last Name</Label>
              <Input
                id="cr-ln"
                value={createForm.last_name}
                onChange={(e) => setCreateForm({ ...createForm, last_name: e.target.value })}
                placeholder="Smith"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-user">Username *</Label>
              <Input
                id="cr-user"
                required
                value={createForm.username}
                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                placeholder="jane_trader"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-email">Email *</Label>
              <Input
                id="cr-email"
                type="email"
                required
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="jane@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cr-pass">Initial Password *</Label>
            <PasswordInput
              id="cr-pass"
              required
              minLength={8}
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              placeholder="Min 8 characters"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Plan</Label>
              <Select
                value={createForm.subscription}
                onValueChange={(v) =>
                  setCreateForm({
                    ...createForm,
                    subscription: v,
                    tokens: v === "premium" ? 100 : 10,
                  })
                }
              >
                <SelectTrigger aria-label="Initial plan" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-tok">Tokens</Label>
              <Input
                id="cr-tok"
                type="number"
                min={0}
                value={createForm.tokens}
                onChange={(e) => setCreateForm({ ...createForm, tokens: Number(e.target.value) })}
                className="font-mono font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-bal">Balance (USDT)</Label>
              <Input
                id="cr-bal"
                type="number"
                step="0.01"
                min={0}
                value={createForm.balance}
                onChange={(e) => setCreateForm({ ...createForm, balance: e.target.value })}
                className="font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
            <div>
              <div className="font-semibold text-foreground">Grant Administrator Role</div>
              <div className="text-[11px] text-muted-foreground">
                Grants full access to the Admin Operations Console
              </div>
            </div>
            <Switch
              aria-label="Grant administrator role"
              checked={createForm.is_staff}
              onCheckedChange={(v) => setCreateForm({ ...createForm, is_staff: v })}
            />
          </div>

          <Button type="submit" size="md" disabled={createMutation.isPending} className="w-full">
            {createMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create Account
          </Button>
        </form>
      </ResponsiveModal>

      {/* ─── Full Edit Account Modal ─── */}
      <ResponsiveModal
        open={Boolean(editing)}
        onClose={() => !updateMutation.isPending && setEditing(null)}
        title={editing ? `Manage ${editing.username}` : ""}
        subtitle={editing ? `UID ${editing.profile.uid} · ${editing.email}` : ""}
        maxWidth="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="adm-fn">First Name</Label>
              <Input
                id="adm-fn"
                value={editForm.first_name}
                onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-ln">Last Name</Label>
              <Input
                id="adm-ln"
                value={editForm.last_name}
                onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-email">Email</Label>
              <Input
                id="adm-email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-tg">Telegram</Label>
              <Input
                id="adm-tg"
                value={editForm.telegram}
                onChange={(e) => setEditForm({ ...editForm, telegram: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Subscription</Label>
              <Select
                value={editForm.subscription}
                onValueChange={(v) =>
                  setEditForm({
                    ...editForm,
                    subscription: v,
                    max_tokens: v === "premium" ? Math.max(editForm.max_tokens, 100) : 10,
                  })
                }
              >
                <SelectTrigger aria-label="Subscription tier" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-tokens">Tokens</Label>
              <Input
                id="adm-tokens"
                type="number"
                min={0}
                value={editForm.tokens}
                onChange={(e) => setEditForm({ ...editForm, tokens: Number(e.target.value) })}
                className="font-mono font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-max-tok">Max Tokens</Label>
              <Input
                id="adm-max-tok"
                type="number"
                min={1}
                value={editForm.max_tokens}
                onChange={(e) => setEditForm({ ...editForm, max_tokens: Number(e.target.value) })}
                className="font-mono font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="adm-expiry">Subscription Expiry</Label>
              <Input
                id="adm-expiry"
                type="datetime-local"
                value={editForm.subscription_end_date}
                onChange={(e) =>
                  setEditForm({ ...editForm, subscription_end_date: e.target.value })
                }
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adm-balance">Wallet Balance (USDT)</Label>
              <Input
                id="adm-balance"
                type="number"
                step="0.01"
                min={0}
                value={editForm.balance}
                onChange={(e) => setEditForm({ ...editForm, balance: e.target.value })}
                className="font-mono font-bold"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adm-bnote">Balance Adjustment Note (Optional)</Label>
            <Input
              id="adm-bnote"
              value={editForm.balance_note}
              onChange={(e) => setEditForm({ ...editForm, balance_note: e.target.value })}
              placeholder="Logged in Payment History if balance changes"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adm-reset-pw">Force Reset Password (Optional)</Label>
            <PasswordInput
              id="adm-reset-pw"
              minLength={8}
              value={editForm.new_password}
              onChange={(e) => setEditForm({ ...editForm, new_password: e.target.value })}
              placeholder="Leave blank to keep existing password"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
              <div>
                <div className="font-semibold text-foreground">Account Active</div>
                <div className="text-[10.5px] text-muted-foreground">Disable to suspend</div>
              </div>
              <Switch
                aria-label="Account active"
                disabled={isSelf}
                checked={editForm.is_active}
                onCheckedChange={(v) => setEditForm({ ...editForm, is_active: v })}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
              <div>
                <div className="font-semibold text-foreground">Admin Role</div>
                <div className="text-[10.5px] text-muted-foreground">Console access</div>
              </div>
              <Switch
                aria-label="Admin role"
                disabled={isSelf}
                checked={editForm.is_staff}
                onCheckedChange={(v) => setEditForm({ ...editForm, is_staff: v })}
              />
            </div>
          </div>

          <Button type="submit" size="md" disabled={updateMutation.isPending} className="w-full">
            {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Account Changes
          </Button>
        </form>
      </ResponsiveModal>

      {/* ─── Confirm Delete Modal ─── */}
      <ResponsiveModal
        open={Boolean(deleting)}
        onClose={() => !deleteMutation.isPending && setDeleting(null)}
        title="Delete User Account?"
        subtitle={deleting ? `${deleting.username} · ${deleting.email}` : ""}
        maxWidth="max-w-sm"
      >
        {deleting && (
          <div className="space-y-4 text-xs">
            <p className="text-muted-foreground leading-relaxed">
              This permanently removes <strong className="text-foreground">{deleting.username}</strong>{" "}
              along with their profile, wallet ledger, analyses, and support tickets.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setDeleting(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive-solid"
                size="md"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleting.id)}
              >
                Delete Account
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
