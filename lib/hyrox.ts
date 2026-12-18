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
    segs.push({
      key: `station-${st.key}`,
      label: st.label,
      kind: "station",
      stationKey: st.key,
      index: segs.length,
    });
    if (i < config.stations.length - 1)
      segs.push({ key: `rox-out-${i + 1}`, label: "Roxzone", kind: "roxzone", index: segs.length });
  });
  return segs;
}

export function stationSpec(stationKey: string, division: HyroxDivision): string {
  const st = config.stations.find((s) => s.key === stationKey);
  if (!st) return "";
  switch (stationKey) {
    case "sled-push":
      return `${st.spec} · ${division.sledPushKg} kg`;
    case "sled-pull":
      return `${st.spec} · ${division.sledPullKg} kg`;
    case "farmers":
      return `${st.spec} · 2 × ${division.farmersKg} kg`;
    case "lunges":
      return `${st.spec} · ${division.sandbagKg} kg`;
    case "wall-balls":
      return `${division.wallBallReps} reps · ${division.wallBallKg} kg · ${division.wallBallTargetM} m`;
    default:
      return st.spec;
  }
}

/** The weakest station is the one with the largest time relative to the athlete's average station time. */
export function weakestStation(splits: HyroxSplit[]): HyroxSplit | undefined {
  const stations = splits.filter((s) => s.kind === "station" && s.ms > 0);
  if (stations.length === 0) return undefined;
  // Normalise by typical station share of race time so a naturally long station (e.g. wall balls) isn't always flagged.
  const typical: Record<string, number> = {
    "station-ski": 4.5,
    "station-sled-push": 3.5,
    "station-sled-pull": 4.5,
    "station-bbj": 5,
    "station-row": 4.8,
    "station-farmers": 2,
    "station-lunges": 4.5,
    "station-wall-balls": 6,
  };
  return stations.reduce((worst, s) =>
    s.ms / (typical[s.key] ?? 4) > worst.ms / (typical[worst.key] ?? 4) ? s : worst,
  );
}

/* ------------------------------------------------------------------ */
/* Division overrides, comparison and suggestions                      */
/* ------------------------------------------------------------------ */

export type DivisionOverrides = Record<string, Partial<Omit<HyroxDivision, "id" | "label">>>;
export const DIVISION_OVERRIDES_KEY = "hyrox:division-overrides";
export const EDITABLE_FIELDS = [
  { key: "sledPushKg", label: "Sled push (kg, incl. sled)" },
  { key: "sledPullKg", label: "Sled pull (kg, incl. sled)" },
  { key: "farmersKg", label: "Farmers carry (kg per hand)" },
  { key: "sandbagKg", label: "Sandbag (kg)" },
  { key: "wallBallKg", label: "Wall ball (kg)" },
  { key: "wallBallTargetM", label: "Wall ball target (m)" },
  { key: "wallBallReps", label: "Wall ball reps" },
] as const;

/** The standard division, with any weights the athlete edited for their event applied on top. */
export function resolveDivision(id: string, overrides?: DivisionOverrides): HyroxDivision {
  const base = getDivision(id);
  return { ...base, ...(overrides?.[base.id] ?? {}) };
}

export function segmentsFor(includeRoxzone: boolean): HyroxSegment[] {
  return buildSegments()
    .filter((s) => includeRoxzone || s.kind !== "roxzone")
    .map((s, index) => ({ ...s, index }));
}

/** Turns tap timestamps into splits. marks[i] is the moment segment i ended. */
export function splitsFromMarks(
  segments: HyroxSegment[],
  startedAt: number,
  marks: number[],
): HyroxSplit[] {
  return marks.map((t, i) => ({
    key: segments[i].key,
    label: segments[i].label,
    kind: segments[i].kind,
    ms: Math.max(0, t - (i === 0 ? startedAt : marks[i - 1])),
  }));
}

export interface HyroxBreakdown {
  runMs: number;
  stationMs: number;
  roxzoneMs: number;
  runs: number[];
  fastestRunMs: number;
  slowestRunMs: number;
}

export function breakdown(splits: HyroxSplit[]): HyroxBreakdown {
  const runs = splits.filter((s) => s.kind === "run").map((s) => s.ms);
  const sum = (k: HyroxSplit["kind"]) =>
    splits.filter((s) => s.kind === k).reduce((a, s) => a + s.ms, 0);
  return {
    runMs: sum("run"),
    stationMs: sum("station"),
    roxzoneMs: sum("roxzone"),
    runs,
    fastestRunMs: runs.length ? Math.min(...runs) : 0,
    slowestRunMs: runs.length ? Math.max(...runs) : 0,
  };
}

/** Per-segment change against an earlier simulation (negative = faster). Roxzone segments are compared by position. */
export function compareSplits(
  current: HyroxSplit[],
  previous: HyroxSplit[] | undefined,
): (number | null)[] {
  if (!previous) return current.map(() => null);
  const byKey = new Map(previous.map((s) => [s.key, s.ms]));
  return current.map((s) => {
    const before = byKey.get(s.key);
    return before === undefined ? null : s.ms - before;
  });
}

export interface HyroxSuggestion {
  title: string;
  body: string;
}

/** Plain-language, data-grounded suggestions for the next block of training. */
export function hyroxSuggestions(splits: HyroxSplit[]): HyroxSuggestion[] {
  const out: HyroxSuggestion[] = [];
  const weak = weakestStation(splits);
  if (weak) {
    const key = weak.key.replace("station-", "") as keyof typeof config.tips;
    out.push({
      title: `Weakest station: ${weak.label}`,
      body: config.tips[key] ?? "Give this station two focused sessions a week.",
    });
  }
  const b = breakdown(splits);
  if (b.runs.length >= 4) {
    const firstHalf = b.runs.slice(0, 4).reduce((a, x) => a + x, 0) / 4;
    const secondHalf = b.runs.slice(4).reduce((a, x) => a + x, 0) / Math.max(1, b.runs.length - 4);
    const fade = (secondHalf - firstHalf) / firstHalf;
    if (fade > 0.08) {
      out.push({
        title: "Your runs fade in the second half",
        body: `Runs 5–8 averaged ${Math.round(fade * 100)}% slower than runs 1–4. Add compromised-running work: 1 km repeats straight after a station, and keep the first runs a touch easier.`,
      });
    } else {
      out.push({
        title: "Even run pacing",
        body: "Your run splits held steady across the race. Keep one tempo run and one interval session a week to lift the whole curve.",
      });
    }
  }
  const total = splits.reduce((a, s) => a + s.ms, 0);
  if (b.roxzoneMs > 0 && b.roxzoneMs / total > 0.07) {
    out.push({
      title: "Time is leaking in the Roxzone",
      body: "Transitions took over 7% of your race. Rehearse walking in, setting up and leaving each station without a pause.",
    });
  }
  if (total > 0 && b.stationMs / total > 0.55) {
    out.push({
      title: "Stations outweigh running",
      body: "More than half your time was on the stations. Station-specific strength (sleds, lunges, wall balls under fatigue) will pay back fastest.",
    });
  } else if (total > 0 && b.runMs / total > 0.55) {
    out.push({
      title: "Running is your lever",
      body: "Most of your time was spent running. Build aerobic base with an easy long run and one threshold session per week.",
    });
  }
  return out;
}
