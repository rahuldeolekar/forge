import type { RoutineBlock } from "@/lib/schemas";

/** A routine template item before ids are assigned. */
export interface TItem {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  durationSec?: number;
  distanceM?: number;
  perSide?: boolean;
  notes?: string;
}
export interface TBlock {
  type: RoutineBlock["type"];
  rounds?: number;
  label?: string;
  items: TItem[];
}
export interface RoutineTemplate {
  key: string;
  name: string;
  description: string;
  colour: string;
  blocks: TBlock[];
}
export interface ProgramTemplate {
  key: string;
  name: string;
  description: string;
  weeks: number;
  /** Day index (Mon = 0) → routine template key. */
  schedule: Record<number, string>;
  routines: RoutineTemplate[];
  /** Deload every Nth week (0 = none). */
  deloadEvery: number;
  focus?: (week: number) => string | undefined;
  tag: string;
}

// Helpers: s = single exercise, ss = superset, c = circuit
const s = (
  exerciseId: string,
  sets: number,
  repMin: number,
  repMax: number,
  restSec: number,
  extra: Partial<TItem> = {},
): TBlock => ({
  type: "single",
  items: [{ exerciseId, sets, repMin, repMax, restSec, ...extra }],
});
const i = (
  exerciseId: string,
  sets: number,
  repMin: number,
  repMax: number,
  restSec: number,
  extra: Partial<TItem> = {},
): TItem => ({
  exerciseId,
  sets,
  repMin,
  repMax,
  restSec,
  ...extra,
});
const ss = (label: string, ...items: TItem[]): TBlock => ({ type: "superset", label, items });
const c = (label: string, rounds: number, ...items: TItem[]): TBlock => ({
  type: "circuit",
  label,
  rounds,
  items,
});

const T = (
  key: string,
  name: string,
  colour: string,
  description: string,
  blocks: TBlock[],
): RoutineTemplate => ({
  key,
  name,
  colour,
  description,
  blocks,
});

/* ------------------------------------------------------------------ */
/* Appendix A — the owner's starter plan                               */
/* ------------------------------------------------------------------ */
// Default rest: 2–3 min on the first lift (150 s), 60–90 s on the rest (75 s).

const starterPush = T(
  "starter-push",
  "Push Day",
  "#C6FF3D",
  "Chest, shoulders and triceps, with an abs finisher.",
  [
    s("barbell-bench-press", 4, 6, 8, 150),
    s("incline-dumbbell-press", 3, 8, 10, 75),
    s("overhead-press", 3, 8, 10, 75),
    s("cable-fly", 3, 12, 15, 75),
    s("lateral-raise", 3, 15, 15, 60),
    s("rope-pushdown", 3, 10, 12, 60),
    ss("Abs", i("hanging-knee-raise", 3, 10, 10, 60), i("plank", 2, 0, 0, 60, { durationSec: 45 })),
  ],
);
const starterPull = T(
  "starter-pull",
  "Pull Day",
  "#3DE0FF",
  "Back and biceps built around the deadlift.",
  [
    s("deadlift", 4, 5, 5, 180),
    s("pull-up", 4, 5, 12, 120, { notes: "Near-max reps: stop 1–2 reps short of failure" }),
    s("seated-cable-row", 3, 10, 10, 75),
    s("close-grip-lat-pulldown", 3, 10, 12, 75),
    s("face-pull", 3, 15, 15, 60),
    s("hammer-curl", 3, 10, 12, 60),
    ss("Abs", i("dead-bug", 3, 10, 10, 45), i("pallof-press", 3, 10, 10, 45, { perSide: true })),
  ],
);
const starterLegs = T("starter-legs", "Leg Day", "#FF8A3D", "Squat, hinge, glutes and calves.", [
  s("back-squat", 4, 6, 8, 150),
  s("romanian-deadlift", 3, 8, 10, 90),
  s("leg-press", 3, 10, 12, 75),
  s("barbell-hip-thrust", 3, 10, 10, 75),
  s("lying-leg-curl", 3, 12, 12, 60),
  s("standing-calf-raise", 3, 15, 15, 60),
  ss(
    "Abs",
    i("ab-wheel-rollout", 3, 8, 8, 60),
    i("side-plank", 2, 0, 0, 45, { durationSec: 30, perSide: true }),
  ),
]);
const starterFull = T(
  "starter-full",
  "Full Body + Hyrox Finisher",
  "#A98BFF",
  "Full-body strength, then a Hyrox-style engine finisher.",
  [
    s("landmine-press", 3, 8, 10, 90, { perSide: true }),
    s("chest-supported-t-bar-row", 3, 10, 10, 75),
    s("bulgarian-split-squat", 3, 8, 8, 75, { perSide: true }),
    s("kettlebell-swing", 3, 15, 15, 60),
    s("farmers-carry", 3, 0, 0, 75, { distanceM: 40 }),
    c(
      "Finisher",
      3,
      i("wall-balls", 3, 10, 10, 0),
      i("burpee", 3, 10, 10, 0),
      i("rowing", 3, 0, 0, 90, { distanceM: 200 }),
    ),
    ss(
      "Abs",
      i("cable-crunch", 3, 12, 12, 45),
      i("mountain-climber", 2, 0, 0, 45, { durationSec: 30 }),
    ),
  ],
);

