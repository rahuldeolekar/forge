import type { MuscleId } from "@/lib/schemas";
import { MUSCLES } from "@/data/muscles";
import { isWorkingSet, PRIMARY_WEIGHT, SECONDARY_WEIGHT, type MuscleMap } from "./volume";

export const HALF_LIFE_LARGE_H = 48;
export const HALF_LIFE_SMALL_H = 36;
/** Effective sets (after decay) that map to a load of 100. */
export const LOAD_CAPACITY = 10;

const SIZE = Object.fromEntries(MUSCLES.map((m) => [m.id, m.size])) as Record<
  MuscleId,
  "large" | "small"
>;

export interface LoadSet {
  exerciseId: string;
  setType: string;
  rpe?: number;
  completedAt: number;
}

/** RPE scales a set's training stimulus; missing RPE counts as a typical hard set (RPE 8). */
export function rpeFactor(rpe?: number): number {
  if (rpe === undefined || !Number.isFinite(rpe)) return 1;
  return Math.min(1.25, Math.max(0.4, rpe / 8));
}

export function decay(ageHours: number, halfLifeHours: number): number {
  if (ageHours < 0) return 1;
  return Math.pow(0.5, ageHours / halfLifeHours);
}

/**
 * Training load per muscle, 0–100, with exponential decay (≈48 h half-life for large
 * muscles, 36 h for small). A guide, not medical advice.
 */
export function muscleLoad(
  sets: LoadSet[],
  exercises: Record<string, MuscleMap | undefined>,
  now: number = Date.now(),
): Record<MuscleId, number> {
  const raw = Object.fromEntries(MUSCLES.map((m) => [m.id, 0])) as Record<MuscleId, number>;
  for (const s of sets) {
    if (!isWorkingSet(s.setType)) continue;
    const ex = exercises[s.exerciseId];
    if (!ex) continue;
    const ageH = (now - s.completedAt) / 3_600_000;
    const f = rpeFactor(s.rpe);
    const add = (m: MuscleId, w: number) => {
      const hl = SIZE[m] === "large" ? HALF_LIFE_LARGE_H : HALF_LIFE_SMALL_H;
      raw[m] += w * f * decay(ageH, hl);
    };
    for (const m of ex.primaryMuscles) add(m, PRIMARY_WEIGHT);
    for (const m of ex.secondaryMuscles) add(m, SECONDARY_WEIGHT);
  }
  for (const k of Object.keys(raw) as MuscleId[]) {
    raw[k] = Math.round(Math.min(100, (raw[k] / LOAD_CAPACITY) * 100));
  }
  return raw;
}

export type LoadBand = "fresh" | "light" | "moderate" | "high";
export function loadBand(load: number): LoadBand {
  if (load < 10) return "fresh";
  if (load < 40) return "light";
  if (load < 70) return "moderate";
  return "high";
}

/** Muscles not trained (as primary or secondary) within `days`. */
export function neglectedMuscles(
  lastTrained: Partial<Record<MuscleId, number>>,
  now: number,
  days = 7,
): MuscleId[] {
  const cutoff = now - days * 86_400_000;
  return MUSCLES.map((m) => m.id).filter((id) => (lastTrained[id] ?? 0) < cutoff);
}

/** Most recent time each muscle was hit as a primary or secondary mover. */
export function lastTrainedByMuscle(
  sets: { exerciseId: string; completedAt: number; setType: string }[],
  exercises: Record<string, MuscleMap | undefined>,
): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {};
  for (const s of sets) {
    if (!isWorkingSet(s.setType)) continue;
    const ex = exercises[s.exerciseId];
    if (!ex) continue;
    for (const m of [...ex.primaryMuscles, ...ex.secondaryMuscles]) {
      if ((out[m] ?? 0) < s.completedAt) out[m] = s.completedAt;
    }
  }
  return out;
}

/** Heat colour for a 0–100 load: cool grey → amber → hot red. */
export function heatColour(load: number): string {
  const stops: [number, [number, number, number]][] = [
    [0, [0x2a, 0x2f, 0x38]],
    [40, [0xff, 0xb0, 0x20]],
    [70, [0xff, 0x5a, 0x36]],
    [100, [0xff, 0x2d, 0x55]],
  ];
  const v = Math.min(100, Math.max(0, load));
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    const [p0, c0] = stops[i - 1];
    if (v <= p1) {
      const t = (v - p0) / (p1 - p0);
      const c = c0.map((x, j) => Math.round(x + (c1[j] - x) * t));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return "rgb(255, 45, 85)";
}
