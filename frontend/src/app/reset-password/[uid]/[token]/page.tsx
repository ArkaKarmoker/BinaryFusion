"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export default function ResetPasswordConfirmPage({
  params,
}: {
  params: Promise<{ uid: string; token: string }>;
}) {
  const { uid, token } = use(params);
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      const res = await authApi.confirmPasswordReset({
        uid,
        token,
        new_password: newPassword,
        confirm_new_password: confirmPassword,
      });
      toast.success(res.detail);
      router.push("/login?success=Password+reset+successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset link is invalid or expired");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo href="/" size="md" />
          <ThemeToggle />
        </div>
      </header>
      <main className="relative flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bf-hairline-grid opacity-55 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_45%,#000_25%,transparent_100%)]"
        />

        <div className="relative w-full max-w-md rounded-2xl border border-foreground/15 bg-surface p-7 sm:p-8 shadow-xl shadow-black/[0.06] dark:shadow-black/40 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-foreground/40 to-transparent"
          />
          <h1 className="text-xl font-extrabold tracking-[-0.025em]">Choose a new password</h1>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Must be at least 8 characters long.
          </p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New Password</Label>
              <PasswordInput
                id="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="h-10 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <PasswordInput
                id="confirm-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="h-10 text-sm"
              />
            </div>
            <Button type="submit" size="md" disabled={submitting} className="w-full">
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Update Password
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
