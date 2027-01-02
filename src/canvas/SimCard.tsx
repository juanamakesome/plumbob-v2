// Individual Heirloom SimCard rendered on the interactive lineage canvas.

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
    ? "border-plumbob-400 ring-2 ring-plumbob-400/35 shadow-xl shadow-plumbob-500/20"
    : node.isFocused
      ? "border-brass-300 ring-2 ring-brass-400/30 shadow-lg shadow-brass-500/15"
      : isHeirOrFounder
        ? "border-brass-400/55 hover:border-brass-300"
        : occultMeta
          ? `${occultMeta.ring} hover:border-parchment-300/60`
          : "border-brass-400/18 hover:border-brass-400/45";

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
      className={`heirloom-surface group absolute cursor-pointer select-none rounded-xl border p-2 text-left transition-all duration-150 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-plumbob-400 ${borderClass} ${
        isArchived ? "opacity-78" : ""
      }`}
    >
      {/* Top row: Framed Portrait + Editorial Name, Life Stage & Calling */}
      <div className="flex items-start gap-2.5">
        <div
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-xs font-bold tracking-wide shadow-inner ${
            isHeirOrFounder
              ? "border-brass-400/70 bg-velvet-800 text-brass-200 ring-1 ring-brass-400/25"
              : occultMeta
                ? `${occultMeta.badge} ${occultMeta.ring}`
                : "border-brass-400/25 bg-velvet-850 text-parchment-200"
          }`}
        >
          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt={sim.name}
              draggable={false}
              className={`h-full w-full rounded-[7px] object-cover ${
                isArchived ? "grayscale-[40%] sepia-[15%]" : ""
              }`}
            />
          ) : (
            <span className="font-display text-xs">{initials}</span>
          )}
          <span
            title={statusMeta.label}
            className={`absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-full border border-velvet-950 ${statusMeta.dotClass}`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p
              className="font-display truncate text-[13px] leading-tight font-semibold tracking-tight text-parchment-50"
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
              className={`rounded p-0.5 transition ${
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
              className="mt-0.5 truncate text-[10px] leading-tight font-medium text-brass-300/85"
            >
              {callingLine}
            </p>
          )}
        </div>
      </div>

      {/* Bottom row: Occult / Status / Badges / Top Skill */}
      <div className="mt-1.5 flex h-5 items-center gap-1 overflow-hidden">
        {occultMeta && (
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] leading-none font-medium ${occultMeta.badge}`}>
            {occultMeta.label}
          </span>
        )}
        {sim.status === "purged_from_save" && (
          <span className="shrink-0 rounded border border-brass-400/45 bg-brass-500/15 px-1.5 py-0.5 text-[10px] leading-none font-medium text-brass-200">
            Archived
          </span>
        )}
        {sim.branchSource === "mccc_autonomous" && (
          <span className="shrink-0 rounded border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] leading-none font-medium text-sky-200">
            MCCC
          </span>
        )}
        {(sim.rebirthPrevSimId || sim.rebirthNextSimId) && (
          <span
            title="Life & Death Rebirth link"
            className="inline-flex shrink-0 items-center gap-0.5 rounded border border-brass-300/45 bg-brass-500/15 px-1.5 py-0.5 text-[10px] leading-none font-medium text-brass-200"
          >
            <RefreshCw className="h-2.5 w-2.5" />
            Rebirth
          </span>
        )}
        {sim.lineageBadges.slice(0, 3).map((b) => {
          const meta = LINEAGE_BADGE_META[b];
          return (
            <span
              key={b}
              title={meta.label}
              className={`shrink-0 rounded border px-1 py-0.5 text-[10px] leading-none ${meta.className}`}
            >
              {meta.emoji}
            </span>
          );
        })}
        {topSkill && sim.lineageBadges.length < 2 && (
          <span
            title={`Top skill: ${topSkill.name} Lv ${topSkill.level}`}
            className="truncate rounded border border-plumbob-400/25 bg-plumbob-500/10 px-1.5 py-0.5 text-[9.5px] leading-none font-medium text-plumbob-200"
          >
            ★ {topSkill.name} {topSkill.level}
          </span>
        )}
      </div>

      {/* Collapse / Expand descendants pill */}
      {(hasChildren || node.hiddenDescendantCount > 0) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(sim.simId);
          }}
          title={node.isCollapsed ? "Expand descendants" : "Collapse descendants"}
          className={`absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-md transition ${
            node.isCollapsed
              ? "border-plumbob-400/60 bg-velvet-900 text-plumbob-300 hover:bg-velvet-800"
              : selected
                ? "border-brass-400/40 bg-velvet-900 text-parchment-300 opacity-100 hover:border-brass-300/60 hover:text-parchment-100"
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
