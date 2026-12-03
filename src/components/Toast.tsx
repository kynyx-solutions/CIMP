"use client";
// Short confirmation or error messages for the work pages, shown as BoardUI toasts.
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/base/toast/toast";

export type ToastMsg = { text: string; ok: boolean } | null;

/** `flash("Saved")` shows a message for `ms` milliseconds; `flash("Failed", false)` shows an error. */
export function useFlash(ms = 5000) {
  const [msg, setMsg] = useState<ToastMsg>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flash = useCallback((text: string, ok = true) => {
    setMsg({ text, ok });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), ms);
  }, [ms]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { msg, flash, setMsg };
}

/**
 * Shows each new message as a BoardUI toast (rendered by the Toaster in the app shell,
 * src/components/Navbar.tsx). Pages keep using useFlash / <Toast msg={msg} /> as before.
 */
export default function Toast({ msg }: { msg: ToastMsg }) {
  useEffect(() => {
    if (msg) toast(msg.text, { status: msg.ok ? "success" : "error" });
  }, [msg]);
  return null;
}