/* ------------------------------------------------------------------ */
/* Push / Pull / Legs                                                  */
/* ------------------------------------------------------------------ */

const pplPush = T(
  "ppl-push",
  "PPL · Push",
  "#C6FF3D",
  "Pressing strength plus shoulder and triceps volume.",
  [
    s("barbell-bench-press", 4, 5, 8, 150),
    s("seated-dumbbell-shoulder-press", 3, 8, 10, 90),
    s("incline-dumbbell-press", 3, 8, 12, 90),
    s("cable-lateral-raise", 3, 12, 15, 60, { perSide: true }),
    ss(
      "Triceps",
      i("rope-pushdown", 3, 10, 12, 45),
      i("overhead-cable-triceps-extension", 3, 10, 12, 60),
    ),
  ],
);
const pplPull = T(
  "ppl-pull",
  "PPL · Pull",
  "#3DE0FF",
  "Vertical and horizontal pulling, rear delts and biceps.",
  [
    s("pull-up", 4, 5, 10, 120),
    s("barbell-row", 4, 6, 10, 120),
    s("lat-pulldown", 3, 10, 12, 75),
    s("face-pull", 3, 12, 15, 60),
    ss("Arms", i("incline-dumbbell-curl", 3, 10, 12, 45), i("hammer-curl", 3, 10, 12, 60)),
  ],
);
const pplLegs = T("ppl-legs", "PPL · Legs", "#FF8A3D", "Quads, hamstrings, glutes and calves.", [
  s("back-squat", 4, 5, 8, 180),
  s("romanian-deadlift", 3, 8, 10, 120),
  s("bulgarian-split-squat", 3, 8, 10, 90, { perSide: true }),
  s("leg-extension", 3, 12, 15, 60),
  s("seated-leg-curl", 3, 10, 12, 60),
  s("standing-calf-raise", 4, 10, 15, 60),
]);

/* ------------------------------------------------------------------ */
/* Upper / Lower                                                       */
/* ------------------------------------------------------------------ */

const upperA = T("ul-upper-a", "Upper A", "#C6FF3D", "Strength-focused upper day.", [
  s("barbell-bench-press", 4, 4, 6, 180),
  s("barbell-row", 4, 6, 8, 150),
  s("overhead-press", 3, 6, 8, 120),
  s("pull-up", 3, 6, 10, 120),
  ss("Arms", i("ez-bar-curl", 3, 8, 12, 45), i("skull-crusher", 3, 8, 12, 60)),
]);
const lowerA = T("ul-lower-a", "Lower A", "#FF8A3D", "Squat-focused lower day.", [
  s("back-squat", 4, 4, 6, 180),
  s("romanian-deadlift", 3, 6, 8, 150),
  s("walking-lunge", 3, 10, 12, 90),
  s("lying-leg-curl", 3, 10, 12, 60),
  s("standing-calf-raise", 4, 10, 12, 60),
  s("hanging-leg-raise", 3, 8, 12, 60),
]);
const upperB = T("ul-upper-b", "Upper B", "#3DE0FF", "Hypertrophy-focused upper day.", [
  s("incline-dumbbell-press", 4, 8, 10, 120),
  s("chest-supported-dumbbell-row", 4, 8, 10, 120),
  s("seated-dumbbell-shoulder-press", 3, 8, 12, 90),
  s("lat-pulldown", 3, 10, 12, 90),
  ss("Shoulders", i("lateral-raise", 3, 12, 15, 45), i("rear-delt-fly", 3, 12, 15, 60)),
]);
const lowerB = T("ul-lower-b", "Lower B", "#A98BFF", "Hinge-focused lower day.", [
  s("deadlift", 3, 3, 5, 180),
  s("leg-press", 3, 10, 12, 120),
  s("barbell-hip-thrust", 3, 8, 12, 90),
  s("leg-extension", 3, 12, 15, 60),
  s("seated-calf-raise", 3, 12, 15, 60),
  s("cable-crunch", 3, 10, 15, 60),
]);

/* ------------------------------------------------------------------ */
/* Full body 3x                                                        */
/* ------------------------------------------------------------------ */

