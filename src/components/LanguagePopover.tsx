"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { LOCALE_OPTIONS, type Locale } from "@/lib/i18n";

interface Props {
  locale: Locale;
  onChange: (next: Locale) => void;
}

/**
 * Custom animated language popover replacing clunky native OS <select>.
 */
export function LanguagePopover({ locale, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const current =
    LOCALE_OPTIONS.find((o) => o.code === locale) || LOCALE_OPTIONS[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Language"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
        <span>{current.short}</span>
        <ChevronDown
          className={`h-3 w-3 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="te-popover absolute right-0 top-full z-50 mt-1.5 w-36 rounded-xl p-1"
        >
          {LOCALE_OPTIONS.map((opt) => {
            const active = opt.code === locale;
            return (
              <button
                key={opt.code}
                type="button"
                role="menuitem"
                onClick={() => {
                  onChange(opt.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                  active
                    ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{opt.label}</span>
                {active && (
                  <Check className="h-3.5 w-3.5 text-[var(--accent-positive)]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
