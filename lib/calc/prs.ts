import type { PRType } from "@/lib/schemas";
import { epley1RM } from "./e1rm";
import { isWorkingSet } from "./volume";

export interface PRSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  weight: number;
  reps: number;
  setType: string;
  durationSec?: number;
  distanceM?: number;
  completedAt: number;
}

export interface RecordValue {
  type: PRType;
  value: number;
  setId: string;
  sessionId: string;
  date: number;
  weightKg?: number;
  reps?: number;
}

const EPS = 1e-9;

/** Seconds per metre for a timed distance effort (lower is faster). */
function paceOf(s: PRSet): number | null {
  if (!s.distanceM || !s.durationSec || s.distanceM <= 0 || s.durationSec <= 0) return null;
  return s.durationSec / s.distanceM;
}

/**
 * Detect which personal records a new set beats, compared to prior sets for the same exercise.
 * The first ever set of an exercise does not count as a PR (nothing to beat).
 * `sessionVolumeSoFar` is this session's volume for the exercise *including* the new set.
 */
export function detectSetPRs(
  set: PRSet,
  history: PRSet[],
  opts: { sessionVolumeSoFar?: number; bestPriorSessionVolume?: number } = {},
): PRType[] {
  if (!isWorkingSet(set.setType)) return [];
  const prior = history.filter(
    (h) => h.id !== set.id && h.exerciseId === set.exerciseId && isWorkingSet(h.setType),
  );
  if (prior.length === 0) return [];
  const prs: PRType[] = [];

  if (set.weight > 0) {
    const heaviest = Math.max(...prior.map((p) => p.weight));
    if (set.reps >= 1 && set.weight > heaviest + EPS) prs.push("heaviest");

    const e1 = epley1RM(set.weight, set.reps);
    const priorE1 = Math.max(0, ...prior.map((p) => epley1RM(p.weight, p.reps) ?? 0));
    if (e1 !== null && priorE1 > 0 && e1 > priorE1 + EPS) prs.push("e1rm");

    const atWeight = prior.filter((p) => Math.abs(p.weight - set.weight) < 0.01);
    if (atWeight.length > 0 && set.reps > Math.max(...atWeight.map((p) => p.reps)))
      prs.push("reps");
  } else if (set.reps > 0 && !set.durationSec) {
    const bestReps = Math.max(0, ...prior.filter((p) => p.weight === 0).map((p) => p.reps));
    if (bestReps > 0 && set.reps > bestReps) prs.push("reps");
  }

  const pace = paceOf(set);
  if (pace !== null) {
    // Compare only against efforts of a similar distance (±10%) so a short sprint can't "beat" a long run.
    const d = set.distanceM ?? 0;
    const comparable = prior.filter(
      (p) => (p.distanceM ?? 0) >= d * 0.9 && (p.distanceM ?? 0) <= d * 1.1,
    );
    const bestPace = Math.min(...comparable.map((p) => paceOf(p) ?? Infinity));
    if (Number.isFinite(bestPace) && pace < bestPace - EPS) prs.push("fastest");
  } else if (set.durationSec && !set.distanceM && set.reps === 0 && set.weight === 0) {
    // Timed holds (plank): longer is better.
    const best = Math.max(0, ...prior.map((p) => p.durationSec ?? 0));
    if (best > 0 && set.durationSec > best) prs.push("reps");
  }

  if (
    opts.sessionVolumeSoFar !== undefined &&
    opts.bestPriorSessionVolume !== undefined &&
    opts.bestPriorSessionVolume > 0 &&
    opts.sessionVolumeSoFar > opts.bestPriorSessionVolume + EPS
  ) {
    prs.push("volume");
  }
  return prs;
}

/** Compute the current best record of every type for one exercise's sets. */
export function computeRecords(sets: PRSet[]): RecordValue[] {
  const working = sets.filter((s) => isWorkingSet(s.setType));
  const out: RecordValue[] = [];
  let heaviest: PRSet | undefined;
  let bestE1: { s: PRSet; v: number } | undefined;
  let fastest: { s: PRSet; v: number } | undefined;
  let mostReps: PRSet | undefined;
  const sessionVol = new Map<string, { v: number; s: PRSet }>();

  for (const s of working) {
    if (s.weight > 0 && s.reps >= 1 && (!heaviest || s.weight > heaviest.weight)) heaviest = s;
    const e1 = epley1RM(s.weight, s.reps);
    if (e1 !== null && (!bestE1 || e1 > bestE1.v)) bestE1 = { s, v: e1 };
    const pace = paceOf(s);
    if (pace !== null && (!fastest || pace < fastest.v)) fastest = { s, v: pace };
    if (s.weight === 0 && s.reps > 0 && (!mostReps || s.reps > mostReps.reps)) mostReps = s;
    const vol = s.weight * s.reps;
    if (vol > 0) {
      const cur = sessionVol.get(s.sessionId);
      sessionVol.set(s.sessionId, {
        v: (cur?.v ?? 0) + vol,
        s: cur && cur.s.completedAt > s.completedAt ? cur.s : s,
      });
    }
  }
  const base = (s: PRSet) => ({
    setId: s.id,
    sessionId: s.sessionId,
    date: s.completedAt,
    weightKg: s.weight,
    reps: s.reps,
  });
  if (heaviest) out.push({ type: "heaviest", value: heaviest.weight, ...base(heaviest) });
  if (bestE1) out.push({ type: "e1rm", value: Math.round(bestE1.v * 10) / 10, ...base(bestE1.s) });
  if (fastest) out.push({ type: "fastest", value: fastest.v, ...base(fastest.s) });
  if (mostReps) out.push({ type: "reps", value: mostReps.reps, ...base(mostReps) });
  let bestVol: { v: number; s: PRSet } | undefined;
  for (const entry of sessionVol.values()) if (!bestVol || entry.v > bestVol.v) bestVol = entry;
  if (bestVol) out.push({ type: "volume", value: bestVol.v, ...base(bestVol.s) });
  return out;
}

export const PR_LABELS: Record<PRType, string> = {
  heaviest: "Heaviest weight",
  e1rm: "Best est. 1RM",
  volume: "Best session volume",
  reps: "Most reps",
  fastest: "Fastest pace",
};

/** Label for a record a particular set earned. A timed hold's "reps" record is its longest time. */
export function prLabel(type: PRType, set?: { reps: number; durationSec?: number }): string {
  if (type === "reps" && set?.durationSec && !set.reps) return "Longest time";
  return PR_LABELS[type];
}