const fbA = T("fb-a", "Full Body A", "#C6FF3D", "Squat, bench, row.", [
  s("back-squat", 3, 5, 8, 150),
  s("barbell-bench-press", 3, 5, 8, 150),
  s("seated-cable-row", 3, 8, 12, 90),
  s("lateral-raise", 2, 12, 15, 60),
  s("plank", 2, 0, 0, 60, { durationSec: 45 }),
]);
const fbB = T("fb-b", "Full Body B", "#3DE0FF", "Deadlift, press, pull-up.", [
  s("deadlift", 3, 4, 6, 180),
  s("overhead-press", 3, 6, 8, 120),
  s("pull-up", 3, 6, 10, 120),
  s("walking-lunge", 2, 10, 12, 90),
  s("dead-bug", 2, 10, 10, 45),
]);
const fbC = T("fb-c", "Full Body C", "#FF8A3D", "Front squat, incline, rows and carries.", [
  s("front-squat", 3, 6, 8, 150),
  s("incline-dumbbell-press", 3, 8, 10, 90),
  s("dumbbell-row", 3, 8, 10, 75, { perSide: true }),
  s("barbell-hip-thrust", 3, 8, 12, 90),
  s("farmers-carry", 3, 0, 0, 75, { distanceM: 40 }),
]);

/* ------------------------------------------------------------------ */
/* Hyrox 12-week prep                                                  */
/* ------------------------------------------------------------------ */

const hxStrength = T(
  "hx-strength",
  "Hyrox · Strength",
  "#C6FF3D",
  "Strength that transfers to the sleds, lunges and wall balls.",
  [
    s("back-squat", 4, 5, 6, 150),
    s("trap-bar-deadlift", 3, 5, 6, 150),
    s("walking-lunge", 3, 12, 12, 90),
    s("push-press", 3, 6, 8, 120),
    s("seated-cable-row", 3, 10, 12, 75),
    s("farmers-carry", 3, 0, 0, 90, { distanceM: 50 }),
  ],
);
const hxEngine = T(
  "hx-engine",
  "Hyrox · Engine",
  "#3DE0FF",
  "Erg and run intervals at race effort.",
  [
    s("ski-erg-intervals", 1, 0, 0, 120, {
      durationSec: 600,
      notes: "e.g. 5 × 250 m at goal pace, 60 s easy",
    }),
    s("row-intervals", 1, 0, 0, 120, {
      durationSec: 600,
      notes: "e.g. 5 × 250 m at goal pace, 60 s easy",
    }),
    s("interval-run", 4, 0, 0, 120, { distanceM: 1000, notes: "1 km reps at goal race pace" }),
  ],
);
const hxStations = T(
  "hx-stations",
  "Hyrox · Station Practice",
  "#FF8A3D",
  "Practise every station under fatigue.",
  [
    c(
      "Station circuit",
      3,
      i("compromised-run", 3, 0, 0, 0, { distanceM: 500 }),
      i("sled-push", 3, 0, 0, 0, { distanceM: 25 }),
      i("sled-pull", 3, 0, 0, 0, { distanceM: 25 }),
      i("burpee-broad-jump", 3, 0, 0, 0, { distanceM: 20 }),
      i("sandbag-lunges", 3, 0, 0, 0, { distanceM: 25 }),
      i("wall-balls", 3, 20, 25, 120),
    ),
  ],
);
const hxLong = T(
  "hx-long",
  "Hyrox · Long Aerobic",
  "#A98BFF",
  "Easy aerobic volume to build your engine.",
  [
    s("long-run", 1, 0, 0, 0, { distanceM: 10000, notes: "Conversational pace" }),
    s("hip-90-90", 2, 8, 8, 30),
    s("couch-stretch", 2, 0, 0, 30, { durationSec: 60, perSide: true }),
  ],
);

/* ------------------------------------------------------------------ */
/* 5k improvement                                                      */
/* ------------------------------------------------------------------ */

