import type { Muscle, MuscleId } from "@/lib/schemas";

/**
 * Muscle taxonomy. `svgRegionIds` are the ids of the <path> groups in the body map
 * (front view prefixed `f-`, back view prefixed `b-`).
 * Order here is the logical keyboard (Tab) order: top to bottom, front then back.
 */
export const MUSCLES: Muscle[] = [
  {
    id: "neck",
    name: "Neck",
    group: "Neck",
    view: "both",
    size: "small",
    svgRegionIds: ["f-neck", "b-neck"],
  },
  {
    id: "traps",
    name: "Traps",
    group: "Back",
    view: "both",
    size: "large",
    svgRegionIds: ["f-traps", "b-traps"],
  },
  {
    id: "front-delts",
    name: "Front delts",
    group: "Shoulders",
    view: "front",
    size: "small",
    svgRegionIds: ["f-front-delts"],
  },
  {
    id: "side-delts",
    name: "Side delts",
    group: "Shoulders",
    view: "both",
    size: "small",
    svgRegionIds: ["f-side-delts", "b-side-delts"],
  },
  {
    id: "rear-delts",
    name: "Rear delts",
    group: "Shoulders",
    view: "back",
    size: "small",
    svgRegionIds: ["b-rear-delts"],
  },
  {
    id: "upper-chest",
    name: "Upper chest",
    group: "Chest",
    view: "front",
    size: "large",
    svgRegionIds: ["f-upper-chest"],
  },
  {
    id: "mid-chest",
    name: "Mid/lower chest",
    group: "Chest",
    view: "front",
    size: "large",
    svgRegionIds: ["f-mid-chest"],
  },
  {
    id: "biceps",
    name: "Biceps",
    group: "Arms",
    view: "front",
    size: "small",
    svgRegionIds: ["f-biceps"],
  },
  {
    id: "triceps",
    name: "Triceps",
    group: "Arms",
    view: "back",
    size: "small",
    svgRegionIds: ["b-triceps"],
  },
  {
    id: "forearms",
    name: "Forearms",
    group: "Arms",
    view: "both",
    size: "small",
    svgRegionIds: ["f-forearms", "b-forearms"],
  },
  {
    id: "serratus",
    name: "Serratus",
    group: "Core",
    view: "front",
    size: "small",
    svgRegionIds: ["f-serratus"],
  },
  {
    id: "upper-abs",
    name: "Upper abs",
    group: "Core",
    view: "front",
    size: "small",
    svgRegionIds: ["f-upper-abs"],
  },
  {
    id: "lower-abs",
    name: "Lower abs",
    group: "Core",
    view: "front",
    size: "small",
    svgRegionIds: ["f-lower-abs"],
  },
  {
    id: "obliques",
    name: "Obliques",
    group: "Core",
    view: "both",
    size: "small",
    svgRegionIds: ["f-obliques", "b-obliques"],
  },
  {
    id: "lats",
    name: "Lats",
    group: "Back",
    view: "back",
    size: "large",
    svgRegionIds: ["b-lats"],
  },
  {
    id: "mid-back",
    name: "Mid-back (rhomboids)",
    group: "Back",
    view: "back",
    size: "large",
    svgRegionIds: ["b-mid-back"],
  },
  {
    id: "lower-back",
    name: "Lower back (erectors)",
    group: "Back",
    view: "back",
    size: "large",
    svgRegionIds: ["b-lower-back"],
  },
  {
    id: "hip-flexors",
    name: "Hip flexors",
    group: "Hips",
    view: "front",
    size: "small",
    svgRegionIds: ["f-hip-flexors"],
  },
  {
    id: "glutes",
    name: "Glutes",
    group: "Hips",
    view: "back",
    size: "large",
    svgRegionIds: ["b-glutes"],
  },
  {
    id: "abductors",
    name: "Abductors",
    group: "Hips",
    view: "both",
    size: "small",
    svgRegionIds: ["f-abductors", "b-abductors"],
  },
  {
    id: "adductors",
    name: "Adductors",
    group: "Legs",
    view: "both",
    size: "large",
    svgRegionIds: ["f-adductors", "b-adductors"],
  },
  {
    id: "quads",
    name: "Quads",
    group: "Legs",
    view: "front",
    size: "large",
    svgRegionIds: ["f-quads"],
  },
  {
    id: "hamstrings",
    name: "Hamstrings",
    group: "Legs",
    view: "back",
    size: "large",
    svgRegionIds: ["b-hamstrings"],
  },
  {
    id: "calves",
    name: "Calves",
    group: "Legs",
    view: "both",
    size: "small",
    svgRegionIds: ["f-calves", "b-calves"],
  },
  {
    id: "tibialis",
    name: "Tibialis",
    group: "Legs",
    view: "front",
    size: "small",
    svgRegionIds: ["f-tibialis"],
  },
];

export const MUSCLE_BY_ID: Record<MuscleId, Muscle> = Object.fromEntries(
  MUSCLES.map((m) => [m.id, m]),
) as Record<MuscleId, Muscle>;

export const MUSCLE_GROUPS = [
  "Shoulders",
  "Chest",
  "Arms",
  "Core",
  "Back",
  "Hips",
  "Legs",
  "Neck",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export function musclesInGroup(group: string): MuscleId[] {
  return MUSCLES.filter((m) => m.group === group).map((m) => m.id);
}

export const PUSH_MUSCLES: MuscleId[] = [
  "front-delts",
  "side-delts",
  "upper-chest",
  "mid-chest",
  "triceps",
];
export const PULL_MUSCLES: MuscleId[] = [
  "rear-delts",
  "biceps",
  "lats",
  "mid-back",
  "traps",
  "forearms",
];
export const UPPER_MUSCLES: MuscleId[] = [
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
  "lats",
  "mid-back",
];
export const LOWER_MUSCLES: MuscleId[] = [
  "glutes",
  "hip-flexors",
  "adductors",
  "abductors",
  "quads",
  "hamstrings",
  "calves",
  "tibialis",
];
