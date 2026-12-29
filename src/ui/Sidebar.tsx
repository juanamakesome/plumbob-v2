// Quick-Jump sidebar with family group selector, MCCC/NPC/Spoiler filters,
// focus indicator, and instant Sim search.

import { EyeOff, Filter, Focus, Home, Search, Users, X } from "lucide-react";
import { useMemo } from "react";
import { formatAgeLabel, SIM_STATUS_META, type LineageWorkspace } from "@/model/helpers";
import type { TreeFiltersState } from "@/model/store";

interface SidebarProps {
  workspace: LineageWorkspace;
  selectedSimId: string | null;
  focusSimId: string | null;
  searchQuery: string;
  filters: TreeFiltersState;
  onSearchChange: (q: string) => void;
  onFiltersChange: (patch: Partial<TreeFiltersState>) => void;
  onClearFocus: () => void;
  onJumpToSim: (simId: string) => void;
}

export function Sidebar({
  workspace,
  selectedSimId,
  focusSimId,
  searchQuery,
  filters,
  onSearchChange,
  onFiltersChange,
  onClearFocus,
  onJumpToSim,
}: SidebarProps) {
  const allSims = useMemo(() => Object.values(workspace.save.sims), [workspace.save.sims]);

  const familyGroupLabels = useMemo(() => {
    return workspace.save.familyGroups.map((group, idx) => {
      // Pick the most common last name in the group
      const counts = new Map<string, number>();
      for (const id of group) {
        const ln = workspace.save.sims[id]?.lastName?.trim();
        if (ln) counts.set(ln, (counts.get(ln) ?? 0) + 1);
      }
      let topName = `Family #${idx + 1}`;
      let best = 0;
      for (const [name, c] of counts.entries()) {
        if (c > best) {
          best = c;
          topName = `${name} Family`;
        }
      }
      return { idx, label: `${topName} (${group.length})` };
    });
  }, [workspace.save.familyGroups, workspace.save.sims]);

  const playedHouseholds = useMemo(() => {
    return Object.values(workspace.save.households)
      .filter(
        (h) =>
          h.classification !== "npc" &&
          h.members.some((m) => Boolean(workspace.save.sims[m])),
      )
      .sort((a, b) => {
        if (a.classification === "active" && b.classification !== "active") return -1;
        if (b.classification === "active" && a.classification !== "active") return 1;
        return (a.name ?? "").localeCompare(b.name ?? "");
      });
  }, [workspace.save.households, workspace.save.sims]);

  const matchingSims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allSims.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.worldName?.toLowerCase().includes(q) ?? false) ||
        (s.householdName?.toLowerCase().includes(q) ?? false) ||
        (s.occult?.toLowerCase().includes(q) ?? false) ||
        s.traits.some((t) => t.name.toLowerCase().includes(q))
      );
    });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [allSims, searchQuery]);

  const focusSim = focusSimId ? workspace.save.sims[focusSimId] : null;

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-stone-800 bg-stone-900/70">
      {/* Search */}
      <div className="border-b border-stone-800 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Quick-jump Sim, world, trait..."
            className="w-full rounded-lg border border-stone-700/80 bg-stone-950 py-1.5 pr-7 pl-8 text-xs text-stone-100 placeholder-stone-500 focus:border-emerald-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-stone-500 hover:text-stone-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Family Group Selector */}
        {familyGroupLabels.length > 0 && (
          <div className="mt-2.5">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-stone-400">
              <Users className="h-3 w-3" />
              Dynasty / View
            </label>
            <select
              value={
                filters.householdId
                  ? "all"
                  : filters.familyGroupIndex === "all"
                    ? "all"
                    : String(filters.familyGroupIndex)
              }
              onChange={(e) =>
                onFiltersChange({
                  householdId: null,
                  familyGroupIndex: e.target.value === "all" ? "all" : Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-700/80 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Dynasties &amp; Households ({allSims.length})</option>
              {familyGroupLabels.map((fg) => (
                <option key={fg.idx} value={String(fg.idx)}>
                  {fg.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Played Household Switcher (great for rotational / multi-household saves) */}
        {playedHouseholds.length > 1 && (
          <div className="mt-2">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-stone-400">
              <Home className="h-3 w-3" />
              Played Household ({playedHouseholds.length})
            </label>
            <select
              value={filters.householdId ?? ""}
              onChange={(e) =>
                onFiltersChange({
                  householdId: e.target.value || null,
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-700/80 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">All Played Households</option>
              {playedHouseholds.map((hh) => (
                <option key={hh.householdId} value={hh.householdId}>
                  {hh.name || "Unnamed Household"}
                  {hh.classification === "active" ? " ★" : ""} ({hh.members.length})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="border-b border-stone-800 px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
          <Filter className="h-3 w-3" />
          Branch Filters
        </p>
        <div className="mt-2 space-y-1.5 text-xs">
          <label className="flex cursor-pointer items-center justify-between text-stone-300">
            <span>Hide MCCC Autonomous</span>
            <input
              type="checkbox"
              checked={filters.hideMcccAutonomous}
              onChange={(e) => onFiltersChange({ hideMcccAutonomous: e.target.checked })}
              className="accent-emerald-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-stone-300">
            <span>Hide Townie NPCs</span>
            <input
              type="checkbox"
              checked={filters.hideNpc}
              onChange={(e) => onFiltersChange({ hideNpc: e.target.checked })}
              className="accent-emerald-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-stone-300">
            <span>Hide Pets</span>
            <input
              type="checkbox"
              checked={filters.hidePets}
              onChange={(e) => onFiltersChange({ hidePets: e.target.checked })}
              className="accent-emerald-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-stone-300">
            <span>Hide Culled Stubs</span>
            <input
              type="checkbox"
              checked={filters.hideCulledStubs}
              onChange={(e) => onFiltersChange({ hideCulledStubs: e.target.checked })}
              className="accent-emerald-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-stone-300">
            <span className="inline-flex items-center gap-1">
              <EyeOff className="h-3 w-3 text-stone-500" />
              Spoiler-Free Mode
            </span>
            <input
              type="checkbox"
              checked={filters.hideSpoilers}
              onChange={(e) => onFiltersChange({ hideSpoilers: e.target.checked })}
              className="accent-emerald-500"
            />
          </label>
        </div>

        {focusSim && (
          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Focus className="h-3.5 w-3.5 shrink-0" />
              Focus: {focusSim.name}
            </span>
            <button
              type="button"
              onClick={onClearFocus}
              className="ml-2 text-amber-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Quick-Jump Sim List */}
      <div className="flex-1 overflow-y-auto p-2">
        <p className="px-1.5 pb-1.5 text-[11px] font-medium text-stone-500">
          Sims ({matchingSims.length})
        </p>
        <div className="space-y-0.5">
          {matchingSims.map((sim) => {
            const selected = sim.simId === selectedSimId;
            const status = SIM_STATUS_META[sim.status];
            return (
              <button
                key={sim.simId}
                type="button"
                onClick={() => onJumpToSim(sim.simId)}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition ${
                  selected
                    ? "bg-emerald-500/15 text-emerald-200"
                    : "text-stone-300 hover:bg-stone-800/80"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${status.dotClass}`} />
                    <span className="truncate text-xs font-medium">{sim.name}</span>
                  </div>
                  <p className="truncate pl-3.5 text-[10px] text-stone-500">
                    {formatAgeLabel(sim.age)}
                    {sim.occult ? ` · ${sim.occult}` : ""}
                    {sim.worldName ? ` · ${sim.worldName}` : ""}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
