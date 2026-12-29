// Individual Sim card rendered on the interactive lineage canvas.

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
  onToggleCollapse: (simId: string) => void;
  onFocus: (simId: string) => void;
}

export function SimCard({
  node,
  portraitUrl,
  selected,
  hasChildren,
  onSelect,
  onToggleCollapse,
  onFocus,
}: SimCardProps) {
  const { sim } = node;
  const statusMeta = SIM_STATUS_META[sim.status];
  const occultMeta = sim.occult ? OCCULT_STYLE[sim.occult] : undefined;
  const isArchived = sim.status === "deceased_archived" || sim.status === "purged_from_save";
  const initials = `${sim.firstName.slice(0, 1)}${sim.lastName.slice(0, 1)}`.toUpperCase() || "?";

  const borderClass = selected
    ? "border-emerald-400 ring-2 ring-emerald-400/40 shadow-lg shadow-emerald-950/50"
    : node.isFocused
      ? "border-amber-400 ring-2 ring-amber-400/30"
      : occultMeta
        ? `${occultMeta.ring} hover:border-stone-400`
        : "border-stone-700/80 hover:border-stone-500";

  return (
    <div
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
      className={`group absolute select-none rounded-xl border bg-stone-900/95 p-2.5 text-left transition-colors cursor-pointer ${borderClass} ${
        isArchived ? "opacity-80" : ""
      }`}
    >
      {/* Top row: Avatar + Name + Focus shortcut */}
      <div className="flex items-start gap-2.5">
        <div
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-xs font-bold tracking-wide ${
            occultMeta
              ? `${occultMeta.badge} ${occultMeta.ring}`
              : "border-stone-700 bg-stone-800 text-stone-200"
          }`}
        >
          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt={sim.name}
              draggable={false}
              className="h-full w-full rounded-[7px] object-cover"
            />
          ) : (
            initials
          )}
          <span
            title={statusMeta.label}
            className={`absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-full border border-stone-900 ${statusMeta.dotClass}`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p className="truncate text-sm font-semibold text-stone-100" title={sim.name}>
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
                  ? "text-amber-400"
                  : "text-stone-500 opacity-0 hover:bg-stone-800 hover:text-stone-200 group-hover:opacity-100"
              }`}
            >
              <Focus className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="truncate text-[11px] text-stone-400">
            {formatAgeLabel(sim.age)}
            {sim.worldName ? ` · ${sim.worldName}` : ""}
          </p>
        </div>
      </div>

      {/* Bottom row: Occult / Status / Badges / Rebirth */}
      <div className="mt-2 flex flex-wrap items-center gap-1 overflow-hidden max-h-6">
        {occultMeta && (
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${occultMeta.badge}`}>
            {occultMeta.label}
          </span>
        )}
        {sim.status === "purged_from_save" && (
          <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
            Purged
          </span>
        )}
        {sim.branchSource === "mccc_autonomous" && (
          <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
            MCCC
          </span>
        )}
        {(sim.rebirthPrevSimId || sim.rebirthNextSimId) && (
          <span
            title="Life & Death Rebirth link"
            className="inline-flex items-center gap-0.5 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200"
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
              className={`rounded border px-1 py-0.5 text-[10px] leading-none ${meta.className}`}
            >
              {meta.emoji}
            </span>
          );
        })}
      </div>

      {/* Collapse / Expand descendants button */}
      {(hasChildren || node.hiddenDescendantCount > 0) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(sim.simId);
          }}
          title={node.isCollapsed ? "Expand descendants" : "Collapse descendants"}
          className={`absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold transition ${
            node.isCollapsed
              ? "border-emerald-500/60 bg-emerald-950 text-emerald-300 hover:bg-emerald-900"
              : "border-stone-700 bg-stone-900 text-stone-400 opacity-0 hover:border-stone-500 hover:text-stone-100 group-hover:opacity-100"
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
