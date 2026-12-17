"use client";

import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import { finishWorkout, type FinishResult } from "@/lib/workout/engine";

export interface CardioEntry {
  exerciseId: string;
  name: string;
  startedAt: number;
  durationSec: number;
  distanceM?: number;
  heartRateAvg?: number;
  calories?: number;
  notes?: string;
  routeNotes?: string;
}

/** Log a finished cardio activity as a completed session (PRs and badges are evaluated like any workout). */
export async function logCardio(e: CardioEntry): Promise<FinishResult> {
  const id = uid();
  const now = Date.now();
  await repos.sessions.put({
    id,
    createdAt: now,
    updatedAt: now,
    name: e.name,
    kind: "cardio",
    status: "completed",
    startedAt: e.startedAt,
    cardio: { activity: e.name, routeNotes: e.routeNotes || undefined },
    notes: e.notes || undefined,
    live: [
      {
        id: uid(),
        exerciseId: e.exerciseId,
        blockId: uid(),
        blockType: "single",
        repMin: 0,
        repMax: 0,
        restSec: 60,
        sets: [
          {
            id: uid(),
            setType: "working",
            weightKg: 0,
            reps: 0,
            durationSec: e.durationSec,
            distanceM: e.distanceM,
            heartRateAvg: e.heartRateAvg,
            calories: e.calories,
            done: true,
            completedAt: e.startedAt + e.durationSec * 1000,
          },
        ],
      },
    ],
  });
  const res = await finishWorkout(id, {}, e.startedAt + e.durationSec * 1000);
  if (e.calories) await repos.sessions.update(id, { caloriesEst: e.calories });
  return res;
}
