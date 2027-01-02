// Server- and client-shared sanitizer for spoiler-free public share links.
// Strips all hidden_spoiler and secret_in_lore edges, raw relationship bit arrays
// (which could expose secret romantic/affair flags), private notes by default,
// and affair timeline events tied to hidden/secret relationships.

import type { LineageWorkspace } from "@/model/helpers";
import type { ExtractedSim } from "@/model/types";

export interface ShareSanitizeOptions {
  includeNotes?: boolean;
  includeEvents?: boolean;
}

function sanitizeBaseName(filePath: string): string {
  const base = filePath.replace(/^.*[/\\]/, "").trim();
  return base || "shared.save";
}

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function sanitizeWorkspaceForPublicShare(
  workspace: LineageWorkspace,
  options: ShareSanitizeOptions = {},
): LineageWorkspace {
  const includeNotes = options.includeNotes === true;
  const includeEvents = options.includeEvents !== false;

  const hiddenEdgePairs = new Set<string>();
  const publicEdges = workspace.edges
    .filter((edge) => {
      if (edge.visibility === "hidden_spoiler" || edge.visibility === "secret_in_lore") {
        hiddenEdgePairs.add(makePairKey(edge.sourceSimId, edge.targetSimId));
        return false;
      }
      return true;
    })
    .map((edge) => ({ ...edge }));

  const sanitizedSims: Record<string, ExtractedSim> = {};
  for (const [simId, sim] of Object.entries(workspace.save.sims)) {
    sanitizedSims[simId] = {
      ...sim,
      // Strip raw relationship bit arrays so secret affairs/romance bits cannot leak via DevTools
      relationships: [],
      // Strip genealogy refs corresponding to hidden/secret edges
      genealogy: sim.genealogy
        .filter((g) => !hiddenEdgePairs.has(makePairKey(simId, g.relatedSimId)))
        .map((g) => ({ ...g })),
      traits: sim.traits.map((t) => ({ ...t })),
      skills: sim.skills.map((s) => ({ ...s })),
      lineageBadges: [...sim.lineageBadges],
      customTraits: [...sim.customTraits],
    };
  }

  const sanitizedEvents = includeEvents
    ? workspace.events
        .filter((ev) => {
          // Drop any event (affair, birth, marriage, custom, etc.) tagging a pair with a hidden/secret edge
          for (let i = 0; i < ev.taggedSimIds.length; i++) {
            for (let j = i + 1; j < ev.taggedSimIds.length; j++) {
              const a = ev.taggedSimIds[i]!;
              const b = ev.taggedSimIds[j]!;
              if (hiddenEdgePairs.has(makePairKey(a, b))) return false;
            }
          }
          return true;
        })
        .map((ev) => ({ ...ev, taggedSimIds: [...ev.taggedSimIds] }))
    : [];

  return {
    version: 2,
    profile: {
      ...workspace.profile,
      modLoadoutTags: [...workspace.profile.modLoadoutTags],
    },
    save: {
      ...workspace.save,
      saveFile: sanitizeBaseName(workspace.save.saveFile),
      sims: sanitizedSims,
      households: { ...workspace.save.households },
      familyGroups: workspace.save.familyGroups.map((g) => [...g]),
      worlds: { ...workspace.save.worlds },
    },
    edges: publicEdges,
    events: sanitizedEvents,
    collapsedSimIds: [...workspace.collapsedSimIds],
    notes: includeNotes ? { ...workspace.notes } : {},
    portraits: workspace.portraits ? { ...workspace.portraits } : {},
    challengeProgress: workspace.challengeProgress
      ? {
          rulesetId: workspace.challengeProgress.rulesetId,
          completedGoalIds: [...workspace.challengeProgress.completedGoalIds],
          customGoals: workspace.challengeProgress.customGoals.map((g) => ({ ...g })),
        }
      : undefined,
  };
}
