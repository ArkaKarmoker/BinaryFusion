"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function ProgressBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastClickRef = useRef<{ href: string; at: number }>({ href: "", at: 0 });

  const start = () => {
    setVisible(true);
    setProgress((p) => (p > 15 ? p : 22));
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setProgress((p) => (p >= 88 ? 88 : p + Math.max(2, (88 - p) * 0.22)));
    }, 150);
  };

  const done = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setProgress(100);
    setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 240);
  };

  useEffect(() => {
    if (!visible) return;
    const raf = requestAnimationFrame(() => done());
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        anchor.target === "_blank" ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      ) {
        return;
      }
      if (!href.startsWith("/") && !href.startsWith(window.location.origin)) return;

      const now = Date.now();
      if (lastClickRef.current.href === href && now - lastClickRef.current.at < 700) {
        e.preventDefault();
        return;
      }
      lastClickRef.current = { href, at: now };

      const current = window.location.pathname + window.location.search;
      const dest = href.replace(window.location.origin, "");
      if (dest !== current) start();
    };

    window.addEventListener("click", onClick, { capture: true });
    return () => {
      window.removeEventListener("click", onClick, { capture: true });
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Page navigation progress"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] pointer-events-none"
    >
      <div
        className="h-full bg-foreground transition-[width,opacity] duration-200 ease-out"
        style={{ width: `${progress}%`, opacity: progress === 100 ? 0 : 1 }}
      />
    </div>
  );
}

export function GlobalProgressBar() {
  return (
    <Suspense fallback={null}>
      <ProgressBarInner />
    </Suspense>
  );
}
