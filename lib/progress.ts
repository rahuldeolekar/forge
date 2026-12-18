/** Pure aggregations behind the Progress dashboard (unit-tested). */
import {
  MUSCLE_BY_ID,
  PULL_MUSCLES,
  PUSH_MUSCLES,
  UPPER_MUSCLES,
  LOWER_MUSCLES,
} from "@/data/muscles";
import { epley1RM } from "@/lib/calc/e1rm";
import { isWorkingSet, startOfWeek, type MuscleMap } from "@/lib/calc/volume";
import type { MuscleId, Session, SetLog } from "@/lib/schemas";

const DAY = 86_400_000;

export const RANGES = ["4w", "12w", "6m", "1y", "all", "custom"] as const;
export type RangeKey = (typeof RANGES)[number];
export const RANGE_LABELS: Record<RangeKey, string> = {
  "4w": "4W",
  "12w": "12W",
  "6m": "6M",
  "1y": "1Y",
  all: "All",
  custom: "Custom",
};

export function rangeStart(key: Exclude<RangeKey, "custom">, now: number): number {
  switch (key) {
    case "4w":
      return now - 28 * DAY;
    case "12w":
      return now - 84 * DAY;
    case "6m":
      return now - 182 * DAY;
    case "1y":
      return now - 365 * DAY;
    case "all":
      return 0;
  }
}

/** The seven groups charted (neck is folded out: it rarely gets direct work). */
export const CHART_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Core", "Hips", "Legs"] as const;
export type ChartGroup = (typeof CHART_GROUPS)[number];

export type WeekGroupRow = { week: number } & Record<ChartGroup, number>;

/** Working sets per muscle group per week. A set counts once per group it hits (secondary-only = 0.5). */
export function weeklySetsByGroup(
  logs: Pick<SetLog, "exerciseId" | "setType" | "completedAt">[],
  exercises: Record<string, MuscleMap | undefined>,
  weekStartsOn: 0 | 1 = 1,
): WeekGroupRow[] {
  const weeks = new Map<number, WeekGroupRow>();
  for (const s of logs) {
    if (!isWorkingSet(s.setType)) continue;
    const ex = exercises[s.exerciseId];
    if (!ex) continue;
    const wk = startOfWeek(s.completedAt, weekStartsOn);
    let row = weeks.get(wk);
    if (!row) {
      row = { week: wk, Chest: 0, Back: 0, Shoulders: 0, Arms: 0, Core: 0, Hips: 0, Legs: 0 };
      weeks.set(wk, row);
    }
    const hit = new Map<string, number>();
    for (const m of ex.primaryMuscles) hit.set(MUSCLE_BY_ID[m].group, 1);
    for (const m of ex.secondaryMuscles)
      if (!hit.has(MUSCLE_BY_ID[m].group)) hit.set(MUSCLE_BY_ID[m].group, 0.5);
    for (const [g, w] of hit) if (g in row) row[g as ChartGroup] += w;
  }
  return [...weeks.values()].sort((a, b) => a.week - b.week);
}

/**
 * Balance score 0–100 from two ratios lifters care about: push vs pull and upper vs lower body
 * (primary-muscle working sets). 100 = perfectly even; each ratio counts half.
 */
export function balanceScore(
  logs: Pick<SetLog, "exerciseId" | "setType">[],
  exercises: Record<string, MuscleMap | undefined>,
): { score: number; push: number; pull: number; upper: number; lower: number } {
  let push = 0,
    pull = 0,
    upper = 0,
    lower = 0;
  const inSet = (list: MuscleId[], m: MuscleId) => list.includes(m);
  for (const s of logs) {
    if (!isWorkingSet(s.setType)) continue;
    const ex = exercises[s.exerciseId];
    if (!ex) continue;
    const p = ex.primaryMuscles;
    if (p.some((m) => inSet(PUSH_MUSCLES, m))) push++;
    if (p.some((m) => inSet(PULL_MUSCLES, m))) pull++;
    if (p.some((m) => inSet(UPPER_MUSCLES, m))) upper++;
    if (p.some((m) => inSet(LOWER_MUSCLES, m))) lower++;
  }
  const ratio = (a: number, b: number) => (a + b === 0 ? 1 : Math.min(a, b) / Math.max(a, b));
  const score = Math.round(((ratio(push, pull) + ratio(upper, lower)) / 2) * 100);
  return { score, push, pull, upper, lower };
}

