"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";

function ListenerInner() {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");
    const warning = searchParams.get("warning");
    const info = searchParams.get("info");

    let fired = false;
    if (error) {
      toast.error(error);
      fired = true;
    } else if (success) {
      toast.success(success);
      fired = true;
    } else if (warning) {
      toast.warning(warning);
      fired = true;
    } else if (info) {
      toast.info(info);
      fired = true;
    }

    if (fired) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("success");
      next.delete("error");
      next.delete("warning");
      next.delete("info");
      const q = next.toString();
      window.history.replaceState(null, "", q ? `${pathname}?${q}` : pathname);
    }
  }, [searchParams, pathname]);

  return null;
}

export function ToastQueryListener() {
  return (
    <Suspense fallback={null}>
      <ListenerInner />
    </Suspense>
  );
}
