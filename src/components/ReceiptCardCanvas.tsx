"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  Download,
  Image as ImageIcon,
  Link2,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { formatUsd, shortenAddress } from "@/lib/format";
import { DICT, type Locale } from "@/lib/i18n";
import type { WalletRealityResponse } from "@/lib/types";

interface Props {
  data: WalletRealityResponse;
  locale: Locale;
}

const RECEIPT_COPY: Record<
  Locale,
  {
    subtitle: string;
    realizable: string;
    paper: string;
    exitGap: string;
    score: string;
    topHoldings: string;
    cardPaper: string;
    cardCash: string;
    footer: string;
  }
> = {
  en: {
    subtitle: "Solana Liquidity Receipt",
    realizable: "REALIZABLE CASH-OUT VALUE",
    paper: "PAPER VALUE",
    exitGap: "EXIT GAP",
    score: "SCORE",
    topHoldings: "TOP HOLDINGS",
    cardPaper: "Paper",
    cardCash: "Cash",
    footer:
      "Data provided by CoinGecko API & GeckoTerminal  ·  Solana Liquidity Analytics",
  },
  zh: {
    subtitle: "Solana 流动性变现凭证",
    realizable: "真实可卖出净值",
    paper: "账面估值",
    exitGap: "流动性缺口",
    score: "流动性评分",
    topHoldings: "核心持仓",
    cardPaper: "账面",
    cardCash: "可卖出",
    footer: "行情与池子数据：CoinGecko API & GeckoTerminal  ·  Solana 流动性分析",
  },
  ja: {
    subtitle: "Solana 流動性レシート",
    realizable: "実際の換金可能額",
    paper: "帳簿評価額",
    exitGap: "流動性ギャップ",
    score: "スコア",
    topHoldings: "主要保有資産",
    cardPaper: "帳簿",
    cardCash: "換金",
    footer: "データ提供: CoinGecko API & GeckoTerminal  ·  Solana 流動性分析",
  },
  ko: {
    subtitle: "Solana 유동성 영수증",
    realizable: "실제 현금화 가능액",
    paper: "장부 가치",
    exitGap: "유동성 격차",
    score: "점수",
    topHoldings: "주요 보유 자산",
    cardPaper: "장부",
    cardCash: "현금화",
    footer: "데이터 제공: CoinGecko API & GeckoTerminal  ·  Solana 유동성 분석",
  },
  es: {
    subtitle: "Recibo de Liquidez Solana",
    realizable: "VALOR REALIZABLE",
    paper: "VALOR EN PAPEL",
    exitGap: "BRECHA DE SALIDA",
    score: "PUNTAJE",
    topHoldings: "PRINCIPALES ACTIVOS",
    cardPaper: "Papel",
    cardCash: "Efectivo",
    footer:
      "Datos de CoinGecko API & GeckoTerminal  ·  Analítica de Liquidez Solana",
  },
};

