"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ExternalLink, RefreshCw } from "lucide-react";
import { formatTokenPrice, formatUsd } from "@/lib/format";
import { DICT, localizePulseBadge, type Locale } from "@/lib/i18n";
import type { TrendingPulseResponse, VerdictLevel } from "@/lib/types";

interface Props {
  locale: Locale;
  pulse: TrendingPulseResponse | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onInspectToken: (mint: string, sellUsd: number) => void;
}

const PROFANE_RE = /p[=e3]n[i1]s|f[u*]ck|sh[i1]t|c[u*]nt|cock|porn|nigg/i;

export function TrendingPulseSection({
  locale,
  pulse,
  loading,
  error,
  onRefresh,
  onInspectToken,
}: Props) {
  const t = DICT[locale];
  const [sizeMode, setSizeMode] = useState<5000 | 25000>(25000);
  const [filterMode, setFilterMode] = useState<"all" | "liquid" | "traps">(
    "all"
  );

  const items = useMemo(() => {
    if (!pulse) return [];
    return pulse.items
      .filter((item) => !PROFANE_RE.test(item.symbol) && !PROFANE_RE.test(item.name))
      .filter((item) => {
        const hc =
          sizeMode === 5000 ? item.sell5kHaircutPct : item.sell25kHaircutPct;
        if (filterMode === "liquid") return hc < 20;
        if (filterMode === "traps") return hc >= 35;
        return true;
      });
  }, [pulse, sizeMode, filterMode]);

  const badgeStyle = (v: VerdictLevel) =>
    v === "safe"
      ? "border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] text-[var(--accent-positive)]"
      : v === "trap"
        ? "border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] text-[var(--accent-danger)]"
        : "border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] text-[var(--accent-warn)]";

  return (
    <section className="space-y-5 te-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {t.pulseTitle}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t.pulseSubPre}
            <strong className="font-mono text-[var(--text-primary)]">
              {formatUsd(sizeMode)}
            </strong>
            {t.pulseSubPost}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-0.5 text-xs">
            {(
              [
                ["all", t.pulseAll],
                ["liquid", t.pulseLiquid],
                ["traps", t.pulseTraps],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterMode(k)}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  filterMode === k
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-0.5 font-mono text-xs">
            {([5000, 25000] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSizeMode(sz)}
                className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                  sizeMode === sz
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {sz === 5000 ? "$5K" : "$25K"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            {t.refresh}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] p-4 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      {loading && !pulse && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="te-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="te-skeleton h-9 w-9 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <div className="te-skeleton h-3.5 w-20 rounded" />
                  <div className="te-skeleton h-3 w-28 rounded" />
                </div>
              </div>
              <div className="te-skeleton h-16 rounded-xl" />
            </div>
          ))}
        </div>
      )}

      {pulse && (
        items.length === 0 ? (
          <div className="te-card rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
            {t.noMatch}
          </div>
        ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const realUsd =
              sizeMode === 5000
                ? item.sell5kRealizableUsd
                : item.sell25kRealizableUsd;
            const haircutPct =
              sizeMode === 5000
                ? item.sell5kHaircutPct
                : item.sell25kHaircutPct;
            const retention = Math.max(0, Math.min(100, 100 - haircutPct));

            return (
              <div
                key={item.mint}
                className="te-card flex flex-col justify-between rounded-2xl p-4 hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.symbol}
                          className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-primary)] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-secondary)]">
                          {item.symbol.slice(0, 3).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {item.symbol}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <span className="uppercase">{item.dex}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {formatTokenPrice(item.priceUsd)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeStyle(item.verdictFor10k)}`}
                    >
                      {localizePulseBadge(item.verdictFor10k, locale)}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-3 font-mono tabular-nums">
                    <div className="flex items-center justify-between font-sans text-[11px] text-[var(--text-muted)]">
                      <span>{t.sellReceive}</span>
                      <span
                        className={`font-mono font-semibold ${
                          haircutPct >= 25
                            ? "text-[var(--accent-danger)]"
                            : haircutPct >= 10
                              ? "text-[var(--accent-warn)]"
                              : "text-[var(--accent-positive)]"
                        }`}
                      >
                        -{haircutPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg font-bold text-[var(--text-primary)]">
                        {formatUsd(realUsd)}
                      </span>
                      <span className="font-sans text-[11px] text-[var(--text-muted)]">
                        {t.poolPrefix} {formatUsd(item.reserveUsd, true)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-primary)]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          haircutPct >= 25
                            ? "bg-[var(--accent-danger)]"
                            : haircutPct >= 10
                              ? "bg-[var(--accent-warn)]"
                              : "bg-[var(--accent-positive)]"
                        }`}
                        style={{ width: `${retention}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                    <span>
                      {t.vol24h}{" "}
                      <strong className="font-mono text-[var(--text-primary)]">
                        {formatUsd(item.volume24hUsd, true)}
                      </strong>
                    </span>
                    <span>
                      &lt;2%{" "}
                      <strong className="font-mono text-[var(--accent-positive)]">
                        {formatUsd(item.maxSafeExitUsd, true)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--border-primary)] pt-3">
                  <button
                    type="button"
                    onClick={() => onInspectToken(item.mint, sizeMode)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-positive)] cursor-pointer"
                  >
                    {t.stressTestBtn}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={item.geckoTerminalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {t.poolsBtn}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
        )
      )}
    </section>
  );
}
