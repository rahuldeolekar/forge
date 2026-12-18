import { describe, expect, it } from "vitest";
import exercises from "@/data/exercises.json";
import { exerciseSeedSchema, MUSCLE_IDS } from "@/lib/schemas";
import { MUSCLES } from "@/data/muscles";

describe("seed exercises", () => {
  it("has 200+ valid exercises", () => {
    expect(exercises.length).toBeGreaterThanOrEqual(200);
    for (const e of exercises) {
      const r = exerciseSeedSchema.safeParse(e);
      if (!r.success) throw new Error(`${e.id}: ${r.error.message}`);
    }
  });
  it("has unique ids and valid substitutes", () => {
    const ids = new Set(exercises.map((e) => e.id));
    expect(ids.size).toBe(exercises.length);
    for (const e of exercises)
      for (const s of e.substitutes) expect(ids.has(s), `${e.id} -> ${s}`).toBe(true);
  });
  it("covers every muscle region as a primary mover", () => {
    for (const m of MUSCLE_IDS) {
      expect(
        exercises.some((e) => (e.primaryMuscles as string[]).includes(m)),
        m,
      ).toBe(true);
    }
  });
  it("includes all 8 Hyrox stations and the Appendix A exercises", () => {
    expect(exercises.filter((e) => "hyroxStation" in e && e.hyroxStation).length).toBe(8);
    const ids = new Set(exercises.map((e) => e.id));
    for (const id of [
      "barbell-bench-press",
      "incline-dumbbell-press",
      "overhead-press",
      "cable-fly",
      "lateral-raise",
      "rope-pushdown",
      "hanging-knee-raise",
      "plank",
      "deadlift",
      "pull-up",
      "seated-cable-row",
      "close-grip-lat-pulldown",
      "face-pull",
      "hammer-curl",
      "dead-bug",
      "pallof-press",
      "back-squat",
      "romanian-deadlift",
      "leg-press",
      "barbell-hip-thrust",
      "lying-leg-curl",
      "standing-calf-raise",
      "ab-wheel-rollout",
      "side-plank",
      "landmine-press",
      "chest-supported-t-bar-row",
      "bulgarian-split-squat",
      "kettlebell-swing",
      "farmers-carry",
      "wall-balls",
      "burpee",
      "rowing",
      "cable-crunch",
      "mountain-climber",
    ])
      expect(ids.has(id), id).toBe(true);
  });
  it("muscle taxonomy has 25 regions", () => {
    expect(MUSCLES).toHaveLength(25);
    expect(new Set(MUSCLES.map((m) => m.id)).size).toBe(25);
  });
});
