import { repos } from "@/lib/db/repos";
import { MUSCLES } from "@/data/muscles";
import { startOfWeek } from "@/lib/calc/volume";
import { weeklyStreak } from "@/lib/calc/streaks";
import type { Exercise, MuscleId, Session, SetLog } from "@/lib/schemas";

export interface AchievementDef {
  key: string;
  title: string;
  description: string;
  tier: "bronze" | "silver" | "gold";
  icon: "dumbbell" | "trophy" | "flame" | "zap" | "target" | "map" | "calendar" | "medal";
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    key: "first-workout",
    title: "First Rep",
    description: "Complete your first workout.",
    tier: "bronze",
    icon: "dumbbell",
  },
  {
    key: "first-pr",
    title: "Personal Best",
    description: "Set your first personal record.",
    tier: "bronze",
    icon: "trophy",
  },
  {
    key: "workouts-10",
    title: "Double Digits",
    description: "Complete 10 workouts.",
    tier: "bronze",
    icon: "medal",
  },
  {
    key: "workouts-50",
    title: "Half Century",
    description: "Complete 50 workouts.",
    tier: "silver",
    icon: "medal",
  },
  {
    key: "workouts-100",
    title: "Centurion",
    description: "Complete 100 workouts.",
    tier: "gold",
    icon: "medal",
  },
  {
    key: "volume-1000",
    title: "Tonne Up",
    description: "Lift 1,000 kg of volume in a single session.",
    tier: "bronze",
    icon: "zap",
  },
  {
    key: "first-hyrox",
    title: "Race Ready",
    description: "Complete your first Hyrox simulation.",
    tier: "silver",
    icon: "flame",
  },
  {
    key: "all-muscles-week",
    title: "Full Atlas",
    description: "Train every muscle region in one week.",
    tier: "gold",
    icon: "map",
  },
  {
    key: "program-4-weeks",
    title: "Programmed",
    description: "Complete 4 weeks of a training program.",
    tier: "silver",
    icon: "calendar",
  },
  {
    key: "streak-4",
    title: "On a Roll",
    description: "Hit your weekly target 4 weeks running.",
    tier: "silver",
    icon: "flame",
  },
  {
    key: "streak-12",
    title: "Unbreakable",
    description: "Hit your weekly target 12 weeks running.",
    tier: "gold",
    icon: "flame",
  },
];

export const ACHIEVEMENT_BY_KEY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a]));

export interface AchievementInput {
  sessions: Session[];
  setLogs: SetLog[];
  exercises: Record<string, Pick<Exercise, "primaryMuscles" | "secondaryMuscles">>;
  hyroxCount: number;
  weeklyTarget: number;
  programSessions: { programStartedAt?: number; weeksWithTarget: number };
  now?: number;
}

/** Pure rule evaluation: returns the set of achievement keys the data has earned. */
export function earnedAchievements(input: AchievementInput): string[] {
  const done = input.sessions.filter((s) => s.status === "completed" && !s.deletedAt);
  const out: string[] = [];
  if (done.length >= 1) out.push("first-workout");
  if (input.setLogs.some((s) => s.prs.length > 0)) out.push("first-pr");
  if (done.length >= 10) out.push("workouts-10");
  if (done.length >= 50) out.push("workouts-50");
  if (done.length >= 100) out.push("workouts-100");

  const volBySession = new Map<string, number>();
  for (const s of input.setLogs) {
    if (s.setType === "warmup") continue;
    volBySession.set(s.sessionId, (volBySession.get(s.sessionId) ?? 0) + s.weight * s.reps);
  }
  if ([...volBySession.values()].some((v) => v >= 1000)) out.push("volume-1000");
  if (input.hyroxCount > 0) out.push("first-hyrox");

  const byWeek = new Map<number, Set<MuscleId>>();
  for (const s of input.setLogs) {
    if (s.setType === "warmup") continue;
    const ex = input.exercises[s.exerciseId];
    if (!ex) continue;
    const wk = startOfWeek(s.completedAt);
    const set = byWeek.get(wk) ?? new Set<MuscleId>();
    for (const m of [...ex.primaryMuscles, ...ex.secondaryMuscles]) set.add(m);
    byWeek.set(wk, set);
  }
  if ([...byWeek.values()].some((set) => set.size >= MUSCLES.length)) out.push("all-muscles-week");
  if (input.programSessions.weeksWithTarget >= 4) out.push("program-4-weeks");

  const streak = weeklyStreak(
    done.map((s) => s.startedAt),
    input.weeklyTarget,
    input.now ?? Date.now(),
  );
  if (streak.best >= 4) out.push("streak-4");
  if (streak.best >= 12) out.push("streak-12");
  return out;
}

/** Evaluate against stored data and persist newly unlocked achievements. Returns the new ones. */
export async function evaluateAchievements(): Promise<AchievementDef[]> {
  const [sessions, setLogs, exercises, hyrox, settings, programs, existing] = await Promise.all([
    repos.sessions.all(),
    repos.setLogs.all(),
    repos.exercises.all(),
    repos.hyroxSims.all(),
    repos.settings.get(),
    repos.programs.all(),
    repos.achievements.all(),
  ]);
  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
  // Program weeks where the scheduled number of sessions was completed.
  let weeksWithTarget = 0;
  for (const p of programs) {
    if (!p.startedAt) continue;
    const routineIds = new Set(p.weeks.flatMap((w) => w.days.map((d) => d.routineId)));
    const perWeek = p.weeks[0]?.days.length ?? 0;
    const counts = new Map<number, number>();
    for (const s of sessions) {
      if (
        s.status !== "completed" ||
        !s.routineId ||
        !routineIds.has(s.routineId) ||
        s.startedAt < p.startedAt
      )
        continue;
      const wk = startOfWeek(s.startedAt);
      counts.set(wk, (counts.get(wk) ?? 0) + 1);
    }
    weeksWithTarget = Math.max(
      weeksWithTarget,
      [...counts.values()].filter((c) => perWeek > 0 && c >= perWeek).length,
    );
  }
  const earned = earnedAchievements({
    sessions,
    setLogs,
    exercises: exMap,
    hyroxCount: hyrox.length,
    weeklyTarget: settings.trainingDaysPerWeek,
    programSessions: { weeksWithTarget },
  });
  const have = new Set(existing.map((a) => a.key));
  const fresh = earned.filter((k) => !have.has(k));
  const now = Date.now();
  for (const key of fresh)
    await repos.achievements.create({ id: `ach-${key}`, key, unlockedAt: now, seen: false });
  return fresh.map((k) => ACHIEVEMENT_BY_KEY[k]).filter(Boolean);
}
