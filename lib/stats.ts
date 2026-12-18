import type { SetLog } from "@/lib/schemas";
import { epley1RM } from "@/lib/calc/e1rm";
import { isWorkingSet } from "@/lib/calc/volume";

export interface ExercisePoint {
  sessionId: string;
  date: number;
  top: number;
  e1rm: number;
  volume: number;
  reps: number;
  /** Seconds per km of the best timed distance effort. */
  pace?: number;
  duration: number;
  distance: number;
  pr: boolean;
}

/** One point per session for an exercise's history chart, oldest first. */
export function exerciseSeries(logs: SetLog[]): ExercisePoint[] {
  const by = new Map<string, SetLog[]>();
  for (const l of logs)
    if (isWorkingSet(l.setType)) by.set(l.sessionId, [...(by.get(l.sessionId) ?? []), l]);
  return [...by.entries()]
    .map(([sessionId, sets]) => {
      const paces = sets
        .filter((s) => s.distanceM && s.durationSec)
        .map((s) => s.durationSec! / (s.distanceM! / 1000));
      return {
        sessionId,
        date: Math.min(...sets.map((s) => s.completedAt)),
        top: Math.max(...sets.map((s) => s.weight)),
        e1rm:
          Math.round(Math.max(0, ...sets.map((s) => epley1RM(s.weight, s.reps) ?? 0)) * 10) / 10,
        volume: sets.reduce((a, s) => a + s.weight * s.reps, 0),
        reps: Math.max(...sets.map((s) => s.reps)),
        pace: paces.length ? Math.min(...paces) : undefined,
        duration: Math.max(0, ...sets.map((s) => s.durationSec ?? 0)),
        distance: sets.reduce((a, s) => a + (s.distanceM ?? 0), 0),
        pr: sets.some((s) => s.prs.length > 0),
      };
    })
    .sort((a, b) => a.date - b.date);
}

/** Least-squares slope per point, for a simple trend line. */
export function linearTrend(values: number[]): { slope: number; intercept: number } | null {
  const n = values.length;
  if (n < 3) return null;
  const xs = values.map((_, i) => i);
  const mx = (n - 1) / 2;
  const my = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (values[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const slope = den ? num / den : 0;
  return { slope, intercept: my - slope * mx };
}

/** Simple moving average over the previous `window` values (inclusive). */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}
