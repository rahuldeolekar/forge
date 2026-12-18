export interface DurationItem {
  sets: number;
  restSec: number;
  durationSec?: number;
  repMax?: number;
  perSide?: boolean;
}
export interface DurationBlock {
  type: "single" | "superset" | "circuit";
  rounds?: number;
  items: DurationItem[];
}

/** Seconds of work per set: ~3 s per rep plus ~15 s setup, capped sensibly. */
export function setWorkSeconds(item: DurationItem): number {
  if (item.durationSec) return item.durationSec * (item.perSide ? 2 : 1);
  const reps = item.repMax && item.repMax > 0 ? item.repMax : 10;
  return Math.min(120, reps * 3 * (item.perSide ? 2 : 1) + 15);
}

/**
 * Estimated routine duration in seconds. Supersets/circuits rest once per round
 * (after the last item), using the largest rest in the group. Adds 2 min warm-up/setup.
 */
export function estimateRoutineSeconds(blocks: DurationBlock[]): number {
  let total = 120;
  for (const b of blocks) {
    if (b.items.length === 0) continue;
    if (b.type === "single" || b.items.length === 1) {
      const it = b.items[0];
      total += it.sets * setWorkSeconds(it) + Math.max(0, it.sets - 1) * it.restSec + 60;
    } else {
      const rounds = b.rounds ?? Math.max(...b.items.map((i) => i.sets));
      const roundWork =
        b.items.reduce((s, i) => s + setWorkSeconds(i), 0) + (b.items.length - 1) * 10;
      const rest = Math.max(...b.items.map((i) => i.restSec));
      total += rounds * roundWork + Math.max(0, rounds - 1) * rest + 60;
    }
  }
  return total;
}
