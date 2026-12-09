"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ToastMessage } from "@/types/crop";

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function Toast({ toast, onDismiss, durationMs = 4500 }: ToastProps) {
  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, durationMs, onDismiss]);

  if (!toast) {
    return null;
  }

  const isError = toast.variant === "error";
  const Icon =
    toast.variant === "success"
      ? CheckCircle2
      : toast.variant === "error"
        ? AlertCircle
        : Info;

  const palette =
    toast.variant === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
      : toast.variant === "error"
        ? "border-rose-200 bg-rose-50 text-rose-950"
        : "border-slate-200 bg-white text-slate-900";

  const iconColor =
    toast.variant === "success"
      ? "text-emerald-600"
      : toast.variant === "error"
        ? "text-rose-600"
        : "text-indigo-600";

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-sm justify-end sm:right-6 sm:bottom-6"
      aria-live={isError ? "assertive" : "polite"}
      role={isError ? "alert" : "status"}
    >
      <div
        className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-4 shadow-lg ring-1 ring-black/5 transition-all ${palette}`}
      >
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{toast.title}</p>
          {toast.description ? (
            <p className="mt-1 text-xs leading-relaxed opacity-85">
              {toast.description}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-md p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
