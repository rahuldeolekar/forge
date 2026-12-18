import { repos } from "@/lib/db/repos";
import { uid } from "@/lib/id";
import type {
  Exercise,
  LiveExercise,
  LiveSet,
  PRType,
  Readiness,
  Routine,
  RoutineItem,
  Session,
  SetLog,
  Settings,
} from "@/lib/schemas";
import { applyDeload, isDeloadWeek } from "@/lib/programs";
import { detectSetPRs, type PRSet } from "@/lib/calc/prs";
import { suggestProgression, type ProgressionSuggestion } from "@/lib/calc/progression";
import { estimateSessionCalories } from "@/lib/calc/calories";
import { LOWER_MUSCLES } from "@/data/muscles";
import { evaluateAchievements, type AchievementDef } from "@/lib/achievements";

/** Weight-bearing tracking types. */
export const usesWeight = (e: Pick<Exercise, "trackingType">) =>
  e.trackingType === "weight_reps" || e.trackingType === "distance_weight";
export const usesReps = (e: Pick<Exercise, "trackingType">) =>
  e.trackingType === "weight_reps" || e.trackingType === "reps";
export const usesTime = (e: Pick<Exercise, "trackingType">) =>
  e.trackingType === "time" || e.trackingType === "distance_time";
export const usesDistance = (e: Pick<Exercise, "trackingType">) =>
  e.trackingType === "distance_time" || e.trackingType === "distance_weight";

export function bodyRegion(e: Pick<Exercise, "primaryMuscles">): "upper" | "lower" {
  return e.primaryMuscles.some((m) => LOWER_MUSCLES.includes(m)) ? "lower" : "upper";
}

export function toPRSet(s: SetLog): PRSet {
  return {
    id: s.id,
    sessionId: s.sessionId,
    exerciseId: s.exerciseId,
    weight: s.weight,
    reps: s.reps,
    setType: s.setType,
    durationSec: s.durationSec,
    distanceM: s.distanceM,
    completedAt: s.completedAt,
  };
}

/** Previous sessions' sets for an exercise, newest session first. */
export async function exerciseHistory(
  exerciseId: string,
  excludeSessionId?: string,
): Promise<SetLog[][]> {
  const logs = (await repos.setLogs.forExercise(exerciseId)).filter(
    (l) => l.sessionId !== excludeSessionId,
  );
  const bySession = new Map<string, SetLog[]>();
  for (const l of logs) bySession.set(l.sessionId, [...(bySession.get(l.sessionId) ?? []), l]);
  return [...bySession.values()]
    .map((sets) => sets.sort((a, b) => a.setIndex - b.setIndex))
    .sort((a, b) => b[0].completedAt - a[0].completedAt);
}

export interface ExerciseContext {
  history: SetLog[][];
  last?: SetLog[];
  suggestion: ProgressionSuggestion | null;
}

export async function exerciseContext(
  e: Exercise,
  repMin: number,
  repMax: number,
  excludeSessionId?: string,
  incrementKg?: number,
): Promise<ExerciseContext> {
  const history = await exerciseHistory(e.id, excludeSessionId);
  const last = history[0];
  const suggestion =
    usesWeight(e) && repMax > 0
      ? suggestProgression(history.slice(0, 3), repMin, repMax, bodyRegion(e), incrementKg)
      : null;
  return { history, last, suggestion };
}

function defaultItem(e: Exercise, settings: Settings, first: boolean): RoutineItem {
  const reps = usesReps(e);
  return {
    id: uid(),
    exerciseId: e.id,
    sets: 3,
    repMin: reps ? (e.mechanic === "compound" ? 6 : 10) : 0,
    repMax: reps ? (e.mechanic === "compound" ? 10 : 15) : 0,
    restSec:
      first || e.mechanic === "compound" ? settings.restCompoundSec : settings.restIsolationSec,
    durationSec: e.trackingType === "time" ? 45 : undefined,
    distanceM: usesDistance(e) ? (e.trackingType === "distance_weight" ? 50 : 400) : undefined,
    perSide: e.perSide,
  };
}