function drawReceiptOnCanvas(
  canvas: HTMLCanvasElement,
  data: WalletRealityResponse,
  locale: Locale
) {
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = RECEIPT_COPY[locale] || RECEIPT_COPY.en;

  ctx.fillStyle = "#111317";
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "#0F7A43";
  ctx.fillRect(0, 0, 1200, 5);

  ctx.fillStyle = "#F3F4F6";
  ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("TrueExit", 64, 82);

  ctx.fillStyle = "#9CA3AF";
  ctx.font = "500 17px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(c.subtitle, 206, 81, 500);

  ctx.fillStyle = "#E5E7EB";
  ctx.font = "600 18px 'JetBrains Mono', monospace";
  ctx.textAlign = "right";
  ctx.fillText(
    data.resolvedDomain
      ? `${data.resolvedDomain} · ${shortenAddress(data.address, 4)}`
      : shortenAddress(data.address, 6),
    1136,
    81,
    420
  );
  ctx.textAlign = "left";

  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(64, 108);
  ctx.lineTo(1136, 108);
  ctx.stroke();

  ctx.fillStyle = "#34D399";
  ctx.font = "600 15px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(c.realizable, 64, 162, 540);
  ctx.fillStyle = "#F9FAFB";
  ctx.font = "800 60px 'JetBrains Mono', monospace";
  ctx.fillText(formatUsd(data.totalRealizableValueUsd), 64, 230, 540);

  ctx.fillStyle = "#9CA3AF";
  ctx.font = "600 15px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(c.paper, 640, 162, 496);
  ctx.fillStyle = "#9CA3AF";
  ctx.font = "700 46px 'JetBrains Mono', monospace";
  ctx.fillText(formatUsd(data.totalPaperValueUsd), 640, 226, 496);

  const accent =
    data.totalHaircutPct >= 25
      ? "#FB7185"
      : data.totalHaircutPct >= 8
        ? "#F5B041"
        : "#34D399";
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  ctx.fillRect(64, 272, 1072, 72);
  ctx.fillStyle = accent;
  ctx.fillRect(64, 272, 5, 72);

  ctx.fillStyle = accent;
  ctx.font = "700 25px 'JetBrains Mono', monospace";
  ctx.fillText(
    `${c.exitGap}  -${data.totalHaircutPct.toFixed(1)}%  (-${formatUsd(data.totalHaircutUsd)})`,
    92,
    316,
    720
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#F3F4F6";
  ctx.font = "700 23px 'JetBrains Mono', monospace";
  ctx.fillText(`${c.score} ${data.overallHealthScore}/100`, 1112, 316, 280);
  ctx.textAlign = "left";

  ctx.fillStyle = "#9CA3AF";
  ctx.font = "600 13px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(c.topHoldings, 64, 392);

  data.tokens.slice(0, 3).forEach((tok, idx) => {
    const x = 64 + idx * 364;
    ctx.fillStyle = "#191C22";
    ctx.fillRect(x, 410, 344, 118);

    ctx.fillStyle = "#F9FAFB";
    ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(tok.symbol.slice(0, 12), x + 20, 445, 200);

    ctx.fillStyle =
      tok.haircutPct >= 25
        ? "#FB7185"
        : tok.haircutPct >= 8
          ? "#F5B041"
          : "#34D399";
    ctx.font = "700 15px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`-${tok.haircutPct.toFixed(1)}%`, x + 324, 445);
    ctx.textAlign = "left";

    ctx.fillStyle = "#9CA3AF";
    ctx.font = "500 14px 'JetBrains Mono', monospace";
    ctx.fillText(`${c.cardPaper} ${formatUsd(tok.paperValueUsd)}`, x + 20, 480, 304);

    ctx.fillStyle = "#F9FAFB";
    ctx.font = "700 17px 'JetBrains Mono', monospace";
    ctx.fillText(`${c.cardCash} ${formatUsd(tok.realizableValueUsd)}`, x + 20, 508, 304);
  });

  ctx.fillStyle = "#6B7280";
  ctx.font = "500 14px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(c.footer, 64, 582, 1072);
}

/**
 * Unified Share popover menu (Receipt Card PNG, Share Link, Solana Blink)
 * with viewport-centered React portal modal (never clipped by ancestor transforms).
 */
export function ReceiptCardActions({ data, locale }: Props) {
  const t = DICT[locale];
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [blinkCopied, setBlinkCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setModalOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (modalOpen && previewCanvasRef.current) {
      drawReceiptOnCanvas(previewCanvasRef.current, data, locale);
    }
  }, [modalOpen, data, locale]);

  const handleDownloadPng = () => {
    const canvas = document.createElement("canvas");
    drawReceiptOnCanvas(canvas, data, locale);
    const link = document.createElement("a");
    link.download = `trueexit-${data.resolvedDomain || shortenAddress(data.address, 4)}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyShare = async () => {
    const label = data.resolvedDomain || shortenAddress(data.address, 4);
    const real = formatUsd(data.totalRealizableValueUsd);
    const paper = formatUsd(data.totalPaperValueUsd);
    const gap = `-${data.totalHaircutPct.toFixed(1)}%`;
    const score = `${data.overallHealthScore}/100`;
    const text =
      locale === "zh"
        ? `用 TrueExit 查了一下 ${label} 的真实变现净值：\n\n真实可卖出：${real}\n账面估值：${paper}\n流动性缺口：${gap}（评分 ${score}）\n\nData by @coingecko & @GeckoTerminal`
        : locale === "ja"
          ? `TrueExit で ${label} の実際の換金可能額を確認しました：\n\n換金可能額：${real}\n帳簿評価額：${paper}\n流動性ギャップ：${gap}（スコア ${score}）\n\nData by @coingecko & @GeckoTerminal`
          : locale === "ko"
            ? `TrueExit에서 ${label}의 실제 현금화 가치를 확인했습니다:\n\n실제 현금화: ${real}\n장부 가치: ${paper}\n유동성 격차: ${gap} (점수 ${score})\n\nData by @coingecko & @GeckoTerminal`
            : locale === "es"
              ? `Revisé el valor realizable en Solana de ${label} con TrueExit:\n\nRealizable: ${real}\nEn papel: ${paper}\nBrecha: ${gap} (Puntaje ${score})\n\nData by @coingecko & @GeckoTerminal`
              : `Checked realizable Solana exit value for ${label} on TrueExit:\n\nRealizable: ${real}\nPaper Value: ${paper}\nExit Gap: ${gap} (Score ${score})\n\nData by @coingecko & @GeckoTerminal`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  const scheduleMenuClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setLinkCopied(false);
      setBlinkCopied(false);
      setMenuOpen(false);
    }, 1100);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = `${window.location.origin}/?wallet=${encodeURIComponent(
      data.resolvedDomain || data.address
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      scheduleMenuClose();
    } catch {
      // ignore
    }
  };

  const handleCopyBlink = async () => {
    const blinkUrl = `https://dial.to/?action=solana-action:${encodeURIComponent(
      `${window.location.origin}/api/actions/trueexit?address=${data.resolvedDomain || data.address}`
    )}`;
    try {
      await navigator.clipboard.writeText(blinkUrl);
      setBlinkCopied(true);
      scheduleMenuClose();
    } catch {
      // ignore
    }
  };

  const modalNode =
    modalOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setModalOpen(false)}
          >
            <div
              className="te-card te-fade-in max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {t.receiptTitle}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t.receiptSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-[var(--border-primary)] bg-[#111317]">
                <canvas
                  ref={previewCanvasRef}
                  className="block h-auto w-full"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--accent-positive)]" />
                      {t.copiedX}
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      {t.copyX}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary-bg)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)] hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.downloadPng}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div ref={menuRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => {
            if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
            setMenuOpen((v) => !v);
          }}
          aria-expanded={menuOpen}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <Share2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <span>{t.shareBtn}</span>
          <ChevronDown
            className={`h-3 w-3 text-[var(--text-muted)] transition-transform duration-150 ${
              menuOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="te-popover absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl p-1.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setModalOpen(true);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>{t.shareReceipt}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopyShareLink()}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {linkCopied ? (
                <Check className="h-3.5 w-3.5 text-[var(--accent-positive)]" />
              ) : (
                <Link2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              )}
              <span>{linkCopied ? t.linkCopied : t.copyLink}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopyBlink()}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {blinkCopied ? (
                <Check className="h-3.5 w-3.5 text-[var(--accent-positive)]" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              )}
              <span>{blinkCopied ? t.blinkCopied : t.copyBlink}</span>
            </button>
          </div>
        )}
      </div>

      {modalNode}
    </>
  );
}
