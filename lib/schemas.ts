import { z } from "zod";

// Never let Zod probe for eval (`new Function`): the Content Security Policy forbids it, and the
// probe alone shows up as a CSP issue in the browser. Jitless parsing is fast enough for our sizes.
z.config({ jitless: true });

/* ------------------------------------------------------------------ */
/* Enumerations                                                        */
/* ------------------------------------------------------------------ */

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
export const muscleIdSchema = z.enum(MUSCLE_IDS);
export type MuscleId = z.infer<typeof muscleIdSchema>;

export const CATEGORIES = [
  "strength",
  "cardio",
  "hiit",
  "hyrox",
  "mobility",
  "core",
  "plyometric",
] as const;
export const categorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof categorySchema>;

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
export const equipmentSchema = z.enum(EQUIPMENT);
export type Equipment = z.infer<typeof equipmentSchema>;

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
export const movementPatternSchema = z.enum(MOVEMENT_PATTERNS);
export type MovementPattern = z.infer<typeof movementPatternSchema>;

export const TRACKING_TYPES = [
  "weight_reps",
  "reps",
  "time",
  "distance_time",
  "distance_weight",
  "calories",
] as const;
export const trackingTypeSchema = z.enum(TRACKING_TYPES);
export type TrackingType = z.infer<typeof trackingTypeSchema>;

export const SET_TYPES = ["warmup", "working", "drop", "failure", "amrap"] as const;
export const setTypeSchema = z.enum(SET_TYPES);
export type SetType = z.infer<typeof setTypeSchema>;

export const PR_TYPES = ["heaviest", "e1rm", "volume", "reps", "fastest"] as const;
export const prTypeSchema = z.enum(PR_TYPES);
export type PRType = z.infer<typeof prTypeSchema>;

export const GOALS = ["muscle", "fat-loss", "endurance", "hyrox", "general"] as const;
export const goalSchema = z.enum(GOALS);
export type Goal = z.infer<typeof goalSchema>;

export const EXPERIENCE = ["beginner", "intermediate", "advanced"] as const;
export const experienceSchema = z.enum(EXPERIENCE);
export type Experience = z.infer<typeof experienceSchema>;

export const EQUIPMENT_PRESETS = [
  "commercial-gym",
  "home-dumbbells",
  "bodyweight-only",
  "custom",
] as const;
export const equipmentPresetSchema = z.enum(EQUIPMENT_PRESETS);
export type EquipmentPreset = z.infer<typeof equipmentPresetSchema>;

export const ACCENTS = ["volt", "mint", "ember", "iris"] as const;
export const accentSchema = z.enum(ACCENTS);
export type Accent = z.infer<typeof accentSchema>;

/* ------------------------------------------------------------------ */
/* Base record                                                         */
/* ------------------------------------------------------------------ */

export const baseRecordSchema = z.object({
  id: z.string().min(1).max(100),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().optional(),
});
export type BaseRecord = z.infer<typeof baseRecordSchema>;

/* ------------------------------------------------------------------ */
/* Muscle taxonomy                                                     */
/* ------------------------------------------------------------------ */

export const muscleSchema = z.object({
  id: muscleIdSchema,
  name: z.string(),
  group: z.string(),
  view: z.enum(["front", "back", "both"]),
  size: z.enum(["large", "small"]),
  svgRegionIds: z.array(z.string()),
});
export type Muscle = z.infer<typeof muscleSchema>;

/* ------------------------------------------------------------------ */
/* Exercise                                                            */
/* ------------------------------------------------------------------ */

export const exerciseSeedSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(80),
  aliases: z.array(z.string()),
  category: categorySchema,
  equipment: z.array(equipmentSchema).min(1),
  primaryMuscles: z.array(muscleIdSchema).min(1),
  secondaryMuscles: z.array(muscleIdSchema),
  movementPattern: movementPatternSchema,
  mechanic: z.enum(["compound", "isolation"]),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  trackingType: trackingTypeSchema,
  formCues: z.array(z.string().min(5)).min(3).max(5),
  commonMistakes: z.array(z.string().min(5)).min(2).max(3),
  setup: z.string().min(10),
  breathing: z.string().min(10),
  safetyNotes: z.string().min(10),
  substitutes: z.array(z.string()).min(2).max(4),
  metValue: z.number().min(1).max(20),
  mediaUrl: z.string().url().optional(),
  isCustom: z.boolean(),
  /** Logged per side/arm/leg (e.g. Bulgarian split squat). */
  perSide: z.boolean().optional(),
  /** One of the eight official Hyrox race stations. */
  hyroxStation: z.boolean().optional(),
});
export type ExerciseSeed = z.infer<typeof exerciseSeedSchema>;

