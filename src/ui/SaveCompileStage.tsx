// Bespoke Heirloom Plumbob Compiler Animation.
// Visualizes .save DBPF decoding & genealogy weaving as an engraved brass astrolabe
// drawing live lineage branches and illuminating generation medallions as progress advances.

import { Check } from "lucide-react";

interface SaveCompileStageProps {
  step: string;
  percent: number;
  compact?: boolean;
}

const MILESTONES = [
  { id: "archive", label: "Archive", threshold: 10 },
  { id: "decode", label: "Decode", threshold: 35 },
  { id: "sims", label: "Sims", threshold: 60 },
  { id: "lineage", label: "Lineage", threshold: 80 },
] as const;

export function SaveCompileStage({
  step,
  percent,
  compact = false,
}: SaveCompileStageProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  // Progressive branch draw fractions (0..1)
  const founderBranch = Math.max(0, Math.min(1, (clamped - 10) / 25));
  const heirBranch = Math.max(0, Math.min(1, (clamped - 40) / 25));
  const leafBranch = Math.max(0, Math.min(1, (clamped - 68) / 22));

  const founderLit = clamped >= 25;
  const heirLit = clamped >= 55;
  const leafLit = clamped >= 78;

  return (
    <div
      className={`relative select-none ${compact ? "py-2" : "py-2.5"}`}
      role="status"
      aria-live="polite"
      aria-label={`${step} (${clamped}%)`}
    >
      {/* Bespoke Heirloom Chronicle Loom SVG */}
      <div className="relative mx-auto flex items-center justify-center overflow-hidden rounded-xl border border-brass-400/20 bg-velvet-950/70 px-3 py-2">
        {/* Subtle radial glow behind the Plumbob */}
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(circle at 50% 44%, color-mix(in srgb, var(--color-plumbob-400) 20%, transparent), transparent 62%)",
          }}
        />

        <svg
          viewBox="0 0 360 116"
          className={`relative z-10 w-full ${compact ? "max-w-[300px]" : "max-w-[340px]"} h-auto overflow-visible`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="compile-plumbob-l" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--color-plumbob-200)" />
              <stop offset="100%" stopColor="var(--color-plumbob-500)" />
            </linearGradient>
            <linearGradient id="compile-plumbob-r" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--color-plumbob-300)" />
              <stop offset="100%" stopColor="var(--color-plumbob-600)" />
            </linearGradient>
          </defs>

          {/* Subtle archival guide tracks (unlit skeleton) */}
          <g stroke="var(--color-brass-400)" strokeOpacity="0.16" strokeWidth="1.25" fill="none">
            <path d="M 152 50 C 122 50, 114 34, 88 34" />
            <path d="M 208 50 C 238 50, 246 34, 272 34" />
            <path d="M 88 34 C 74 56, 62 72, 46 84" />
            <path d="M 88 34 C 102 58, 112 72, 126 84" />
            <path d="M 272 34 C 258 58, 248 72, 234 84" />
            <path d="M 272 34 C 286 56, 298 72, 314 84" />
            {/* Rebirth arc preview */}
            <path d="M 126 84 C 158 106, 202 106, 234 84" strokeDasharray="3 4" />
          </g>

          {/* Animated lit branches: Generation I (Founders) */}
          <g
            stroke="var(--color-brass-300)"
            strokeWidth="1.75"
            strokeLinecap="round"
            fill="none"
          >
            <path
              d="M 152 50 C 122 50, 114 34, 88 34"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - founderBranch * 100}
              style={{ transition: "stroke-dashoffset 260ms ease-out" }}
            />
            <path
              d="M 208 50 C 238 50, 246 34, 272 34"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - founderBranch * 100}
              style={{ transition: "stroke-dashoffset 260ms ease-out" }}
            />
          </g>

          {/* Animated lit branches: Generation II (Heirs) */}
          <g
            stroke="var(--color-plumbob-400)"
            strokeOpacity="0.85"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          >
            <path
              d="M 88 34 C 74 56, 62 72, 46 84"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - heirBranch * 100}
              style={{ transition: "stroke-dashoffset 260ms ease-out" }}
            />
            <path
              d="M 88 34 C 102 58, 112 72, 126 84"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - heirBranch * 100}
              style={{ transition: "stroke-dashoffset 260ms ease-out" }}
            />
            <path
              d="M 272 34 C 258 58, 248 72, 234 84"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - heirBranch * 100}
              style={{ transition: "stroke-dashoffset 260ms ease-out" }}
            />
            <path
              d="M 272 34 C 286 56, 298 72, 314 84"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - heirBranch * 100}
              style={{ transition: "stroke-dashoffset 260ms ease-out" }}
            />
          </g>

          {/* Animated rebirth / lineage arc across bottom */}
          <path
            d="M 126 84 C 158 106, 202 106, 234 84"
            fill="none"
            stroke="var(--color-plumbob-300)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="4 4"
            opacity={leafBranch > 0.05 ? 0.9 : 0}
            className={leafLit ? "animate-edge-flow" : ""}
            style={{ transition: "opacity 300ms ease" }}
          />

          {/* Generation I Medallions */}
          {[
            { cx: 88, cy: 34, lit: founderLit },
            { cx: 272, cy: 34, lit: founderLit },
          ].map((node, idx) => (
            <g
              key={`gen1-${idx}`}
              className={node.lit ? "animate-node-bloom" : ""}
              style={{ transformOrigin: `${node.cx}px ${node.cy}px` }}
            >
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.lit ? 9 : 6.5}
                fill="var(--color-velvet-900)"
                stroke={node.lit ? "var(--color-brass-300)" : "var(--color-brass-400)"}
                strokeOpacity={node.lit ? 0.95 : 0.25}
                strokeWidth="1.5"
                style={{ transition: "all 260ms ease" }}
              />
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.lit ? 3.4 : 2}
                fill={node.lit ? "var(--color-plumbob-300)" : "var(--color-brass-400)"}
                opacity={node.lit ? 1 : 0.3}
              />
            </g>
          ))}

          {/* Generation II Medallions */}
          {[
            { cx: 46, cy: 84, lit: heirLit },
            { cx: 126, cy: 84, lit: heirLit },
            { cx: 234, cy: 84, lit: leafLit },
            { cx: 314, cy: 84, lit: leafLit },
          ].map((node, idx) => (
            <g
              key={`gen2-${idx}`}
              className={node.lit ? "animate-node-bloom" : ""}
              style={{ transformOrigin: `${node.cx}px ${node.cy}px` }}
            >
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.lit ? 7.5 : 5.5}
                fill="var(--color-velvet-900)"
                stroke={node.lit ? "var(--color-plumbob-300)" : "var(--color-brass-400)"}
                strokeOpacity={node.lit ? 0.9 : 0.22}
                strokeWidth="1.4"
                style={{ transition: "all 260ms ease" }}
              />
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.lit ? 2.8 : 1.6}
                fill={node.lit ? "var(--color-brass-200)" : "var(--color-brass-400)"}
                opacity={node.lit ? 0.95 : 0.25}
              />
            </g>
          ))}

          {/* Central Brass Astrolabe Rings */}
          <g transform="translate(180 50)">
            {/* Outer slowly rotating engraved brass ring */}
            <g className="animate-compass-spin">
              <circle
                cx="0"
                cy="0"
                r="31"
                fill="none"
                stroke="var(--color-brass-400)"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="10 5 2 5"
              />
              {/* 4 cardinal brass ticks */}
              <line x1="0" y1="-35" x2="0" y2="-28" stroke="var(--color-brass-300)" strokeWidth="1.4" />
              <line x1="0" y1="28" x2="0" y2="35" stroke="var(--color-brass-300)" strokeWidth="1.4" />
              <line x1="-35" y1="0" x2="-28" y2="0" stroke="var(--color-brass-300)" strokeWidth="1.4" />
              <line x1="28" y1="0" x2="35" y2="0" stroke="var(--color-brass-300)" strokeWidth="1.4" />
            </g>

            {/* Inner counter-rotating emerald orbital ring */}
            <g className="animate-compass-spin-reverse">
              <circle
                cx="0"
                cy="0"
                r="23"
                fill="var(--color-velvet-950)"
                fillOpacity="0.72"
                stroke="var(--color-plumbob-400)"
                strokeOpacity="0.55"
                strokeWidth="1.15"
                strokeDasharray="4 4"
              />
            </g>

            {/* Hovering Faceted Plumbob Crystal */}
            <g className="animate-plumbob-float">
              <polygon
                points="0,-16 -10,0 0,16"
                fill="url(#compile-plumbob-l)"
              />
              <polygon
                points="0,-16 10,0 0,16"
                fill="url(#compile-plumbob-r)"
              />
              <polygon
                points="0,-16 -4,0 0,16 4,0"
                fill="var(--color-plumbob-200)"
                fillOpacity="0.35"
              />
              <polygon
                points="0,-16 10,0 0,16 -10,0"
                fill="none"
                stroke="var(--color-plumbob-200)"
                strokeOpacity="0.75"
                strokeWidth="0.9"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Live step caption + percentage */}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-medium text-plumbob-200">
          {step || "Unsealing chronicle..."}
        </span>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-brass-200">
          {clamped}%
        </span>
      </div>

      {/* Shimmering hairline progress ribbon */}
      <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-velvet-800/90">
        <div
          className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-brass-400 via-plumbob-400 to-plumbob-300 transition-all duration-200 ease-out"
          style={{ width: `${Math.max(8, clamped)}%` }}
        >
          <div className="animate-shimmer-sweep absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </div>
      </div>

      {/* 4-stage archival milestone pills */}
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {MILESTONES.map((m, idx) => {
          const nextThreshold = MILESTONES[idx + 1]?.threshold ?? 100;
          const done = clamped >= nextThreshold || clamped >= 100;
          const active = !done && clamped >= m.threshold;

          return (
            <div
              key={m.id}
              className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-medium transition-colors ${
                done
                  ? "border-plumbob-400/35 bg-plumbob-500/12 text-plumbob-200"
                  : active
                    ? "border-brass-400/45 bg-velvet-850 text-brass-200"
                    : "border-brass-400/12 bg-velvet-950/40 text-parchment-500"
              }`}
            >
              {done ? (
                <Check className="h-2.5 w-2.5 shrink-0 text-plumbob-300" />
              ) : (
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    active ? "animate-pulse bg-plumbob-400" : "bg-parchment-500/40"
                  }`}
                />
              )}
              <span className="truncate">{m.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
