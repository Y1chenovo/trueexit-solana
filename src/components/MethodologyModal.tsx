"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { BookOpen, X } from "lucide-react";
import { DICT, type Locale } from "@/lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
  locale: Locale;
}

export function MethodologyModal({ open, onClose, locale }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  const t = DICT[locale];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="te-card max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-primary)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[var(--accent-positive)]" />
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t.methodTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {t.methodIntro}
        </p>

        <div className="space-y-3 text-xs leading-relaxed">
          <div className="te-subtle rounded-xl p-3.5">
            <div className="font-bold text-[var(--text-primary)]">
              {t.method1Title}
            </div>
            <p className="mt-1 text-[var(--text-secondary)]">{t.method1Body}</p>
          </div>

          <div className="te-subtle rounded-xl p-3.5">
            <div className="font-bold text-[var(--text-primary)]">
              {t.method2Title}
            </div>
            <p className="mt-1 text-[var(--text-secondary)]">{t.method2Body}</p>
          </div>

          <div className="te-subtle rounded-xl p-3.5">
            <div className="font-bold text-[var(--text-primary)]">
              {t.method3Title}
            </div>
            <p className="mt-1 text-[var(--text-secondary)]">{t.method3Body}</p>
          </div>
        </div>

        <p className="rounded-xl border border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] px-3.5 py-2.5 text-[11px] text-[var(--accent-warn)] leading-relaxed">
          {t.methodNote}
        </p>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--btn-primary-bg)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)] hover:opacity-90 cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
