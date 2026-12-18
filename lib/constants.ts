/**
 * Plain enumerations shared by the app and the Zod schemas. Kept free of Zod so modules on the boot
 * path (database, defaults, body map) don't pay to construct every schema just to read a list.
 */

export const MUSCLE_IDS = [
  "neck",
  "traps",
  "front-delts",
  "side-delts",
  "rear-delts",
  "upper-chest",
  "mid-chest",
  "biceps",
  "triceps",
  "forearms",
  "upper-abs",
  "lower-abs",
  "obliques",
  "serratus",
  "lats",
  "mid-back",
  "lower-back",
  "glutes",
  "hip-flexors",
  "adductors",
  "abductors",
  "quads",
  "hamstrings",
  "calves",
  "tibialis",
] as const;

export const CATEGORIES = [
  "strength",
  "cardio",
  "hiit",
  "hyrox",
  "mobility",
  "core",
  "plyometric",
] as const;

export const EQUIPMENT = [
  "barbell",
  "dumbbell",
  "kettlebell",
  "cable",
  "machine",
  "smith-machine",
  "bodyweight",
  "band",
  "bench",
  "pull-up-bar",
  "dip-station",
  "ez-bar",
  "trap-bar",
  "landmine",
  "sled",
  "sandbag",
  "wall-ball",
  "medicine-ball",
  "rower",
  "ski-erg",
  "bike",
  "assault-bike",
  "treadmill",
  "stair-climber",
  "box",
  "battle-ropes",
  "ab-wheel",
  "jump-rope",
  "plate",
  "pool",
  "foam-roller",
] as const;

export const MOVEMENT_PATTERNS = [
  "push",
  "pull",
  "squat",
  "hinge",
  "lunge",
  "carry",
  "rotate",
  "gait",
] as const;

export const TRACKING_TYPES = [
  "weight_reps",
  "reps",
  "time",
  "distance_time",
  "distance_weight",
  "calories",
] as const;

export const SET_TYPES = ["warmup", "working", "drop", "failure", "amrap"] as const;

export const PR_TYPES = ["heaviest", "e1rm", "volume", "reps", "fastest"] as const;

export const GOALS = ["muscle", "fat-loss", "endurance", "hyrox", "general"] as const;

export const EXPERIENCE = ["beginner", "intermediate", "advanced"] as const;

export const EQUIPMENT_PRESETS = [
  "commercial-gym",
  "home-dumbbells",
  "bodyweight-only",
  "custom",
] as const;

export const ACCENTS = ["volt", "mint", "ember", "iris"] as const;
