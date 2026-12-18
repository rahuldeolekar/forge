import type { CHART_GROUPS } from "@/lib/progress";

/** Fixed hue per group (never re-assigned when a group is empty). */
export const GROUP_COLOUR: Record<(typeof CHART_GROUPS)[number], string> = {
  Chest: "var(--series-1)",
  Back: "var(--series-2)",
  Shoulders: "var(--series-3)",
  Arms: "var(--series-4)",
  Core: "var(--series-5)",
  Hips: "var(--series-6)",
  Legs: "var(--series-7)",
};
