// Bespoke multi-faceted SVG Plumbob crystal emblem.
// Replaces generic icon placeholders with a signature brand mark.

import { useId } from "react";

interface PlumbobMarkProps {
  size?: "sm" | "md" | "lg";
  animated?: boolean;
  className?: string;
}

const DIMENSIONS: Record<NonNullable<PlumbobMarkProps["size"]>, { w: number; h: number }> = {
  sm: { w: 18, h: 24 },
  md: { w: 26, h: 36 },
  lg: { w: 42, h: 58 },
};

export function PlumbobMark({
  size = "md",
  animated = false,
  className = "",
}: PlumbobMarkProps) {
  const uid = useId();
  const { w, h } = DIMENSIONS[size];

  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 40 56"
      fill="none"
      aria-hidden="true"
      className={`${animated ? "animate-plumbob-float" : ""} ${className}`}
    >
      <defs>
        <linearGradient id={`${uid}-tl`} x1="20" y1="2" x2="8" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--color-plumbob-200)" }} />
          <stop offset="100%" style={{ stopColor: "var(--color-plumbob-400)" }} />
        </linearGradient>
        <linearGradient id={`${uid}-tc`} x1="20" y1="2" x2="20" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--color-plumbob-300)" }} />
          <stop offset="100%" style={{ stopColor: "var(--color-plumbob-500)" }} />
        </linearGradient>
        <linearGradient id={`${uid}-tr`} x1="20" y1="2" x2="34" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--color-plumbob-400)" }} />
          <stop offset="100%" style={{ stopColor: "var(--color-plumbob-600)" }} />
        </linearGradient>
        <linearGradient id={`${uid}-bl`} x1="8" y1="28" x2="20" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--color-plumbob-500)" }} />
          <stop offset="100%" style={{ stopColor: "color-mix(in srgb, var(--color-plumbob-600) 75%, black)" }} />
        </linearGradient>
        <linearGradient id={`${uid}-bc`} x1="20" y1="28" x2="20" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--color-plumbob-600)" }} />
          <stop offset="100%" style={{ stopColor: "color-mix(in srgb, var(--color-plumbob-600) 65%, black)" }} />
        </linearGradient>
        <linearGradient id={`${uid}-br`} x1="34" y1="28" x2="20" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "color-mix(in srgb, var(--color-plumbob-600) 80%, black)" }} />
          <stop offset="100%" style={{ stopColor: "color-mix(in srgb, var(--color-plumbob-600) 55%, black)" }} />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="20" y1="2" x2="20" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--color-brass-200)", stopOpacity: 0.85 }} />
          <stop offset="50%" style={{ stopColor: "var(--color-brass-400)", stopOpacity: 0.5 }} />
          <stop offset="100%" style={{ stopColor: "var(--color-plumbob-400)", stopOpacity: 0.45 }} />
        </linearGradient>
      </defs>

      {/* Top 3 crystal facets */}
      <polygon points="20,2 6,28 15,28" fill={`url(#${uid}-tl)`} />
      <polygon points="20,2 15,28 25,28" fill={`url(#${uid}-tc)`} />
      <polygon points="20,2 25,28 34,28" fill={`url(#${uid}-tr)`} />

      {/* Bottom 3 crystal facets */}
      <polygon points="6,28 15,28 20,54" fill={`url(#${uid}-bl)`} />
      <polygon points="15,28 25,28 20,54" fill={`url(#${uid}-bc)`} />
      <polygon points="25,28 34,28 20,54" fill={`url(#${uid}-br)`} />

      {/* Crisp center specular highlight */}
      <line x1="6.5" y1="28" x2="33.5" y2="28" style={{ stroke: "var(--color-brass-200)" }} strokeOpacity="0.32" strokeWidth="0.75" />
      <line x1="20" y1="2.5" x2="15" y2="28" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="0.7" />

      {/* Antique brass outer facet bezel */}
      <polygon
        points="20,2 34,28 20,54 6,28"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
