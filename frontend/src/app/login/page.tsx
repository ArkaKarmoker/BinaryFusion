"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import { useAuth } from "@/components/providers";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<"trader" | "admin" | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const googleHandledRef = useRef(false);

  // Handle Google OAuth2 redirect hash (#access_token=... or #error=...)
  useEffect(() => {
    if (googleHandledRef.current || typeof window === "undefined") return;
    const rawHash = window.location.hash;
    if (!rawHash || rawHash.length <= 1) return;

    const hashParams = new URLSearchParams(rawHash.slice(1));
    const accessToken = hashParams.get("access_token");
    const oauthError = hashParams.get("error");
    if (!accessToken && !oauthError) return;

    googleHandledRef.current = true;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    if (oauthError) {
      toast.error("Google sign-in was cancelled or denied.");
      return;
    }

    if (accessToken) {
      let active = true;
      Promise.resolve()
        .then(() => {
          if (active) setGoogleSubmitting(true);
          return authApi.googleLogin({ access_token: accessToken });
        })
        .then(({ user }) => {
          if (!active) return;
          setUser(user);
          toast.success(`Signed in as ${user.first_name || user.username}`);
          router.push(user.role === "ADMIN" ? "/admin" : "/terminal");
        })
        .catch((err) => {
          if (!active) return;
          const msg = err instanceof Error ? err.message : "Google sign-in failed";
          setErrorMsg(msg);
          toast.error(msg);
        })
        .finally(() => {
          if (active) setGoogleSubmitting(false);
        });
      return () => {
        active = false;
      };
    }
  }, [router, setUser]);

  const performLogin = async (id: string, pass: string) => {
    setErrorMsg("");
    const { user } = await authApi.login(id.trim(), pass);
    setUser(user);
    toast.success(`Signed in as ${user.first_name || user.username}`);
    router.push(user.role === "ADMIN" ? "/admin" : "/terminal");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await performLogin(identifier, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid credentials";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      toast.info("Google Sign-In is disabled in this demo environment.");
      return;
    }
    const redirectUri = encodeURIComponent(`${window.location.origin}/login`);
    const scope = encodeURIComponent("openid email profile");
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}`;
  };

  const instantDemoLogin = async (role: "trader" | "admin", u: string, p: string) => {
    setIdentifier(u);
    setPassword(p);
    setDemoLoading(role);
    try {
      await performLogin(u, p);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Demo login failed";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setDemoLoading(null);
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

        <div className="relative w-full max-w-md space-y-3.5">
          <div className="relative rounded-2xl border border-foreground/15 bg-surface p-7 sm:p-8 shadow-xl shadow-black/[0.06] dark:shadow-black/40 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-foreground/40 to-transparent"
            />
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-foreground">
              Sign in to BinaryFusion
            </h1>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Access your market analysis terminal and workspace.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-500"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="identifier">Username or Email</Label>
              <Input
                id="identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="trader@binaryfusion.trade"
                className="h-10 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-10 text-sm"
              />
            </div>

            <Button type="submit" size="md" disabled={submitting} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  Sign In
                </>
              )}
            </Button>
          </form>

          <div className="mt-5">
            <div className="relative flex items-center justify-center my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <span className="relative bg-surface px-3 text-[11px] font-medium text-muted-foreground">
                or continue with
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={googleSubmitting || submitting}
              onClick={handleGoogleClick}
              className="w-full"
            >
              {googleSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleGlyph />
              )}
              {googleSubmitting ? "Signing in with Google..." : "Sign in with Google"}
            </Button>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-foreground underline underline-offset-4"
            >
              Create free account
            </Link>
          </p>
          </div>

          {/* Separate One-Click Demo Preview Tray */}
          <div className="rounded-2xl border border-border bg-surface/80 backdrop-blur-sm px-5 py-4">
            <p className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              <KeyRound className="h-3.5 w-3.5" />
              One-Click Demo Access
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="default"
                disabled={submitting || demoLoading !== null}
                onClick={() => instantDemoLogin("trader", "trader", "Trader@1234")}
              >
                {demoLoading === "trader" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Demo User"
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="default"
                disabled={submitting || demoLoading !== null}
                onClick={() => instantDemoLogin("admin", "admin", "Admin@1234")}
              >
                {demoLoading === "admin" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Demo Admin"
                )}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
