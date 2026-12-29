// Sims 4 Trait Roller (with conflict-group prevention), Heir Picker,
// and Rotational/Legacy Chaos Prompt Generator.

import type { ExtractedSim } from "@/model/types";

export interface TraitDefinition {
  name: string;
  category: "Emotional" | "Hobby" | "Lifestyle" | "Social";
  conflictGroup?: string;
}

export const SIMS4_TRAIT_POOL: TraitDefinition[] = [
  // Emotional
  { name: "Active", category: "Emotional", conflictGroup: "energy" },
  { name: "Lazy", category: "Lifestyle", conflictGroup: "energy" },
  { name: "Cheerful", category: "Emotional", conflictGroup: "mood" },
  { name: "Gloomy", category: "Emotional", conflictGroup: "mood" },
  { name: "Hot-Headed", category: "Emotional", conflictGroup: "mood" },
  { name: "Creative", category: "Emotional" },
  { name: "Genius", category: "Emotional" },
  { name: "Goofball", category: "Emotional", conflictGroup: "humor" },
  { name: "Romantic", category: "Emotional", conflictGroup: "romance" },
  { name: "Unflirty", category: "Social", conflictGroup: "romance" },
  { name: "Self-Assured", category: "Emotional" },
  { name: "Paranoid", category: "Emotional" },
  // Hobby
  { name: "Art Lover", category: "Hobby" },
  { name: "Bookworm", category: "Hobby" },
  { name: "Foodie", category: "Hobby" },
  { name: "Geek", category: "Hobby" },
  { name: "Music Lover", category: "Hobby" },
  { name: "Perfectionist", category: "Hobby" },
  { name: "Maker", category: "Hobby" },
  { name: "Green Fiend", category: "Hobby" },
  // Lifestyle
  { name: "Ambitious", category: "Lifestyle", conflictGroup: "energy" },
  { name: "Clumsy", category: "Lifestyle" },
  { name: "Glutton", category: "Lifestyle" },
  { name: "Kleptomaniac", category: "Lifestyle", conflictGroup: "morality" },
  { name: "Loves Outdoors", category: "Lifestyle", conflictGroup: "outdoors" },
  { name: "Squeamish", category: "Lifestyle", conflictGroup: "outdoors" },
  { name: "Materialistic", category: "Lifestyle" },
  { name: "Neat", category: "Lifestyle", conflictGroup: "tidiness" },
  { name: "Slob", category: "Lifestyle", conflictGroup: "tidiness" },
  { name: "Snob", category: "Lifestyle", conflictGroup: "humor" },
  { name: "Vegetarian", category: "Lifestyle" },
  { name: "Adventurous", category: "Lifestyle" },
  { name: "Freegan", category: "Lifestyle" },
  // Social
  { name: "Bro", category: "Social" },
  { name: "Evil", category: "Social", conflictGroup: "morality" },
  { name: "Good", category: "Social", conflictGroup: "morality" },
  { name: "Mean", category: "Social", conflictGroup: "morality" },
  { name: "Family-Oriented", category: "Social", conflictGroup: "family" },
  { name: "Hates Children", category: "Social", conflictGroup: "family" },
  { name: "Noncommittal", category: "Social", conflictGroup: "family" },
  { name: "Loyal", category: "Social", conflictGroup: "loyalty" },
  { name: "Jealous", category: "Social" },
  { name: "Loner", category: "Social", conflictGroup: "sociality" },
  { name: "Outgoing", category: "Social", conflictGroup: "sociality" },
  { name: "Insider", category: "Social", conflictGroup: "sociality" },
  { name: "Self-Absorbed", category: "Social" },
  { name: "Nosy", category: "Social" },
  { name: "Cringe", category: "Social" },
];

export const CHAOS_PROMPTS: string[] = [
  "Secret Affair: Your heir develops a hidden romance with a townie or rival family member.",
  "Sudden Move: Pack up and relocate the active household to a completely different world.",
  "Career Pivot: Quit the current job today and pursue a totally unrelated aspiration.",
  "Mystery Inheritance: Buy a lavish upgrade, or lose half the household funds to a bad investment.",
  "Occult Awakening: Seek out a Vampire, Spellcaster, Werewolf, or Mermaid and embrace the occult.",
  "Feud Ignited: Pick a neighbor or cousin and make them a sworn enemy this week.",
  "Surprise Adoption: Welcome an adopted child (or stray pet) into the household.",
  "Elope Tonight: Skip the wedding venue and elope immediately in a scenic world.",
  "Black Sheep: One sibling rejects the family name and moves into a tiny starter home.",
  "Midlife Reinvention: Give the oldest adult a full CAS makeover and a brand-new hobby.",
  "Haunted House: Invite a deceased ancestor's ghost back into the household.",
  "Cut Off: Move the next heir out with only §2,000 to prove themselves.",
];

export function rollRandomTraits(
  count = 3,
  rng: () => number = Math.random,
): TraitDefinition[] {
  const pool = [...SIMS4_TRAIT_POOL];
  const picked: TraitDefinition[] = [];
  const usedGroups = new Set<string>();

  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const candidate = pool.splice(idx, 1)[0]!;
    if (candidate.conflictGroup && usedGroups.has(candidate.conflictGroup)) {
      continue;
    }
    picked.push(candidate);
    if (candidate.conflictGroup) {
      usedGroups.add(candidate.conflictGroup);
    }
  }

  return picked;
}

export function pickRandomHeir(
  sims: ExtractedSim[],
  options?: {
    householdId?: string | null;
    excludePets?: boolean;
    onlyLiving?: boolean;
  },
  rng: () => number = Math.random,
): ExtractedSim | null {
  const excludePets = options?.excludePets ?? true;
  const onlyLiving = options?.onlyLiving ?? true;

  const eligible = sims.filter((s) => {
    if (excludePets && s.species && s.species !== "Human") return false;
    if (onlyLiving && (s.status !== "active" || s.death !== null)) return false;
    if (options?.householdId && s.householdId !== options.householdId) return false;
    return true;
  });

  if (eligible.length === 0) return null;
  const idx = Math.floor(rng() * eligible.length);
  return eligible[idx] ?? null;
}

export function rollChaosPrompt(rng: () => number = Math.random): string {
  const idx = Math.floor(rng() * CHAOS_PROMPTS.length);
  return CHAOS_PROMPTS[idx] ?? CHAOS_PROMPTS[0]!;
}
