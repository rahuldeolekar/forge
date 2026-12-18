/** Pace in seconds per km (or per mile when unit = "mi"). */
export function pacePerUnit(
  distanceM: number,
  durationSec: number,
  unit: "km" | "mi" = "km",
): number | null {
  if (distanceM <= 0 || durationSec <= 0) return null;
  const units = unit === "km" ? distanceM / 1000 : distanceM / 1609.344;
  return durationSec / units;
}

export function speedKmh(distanceM: number, durationSec: number): number | null {
  if (distanceM <= 0 || durationSec <= 0) return null;
  return distanceM / 1000 / (durationSec / 3600);
}

export function formatPace(secPerUnit: number | null, unit: "km" | "mi" = "km"): string {
  if (secPerUnit === null || !Number.isFinite(secPerUnit)) return "–";
  const m = Math.floor(secPerUnit / 60);
  const s = Math.round(secPerUnit % 60);
  const [mm, ss] = s === 60 ? [m + 1, 0] : [m, s];
  return `${mm}:${String(ss).padStart(2, "0")} /${unit}`;
}

export interface HrZone {
  zone: number;
  name: string;
  min: number;
  max: number;
}

/** Five zones as % of max HR: 50–60, 60–70, 70–80, 80–90, 90–100. */
export function heartRateZones(maxHr: number): HrZone[] {
  const names = ["Recovery", "Endurance", "Tempo", "Threshold", "Max"];
  return names.map((name, i) => ({
    zone: i + 1,
    name,
    min: Math.round(maxHr * (0.5 + i * 0.1)),
    max: Math.round(maxHr * (0.6 + i * 0.1)),
  }));
}

export function zoneFor(hr: number, maxHr: number): HrZone | null {
  if (!hr || !maxHr) return null;
  const zones = heartRateZones(maxHr);
  if (hr < zones[0].min) return null;
  return zones.find((z) => hr <= z.max) ?? zones[zones.length - 1];
}

/** Tanaka formula, used only as a suggestion when the user has no measured max HR. */
export function estimatedMaxHr(age: number): number {
  return Math.round(208 - 0.7 * age);
}
