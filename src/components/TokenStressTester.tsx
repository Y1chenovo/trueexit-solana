"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Layers,
  Lock,
  Search,
  ShieldCheck,
  Unlock,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatTokenPrice, formatUsd } from "@/lib/format";
import {
  DICT,
  localizeExitAdvice,
  localizePlainSummary,
  type Locale,
} from "@/lib/i18n";
import { analyzeTokenHolding } from "@/lib/liquidity-math";
import type {
  TokenMetadataAndMarket,
  TokenRealityReport,
  TokenSearchResult,
} from "@/lib/types";

interface Props {
  locale: Locale;
  initialMint?: string;
  initialSellUsd?: number;
}

const POPULAR_TOKENS = [
  {
    symbol: "BONK",
    name: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  },
  {
    symbol: "WIF",
    name: "dogwifhat",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  },
  {
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  },
  {
    symbol: "NVDAx",
    name: "NVIDIA xStock",
    mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
  },
];

const QUICK_SIZES = [1000, 5000, 10000, 25000, 50000, 100000];
const BASE58_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Compute clean rounded Y-axis upper bound (e.g. $25K -> $30K, $100K -> $100K) */
function niceCeil(maxVal: number): number {
  if (maxVal <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const norm = maxVal / pow;
  const step =
    norm <= 1
      ? 1
      : norm <= 1.2
        ? 1.2
        : norm <= 1.5
          ? 1.5
          : norm <= 2
            ? 2
            : norm <= 2.5
              ? 2.5
              : norm <= 3
                ? 3
                : norm <= 4
                  ? 4
                  : norm <= 5
                    ? 5
                    : norm <= 6
                      ? 6
                      : norm <= 8
                        ? 8
                        : 10;
  return step * pow;
}

export function TokenStressTester({
  locale,
  initialMint,
  initialSellUsd,
}: Props) {
  const t = DICT[locale];
  const defaultTok =
    POPULAR_TOKENS.find((p) => p.mint === initialMint) || POPULAR_TOKENS[1];

  const [activeMint, setActiveMint] = useState(initialMint || defaultTok.mint);
  const [queryInput, setQueryInput] = useState(
    initialMint && !POPULAR_TOKENS.some((p) => p.mint === initialMint)
      ? initialMint
      : `${defaultTok.symbol} · ${defaultTok.name}`
  );
  const [sellUsd, setSellUsd] = useState(initialSellUsd || 25000);
  const [sellInputText, setSellInputText] = useState(
    (initialSellUsd || 25000).toLocaleString("en-US")
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baseReport, setBaseReport] = useState<TokenRealityReport | null>(null);

  const [searchResults, setSearchResults] = useState<TokenSearchResult[]>([]);
  const [searchResultsQuery, setSearchResultsQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [sizeHint, setSizeHint] = useState<string | null>(null);
  const reqIdRef = useRef(0);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowDropdown(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const fetchToken = useCallback(
    async (
      targetMint: string,
      targetUsd: number,
      displayLabel?: string
    ) => {
      const clean = targetMint.trim();
      if (!clean) return;
      const myReqId = ++reqIdRef.current;
      setLoading(true);
      setError(null);
      setShowDropdown(false);
      setActiveMint(clean);
      try {
        const res = await fetch(
          `/api/token?mint=${encodeURIComponent(clean)}&sellUsd=${targetUsd}`
        );
        const text = await res.text();
        let json: { error?: string; report?: TokenRealityReport } = {};
        try {
          json = text ? JSON.parse(text) : {};
        } catch {
          throw new Error(`HTTP ${res.status}`);
        }
        if (myReqId !== reqIdRef.current) return;
        if (!res.ok || !json.report)
          throw new Error(json.error || "Could not load token");
        const rep = json.report;
        setBaseReport(rep);
        setQueryInput(displayLabel || `${rep.symbol} · ${rep.name}`);
      } catch (err) {
        if (myReqId !== reqIdRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to check token");
      } finally {
        if (myReqId === reqIdRef.current) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const m = initialMint || POPULAR_TOKENS[1].mint;
    const u = initialSellUsd || 25000;
    const known = POPULAR_TOKENS.find((p) => p.mint === m);
    setSellUsd(u);
    setSellInputText(u.toLocaleString("en-US"));
    void fetchToken(
      m,
      u,
      known ? `${known.symbol} · ${known.name}` : undefined
    );
  }, [initialMint, initialSellUsd, fetchToken]);

  // Live CoinGecko token autocomplete when user types name/ticker
  useEffect(() => {
    const q = queryInput.trim();
    const isFormattedDisplay = q.includes(" · ");
    if (!q || q.length < 2 || BASE58_MINT_RE.test(q) || isFormattedDisplay) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        if (!cancelled && res.ok && Array.isArray(json.results)) {
          setSearchResults(json.results);
          setSearchResultsQuery(q);
          setShowDropdown(json.results.length > 0);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [queryInput]);

  // 0ms client-side recomputation when position size changes
  const report = useMemo<TokenRealityReport | null>(() => {
    if (!baseReport) return null;
    if (Math.abs(sellUsd - baseReport.paperValueUsd) < 1) return baseReport;
    const market: TokenMetadataAndMarket = {
      mint: baseReport.mint,
      symbol: baseReport.symbol,
      name: baseReport.name,
      imageUrl: baseReport.imageUrl,
      priceUsd: baseReport.priceUsd,
      priceChange24hPct: baseReport.priceChange24hPct,
      fdvUsd: null,
      marketCapUsd: null,
      totalReserveUsd: baseReport.totalActiveLiquidityUsd,
      volume24hUsd: baseReport.volume24hUsd,
      pools: baseReport.pools,
      coingeckoCoinId: null,
    };
    const amount = baseReport.priceUsd > 0 ? sellUsd / baseReport.priceUsd : 0;
    return analyzeTokenHolding(
      {
        mint: baseReport.mint,
        amount,
        decimals: baseReport.decimals,
        program: baseReport.program,
      },
      market,
      {
        security: baseReport.security,
        jupiterQuote:
          Math.abs(sellUsd - baseReport.paperValueUsd) < 1
            ? baseReport.jupiterQuote
            : null,
      }
    );
  }, [baseReport, sellUsd]);

  const MIN_SELL_USD = 100;
  const MAX_SELL_USD = 10_000_000;

  const formatRangeHint = () =>
    locale === "zh"
      ? "输入范围 $100 – $10,000,000，已自动校准"
      : locale === "ja"
        ? "範囲は $100 – $10,000,000 です"
        : locale === "ko"
          ? "허용 범위: $100 – $10,000,000"
          : locale === "es"
            ? "Rango válido: $100 – $10,000,000"
            : "Range: $100 – $10,000,000";

  const applySize = (val: number): number => {
    const raw = Number.isFinite(val) && val > 0 ? Math.round(val) : 25000;
    const clamped = Math.max(MIN_SELL_USD, Math.min(MAX_SELL_USD, raw));
    setSellUsd(clamped);
    setSellInputText(clamped.toLocaleString("en-US"));
    setSizeHint(raw !== clamped ? formatRangeHint() : null);
    return clamped;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    if (!q) return;
    const parsedTyped = Number(sellInputText.replace(/[^\d]/g, ""));
    const effectiveUsd = applySize(parsedTyped > 0 ? parsedTyped : sellUsd);
    if (q.includes(" · ") && activeMint) {
      await fetchToken(activeMint, effectiveUsd, q);
      return;
    }
    if (BASE58_MINT_RE.test(q)) {
      await fetchToken(q, effectiveUsd);
      return;
    }
    if (searchResults.length > 0 && searchResultsQuery === q) {
      const top = searchResults[0];
      await fetchToken(top.mint, effectiveUsd, `${top.symbol} · ${top.name}`);
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const first = json.results?.[0] as TokenSearchResult | undefined;
      if (first) {
        await fetchToken(
          first.mint,
          effectiveUsd,
          `${first.symbol} · ${first.name}`
        );
      } else {
        setError(
          locale === "zh"
            ? `未找到匹配「${q}」的 Solana 代币。`
            : locale === "ja"
              ? `「${q}」に一致する Solana トークンが見つかりません。`
              : locale === "ko"
                ? `"${q}"에 일치하는 Solana 토큰을 찾을 수 없습니다.`
                : locale === "es"
                  ? `No se encontró ningún token de Solana para "${q}".`
                  : `No Solana token found matching "${q}".`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to search Solana tokens"
      );
    } finally {
      setSearching(false);
    }
  };

  const yMax = useMemo(() => {
    if (!report) return 30000;
    return niceCeil(report.paperValueUsd * 1.05);
  }, [report]);

  return (
    <section className="space-y-6 te-fade-in">
      {/* Header & Search Controls */}
      <div className="te-card rounded-2xl p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {t.stressTitle}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t.stressSub}
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div ref={searchWrapRef} className="relative">
            <div className="flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 transition focus-within:border-[var(--text-primary)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  setSearchResults([]);
                  setSearchResultsQuery("");
                }}
                onFocus={() => {
                  if (searchResults.length > 0) setShowDropdown(true);
                }}
                placeholder={t.stressPlaceholder}
                className="w-full bg-transparent px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput("");
                    setSearchResults([]);
                  }}
                  className="mr-1.5 rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Clear"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                disabled={loading || searching}
                className="shrink-0 rounded-lg bg-[var(--btn-primary-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--btn-primary-text)] transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {loading ? t.simulating : t.simulateExit}
              </button>
            </div>

            {showDropdown && searchResults.length > 0 && (
              <div className="te-popover absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-xl p-1.5">
                <div className="px-3 py-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                  {t.stressMatches}
                </div>
                {searchResults.map((item) => (
                  <button
                    key={item.mint}
                    type="button"
                    onClick={() =>
                      void fetchToken(
                        item.mint,
                        sellUsd,
                        `${item.symbol} · ${item.name}`
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.symbol}
                          className="h-6 w-6 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[10px] font-bold text-[var(--text-secondary)]">
                          {item.symbol.slice(0, 3)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--text-primary)]">
                          {item.symbol}{" "}
                          <span className="font-normal text-[var(--text-muted)]">
                            {item.name}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                          {item.dex}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {formatTokenPrice(item.priceUsd)}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {t.poolPrefix} {formatUsd(item.reserveUsd, true)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">{t.popular}</span>
            {POPULAR_TOKENS.map((tok) => {
              const active = activeMint === tok.mint;
              return (
                <button
                  key={tok.mint}
                  type="button"
                  onClick={() =>
                    void fetchToken(
                      tok.mint,
                      sellUsd,
                      `${tok.symbol} · ${tok.name}`
                    )
                  }
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tok.symbol}
                </button>
              );
            })}
          </div>

          {/* Direct Numeric Input + Quick Chips + Smooth Slider */}
          <div className="te-subtle rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t.plannedSize}
              </span>
              <div className="flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-sm font-bold text-[var(--text-primary)] focus-within:border-[var(--text-primary)]">
                <span className="mr-1 text-[var(--text-muted)]">$</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Order Size USD"
                  value={sellInputText}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^\d]/g, "");
                    setSellInputText(cleaned);
                    if (!cleaned) {
                      setSizeHint(formatRangeHint());
                      return;
                    }
                    const n = Number(cleaned);
                    if (
                      Number.isFinite(n) &&
                      n >= MIN_SELL_USD &&
                      n <= MAX_SELL_USD
                    ) {
                      setSellUsd(n);
                      setSizeHint(null);
                    } else if (Number.isFinite(n)) {
                      setSellUsd(
                        Math.max(MIN_SELL_USD, Math.min(MAX_SELL_USD, n))
                      );
                      setSizeHint(formatRangeHint());
                    }
                  }}
                  onBlur={() =>
                    applySize(
                      Number(sellInputText.replace(/[^\d]/g, "")) || MIN_SELL_USD
                    )
                  }
                  className="w-28 bg-transparent text-right focus:outline-none tabular-nums"
                />
              </div>
            </div>
            {sizeHint && (
              <div className="text-[11px] text-[var(--accent-warn)]">
                {sizeHint}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {QUICK_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => applySize(sz)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition cursor-pointer ${
                    sellUsd === sz
                      ? "border-[var(--btn-primary-bg)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {formatUsd(sz, true)}
                </button>
              ))}
            </div>

            <input
              type="range"
              min={500}
              max={100000}
              step={500}
              value={Math.min(100000, Math.max(500, sellUsd))}
              onChange={(e) => applySize(Number(e.target.value))}
              className="exit-slider w-full"
            />
          </div>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] p-4 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      {/* Skeleton Shimmer Loading */}
      {loading && !report && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="te-card rounded-2xl p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="te-skeleton h-11 w-11 rounded-full" />
              <div className="space-y-2 flex-1">
                <div className="te-skeleton h-4 w-32 rounded" />
                <div className="te-skeleton h-3 w-24 rounded" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="te-skeleton h-20 rounded-xl" />
              <div className="te-skeleton h-20 rounded-xl" />
            </div>
            <div className="te-skeleton h-16 rounded-xl" />
          </div>
          <div className="te-card rounded-2xl p-6 lg:col-span-7">
            <div className="te-skeleton h-72 w-full rounded-xl" />
          </div>
        </div>
      )}

      {report && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="te-card rounded-2xl p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {report.imageUrl ? (
                  <img
                    src={report.imageUrl}
                    alt={report.symbol}
                    className="h-11 w-11 shrink-0 rounded-full border border-[var(--border-primary)] object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] font-bold text-[var(--text-secondary)]">
                    {report.symbol.slice(0, 3)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-bold text-[var(--text-primary)]">
                    {report.symbol}{" "}
                    <span className="text-sm font-normal text-[var(--text-muted)]">
                      {report.name}
                    </span>
                  </h3>
                  <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {formatTokenPrice(report.priceUsd)} · {t.poolPrefix}{" "}
                    {formatUsd(report.totalActiveLiquidityUsd, true)}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[var(--border-primary)] bg-[var(--bg-subtle)] px-3 py-1 font-mono text-xs font-bold text-[var(--text-primary)]">
                {report.healthScore}/100
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
                  report.security.mintAuthorityEnabled === false
                    ? "border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] text-[var(--accent-positive)]"
                    : report.security.mintAuthorityEnabled === true
                      ? "border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] text-[var(--accent-warn)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {report.security.mintAuthorityEnabled === false ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Unlock className="h-3 w-3" />
                )}
                {t.mintAuth}:{" "}
                {report.security.mintAuthorityEnabled === false
                  ? t.revoked
                  : report.security.mintAuthorityEnabled === true
                    ? t.enabled
                    : t.unknown}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
                  report.security.freezeAuthorityEnabled === false
                    ? "border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] text-[var(--accent-positive)]"
                    : report.security.freezeAuthorityEnabled === true
                      ? "border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] text-[var(--accent-danger)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {report.security.freezeAuthorityEnabled === false ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Unlock className="h-3 w-3" />
                )}
                {t.freezeAuth}:{" "}
                {report.security.freezeAuthorityEnabled === false
                  ? t.revoked
                  : report.security.freezeAuthorityEnabled === true
                    ? t.enabled
                    : t.unknown}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
              <div className="te-subtle rounded-xl p-3.5">
                <div className="font-sans text-[11px] text-[var(--text-muted)]">
                  {t.ifYouSell}
                </div>
                <div className="mt-1 text-xl font-semibold text-[var(--text-secondary)]">
                  {formatUsd(report.paperValueUsd)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] p-3.5">
                <div className="font-sans text-[11px] font-medium text-[var(--accent-positive)]">
                  {t.estCashOut}
                </div>
                <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                  {formatUsd(report.realizableValueUsd)}
                </div>
              </div>
            </div>

            {report.jupiterQuote && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-positive-border)] bg-[var(--accent-positive-bg)] px-3.5 py-2.5 text-xs tabular-nums">
                <span className="inline-flex items-center gap-2 font-medium text-[var(--accent-positive)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-positive)]" />
                  {t.jupiterLive}
                </span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {formatUsd(report.jupiterQuote.outUsdc)}{" "}
                  <span className="font-sans text-[11px] font-normal text-[var(--text-muted)]">
                    ({report.jupiterQuote.routeSteps}{" "}
                    {report.jupiterQuote.routeSteps > 1 ? t.hops : t.hop})
                  </span>
                </span>
              </div>
            )}

            <div className="te-subtle rounded-xl p-3.5 text-xs flex items-start gap-2.5">
              {report.verdict === "safe" ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-positive)]" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-warn)]" />
              )}
              <div>
                <p className="font-medium text-[var(--text-primary)]">
                  {localizePlainSummary(report, locale)}
                </p>
                <p className="mt-1 font-mono text-[var(--text-muted)] tabular-nums">
                  -{report.haircutPct.toFixed(2)}% ({formatUsd(report.haircutUsd)}) ·{" "}
                  {t.safeSingleSell}: {formatUsd(report.maxSafeExitUsd, true)}
                </p>
              </div>
            </div>

            {report.exitRecipe && (
              <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent-positive)]" />
                  {t.smartRecipe} · {report.exitRecipe.recommendedChunks}{" "}
                  {t.tranches}
                </div>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {localizeExitAdvice(report, locale)}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={report.jupiterSwapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--btn-primary-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--btn-primary-text)] hover:opacity-90"
              >
                {t.swapJupiter}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={report.geckoTerminalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                {t.inspectPools}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="te-card rounded-2xl p-6 lg:col-span-7 flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                {t.stressCurveTitle}
              </h4>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t.stressCurveSub}
              </p>
            </div>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={report.exitCurve}
                  margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="teRealGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="var(--chart-real)"
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--chart-real)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--chart-grid)"
                  />
                  <XAxis
                    dataKey="sellPct"
                    tickFormatter={(v) => `${v}%`}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis
                    domain={[0, yMax]}
                    tickCount={5}
                    tickFormatter={(v) => formatUsd(Number(v), true)}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    width={54}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-popover)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "var(--text-primary)",
                      boxShadow: "var(--shadow-popover)",
                    }}
                    formatter={(value: unknown, name: string) => [
                      formatUsd(Number(value)),
                      name === "paperUsd" ? t.colPaper : t.colTrueExit,
                    ]}
                    labelFormatter={(label) => `${label}%`}
                  />
                  <Area
                    type="monotone"
                    dataKey="paperUsd"
                    stroke="var(--chart-paper)"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                    fill="none"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="realizableUsd"
                    stroke="var(--chart-real)"
                    strokeWidth={2.4}
                    fill="url(#teRealGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
