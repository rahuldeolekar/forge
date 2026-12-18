import { startOfWeek } from "./volume";

const WEEK_MS = 7 * 86_400_000;

/** Map of week start → number of completed sessions that week. */
export function sessionsPerWeek(
  sessionTimes: number[],
  weekStartsOn: 0 | 1 = 1,
): Map<number, number> {
  const m = new Map<number, number>();
  for (const t of sessionTimes) {
    const w = startOfWeek(t, weekStartsOn);
    m.set(w, (m.get(w) ?? 0) + 1);
  }
  return m;
}

function prevWeek(weekStart: number): number {
  // Step back a week and re-normalise to survive DST changes.
  const d = new Date(weekStart - WEEK_MS + 12 * 3_600_000);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Weekly streak: consecutive weeks meeting the session target. The current week counts
 * once its target is met; an unfinished current week never breaks the streak (rest days
 * are not punished, so there are deliberately no daily streaks).
 */
export function weeklyStreak(
  sessionTimes: number[],
  weeklyTarget: number,
  now: number = Date.now(),
  weekStartsOn: 0 | 1 = 1,
): { current: number; best: number; thisWeek: number; currentWeekMet: boolean } {
  const per = sessionsPerWeek(sessionTimes, weekStartsOn);
  const thisWeekStart = startOfWeek(now, weekStartsOn);
  const thisWeek = per.get(thisWeekStart) ?? 0;
  const target = Math.max(1, weeklyTarget);
  const met = (w: number) => (per.get(w) ?? 0) >= target;

  let current = met(thisWeekStart) ? 1 : 0;
  let w = prevWeek(thisWeekStart);
  while (met(w)) {
    current++;
    w = prevWeek(w);
  }

  let best = 0;
  const weeks = [...per.keys()].sort((a, b) => a - b);
  let run = 0;
  let prev: number | null = null;
  for (const wk of weeks) {
    if (!met(wk)) {
      run = 0;
      prev = wk;
      continue;
    }
    run = prev !== null && prevWeek(wk) === prev && met(prev) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = wk;
  }
  return { current, best: Math.max(best, current), thisWeek, currentWeekMet: met(thisWeekStart) };
}

/**
 * Consistency level: based on how many weeks you've hit your own target, not volume,
 * so a beginner training 2×/week levels at the same pace as an athlete training 6×.
 */
export function consistencyLevel(weeksMet: number): {
  level: number;
  progress: number;
  nextAt: number;
  title: string;
} {
  // Level n requires n*(n+1)/2 met weeks: 1, 3, 6, 10, 15, ...
  let level = 1;
  while (((level + 1) * level) / 2 <= weeksMet) level++;
  const prevAt = ((level - 1) * level) / 2;
  const nextAt = (level * (level + 1)) / 2;
  const progress = (weeksMet - prevAt) / (nextAt - prevAt);
  const titles = [
    "Starter",
    "Regular",
    "Committed",
    "Dialled-in",
    "Relentless",
    "Iron habit",
    "Forged",
  ];
  return { level, progress, nextAt, title: titles[Math.min(titles.length - 1, level - 1)] };
}

export function weeksMetCount(
  sessionTimes: number[],
  weeklyTarget: number,
  weekStartsOn: 0 | 1 = 1,
): number {
  const per = sessionsPerWeek(sessionTimes, weekStartsOn);
  let n = 0;
  for (const v of per.values()) if (v >= Math.max(1, weeklyTarget)) n++;
  return n;
}
