/**
 * Builds the compact, privacy-minimal training summary the coach reasons over.
 *
 * What is sent: goal, experience, training days, units, equipment, optional age/sex/bodyweight,
 * recent session summaries, top lifts with e1RM trends, recent PRs, recovery and weekly sets
 * by muscle group, bodyweight trend, Hyrox weakest station.
 * What is never sent: your name, photos, measurements, raw set-by-set history, chat from other
 * threads, and (unless you allow it in Settings) your workout notes.
 */
import { repos } from "@/lib/db/repos";
import { MUSCLE_BY_ID, MUSCLE_GROUPS, MUSCLES } from "@/data/muscles";
import { epley1RM } from "@/lib/calc/e1rm";
import { isWorkingSet, startOfWeek } from "@/lib/calc/volume";
import { weeklyStreak } from "@/lib/calc/streaks";
import { lastTrainedByMuscle, loadBand, muscleLoad, neglectedMuscles } from "@/lib/calc/recovery";
import { currentProgramWeek, routinesForDay } from "@/lib/programs";
import { mondayIndex } from "@/lib/calc/format";
import { weakestStation } from "@/lib/hyrox";
import { PR_LABELS } from "@/lib/calc/prs";
import type { Exercise, MuscleId, SetLog } from "@/lib/schemas";

const DAY = 86_400_000;

export interface CoachContext {
  today: string;
  weekday: string;
  profile: {
    goal: string;
    experience: string;
    trainingDaysPerWeek: number;
    units: "kg" | "lb";
    equipment: string[];
    age?: number;
    sex?: string;
    bodyweightKg?: number;
  };
  week: {
    sessionsThisWeek: number;
    target: number;
    streakWeeks: number;
    deloadWeek: boolean;
    program?: { name: string; week: number; of: number };
    todaysRoutine?: { name: string; exercises: string[] };
  };
  recovery: { high: string[]; moderate: string[]; neglected: string[] };
  /** Working sets per muscle group over the last 7 days (secondary muscles count half). */
  weeklySetsByGroup: Record<string, number>;
  recentSessions: {
    date: string;
    name: string;
    kind: string;
    minutes: number;
    workingSets: number;
    volumeKg: number;
    effort?: number;
    readiness?: number;
    notes?: string;
  }[];
  lifts: {
    id: string;
    name: string;
    sessions: number;
    bestE1rmKg?: number;
    e1rmNowKg?: number;
    e1rm4WeeksAgoKg?: number;
    lastTopSet?: string;
  }[];
  recentPRs: { date: string; exercise: string; type: string; value: string }[];
  bodyweight?: { latestKg: number; changeOver4WeeksKg?: number };
  hyrox?: { simulations: number; latestTotalMin: number; weakestStation?: string };
  cardio?: { last4WeeksKm: number; sessions: number };
}

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const round = (n: number, d = 1) => Number(n.toFixed(d));

function bestE1rm(sets: SetLog[]): number | undefined {
  let best = 0;
  for (const s of sets) {
    if (!isWorkingSet(s.setType) || s.weight <= 0) continue;
    const e = epley1RM(s.weight, s.reps);
    if (e && e > best) best = e;
  }
  return best ? round(best) : undefined;
}

