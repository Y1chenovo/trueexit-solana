"use client";

import { useId, useMemo } from "react";

interface Props {
  seed: string;
  size?: number;
}

const PALETTES: Array<[string, string, string]> = [
  ["#0F7A43", "#34D399", "#D1FAE5"],
  ["#1D4ED8", "#60A5FA", "#DBEAFE"],
  ["#B45309", "#FBBF24", "#FEF3C7"],
  ["#6D28D9", "#A78BFA", "#EDE9FE"],
  ["#0F766E", "#2DD4BF", "#CCFBF1"],
  ["#BE185D", "#F472B6", "#FCE7F3"],
  ["#334155", "#94A3B8", "#E2E8F0"],
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministic minimalist SVG gradient identicon for Solana wallets.
 */
export function WalletAvatar({ seed, size = 40 }: Props) {
  const uid = useId();
  const visual = useMemo(() => {
    const h = hashSeed(seed || "solana");
    const [c1, c2, c3] = PALETTES[h % PALETTES.length];
    const cx1 = 22 + (h % 26);
    const cy1 = 20 + ((h >> 4) % 28);
    const cx2 = 58 + ((h >> 8) % 24);
    const cy2 = 56 + ((h >> 12) % 26);
    const rot = (h >> 3) % 360;
    return { c1, c2, c3, cx1, cy1, cx2, cy2, rot };
  }, [seed]);
  const bgId = `${uid}-bg`;
  const orbId = `${uid}-orb`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="shrink-0 rounded-full ring-1 ring-black/8 dark:ring-white/10"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
          gradientTransform={`rotate(${visual.rot} 0.5 0.5)`}
        >
          <stop offset="0%" stopColor={visual.c1} />
          <stop offset="100%" stopColor={visual.c2} />
        </linearGradient>
        <radialGradient id={orbId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={visual.c3} stopOpacity="0.9" />
          <stop offset="100%" stopColor={visual.c2} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" rx="50" fill={`url(#${bgId})`} />
      <circle cx={visual.cx1} cy={visual.cy1} r="46" fill={`url(#${orbId})`} />
      <circle
        cx={visual.cx2}
        cy={visual.cy2}
        r="34"
        fill="#ffffff"
        fillOpacity="0.16"
      />
    </svg>
  );
}
