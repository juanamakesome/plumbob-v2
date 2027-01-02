// Second-Monitor Companion Panel (Heirloom Velvet & Brass):
// 1. Chronicle ("Since You Last Played" auto-diff feed + manual story beats)
// 2. Legacy Challenge Checklists (10-Gen, Not So Berry, Rags to Riches, Custom)
// 3. Play-Loop RNG with tactile roll-pop choreography (Trait Roller, Heir Picker, Chaos Prompts)

import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckSquare,
  Crown,
  Dices,
  Flame,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  CHALLENGE_RULESETS,
  createDefaultChallengeProgress,
  getChallengeRuleset,
} from "@/companion/challenges";
import {
  pickRandomHeir,
  rollChaosPrompt,
  rollRandomTraits,
  type TraitDefinition,
} from "@/companion/rng";
import type { SaveDiffSummary } from "@/diff/diffSaves";
import { formatAgeLabel, type LineageWorkspace } from "@/model/helpers";
import type { ExtractedSim, TimelineEvent } from "@/model/types";
import { PlumbobMark } from "@/ui/PlumbobMark";

type CompanionTab = "chronicle" | "challenges" | "rng";

interface CompanionPanelProps {
  workspace: LineageWorkspace;
  lastDiffSummary: SaveDiffSummary | null;
  selectedHouseholdId: string | null;
  readOnly?: boolean;
  onClose: () => void;
  onJumpToSim: (simId: string) => void;
  onCrownHeir: (simId: string) => void;
  onAddEvent: (input: {
    title: string;
    description: string;
    kind: TimelineEvent["kind"];
  }) => void;
  onDeleteEvent: (eventId: string) => void;
  onSetChallengeRuleset: (rulesetId: string) => void;
  onToggleChallengeGoal: (goalId: string) => void;
  onAddCustomGoal: (label: string) => void;
  onToggleCustomGoal: (goalId: string) => void;
  onDeleteCustomGoal: (goalId: string) => void;
}

const KIND_STYLE: Record<TimelineEvent["kind"], { label: string; badge: string }> = {
  birth: { label: "Birth", badge: "bg-plumbob-500/18 text-plumbob-300 border-plumbob-400/35" },
  death: { label: "Death", badge: "bg-velvet-700/60 text-parchment-300 border-parchment-500/35" },
  marriage: { label: "Romance", badge: "bg-pink-500/18 text-pink-200 border-pink-400/35" },
  affair: { label: "Affair", badge: "bg-brass-500/20 text-brass-200 border-brass-400/40" },
  move: { label: "Move", badge: "bg-sky-500/18 text-sky-200 border-sky-400/35" },
  occult: { label: "Occult", badge: "bg-violet-500/20 text-violet-200 border-violet-400/35" },
  culling: { label: "Archived", badge: "bg-brass-500/20 text-brass-200 border-brass-300/45" },
  milestone: { label: "Milestone", badge: "bg-teal-500/18 text-teal-200 border-teal-400/35" },
  custom: { label: "Story", badge: "bg-indigo-500/18 text-indigo-200 border-indigo-400/35" },
};

