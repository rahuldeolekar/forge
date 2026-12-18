export interface PlateResult {
  perSide: number[];
  achieved: number;
  remainder: number;
  exact: boolean;
}

export const DEFAULT_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_PLATES_LB = [45, 35, 25, 10, 5, 2.5];

/**
 * Greedy plate loading: largest plates first, per side. Works in whatever unit the
 * inputs are in. `available` may contain duplicates for limited pairs; when it is a set
 * of denominations, plates are assumed unlimited.
 */
export function calculatePlates(
  target: number,
  barWeight: number,
  available: number[] = DEFAULT_PLATES_KG,
  limited = false,
): PlateResult {
  const perSide: number[] = [];
  if (target <= barWeight) {
    return {
      perSide,
      achieved: barWeight,
      remainder: Math.max(0, target - barWeight),
      exact: target === barWeight,
    };
  }
  let remaining = Math.round(((target - barWeight) / 2) * 1000) / 1000;
  const plates = [...available].sort((a, b) => b - a);
  if (limited) {
    // Each entry is one pair.
    for (const p of plates) {
      if (p <= remaining + 1e-9) {
        perSide.push(p);
        remaining = Math.round((remaining - p) * 1000) / 1000;
      }
    }
  } else {
    for (const p of Array.from(new Set(plates))) {
      while (p <= remaining + 1e-9) {
        perSide.push(p);
        remaining = Math.round((remaining - p) * 1000) / 1000;
      }
    }
  }
  const achieved = barWeight + perSide.reduce((s, p) => s + p, 0) * 2;
  return {
    perSide,
    achieved,
    remainder: Math.round((target - achieved) * 1000) / 1000,
    exact: Math.abs(target - achieved) < 1e-6,
  };
}
