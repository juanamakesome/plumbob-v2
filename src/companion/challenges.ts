// Built-in Sims 4 Legacy Challenge checklists & custom goal tracking.

export interface ChallengeGoal {
  id: string;
  group: string;
  label: string;
  hint?: string;
}

export interface ChallengeRuleset {
  id: string;
  name: string;
  shortName: string;
  description: string;
  goals: ChallengeGoal[];
}

export interface CustomChallengeGoal {
  id: string;
  label: string;
  completed: boolean;
}

export interface ChallengeProgress {
  rulesetId: string;
  completedGoalIds: string[];
  customGoals: CustomChallengeGoal[];
}

export const CHALLENGE_RULESETS: ChallengeRuleset[] = [
  {
    id: "legacy-10-gen",
    name: "Classic 10-Generation Legacy",
    shortName: "10-Gen Legacy",
    description: "Start on an empty lot with 1,800 Simoleons and guide a bloodline through 10 generations.",
    goals: [
      { id: "l10-g1", group: "Generations", label: "Gen 1 — Founder settled & started the bloodline" },
      { id: "l10-g2", group: "Generations", label: "Gen 2 — First heir born & raised to Young Adult" },
      { id: "l10-g3", group: "Generations", label: "Gen 3 — Third generation heir crowned" },
      { id: "l10-g4", group: "Generations", label: "Gen 4 — Fourth generation heir crowned" },
      { id: "l10-g5", group: "Generations", label: "Gen 5 — Halfway milestone reached" },
      { id: "l10-g6", group: "Generations", label: "Gen 6 — Sixth generation heir crowned" },
      { id: "l10-g7", group: "Generations", label: "Gen 7 — Seventh generation heir crowned" },
      { id: "l10-g8", group: "Generations", label: "Gen 8 — Eighth generation heir crowned" },
      { id: "l10-g9", group: "Generations", label: "Gen 9 — Ninth generation heir crowned" },
      { id: "l10-g10", group: "Generations", label: "Gen 10 — Tenth generation born (Legacy Complete!)" },
      { id: "l10-career", group: "Milestones", label: "Reach Level 10 in a full-time career" },
      { id: "l10-asp", group: "Milestones", label: "Complete 5 unique Aspirations across the dynasty" },
      { id: "l10-wealth", group: "Milestones", label: "Reach §100,000+ household net worth" },
      { id: "l10-portraits", group: "Milestones", label: "Capture portraits for every Generation Heir" },
    ],
  },
  {
    id: "not-so-berry",
    name: "Not So Berry (NSB)",
    shortName: "Not So Berry",
    description: "10 color-themed generations with quirky traits, careers, and drama.",
    goals: [
      { id: "nsb-1", group: "Generations", label: "Gen 1: Mint — Scientist career, Chief of Mischief, complete Elements collection" },
      { id: "nsb-2", group: "Generations", label: "Gen 2: Rose — Politician career, Serial Romantic, leave someone at the altar" },
      { id: "nsb-3", group: "Generations", label: "Gen 3: Yellow — Astronaut career, Nerd Brain, visit Sixam" },
      { id: "nsb-4", group: "Generations", label: "Gen 4: Grey — Athlete career, Bodybuilder, master Parenting & Singing" },
      { id: "nsb-5", group: "Generations", label: "Gen 5: Plum — Doctor/Entertainer, Renaissance Sim, live in 3+ worlds" },
      { id: "nsb-6", group: "Generations", label: "Gen 6: Orange — Criminal career, Public Enemy, master Baking" },
      { id: "nsb-7", group: "Generations", label: "Gen 7: Pink — Business career, Bestselling Author, master Wellness" },
      { id: "nsb-8", group: "Generations", label: "Gen 8: Peach — Detective career, Friend of the World, live in a new world" },
      { id: "nsb-9", group: "Generations", label: "Gen 9: Green — Tech Guru career, Computer Whiz, master Mixology & Video Gaming" },
      { id: "nsb-10", group: "Generations", label: "Gen 10: Blue — Critic career, Super Parent, adopt a child & master Cooking" },
    ],
  },
  {
    id: "rags-to-riches",
    name: "Rags to Riches",
    shortName: "Rags to Riches",
    description: "Begin with §0 on an empty lot and build an empire without a traditional job.",
    goals: [
      { id: "rtr-1", group: "Survival", label: "Survive Week 1 starting from §0" },
      { id: "rtr-2", group: "Survival", label: "Build a starter shelter with bed, toilet, and shower" },
      { id: "rtr-3", group: "Wealth", label: "Earn §10,000 through collectibles, crafting, or gardening" },
      { id: "rtr-4", group: "Wealth", label: "Build a full furnished home worth §50,000+" },
      { id: "rtr-5", group: "Wealth", label: "Reach §100,000 liquid Simoleons" },
      { id: "rtr-6", group: "Legacy", label: "Marry and raise the next generation in the manor" },
    ],
  },
  {
    id: "custom",
    name: "Custom Challenge",
    shortName: "Custom",
    description: "Track your own rotational rules, drama arcs, or personal milestones.",
    goals: [],
  },
];

export function getChallengeRuleset(id: string | null | undefined): ChallengeRuleset {
  return (
    CHALLENGE_RULESETS.find((r) => r.id === id) ?? CHALLENGE_RULESETS[0]!
  );
}

export function createDefaultChallengeProgress(rulesetId = "legacy-10-gen"): ChallengeProgress {
  return {
    rulesetId,
    completedGoalIds: [],
    customGoals: [],
  };
}