export const exerciseSchema = baseRecordSchema.extend(exerciseSeedSchema.shape).extend({
  // Custom exercises may be lighter on content than seeds.
  formCues: z.array(z.string()).max(8),
  commonMistakes: z.array(z.string()).max(8),
  setup: z.string(),
  breathing: z.string(),
  safetyNotes: z.string(),
  substitutes: z.array(z.string()).max(8),
  id: z.string().min(1).max(100),
});
export type Exercise = z.infer<typeof exerciseSchema>;

/* ------------------------------------------------------------------ */
/* Favourites, routines, programs                                      */
/* ------------------------------------------------------------------ */

export const favouriteListSchema = baseRecordSchema.extend({
  name: z.string().min(1).max(60),
  emoji: z.string().max(8),
  colour: z.string().max(20),
  exerciseIds: z.array(z.string()),
});
export type FavouriteList = z.infer<typeof favouriteListSchema>;

export const routineItemSchema = z.object({
  id: z.string(),
  exerciseId: z.string(),
  sets: z.number().int().min(1).max(20),
  repMin: z.number().int().min(0).max(200),
  repMax: z.number().int().min(0).max(200),
  targetWeightKg: z.number().min(0).max(1000).optional(),
  targetRpe: z.number().min(1).max(10).optional(),
  restSec: z.number().int().min(0).max(900),
  durationSec: z.number().int().min(0).max(86400).optional(),
  distanceM: z.number().min(0).max(100000).optional(),
  perSide: z.boolean().optional(),
  notes: z.string().max(500).optional(),
});
export type RoutineItem = z.infer<typeof routineItemSchema>;

export const routineBlockSchema = z.object({
  id: z.string(),
  type: z.enum(["single", "superset", "circuit"]),
  rounds: z.number().int().min(1).max(20).optional(),
  label: z.string().max(40).optional(),
  items: z.array(routineItemSchema).min(1),
});
export type RoutineBlock = z.infer<typeof routineBlockSchema>;

export const routineSchema = baseRecordSchema.extend({
  name: z.string().min(1).max(80),
  description: z.string().max(500),
  colour: z.string().max(20),
  scheduledDays: z.array(z.number().int().min(0).max(6)),
  blocks: z.array(routineBlockSchema),
  programId: z.string().optional(),
  templateKey: z.string().optional(),
});
export type Routine = z.infer<typeof routineSchema>;

export const programWeekSchema = z.object({
  index: z.number().int().min(0),
  deload: z.boolean(),
  focus: z.string().max(120).optional(),
  days: z.array(z.object({ day: z.number().int().min(0).max(6), routineId: z.string() })),
});
export type ProgramWeek = z.infer<typeof programWeekSchema>;

export const programSchema = baseRecordSchema.extend({
  name: z.string().min(1).max(80),
  description: z.string().max(800),
  weeks: z.array(programWeekSchema),
  templateKey: z.string().optional(),
  startedAt: z.number().optional(),
  active: z.boolean(),
});
export type Program = z.infer<typeof programSchema>;

/* ------------------------------------------------------------------ */
/* Sessions + sets                                                     */
/* ------------------------------------------------------------------ */

export const readinessSchema = z.object({
  sleep: z.number().int().min(1).max(5),
  energy: z.number().int().min(1).max(5),
  soreness: z.number().int().min(1).max(5),
});
export type Readiness = z.infer<typeof readinessSchema>;

export const liveSetSchema = z.object({
  id: z.string(),
  setType: setTypeSchema,
  weightKg: z.number().min(0).max(1000),
  reps: z.number().int().min(0).max(1000),
  rpe: z.number().min(1).max(10).optional(),
  durationSec: z.number().min(0).optional(),
  distanceM: z.number().min(0).optional(),
  calories: z.number().min(0).optional(),
  heartRateAvg: z.number().min(30).max(250).optional(),
  note: z.string().max(300).optional(),
  done: z.boolean(),
  completedAt: z.number().optional(),
  setLogId: z.string().optional(),
  prs: z.array(prTypeSchema).optional(),
});
export type LiveSet = z.infer<typeof liveSetSchema>;