export async function buildCoachContext(now = Date.now()): Promise<CoachContext> {
  const [settings, exercises, sessions, setLogs, prs, routines, programs, metrics, sims] =
    await Promise.all([
      repos.settings.get(),
      repos.exercises.all(),
      repos.sessions.completed(now - 120 * DAY),
      repos.setLogs.inRange(now - 120 * DAY),
      repos.personalRecords.recent(8),
      repos.routines.all(),
      repos.programs.all(),
      repos.bodyMetrics.all(),
      repos.hyroxSims.all(),
    ]);
  const exMap: Record<string, Exercise> = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const name = (id: string) => exMap[id]?.name ?? id;

  // Week & program
  const allTimes = (await repos.sessions.completed()).map((s) => s.startedAt);
  const streak = weeklyStreak(allTimes, settings.trainingDaysPerWeek, now, settings.weekStartsOn);
  const active = programs.find((p) => p.active);
  const pw = active ? currentProgramWeek(active, now) : undefined;
  const todays = routinesForDay(routines, programs, mondayIndex(now), now)[0];

  // Recovery
  const recent = setLogs.filter((s) => s.completedAt >= now - 14 * DAY);
  const load = muscleLoad(recent, exMap, now);
  const last = lastTrainedByMuscle(setLogs, exMap);
  const neglected = setLogs.length ? neglectedMuscles(last, now, 7) : [];
  const high: string[] = [];
  const moderate: string[] = [];
  for (const m of MUSCLES) {
    const b = loadBand(load[m.id]);
    if (b === "high") high.push(m.name);
    else if (b === "moderate") moderate.push(m.name);
  }

  // Weekly sets by group
  const weekSets = setLogs.filter((s) => s.completedAt >= now - 7 * DAY && isWorkingSet(s.setType));
  const byGroup: Record<string, number> = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0]));
  for (const s of weekSets) {
    const ex = exMap[s.exerciseId];
    if (!ex) continue;
    const groups = new Map<string, number>();
    for (const m of ex.primaryMuscles) groups.set(MUSCLE_BY_ID[m].group, 1);
    for (const m of ex.secondaryMuscles)
      if (!groups.has(MUSCLE_BY_ID[m].group)) groups.set(MUSCLE_BY_ID[m].group, 0.5);
    for (const [g, w] of groups) byGroup[g] += w;
  }

  // Sessions
  const logsBySession = new Map<string, SetLog[]>();
  for (const s of setLogs)
    logsBySession.set(s.sessionId, [...(logsBySession.get(s.sessionId) ?? []), s]);
  const recentSessions = sessions
    .slice()
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 8)
    .map((s) => {
      const logs = (logsBySession.get(s.id) ?? []).filter((l) => isWorkingSet(l.setType));
      const r = s.readiness;
      return {
        date: iso(s.startedAt),
        name: s.name,
        kind: s.kind,
        minutes: Math.round(((s.endedAt ?? s.startedAt) - s.startedAt) / 60000),
        workingSets: logs.length,
        volumeKg: Math.round(logs.reduce((t, l) => t + l.weight * l.reps, 0)),
        effort: s.perceivedEffort,
        readiness: r ? round((r.sleep + r.energy + (6 - r.soreness)) / 3, 1) : undefined,
        notes: settings.coachSendNotes && s.notes ? s.notes.slice(0, 200) : undefined,
      };
    });

  // Lifts
  const byEx = new Map<string, SetLog[]>();
  for (const s of setLogs)
    if (s.weight > 0) byEx.set(s.exerciseId, [...(byEx.get(s.exerciseId) ?? []), s]);
  const lifts = [...byEx.entries()]
    .map(([id, logs]) => ({ id, logs, sessions: new Set(logs.map((l) => l.sessionId)).size }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 8)
    .map(({ id, logs, sessions: n }) => {
      const nowWindow = logs.filter((l) => l.completedAt >= now - 14 * DAY);
      const thenWindow = logs.filter(
        (l) =>
          l.completedAt < now - 28 * DAY + 7 * DAY && l.completedAt >= now - 28 * DAY - 7 * DAY,
      );
      const latest = logs
        .filter((l) => isWorkingSet(l.setType))
        .sort((a, b) => b.completedAt - a.completedAt)[0];
      return {
        id,
        name: name(id),
        sessions: n,
        bestE1rmKg: bestE1rm(logs),
        e1rmNowKg: bestE1rm(nowWindow),
        e1rm4WeeksAgoKg: bestE1rm(thenWindow),
        lastTopSet: latest ? `${round(latest.weight, 2)} kg × ${latest.reps}` : undefined,
      };
    });

  const recentPRs = prs.map((p) => ({
    date: iso(p.date),
    exercise: name(p.exerciseId),
    type: PR_LABELS[p.type],
    value:
      p.type === "reps"
        ? `${p.value} reps`
        : p.type === "fastest"
          ? `${round(p.value, 2)} s/m`
          : `${round(p.value)} kg`,
  }));

  // Bodyweight
  const weights = metrics.filter((m) => m.weightKg).sort((a, b) => a.date.localeCompare(b.date));
  const latestW = weights.at(-1);
  const fourAgo = weights.filter((m) => m.date <= iso(now - 28 * DAY)).at(-1);

  // Hyrox & cardio
  const simsSorted = sims.slice().sort((a, b) => b.date - a.date);
  const cardioSessions = sessions.filter(
    (s) => s.kind === "cardio" && s.startedAt >= now - 28 * DAY,
  );
  const cardioKm =
    cardioSessions.reduce(
      (t, s) => t + (logsBySession.get(s.id) ?? []).reduce((u, l) => u + (l.distanceM ?? 0), 0),
      0,
    ) / 1000;

  const age = settings.birthYear ? new Date(now).getFullYear() - settings.birthYear : undefined;
  return {
    today: iso(now),
    weekday: new Date(now).toLocaleDateString("en-GB", { weekday: "long" }),
    profile: {
      goal: settings.goal,
      experience: settings.experience,
      trainingDaysPerWeek: settings.trainingDaysPerWeek,
      units: settings.units,
      equipment: settings.equipment,
      age,
      sex: settings.sex !== "unspecified" ? settings.sex : undefined,
      bodyweightKg: latestW?.weightKg ?? settings.weightKg,
    },
    week: {
      sessionsThisWeek: allTimes.filter((t) => t >= startOfWeek(now, settings.weekStartsOn)).length,
      target: settings.trainingDaysPerWeek,
      streakWeeks: streak.current,
      deloadWeek: !!pw?.week?.deload && !pw.finished,
      program:
        active && pw
          ? { name: active.name, week: pw.index + 1, of: active.weeks.length }
          : undefined,
      todaysRoutine: todays
        ? {
            name: todays.name,
            exercises: todays.blocks.flatMap((b) => b.items.map((i) => name(i.exerciseId))),
          }
        : undefined,
    },
    recovery: { high, moderate, neglected: neglected.map((m: MuscleId) => MUSCLE_BY_ID[m].name) },
    weeklySetsByGroup: Object.fromEntries(Object.entries(byGroup).map(([g, v]) => [g, round(v)])),
    recentSessions,
    lifts,
    recentPRs,
    bodyweight: latestW?.weightKg
      ? {
          latestKg: latestW.weightKg,
          changeOver4WeeksKg: fourAgo?.weightKg
            ? round(latestW.weightKg - fourAgo.weightKg)
            : undefined,
        }
      : undefined,
    hyrox: simsSorted.length
      ? {
          simulations: simsSorted.length,
          latestTotalMin: round(simsSorted[0].totalMs / 60000),
          weakestStation: weakestStation(simsSorted[0].splits)?.label,
        }
      : undefined,
    cardio: cardioSessions.length
      ? { last4WeeksKm: round(cardioKm), sessions: cardioSessions.length }
      : undefined,
  };
}
