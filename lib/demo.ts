"use client";

import { DEMO_DB_NAME, DEMO_FLAG_KEY, openDb, setOnboardedHint } from "@/lib/db/db";
import { ensureSeeded, resetSeedState } from "@/lib/db/seed";
import { repos } from "@/lib/db/repos";
import { DEFAULT_SETTINGS } from "@/lib/db/defaults";
import { applyProgramTemplate } from "@/lib/programs";
import { evaluateAchievements } from "@/lib/achievements";
import { detectSetPRs, type PRSet } from "@/lib/calc/prs";
import { estimateSessionCalories } from "@/lib/calc/calories";
import { buildSegments } from "@/lib/hyrox";
import { isoDate } from "@/lib/calc/format";
import { uid } from "@/lib/id";
import type {
  BodyMetric,
  Exercise,
  HyroxSplit,
  LiveExercise,
  Routine,
  Session,
  SetLog,
} from "@/lib/schemas";

const DAY = 86_400_000;
const WEEKS = 12;

/** Deterministic PRNG so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const START_KG: Record<string, number> = {
  "barbell-bench-press": 62.5,
  "incline-dumbbell-press": 20,
  "overhead-press": 40,
  "cable-fly": 12.5,
  "lateral-raise": 8,
  "rope-pushdown": 22.5,
  deadlift: 100,
  "seated-cable-row": 50,
  "close-grip-lat-pulldown": 50,
  "face-pull": 20,
  "hammer-curl": 12,
  "pallof-press": 12.5,
  "back-squat": 75,
  "romanian-deadlift": 70,
  "leg-press": 120,
  "barbell-hip-thrust": 80,
  "lying-leg-curl": 35,
  "standing-calf-raise": 60,
  "landmine-press": 20,
  "chest-supported-t-bar-row": 40,
  "bulgarian-split-squat": 14,
  "kettlebell-swing": 20,
  "farmers-carry": 24,
  "cable-crunch": 30,
  "wall-balls": 6,
};

function roundPlate(kg: number) {
  return Math.round(kg / 2.5) * 2.5;
}

export async function enterDemoMode(): Promise<void> {
  localStorage.setItem(DEMO_FLAG_KEY, "1");
  resetSeedState();
  const db = openDb(DEMO_DB_NAME);
  await db.open();
  await Promise.all(db.tables.map((t) => t.clear()));
  await ensureSeeded(db);
  await generateDemoData();
  setOnboardedHint(true, true);
}

export function exitDemoMode(): void {
  localStorage.removeItem(DEMO_FLAG_KEY);
  resetSeedState();
}

export async function generateDemoData(now = Date.now()): Promise<void> {
  const rand = rng(42);
  await repos.settings.update({
    ...DEFAULT_SETTINGS,
    onboarded: true,
    name: "Alex",
    weightKg: 80,
    heightCm: 180,
    sex: "male",
    birthYear: 1997,
    goal: "hyrox",
    experience: "intermediate",
    trainingDaysPerWeek: 4,
    maxHr: 192,
  });

  const program = await applyProgramTemplate("starter");
  const routines = (await repos.routines.all()).filter((r) => r.programId === program.id);
  const exercises = Object.fromEntries((await repos.exercises.all()).map((e) => [e.id, e]));
  const byDay = new Map<number, Routine>();
  for (const w of program.weeks[0].days) {
    const r = routines.find((x) => x.id === w.routineId);
    if (r) byDay.set(w.day, r);
  }

  // Start on a Monday 12 weeks ago.
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const monday = today.getTime() - ((today.getDay() + 6) % 7) * DAY;
  const start = monday - WEEKS * 7 * DAY;

  const sessions: Session[] = [];
  const logs: SetLog[] = [];
  const history = new Map<string, PRSet[]>();
  const bestSessionVol = new Map<string, number>();

  const addStrengthSession = (routine: Routine, t0: number, week: number) => {
    const deload = (week + 1) % 4 === 0;
    const sessionId = uid();
    let t = t0 + 5 * 60_000;
    const live: LiveExercise[] = [];
    let order = 0;
    const metItems: { met: number; sets: number }[] = [];
    for (const block of routine.blocks) {
      for (const item of block.items) {
        const ex = exercises[item.exerciseId] as Exercise | undefined;
        if (!ex) continue;
        const sets = deload ? Math.max(1, item.sets - 1) : item.sets;
        const progress = 1 + 0.011 * week + (rand() - 0.5) * 0.01;
        const base =
          START_KG[ex.id] ??
          (ex.equipment.includes("barbell") ? 50 : ex.equipment.includes("machine") ? 50 : 15);
        const weight =
          ex.trackingType === "weight_reps" || ex.trackingType === "distance_weight"
            ? roundPlate(base * progress * (deload ? 0.9 : 1))
            : 0;
        const exVol = { v: 0 };
        const liveSets: LiveExercise["sets"] = [];
        for (let si = 0; si < sets; si++) {
          const top = item.repMax || item.repMin;
          const reps =
            ex.trackingType === "weight_reps" || ex.trackingType === "reps"
              ? Math.max(
                  1,
                  top -
                    (si > 1 ? Math.round(rand() * 2) : 0) +
                    (ex.trackingType === "reps" ? Math.floor(week / 3) : 0),
                )
              : 0;
          const durationSec =
            ex.trackingType === "time" ? (item.durationSec ?? 30) + week * 2 : undefined;
          const distanceM =
            ex.trackingType === "distance_time" || ex.trackingType === "distance_weight"
              ? (item.distanceM ?? 200)
              : undefined;
          const timeForDist =
            ex.trackingType === "distance_time" && distanceM
              ? Math.round((distanceM / 1000) * (250 - week * 2))
              : undefined;
          t += 60_000 + item.restSec * 1000;
          const log: SetLog = {
            id: uid(),
            createdAt: t,
            updatedAt: t,
            sessionId,
            exerciseId: ex.id,
            order,
            setIndex: si,
            setType: "working",
            weight,
            unit: "kg",
            reps,
            rpe: Math.round((7 + rand() * 2) * 2) / 2,
            durationSec: durationSec ?? timeForDist,
            distanceM,
            completedAt: t,
            prs: [],
          };
          exVol.v += weight * reps;
          const prSet: PRSet = {
            id: log.id,
            sessionId,
            exerciseId: ex.id,
            weight,
            reps,
            setType: "working",
            durationSec: log.durationSec,
            distanceM,
            completedAt: t,
          };
          const hist = history.get(ex.id) ?? [];
          log.prs = detectSetPRs(prSet, hist, {
            sessionVolumeSoFar: exVol.v,
            bestPriorSessionVolume: bestSessionVol.get(ex.id) ?? 0,
          });
          hist.push(prSet);
          history.set(ex.id, hist);
          logs.push(log);
          liveSets.push({
            id: uid(),
            setType: "working",
            weightKg: weight,
            reps,
            done: true,
            setLogId: log.id,
            durationSec: log.durationSec,
            distanceM,
            rpe: log.rpe,
            prs: log.prs,
          });
        }
        bestSessionVol.set(ex.id, Math.max(bestSessionVol.get(ex.id) ?? 0, exVol.v));
        metItems.push({ met: ex.metValue, sets });
        live.push({
          id: uid(),
          exerciseId: ex.id,
          blockId: block.id,
          blockType: block.type,
          repMin: item.repMin,
          repMax: item.repMax,
          restSec: item.restSec,
          sets: liveSets,
        });
        order++;
      }
    }
    const end = t + 3 * 60_000;
    sessions.push({
      id: sessionId,
      createdAt: t0,
      updatedAt: end,
      name: routine.name,
      kind: "strength",
      status: "completed",
      routineId: routine.id,
      startedAt: t0,
      endedAt: end,
      live,
      perceivedEffort: 7 + Math.round(rand() * 2),
      readiness: {
        sleep: 3 + Math.round(rand() * 2),
        energy: 3 + Math.round(rand() * 2),
        soreness: 1 + Math.round(rand() * 2),
      },
      caloriesEst: estimateSessionCalories(metItems, 80, (end - t0) / 1000),
    });
  };

  const addRun = (t0: number, week: number, kind: "easy-run" | "interval-run" | "long-run") => {
    const distanceM =
      kind === "long-run"
        ? 8000 + week * 300
        : kind === "easy-run"
          ? 5000 + (week % 3) * 500
          : 4800;
    const paceSec =
      (kind === "interval-run" ? 270 : kind === "long-run" ? 330 : 320) -
      week * 2.2 +
      (rand() - 0.5) * 6;
    const durationSec = Math.round((distanceM / 1000) * paceSec);
    const sessionId = uid();
    const end = t0 + durationSec * 1000;
    const log: SetLog = {
      id: uid(),
      createdAt: end,
      updatedAt: end,
      sessionId,
      exerciseId: kind,
      order: 0,
      setIndex: 0,
      setType: "working",
      weight: 0,
      unit: "kg",
      reps: 0,
      durationSec,
      distanceM,
      heartRateAvg: kind === "interval-run" ? 168 : 148,
      completedAt: end,
      prs: [],
    };
    const prSet: PRSet = {
      id: log.id,
      sessionId,
      exerciseId: kind,
      weight: 0,
      reps: 0,
      setType: "working",
      durationSec,
      distanceM,
      completedAt: end,
    };
    const hist = history.get(kind) ?? [];
    log.prs = detectSetPRs(prSet, hist);
    hist.push(prSet);
    history.set(kind, hist);
    logs.push(log);
    const names = {
      "easy-run": "Easy Run",
      "interval-run": "Interval Run",
      "long-run": "Long Run",
    };
    sessions.push({
      id: sessionId,
      createdAt: t0,
      updatedAt: end,
      name: names[kind],
      kind: "cardio",
      status: "completed",
      startedAt: t0,
      endedAt: end,
      cardio: { activity: names[kind], routeNotes: kind === "long-run" ? "Canal loop" : undefined },
      caloriesEst: Math.round((exercises[kind]?.metValue ?? 9) * 80 * (durationSec / 3600)),
    });
  };

  for (let w = 0; w < WEEKS; w++) {
    for (let d = 0; d < 7; d++) {
      const dayStart = start + (w * 7 + d) * DAY;
      const routine = byDay.get(d);
      if (routine && rand() > 0.08)
        addStrengthSession(routine, dayStart + (17 + Math.round(rand() * 2)) * 3_600_000, w);
      if (d === 2 && rand() > 0.1)
        addRun(dayStart + 7 * 3_600_000, w, w % 2 ? "interval-run" : "easy-run");
      if (d === 5 && rand() > 0.15) addRun(dayStart + 9 * 3_600_000, w, "long-run");
    }
  }
  // Make the current week partially done so Home looks alive.
  for (let d = 0; d < (today.getDay() + 6) % 7; d++) {
    const routine = byDay.get(d);
    if (routine) addStrengthSession(routine, monday + d * DAY + 18 * 3_600_000, WEEKS);
  }

  await repos.sessions.bulkPut(sessions);
  await repos.setLogs.bulkPut(logs);
  for (const exId of history.keys()) await repos.personalRecords.recompute(exId);

  // Program: restart the 8-week block three weeks ago so the schedule is mid-cycle.
  await repos.programs.update(program.id, { startedAt: monday - 2 * 7 * DAY });

  // Hyrox simulations, improving over time.
  const segments = buildSegments();
  const base: Record<string, number> = {
    run: 300_000,
    roxzone: 25_000,
    "station-ski": 270_000,
    "station-sled-push": 200_000,
    "station-sled-pull": 290_000,
    "station-bbj": 330_000,
    "station-row": 280_000,
    "station-farmers": 115_000,
    "station-lunges": 280_000,
    "station-wall-balls": 420_000,
  };
  for (const [i, week] of [2, 6, 10].entries()) {
    const factor = 1 - i * 0.045;
    const splits: HyroxSplit[] = segments.map((s) => ({
      key: s.key,
      label: s.label,
      kind: s.kind,
      ms: Math.round(
        (s.kind === "station" ? base[s.key] : base[s.kind]) *
          factor *
          (0.96 + rand() * 0.08) *
          (s.key === "station-wall-balls" ? 1.05 : 1),
      ),
    }));
    const date = start + (week * 7 + 6) * DAY + 10 * 3_600_000;
    await repos.hyroxSims.create({
      date,
      division: "open-men",
      splits,
      totalMs: splits.reduce((a, s) => a + s.ms, 0),
      notes: i === 2 ? "Felt strong on the runs" : undefined,
    });
  }

  // Body weight trend with noise + monthly measurements.
  const metrics: BodyMetric[] = [];
  for (let d = WEEKS * 7; d >= 0; d -= 1) {
    if (rand() < 0.35) continue;
    const t = today.getTime() - d * DAY;
    const trend = 80.4 - (WEEKS * 7 - d) * 0.028;
    const m: BodyMetric = {
      id: uid(),
      createdAt: t,
      updatedAt: t,
      date: isoDate(t),
      weightKg: Math.round((trend + (rand() - 0.5) * 0.9) * 10) / 10,
    };
    if (d % 28 === 0) {
      m.bodyFatPct = Math.round((18 - (WEEKS * 7 - d) * 0.03) * 10) / 10;
      const half = (v: number) => Math.round(v * 2) / 2;
      m.measurements = {
        chest: half(102 + (WEEKS * 7 - d) * 0.01),
        waist: half(86 - (WEEKS * 7 - d) * 0.03),
        hips: 98,
        arm: half(36 + (WEEKS * 7 - d) * 0.008),
        thigh: 58,
      };
    }
    metrics.push(m);
  }
  await repos.bodyMetrics.bulkPut(metrics);

  await evaluateAchievements();
  // Demo achievements are pre-seen so the unlock animation doesn't fire on load.
  for (const a of await repos.achievements.all())
    await repos.achievements.update(a.id, { seen: true });
}
