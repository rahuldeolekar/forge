import config from "@/data/hyrox.json";
import type { HyroxSplit } from "@/lib/schemas";

export type HyroxDivision = (typeof config.divisions)[number];
export type HyroxStation = (typeof config.stations)[number];

export const HYROX = config;

export function getDivision(id: string): HyroxDivision {
  return config.divisions.find((d) => d.id === id) ?? config.divisions[1];
}

export interface HyroxSegment {
  key: string;
  label: string;
  kind: HyroxSplit["kind"];
  stationKey?: string;
  index: number;
}

/** 8 × (run, roxzone, station, roxzone) — 16 race segments plus Roxzone transitions. */
export function buildSegments(): HyroxSegment[] {
  const segs: HyroxSegment[] = [];
  config.stations.forEach((st, i) => {
    segs.push({ key: `run-${i + 1}`, label: `Run ${i + 1}`, kind: "run", index: segs.length });
    segs.push({ key: `rox-in-${i + 1}`, label: "Roxzone", kind: "roxzone", index: segs.length });
    segs.push({ key: `station-${st.key}`, label: st.label, kind: "station", stationKey: st.key, index: segs.length });
    if (i < config.stations.length - 1) segs.push({ key: `rox-out-${i + 1}`, label: "Roxzone", kind: "roxzone", index: segs.length });
  });
  return segs;
}

export function stationSpec(stationKey: string, division: HyroxDivision): string {
  const st = config.stations.find((s) => s.key === stationKey);
  if (!st) return "";
  switch (stationKey) {
    case "sled-push": return `${st.spec} · ${division.sledPushKg} kg`;
    case "sled-pull": return `${st.spec} · ${division.sledPullKg} kg`;
    case "farmers": return `${st.spec} · 2 × ${division.farmersKg} kg`;
    case "lunges": return `${st.spec} · ${division.sandbagKg} kg`;
    case "wall-balls": return `${division.wallBallReps} reps · ${division.wallBallKg} kg · ${division.wallBallTargetM} m`;
    default: return st.spec;
  }
}

/** The weakest station is the one with the largest time relative to the athlete's average station time. */
export function weakestStation(splits: HyroxSplit[]): HyroxSplit | undefined {
  const stations = splits.filter((s) => s.kind === "station" && s.ms > 0);
  if (stations.length === 0) return undefined;
  // Normalise by typical station share of race time so a naturally long station (e.g. wall balls) isn't always flagged.
  const typical: Record<string, number> = {
    "station-ski": 4.5, "station-sled-push": 3.5, "station-sled-pull": 4.5, "station-bbj": 5, "station-row": 4.8,
    "station-farmers": 2, "station-lunges": 4.5, "station-wall-balls": 6,
  };
  return stations.reduce((worst, s) =>
    s.ms / (typical[s.key] ?? 4) > worst.ms / (typical[worst.key] ?? 4) ? s : worst,
  );
}
