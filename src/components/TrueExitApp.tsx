"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Info,
  Moon,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Sun,
  Wallet,
  X,
} from "lucide-react";
import { formatUsd, shortenAddress } from "@/lib/format";
import {
  detectBrowserLocale,
  DICT,
  LOCALE_OPTIONS,
  localizeRootCause,
  type Locale,
} from "@/lib/i18n";
import type {
  NetworkCluster,
  TrendingPulseResponse,
  VerdictLevel,
  WalletRealityResponse,
} from "@/lib/types";
import { ExitPlanDrawer } from "./ExitPlanDrawer";
import { LanguagePopover } from "./LanguagePopover";
import { MethodologyModal } from "./MethodologyModal";
import { ReceiptCardActions } from "./ReceiptCardCanvas";
import { TokenRowCard } from "./TokenRowCard";
import { TokenStressTester } from "./TokenStressTester";
import { TrendingPulseSection } from "./TrendingPulseSection";
import { WalletAvatar } from "./WalletAvatar";

type ActiveTab = "wallet" | "stress" | "pulse";
type ThemeMode = "light" | "dark";
type SortKey = "paper" | "cash" | "haircut" | "depth";

interface SavedWalletItem {
  query: string;
  label: string;
  address: string;
}

const NOTABLE_WALLETS: SavedWalletItem[] = [
  {
    query: "toly.sol",
    label: "toly.sol",
    address: "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY",
  },
  {
    query: "mert.sol",
    label: "mert.sol",
    address: "9vJWMd7HR9Bu8JbJYzDagFkLMoMJFKPLcmYZNDKr1W5F",
  },
  {
    query: "bonfida.sol",
    label: "bonfida.sol",
    address: "Fw1ETanDZafof7xEULsnq9UY6o71Tpds89tNwPkWLb1v",
  },
];

interface SolanaInjectedProvider {
  connect: () => Promise<{ publicKey: { toString(): string } }>;
  publicKey?: { toString(): string };
}

declare global {
  interface Window {
    phantom?: { solana?: SolanaInjectedProvider };
    solflare?: SolanaInjectedProvider;
    backpack?: SolanaInjectedProvider;
    solana?: SolanaInjectedProvider;
  }
}

