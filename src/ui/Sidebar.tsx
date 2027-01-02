// Quick-Jump sidebar with family group selector, MCCC/NPC/Spoiler filters,
// focus indicator, and instant Sim search in Heirloom Velvet & Brass.

import { ChevronDown, ChevronRight, EyeOff, Filter, Focus, Home, Search, UserPlus, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  AGE_STAGE_OPTIONS,
  formatAgeLabel,
  OCCULT_STYLE,
  SIM_STATUS_META,
  type CreateSimInput,
  type LineageWorkspace,
} from "@/model/helpers";
import type { TreeFiltersState } from "@/model/store";

const OCCULT_KEYS = Object.keys(OCCULT_STYLE);

interface SidebarProps {
  workspace: LineageWorkspace;
  selectedSimId: string | null;
  focusSimId: string | null;
  searchQuery: string;
  filters: TreeFiltersState;
  readOnly?: boolean;
  onSearchChange: (q: string) => void;
  onFiltersChange: (patch: Partial<TreeFiltersState>) => void;
  onClearFocus: () => void;
  onJumpToSim: (simId: string) => void;
  onAddSim?: (input: CreateSimInput) => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  workspace,
  selectedSimId,
  focusSimId,
  searchQuery,
  filters,
  readOnly = false,
  onSearchChange,
  onFiltersChange,
  onClearFocus,
  onJumpToSim,
  onAddSim,
  onCloseMobile,
}: SidebarProps) {
  const [addingSim, setAddingSim] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [newSimName, setNewSimName] = useState("");
  const [newSimAge, setNewSimAge] = useState<number>(16);
  const [newSimOccult, setNewSimOccult] = useState<string>("");

  const activeFilterCount =
    (filters.hideMcccAutonomous ? 1 : 0) +
    (filters.hideNpc ? 1 : 0) +
    (filters.hidePets ? 1 : 0) +
    (filters.hideCulledStubs ? 1 : 0) +
    (filters.hideSpoilers ? 1 : 0);

  const handleCreateSim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSimName.trim() || !onAddSim) return;
    onAddSim({
      name: newSimName.trim(),
      age: newSimAge,
      occult: newSimOccult || null,
    });
    setNewSimName("");
    setNewSimAge(16);
    setNewSimOccult("");
    setAddingSim(false);
  };
  const allSims = useMemo(() => Object.values(workspace.save.sims), [workspace.save.sims]);

  const familyGroupLabels = useMemo(() => {
    return workspace.save.familyGroups.map((group, idx) => {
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
        (s.career?.careerName?.toLowerCase().includes(q) ?? false) ||
        (s.aspiration?.name?.toLowerCase().includes(q) ?? false) ||
        s.traits.some((t) => t.name.toLowerCase().includes(q)) ||
        s.customTraits.some((ct) => ct.toLowerCase().includes(q)) ||
        s.skills.some((sk) => sk.name.toLowerCase().includes(q))
      );
    });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [allSims, searchQuery]);

  const focusSim = focusSimId ? workspace.save.sims[focusSimId] : null;

  return (
    <aside className="flex h-full w-[min(86vw,19rem)] shrink-0 flex-col border-r border-brass-400/20 bg-velvet-900 lg:w-72">
      {/* Mobile drawer header */}
      {onCloseMobile && (
        <div className="flex items-center justify-between border-b border-brass-400/16 px-3.5 py-2.5 lg:hidden">
          <span className="font-display text-sm font-semibold text-parchment-50">
            Index &amp; Filters
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-[3px] p-1 text-parchment-400 hover:bg-velvet-800 hover:text-parchment-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Selectors */}
      <div className="border-b border-brass-400/16 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-parchment-500" />
          <input
            id="plumbob-sim-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search Sim, trait, career, skill..."
            className="folio-field w-full py-1.5 pr-7 pl-8 text-xs transition"
          />
          {searchQuery ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-parchment-500 hover:text-parchment-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              title="Press / to search"
              className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-[2px] border border-brass-400/22 bg-velvet-900 px-1 py-0.5 font-mono text-[9px] text-parchment-500"
            >
              /
            </kbd>
          )}
        </div>

        {/* Family Group Selector (only shown when save has 2+ distinct dynasties) */}
        {familyGroupLabels.length > 1 && (
          <div className="mt-2.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-parchment-400 uppercase">
              <Users className="h-3 w-3 text-brass-400/80" />
              Dynasty / View
            </label>
            <select
              value={
                filters.householdId
                  ? "__household__"
                  : filters.familyGroupIndex === "all"
                    ? "all"
                    : String(filters.familyGroupIndex)
              }
              onChange={(e) => {
                if (e.target.value === "__household__") return;
                onFiltersChange({
                  householdId: null,
                  familyGroupIndex: e.target.value === "all" ? "all" : Number(e.target.value),
                });
              }}
              className="folio-field mt-1 w-full px-2.5 py-1.5 text-xs transition"
            >
              {filters.householdId && (
                <option value="__household__" disabled>
                  Filtered by Played Household
                </option>
              )}
              <option value="all">All Dynasties &amp; Households ({allSims.length})</option>
              {familyGroupLabels.map((fg) => (
                <option key={fg.idx} value={String(fg.idx)}>
                  {fg.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Played Household Switcher */}
        {playedHouseholds.length > 1 && (
          <div className="mt-2">
            <label className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-parchment-400 uppercase">
              <Home className="h-3 w-3 text-brass-400/80" />
              Played Household ({playedHouseholds.length})
            </label>
            <select
              value={filters.householdId ?? ""}
              onChange={(e) =>
                onFiltersChange({
                  householdId: e.target.value || null,
                })
              }
              className="folio-field mt-1 w-full px-2.5 py-1.5 text-xs transition"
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

      {/* Collapsible Branch Filters */}
      <div className="border-b border-brass-400/16 px-3 py-2.5">
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-brass-300/90 uppercase">
            <Filter className="h-3 w-3" />
            Branch Filters
            {activeFilterCount > 0 && (
              <span className="text-plumbob-300">({activeFilterCount})</span>
            )}
          </span>
          {filtersOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-parchment-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-parchment-400" />
          )}
        </button>

        {filtersOpen && (
          <div className="mt-2.5 space-y-1.5 text-xs">
            <label className="flex cursor-pointer items-center justify-between text-parchment-200 hover:text-parchment-50">
              <span>Hide MCCC Autonomous</span>
              <input
                type="checkbox"
                checked={filters.hideMcccAutonomous}
                onChange={(e) => onFiltersChange({ hideMcccAutonomous: e.target.checked })}
                className="accent-plumbob-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-parchment-200 hover:text-parchment-50">
              <span>Hide Townie NPCs</span>
              <input
                type="checkbox"
                checked={filters.hideNpc}
                onChange={(e) => onFiltersChange({ hideNpc: e.target.checked })}
                className="accent-plumbob-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-parchment-200 hover:text-parchment-50">
              <span>Hide Pets</span>
              <input
                type="checkbox"
                checked={filters.hidePets}
                onChange={(e) => onFiltersChange({ hidePets: e.target.checked })}
                className="accent-plumbob-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-parchment-200 hover:text-parchment-50">
              <span>Hide Culled Stubs</span>
              <input
                type="checkbox"
                checked={filters.hideCulledStubs}
                onChange={(e) => onFiltersChange({ hideCulledStubs: e.target.checked })}
                className="accent-plumbob-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-parchment-200 hover:text-parchment-50">
              <span className="inline-flex items-center gap-1">
                <EyeOff className="h-3 w-3 text-parchment-500" />
                Spoiler-Free Mode
              </span>
              <input
                type="checkbox"
                checked={filters.hideSpoilers}
                onChange={(e) => onFiltersChange({ hideSpoilers: e.target.checked })}
                className="accent-plumbob-400"
              />
            </label>
          </div>
        )}

        {focusSim && (
          <div className="mt-2.5 flex items-center justify-between rounded-[3px] border border-brass-400/35 border-l-2 border-l-brass-300 bg-brass-500/10 px-2.5 py-1.5 text-xs text-brass-200">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Focus className="h-3.5 w-3.5 shrink-0" />
              Focus: {focusSim.name}
            </span>
            <button
              type="button"
              onClick={onClearFocus}
              className="ml-2 text-brass-300 hover:text-parchment-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Quick-Jump Sim Index */}
      <div className="flex-1 overflow-y-auto py-2">
        <div className="flex items-center justify-between px-3 pb-2">
          <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-parchment-500 uppercase">
            Index ({matchingSims.length})
          </p>
          {!readOnly && onAddSim && (
            <button
              type="button"
              onClick={() => setAddingSim((v) => !v)}
              className="inline-flex items-center gap-1 rounded-[3px] border border-brass-400/30 bg-velvet-850 px-2 py-0.5 text-[10px] font-semibold text-plumbob-300 transition hover:border-plumbob-400/60 hover:text-plumbob-200"
            >
              <UserPlus className="h-3 w-3" />
              Add Sim
            </button>
          )}
        </div>

        {addingSim && !readOnly && onAddSim && (
          <form
            onSubmit={handleCreateSim}
            className="mx-3 mb-2 space-y-2 rounded-[3px] border border-plumbob-400/40 bg-velvet-950 p-2.5 text-xs"
          >
            <input
              type="text"
              autoFocus
              value={newSimName}
              onChange={(e) => setNewSimName(e.target.value)}
              placeholder="Sim full name (e.g. Bella Goth)"
              className="folio-field w-full px-2 py-1.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={newSimAge}
                onChange={(e) => setNewSimAge(Number(e.target.value))}
                aria-label="Life stage"
                className="folio-field px-1.5 py-1 text-[11px]"
              >
                {AGE_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={newSimOccult}
                onChange={(e) => setNewSimOccult(e.target.value)}
                aria-label="Occult"
                className="folio-field px-1.5 py-1 text-[11px]"
              >
                <option value="">Human</option>
                {OCCULT_KEYS.map((occ) => (
                  <option key={occ} value={occ}>
                    {OCCULT_STYLE[occ]!.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAddingSim(false)}
                className="rounded-[3px] px-2 py-1 text-[11px] text-parchment-400 hover:text-parchment-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newSimName.trim()}
                className="rounded-[3px] bg-plumbob-400 px-2.5 py-1 text-[11px] font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-brass-400/10 border-t border-brass-400/12">
          {matchingSims.map((sim) => {
            const selected = sim.simId === selectedSimId;
            const status = SIM_STATUS_META[sim.status];
            const thumb = workspace.portraits?.[sim.simId] ?? null;
            return (
              <button
                key={sim.simId}
                type="button"
                onClick={() => onJumpToSim(sim.simId)}
                className={`flex w-full items-center gap-2.5 border-l-2 px-3 py-2 text-left transition ${
                  selected
                    ? "border-l-plumbob-400 bg-velvet-850 text-plumbob-200"
                    : "border-l-transparent text-parchment-200 hover:bg-velvet-850/60"
                }`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt=""
                    className="h-6 w-6 shrink-0 rounded-[2px] border border-brass-400/25 object-cover"
                  />
                ) : (
                  <span className={`h-2 w-2 shrink-0 rounded-full ${status.dotClass}`} />
                )}
                <div className="min-w-0 flex-1">
                  <span className="font-display block truncate text-xs font-semibold">
                    {sim.name}
                  </span>
                  <p className="truncate text-[10px] text-parchment-400">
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
