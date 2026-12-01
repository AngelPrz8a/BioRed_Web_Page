"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RefreshDataButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => router.refresh())}
      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3.5 text-xs font-semibold text-primary hover:bg-primary-soft disabled:cursor-wait disabled:opacity-60"
    >
      <RefreshCw className={`size-3.5 ${isPending ? "animate-spin" : ""}`} aria-hidden />
      <span aria-live="polite">{isPending ? "Actualizando..." : "Actualizar datos"}</span>
    </button>
  );
}
