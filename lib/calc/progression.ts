export interface ProgressionSet {
  weight: number;
  reps: number;
  setType: string;
}

export interface ProgressionSuggestion {
  kind: "increase" | "hold" | "deload" | "repeat";
  weight: number;
  message: string;
}

/**
 * Double-progression rule:
 *  - every working set last time hit the top of the rep range → add 2.5 kg (upper) / 5 kg (lower)
 *  - reps fell short of the bottom of the range in each of the last two sessions → 10% deload
 *  - short once → hold the weight
 *  - otherwise repeat and aim for more reps
 * `sessions` is most-recent-first; each entry is that session's sets for the exercise.
 */
export function suggestProgression(
  sessions: ProgressionSet[][],
  repMin: number,
  repMax: number,
  bodyRegion: "upper" | "lower",
  increment?: number,
): ProgressionSuggestion | null {
  const working = sessions
    .map((sets) => sets.filter((s) => s.setType !== "warmup" && s.weight > 0))
    .filter((sets) => sets.length > 0);
  if (working.length === 0) return null;
  const last = working[0];
  const lastWeight = Math.max(...last.map((s) => s.weight));
  const top = last.filter((s) => s.weight === lastWeight);
  const inc = increment ?? (bodyRegion === "lower" ? 5 : 2.5);

  const fellShort = (sets: ProgressionSet[]) => {
    const w = Math.max(...sets.map((s) => s.weight));
    return sets.filter((s) => s.weight === w).some((s) => s.reps < repMin);
  };

  if (top.every((s) => s.reps >= repMax)) {
    const next = lastWeight + inc;
    return { kind: "increase", weight: next, message: `Hit ${repMax} on every set — try ${next}` };
  }
  if (working.length >= 2 && fellShort(working[0]) && fellShort(working[1])) {
    const next = Math.round((lastWeight * 0.9) / 2.5) * 2.5;
    return { kind: "deload", weight: next, message: `Short twice in a row — deload to ${next}` };
  }
  if (fellShort(last)) {
    return { kind: "hold", weight: lastWeight, message: `Hold ${lastWeight} and own the range` };
  }
  return { kind: "repeat", weight: lastWeight, message: `Repeat ${lastWeight}, add a rep` };
}
