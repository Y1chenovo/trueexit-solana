"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Layers,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import {
  formatTokenAmount,
  formatTokenPrice,
  formatUsd,
  shortenAddress,
} from "@/lib/format";
import {
  DICT,
  localizeExitAdvice,
  localizePlainSummary,
  localizeWarning,
  type Locale,
} from "@/lib/i18n";
import {
  computeOptimalMultiPoolExitUsd,
  computeSinglePoolExitUsd,
  NATIVE_SOL_MINT,
  STABLE_MINTS,
} from "@/lib/liquidity-math";
import type { TokenRealityReport, VerdictLevel } from "@/lib/types";

interface Props {
  token: TokenRealityReport;
  locale: Locale;
  selectedForPlan: boolean;
  onToggleSelect: (mint: string) => void;
  defaultOpen?: boolean;
}

const PCT_PRESETS = [25, 50, 75, 100];

function getVerdictText(verdict: VerdictLevel, locale: Locale): string {
  const t = DICT[locale];
  if (verdict === "safe") return t.verdictSafe;
  if (verdict === "caution") return t.verdictCaution;
  if (verdict === "thin") return t.verdictThin;
  return t.verdictTrap;
}

export function TokenRowCard({
  token,
  locale,
  selectedForPlan,
  onToggleSelect,
  defaultOpen = false,
}: Props) {
  const t = DICT[locale];
  const [open, setOpen] = useState(defaultOpen);
  const [sellPercent, setSellPercent] = useState(100);
  const [copiedMint, setCopiedMint] = useState(false);

  const badgeStyle =
    token.verdict === "safe"
      ? "border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] text-[var(--accent-positive)]"
      : token.verdict === "trap"
        ? "border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] text-[var(--accent-danger)]"
        : "border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] text-[var(--accent-warn)]";

  const dotColor =
    token.verdict === "safe"
      ? "bg-[var(--accent-positive)]"
      : token.verdict === "trap"
        ? "bg-[var(--accent-danger)]"
        : "bg-[var(--accent-warn)]";

  const sim = useMemo(() => {
    const paper = (token.paperValueUsd * sellPercent) / 100;
    if (STABLE_MINTS.has(token.mint)) {
      const realizable = paper * 0.9995;
      return { paper, realizable, haircutPct: paper > 0 ? 0.05 : 0 };
    }
    if (token.program === "native" || token.mint === NATIVE_SOL_MINT) {
      const solDepth = Math.max(token.totalActiveLiquidityUsd, 150_000_000);
      const realizable = computeSinglePoolExitUsd(paper, solDepth, 0.0015);
      const haircutPct =
        paper > 0
          ? Math.min(100, Math.max(0, ((paper - realizable) / paper) * 100))
          : 0;
      return { paper, realizable, haircutPct };
    }
    if (token.pools.length === 0) {
      const realizable = (token.realizableValueUsd * sellPercent) / 100;
      const haircutPct =
        paper > 0 ? Math.max(0, ((paper - realizable) / paper) * 100) : 0;
      return { paper, realizable, haircutPct };
    }
    const res = computeOptimalMultiPoolExitUsd(paper, token.pools);
    const haircutPct =
      paper > 0
        ? Math.min(100, Math.max(0, ((paper - res.multiPoolOutUsd) / paper) * 100))
        : 0;
    return { paper, realizable: res.multiPoolOutUsd, haircutPct };
  }, [token, sellPercent]);

  const handleCopyMint = async () => {
    try {
      await navigator.clipboard.writeText(token.mint);
      setCopiedMint(true);
      setTimeout(() => setCopiedMint(false), 1800);
    } catch {
      // ignore
    }
  };

  // Filter out redundant impact warning if already shown in summary, keep high-signal safety warnings
  const actionableWarnings = token.warnings.filter(
    (w) => !w.startsWith("Immediate market sell loses")
  );

  return (
    <div
      className={`border-b border-[var(--border-primary)] last:border-b-0 transition-colors ${
        selectedForPlan ? "bg-[var(--accent-positive-bg)]/45" : ""
      }`}
    >
      <div className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--bg-subtle)]/75 sm:px-5">
        {/* Batch Exit Plan Selection Checkbox */}
        <button
          type="button"
          role="checkbox"
          aria-checked={selectedForPlan}
          aria-label={`Select ${token.symbol} for Exit Plan`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(token.mint);
          }}
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition cursor-pointer ${
            selectedForPlan
              ? "border-[var(--accent-positive)] bg-[var(--accent-positive)] text-white"
              : "border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--text-primary)]"
          }`}
        >
          {selectedForPlan && <Check className="h-3 w-3 stroke-[3]" />}
        </button>

        {/* Main Row Click Target */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="grid flex-1 grid-cols-1 items-center gap-2 text-left md:grid-cols-12 md:gap-4 cursor-pointer"
        >
          {/* Asset Identity */}
          <div className="flex items-center gap-3 md:col-span-4 min-w-0">
            {token.imageUrl ? (
              <img
                src={token.imageUrl}
                alt={token.symbol}
                className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-primary)] bg-[var(--bg-subtle)] object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-secondary)]">
                {token.symbol.slice(0, 3).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {token.symbol}
                </span>
                {token.security?.freezeAuthorityEnabled === true &&
                  !STABLE_MINTS.has(token.mint) && (
                    <span className="inline-flex items-center gap-0.5 rounded-md border border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-danger)]">
                      <Unlock className="h-2.5 w-2.5" />
                      {t.freezeBadge}
                    </span>
                  )}
                {token.security?.mintAuthorityEnabled === false &&
                  token.security?.freezeAuthorityEnabled === false &&
                  token.program !== "native" && (
                    <span
                      title={
                        locale === "zh"
                          ? "铸币与冻结权限已销毁"
                          : locale === "ja"
                            ? "Mint・Freeze権限放棄済み"
                            : locale === "ko"
                              ? "발행 및 동결 권한 폐기됨"
                              : locale === "es"
                                ? "Autoridad de emisión y congelación revocada"
                                : "Mint & Freeze Authority Revoked"
                      }
                      className="inline-flex items-center text-[var(--accent-positive)]/80"
                    >
                      <Lock className="h-3 w-3" />
                    </span>
                  )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)] tabular-nums">
                <span className="truncate max-w-[110px]">{token.name}</span>
                <span>·</span>
                <span className="font-mono">
                  {formatTokenAmount(token.amount)}
                </span>
                <span className="hidden sm:inline">
                  @ {formatTokenPrice(token.priceUsd)}
                </span>
              </div>
            </div>
          </div>

          {/* Paper Value */}
          <div className="md:col-span-2 md:text-right font-mono tabular-nums">
            <div className="font-sans text-[10px] text-[var(--text-muted)] md:hidden">
              {t.colPaper}
            </div>
            <div
              className={`text-sm ${
                token.haircutPct >= 20
                  ? "text-[var(--text-muted)] line-through"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {formatUsd(token.paperValueUsd)}
            </div>
          </div>

          {/* Realizable Value */}
          <div className="md:col-span-2 md:text-right font-mono tabular-nums">
            <div className="font-sans text-[10px] text-[var(--text-muted)] md:hidden">
              {t.colTrueExit}
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              {formatUsd(token.realizableValueUsd)}
            </div>
          </div>

          {/* Impact + Depth */}
          <div className="md:col-span-2 md:text-right font-mono tabular-nums">
            <div
              className={`text-sm font-semibold ${
                token.haircutPct >= 25
                  ? "text-[var(--accent-danger)]"
                  : token.haircutPct >= 8
                    ? "text-[var(--accent-warn)]"
                    : "text-[var(--accent-positive)]"
              }`}
            >
              -{token.haircutPct.toFixed(1)}%
            </div>
            <div className="font-sans text-[11px] text-[var(--text-muted)]">
              {t.poolPrefix} {formatUsd(token.totalActiveLiquidityUsd, true)}
            </div>
          </div>

          {/* Status & Chevron */}
          <div className="flex items-center justify-between gap-2 md:col-span-2 md:justify-end">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
              {getVerdictText(token.verdict, locale)}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--text-muted)] transition-transform duration-150 ${
                open ? "rotate-180" : ""
              }`}
            />
          </div>
        </button>
      </div>

      {/* Smooth Expanded Inspector Drawer */}
      {open && (
        <div className="te-fade-in border-t border-[var(--border-primary)] bg-[var(--bg-subtle)]/55 px-5 py-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Analysis */}
            <div className="space-y-3.5 lg:col-span-7">
              <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  {token.verdict === "safe" ? (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-positive)]" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-warn)]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                      {localizePlainSummary(token, locale)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>
                        {t.safeSingleSell}:{" "}
                        <strong className="font-mono text-[var(--text-primary)]">
                          {formatUsd(token.maxSafeExitUsd, true)}
                        </strong>
                      </span>
                      <span>
                        {t.vol24h}:{" "}
                        <strong className="font-mono text-[var(--text-primary)]">
                          {formatUsd(token.volume24hUsd, true)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clean Consumer Jupiter Executable Quote */}
                {token.jupiterQuote && (
                  <div
                    title={
                      token.realizableValueUsd > 1
                        ? `${t.colTrueExit}: ${formatUsd(token.realizableValueUsd)}`
                        : undefined
                    }
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] px-3 py-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-[var(--accent-positive)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-positive)]" />
                      {t.jupiterLive}
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatUsd(token.jupiterQuote.outUsdc)}{" "}
                      <span className="font-sans text-[11px] font-normal text-[var(--text-muted)]">
                        ({token.jupiterQuote.routeSteps}{" "}
                        {token.jupiterQuote.routeSteps > 1 ? t.hops : t.hop})
                      </span>
                    </span>
                  </div>
                )}
              </div>

              {/* Staggered Exit Plan Card */}
              {token.exitRecipe && (
                <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Layers className="h-3.5 w-3.5 text-[var(--accent-positive)]" />
                      {t.smartRecipe} · {token.exitRecipe.recommendedChunks}{" "}
                      {t.tranches}
                    </span>
                    {token.exitRecipe.estimatedSavingsVsDumpUsd >= 5 && (
                      <span className="rounded-full bg-[var(--accent-positive-bg)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-positive)] tabular-nums">
                        {t.estSaved} +
                        {formatUsd(token.exitRecipe.estimatedSavingsVsDumpUsd)}
                      </span>
                    )}
                  </div>
                  {/* Visual Tranche Progress Bars */}
                  <div className="flex gap-1">
                    {Array.from({
                      length: Math.min(token.exitRecipe.recommendedChunks, 12),
                    }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-1.5 flex-1 rounded-full bg-[var(--accent-positive)]/75"
                      />
                    ))}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {localizeExitAdvice(token, locale)}
                  </p>
                </div>
              )}

              {actionableWarnings.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {actionableWarnings.map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-warn)]"
                    >
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {localizeWarning(w, locale)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Right Interactive Sell Simulator */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {t.partialSim}
                  </span>
                  <div className="flex items-center gap-1">
                    {PCT_PRESETS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setSellPercent(pct)}
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium transition cursor-pointer ${
                          sellPercent === pct
                            ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-[var(--bg-subtle)] p-3 font-mono tabular-nums">
                  <div>
                    <div className="font-sans text-[11px] text-[var(--text-muted)]">
                      {t.sellPortion}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[var(--text-secondary)]">
                      {formatUsd(sim.paper)}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-[var(--text-muted)]">
                      {t.estCashOut}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
                      {formatUsd(sim.realizable)}{" "}
                      <span
                        className={`text-xs font-semibold ${
                          sim.haircutPct >= 15
                            ? "text-[var(--accent-danger)]"
                            : "text-[var(--accent-positive)]"
                        }`}
                      >
                        (-{sim.haircutPct.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                </div>

                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={sellPercent}
                  onChange={(e) => setSellPercent(Number(e.target.value))}
                  className="exit-slider mt-3.5 w-full"
                />
              </div>

              <div className="flex items-center gap-2 border-t border-[var(--border-primary)] pt-3">
                <a
                  href={token.jupiterSwapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--btn-primary-bg)] px-3 py-2 text-xs font-semibold text-[var(--btn-primary-text)] transition hover:opacity-90"
                >
                  {t.exitJupiter}
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={token.geckoTerminalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                >
                  {t.poolsBtn}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Liquidity Venues */}
          {token.pools.length > 0 && (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-medium">
                  {t.activePools} ({token.pools.length})
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyMint()}
                  className="inline-flex items-center gap-1 font-mono text-[11px] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copiedMint ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--accent-positive)]" />
                      <span className="text-[var(--accent-positive)]">
                        {t.copied}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>{shortenAddress(token.mint, 6)}</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {token.pools.slice(0, 6).map((pool) => (
                  <div
                    key={pool.address}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[var(--text-primary)]">
                        {pool.name}
                      </span>
                      <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--text-secondary)]">
                        {pool.dex}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      <span>
                        {t.resPrefix} {formatUsd(pool.reserveUsd, true)}
                      </span>
                      <span>24h {formatUsd(pool.volume24hUsd, true)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
