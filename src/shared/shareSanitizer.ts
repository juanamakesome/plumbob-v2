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
        const pairKey =
          edge.sourceSimId < edge.targetSimId
            ? `${edge.sourceSimId}|${edge.targetSimId}`
            : `${edge.targetSimId}|${edge.sourceSimId}`;
        hiddenEdgePairs.add(pairKey);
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
      genealogy: sim.genealogy.map((g) => ({ ...g })),
      traits: sim.traits.map((t) => ({ ...t })),
      skills: sim.skills.map((s) => ({ ...s })),
      lineageBadges: [...sim.lineageBadges],
      customTraits: [...sim.customTraits],
    };
  }

  const sanitizedEvents = includeEvents
    ? workspace.events
        .filter((ev) => {
          if (ev.kind !== "affair") return true;
          // Drop affair events involving any pair whose edge was stripped as hidden/secret
          for (let i = 0; i < ev.taggedSimIds.length; i++) {
            for (let j = i + 1; j < ev.taggedSimIds.length; j++) {
              const a = ev.taggedSimIds[i]!;
              const b = ev.taggedSimIds[j]!;
              const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
              if (hiddenEdgePairs.has(pairKey)) return false;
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