/** Build one live exercise with prefilled sets from history or the routine targets. */
export async function buildLiveExercise(
  e: Exercise,
  item: RoutineItem,
  block: { id: string; type: LiveExercise["blockType"] },
): Promise<LiveExercise> {
  const { last } = await exerciseContext(e, item.repMin, item.repMax);
  const lastWorking = last?.filter((s) => s.setType !== "warmup") ?? [];
  const sets: LiveSet[] = Array.from({ length: item.sets }, (_, i) => {
    const prev = lastWorking[i] ?? lastWorking[lastWorking.length - 1];
    return {
      id: uid(),
      setType: "working",
      weightKg: usesWeight(e) ? (item.targetWeightKg ?? prev?.weight ?? 0) : 0,
      reps: usesReps(e)
        ? prev?.reps && prev.reps >= item.repMin
          ? Math.min(prev.reps, item.repMax || prev.reps)
          : item.repMax || item.repMin || prev?.reps || 0
        : 0,
      durationSec: usesTime(e)
        ? (item.durationSec ?? prev?.durationSec ?? (e.trackingType === "time" ? 45 : 0))
        : undefined,
      distanceM: usesDistance(e) ? (item.distanceM ?? prev?.distanceM ?? 0) : undefined,
      done: false,
    };
  });
  return {
    id: uid(),
    exerciseId: e.id,
    blockId: block.id,
    blockType: block.type,
    repMin: item.repMin,
    repMax: item.repMax,
    restSec: item.restSec,
    targetRpe: item.targetRpe,
    notes: item.notes,
    sets,
  };
}

export interface StartOptions {
  routineId?: string;
  exerciseIds?: string[];
  name?: string;
  kind?: Session["kind"];
  readiness?: Readiness;
}

/** Start a workout (or return the one already running). */
export async function startWorkout(opts: StartOptions = {}): Promise<Session> {
  const existing = await repos.sessions.active();
  if (existing) return existing;
  const settings = await repos.settings.get();
  const live: LiveExercise[] = [];
  let routine: Routine | undefined;
  if (opts.routineId) {
    routine = await repos.routines.get(opts.routineId);
    const programs = await repos.programs.all();
    const deload = isDeloadWeek(programs, routine);
    const ids = routine?.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)) ?? [];
    const exs = new Map((await repos.exercises.byIds(ids)).map((e) => [e.id, e]));
    for (const b of routine?.blocks ?? []) {
      for (const raw of b.items) {
        const e = exs.get(raw.exerciseId);
        if (!e) continue;
        const item = deload ? applyDeload(raw) : raw;
        const le = await buildLiveExercise(e, item, { id: b.id, type: b.type });
        if (b.type !== "single" && b.rounds && b.rounds > le.sets.length) {
          while (le.sets.length < b.rounds)
            le.sets.push({ ...le.sets[le.sets.length - 1], id: uid() });
        }
        live.push(le);
      }
    }
  } else if (opts.exerciseIds?.length) {
    const exs = await repos.exercises.byIds(opts.exerciseIds);
    for (const [i, id] of opts.exerciseIds.entries()) {
      const e = exs.find((x) => x.id === id);
      if (!e) continue;
      live.push(
        await buildLiveExercise(e, defaultItem(e, settings, i === 0), {
          id: uid(),
          type: "single",
        }),
      );
    }
  }
  const now = Date.now();
  return repos.sessions.create({
    name: routine?.name ?? opts.name ?? (live.length === 1 ? "Quick session" : "Freestyle workout"),
    kind: opts.kind ?? "strength",
    status: "active",
    routineId: routine?.id,
    startedAt: now,
    live,
    currentIndex: 0,
    readiness: opts.readiness,
  });
}

export async function addExerciseToLive(
  session: Session,
  exerciseId: string,
): Promise<LiveExercise | undefined> {
  const e = await repos.exercises.get(exerciseId);
  if (!e) return undefined;
  const settings = await repos.settings.get();
  return buildLiveExercise(e, defaultItem(e, settings, false), { id: uid(), type: "single" });
}

/** PR check for a just-completed live set, against history plus earlier sets in this session. */
export function livePRs(
  exerciseId: string,
  sessionId: string,
  set: LiveSet,
  earlierThisSession: LiveSet[],
  history: SetLog[][],
): PRType[] {
  const prior: PRSet[] = history.flat().map(toPRSet);
  for (const s of earlierThisSession) {
    if (!s.done) continue;
    prior.push({
      id: s.id,
      sessionId,
      exerciseId,
      weight: s.weightKg,
      reps: s.reps,
      setType: s.setType,
      durationSec: s.durationSec,
      distanceM: s.distanceM,
      completedAt: s.completedAt ?? 0,
    });
  }
  const sessionVolumeSoFar = [...earlierThisSession.filter((s) => s.done), set]
    .filter((s) => s.setType !== "warmup")
    .reduce((a, s) => a + s.weightKg * s.reps, 0);
  const bestPriorSessionVolume = Math.max(
    0,
    ...history.map((sets) =>
      sets.filter((s) => s.setType !== "warmup").reduce((a, s) => a + s.weight * s.reps, 0),
    ),
  );
  return detectSetPRs(
    {
      id: set.id,
      sessionId,
      exerciseId,
      weight: set.weightKg,
      reps: set.reps,
      setType: set.setType,
      durationSec: set.durationSec,
      distanceM: set.distanceM,
      completedAt: Date.now(),
    },
    prior,
    { sessionVolumeSoFar, bestPriorSessionVolume },
  );
}