function niceCeil(maxVal: number): number {
  if (maxVal <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const norm = maxVal / pow;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * pow;
}

export function TrueExitApp() {
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [methodOpen, setMethodOpen] = useState(false);
  const [showCurve, setShowCurve] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("wallet");
  const [cluster, setCluster] = useState<NetworkCluster>("mainnet-beta");
  const [searchInput, setSearchInput] = useState("");
  const [heroInput, setHeroInput] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);
  const walletReqIdRef = useRef(0);
  const walletAbortRef = useRef<AbortController | null>(null);

  const [savedWallets, setSavedWallets] = useState<SavedWalletItem[]>([]);
  const [recentWallets, setRecentWallets] = useState<SavedWalletItem[]>([]);
  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [walletStatusMsg, setWalletStatusMsg] = useState<string | null>(null);
  const [copiedAddr, setCopiedAddr] = useState(false);

  const [walletData, setWalletData] = useState<WalletRealityResponse | null>(
    null
  );
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>("");

  const [verdictFilter, setVerdictFilter] = useState<"all" | VerdictLevel>(
    "all"
  );
  const [sortBy, setSortBy] = useState<SortKey>("paper");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const [tokenQuery, setTokenQuery] = useState("");
  const [selectedMints, setSelectedMints] = useState<string[]>([]);

  const [pulseData, setPulseData] = useState<TrendingPulseResponse | null>(
    null
  );
  const [pulseLoading, setPulseLoading] = useState(false);
  const [pulseError, setPulseError] = useState<string | null>(null);

  const [stressTarget, setStressTarget] = useState<{
    mint?: string;
    sellUsd?: number;
  }>({});

  const t = DICT[locale];

  // Hydrate persisted locale, theme, saved watchlist, and recent history safely per key
  useEffect(() => {
    const safeReadWalletList = (key: string): SavedWalletItem[] => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
          (w): w is SavedWalletItem =>
            Boolean(
              w &&
                typeof w === "object" &&
                typeof w.address === "string" &&
                typeof w.query === "string" &&
                typeof w.label === "string"
            )
        );
      } catch {
        return [];
      }
    };
    try {
      const savedLocale = localStorage.getItem("trueexit_locale") as Locale | null;
      if (savedLocale && LOCALE_OPTIONS.some((o) => o.code === savedLocale)) {
        setLocale(savedLocale);
      } else {
        setLocale(detectBrowserLocale());
      }
    } catch {
      // ignore
    }
    try {
      const savedTheme = localStorage.getItem("trueexit_theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
    } catch {
      // ignore
    }
    setSavedWallets(safeReadWalletList("trueexit_watchlist_v1"));
    setRecentWallets(safeReadWalletList("trueexit_recent_v1"));
  }, []);

  // Global keyboard shortcut Cmd/Ctrl + K + Escape close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (searchInputRef.current) {
          setSearchOpen(true);
          searchInputRef.current.focus();
        } else if (heroInputRef.current) {
          heroInputRef.current.focus();
        }
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setSortMenuOpen(false);
        setMethodOpen(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        sortMenuRef.current &&
        !sortMenuRef.current.contains(e.target as Node)
      ) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("trueexit_theme", next);
    } catch {
      // ignore
    }
  };

  const handleLocaleChange = (next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem("trueexit_locale", next);
    } catch {
      // ignore
    }
  };

  const pushRecentWallet = useCallback((item: SavedWalletItem) => {
    setRecentWallets((prev) => {
      const next = [
        item,
        ...prev.filter((w) => w.address !== item.address),
      ].slice(0, 5);
      try {
        localStorage.setItem("trueexit_recent_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const analyzeWallet = useCallback(
    async (
      addr: string,
      targetCluster: NetworkCluster,
      opts?: { skipHistory?: boolean }
    ) => {
      const clean = addr.trim();
      if (!clean) return;
      walletAbortRef.current?.abort();
      const controller = new AbortController();
      walletAbortRef.current = controller;
      const myReqId = ++walletReqIdRef.current;

      setWalletLoading(true);
      setWalletError(null);
      setSearchOpen(false);
      setSelectedMints([]);
      try {
        const res = await fetch(
          `/api/wallet?address=${encodeURIComponent(clean)}&cluster=${targetCluster}`,
          { signal: controller.signal }
        );
        const text = await res.text();
        let json: { error?: string } & Partial<WalletRealityResponse> = {};
        try {
          json = text ? JSON.parse(text) : {};
        } catch {
          throw new Error(`HTTP ${res.status}`);
        }
        if (myReqId !== walletReqIdRef.current) return;
        if (!res.ok) throw new Error(json.error || "Could not inspect wallet");
        const data = json as WalletRealityResponse;
        setWalletData(data);
        setSearchInput("");
        setLastUpdatedLabel(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
        pushRecentWallet({
          query: data.resolvedDomain || data.address,
          label: data.resolvedDomain || shortenAddress(data.address, 5),
          address: data.address,
        });
        if (typeof window !== "undefined" && !opts?.skipHistory) {
          const url = new URL(window.location.href);
          const nextParam = data.resolvedDomain || data.address;
          const prevParam = url.searchParams.get("wallet");
          url.searchParams.set("wallet", nextParam);
          url.searchParams.delete("address");
          if (prevParam !== nextParam) {
            window.history.pushState({}, "", url.toString());
          } else {
            window.history.replaceState({}, "", url.toString());
          }
        }
      } catch (err) {
        if (myReqId !== walletReqIdRef.current) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setWalletError(
          err instanceof Error ? err.message : "Failed to inspect wallet"
        );
      } finally {
        if (myReqId === walletReqIdRef.current) setWalletLoading(false);
      }
    },
    [pushRecentWallet]
  );

  const loadPulse = useCallback(async () => {
    setPulseLoading(true);
    setPulseError(null);
    try {
      const res = await fetch("/api/trending");
      const text = await res.text();
      let json: { error?: string } & Partial<TrendingPulseResponse> = {};
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(`HTTP ${res.status}`);
      }
      if (!res.ok) throw new Error(json.error || "Failed to load pulse");
      setPulseData(json as TrendingPulseResponse);
    } catch (err) {
      setPulseError(
        err instanceof Error ? err.message : "Failed to load market pulse"
      );
    } finally {
      setPulseLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get("token");
      const urlSize = Number(params.get("size"));
      const urlAddress = params.get("wallet") || params.get("address");
      if (urlToken) {
        setStressTarget({
          mint: urlToken,
          sellUsd:
            Number.isFinite(urlSize) && urlSize >= 100 && urlSize <= 10_000_000
              ? urlSize
              : 25000,
        });
        setActiveTab("stress");
      } else if (urlAddress) {
        setActiveTab("wallet");
        void analyzeWallet(urlAddress, "mainnet-beta", { skipHistory: true });
      } else {
        walletAbortRef.current?.abort();
        walletReqIdRef.current += 1;
        setActiveTab("wallet");
        setWalletLoading(false);
        setWalletData(null);
        setWalletError(null);
        setSelectedMints([]);
      }
    };
    void loadPulse();
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      walletAbortRef.current?.abort();
    };
  }, [analyzeWallet, loadPulse]);

  const handleReturnHome = () => {
    walletAbortRef.current?.abort();
    walletReqIdRef.current += 1;
    setWalletLoading(false);
    setActiveTab("wallet");
    setWalletData(null);
    setWalletError(null);
    setSelectedMints([]);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("wallet");
      url.searchParams.delete("address");
      url.searchParams.delete("token");
      url.searchParams.delete("size");
      window.history.pushState({}, "", url.toString());
    }
  };

  const isWatched = useMemo(
    () =>
      walletData
        ? savedWallets.some((w) => w.address === walletData.address)
        : false,
    [walletData, savedWallets]
  );

  const toggleWatchWallet = () => {
    if (!walletData) return;
    setSavedWallets((prev) => {
      const exists = prev.some((w) => w.address === walletData.address);
      const next = exists
        ? prev.filter((w) => w.address !== walletData.address)
        : [
            {
              query: walletData.resolvedDomain || walletData.address,
              label:
                walletData.resolvedDomain ||
                shortenAddress(walletData.address, 5),
              address: walletData.address,
            },
            ...prev,
          ].slice(0, 8);
      try {
        localStorage.setItem("trueexit_watchlist_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleCopyAddress = async () => {
    if (!walletData) return;
    try {
      await navigator.clipboard.writeText(walletData.address);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleConnectWallet = async () => {
    setWalletStatusMsg(null);
    const provider =
      window.phantom?.solana ||
      window.solflare ||
      window.backpack ||
      window.solana;
    if (!provider) {
      setWalletStatusMsg(t.noWalletExt);
      setTimeout(() => setWalletStatusMsg(null), 4000);
      return;
    }
    try {
      const resp = await provider.connect();
      const pubkey =
        resp?.publicKey?.toString() || provider.publicKey?.toString();
      if (pubkey) {
        setConnectedWallet(pubkey);
        setActiveTab("wallet");
        await analyzeWallet(pubkey, cluster);
      }
    } catch {
      setWalletStatusMsg(t.walletCancel);
      setTimeout(() => setWalletStatusMsg(null), 3000);
    }
  };

  const rootCauseSentence = useMemo(() => {
    if (!walletData) return "";
    return localizeRootCause(walletData, locale);
  }, [walletData, locale]);

  const filteredTokens = useMemo(() => {
    if (!walletData) return [];
    const list = walletData.tokens.filter((tok) => {
      if (verdictFilter !== "all" && tok.verdict !== verdictFilter) return false;
      if (tokenQuery.trim()) {
        const q = tokenQuery.toLowerCase();
        return (
          tok.symbol.toLowerCase().includes(q) ||
          tok.name.toLowerCase().includes(q) ||
          tok.mint.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "cash") return b.realizableValueUsd - a.realizableValueUsd;
      if (sortBy === "haircut") return b.haircutPct - a.haircutPct;
      if (sortBy === "depth")
        return b.totalActiveLiquidityUsd - a.totalActiveLiquidityUsd;
      return b.paperValueUsd - a.paperValueUsd;
    });
  }, [walletData, verdictFilter, tokenQuery, sortBy]);

  const selectedTokens = useMemo(() => {
    if (!walletData || selectedMints.length === 0) return [];
    const set = new Set(selectedMints);
    return walletData.tokens.filter((tok) => set.has(tok.mint));
  }, [walletData, selectedMints]);

  const toggleSelectMint = (mint: string) => {
    setSelectedMints((prev) =>
      prev.includes(mint) ? prev.filter((m) => m !== mint) : [...prev, mint]
    );
  };

  const curveYMax = useMemo(() => {
    if (!walletData) return 10000;
    return niceCeil(walletData.totalPaperValueUsd * 1.05);
  }, [walletData]);

  const sortLabels: Record<SortKey, string> = {
    paper: t.sortPaper,
    cash: t.sortCash,
    haircut: t.sortHaircut,
    depth: t.sortDepth,
  };

  const isWelcomeHome = activeTab === "wallet" && !walletLoading && !walletData;

  const quickHomeWallets = useMemo(() => {
    const merged: Array<SavedWalletItem & { starred?: boolean }> = [];
    const seen = new Set<string>();
    for (const w of savedWallets) {
      if (!seen.has(w.address)) {
        seen.add(w.address);
        merged.push({ ...w, starred: true });
      }
    }
    for (const w of recentWallets) {
      if (!seen.has(w.address)) {
        seen.add(w.address);
        merged.push(w);
      }
    }
    for (const w of NOTABLE_WALLETS) {
      if (!seen.has(w.address)) {
        seen.add(w.address);
        merged.push(w);
      }
    }
    return merged.slice(0, 4);
  }, [savedWallets, recentWallets]);

  return (
    <div
      className={`flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] ${
        isWelcomeHome ? "te-hero-glow" : ""
      }`}
    >
      {/* Cohesive 64px Consumer Product Header — Zero Dev Clutter */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--border-primary)] backdrop-blur-md"
        style={{ backgroundColor: "var(--bg-header)" }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Brand + Minimal Nav */}
          <div className="flex items-center gap-6 shrink-0">
            <button
              type="button"
              onClick={handleReturnHome}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <img
                src="/icon.svg"
                alt="TrueExit"
                className="h-7 w-7 rounded-lg"
              />
              <span className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
                TrueExit
              </span>
            </button>

            <nav className="hidden h-16 items-center gap-1 md:flex">
              {(
                [
                  ["wallet", t.navWallet],
                  ["stress", t.navStress],
                  ["pulse", t.navPulse],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition cursor-pointer ${
                    activeTab === tab
                      ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          {/* Center: Global Omni-Search (hidden on Welcome Home so there are never duplicate search bars) */}
          {!isWelcomeHome ? (
            <div
              ref={searchWrapRef}
              className="relative hidden flex-1 max-w-md sm:block"
            >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchInput.trim()) {
                  setActiveTab("wallet");
                  void analyzeWallet(searchInput, cluster);
                }
              }}
              className="flex h-9 items-center rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 transition focus-within:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-[var(--border-primary)]"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onFocus={() => setSearchOpen(true)}
                onClick={() => setSearchOpen(true)}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-transparent px-2.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            {searchOpen && (
              <div className="te-popover absolute left-0 right-0 top-full z-50 mt-2 rounded-2xl p-2 space-y-2">
                {savedWallets.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                      <Star className="h-3 w-3 text-[var(--accent-warn)]" />
                      {t.savedWallets}
                    </div>
                    {savedWallets.map((w) => (
                      <button
                        key={w.address}
                        type="button"
                        onClick={() => {
                          setActiveTab("wallet");
                          void analyzeWallet(w.query, cluster);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WalletAvatar seed={w.address} size={22} />
                          <span className="truncate font-semibold text-[var(--text-primary)]">
                            {w.label}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {shortenAddress(w.address, 4)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {recentWallets.filter(
                  (r) => !savedWallets.some((s) => s.address === r.address)
                ).length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                      <Clock className="h-3 w-3" />
                      {t.recentWallets}
                    </div>
                    {recentWallets
                      .filter(
                        (r) => !savedWallets.some((s) => s.address === r.address)
                      )
                      .slice(0, 3)
                      .map((w) => (
                      <button
                        key={w.address}
                        type="button"
                        onClick={() => {
                          setActiveTab("wallet");
                          void analyzeWallet(w.query, cluster);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WalletAvatar seed={w.address} size={22} />
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {w.label}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {shortenAddress(w.address, 4)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                    <Compass className="h-3 w-3" />
                    {t.notableWallets}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 px-1 pb-0.5">
                    {NOTABLE_WALLETS.map((w) => (
                      <button
                        key={w.query}
                        type="button"
                        onClick={() => {
                          setActiveTab("wallet");
                          setCluster("mainnet-beta");
                          void analyzeWallet(w.query, "mainnet-beta");
                        }}
                        className="flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-canvas)] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <WalletAvatar seed={w.address} size={18} />
                        <span className="truncate">{w.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          ) : (
            <div className="flex-1" />
          )}

          {/* Right: 3 Cohesive Controls Only */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguagePopover locale={locale} onChange={handleLocaleChange} />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleConnectWallet()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--btn-primary-bg)] px-3.5 text-xs font-semibold text-[var(--btn-primary-text)] transition hover:opacity-90 cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {connectedWallet
                  ? shortenAddress(connectedWallet, 4)
                  : t.connectWallet}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex border-t border-[var(--border-primary)] px-4 md:hidden">
          {(
            [
              ["wallet", t.navWallet],
              ["stress", t.navStress],
              ["pulse", t.navPulse],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex-1 border-b-2 py-2.5 text-xs font-semibold transition ${
                activeTab === tab
                  ? "border-[var(--text-primary)] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main
        className={`mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6 ${
          isWelcomeHome ? "justify-center py-10" : "pb-24 pt-7 space-y-6"
        }`}
      >
        {walletStatusMsg && (
          <div className="te-fade-in rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            {walletStatusMsg}
          </div>
        )}

        {activeTab === "wallet" && (
          <div className="space-y-6">
            {/* Mobile Inline Search (only when inside portfolio view) */}
            {!isWelcomeHome && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (searchInput.trim()) void analyzeWallet(searchInput, cluster);
                }}
                className="flex h-10 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 sm:hidden"
              >
                <Search className="h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-transparent px-2.5 text-sm text-[var(--text-primary)] focus:outline-none"
                />
              </form>
            )}

            {walletError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--accent-danger-border)] bg-[var(--accent-danger-bg)] p-4 text-sm text-[var(--accent-danger)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{walletError}</span>
              </div>
            )}

            {/* Balanced 2-Column Editorial Welcome Canvas (Stripe × Phantom × Linear) */}
            {!walletLoading && !walletData && (
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12 te-fade-in">
                {/* Left 7 Columns: Headline + Unified Search Capsule + Deduped Quick Wallets */}
                <div className="space-y-6 lg:col-span-7">
                  {pulseData && (
                    <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-positive)]" />
                      <span>SOL</span>
                      <strong className="text-[var(--text-primary)]">
                        {formatUsd(pulseData.solPriceUsd)}
                      </strong>
                      {pulseData.solChange24hPct !== null && (
                        <span
                          className={
                            pulseData.solChange24hPct >= 0
                              ? "text-[var(--accent-positive)]"
                              : "text-[var(--accent-danger)]"
                          }
                        >
                          {pulseData.solChange24hPct >= 0 ? "+" : ""}
                          {pulseData.solChange24hPct.toFixed(1)}%
                        </span>
                      )}
                    </div>
                  )}

                  <div className="space-y-3">
                    <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] leading-[1.14] sm:text-5xl">
                      <span className="block">{t.welcomeTitle1}</span>
                      <span className="block text-[var(--accent-positive)]">
                        {t.welcomeTitle2}
                      </span>
                    </h1>
                    <p className="max-w-xl text-sm text-[var(--text-secondary)] leading-relaxed sm:text-[15px]">
                      {t.welcomeSub}
                    </p>
                  </div>

                  {/* Single Sleek Integrated Search Capsule */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (heroInput.trim()) {
                        void analyzeWallet(heroInput, cluster);
                      } else {
                        const inputEl = e.currentTarget.querySelector("input");
                        inputEl?.focus();
                      }
                    }}
                    className="te-card flex items-center gap-2 rounded-2xl p-2 focus-within:border-[var(--border-strong)]"
                  >
                    <Search className="ml-3 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    <input
                      ref={heroInputRef}
                      type="text"
                      value={heroInput}
                      onChange={(e) => setHeroInput(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="h-10 w-full bg-transparent px-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-positive)] px-5 text-sm font-semibold text-white transition hover:opacity-90 cursor-pointer"
                    >
                      {t.inspectBtn}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>

                  {/* Single Clean Deduped Quick-Access Row (Watchlist + Recent + Explore) */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[var(--text-muted)]">
                      {t.notableWallets}:
                    </span>
                    {quickHomeWallets.map((w) => (
                      <button
                        key={w.address}
                        type="button"
                        onClick={() => {
                          setCluster("mainnet-beta");
                          void analyzeWallet(w.query, "mainnet-beta");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <WalletAvatar seed={w.address} size={16} />
                        <span>{w.label}</span>
                        {w.starred && (
                          <Star className="h-2.5 w-2.5 fill-current text-[var(--accent-warn)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right 5 Columns: Live Solana Liquidity Reality Card */}
                <div className="lg:col-span-5">
                  <div className="te-card overflow-hidden rounded-2xl">
                    <div className="flex items-center justify-between border-b border-[var(--border-primary)] px-5 py-3.5">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {t.liveSnapshot}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab("pulse")}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {t.viewAllPulse}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="divide-y divide-[var(--border-primary)]">
                      {!pulseData
                        ? Array.from({ length: 4 }).map((_, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between px-5 py-3.5"
                            >
                              <div className="flex items-center gap-3">
                                <div className="te-skeleton h-8 w-8 rounded-full" />
                                <div className="space-y-1.5">
                                  <div className="te-skeleton h-3.5 w-16 rounded" />
                                  <div className="te-skeleton h-2.5 w-24 rounded" />
                                </div>
                              </div>
                              <div className="te-skeleton h-4 w-16 rounded" />
                            </div>
                          ))
                        : pulseData.items
                            .filter(
                              (item) =>
                                !/p[=e3]n[i1]s|f[u*]ck|sh[i1]t|c[u*]nt|cock|porn|nigg/i.test(
                                  `${item.symbol} ${item.name}`
                                )
                            )
                            .slice(0, 4)
                            .map((item) => {
                              const keepPct = Math.max(
                                4,
                                Math.min(100, 100 - item.sell25kHaircutPct)
                              );
                              return (
                                <button
                                  key={item.mint}
                                  type="button"
                                  onClick={() => {
                                    setStressTarget({
                                      mint: item.mint,
                                      sellUsd: 25000,
                                    });
                                    setActiveTab("stress");
                                  }}
                                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-[var(--bg-subtle)]/70 cursor-pointer"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    {item.imageUrl ? (
                                      <img
                                        src={item.imageUrl}
                                        alt={item.symbol}
                                        className="h-8 w-8 shrink-0 rounded-full border border-[var(--border-primary)] object-cover"
                                      />
                                    ) : (
                                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--text-secondary)]">
                                        {item.symbol.slice(0, 3).toUpperCase()}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                          {item.symbol}
                                        </span>
                                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--text-muted)]">
                                          {item.dex}
                                        </span>
                                      </div>
                                      <div className="mt-1 flex items-center gap-2">
                                        <div className="h-1 w-20 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                          <div
                                            className={`h-full rounded-full ${
                                              item.sell25kHaircutPct >= 30
                                                ? "bg-[var(--accent-danger)]"
                                                : item.sell25kHaircutPct >= 12
                                                  ? "bg-[var(--accent-warn)]"
                                                  : "bg-[var(--accent-positive)]"
                                            }`}
                                            style={{ width: `${keepPct}%` }}
                                          />
                                        </div>
                                        <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                                          {t.poolPrefix}{" "}
                                          {formatUsd(item.reserveUsd, true)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="shrink-0 text-right font-mono tabular-nums">
                                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                                      {formatUsd(item.sell25kRealizableUsd, true)}
                                    </div>
                                    <div
                                      className={`text-[11px] font-semibold ${
                                        item.sell25kHaircutPct >= 30
                                          ? "text-[var(--accent-danger)]"
                                          : item.sell25kHaircutPct >= 12
                                            ? "text-[var(--accent-warn)]"
                                            : "text-[var(--accent-positive)]"
                                      }`}
                                    >
                                      -{item.sell25kHaircutPct.toFixed(1)}%
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Smooth Skeleton Shimmer State */}
            {walletLoading && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="te-skeleton h-11 w-11 rounded-full" />
                    <div className="space-y-2">
                      <div className="te-skeleton h-5 w-36 rounded-md" />
                      <div className="te-skeleton h-3 w-48 rounded-md" />
                    </div>
                  </div>
                  <div className="te-skeleton h-9 w-24 rounded-lg" />
                </div>
                <div className="te-card rounded-2xl p-7 space-y-6">
                  <div className="space-y-3">
                    <div className="te-skeleton h-3.5 w-28 rounded" />
                    <div className="te-skeleton h-12 w-56 rounded-lg" />
                    <div className="te-skeleton h-4 w-96 max-w-full rounded" />
                  </div>
                  <div className="te-skeleton h-3 w-full rounded-full" />
                </div>
                <div className="te-card rounded-2xl p-5 space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="te-skeleton h-9 w-9 rounded-full" />
                        <div className="space-y-1.5">
                          <div className="te-skeleton h-3.5 w-20 rounded" />
                          <div className="te-skeleton h-3 w-32 rounded" />
                        </div>
                      </div>
                      <div className="te-skeleton h-4 w-24 rounded" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!walletLoading && walletData && (
              <div className="space-y-6 te-fade-in">
                {/* Wallet Identity Bar (Zerion / Phantom Feel) */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <WalletAvatar seed={walletData.address} size={44} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="truncate text-xl font-bold tracking-tight text-[var(--text-primary)]">
                          {walletData.resolvedDomain ||
                            shortenAddress(walletData.address, 6)}
                        </h1>
                        {walletData.cluster === "devnet" && (
                          <span className="rounded-md border border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--accent-warn)]">
                            {t.devnet}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <button
                          type="button"
                          onClick={() => void handleCopyAddress()}
                          className="inline-flex items-center gap-1 font-mono hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <span>{shortenAddress(walletData.address, 5)}</span>
                          {copiedAddr ? (
                            <Check className="h-3 w-3 text-[var(--accent-positive)]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                        <span>·</span>
                        <span>
                          {walletData.analyzedTokensCount} {t.pricedAssets}
                          {walletData.dustTokensHidden > 0
                            ? ` (${walletData.dustTokensHidden} ${t.dustFiltered})`
                            : ""}
                        </span>
                        {lastUpdatedLabel && (
                          <>
                            <span className="hidden sm:inline">·</span>
                            <span className="hidden sm:inline">
                              {t.updatedAgo} {lastUpdatedLabel}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Clean Tactile Identity Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleWatchWallet}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                        isWatched
                          ? "border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] text-[var(--accent-warn)]"
                          : "border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${isWatched ? "fill-current" : ""}`}
                      />
                      <span>{isWatched ? t.savedWallet : t.saveWallet}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void analyzeWallet(
                          walletData.resolvedDomain || walletData.address,
                          cluster
                        )
                      }
                      aria-label={t.refresh}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>

                    <ReceiptCardActions data={walletData} locale={locale} />
                  </div>
                </div>

                {/* Calm Hero Net Worth Canvas (Mercury × Phantom Minimalism) */}
                <div className="te-card rounded-2xl p-6 sm:p-7 space-y-6">
                  <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-2.5 max-w-2xl">
                      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                        <span>{t.trueExit}</span>
                        <button
                          type="button"
                          onClick={() => setMethodOpen(true)}
                          aria-label={t.methodology}
                          className="inline-flex items-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
                        <span className="font-mono text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl tabular-nums">
                          {formatUsd(walletData.totalRealizableValueUsd)}
                        </span>

                        {walletData.totalHaircutPct >= 0.5 && (
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                              walletData.totalHaircutPct >= 20
                                ? "bg-[var(--accent-danger-bg)] text-[var(--accent-danger)]"
                                : walletData.totalHaircutPct >= 5
                                  ? "bg-[var(--accent-warn-bg)] text-[var(--accent-warn)]"
                                  : "bg-[var(--accent-positive-bg)] text-[var(--accent-positive)]"
                            }`}
                          >
                            -{walletData.totalHaircutPct.toFixed(1)}% (-
                            {formatUsd(walletData.totalHaircutUsd)})
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
                        <span>
                          {t.walletShows}{" "}
                          <span className="font-mono line-through">
                            {formatUsd(walletData.totalPaperValueUsd)}
                          </span>
                        </span>
                        {walletData.totalMultiPoolSavingsUsd >= 1 && (
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-positive)]">
                            <Sparkles className="h-3 w-3" />+
                            {formatUsd(walletData.totalMultiPoolSavingsUsd)}{" "}
                            {t.multiPoolSaved}
                          </span>
                        )}
                      </div>

                      <p className="pt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                        {rootCauseSentence}
                      </p>
                    </div>

                    {/* Right Minimalist Score Module */}
                    <div className="flex shrink-0 items-center gap-4 self-start rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-canvas)] px-4 py-3.5">
                      <div>
                        <div className="text-[11px] font-medium text-[var(--text-muted)]">
                          {t.healthScore}
                        </div>
                        <div className="mt-0.5 font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                          {walletData.overallHealthScore}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            /100
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {walletData.solBalance.toFixed(2)} {t.solLiquid}
                        </div>
                      </div>
                      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke="var(--border-primary)"
                          strokeWidth="4"
                        />
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke={
                            walletData.overallHealthScore >= 75
                              ? "var(--accent-positive)"
                              : walletData.overallHealthScore >= 45
                                ? "var(--accent-warn)"
                                : "var(--accent-danger)"
                          }
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={`${(walletData.overallHealthScore / 100) * 113.1} 113.1`}
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Proportional Liquidity Bar + Clean Curve Disclosure */}
                  {walletData.totalPaperValueUsd > 0 &&
                    (() => {
                      const cashPct = Math.max(
                        0,
                        Math.min(
                          100,
                          (walletData.totalRealizableValueUsd /
                            walletData.totalPaperValueUsd) *
                            100
                        )
                      );
                      const slipPct = Math.max(
                        0,
                        Math.min(
                          100 - cashPct,
                          (walletData.slippageLossUsd /
                            walletData.totalPaperValueUsd) *
                            100
                        )
                      );
                      const trapPct = Math.max(0, 100 - cashPct - slipPct);
                      return (
                        <div className="space-y-3 border-t border-[var(--border-primary)] pt-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[var(--text-secondary)]">
                              {t.whereMoneyGoes}
                            </span>
                            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] tabular-nums">
                              <span className="inline-flex items-center gap-1.5 text-[var(--accent-positive)]">
                                <span className="h-2 w-2 rounded-full bg-[var(--accent-positive)]" />
                                {t.realCash} {cashPct.toFixed(1)}%
                              </span>
                              {slipPct >= 0.1 && (
                                <span className="inline-flex items-center gap-1.5 text-[var(--accent-warn)]">
                                  <span className="h-2 w-2 rounded-full bg-[var(--accent-warn)]" />
                                  {t.slippageFees} {slipPct.toFixed(1)}%
                                </span>
                              )}
                              {trapPct >= 0.1 && (
                                <span className="inline-flex items-center gap-1.5 text-[var(--accent-danger)]">
                                  <span className="h-2 w-2 rounded-full bg-[var(--accent-danger)]" />
                                  {t.liquidityTraps} {trapPct.toFixed(1)}%
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            <div
                              className="h-full bg-[var(--accent-positive)] transition-all duration-500"
                              style={{ width: `${cashPct}%` }}
                            />
                            <div
                              className="h-full bg-[var(--accent-warn)] transition-all duration-500"
                              style={{ width: `${slipPct}%` }}
                            />
                            <div
                              className="h-full bg-[var(--accent-danger)] transition-all duration-500"
                              style={{ width: `${trapPct}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between pt-0.5">
                            <button
                              type="button"
                              onClick={() => setShowCurve((v) => !v)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                                  showCurve ? "rotate-180" : ""
                                }`}
                              />
                              {showCurve ? t.hideCurve : t.showCurve}
                            </button>

                            {pulseData && (
                              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                                SOL {formatUsd(pulseData.solPriceUsd)}
                              </span>
                            )}
                          </div>

                          {showCurve && walletData.portfolioExitCurve.length > 0 && (
                            <div className="te-fade-in pt-3">
                              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                                <span className="text-xs font-semibold text-[var(--text-primary)]">
                                  {t.curveTitle}
                                </span>
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  {t.curveSub}
                                </span>
                              </div>
                              <div className="h-52 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart
                                    data={walletData.portfolioExitCurve}
                                    margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                                  >
                                    <defs>
                                      <linearGradient
                                        id="tePortGrad"
                                        x1="0"
                                        y1="0"
                                        x2="0"
                                        y2="1"
                                      >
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
                                      domain={[0, curveYMax]}
                                      tickCount={5}
                                      tickFormatter={(v) =>
                                        formatUsd(Number(v), true)
                                      }
                                      stroke="var(--chart-axis)"
                                      tickLine={false}
                                      axisLine={false}
                                      fontSize={11}
                                      width={56}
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
                                        name === "paperUsd"
                                          ? t.colPaper
                                          : t.colTrueExit,
                                      ]}
                                      labelFormatter={(l) => `${l}%`}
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
                                      fill="url(#tePortGrad)"
                                      isAnimationActive={false}
                                    />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </div>

                {walletData.rpcNotice && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--accent-warn-border)] bg-[var(--accent-warn-bg)] px-4 py-2.5 text-xs text-[var(--accent-warn)]">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>{walletData.rpcNotice}</span>
                  </div>
                )}

                {/* Holdings Ledger with Sort & Batch Exit Plan Selection */}
                <div className="te-card overflow-hidden rounded-2xl">
                  <div className="flex flex-col gap-3 border-b border-[var(--border-primary)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const counts = { trap: 0, thin: 0, caution: 0, safe: 0 };
                        for (const tok of walletData.tokens) {
                          counts[tok.verdict] += 1;
                        }
                        return (
                          [
                            ["all", `${t.filterAll} (${walletData.tokens.length})`],
                            ["trap", `${t.filterTraps} (${counts.trap})`],
                            ["thin", `${t.filterThin} (${counts.thin})`],
                            ["caution", `${t.filterCaution} (${counts.caution})`],
                            ["safe", `${t.filterSafe} (${counts.safe})`],
                          ] as const
                        );
                      })().map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setVerdictFilter(key)}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                            verdictFilter === key
                              ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Custom Sort Popover */}
                      <div ref={sortMenuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setSortMenuOpen((v) => !v)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <span>{sortLabels[sortBy]}</span>
                          <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
                        </button>
                        {sortMenuOpen && (
                          <div className="te-popover absolute right-0 top-full z-40 mt-1.5 w-44 rounded-xl p-1">
                            {(
                              ["paper", "cash", "haircut", "depth"] as SortKey[]
                            ).map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => {
                                  setSortBy(k);
                                  setSortMenuOpen(false);
                                }}
                                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                                  sortBy === k
                                    ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
                                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                                }`}
                              >
                                <span>{sortLabels[k]}</span>
                                {sortBy === k && (
                                  <Check className="h-3 w-3 text-[var(--accent-positive)]" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <input
                        type="text"
                        value={tokenQuery}
                        onChange={(e) => setTokenQuery(e.target.value)}
                        placeholder={t.filterPlaceholder}
                        className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none sm:w-44"
                      />
                    </div>
                  </div>

                  {/* Table Header */}
                  <div className="hidden items-center gap-3 border-b border-[var(--border-primary)] bg-[var(--bg-subtle)]/50 px-5 py-2.5 text-[11px] font-medium text-[var(--text-muted)] md:flex">
                    <span className="w-4 shrink-0" />
                    <div className="grid flex-1 grid-cols-12 gap-4">
                      <span className="col-span-4">{t.colAsset}</span>
                      <span className="col-span-2 text-right">{t.colPaper}</span>
                      <span className="col-span-2 text-right">
                        {t.colTrueExit}
                      </span>
                      <span className="col-span-2 text-right">
                        {t.colImpact}
                      </span>
                      <span className="col-span-2 text-right">
                        {t.colVerdict}
                      </span>
                    </div>
                  </div>

                  {filteredTokens.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[var(--text-muted)]">
                      {t.noMatch}
                    </div>
                  ) : (
                    <div>
                      {filteredTokens.map((tok) => (
                        <TokenRowCard
                          key={tok.mint}
                          token={tok}
                          locale={locale}
                          selectedForPlan={selectedMints.includes(tok.mint)}
                          onToggleSelect={toggleSelectMint}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "stress" && (
          <TokenStressTester
            locale={locale}
            initialMint={stressTarget.mint}
            initialSellUsd={stressTarget.sellUsd}
          />
        )}

        {activeTab === "pulse" && (
          <TrendingPulseSection
            locale={locale}
            pulse={pulseData}
            loading={pulseLoading}
            error={pulseError}
            onRefresh={() => void loadPulse()}
            onInspectToken={(mint, sellUsd) => {
              setStressTarget({ mint, sellUsd });
              setActiveTab("stress");
            }}
          />
        )}

        {/* Quiet, Tasteful Product Footer — Pinned Cleanly to Bottom on All Monitor Sizes */}
      </main>

      <footer className="mt-auto border-t border-[var(--border-primary)] bg-[var(--bg-canvas)]/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>{t.footerDesc}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setMethodOpen(true)}
              className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t.methodology}
            </button>

            <button
              type="button"
              onClick={() => {
                const next: NetworkCluster =
                  cluster === "mainnet-beta" ? "devnet" : "mainnet-beta";
                setCluster(next);
                if (walletData) {
                  void analyzeWallet(
                    walletData.resolvedDomain || walletData.address,
                    next
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  cluster === "mainnet-beta"
                    ? "bg-[var(--accent-positive)]"
                    : "bg-[var(--accent-warn)]"
                }`}
              />
              {t.networkLabel}:{" "}
              {cluster === "mainnet-beta" ? t.mainnet : t.devnet}
            </button>

            <span>
              {t.dataPowered}{" "}
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--text-primary)] hover:underline"
              >
                CoinGecko API
              </a>{" "}
              &amp;{" "}
              <a
                href="https://www.geckoterminal.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--text-primary)] hover:underline"
              >
                GeckoTerminal
              </a>
            </span>
          </div>
        </div>
      </footer>

      {/* Actionable Floating Batch Exit Plan Bar + Slide-Over Drawer (Portfolio tab only) */}
      {activeTab === "wallet" && (
        <ExitPlanDrawer
          selectedTokens={selectedTokens}
          locale={locale}
          onClear={() => setSelectedMints([])}
          onRemoveToken={(mint) =>
            setSelectedMints((prev) => prev.filter((m) => m !== mint))
          }
        />
      )}

      {/* Transparent Methodology Modal */}
      <MethodologyModal
        open={methodOpen}
        onClose={() => setMethodOpen(false)}
        locale={locale}
      />
    </div>
  );
}
