/**
 * Estimated one-rep max using the Epley formula: w × (1 + reps / 30).
 * Only meaningful for 1–12 reps; returns null outside that range.
 * A single rep returns the weight itself. Always label as "est." in the UI.
 */
export function epley1RM(weight: number, reps: number): number | null {
  if (!Number.isFinite(weight) || !Number.isFinite(reps)) return null;
  if (weight <= 0 || reps < 1 || reps > 12) return null;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** Inverse of Epley: the weight you could lift for `reps` given an e1RM. */
export function weightForReps(e1rm: number, reps: number): number {
  if (reps <= 1) return e1rm;
  return e1rm / (1 + reps / 30);
}
