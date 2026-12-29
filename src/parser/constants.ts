// Binary format constants, security caps, and Sims 4 domain mappings.

export const MAX_SAVE_FILE_BYTES = 256 * 1024 * 1024; // 256 MB hard cap
export const MAX_DBPF_ENTRIES = 500_000;
export const DBPF_SIZE_MASK = 0x7fff_ffff;

export const COMP_TYPE_ZLIB = 0x5a42;
export const COMP_TYPE_UNCOMPRESSED = 0x0000;

export const REFPACK_MAGIC = 0xfb;
export const REFPACK_4BYTE_SIZE_FLAG = 0x80;
export const REFPACK_MAX_DECOMP_SIZE = 100 * 1024 * 1024; // 100 MB per entry
export const REFPACK_CUMULATIVE_BUDGET = 200 * 1024 * 1024; // 200 MB per save

export const TYPE_SAVE_GAME_DATA = 0x0d;

export const MAX_PROTO_DEPTH = 32;

export const GENDER_MALE = 4096;
export const GENDER_FEMALE = 8192;

export const OCCULT_TRAIT_MAP: Record<string, string> = {
  Trait_Vampire: "vampire",
  Trait_Spellcaster: "spellcaster",
  Trait_Mermaid: "mermaid",
  Trait_Werewolf: "werewolf",
  Trait_OccultAlien: "alien",
  Trait_Servo: "servo",
  Trait_PlantSim: "plantsim",
  Trait_Ghost: "ghost",
  Trait_Alien: "alien",
  Trait_BigFoot: "bigfoot",
  Trait_Vampiric: "vampire",
};

export const PET_SPECIES_MAP: Record<string, string> = {
  Trait_Sim_Dog: "dog",
  Trait_Sim_Cat: "cat",
  Trait_Sim_Horse: "horse",
  Trait_Sim_Fox: "fox",
  Trait_Pet_Dog: "dog",
  Trait_Pet_Cat: "cat",
  Trait_Pet_Horse: "horse",
  Trait_Pet_Fox: "fox",
};

export const RELATIONSHIP_INDEX_NAMES: Record<number, string> = {
  0: "RELATIONSHIP_MOTHER",
  1: "RELATIONSHIP_FATHER",
  2: "RELATIONSHIP_MOTHERS_MOM",
  3: "RELATIONSHIP_MOTHERS_FATHER",
  4: "RELATIONSHIP_FATHERS_MOM",
  5: "RELATIONSHIP_FATHERS_FATHER",
  6: "RELATIONSHIP_NONE",
  7: "RELATIONSHIP_PARENT",
  8: "RELATIONSHIP_SIBLING",
  9: "RELATIONSHIP_SPOUSE",
  10: "RELATIONSHIP_UNUSED1",
  11: "RELATIONSHIP_UNUSED2",
  12: "RELATIONSHIP_DESCENDANT",
  13: "RELATIONSHIP_GRANDPARENT",
  14: "RELATIONSHIP_GRANDCHILD",
  15: "RELATIONSHIP_SIBLINGS_CHILDREN",
  16: "RELATIONSHIP_PARENTS_SIBLING",
  17: "RELATIONSHIP_COUSIN",
};

export const SKILL_XP_THRESHOLDS = [0, 125, 375, 750, 1250, 1875, 2625, 3500, 4500, 5625] as const;

export const META_TRAIT_PREFIXES = [
  "Trait_Hidden_",
  "Trait_Sim_",
  "Trait_Age_",
  "Trait_CAS_",
  "trait_",
  "statistics.",
  "Whim_",
] as const;

export const META_TRAIT_PATTERNS = [
  "Ghost",
  "NPC",
  "_NPC",
  "_Base",
  "_NoEffect",
  "IsWeird",
  "trait_DontInteract",
  "NoAutoSocials",
  "Aspirational",
  "EsteemLow",
  "EsteemHigh",
  "Terrified",
] as const;

export const META_TRAIT_NAME_PREFIXES = [
  "Master",
  "Reward_",
  "Skill_",
  "Track_",
  "Occult_",
] as const;

export const ALLOWED_TRAIT_CATEGORIES = new Set([
  "personality",
  "hobby",
  "lifestyle",
  "social",
  "moral",
  "bonus",
]);

export const CLOSE_FAMILY_RELATIONS = new Set([
  "RELATIONSHIP_MOTHER",
  "RELATIONSHIP_FATHER",
  "RELATIONSHIP_PARENT",
  "RELATIONSHIP_DESCENDANT",
  "RELATIONSHIP_SIBLING",
  "RELATIONSHIP_SPOUSE",
  "RELATIONSHIP_GRANDPARENT",
  "RELATIONSHIP_GRANDCHILD",
  "RELATIONSHIP_MOTHERS_MOM",
  "RELATIONSHIP_MOTHERS_FATHER",
  "RELATIONSHIP_FATHERS_MOM",
  "RELATIONSHIP_FATHERS_FATHER",
  "RELATIONSHIP_SIBLINGS_CHILDREN",
  "RELATIONSHIP_PARENTS_SIBLING",
  "RELATIONSHIP_COUSIN",
]);

export const FAMILY_REL_BITS = new Set([
  "Romantic Married",
  "Romantic Married Newly Wed",
  "Romantic Renewing Vows",
  "Romantic Significant Other",
  "Romantic Engaged",
  "Romantic Getting Married",
  "Romantic Promised",
  "Family Husband Wife",
  "Family Parent",
  "Family Son Daughter",
  "Family Brother Sister",
  "Family Grandparent",
  "Family Grandchild",
  "Family Aunt Uncle",
  "Family Cousin",
  "Family Niece Nephew",
  "Family Step Sibling",
  "Adopted By Sim",
  "Adopted Sim",
]);
