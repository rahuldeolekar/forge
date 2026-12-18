import { describe, expect, it } from "vitest";
import {
  balanceScore,
  bigLiftTrend,
  featuredLifts,
  trainingCalendar,
  weeklySetsByGroup,
} from "@/lib/progress";
import type { MuscleMap } from "@/lib/calc/volume";

const DAY = 86_400_000;
const ex: Record<string, MuscleMap> = {
  bench: { primaryMuscles: ["mid-chest"], secondaryMuscles: ["triceps", "front-delts"] },
  row: { primaryMuscles: ["mid-back", "lats"], secondaryMuscles: ["biceps"] },
  squat: { primaryMuscles: ["quads", "glutes"], secondaryMuscles: ["adductors"] },
};
const now = new Date("2026-12-17T12:00:00").getTime();
const set = (
  exerciseId: string,
  daysAgo: number,
  weight = 100,
  reps = 5,
  setType: "working" | "warmup" = "working",
  sessionId = `s${daysAgo}`,
) => ({
  id: `${exerciseId}-${daysAgo}-${Math.random()}`,
  exerciseId,
  sessionId,
  setType,
  weight,
  reps,
  completedAt: now - daysAgo * DAY,
});

describe("progress aggregations", () => {
  it("counts weekly sets per group, secondary-only groups as half, skipping warm-ups", () => {
    const rows = weeklySetsByGroup(
      [set("bench", 0), set("bench", 0), set("bench", 0, 40, 10, "warmup")],
      ex,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].Chest).toBe(2);
    expect(rows[0].Arms).toBe(1); // triceps secondary: 0.5 × 2
    expect(rows[0].Shoulders).toBe(1);
  });

  it("scores balance: 100 when push = pull and upper = lower", () => {
    const even = balanceScore(
      [set("bench", 1), set("row", 1), set("squat", 1), set("squat", 1)],
      ex,
    );
    expect(even.score).toBe(100);
    const lopsided = balanceScore(
      [set("bench", 1), set("bench", 1), set("bench", 1), set("bench", 1)],
      ex,
    );
    expect(lopsided.score).toBeLessThan(10);
  });

  it("compares e1RM now vs four weeks earlier", () => {
    const [t] = bigLiftTrend([set("squat", 35, 100, 5), set("squat", 3, 110, 5)], ["squat"], now);
    expect(t.previous).toBeCloseTo(116.7, 1);
    expect(t.current).toBeCloseTo(128.3, 1);
    expect(t.spark).toHaveLength(2);
  });

  it("features classic barbell lifts first", () => {
    const logs = [
      set("deadlift", 1),
      set("deadlift", 8),
      set("curl", 1),
      set("curl", 2),
      set("curl", 3),
    ];
    expect(featuredLifts(logs)[0]).toBe("deadlift");
  });

  it("builds a 26-week calendar ending this week with intensity levels", () => {
    const cols = trainingCalendar(
      [{ id: "a", name: "Push", startedAt: now - 60 * 60_000, endedAt: now }],
      now,
    );
    expect(cols).toHaveLength(26);
    expect(cols.every((c) => c.length === 7)).toBe(true);
    const today = cols.flat().find((c) => c.sessions.length);
    expect(today?.minutes).toBe(60);
    expect(today?.level).toBe(3);
  });
});
