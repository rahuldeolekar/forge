import type { MuscleId } from "@/lib/schemas";

export interface VolumeSet {
  exerciseId: string;
  weight: number;
  reps: number;
  setType: string;
  completedAt: number;
}

export interface MuscleMap {
  primaryMuscles: MuscleId[];
  secondaryMuscles: MuscleId[];
}

export const PRIMARY_WEIGHT = 1;
export const SECONDARY_WEIGHT = 0.5;

/** Working sets count toward volume; warm-ups do not. */
export function isWorkingSet(setType: string): boolean {
  return setType !== "warmup";
}

export function setVolume(s: { weight: number; reps: number; setType: string }): number {
  if (!isWorkingSet(s.setType)) return 0;
  return Math.max(0, s.weight) * Math.max(0, s.reps);
}

export function totalVolume(sets: VolumeSet[]): number {
  return sets.reduce((sum, s) => sum + setVolume(s), 0);
}

export function volumeByExercise(sets: VolumeSet[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sets) out[s.exerciseId] = (out[s.exerciseId] ?? 0) + setVolume(s);
  return out;
}

/** Volume attributed to muscles: primary ×1.0, secondary ×0.5. */
export function volumeByMuscle(
  sets: VolumeSet[],
  exercises: Record<string, MuscleMap | undefined>,
): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {};
  for (const s of sets) {
    const ex = exercises[s.exerciseId];
    if (!ex) continue;
    const v = setVolume(s);
    for (const m of ex.primaryMuscles) out[m] = (out[m] ?? 0) + v * PRIMARY_WEIGHT;
    for (const m of ex.secondaryMuscles) out[m] = (out[m] ?? 0) + v * SECONDARY_WEIGHT;
  }
  return out;
}

/** Working-set counts per muscle (primary 1, secondary 0.5) — useful for bodyweight work. */
export function setsByMuscle(
  sets: { exerciseId: string; setType: string }[],
  exercises: Record<string, MuscleMap | undefined>,
): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {};
  for (const s of sets) {
    if (!isWorkingSet(s.setType)) continue;
    const ex = exercises[s.exerciseId];
    if (!ex) continue;
    for (const m of ex.primaryMuscles) out[m] = (out[m] ?? 0) + PRIMARY_WEIGHT;
    for (const m of ex.secondaryMuscles) out[m] = (out[m] ?? 0) + SECONDARY_WEIGHT;
  }
  return out;
}

/** Start of the week (local time) containing `ts`. weekStartsOn: 0 = Sunday, 1 = Monday. */
export function startOfWeek(ts: number, weekStartsOn: 0 | 1 = 1): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d.getTime();
}

/** Volume grouped by week start timestamp. */
export function weeklyVolume(sets: VolumeSet[], weekStartsOn: 0 | 1 = 1): Map<number, number> {
  const out = new Map<number, number>();
  for (const s of sets) {
    const wk = startOfWeek(s.completedAt, weekStartsOn);
    out.set(wk, (out.get(wk) ?? 0) + setVolume(s));
  }
  return out;
}
