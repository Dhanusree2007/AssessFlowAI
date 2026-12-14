"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface FeedbackMessage {
  id: number;
  type: "ok" | "err";
  msg: string;
  tabScope?: string;
}

/**
 * Manages scoped, auto-dismissing action feedback banners.
 * - Automatically clears when navigating between tabs/pages so stale messages never leak.
 * - Auto-dismisses success ("ok") messages after 4.5s; keeps errors visible until dismissed.
 */
export function useActionFeedback(activeTab: string) {
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTabRef = useRef(activeTab);

  const clearFeedback = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFeedback(null);
  }, []);

  const showFeedback = useCallback(
    (type: "ok" | "err", msg: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const next: FeedbackMessage = { id: Date.now(), type, msg, tabScope: activeTab };
      setFeedback(next);
      if (type === "ok") {
        timerRef.current = setTimeout(() => {
          setFeedback((current) => (current?.id === next.id ? null : current));
        }, 4500);
      }
    },
    [activeTab]
  );

  // Clear old notifications whenever the user navigates to another tab
  useEffect(() => {
    if (prevTabRef.current !== activeTab) {
      prevTabRef.current = activeTab;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      // Schedule microtask clear to satisfy react-hooks/set-state-in-effect
      Promise.resolve().then(() => setFeedback(null));
    }
  }, [activeTab]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const visibleFeedback =
    feedback && (!feedback.tabScope || feedback.tabScope === activeTab) ? feedback : null;

  return { feedback: visibleFeedback, showFeedback, clearFeedback };
}

export function ActionFeedbackBanner({
  feedback,
  onDismiss,
}: {
  feedback: FeedbackMessage | null;
  onDismiss: () => void;
}) {
  if (!feedback) return null;

  const isOk = feedback.type === "ok";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-4 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xs ${
        isOk
          ? "border-teal-200 bg-teal-50 text-teal-900"
          : "border-rose-200 bg-rose-50 text-rose-800"
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isOk ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        )}
        <span>{feedback.msg}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