export function CompanionPanel({
  workspace,
  lastDiffSummary,
  selectedHouseholdId,
  readOnly = false,
  onClose,
  onJumpToSim,
  onCrownHeir,
  onAddEvent,
  onDeleteEvent,
  onSetChallengeRuleset,
  onToggleChallengeGoal,
  onAddCustomGoal,
  onToggleCustomGoal,
  onDeleteCustomGoal,
}: CompanionPanelProps) {
  const [tab, setTab] = useState<CompanionTab>("chronicle");
  const [kindFilter, setKindFilter] = useState<TimelineEvent["kind"] | "all">("all");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newKind, setNewKind] = useState<TimelineEvent["kind"]>("custom");
  const [showAddForm, setShowAddForm] = useState(false);

  // Challenges state
  const [customGoalInput, setCustomGoalInput] = useState("");
  const progress =
    workspace.challengeProgress ?? createDefaultChallengeProgress("legacy-10-gen");
  const ruleset = getChallengeRuleset(progress.rulesetId);

  const challengeStats = useMemo(() => {
    const presetTotal = ruleset.goals.length;
    const presetDone = ruleset.goals.filter((g) =>
      progress.completedGoalIds.includes(g.id),
    ).length;
    const customTotal = progress.customGoals.length;
    const customDone = progress.customGoals.filter((g) => g.completed).length;
    const total = presetTotal + customTotal;
    const done = presetDone + customDone;
    return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [ruleset, progress]);

  // RNG state + roll sequence counters for tactile pop animations
  const [rolledTraits, setRolledTraits] = useState<TraitDefinition[]>(() =>
    rollRandomTraits(3),
  );
  const [traitRollSeq, setTraitRollSeq] = useState(0);
  const [pickedHeir, setPickedHeir] = useState<ExtractedSim | null>(null);
  const [heirRollSeq, setHeirRollSeq] = useState(0);
  const [chaosPrompt, setChaosPrompt] = useState<string | null>(null);
  const [chaosRollSeq, setChaosRollSeq] = useState(0);

  const filteredEvents = useMemo(() => {
    if (kindFilter === "all") return workspace.events;
    return workspace.events.filter((e) => e.kind === kindFilter);
  }, [workspace.events, kindFilter]);

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddEvent({ title: newTitle, description: newDesc, kind: newKind });
    setNewTitle("");
    setNewDesc("");
    setShowAddForm(false);
  };

  const handleRollTraits = () => {
    setRolledTraits(rollRandomTraits(3));
    setTraitRollSeq((s) => s + 1);
  };

  const handleRollHeir = () => {
    const sims = Object.values(workspace.save.sims);
    const chosen =
      pickRandomHeir(sims, { householdId: selectedHouseholdId, onlyLiving: true }) ??
      pickRandomHeir(sims, { onlyLiving: true });
    setPickedHeir(chosen);
    setHeirRollSeq((s) => s + 1);
  };

  const handleRollChaos = () => {
    setChaosPrompt(rollChaosPrompt());
    setChaosRollSeq((s) => s + 1);
  };

  return (
    <aside className="animate-drawer-in flex h-full w-[min(94vw,24rem)] shrink-0 flex-col border-l border-brass-400/18 bg-velvet-900/98 shadow-2xl shadow-black/40 lg:w-88 lg:bg-velvet-900/95">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-brass-400/14 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <PlumbobMark size="sm" />
          <h2 className="font-display text-sm font-semibold tracking-tight text-parchment-50">
            Companion
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close companion panel"
          className="rounded-md p-1 text-parchment-400 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-brass-400/14 bg-velvet-950/70 p-1.5 text-xs">
        <button
          type="button"
          onClick={() => setTab("chronicle")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
            tab === "chronicle"
              ? "border border-brass-400/30 bg-velvet-800 text-plumbob-300 shadow-sm"
              : "border border-transparent text-parchment-400 hover:text-parchment-100"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Chronicle
        </button>
        <button
          type="button"
          onClick={() => setTab("challenges")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
            tab === "challenges"
              ? "border border-brass-400/30 bg-velvet-800 text-plumbob-300 shadow-sm"
              : "border border-transparent text-parchment-400 hover:text-parchment-100"
          }`}
        >
          <CheckSquare className="h-3.5 w-3.5" />
          Legacy
        </button>
        <button
          type="button"
          onClick={() => setTab("rng")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
            tab === "rng"
              ? "border border-brass-400/30 bg-velvet-800 text-plumbob-300 shadow-sm"
              : "border border-transparent text-parchment-400 hover:text-parchment-100"
          }`}
        >
          <Dices className="h-3.5 w-3.5" />
          RNG
        </button>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
        {tab === "chronicle" && (
          <>
            {lastDiffSummary && lastDiffSummary.total > 0 && (
              <div className="rounded-xl border border-plumbob-400/35 bg-plumbob-500/10 p-3 text-xs">
                <div className="font-display text-sm font-semibold text-plumbob-200">
                  Since You Last Played ({lastDiffSummary.total})
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-plumbob-200/90">
                  {lastDiffSummary.births > 0 && <span>+{lastDiffSummary.births} births</span>}
                  {lastDiffSummary.marriages > 0 && (
                    <span>· {lastDiffSummary.marriages} romance</span>
                  )}
                  {lastDiffSummary.deaths > 0 && <span>· {lastDiffSummary.deaths} deaths</span>}
                  {lastDiffSummary.moves > 0 && <span>· {lastDiffSummary.moves} moves</span>}
                  {lastDiffSummary.ageUps > 0 && <span>· {lastDiffSummary.ageUps} age-ups</span>}
                  {lastDiffSummary.culledArchived > 0 && (
                    <span>· {lastDiffSummary.culledArchived} culled archived</span>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as TimelineEvent["kind"] | "all")}
                className="rounded-lg border border-velvet-700 bg-velvet-950/90 px-2 py-1 text-xs text-parchment-200 focus:border-plumbob-400 focus:outline-none"
              >
                <option value="all">All events ({workspace.events.length})</option>
                <option value="birth">Births</option>
                <option value="marriage">Romance / Marriages</option>
                <option value="death">Deaths</option>
                <option value="move">Household Moves</option>
                <option value="occult">Occult</option>
                <option value="culling">EA Culling Archived</option>
                <option value="milestone">Milestones / Age-Ups</option>
                <option value="custom">Custom Story</option>
              </select>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-brass-400/25 bg-velvet-850 px-2.5 py-1 text-xs font-medium text-parchment-200 transition hover:border-plumbob-400/60 hover:text-parchment-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log Beat
                </button>
              )}
            </div>

            {showAddForm && !readOnly && (
              <form
                onSubmit={handleSubmitEvent}
                className="space-y-2 rounded-xl border border-brass-400/20 bg-velvet-950/90 p-3"
              >
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Headline (e.g. Secret wedding in Sulani)"
                  className="w-full rounded-lg border border-velvet-700 bg-velvet-900 px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none"
                  required
                />
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  rows={2}
                  placeholder="Optional story details..."
                  className="w-full rounded-lg border border-velvet-700 bg-velvet-900 px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as TimelineEvent["kind"])}
                    className="rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1 text-xs text-parchment-200"
                  >
                    <option value="custom">Story Beat</option>
                    <option value="milestone">Milestone</option>
                    <option value="affair">Affair / Drama</option>
                    <option value="marriage">Marriage</option>
                    <option value="birth">Birth</option>
                    <option value="death">Death</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-plumbob-400 px-3 py-1 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {filteredEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-brass-400/22 bg-velvet-950/40 p-5 text-center text-xs text-parchment-400">
                <p className="font-display text-sm font-semibold text-parchment-200">
                  No chronicle entries yet
                </p>
                <p className="mt-1.5 leading-relaxed text-parchment-400">
                  Use <strong className="text-parchment-200">Watch Saves/</strong> or{" "}
                  <strong className="text-parchment-200">Re-import</strong> after playing to
                  auto-log births, deaths, marriages, moves, and EA culling.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredEvents.map((ev) => {
                  const meta = KIND_STYLE[ev.kind];
                  return (
                    <div
                      key={ev.id}
                      className="group rounded-xl border border-velvet-700/80 bg-velvet-950/75 p-3 text-xs transition hover:border-brass-400/25"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev.id)}
                            title="Delete entry"
                            className="text-parchment-500 opacity-0 transition group-hover:opacity-100 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 font-semibold text-parchment-100">{ev.title}</div>
                      {ev.description && (
                        <p className="mt-1 leading-relaxed text-parchment-400">{ev.description}</p>
                      )}
                      {ev.taggedSimIds.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {ev.taggedSimIds.slice(0, 4).map((sid) => {
                            const s = workspace.save.sims[sid];
                            if (!s) return null;
                            return (
                              <button
                                key={sid}
                                type="button"
                                onClick={() => onJumpToSim(sid)}
                                className="rounded-md border border-velvet-700 bg-velvet-900 px-1.5 py-0.5 text-[11px] text-plumbob-300 transition hover:border-plumbob-400/50"
                              >
                                {s.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === "challenges" && (
          <>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold tracking-[0.14em] text-brass-300/85 uppercase">
                Ruleset
              </label>
              <select
                value={ruleset.id}
                disabled={readOnly}
                onChange={(e) => onSetChallengeRuleset(e.target.value)}
                className="w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-2.5 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              >
                {CHALLENGE_RULESETS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-parchment-400">{ruleset.description}</p>
            </div>

            {/* Progress bar */}
            <div className="rounded-xl border border-brass-400/20 bg-velvet-950/75 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-parchment-200">Progress</span>
                <span className="font-semibold text-plumbob-300">
                  {challengeStats.done} / {challengeStats.total} ({challengeStats.pct}%)
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-velvet-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-plumbob-500 to-brass-300 transition-all duration-300"
                  style={{ width: `${challengeStats.pct}%` }}
                />
              </div>
            </div>

            {/* Built-in goals */}
            {ruleset.goals.length > 0 && (
              <div className="space-y-1.5">
                {ruleset.goals.map((goal) => {
                  const checked = progress.completedGoalIds.includes(goal.id);
                  return (
                    <label
                      key={goal.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition ${
                        checked
                          ? "border-plumbob-400/28 bg-plumbob-500/8 text-parchment-500 line-through"
                          : "border-velvet-700/80 bg-velvet-950/65 text-parchment-200 hover:border-brass-400/30"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={readOnly}
                        onChange={() => onToggleChallengeGoal(goal.id)}
                        className="mt-0.5 accent-plumbob-400"
                      />
                      <span className="leading-snug">{goal.label}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Custom goals */}
            {(progress.customGoals.length > 0 || !readOnly) && (
              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-semibold tracking-[0.14em] text-brass-300/85 uppercase">
                  Custom Goals
                </div>
                {!readOnly && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!customGoalInput.trim()) return;
                      onAddCustomGoal(customGoalInput);
                      setCustomGoalInput("");
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={customGoalInput}
                      onChange={(e) => setCustomGoalInput(e.target.value)}
                      placeholder="Add a custom dynasty rule..."
                      className="min-w-0 flex-1 rounded-lg border border-velvet-700 bg-velvet-950/90 px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-brass-400/25 bg-velvet-850 px-2.5 py-1.5 text-xs font-medium text-parchment-200 transition hover:border-plumbob-400/60 hover:bg-velvet-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </form>
                )}

                {progress.customGoals.map((cg) => (
                  <div
                    key={cg.id}
                    className="group flex items-start justify-between gap-2 rounded-lg border border-velvet-700/80 bg-velvet-950/65 p-2.5 text-xs"
                  >
                    <label className="flex flex-1 cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={cg.completed}
                        disabled={readOnly}
                        onChange={() => onToggleCustomGoal(cg.id)}
                        className="mt-0.5 accent-plumbob-400"
                      />
                      <span
                        className={
                          cg.completed ? "text-parchment-500 line-through" : "text-parchment-200"
                        }
                      >
                        {cg.label}
                      </span>
                    </label>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomGoal(cg.id)}
                        className="text-parchment-500 opacity-0 transition group-hover:opacity-100 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "rng" && (
          <div className="space-y-4">
            {/* Trait Roller */}
            <section className="space-y-2.5 rounded-xl border border-brass-400/18 bg-velvet-950/75 p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-parchment-50">
                  Trait Roller
                </h3>
                <button
                  type="button"
                  onClick={handleRollTraits}
                  className="inline-flex items-center gap-1 rounded-lg bg-plumbob-400 px-2.5 py-1 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300 active:scale-95"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Roll 3
                </button>
              </div>
              <p className="text-[11px] text-parchment-400">
                Automatically avoids conflicting traits (e.g. Good vs. Evil, Neat vs. Slob).
              </p>
              <div className="flex flex-wrap gap-1.5">
                {rolledTraits.map((t, idx) => (
                  <span
                    key={`${traitRollSeq}-${t.name}`}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className="animate-roll-pop rounded-lg border border-plumbob-400/35 bg-plumbob-500/12 px-2.5 py-1 text-xs font-medium text-plumbob-200"
                  >
                    {t.name}
                    <span className="ml-1.5 text-[10px] text-plumbob-300/70">{t.category}</span>
                  </span>
                ))}
              </div>
            </section>

            {/* Heir Picker */}
            <section className="space-y-2.5 rounded-xl border border-brass-400/18 bg-velvet-950/75 p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-parchment-50">
                  Heir Picker
                </h3>
                <button
                  type="button"
                  onClick={handleRollHeir}
                  className="inline-flex items-center gap-1 rounded-lg border border-brass-400/45 bg-brass-500/18 px-2.5 py-1 text-xs font-semibold text-brass-200 transition hover:bg-brass-500/28 active:scale-95"
                >
                  <Crown className="h-3.5 w-3.5" />
                  Pick Heir
                </button>
              </div>
              {pickedHeir ? (
                <div
                  key={heirRollSeq}
                  className="animate-roll-pop rounded-lg border border-brass-400/35 bg-velvet-900 p-2.5 text-xs"
                >
                  <div className="font-display text-sm font-semibold text-brass-200">
                    {pickedHeir.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-parchment-400">
                    {formatAgeLabel(pickedHeir.age)}
                    {pickedHeir.householdName ? ` · ${pickedHeir.householdName}` : ""}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToSim(pickedHeir.simId)}
                      className="rounded-md border border-velvet-700 bg-velvet-850 px-2 py-1 text-[11px] font-medium text-parchment-200 hover:border-brass-400/45"
                    >
                      Jump to Sim
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onCrownHeir(pickedHeir.simId)}
                        className="rounded-md bg-brass-500/25 px-2 py-1 text-[11px] font-medium text-brass-200 hover:bg-brass-500/35"
                      >
                        👑 Add Heir Badge
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-parchment-400">
                  Randomly chooses a living Sim from{" "}
                  {selectedHouseholdId ? "the selected household" : "your tree"}.
                </p>
              )}
            </section>

            {/* Chaos Prompt */}
            <section className="space-y-2.5 rounded-xl border border-brass-400/18 bg-velvet-950/75 p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-parchment-50">
                  Story Chaos Prompt
                </h3>
                <button
                  type="button"
                  onClick={handleRollChaos}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/18 px-2.5 py-1 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/28 active:scale-95"
                >
                  <Flame className="h-3.5 w-3.5" />
                  Roll Drama
                </button>
              </div>
              {chaosPrompt ? (
                <p
                  key={chaosRollSeq}
                  className="animate-roll-pop rounded-lg border border-violet-400/30 bg-violet-500/12 p-2.5 text-xs leading-relaxed text-violet-100"
                >
                  {chaosPrompt}
                </p>
              ) : (
                <p className="text-[11px] text-parchment-400">
                  Need a twist for tonight&apos;s play session? Roll a random plot hook.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}
