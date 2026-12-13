"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  ExternalLink,
  Layers,
  X,
} from "lucide-react";
import { formatUsd } from "@/lib/format";
import { DICT, localizeExitAdvice, type Locale } from "@/lib/i18n";
import { USDC_MINT } from "@/lib/liquidity-math";
import type { TokenRealityReport } from "@/lib/types";

interface Props {
  selectedTokens: TokenRealityReport[];
  locale: Locale;
  onClear: () => void;
  onRemoveToken: (mint: string) => void;
}

/**
 * Actionable Batch Exit Planner: lets users select holdings to build a
 * step-by-step liquidation plan with combined cash-out and staggered tranche savings.
 */
export function ExitPlanDrawer({
  selectedTokens,
  locale,
  onClear,
  onRemoveToken,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const t = DICT[locale];

  useEffect(() => {
    if (selectedTokens.length === 0) setDrawerOpen(false);
  }, [selectedTokens.length]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  if (selectedTokens.length === 0) return null;

  const totalPaper = selectedTokens.reduce((s, tok) => s + tok.paperValueUsd, 0);
  const totalCash = selectedTokens.reduce(
    (s, tok) => s + tok.realizableValueUsd,
    0
  );
  const totalHaircutPct =
    totalPaper > 0 ? ((totalPaper - totalCash) / totalPaper) * 100 : 0;
  const totalStaggeredSavings = selectedTokens.reduce(
    (s, tok) => s + (tok.exitRecipe?.estimatedSavingsVsDumpUsd || 0),
    0
  );

  return (
    <>
      {/* Sleek Floating Bottom Bar */}
      <div className="te-floating-bar fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 items-center justify-between gap-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-popover)] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-positive-bg)] text-[var(--accent-positive)]">
            <Layers className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              {selectedTokens.length} {t.selectedForExit}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
              <span className="line-through text-[var(--text-muted)]">
                {formatUsd(totalPaper)}
              </span>
              <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
              <strong className="text-[var(--text-primary)]">
                {formatUsd(totalCash)}
              </strong>
              <span className="text-[var(--accent-danger)]">
                (-{totalHaircutPct.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {t.clearSelection}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)] transition hover:opacity-90 cursor-pointer"
          >
            {t.openExitPlan}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Exit Plan Slide-Over Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border-primary)] bg-[var(--bg-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-primary)] px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t.exitPlanTitle}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {selectedTokens.length} {t.selectedForExit}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div className="te-subtle rounded-xl p-3.5">
                  <div className="font-sans text-[11px] font-medium text-[var(--text-muted)]">
                    {t.colPaper}
                  </div>
                  <div className="mt-1 text-lg font-semibold text-[var(--text-secondary)] line-through">
                    {formatUsd(totalPaper)}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] p-3.5">
                  <div className="font-sans text-[11px] font-medium text-[var(--accent-positive)]">
                    {t.estCashOut}
                  </div>
                  <div className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                    {formatUsd(totalCash)}
                  </div>
                </div>
              </div>

              {totalStaggeredSavings >= 5 && (
                <div className="rounded-xl border border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] px-4 py-3 text-xs text-[var(--accent-positive)]">
                  {t.estSaved}:{" "}
                  <strong className="font-mono">
                    +{formatUsd(totalStaggeredSavings)}
                  </strong>{" "}
                  — {t.staggeredHint}
                </div>
              )}

              {/* Step-by-Step Asset Exit List */}
              <div className="space-y-3">
                {selectedTokens.map((tok, idx) => (
                  <div
                    key={tok.mint}
                    className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-canvas)] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-[var(--text-primary)]">
                              {tok.symbol}
                            </span>
                            <span className="font-mono text-xs text-[var(--accent-danger)] tabular-nums">
                              -{tok.haircutPct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                            {formatUsd(tok.paperValueUsd)} →{" "}
                            <strong className="text-[var(--text-primary)]">
                              {formatUsd(tok.realizableValueUsd)}
                            </strong>
                            {tok.exitRecipe &&
                              tok.exitRecipe.estimatedSavingsVsDumpUsd >= 5 && (
                                <span className="ml-1.5 text-[var(--accent-positive)]">
                                  (+{formatUsd(tok.exitRecipe.estimatedSavingsVsDumpUsd)})
                                </span>
                              )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveToken(tok.mint)}
                        className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label="Remove"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {tok.exitRecipe && (
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {localizeExitAdvice(tok, locale)}
                      </p>
                    )}

                    <a
                      href={tok.jupiterSwapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--btn-primary-bg)] px-3 py-2 text-xs font-semibold text-[var(--btn-primary-text)] transition hover:opacity-90"
                    >
                      {t.exitJupiter} ({tok.symbol} →{" "}
                      {tok.mint === USDC_MINT ? "SOL" : "USDC"})
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
