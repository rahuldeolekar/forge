import Fuse from "fuse.js";
import type { Category, Equipment, Exercise, MovementPattern, MuscleId } from "@/lib/schemas";
import { MUSCLE_BY_ID } from "@/data/muscles";
import { EQUIPMENT_LABELS, isAvailable } from "@/data/equipment";

export const CATEGORY_LABELS: Record<Category, string> = {
  strength: "Strength",
  cardio: "Cardio",
  hiit: "HIIT",
  hyrox: "Hyrox",
  mobility: "Mobility",
  core: "Core",
  plyometric: "Plyometric",
};

export const PATTERN_LABELS: Record<MovementPattern, string> = {
  push: "Push",
  pull: "Pull",
  squat: "Squat",
  hinge: "Hinge",
  lunge: "Lunge",
  carry: "Carry",
  rotate: "Rotate / anti-rotate",
  gait: "Gait / locomotion",
};

export const DIFFICULTY_LABELS = { 1: "Beginner", 2: "Intermediate", 3: "Advanced" } as const;

export type SortKey = "az" | "used" | "recent";

export interface LibraryFilters {
  categories: Category[];
  equipment: Equipment[];
  muscles: MuscleId[];
  difficulty: (1 | 2 | 3)[];
  patterns: MovementPattern[];
  mechanic: ("compound" | "isolation")[];
  /** Only show exercises the user can do with their kit. */
  availableOnly: boolean;
  customOnly: boolean;
}

export const EMPTY_FILTERS: LibraryFilters = {
  categories: [],
  equipment: [],
  muscles: [],
  difficulty: [],
  patterns: [],
  mechanic: [],
  availableOnly: false,
  customOnly: false,
};

export function activeFilterCount(f: LibraryFilters): number {
  return (
    f.categories.length +
    f.equipment.length +
    f.muscles.length +
    f.difficulty.length +
    f.patterns.length +
    f.mechanic.length +
    (f.availableOnly ? 1 : 0) +
    (f.customOnly ? 1 : 0)
  );
}

export function applyFilters(
  list: Exercise[],
  f: LibraryFilters,
  available: Equipment[] = [],
): Exercise[] {
  return list.filter((e) => {
    if (f.categories.length && !f.categories.includes(e.category)) return false;
    if (f.equipment.length && !e.equipment.some((q) => f.equipment.includes(q))) return false;
    if (
      f.muscles.length &&
      !f.muscles.some((m) => e.primaryMuscles.includes(m) || e.secondaryMuscles.includes(m))
    )
      return false;
    if (f.difficulty.length && !f.difficulty.includes(e.difficulty)) return false;
    if (f.patterns.length && !f.patterns.includes(e.movementPattern)) return false;
    if (f.mechanic.length && !f.mechanic.includes(e.mechanic)) return false;
    if (f.availableOnly && !isAvailable(e.equipment, available)) return false;
    if (f.customOnly && !e.isCustom) return false;
    return true;
  });
}

/** Exercises that work every one of the given muscles (primary or secondary), primary hits first. */
export function exercisesHittingAll(list: Exercise[], muscles: MuscleId[]): Exercise[] {
  if (!muscles.length) return [];
  const hits = (e: Exercise, m: MuscleId) =>
    e.primaryMuscles.includes(m) || e.secondaryMuscles.includes(m);
  const score = (e: Exercise) => muscles.filter((m) => e.primaryMuscles.includes(m)).length;
  return list
    .filter((e) => muscles.every((m) => hits(e, m)))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

/** Exercises for one muscle: primary movers first, then secondary. */
export function exercisesForMuscle(
  list: Exercise[],
  m: MuscleId,
): { primary: Exercise[]; secondary: Exercise[] } {
  const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name);
  return {
    primary: list.filter((e) => e.primaryMuscles.includes(m)).sort(byName),
    secondary: list
      .filter((e) => !e.primaryMuscles.includes(m) && e.secondaryMuscles.includes(m))
      .sort(byName),
  };
}

export function sortExercises(
  list: Exercise[],
  key: SortKey,
  usage: { count: Record<string, number>; last: Record<string, number> },
): Exercise[] {
  const out = [...list];
  if (key === "az") out.sort((a, b) => a.name.localeCompare(b.name));
  if (key === "used")
    out.sort(
      (a, b) => (usage.count[b.id] ?? 0) - (usage.count[a.id] ?? 0) || a.name.localeCompare(b.name),
    );
  if (key === "recent")
    out.sort(
      (a, b) => (usage.last[b.id] ?? 0) - (usage.last[a.id] ?? 0) || a.name.localeCompare(b.name),
    );
  return out;
}

interface SearchDoc {
  e: Exercise;
  name: string;
  aliases: string[];
  muscles: string[];
  equipment: string[];
  category: string;
}

/** Fuzzy search over names, aliases, muscles, equipment and category. Typos are tolerated. */
export function createSearcher(list: Exercise[]) {
  const docs: SearchDoc[] = list.map((e) => ({
    e,
    name: e.name,
    aliases: e.aliases,
    muscles: [...e.primaryMuscles, ...e.secondaryMuscles].map((m) => MUSCLE_BY_ID[m]?.name ?? m),
    equipment: e.equipment.map((q) => EQUIPMENT_LABELS[q] ?? q),
    category: CATEGORY_LABELS[e.category],
  }));
  const fuse = new Fuse(docs, {
    keys: [
      { name: "name", weight: 3 },
      { name: "aliases", weight: 2 },
      { name: "muscles", weight: 1 },
      { name: "equipment", weight: 0.8 },
      { name: "category", weight: 0.5 },
    ],
    threshold: 0.38,
    ignoreLocation: true,
    minMatchCharLength: 2,
  });
  return (q: string): Exercise[] => {
    const query = q.trim();
    if (!query) return list;
    return fuse.search(query).map((r) => r.item.e);
  };
}

/**
 * Rank substitutes for an exercise: shared movement pattern and muscles, filtered by
 * available equipment. Curated substitutes get a boost.
 */
export function rankSubstitutes(
  target: Exercise,
  list: Exercise[],
  available?: Equipment[],
  limit = 8,
): Exercise[] {
  const tp = new Set(target.primaryMuscles);
  const ts = new Set(target.secondaryMuscles);
  const scored = list
    .filter((e) => e.id !== target.id && e.trackingType === target.trackingType)
    .filter((e) => !available || isAvailable(e.equipment, available))
    .map((e) => {
      let score = 0;
      if (target.substitutes.includes(e.id)) score += 6;
      if (e.movementPattern === target.movementPattern) score += 3;
      if (e.mechanic === target.mechanic) score += 1;
      for (const m of e.primaryMuscles) score += tp.has(m) ? 3 : ts.has(m) ? 1 : 0;
      for (const m of e.secondaryMuscles) score += tp.has(m) ? 1 : ts.has(m) ? 0.5 : 0;
      if (!e.primaryMuscles.some((m) => tp.has(m))) score -= 4;
      return { e, score };
    })
    .filter((x) => x.score > 2)
    .sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name));
  return scored.slice(0, limit).map((x) => x.e);
}
