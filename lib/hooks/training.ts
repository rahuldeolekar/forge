"use client";

import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { repos } from "@/lib/db/repos";
import type { Exercise, MuscleId, SetLog } from "@/lib/schemas";
import { MUSCLES } from "@/data/muscles";
import { lastTrainedByMuscle, muscleLoad, neglectedMuscles } from "@/lib/calc/recovery";
import { useExercises } from "./data";

const DAY = 86_400_000;

/** Number of library exercises per muscle (primary or secondary). */
export function exerciseCountByMuscle(list: Exercise[]): Record<MuscleId, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m.id, 0])) as Record<MuscleId, number>;
  for (const e of list) {
    for (const m of new Set([...e.primaryMuscles, ...e.secondaryMuscles])) out[m] += 1;
  }
  return out;
}

/**
 * Snapshot of recent training for the body map, Home and the coach:
 * recovery load, last-trained dates and neglected muscles.
 */
export function useTrainingSnapshot(windowDays = 60) {
  const { list, map, loading } = useExercises();
  // Stable "from" per day so the live query doesn't churn every render.
  const [now] = useState(() => Date.now());
  const from = Math.floor((now - windowDays * DAY) / DAY) * DAY;
  const sets = useLiveQuery(() => repos.setLogs.inRange(from), [from]);
  return useMemo(() => {
    const s: SetLog[] = sets ?? [];
    // Never compute recovery from a clock older than the newest logged set.
    const at = s.reduce((m, x) => Math.max(m, x.completedAt), now);
    const counts = exerciseCountByMuscle(list);
    const lastTrained = lastTrainedByMuscle(s, map);
    const load = muscleLoad(s, map, at);
    const hasHistory = s.length > 0;
    const neglected = hasHistory ? neglectedMuscles(lastTrained, at, 7) : [];
    const info = Object.fromEntries(
      MUSCLES.map((m) => [m.id, { count: counts[m.id], lastTrained: lastTrained[m.id] }]),
    ) as Record<MuscleId, { count: number; lastTrained?: number }>;
    return {
      loading: loading || sets === undefined,
      sets: s,
      counts,
      lastTrained,
      load,
      neglected,
      info,
      hasHistory,
      exercises: list,
      exerciseMap: map,
    };
  }, [sets, list, map, loading, now]);
}

/** How often and how recently each exercise was logged (for library sorting). */
export function useExerciseUsage() {
  const sets = useLiveQuery(() => repos.setLogs.all(), []);
  return useMemo(() => {
    const count: Record<string, number> = {};
    const last: Record<string, number> = {};
    for (const s of sets ?? []) {
      count[s.exerciseId] = (count[s.exerciseId] ?? 0) + 1;
      if ((last[s.exerciseId] ?? 0) < s.completedAt) last[s.exerciseId] = s.completedAt;
    }
    return { count, last };
  }, [sets]);
}