export const liveExerciseSchema = z.object({
  id: z.string(),
  exerciseId: z.string(),
  blockId: z.string(),
  blockType: z.enum(["single", "superset", "circuit"]),
  repMin: z.number().int(),
  repMax: z.number().int(),
  restSec: z.number().int(),
  targetRpe: z.number().optional(),
  notes: z.string().optional(),
  skipped: z.boolean().optional(),
  sets: z.array(liveSetSchema),
});
export type LiveExercise = z.infer<typeof liveExerciseSchema>;

export const cardioDetailsSchema = z.object({
  activity: z.string().max(60),
  routeNotes: z.string().max(1000).optional(),
});

export const sessionSchema = baseRecordSchema.extend({
  name: z.string().max(100),
  kind: z.enum(["strength", "cardio", "interval", "hyrox"]),
  status: z.enum(["active", "completed", "discarded"]),
  routineId: z.string().optional(),
  startedAt: z.number(),
  endedAt: z.number().optional(),
  notes: z.string().max(2000).optional(),
  readiness: readinessSchema.optional(),
  perceivedEffort: z.number().min(1).max(10).optional(),
  live: z.array(liveExerciseSchema).optional(),
  currentIndex: z.number().int().optional(),
  cardio: cardioDetailsSchema.optional(),
  caloriesEst: z.number().optional(),
});
export type Session = z.infer<typeof sessionSchema>;

export const setLogSchema = baseRecordSchema.extend({
  sessionId: z.string(),
  exerciseId: z.string(),
  order: z.number().int().min(0),
  setIndex: z.number().int().min(0),
  setType: setTypeSchema,
  weight: z.number().min(0).max(1000),
  unit: z.enum(["kg", "lb"]),
  reps: z.number().int().min(0).max(1000),
  rpe: z.number().min(1).max(10).optional(),
  durationSec: z.number().min(0).optional(),
  distanceM: z.number().min(0).optional(),
  calories: z.number().min(0).optional(),
  heartRateAvg: z.number().min(30).max(250).optional(),
  note: z.string().max(300).optional(),
  completedAt: z.number(),
  prs: z.array(prTypeSchema),
});
/** `weight` is always stored in kilograms; `unit` records what the user entered in. */
export type SetLog = z.infer<typeof setLogSchema>;

/* ------------------------------------------------------------------ */
/* Body, records, Hyrox, achievements                                  */
/* ------------------------------------------------------------------ */

export const measurementsSchema = z.object({
  chest: z.number().min(0).max(300).optional(),
  waist: z.number().min(0).max(300).optional(),
  hips: z.number().min(0).max(300).optional(),
  arm: z.number().min(0).max(300).optional(),
  thigh: z.number().min(0).max(300).optional(),
});

export const bodyMetricSchema = baseRecordSchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weightKg: z.number().min(20).max(400).optional(),
  bodyFatPct: z.number().min(1).max(70).optional(),
  measurements: measurementsSchema.optional(),
  photoBlobId: z.string().optional(),
});
export type BodyMetric = z.infer<typeof bodyMetricSchema>;

export const personalRecordSchema = baseRecordSchema.extend({
  exerciseId: z.string(),
  type: prTypeSchema,
  value: z.number(),
  weightKg: z.number().optional(),
  reps: z.number().optional(),
  setLogId: z.string(),
  sessionId: z.string(),
  date: z.number(),
});
export type PersonalRecord = z.infer<typeof personalRecordSchema>;

export const hyroxSplitSchema = z.object({
  key: z.string(),
  label: z.string(),
  kind: z.enum(["run", "station", "roxzone"]),
  ms: z.number().min(0),
});
export type HyroxSplit = z.infer<typeof hyroxSplitSchema>;

export const hyroxSimulationSchema = baseRecordSchema.extend({
  date: z.number(),
  division: z.string(),
  splits: z.array(hyroxSplitSchema),
  totalMs: z.number().min(0),
  notes: z.string().max(1000).optional(),
});
export type HyroxSimulation = z.infer<typeof hyroxSimulationSchema>;

export const achievementSchema = baseRecordSchema.extend({
  key: z.string(),
  unlockedAt: z.number(),
  seen: z.boolean().optional(),
});
export type Achievement = z.infer<typeof achievementSchema>;

/* ------------------------------------------------------------------ */
/* Coach                                                               */
/* ------------------------------------------------------------------ */

