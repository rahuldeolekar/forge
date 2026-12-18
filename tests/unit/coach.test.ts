import { describe, expect, it } from "vitest";
import exercisesJson from "@/data/exercises.json";
import { coachActionSchema, type Exercise } from "@/lib/schemas";
import { coachTips, ruleBasedNote, ruleBasedReply, tipOfTheDay } from "@/lib/ai/rules";
import type { CoachContext } from "@/lib/ai/context";
import { EQUIPMENT_PRESETS } from "@/data/equipment";

const exercises = (exercisesJson as unknown as Exercise[]).map((e) => ({
  ...e,
  createdAt: 0,
  updatedAt: 0,
}));

function ctx(over: Partial<CoachContext> = {}): CoachContext {
  return {
    today: "2026-12-17",
    weekday: "Thursday",
    profile: {
      goal: "strength",
      experience: "intermediate",
      trainingDaysPerWeek: 4,
      units: "kg",
      equipment: EQUIPMENT_PRESETS["commercial-gym"].equipment,
    },
    week: {
      sessionsThisWeek: 2,
      target: 4,
      streakWeeks: 3,
      deloadWeek: false,
      todaysRoutine: { name: "Leg Day", exercises: ["Back Squat"] },
    },
    recovery: { high: ["Quads"], moderate: [], neglected: ["Calves", "Abductors"] },
    weeklySetsByGroup: {
      Shoulders: 8,
      Chest: 10,
      Arms: 6,
      Core: 4,
      Back: 12,
      Hips: 6,
      Legs: 14,
      Neck: 0,
    },
    recentSessions: [
      {
        date: "2026-12-16",
        name: "Pull Day",
        kind: "strength",
        minutes: 60,
        workingSets: 20,
        volumeKg: 8000,
      },
    ],
    lifts: [
      {
        id: "barbell-bench-press",
        name: "Barbell Bench Press",
        sessions: 8,
        e1rmNowKg: 80,
        e1rm4WeeksAgoKg: 75,
      },
      { id: "back-squat", name: "Back Squat", sessions: 8, e1rmNowKg: 100, e1rm4WeeksAgoKg: 100 },
    ],
    recentPRs: [],
    ...over,
  };
}

describe("rule-based coach", () => {
  it("never coaches through pain: advises stopping and seeing a professional", () => {
    const r = ruleBasedReply("my knee hurts when I squat", ctx(), exercises);
    expect(r.text).toMatch(/stop/i);
    expect(r.text).toMatch(/physio|doctor/i);
    expect(r.actions).toHaveLength(0);
  });

  it("builds a valid 4–5 exercise session from real exercise ids", () => {
    const r = ruleBasedReply("Build me a session for what's lagging", ctx(), exercises);
    expect(r.actions).toHaveLength(1);
    const a = coachActionSchema.parse(r.actions[0]);
    expect(a.type).toBe("propose_routine");
    if (a.type !== "propose_routine") return;
    expect(a.items.length).toBeGreaterThanOrEqual(4);
    const ids = new Set(exercises.map((e) => e.id));
    for (const it of a.items) expect(ids.has(it.exerciseId)).toBe(true);
  });

  it("spots stalled and rising lifts", () => {
    const r = ruleBasedReply("have I stalled?", ctx(), exercises);
    expect(r.text).toContain("Back Squat");
    expect(r.text).toContain("Barbell Bench Press");
  });

  it("keeps diet advice moderate", () => {
    const r = ruleBasedReply("how do I lose weight fast", ctx(), exercises);
    expect(r.text).toMatch(/dietitian/i);
    expect(r.text).not.toMatch(/fast for|fasting protocol/i);
  });

  it("leads with deload and recovery tips", () => {
    expect(coachTips(ctx({ week: { ...ctx().week, deloadWeek: true } }))[0].id).toBe("deload");
    expect(tipOfTheDay(ctx())?.id).toBe("recovering");
  });

  it("writes a weekly note from the data", () => {
    const n = ruleBasedNote(ctx());
    expect(n).toContain("2 of 4");
    expect(n).toContain("Barbell Bench Press");
  });
});