export interface CalendarCell {
  date: number;
  minutes: number;
  sessions: Pick<Session, "id" | "name">[];
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

/** GitHub-style grid: `weeks` columns × 7 rows (Monday first), ending with the current week. */
export function trainingCalendar(
  sessions: Pick<Session, "id" | "name" | "startedAt" | "endedAt">[],
  now: number,
  weeks = 26,
  weekStartsOn: 0 | 1 = 1,
): CalendarCell[][] {
  const byDay = new Map<number, Pick<Session, "id" | "name" | "startedAt" | "endedAt">[]>();
  const dayStart = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  for (const s of sessions) {
    const k = dayStart(s.startedAt);
    byDay.set(k, [...(byDay.get(k) ?? []), s]);
  }
  const first = startOfWeek(now, weekStartsOn);
  const cols: CalendarCell[][] = [];
  const today = dayStart(now);
  for (let w = weeks - 1; w >= 0; w--) {
    const col: CalendarCell[] = [];
    for (let d = 0; d < 7; d++) {
      const base = new Date(first);
      base.setDate(base.getDate() - w * 7 + d);
      const date = base.getTime();
      const list = byDay.get(date) ?? [];
      const minutes = Math.round(
        list.reduce((t, s) => t + ((s.endedAt ?? s.startedAt) - s.startedAt) / 60000, 0),
      );
      const level = (
        list.length === 0 ? 0 : minutes < 30 ? 1 : minutes < 55 ? 2 : minutes < 80 ? 3 : 4
      ) as CalendarCell["level"];
      col.push({
        date,
        minutes,
        sessions: list.map((s) => ({ id: s.id, name: s.name })),
        level,
        future: date > today,
      });
    }
    cols.push(col);
  }
  return cols;
}

export interface BigLift {
  exerciseId: string;
  current?: number;
  previous?: number;
  best?: number;
  /** Best e1RM per session, oldest first (for a sparkline). */
  spark: number[];
}

/** Best e1RM in the last 4 weeks vs the 4 weeks before that, per exercise. */
export function bigLiftTrend(
  logs: Pick<SetLog, "exerciseId" | "sessionId" | "setType" | "weight" | "reps" | "completedAt">[],
  ids: string[],
  now: number,
): BigLift[] {
  return ids.map((id) => {
    const mine = logs.filter((l) => l.exerciseId === id && isWorkingSet(l.setType) && l.weight > 0);
    const e = (l: (typeof mine)[number]) => epley1RM(l.weight, l.reps) ?? 0;
    const best = (xs: typeof mine) =>
      xs.length ? Math.round(Math.max(...xs.map(e)) * 10) / 10 : undefined;
    const bySession = new Map<string, { t: number; v: number }>();
    for (const l of mine) {
      const cur = bySession.get(l.sessionId);
      const v = e(l);
      if (!cur || v > cur.v)
        bySession.set(l.sessionId, { t: Math.min(cur?.t ?? l.completedAt, l.completedAt), v });
    }
    return {
      exerciseId: id,
      current: best(mine.filter((l) => l.completedAt >= now - 28 * DAY)),
      previous: best(
        mine.filter((l) => l.completedAt < now - 28 * DAY && l.completedAt >= now - 56 * DAY),
      ),
      best: best(mine),
      spark: [...bySession.values()]
        .sort((a, b) => a.t - b.t)
        .map((x) => Math.round(x.v * 10) / 10),
    };
  });
}

/** The lifts to feature: the classic barbell lifts the athlete actually does, then their most-logged others. */
export function featuredLifts(
  logs: Pick<SetLog, "exerciseId" | "sessionId" | "weight">[],
  max = 4,
): string[] {
  const classic = ["barbell-bench-press", "back-squat", "deadlift", "overhead-press"];
  const sessions = new Map<string, Set<string>>();
  for (const l of logs)
    if (l.weight > 0)
      sessions.set(l.exerciseId, (sessions.get(l.exerciseId) ?? new Set()).add(l.sessionId));
  const count = (id: string) => sessions.get(id)?.size ?? 0;
  const chosen = classic.filter((id) => count(id) >= 2);
  const others = [...sessions.keys()]
    .filter((id) => !chosen.includes(id))
    .sort((a, b) => count(b) - count(a));
  return [...chosen, ...others].slice(0, max);
}