export interface FinishResult {
  session: Session;
  prCount: number;
  achievements: AchievementDef[];
}

/** Persist completed sets as logs, recompute records, estimate calories and close the session. */
/** Finish a session. `endedAt` lets past activities (e.g. a logged run) keep their real duration. */
export async function finishWorkout(
  sessionId: string,
  patch: Partial<Pick<Session, "notes" | "perceivedEffort" | "name" | "cardio">> = {},
  endedAt?: number,
): Promise<FinishResult> {
  const session = await repos.sessions.get(sessionId);
  if (!session) throw new Error("Workout not found");
  const settings = await repos.settings.get();
  const exIds = [...new Set((session.live ?? []).map((l) => l.exerciseId))];
  const exs = new Map((await repos.exercises.byIds(exIds)).map((e) => [e.id, e]));
  const now = Date.now();
  const logs: SetLog[] = [];
  let prCount = 0;
  const metItems: { met: number; sets: number }[] = [];
  const live = structuredClone(session.live ?? []);

  for (const [order, le] of live.entries()) {
    const history = await exerciseHistory(le.exerciseId, session.id);
    const done = le.sets.filter((s) => s.done);
    if (!done.length) continue;
    const earlier: LiveSet[] = [];
    for (const [setIndex, s] of le.sets.entries()) {
      if (!s.done) continue;
      const prs = livePRs(le.exerciseId, session.id, s, earlier, history);
      s.prs = prs;
      prCount += prs.length;
      const id = s.setLogId ?? uid();
      s.setLogId = id;
      const completedAt = s.completedAt ?? now;
      logs.push({
        id,
        createdAt: completedAt,
        updatedAt: now,
        sessionId: session.id,
        exerciseId: le.exerciseId,
        order,
        setIndex,
        setType: s.setType,
        weight: s.weightKg,
        unit: settings.units,
        reps: s.reps,
        rpe: s.rpe,
        durationSec: s.durationSec,
        distanceM: s.distanceM,
        calories: s.calories,
        heartRateAvg: s.heartRateAvg,
        note: s.note,
        completedAt,
        prs,
      });
      earlier.push(s);
    }
    metItems.push({ met: exs.get(le.exerciseId)?.metValue ?? 5, sets: done.length });
  }

  await repos.setLogs.purgeSession(session.id);
  await repos.setLogs.bulkPut(logs);
  for (const id of exIds) await repos.personalRecords.recompute(id);
  const end = endedAt ?? now;
  const durationSec = (end - session.startedAt) / 1000;
  const updated: Session = {
    ...session,
    ...patch,
    live,
    status: "completed",
    endedAt: end,
    caloriesEst: estimateSessionCalories(metItems, settings.weightKg ?? 75, durationSec),
    updatedAt: now,
  };
  await repos.sessions.put(updated);
  const achievements = await evaluateAchievements();
  return { session: updated, prCount, achievements };
}

export async function discardWorkout(sessionId: string): Promise<void> {
  await repos.setLogs.purgeSession(sessionId);
  await repos.sessions.update(sessionId, { status: "discarded" });
  await repos.sessions.remove(sessionId);
}

/** Summary numbers for a finished session. */
export function sessionTotals(session: Session) {
  let volume = 0;
  let sets = 0;
  let reps = 0;
  let distanceM = 0;
  const prs: { exerciseId: string; types: PRType[]; set: LiveSet }[] = [];
  for (const le of session.live ?? []) {
    for (const s of le.sets) {
      if (!s.done) continue;
      sets++;
      if (s.setType !== "warmup") volume += s.weightKg * s.reps;
      reps += s.reps;
      distanceM += s.distanceM ?? 0;
      if (s.prs?.length) prs.push({ exerciseId: le.exerciseId, types: s.prs, set: s });
    }
  }
  const durationSec = Math.max(0, ((session.endedAt ?? Date.now()) - session.startedAt) / 1000);
  return { volume, sets, reps, distanceM, durationSec, prs };
}
