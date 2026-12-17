/** Estimated kcal = MET × bodyweight (kg) × hours. Always label as "estimated". */
export function estimateCalories(met: number, bodyweightKg: number, durationSec: number): number {
  if (met <= 0 || bodyweightKg <= 0 || durationSec <= 0) return 0;
  return Math.round(met * bodyweightKg * (durationSec / 3600));
}

/**
 * Session estimate from per-exercise MET values weighted by how many sets each had,
 * spread over the session duration.
 */
export function estimateSessionCalories(
  items: { met: number; sets: number }[],
  bodyweightKg: number,
  durationSec: number,
): number {
  const totalSets = items.reduce((s, i) => s + i.sets, 0);
  if (totalSets === 0) return 0;
  const met = items.reduce((s, i) => s + i.met * i.sets, 0) / totalSets;
  return estimateCalories(met, bodyweightKg, durationSec);
}