const fkEasy = T("5k-easy", "5k · Easy Run", "#3DE0FF", "Zone 2, conversational pace.", [
  s("easy-run", 1, 0, 0, 0, { distanceM: 5000 }),
  s("single-leg-calf-raise", 2, 12, 15, 45, { perSide: true }),
]);
const fkIntervals = T(
  "5k-intervals",
  "5k · Intervals",
  "#C6FF3D",
  "Speed at or faster than goal 5k pace.",
  [
    s("easy-run", 1, 0, 0, 0, { distanceM: 2000, notes: "Warm-up" }),
    s("interval-run", 6, 0, 0, 120, {
      distanceM: 800,
      notes: "At 5k goal pace, 2 min jog between",
    }),
    s("easy-run", 1, 0, 0, 0, { distanceM: 1500, notes: "Cool-down" }),
  ],
);
const fkTempo = T("5k-tempo", "5k · Tempo", "#FF8A3D", "Comfortably hard, sustained effort.", [
  s("easy-run", 1, 0, 0, 0, { distanceM: 2000, notes: "Warm-up" }),
  s("tempo-run", 1, 0, 0, 0, { distanceM: 4000 }),
  s("easy-run", 1, 0, 0, 0, { distanceM: 1000, notes: "Cool-down" }),
]);
const fkLong = T("5k-long", "5k · Long Run", "#A98BFF", "Build aerobic endurance.", [
  s("long-run", 1, 0, 0, 0, { distanceM: 8000 }),
  s("hill-repeats", 4, 0, 0, 90, { durationSec: 30, notes: "Optional strides on a gentle hill" }),
]);

const hyroxFocus = (w: number) =>
  w <= 4
    ? "Base: build strength and aerobic volume"
    : w <= 8
      ? "Build: race-pace intervals and station work"
      : w <= 11
        ? "Peak: race simulations and compromised runs"
        : "Taper: lower volume, stay sharp";

export const PROGRAM_TEMPLATES: ProgramTemplate[] = [
  {
    key: "starter",
    tag: "Recommended",
    name: "Starter Plan (Push / Pull / Legs / Full + Hyrox)",
    description:
      "A 4-day plan mixing strength with a Hyrox finisher. Rest 2–3 min on the first lift, 60–90 s on the rest. Every 4th week is a deload (−10% weight, −1 set).",
    weeks: 8,
    deloadEvery: 4,
    schedule: { 0: "starter-push", 1: "starter-pull", 3: "starter-legs", 4: "starter-full" },
    routines: [starterPush, starterPull, starterLegs, starterFull],
  },
  {
    key: "ppl",
    tag: "Muscle",
    name: "Push / Pull / Legs",
    weeks: 8,
    deloadEvery: 4,
    description:
      "Six days, each muscle twice a week. Best for intermediate lifters chasing size and strength.",
    schedule: {
      0: "ppl-push",
      1: "ppl-pull",
      2: "ppl-legs",
      3: "ppl-push",
      4: "ppl-pull",
      5: "ppl-legs",
    },
    routines: [pplPush, pplPull, pplLegs],
  },
  {
    key: "upper-lower",
    tag: "Strength",
    name: "Upper / Lower",
    weeks: 8,
    deloadEvery: 4,
    description: "Four days alternating strength and hypertrophy emphasis. A great all-rounder.",
    schedule: { 0: "ul-upper-a", 1: "ul-lower-a", 3: "ul-upper-b", 4: "ul-lower-b" },
    routines: [upperA, lowerA, upperB, lowerB],
  },
  {
    key: "full-body",
    tag: "Beginner",
    name: "Full Body 3×",
    weeks: 8,
    deloadEvery: 4,
    description: "Three full-body sessions a week. Simple, effective and easy to recover from.",
    schedule: { 0: "fb-a", 2: "fb-b", 4: "fb-c" },
    routines: [fbA, fbB, fbC],
  },
  {
    key: "hyrox-12",
    tag: "Hyrox",
    name: "Hyrox 12-Week Prep",
    weeks: 12,
    deloadEvery: 4,
    focus: hyroxFocus,
    description:
      "Strength, engine, station practice and aerobic volume, building to race simulations. Weeks 4 and 8 are lighter; week 12 is a taper.",
    schedule: { 0: "hx-strength", 1: "hx-engine", 3: "hx-stations", 5: "hx-long" },
    routines: [hxStrength, hxEngine, hxStations, hxLong],
  },
  {
    key: "5k",
    tag: "Running",
    name: "5k Improvement",
    weeks: 8,
    deloadEvery: 4,
    description:
      "Four runs a week: easy, intervals, tempo and long. Builds speed on an aerobic base.",
    schedule: { 0: "5k-easy", 1: "5k-intervals", 3: "5k-tempo", 5: "5k-long" },
    routines: [fkEasy, fkIntervals, fkTempo, fkLong],
  },
];

export function findProgramTemplate(key: string): ProgramTemplate | undefined {
  return PROGRAM_TEMPLATES.find((p) => p.key === key);
}

/** Optional baseline first sets from Appendix A (kg). */
export const STARTER_BASELINES: { exerciseId: string; weightKg: number; reps: number }[] = [
  { exerciseId: "deadlift", weightKg: 100, reps: 5 },
  { exerciseId: "barbell-bench-press", weightKg: 62.5, reps: 8 },
  { exerciseId: "back-squat", weightKg: 75, reps: 8 },
];
