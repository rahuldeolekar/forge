export const KG_PER_LB = 0.45359237;

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}
export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/** Round to the nearest increment (e.g. 0.5 kg, 2.5 kg, 1 lb). */
export function roundTo(value: number, increment: number): number {
  if (increment <= 0) return value;
  return Math.round(value / increment) * increment;
}

/** Convert a stored kg value into the display unit, rounded sensibly. */
export function displayWeight(kg: number, unit: "kg" | "lb"): number {
  if (unit === "kg") return Math.round(kg * 100) / 100;
  return Math.round(kgToLb(kg) * 10) / 10;
}

/** Convert a value typed in the display unit back to kg. */
export function toKg(value: number, unit: "kg" | "lb"): number {
  return unit === "kg" ? value : lbToKg(value);
}

export function formatWeight(kg: number, unit: "kg" | "lb"): string {
  const v = displayWeight(kg, unit);
  const s = Number.isInteger(v) ? String(v) : v.toFixed(unit === "kg" ? (Number.isInteger(v * 2) ? 1 : 2) : 1);
  return `${s.replace(/\.0+$/, "")} ${unit}`;
}

export function kmToMi(km: number): number {
  return km / 1.609344;
}
