import { DAY_NAMES, mondayIndex, relativeDays } from "@/lib/calc/format";

/** "last trained 3 days ago" / "not trained yet" — for tooltips. */
export function lastTrainedPhrase(ts?: number, now = Date.now()): string {
  if (!ts) return "not trained yet";
  return `last trained ${relativeDays(ts, now)}`;
}

/** "last trained Monday" — for screen readers; weekday within the past week, otherwise relative. */
export function lastTrainedSpoken(ts?: number, now = Date.now()): string {
  if (!ts) return "not trained yet";
  const rel = relativeDays(ts, now);
  if (rel === "today" || rel === "yesterday") return `last trained ${rel}`;
  const days = (now - ts) / 86_400_000;
  if (days < 7) return `last trained ${DAY_NAMES[mondayIndex(ts)]}`;
  return `last trained ${rel}`;
}
