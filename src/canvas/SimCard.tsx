// Mounted Album SimCard rendered on the interactive lineage canvas.

import { ChevronDown, ChevronRight, Focus, RefreshCw } from "lucide-react";
import { CARD_HEIGHT, CARD_WIDTH, type LayoutNode } from "@/canvas/layout";
import {
  formatAgeLabel,
  LINEAGE_BADGE_META,
  OCCULT_STYLE,
  SIM_STATUS_META,
} from "@/model/helpers";

interface SimCardProps {
  node: LayoutNode;
  portraitUrl: string | null;
  selected: boolean;
  hasChildren: boolean;
  onSelect: (simId: string) => void;
  onDoubleClick?: (simId: string) => void;
  onToggleCollapse: (simId: string) => void;
  onFocus: (simId: string) => void;
}

export function SimCard({
  node,
  portraitUrl,
  selected,
  hasChildren,
  onSelect,
  onDoubleClick,
  onToggleCollapse,
  onFocus,
}: SimCardProps) {
  const { sim } = node;
  const statusMeta = SIM_STATUS_META[sim.status];
  const occultMeta = sim.occult ? OCCULT_STYLE[sim.occult] : undefined;
  const isArchived = sim.status === "deceased_archived" || sim.status === "purged_from_save";
  const isHeirOrFounder = sim.lineageBadges.includes("legacy_heir");
  const initials = `${sim.firstName.slice(0, 1)}${sim.lastName.slice(0, 1)}`.toUpperCase() || "?";

  const callingLine = sim.career?.careerName
    ? `${sim.career.careerName}${sim.career.currentLevel || sim.career.careerLevel ? ` · Lv ${sim.career.currentLevel || sim.career.careerLevel}` : ""}`
    : sim.aspiration?.name
      ? sim.aspiration.name
      : sim.traits.length > 0
        ? sim.traits
            .slice(0, 2)
            .map((t) => t.name)
            .join(" · ")
        : null;

  const topSkill =
    sim.skills.length > 0
      ? sim.skills.reduce((best, s) => (s.level > best.level ? s : best), sim.skills[0]!)
      : null;

  const borderClass = selected
    ? "border-plumbob-400 border-l-[3px] border-l-plumbob-400 ring-1 ring-plumbob-400/35 shadow-lg shadow-plumbob-500/15"
    : node.isFocused
      ? "border-brass-300 border-l-[3px] border-l-brass-300 ring-1 ring-brass-400/25"
      : isHeirOrFounder
        ? "border-brass-400/50 border-l-[3px] border-l-brass-300 hover:border-brass-300"
        : occultMeta
          ? `border-brass-400/24 border-l-[3px] ${occultMeta.ring} hover:border-brass-300/55`
          : "border-brass-400/22 border-l-[3px] border-l-brass-400/45 hover:border-brass-400/50";

  const stamps: React.ReactNode[] = [];
  if (occultMeta) {
    stamps.push(
      <span key="occult" className="shrink-0 font-semibold text-parchment-200">
        {occultMeta.label}
      </span>,
    );
  }
  if (sim.status === "purged_from_save") {
    stamps.push(
      <span key="archived" className="shrink-0 text-brass-200">
        Archived
      </span>,
    );
  }
  if (sim.branchSource === "mccc_autonomous") {
    stamps.push(
      <span key="mccc" className="shrink-0 text-sky-300">
        MCCC
      </span>,
    );
  }
  if (sim.rebirthPrevSimId || sim.rebirthNextSimId) {
    stamps.push(
      <span
        key="rebirth"
        title="Life & Death Rebirth link"
        className="inline-flex shrink-0 items-center gap-0.5 text-brass-300"
      >
        <RefreshCw className="h-2.5 w-2.5" />
        Rebirth
      </span>,
    );
  }
  if (topSkill && stamps.length < 2) {
    stamps.push(
      <span
        key="skill"
        title={`Top skill: ${topSkill.name} Lv ${topSkill.level}`}
        className="truncate text-plumbob-300"
      >
        ★ {topSkill.name} {topSkill.level}
      </span>,
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${sim.name}, ${formatAgeLabel(sim.age)}`}
      data-sim-card="true"
      style={{
        left: node.x,
        top: node.y,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(sim.simId);
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onSelect(sim.simId);
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick?.(sim.simId);
      }}
      className={`heirloom-surface group absolute cursor-pointer select-none rounded-[4px] border px-2.5 py-2 text-left transition-all duration-150 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-plumbob-400 ${borderClass} ${
        isArchived ? "opacity-80" : ""
      }`}
    >
      {/* Top row: 48x48 Mounted Portrait + Editorial Name, Life Stage & Calling */}
      <div className="flex items-start gap-2.5">
        <div
          className={`portrait-mount relative flex h-12 w-12 shrink-0 items-center justify-center text-xs font-bold tracking-wide ${
            isHeirOrFounder
              ? "border-brass-300/75 bg-velvet-850 text-brass-200"
              : occultMeta
                ? `${occultMeta.badge}`
                : "text-parchment-200"
          }`}
        >
          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt={sim.name}
              draggable={false}
              className={`h-full w-full rounded-[2px] object-cover ${
                isArchived ? "grayscale-[40%] sepia-[15%]" : ""
              }`}
            />
          ) : (
            <span className="font-display text-sm">{initials}</span>
          )}
          <span
            title={statusMeta.label}
            className={`absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-[2px] border border-velvet-950 ${statusMeta.dotClass}`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p
              className="font-display truncate text-[13.5px] leading-tight font-semibold tracking-tight text-parchment-50"
              title={sim.name}
            >
              {sim.name}
            </p>
            <button
              type="button"
              title={node.isFocused ? "Exit focus" : "Focus this lineage"}
              onClick={(e) => {
                e.stopPropagation();
                onFocus(node.isFocused ? "" : sim.simId);
              }}
              className={`rounded-[2px] p-0.5 transition ${
                node.isFocused
                  ? "text-brass-300"
                  : selected
                    ? "text-parchment-300 opacity-100 hover:bg-velvet-800 hover:text-parchment-100"
                    : "text-parchment-500 opacity-0 hover:bg-velvet-800 hover:text-parchment-100 group-hover:opacity-100 focus-visible:opacity-100"
              }`}
            >
              <Focus className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-0.5 truncate text-[10.5px] leading-tight text-parchment-400">
            {formatAgeLabel(sim.age)}
            {sim.worldName ? ` · ${sim.worldName}` : ""}
          </p>
          {callingLine && (
            <p
              title={callingLine}
              className="mt-1 truncate text-[10.5px] leading-tight text-brass-300/90 italic"
            >
              {callingLine}
            </p>
          )}
        </div>
      </div>

      {/* Bottom typographic metadata rule (no competing pill borders) */}
      <div className="mt-2 flex h-4 items-center justify-between gap-2 overflow-hidden border-t border-brass-400/14 pt-1 font-mono text-[9.5px] tracking-wider uppercase">
        <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
          {stamps.length > 0 ? (
            stamps.map((stamp, idx) => (
              <span key={idx} className="inline-flex min-w-0 items-center gap-1.5">
                {idx > 0 && <span className="text-parchment-500">·</span>}
                {stamp}
              </span>
            ))
          ) : (
            <span className="text-parchment-500">{statusMeta.label}</span>
          )}
        </div>

        {sim.lineageBadges.length > 0 && (
          <div className="flex shrink-0 items-center gap-0.5">
            {sim.lineageBadges.slice(0, 3).map((b) => {
              const meta = LINEAGE_BADGE_META[b];
              return (
                <span key={b} title={meta.label} className="text-[10px] leading-none">
                  {meta.emoji}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapse / Expand descendants tab */}
      {(hasChildren || node.hiddenDescendantCount > 0) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(sim.simId);
          }}
          title={node.isCollapsed ? "Expand descendants" : "Collapse descendants"}
          className={`absolute -bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-[3px] border px-2 py-0.5 font-mono text-[9.5px] font-semibold shadow-sm transition ${
            node.isCollapsed
              ? "border-plumbob-400/60 bg-velvet-900 text-plumbob-300 hover:bg-velvet-800"
              : selected
                ? "border-brass-400/45 bg-velvet-900 text-parchment-300 opacity-100 hover:border-brass-300/65 hover:text-parchment-100"
                : "border-brass-400/30 bg-velvet-900 text-parchment-400 opacity-0 hover:border-brass-300/60 hover:text-parchment-100 group-hover:opacity-100 focus-visible:opacity-100"
          }`}
        >
          {node.isCollapsed ? (
            <>
              <ChevronRight className="h-3 w-3" />+{node.hiddenDescendantCount}
            </>
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
}
