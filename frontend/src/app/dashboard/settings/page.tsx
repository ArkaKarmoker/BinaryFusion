"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera, Check, Loader2, Lock, Save, Sliders, Trash2, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { accountApi } from "@/lib/api";
import type { User } from "@/lib/types";
import { useAuth } from "@/components/providers";
import { AvatarCropModal } from "@/components/AvatarCropModal";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { AppTooltip } from "@/components/ui/tooltip";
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

type PrefsState = {
  timezone: string;
  auto_renew_subscription: boolean;
  auto_refill_tokens: boolean;
  email_notifications: boolean;
  push_notifications: boolean;
};

function SettingsForms({
  user,
  onUserUpdated,
}: {
  user: User;
  onUserUpdated: (u: User) => void;
}) {
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const [profileForm, setProfileForm] = useState({
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    username: user.username || "",
    email: user.email || "",
    telegram: user.profile.telegram || "",
    phone: user.profile.phone || "",
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [avatarZoomOpen, setAvatarZoomOpen] = useState(false);
  const [clearAvatar, setClearAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const avatarPreviewUrl = useMemo(
    () => (avatarFile ? URL.createObjectURL(avatarFile) : null),
    [avatarFile]
  );
  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  const activeAvatarSrc = avatarPreviewUrl || (!clearAvatar ? user.profile.avatar_url : null);

  const [prefs, setPrefs] = useState<PrefsState>({
    timezone: user.profile.timezone || "UTC",
    auto_renew_subscription: user.profile.auto_renew_subscription,
    auto_refill_tokens: user.profile.auto_refill_tokens,
    email_notifications: user.profile.email_notifications,
    push_notifications: user.profile.push_notifications,
  });

  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_new_password: "",
  });

  const profileMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(profileForm).forEach(([k, v]) => fd.append(k, v));
      if (avatarFile) fd.append("avatar", avatarFile);
      if (clearAvatar) fd.append("clear_avatar", "true");
      return accountApi.updateProfile(fd);
    },
    onSuccess: (updated) => {
      onUserUpdated(updated);
      setAvatarFile(null);
      setClearAvatar(false);
      toast.success("Profile updated");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  const prefsMutation = useMutation({
    mutationFn: ({ next }: { next: PrefsState; prev: PrefsState; label: string }) =>
      accountApi.updatePreferences(next),
    onSuccess: (updated, vars) => {
      onUserUpdated(updated);
      setSaveState("saved");
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setSaveState("idle"), 2000);
      toast.success(`${vars.label} saved`, { id: "prefs-autosave" });
    },
    onError: (err, vars) => {
      setPrefs(vars.prev);
      setSaveState("idle");
      toast.error(err instanceof Error ? err.message : "Could not save preference", {
        id: "prefs-autosave",
      });
    },
  });

  const updatePreference = (patch: Partial<PrefsState>, label: string) => {
    const prev = prefs;
    const next: PrefsState = { ...prefs, ...patch };
    setPrefs(next);
    setSaveState("saving");
    prefsMutation.mutate({ next, prev, label });
  };

  const passwordMutation = useMutation({
    mutationFn: () => accountApi.changePassword(pwForm),
    onSuccess: (res) => {
      toast.success(res.detail);
      setPwForm({ current_password: "", new_password: "", confirm_new_password: "" });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Password change failed"),
  });

  return (
    <>
      {/* ─── Profile Card ─── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          profileMutation.mutate();
        }}
        className="rounded-2xl border border-border bg-surface p-6 space-y-5"
      >
        <div className="flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-foreground" />
          <h2 className="text-sm font-bold">Profile Information</h2>
        </div>

        <div className="flex items-center gap-4">
          {activeAvatarSrc ? (
            <AppTooltip content="Click to enlarge profile photo">
              <button
                type="button"
                onClick={() => setAvatarZoomOpen(true)}
                aria-label="Enlarge profile photo"
                className="h-14 w-14 rounded-xl border border-border bg-background overflow-hidden flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <img
                  src={activeAvatarSrc}
                  alt="Profile avatar"
                  className="h-full w-full object-cover"
                />
              </button>
            </AppTooltip>
          ) : (
            <div className="h-14 w-14 rounded-xl border border-border bg-background overflow-hidden flex items-center justify-center font-mono font-bold text-base text-foreground shrink-0">
              {user.profile.initial || "T"}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-surface-elevated transition-colors cursor-pointer">
              <Camera className="h-3.5 w-3.5" />
              Upload Photo
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file) setPendingCropFile(file);
                  e.target.value = "";
                }}
              />
            </label>
            {activeAvatarSrc && (
              <Button
                type="button"
                variant="destructive"
                size="default"
                onClick={() => {
                  setAvatarFile(null);
                  setClearAvatar(true);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="s-first">First Name</Label>
            <Input
              id="s-first"
              value={profileForm.first_name}
              onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-last">Last Name</Label>
            <Input
              id="s-last"
              value={profileForm.last_name}
              onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-user">Username</Label>
            <Input
              id="s-user"
              value={profileForm.username}
              onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-email">Email</Label>
            <Input
              id="s-email"
              type="email"
              value={profileForm.email}
              onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-tg">Telegram Handle</Label>
            <Input
              id="s-tg"
              value={profileForm.telegram}
              onChange={(e) => setProfileForm({ ...profileForm, telegram: e.target.value })}
              placeholder="@username"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-phone">Phone</Label>
            <Input
              id="s-phone"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              placeholder="+880..."
            />
          </div>
        </div>

        <Button type="submit" size="md" disabled={profileMutation.isPending}>
          {profileMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Profile
        </Button>
      </form>

      {/* ─── Automation & Preferences Card (Instant Auto-Save) ─── */}
      <section className="rounded-2xl border border-border bg-surface p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-foreground" />
            <h2 className="text-sm font-bold">Trading &amp; Billing Automation</h2>
          </div>

          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-foreground" />
                <span>Saving...</span>
              </>
            ) : saveState === "saved" ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                <span className="text-emerald-500">Saved</span>
              </>
            ) : (
              <span>Auto-saves on change</span>
            )}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3 text-xs">
          <div className="min-w-0">
            <div className="font-semibold text-foreground">Timezone</div>
            <div className="text-[11px] text-muted-foreground">
              Used for analysis timestamps and scheduled alerts
            </div>
          </div>
          <Select
            value={prefs.timezone}
            onValueChange={(v) => updatePreference({ timezone: v }, "Timezone")}
          >
            <SelectTrigger aria-label="Timezone" className="h-9 sm:w-56 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UTC">UTC</SelectItem>
              <SelectItem value="Asia/Dhaka">Dhaka (UTC+6)</SelectItem>
              <SelectItem value="America/New_York">New York (EST/EDT)</SelectItem>
              <SelectItem value="Europe/London">London (GMT/BST)</SelectItem>
              <SelectItem value="Asia/Singapore">Singapore (SGT)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            {
              key: "auto_renew_subscription" as const,
              label: "Auto-Renew Premium Plan",
              desc: "Renew monthly from USDT balance",
            },
            {
              key: "auto_refill_tokens" as const,
              label: "Auto-Refill Tokens",
              desc: "Top up automatically at 0 tokens",
            },
            {
              key: "email_notifications" as const,
              label: "Email Notifications",
              desc: "Deposit receipts and ticket replies",
            },
            {
              key: "push_notifications" as const,
              label: "Browser Alerts",
              desc: "In-app alert notifications",
            },
          ].map((item) => {
            const checked = Boolean(prefs[item.key]);
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-foreground">{item.label}</div>
                  <div className="text-[11px] text-muted-foreground">{item.desc}</div>
                </div>
                <Switch
                  aria-label={item.label}
                  checked={checked}
                  onCheckedChange={(v) => updatePreference({ [item.key]: v }, item.label)}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── Security / Change Password ─── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          passwordMutation.mutate();
        }}
        className="rounded-2xl border border-border bg-surface p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-foreground" />
          <h2 className="text-sm font-bold">Change Password</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <PasswordInput
            required
            placeholder="Current Password"
            value={pwForm.current_password}
            onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
          />
          <PasswordInput
            required
            minLength={8}
            placeholder="New Password (8+ chars)"
            value={pwForm.new_password}
            onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
          />
          <PasswordInput
            required
            minLength={8}
            placeholder="Confirm New Password"
            value={pwForm.confirm_new_password}
            onChange={(e) => setPwForm({ ...pwForm, confirm_new_password: e.target.value })}
          />
        </div>

        <Button type="submit" size="md" disabled={passwordMutation.isPending}>
          {passwordMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
          Update Password
        </Button>
      </form>

      {/* 1:1 Avatar Cropper Modal */}
      <AvatarCropModal
        file={pendingCropFile}
        onClose={() => setPendingCropFile(null)}
        onCropped={(cropped) => {
          setAvatarFile(cropped);
          setClearAvatar(false);
          setPendingCropFile(null);
          toast.info("Photo cropped — click Save Profile to apply.");
        }}
      />

      {/* Profile Avatar Enlarged Preview Modal */}
      <ResponsiveModal
        open={avatarZoomOpen && Boolean(activeAvatarSrc)}
        onClose={() => setAvatarZoomOpen(false)}
        title={[user.first_name, user.last_name].filter(Boolean).join(" ") || user.username}
        subtitle={`@${user.username} · UID ${user.profile.uid}`}
        maxWidth="max-w-xs"
      >
        {activeAvatarSrc && (
          <div className="overflow-hidden rounded-2xl border border-border bg-background">
            <img
              src={activeAvatarSrc}
              alt="Enlarged profile photo"
              className="aspect-square w-full object-cover"
            />
          </div>
        )}
      </ResponsiveModal>
    </>
  );
}

export default function SettingsPage() {
  const { user, setUser } = useAuth();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-extrabold tracking-[-0.025em]">Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Manage profile details, billing automation, and password security.
        </p>
      </div>

      {user && <SettingsForms key={user.id} user={user} onUserUpdated={setUser} />}
    </div>
  );
}
