"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authApi.requestPasswordReset(email.trim());
      setSent(true);
      toast.success(res.detail);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send reset email");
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
          {sent ? (
            <div className="text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
              <h1 className="text-xl font-extrabold tracking-tight">Check your inbox</h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                If an account exists for <strong className="text-foreground">{email}</strong>, a
                password reset link has been sent.
              </p>
              <Link
                href="/login"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground underline underline-offset-4"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-extrabold tracking-[-0.025em]">Reset your password</h1>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Enter the email address associated with your account.
              </p>
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Email Address</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10 text-sm"
                  />
                </div>
                <Button type="submit" size="md" disabled={submitting} className="w-full">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  Send Reset Link
                </Button>
              </form>
              <Link
                href="/login"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