export const proposedRoutineItemSchema = z.object({
  exerciseId: z.string(),
  sets: z.number().int().min(1).max(10),
  repMin: z.number().int().min(1).max(100),
  repMax: z.number().int().min(1).max(100),
  restSec: z.number().int().min(15).max(600),
  targetRpe: z.number().min(5).max(10).optional(),
  notes: z.string().max(200).optional(),
});

export const coachActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("propose_routine"),
    name: z.string().min(1).max(80),
    description: z.string().max(400).optional(),
    items: z.array(proposedRoutineItemSchema).min(1).max(15),
  }),
  z.object({
    type: z.literal("add_to_favourites"),
    exerciseIds: z.array(z.string()).min(1).max(20),
    listName: z.string().min(1).max(60),
  }),
  z.object({
    type: z.literal("suggest_substitute"),
    fromExerciseId: z.string(),
    toExerciseId: z.string(),
    reason: z.string().max(300),
  }),
  z.object({
    type: z.literal("adjust_weights"),
    changes: z
      .array(
        z.object({
          exerciseId: z.string(),
          newWeightKg: z.number().min(0).max(500),
          reason: z.string().max(200),
        }),
      )
      .min(1)
      .max(15),
  }),
  z.object({
    type: z.literal("schedule_routine"),
    routineName: z.string().min(1).max(80),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  }),
]);
export type CoachAction = z.infer<typeof coachActionSchema>;

export const storedActionSchema = z.object({
  id: z.string(),
  status: z.enum(["pending", "accepted", "dismissed"]),
  action: coachActionSchema,
});
export type StoredAction = z.infer<typeof storedActionSchema>;

export const chatThreadSchema = baseRecordSchema.extend({
  title: z.string().max(120),
});
export type ChatThread = z.infer<typeof chatThreadSchema>;

export const chatMessageSchema = baseRecordSchema.extend({
  threadId: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string().max(20000),
  actions: z.array(storedActionSchema),
  source: z.enum(["ai", "rules"]).optional(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

/* ------------------------------------------------------------------ */
/* Profile / settings                                                  */
/* ------------------------------------------------------------------ */

export const settingsSchema = z.object({
  id: z.literal("settings"),
  updatedAt: z.number(),
  onboarded: z.boolean(),
  name: z.string().max(60),
  heightCm: z.number().min(100).max(250).optional(),
  weightKg: z.number().min(30).max(300).optional(),
  sex: z.enum(["male", "female", "unspecified"]),
  birthYear: z.number().int().min(1900).max(2030).optional(),
  goal: goalSchema,
  experience: experienceSchema,
  trainingDaysPerWeek: z.number().int().min(1).max(7),
  equipmentPreset: equipmentPresetSchema,
  equipment: z.array(equipmentSchema),
  units: z.enum(["kg", "lb"]),
  distanceUnit: z.enum(["km", "mi"]),
  theme: z.enum(["dark", "light", "system"]),
  accent: accentSchema,
  reducedMotion: z.enum(["system", "on", "off"]),
  haptics: z.boolean(),
  sounds: z.boolean(),
  barWeightKg: z.number().min(0).max(50),
  platesKg: z.array(z.number().positive()),
  restCompoundSec: z.number().int().min(15).max(600),
  restIsolationSec: z.number().int().min(15).max(600),
  autoStartRest: z.boolean(),
  restNotifications: z.boolean(),
  maxHr: z.number().int().min(100).max(230).optional(),
  hyroxDivision: z.string(),
  coachSendNotes: z.boolean(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
});
export type Settings = z.infer<typeof settingsSchema>;

/* ------------------------------------------------------------------ */
/* Export bundle (import/export)                                       */
/* ------------------------------------------------------------------ */

export const exportBundleSchema = z.object({
  app: z.literal("forge"),
  version: z.number().int(),
  exportedAt: z.number(),
  data: z.object({
    settings: settingsSchema.optional(),
    exercises: z.array(exerciseSchema).default([]),
    favouriteLists: z.array(favouriteListSchema).default([]),
    routines: z.array(routineSchema).default([]),
    programs: z.array(programSchema).default([]),
    sessions: z.array(sessionSchema).default([]),
    setLogs: z.array(setLogSchema).default([]),
    bodyMetrics: z.array(bodyMetricSchema).default([]),
    hyroxSims: z.array(hyroxSimulationSchema).default([]),
    achievements: z.array(achievementSchema).default([]),
    chatThreads: z.array(chatThreadSchema).default([]),
    chatMessages: z.array(chatMessageSchema).default([]),
  }),
});
export type ExportBundle = z.infer<typeof exportBundleSchema>;
